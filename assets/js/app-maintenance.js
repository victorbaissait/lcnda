/* LCNDA — 🛠️ Réglages (sorti d'app.js, sans changement : app.js garde de petits relais qui l'appellent).
 * Pages des Réglages : branches, types d’événements, export, sauvegardes, convertisseur de calendriers… Les outils partagés (calendriers, raccourcis, apparence) restent dans app.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s); // 🌐 docs/I18N.md
    const {changeWord, $, $$, actionButton, api, confirmBox, emptyState, plural, bengaliMonthDays, bengaliMonths, bengaliToJdn, bindLabelListToggles, bindReadingAids, bindTableLinks, burmeseYear, byzantineYear, calendarLabel, calendarYmdToJdn, confidenceText, converterCalendarOptions, copticMonths, copticToJdn, defaultCalendarValue, defaultMaintenanceTabs, easterStyle, empty, englishOldStyle, escapeHtml, ethiopicMonths, ethiopicToJdn, EVENT_ICON_GLYPHS, eventIconOptionsHtml, formatCalendarDate, formatChineseLunar, formatFileSize, formatKoreanLunar, formatRepublicanDate, formatUmmAlQura, formObject, frenchMonthNames, hebrewDateFromJdn, hebrewLeap, hebrewMonthName, hebrewMonthNames, htrLanguageForModel, hypothesisStatus, importUpload, indianMonthDays, indianMonths, indianToJdn, japaneseEras, jdnToBengali, jdnToCoptic, jdnToEthiopic, jdnToGregorian, jdnToHebrew, jdnToIndian, jdnToIslamic, jdnToJapanese, jdnToJulian, jdnToPersian, jdnToRepublican, journalierWageSols, koreanLunarParts, labelChip, labelEntityTypesText, loadOcrEngine, mayaLongCount, moduleHash, normalizedMediaType, openArchiveRoom, openSideReorderDialog, orderedMaintenanceTabs, persianMonthDays, persianMonths, persianToJdn, persistUiState, readDesignSettings, readingAidsHtml, reloadBootstrap, renderDesignTools, renderExportTools, renderMergeTool, renderShortcutSettings, renderSidebar, renderUpkeep, republicanLeap, republicanMonths, republicanToJdn, restoreDoneText, romanDate, saveLastRoute, setModule, sexagenaryName, sidebarSignal, sideButton, state, thaiMonths, thaiYear, toast, typeGlyph, updateBrowserRoute} = window.LCNDA_APP;
    /* 🔎 « Ce que j'ai changé » et 🗄 « Santé de la base » : deux pages en plus (audit des onglets §17, plus bas) */
    [['mes_changements', '01g', '🔎 Ce que j’ai changé'], ['base_sante', '15b', '🗄 Santé de la base']].forEach(t => { if (!defaultMaintenanceTabs.some(x => x[0] === t[0])) defaultMaintenanceTabs.push(t); });
    /* ═════════ Les pages des Réglages rangées en groupes (Réordonner : groupes, ordre, ouverture) ═════════ */
    const MG_KEY = 'genealogie-maintenance-groups';
    const MG_DEFAULT = [['g_look', '🎨', 'Apparence et affichage', ['design', 'design_sheets', 'design_maps', 'design_diagrams', 'frontieres', 'viewer_prefs', 'media_files', 'raccourcis', 'je_veux', 'accessibilite', 'mes_changements']], ['g_tools', '🛠️', 'Outils', ['montage_prefs', 'board_prefs', 'pet_prefs', 'atelier', 'htr', 'archives_dispo', 'regarde_la', 'recherche_fr', 'fiches_prefs']],
        ['g_build', '🧱', 'Construire (éditeurs)', ['block_editor', 'widget_editor', 'stats_editor', 'tabs_editor', 'my_lists']], ['g_quality', '🧹', 'Qualité des données', ['controle', 'duplicates', 'harmonize', 'controle_seuils', 'bulk', 'branches']],
        ['g_data', '📦', 'Données : import, export, sauvegarde', ['sauvegarde', 'plan_321' /* 💾 heritage-grandes-idees-a.js */, 'preparer_apres' /* 🕊️ heritage-grandes-idees-a.js */, 'sauvegarde_reseau' /* 🖥️ app-inattendues3.js */, 'verrou', 'qui_a_vu', 'confidentialite' /* 🔒 app-visibilite.js */, 'fiches_ouvertes', 'reseau_local', 'partager' /* 📤 app-partager.js */, 'export', 'import', 'fusion', 'cousin_vault', 'scan_inbox', 'sync', 'safety', 'entretien', 'base_sante', 'corbeille' /* 🗑 app-corbeille.js */, 'changes', 'meteo', 'lieux_patrimoine', 'elections', 'insee_deces', 'sante', 'wikidata_autour']], ['g_ref', '📚', 'Référentiels', ['labels', 'event_types', 'calendar_measures', 'help']], ['g_help', '❓', 'Aide', ['faq', 'infos', 'mises_a_jour', 'credits']]]; // 📜 credits : app-donnees-plus-outils.js
    /* même rangement que Listes (app-sidegroups.js) : en groupes ou en une seule liste, chaque façon garde ses réglages */
    /* « Chercher un réglage… » trouve aussi une page par ce qu'elle contient (préférences, types de recherche, fonds de carte…) */
    const MAINT_KEYWORDS = {design: 'préférences réglages boutons en haut à droite barre du haut calculette mode consultation nouvelle fenêtre écran en deux mes généalogies types de recherche type de recherche ordre du menu onglets ordre des listes couleurs des badges messages après une action police couleur principale réglages enregistrés',
        design_maps: 'préférences fonds de carte fonds de cartes ordre des fonds boutons plan des adresses village carte par défaut ordre des cartes',
        design_board: 'préférences widgets bibliothèque', design_sheets: 'préférences blocs de la fiche en-tête boutons profils style des fiches traits coins arrondis ombres designs au choix', raccourcis: 'touches clavier préférences', je_veux: 'je veux guide intention que veux-tu faire montre-moi m’y emmener aide trouver une action ⌘K bouton du haut widget bulles historique mes buts', // 🧭 app-je-veux.js
        diagram_kinds: 'diagrammes graphiques types', recherche_fr: 'recherche phonétique noms prénoms latin latines abréviations diminutifs particules saint vers dates calendrier républicain trouvé par', archives_dispo: 'archives en ligne pastilles actes naissance mariage décès baptême sépulture état civil limites départements à demander mairie réservé 75 ans table des limites', accessibilite: 'préférences mode simple mode grand-parent grand-parent contraste animations mouvement mouvements', board_prefs: 'réglages des tableaux formes pointes couleurs', pet_prefs: 'réglages des animaux espèces formulaire', media_files: 'taille des fichiers mo go images photos documents pdf sons vidéos trop gros dépasse limite millions de points pixels mémoire mieux voir retouche lecture', frontieres: 'cartes frontières anciennes provinces ancien régime départements 1790 communes disparues fusionnées anciennes communes insee historique des communes télécharger', sauvegarde: 'sauvegarde automatique copie backup clé usb icloud dropbox onedrive restaurer revenir intégrité fermeture chaque jour semaine', sync: 'deux ordinateurs synchroniser dossier partagé clé usb conflits travail à deux paquets', meteo: 'météo temps pluie température neige climat ciel normale stations pack', sante: 'santé maladies maladie handicap cause de décès épidémies privé vie privée confidentialité', credits: 'crédits licences sources droits d’auteur attribution licence ouverte cc0 cc by odbl domaine public wikidata openstreetmap natural earth', mises_a_jour: 'mise à jour version nouvelle version télécharger installer github signaler un problème bug erreur e-mail'};
    (window.LCNDA_EXT = window.LCNDA_EXT || {}).maintKeywords = MAINT_KEYWORDS; // 🧭 Je veux… reprend les mots de chaque page (app-je-veux-moteur.js)
    const MO_KEY = 'genealogie-maintenance-order', A_ONLY = ['look_theme', 'look_portraits', 'look_formes', 'look_msgs', 'look_layouts', 'nav_menus', 'look_bilan', 'look_ou'];
    const mKeys = () => defaultMaintenanceTabs.map(t => t[0]).filter(k => (window.LCNDA_APP.reglagesA?.() ? k !== 'design' : !A_ONLY.includes(k)));
    /* présentation A : « Apparence et affichage » en trois groupes ; l'autre façon garde son propre rangement */
    /* 🧾 maquette docs/design/look-navigation-bilan.html : « Formes et tailles » (nouvelle page) après les portraits ; « 🧾 Où est passé… » dans « Pour vérifier » */
    const MG_DEFAULT_A = [['g_look', '🎨', 'Look', ['look_theme', 'look_portraits', 'look_formes', 'look_msgs', 'accessibilite', 'look_layouts', 'mes_changements']], ['g_nav', '🧭', 'Navigation', ['nav_menus', 'raccourcis', 'je_veux']], ['g_verif', '🧾', 'Pour vérifier', ['look_bilan', 'look_ou']],
        ['g_screens', '🖼', 'Écrans', ['design_sheets', 'design_maps', 'design_diagrams' /* 📊 heritage-diagram-theme-survol.js */, 'frontieres', 'viewer_prefs', 'media_files']], ...MG_DEFAULT.filter(g => g[0] !== 'g_look')];
    Object.assign(MAINT_KEYWORDS, {look_theme: 'langue langue des impressions exports calendrier dates heures fixes texte sélectionné surligneur barres de défilement dyslexie opendyslexic atkinson preset couleur principale police taille typographique fond des blocs thèmes réglages enregistrés remettre clair sombre cadres de l’app tous les cadres fond des pages papier carreaux motifs dégradé style des liens soulignement écriture des noms accord des mots cette personne était proposer ces réglages aux autres appareils reprendre les réglages proposés', look_portraits: 'avatars forme une seule forme carrés numérotés initiales portraits rond carré arrondi losange personnalisé créer une forme',
        look_msgs: 'messages toast coin durée couleurs notifications après une action taille du texte empilés un seul à la fois petit son jusqu’à ce que je le ferme', look_layouts: 'réglages enregistrés mises en page sauvegarder tout mes réglages de navigation garder la navigation',
        look_formes: 'formes et tailles boutons pleins contour texte seul hauteur interrupteurs cases à cocher oui non listes lignes cachées griser icônes émojis dessin au trait épaisseur densité aérée compacte par page',
        look_bilan: '25 changements bilan nouveautés fusionné renommé déplacé nouveau maquette look navigation',
        look_ou: 'où est passé ancienne place nouvelle place déplacé fusionné renommé réglage introuvable 25 changements avant après',
        nav_menus: 'préférences de recherche ordre noms menu principal onglets pages des réglages boutons en haut à droite logo prénom nom affiché colonne de gauche colonne latérale à droite style des entrées numéros largeur traits coins ombres liste fiches réordonner graphiques diagrammes statistiques écrans montrés usage de l’app écran d’ouverture premier écran le clic ouvre exceptions revoir le premier lancement base d’exemple', viewer_prefs: 'visionneuse lecteur audio vidéo avancer reculer secondes',
        verrou: 'mot de passe verrou verrouiller protéger sécurité chiffrer disque filevault bitlocker', qui_a_vu: 'registre qui a vu quoi accès ouvertures exports impressions courriers poste journal appareil', fiches_ouvertes: 'historique fiches ouvertes jamais ouverte vu récemment effacer l’historique vie privée tout chercher',
        mes_changements: 'réglages modifiés non par défaut changé changés remettre tout comme au départ réinitialiser par groupe', base_sante: 'taille de la base statistiques compacter vacuum tables lignes médias espace disque place',
        reseau_local: 'plusieurs ordinateurs réseau wifi maison appareil invité autoriser demande d’accès code lecture seule portable deuxième ordinateur couper',
        design_sheets: 'préférences blocs de la fiche en-tête boutons profils événements recensements variantes enquêtes mort pour la france badges sosa aboville verrouillage internet exceptions'});
    // les pages connues seulement par leur titre : ce qu’on y trouve (« gedcom » ne menait nulle part)
    Object.assign(MAINT_KEYWORDS, {export: 'gedcom ged gedzip export propre exporter télécharger envoyer partager csv json excel tableur sqlite base db zip sauvegarde complète livre de famille pdf journal de recherche sources ris bibtex une seule branche vers d’autres logiciels et sites masquer les vivants confidentialité diagnostic d’un export raté vérifier un fichier refusé par geneanet ancestry un autre logiciel',
        import: 'gedcom ged gedzip gedcom x importer un arbre gramps heredis geneweb rootsmagic macfamilytree ancestry myheritage geneanet relevés tableau excel csv références ris bibtex coordonnées kml geojson vérificateur changer de base sqlite base active photos pdf',
        fusion: 'gedcom fusion de branches fusionner deux arbres deux bases arbre d’un cousin ajouter un arbre comparer importer réunir', duplicates: 'fusionner deux personnes deux fiches en double même personne comparer réunir',
        branches: 'lignée branche personne racine couleur dossier de travail', bulk: 'plusieurs fiches à la fois patronyme nom de famille remplacer un lieu lieux en double ocr htr plusieurs documents', changes: 'historique journal ajouté modifié supprimé ce qui a changé entre deux dates dernières modifications',
        controle: 'vérifier la base erreurs incohérences alertes dates impossibles', controle_seuils: 'seuils âges parents dates lieux doublons recensement socface fiabilité alertes', labels: 'tags couleurs règles automatiques groupes d’étiquettes', event_types: 'créer un type d’événement renommer couleur champs œuvre artiste',
        calendar_measures: 'calendrier républicain convertir une date monnaies mesures anciennes fêtes religieuses âge écart entre deux dates jour de la semaine saint du jour heures canoniques alphabets générations', help: 'métiers anciens mots anciens abréviations latines lecture des actes écritures d’époque dictionnaire lettres exercices', faq: 'questions réponses aide mode d’emploi comment faire',
        infos: 'mises à jour version signaler un problème bibliothèques libres pictogrammes', safety: 'rapport de sauvegarde fichiers médias copie de test comparer deux gedcom', entretien: 'vérifier les liens', scan_inbox: 'dossier surveillé numérisation scanner derniers arrivés', harmonize: 'variantes métiers noms de famille prénoms lieux même orthographe',
        cousin_vault: 'copie de secours chiffrée mot de passe confier récupérer', block_editor: 'créer un bloc blocs de la fiche importer un bloc reçu', montage_prefs: 'montage vidéo retouche des photos mise en page son enregistrement des vidéos dessin vectoriel arbre décoratif présentation atelier de transcription barre d’outils', widget_editor: 'créer un widget tableau de bord importer un widget reçu',
        stats_editor: 'créer un graphique statistiques mes diagrammes', tabs_editor: 'créer un onglet nouvel onglet importer un onglet reçu', htr: 'lecture automatique écriture manuscrite transcription ocr moteur modèle lire un acte lecture approfondie', my_lists: 'créer une liste nouvelle liste importer une liste', atelier: 'projets vues filtres sortes d’éléments dossiers plans de départ'});
    const sgCfg = (name, key, defaults) => ({name, panelTitle: 'Ordre des pages des Réglages', key, defaults, allKeys: mKeys, label: k => defaultMaintenanceTabs.find(t => t[0] === k)?.[2] || k, defaultEnabled: true,
        flatOrder: () => { let o = []; try { o = JSON.parse(localStorage.getItem(MO_KEY) || '[]'); } catch (_) {} const d = mKeys(); o = Array.isArray(o) ? o.filter(k => d.includes(k)) : []; return [...o, ...d.filter(k => !o.includes(k))]; },
        setFlatOrder: keys => { try { localStorage.setItem(MO_KEY, JSON.stringify(keys)); } catch (_) {} }, flatDefaults: mKeys,
        current: () => state.maintenanceTab, eyebrow: 'RÉGLAGES', what: 'pages', searchPh: 'Chercher un réglage…', keywords: MAINT_KEYWORDS});
    const MG_A = window.LCNDA_SIDEGROUPS(sgCfg('maintenance_a', MG_KEY + '-a', MG_DEFAULT_A));
    const MG_OLD = window.LCNDA_SIDEGROUPS({name: 'maintenance', panelTitle: 'Ordre des pages des Réglages', key: MG_KEY, defaults: MG_DEFAULT, allKeys: mKeys, label: k => defaultMaintenanceTabs.find(t => t[0] === k)?.[2] || k, defaultEnabled: true,
        flatOrder: () => { let o = []; try { o = JSON.parse(localStorage.getItem(MO_KEY) || '[]'); } catch (_) {} const d = mKeys(); o = Array.isArray(o) ? o.filter(k => d.includes(k)) : []; return [...o, ...d.filter(k => !o.includes(k))]; },
        setFlatOrder: keys => { try { localStorage.setItem(MO_KEY, JSON.stringify(keys)); } catch (_) {} }, flatDefaults: mKeys,
        current: () => state.maintenanceTab, eyebrow: 'RÉGLAGES', what: 'pages', searchPh: 'Chercher un réglage…', keywords: MAINT_KEYWORDS});
    const MGnow = () => (window.LCNDA_APP.reglagesA?.() ? MG_A : MG_OLD);
    function renderMaintenanceSidebar(content,footer){
        MGnow().render(content, sidebarSignal());
        content.addEventListener('click',async event=>{const item=event.target.closest('[data-side-value]');if(item){state.maintenanceTab=item.dataset.sideValue;persistUiState();const hash=moduleHash('maintenance');saveLastRoute(hash);updateBrowserRoute(hash,true,'maintenance');renderSidebar();await renderMaintenance();}},{signal:sidebarSignal()});
        footer.innerHTML=`<div class="dashboard-footer-actions"><button class="button small secondary" type="button" id="open-archive-room">Pièce d’archives</button><button class="button small secondary" type="button" id="maintenance-reorder" title="En groupes ou en une seule liste, l’ordre des pages, l’ouverture des groupes">Réordonner</button></div><span style="display:block;margin-top:9px">Les exceptions restent mémorisées.</span>`;
        $('#open-archive-room')?.addEventListener('click',openArchiveRoom,{signal:sidebarSignal()});
        $('#maintenance-reorder')?.addEventListener('click',openMaintenanceReorderDialog,{signal:sidebarSignal()});
    }
    /** Réglages → « Réordonner » : groupes ou une seule liste (case à cocher), les groupes (ranger, renommer, créer, effacer), l'ordre, l'ouverture. */
    function openMaintenanceReorderDialog(){ MGnow().openDialog(); }
    function hebrewMonthOrder(year){return [7,8,9,10,11,12,...(year&&!hebrewLeap(year)?[]:[13]),1,2,3,4,5,6];}
    const shortMonthsFr=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
    function republicanMonthRange(year,month){
        const start=republicanToJdn(year,month,1),len=month===13?(republicanLeap(year)?6:5):30,end=start+len-1;
        return {start:jdnToGregorian(start),end:jdnToGregorian(end),len};
    }
    function rangeText(startJdn,len){return `du ${shortGregorian(jdnToGregorian(startJdn))} au ${shortGregorian(jdnToGregorian(startJdn+len-1))}`;}
    function shortGregorian(d,withYear=true){return `${d.day}${d.day===1?'er':''} ${shortMonthsFr[d.month-1]}${withYear?' '+d.year:''}`;}
    // Une date impossible (31 avril, 29 février d'une année ordinaire, Heisei 40…) ne doit pas glisser en silence au jour d'après
    function calendarRoundTrip(type,jdn,year,month,day,form){
        if(!jdn)return null;
        const same=d=>d&&d.year===year&&d.month===month&&d.day===day;
        const g=jdnToGregorian(jdn),j=jdnToJulian(jdn);
        const back={gregorian:()=>same(g),julian:()=>same(j),islamic:()=>same(jdnToIslamic(jdn)),republican:()=>same(jdnToRepublican(jdn)),hebrew:()=>same(jdnToHebrew(jdn)),
            ethiopic:()=>same(jdnToEthiopic(jdn)),indian:()=>same(jdnToIndian(jdn)),coptic:()=>same(jdnToCoptic(jdn)),bengali:()=>same(jdnToBengali(jdn)),persian:()=>same(jdnToPersian(jdn)),
            juche:()=>same({year:g.year-1911,month:g.month,day:g.day}),minguo:()=>same({year:g.year-1911,month:g.month,day:g.day}),korean:()=>same({year:g.year+2333,month:g.month,day:g.day}),
            thai:()=>same({year:thaiYear(g),month:g.month,day:g.day}),byzantine:()=>same({year:byzantineYear(j),month:j.month,day:j.day}),
            japanese:()=>{const jp=jdnToJapanese(jdn);return !!jp&&jp.era[0]===(form.elements.era?.value||'')&&same({year:jp.year,month:jp.month,day:jp.day});}}[type];
        return !back||back()?jdn:null;
    }
    function readCalendarJdn(form){
        const jdn=readCalendarJdnRaw(form),type=form.elements.calendar_type.value;
        if(!jdn||['korean_lunar','chinese'].includes(type))return jdn;
        return calendarRoundTrip(type,jdn,Number(form.elements.year.value),Number(form.elements.month.value),Number(form.elements.day.value),form);
    }
    function readCalendarJdnRaw(form){
        const type=form.elements.calendar_type.value;
        const year=Number(form.elements.year.value),month=Number(form.elements.month.value),day=Number(form.elements.day.value);
        return calendarYmdToJdn(type,year,month,day,{era:form.elements.era?.value||'',leap:!!form.elements.leap_month?.checked});
    }
    function calendarConversionCards(jdn){
        if(!jdn)return '<p class="muted">Entre une date complète pour convertir.</p>';
        const gregorian=jdnToGregorian(jdn),julian=jdnToJulian(jdn),islamic=jdnToIslamic(jdn),republican=jdnToRepublican(jdn);
        return `<div class="calendar-result-grid"><div class="calendar-result-card"><strong>Grégorien</strong>${formatCalendarDate(gregorian)}</div><div class="calendar-result-card"><strong>Julien</strong>${formatCalendarDate(julian)}</div><div class="calendar-result-card"><strong>Musulman civil</strong>${formatCalendarDate(islamic)}</div><div class="calendar-result-card"><strong>Républicain</strong>${formatRepublicanDate(republican)}${republican?(()=>{const r=republicanMonthRange(republican.year,republican.month);return `<small class="muted" style="display:block">${escapeHtml(republicanMonths[republican.month-1])} an ${republican.year} : du ${shortGregorian(r.start)} au ${shortGregorian(r.end)}</small>`;})():''}</div><div class="calendar-result-card"><strong>Juif</strong>${escapeHtml(hebrewDateFromJdn(jdn)||'Avant le début du calendrier')}</div>${otherCalendarCards(jdn)}</div>`;
    }
    function otherCalendarCards(jdn){
        const card=(title,main,small='')=>`<div class="calendar-result-card"><strong>${escapeHtml(title)}</strong>${escapeHtml(main)}${small?`<small class="muted" style="display:block">${escapeHtml(small)}</small>`:''}</div>`;
        const et=jdnToEthiopic(jdn),etStart=ethiopicToJdn(et.year,et.month,1),etLen=et.month===13?(et.year%4===3?6:5):30;
        const ind=jdnToIndian(jdn),indStart=indianToJdn(ind.year,ind.month,1);
        const jp=jdnToJapanese(jdn),g=jdnToGregorian(jdn);
        return card('Éthiopien',`${et.day} ${ethiopicMonths[et.month-1]} ${et.year}`,`${ethiopicMonths[et.month-1]} ${et.year} : ${rangeText(etStart,etLen)}`)
            +card('Indien (Saka)',`${ind.day} ${indianMonths[ind.month-1]} ${ind.year}`,`${indianMonths[ind.month-1]} ${ind.year} : ${rangeText(indStart,indianMonthDays(ind.year,ind.month))}`)
            +card('Japonais',jp?i18n('{jour} {mois} de l’an {annee} de l’ère {ere}',{jour:`${jp.day}${jp.day===1?'er':''}`,mois:i18n(['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][jp.month-1]),annee:jp.year===1?'1 (gannen)':String(jp.year),ere:jp.era[1]}):'Avant 1873 : calendrier luni-solaire japonais (non calculé)',jp?`Même jour et même mois que le grégorien ; seule l’année change`:'')
            +card('Coréen',i18n('Dangi {y} (année)',{y:g.year+2333}),formatKoreanLunar(jdn))
            +card('Chinois',formatChineseLunar(jdn))
            +(()=>{const b=jdnToBengali(jdn);return card('Bengali',`${b.day} ${bengaliMonths[b.month-1]} ${b.year}`,`${bengaliMonths[b.month-1]} ${b.year} : ${rangeText(bengaliToJdn(b.year,b.month,1),bengaliMonthDays(b.year,b.month))} (calendrier du Bangladesh)`);})()
            +(()=>{const pe=jdnToPersian(jdn);return card('Persan (hégirien solaire)',`${pe.day} ${persianMonths[pe.month-1]} ${pe.year}`,`${persianMonths[pe.month-1]} ${pe.year} : ${rangeText(persianToJdn(pe.year,pe.month,1),persianMonthDays(pe.year,pe.month))}`);})()
            +card('Juche',g.year>=1912?`Juche ${g.year-1911}`:'Avant l’an 1 (1912)',g.year>=1912?'Mois et jours grégoriens':'')
            +card('Thaï',i18n('{d} {m} {y} (ère bouddhiste)',{d:g.day,m:thaiMonths[g.month-1],y:thaiYear(g)}),g.year<1889?'Avant 1889, la Thaïlande suivait un calendrier lunaire (seule l’année est donnée)':g.year<1941?'L’année commençait alors le 1er avril':'')
            +card('Birman',i18n('Ère birmane {y}',{y:burmeseYear(g)}),'Calendrier luni-solaire : seule l’année est donnée ; le Nouvel An tombe vers le 17 avril, après Thingyan')
            +(()=>{const c=jdnToCoptic(jdn);return card('Copte',`${c.day} ${copticMonths[c.month-1]} ${c.year}`,`${copticMonths[c.month-1]} ${c.year} : ${rangeText(copticToJdn(c.year,c.month,1),c.month===13?(c.year%4===3?6:5):30)}`);})()
            +card('Hégirien Umm al-Qura',formatUmmAlQura(jdn),'Calendrier officiel saoudien (peut différer d’un jour du musulman civil)')
            +(()=>{const j=jdnToJulian(jdn);return card('Byzantin',`${j.day===1?"1er":j.day} ${frenchMonthNames[j.month-1]} ${byzantineYear(j)} (Anno Mundi)`,'Jours et mois juliens, année au 1er septembre (Russie jusqu’en 1700)');})()
            +card('Minguo (Taïwan)',g.year>=1912?`Minguo ${g.year-1911}`:'Avant l’an 1 (1912)',g.year>=1912?'Mois et jours grégoriens':'')
            +(()=>{const r=romanDate(jdn);return card('Romain',r.text,`${r.julianPeriod?i18n('Date julienne'):i18n('Date grégorienne')} · ${i18n('Kal. = calendes, Non. = nones, Id. = ides, a.d. = « ante diem » (jour avant), prid. = la veille')}`);})()
            +(()=>{const e=englishOldStyle(jdn);return card('Angleterre, ancien style',e?e.text:'Nouveau style depuis le 14 septembre 1752',e?'Julien ; l’année commençait le 25 mars, d’où la double année de janvier au 24 mars':'');})()
            +(()=>{const e=easterStyle(jdn);return card('France, style de Pâques',e?e.text:'Année au 1er janvier depuis 1567',e?i18n('Julien ; l’année commençait à Pâques (cette année-là : {d})',{d:e.easter}):'');})()
            +(()=>{const j=jdnToJulian(jdn);return card('Ère d’Espagne',i18n('Ère {y}',{y:j.year+38}),'Espagne et Portugal médiévaux (jusqu’aux XIVe–XVe siècles)');})()
            +card('Compte long maya',mayaLongCount(jdn)||'—','Corrélation GMT (584283)')
            +(()=>{const k=koreanLunarParts(jdn,'chinese');return card('Bhoutanais (drukpa)',k?.year?`Année ${sexagenaryName(k.year)}`:'—','Calendrier luni-solaire : seule l’année est donnée (le Losar tombe près du Nouvel An chinois, parfois un mois plus tard)');})();
    }
    function renderCalendarMeasureTools(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='calendar_measures')return;
        const design=readDesignSettings();
        const defaultCalendar=defaultCalendarValue(design);
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Convertisseurs de recherche`),help:`Conversions utiles pour les actes anciens, les pays passés tardivement au grégorien et les notes de transcription.`,primary:`<button type="button" class="button" data-autrefois-open="">🪙 Convertisseur d’autrefois</button>`,actions:[`<button type="button" class="button secondary" data-la-open="">📜 Aide à la lecture</button>`]})}
        <div class="calendar-tools-grid">
            <section class="maintenance-panel"><h3>Calendrier par défaut</h3><div class="form-grid" style="padding:0;grid-template-columns:minmax(0,1fr)"><label>Calendrier utilisé par défaut dans les champs de date<select id="default-calendar-select">${converterCalendarOptions.map(([key,label])=>`<option value="${key}" ${defaultCalendar===key?'selected':''}>${label}</option>`).join('')}</select></label></div><p class="muted">Grégorien reste le plus courant en France. Julien est utile pour certains pays orthodoxes et certaines sources anciennes.</p></section>
            <section class="maintenance-panel"><h3>Convertir une date</h3><form id="calendar-converter-form" class="form-grid" style="padding:0"><label>Calendrier source<select name="calendar_type">${converterCalendarOptions.filter(([k])=>!['burmese','druk','umalqura','roman','english_os','easter_style','spanish_era','maya'].includes(k)).map(([key,label])=>`<option value="${key}" ${defaultCalendar===key?'selected':''}>${label}</option>`).join('')}</select></label><label data-calendar-era hidden>Ère<select name="era">${japaneseEras.map(([k,l,start])=>`<option value="${k}" ${k==='showa'?'selected':''}>${escapeHtml(l)} (depuis ${start[0]})</option>`).join('')}</select></label><label>Année<input name="year" type="number" placeholder="1793"></label><label class="checkbox-line" data-calendar-leap hidden><input type="checkbox" name="leap_month"> Mois intercalaire (lunaire)</label><label>Mois<span data-calendar-month-field></span></label><label>Jour<input name="day" type="number" min="1" max="31" placeholder="1"></label><button class="button span-2" type="submit">Convertir</button></form><div id="calendar-converter-result">${calendarConversionCards(null)}</div></section>
            <section class="maintenance-panel"><h3>Calendrier républicain</h3><ul class="calendar-info-list">${republicanMonths.map((month,index)=>{const r=republicanMonthRange(2,index+1);return `<li><strong>${escapeHtml(month)}</strong>${index<12?' · 30 jours':' · 5 ou 6 jours'} · ${r.start.month===r.end.month?shortMonthsFr[r.start.month-1]:`${shortMonthsFr[r.start.month-1]} à ${shortMonthsFr[r.end.month-1]}`} <small class="muted">(du ${shortGregorian(r.start,false)} au ${shortGregorian(r.end,false)})</small></li>`;}).join('')}</ul><p class="muted" style="font-size:.85em">Dates de l’an II (1793-1794) : selon l’année, le début et la fin peuvent glisser d’un jour (le convertisseur donne les dates exactes).</p><p>Le calendrier républicain commence le 22 septembre 1792 et cesse officiellement le 1er janvier 1806. Les douze mois font 30 jours. Les 5 jours complémentaires, ou 6 en année sextile, terminent l’année.</p></section>
            <section class="maintenance-panel af-embed-panel"><h3>🪙 Convertisseur d’autrefois</h3><p class="muted">Argent d’autrefois en euros d’aujourd’hui (livres, sous et deniers, francs, nouveaux francs), mesures anciennes selon la région, calendrier républicain dans les deux sens. <button type="button" class="link-button" data-autrefois-open="">↗ Ouvrir en grand</button></p><div id="autrefois-host" class="af-embed"></div></section>
            ${(window.LCNDA_EXT?.calendarPanels||[]).map(fn=>{try{return fn();}catch(error){console.error(error);return '';}}).join('')}
        </div></section>`;
        const afHost=$('#autrefois-host');if(afHost)window.LCNDA_EXT?.mountAutrefois?.(afHost,{});
        (window.LCNDA_EXT?.afterCalendar||[]).forEach(fn=>{try{fn();}catch(error){console.error(error);}});
        $('#default-calendar-select')?.addEventListener('change',event=>{const current=readDesignSettings();current.defaultCalendar=event.target.value;localStorage.setItem('genealogie-design',JSON.stringify(current));toast(`Calendrier par défaut : ${calendarLabel(event.target.value)}.`);});
        $('#calendar-converter-form')?.addEventListener('submit',event=>{event.preventDefault();const f=event.currentTarget,jdn=readCalendarJdn(f),filled=f.elements.year.value&&f.elements.month.value&&f.elements.day.value;$('#calendar-converter-result').innerHTML=!jdn&&filled?'<p class="h-offsite-sentence is-warn">Cette date n’existe pas dans ce calendrier (jour trop grand pour ce mois, année hors de l’ère choisie…).</p>':calendarConversionCards(jdn);});
        const converterForm=$('#calendar-converter-form');
        if(converterForm){
            // Mois : liste des noms pour les calendriers républicain et juif (avec la période grégorienne pour le républicain)
            const monthField=()=>{
                const holder=$('[data-calendar-month-field]',converterForm);if(!holder)return;
                const type=converterForm.elements.calendar_type.value,year=Number(converterForm.elements.year.value)||0,previous=converterForm.elements.month?.value||'';
                if(type==='republican'){
                    const y=year>=1&&year<=20?year:0;
                    holder.innerHTML=`<select name="month"><option value="">—</option>${republicanMonths.map((name,i)=>{const r=y?republicanMonthRange(y,i+1):null;return `<option value="${i+1}">${escapeHtml(name)}${r?` (${shortGregorian(r.start)} → ${shortGregorian(r.end)})`:''}</option>`;}).join('')}</select>`;
                }else if(type==='hebrew'){
                    holder.innerHTML=`<select name="month"><option value="">—</option>${hebrewMonthOrder(year).map(m=>`<option value="${m}">${escapeHtml(year?hebrewMonthName(m,year):(m===12?'Adar (Adar I)':hebrewMonthNames[m-1]))}</option>`).join('')}</select>`;
                }else if(type==='ethiopic'){
                    const y=year>0?year:0;
                    holder.innerHTML=`<select name="month"><option value="">—</option>${ethiopicMonths.map((name,i)=>{const len=i===12?(y%4===3?6:5):30;return `<option value="${i+1}">${escapeHtml(name)}${y?` (${rangeText(ethiopicToJdn(y,i+1,1),len).replace(/^du /,'').replace(' au ',' → ')})`:''}</option>`;}).join('')}</select>`;
                }else if(type==='indian'){
                    const y=year>0?year:0;
                    holder.innerHTML=`<select name="month"><option value="">—</option>${indianMonths.map((name,i)=>`<option value="${i+1}">${escapeHtml(name)}${y?` (${rangeText(indianToJdn(y,i+1,1),indianMonthDays(y,i+1)).replace(/^du /,'').replace(' au ',' → ')})`:''}</option>`).join('')}</select>`;
                }else if(type==='coptic'){
                    const y=year>0?year:0;
                    holder.innerHTML=`<select name="month"><option value="">—</option>${copticMonths.map((name,i)=>`<option value="${i+1}">${escapeHtml(name)}${y?` (${rangeText(copticToJdn(y,i+1,1),i===12?(y%4===3?6:5):30).replace(/^du /,'').replace(' au ',' → ')})`:''}</option>`).join('')}</select>`;
                }else if(type==='byzantine'){
                    holder.innerHTML=`<select name="month"><option value="">—</option>${frenchMonthNames.map((name,i)=>`<option value="${i+1}">${name} (julien)</option>`).join('')}</select>`;
                }else if(['bengali','persian','thai'].includes(type)){
                    const names={bengali:bengaliMonths,persian:persianMonths,thai:thaiMonths}[type],y=year>0?year:0;
                    const span=i=>type==='bengali'?rangeText(bengaliToJdn(y,i+1,1),bengaliMonthDays(y,i+1)):type==='persian'?rangeText(persianToJdn(y,i+1,1),persianMonthDays(y,i+1)):'';
                    holder.innerHTML=`<select name="month"><option value="">—</option>${names.map((name,i)=>{const r=y&&type!=='thai'?span(i):'';return `<option value="${i+1}">${escapeHtml(name)}${type==='thai'?` (${['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'][i]})`:''}${r?` (${r.replace(/^du /,'').replace(' au ',' → ')})`:''}</option>`;}).join('')}</select>`;
                }else holder.innerHTML='<input name="month" type="number" min="1" max="12" placeholder="1">';
                $('[data-calendar-era]',converterForm).hidden=type!=='japanese';
                $('[data-calendar-leap]',converterForm).hidden=!['korean_lunar','chinese'].includes(type);
                const field=converterForm.elements.month;
                if(previous&&[...(field.options||[])].some(o=>o.value===previous))field.value=previous;else if(!field.options)field.value=previous;
            };
            converterForm.elements.calendar_type.addEventListener('change',()=>{converterForm.elements.month.value='';monthField();});
            converterForm.elements.year.addEventListener('change',monthField);
            monthField();
            converterForm.elements.year.placeholder=converterForm.elements.calendar_type.value==='hebrew'?'5600':converterForm.elements.calendar_type.value==='republican'?'2':'1793';
            converterForm.elements.calendar_type.addEventListener('change',()=>{const t=converterForm.elements.calendar_type.value;converterForm.elements.year.placeholder={hebrew:'5600',republican:'2',islamic:'1200',ethiopic:'1900',indian:'1800',japanese:'20',korean:'4280',korean_lunar:'1900',chinese:'1900',bengali:'1300',persian:'1300',juche:'30',thai:'2480',coptic:'1600',byzantine:'7200',minguo:'30'}[t]||'1793';});
        }
    }
    function renderSoftwareInfos(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='infos')return;
        $('#workspace').innerHTML=`<section class="page software-info-page">${window.LCNDA_UI.pageHeader({title:i18n(`À propos du logiciel`),help:`<span class="software-credit">Pensé et designé par Victor Baissait. Codé par Codex (ChatGPT) et Claude, sous la supervision de Victor Baissait.</span>`,actions:[`<button type="button" class="button secondary" data-mj-goto>🔄 Mises à jour</button>`,`<button type="button" class="button secondary" data-report-problem>🐞 Signaler un problème</button>`]})}
        <div class="software-info-grid">
            <article class="maintenance-panel"><h3>Objectif</h3><p>Ce logiciel sert à construire une généalogie locale, documentée et exploitable : fiches personnes, événements, médias, sources, notes, enquêtes, battues, cartes et statistiques sont regroupés dans un même outil.</p></article>
            <article class="maintenance-panel"><h3>Fiches personnes</h3><p>Chaque fiche rassemble l’identité, les relations familiales, les événements, les médias, les recensements, les sources, les notes, les signatures, les enquêtes liées et les exports. Les blocs peuvent être réorganisés, masqués et adaptés en largeur.</p></article>
            <article class="maintenance-panel"><h3>Recherche et enquêtes</h3><p>Les modules de recherche aident à retrouver des personnes, des dates, des lieux, des transcriptions OCR/HTR, des pistes et des noms de lieux partiellement lisibles. Les enquêtes et battues permettent de suivre le travail commune par commune, source par source.</p></article>
            <article class="maintenance-panel"><h3>Médias et transcriptions</h3><p>Les images, actes, cartes postales et documents peuvent être rattachés aux personnes, événements, enquêtes ou battues. Les zones de personnes et de signatures peuvent être identifiées, comparées et enrichies par OCR ou reconnaissance manuscrite si les modèles sont installés.</p></article>
            <article class="maintenance-panel"><h3>Cartes, chronologie et statistiques</h3><p>Le logiciel affiche les lieux, les migrations, les itinéraires, les cartes de battue et les frises personnelles. Les graphiques et statistiques aident à lire les âges, métiers, prénoms, décès, SOSA, branches et tendances de la base.</p></article>
            <article class="maintenance-panel"><h3>Données géographiques</h3><p>Les communes françaises, leurs contours et leurs voisinages, ainsi que les villes du monde proposées à la saisie d’un lieu, sont livrés avec le logiciel :</p><ul><li>Communes, lieux-dits et villes du monde : <a href="https://www.geonames.org" target="_blank" rel="noopener" title="https://www.geonames.org">↗ GeoNames</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener" title="https://creativecommons.org/licenses/by/4.0/deed.fr">↗ Creative Commons Attribution 4.0 (CC BY 4.0)</a>.</li><li>Contours des communes : IGN, Admin Express, via <a href="https://github.com/gregoiredavid/france-geojson" target="_blank" rel="noopener" title="https://github.com/gregoiredavid/france-geojson">↗ france-geojson</a>, <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank" rel="noopener" title="https://www.etalab.gouv.fr/licence-ouverte-open-licence/">↗ Licence Ouverte 2.0 (Etalab)</a>.</li><li>Communes de Belgique : IGN-NGI (Institut géographique national belge), licence ouverte, via <a href="https://www.odwb.be/" target="_blank" rel="noopener" title="https://www.odwb.be/">↗ ODWB</a>.</li><li>Communes de Suisse et du Liechtenstein : swissBOUNDARIES3D © <a href="https://www.swisstopo.admin.ch/" target="_blank" rel="noopener" title="https://www.swisstopo.admin.ch/">↗ swisstopo</a> (Opendata BY).</li><li>Communes du Luxembourg : Administration du cadastre et de la topographie, <a href="https://data.public.lu/" target="_blank" rel="noopener" title="https://data.public.lu/">↗ data.public.lu</a> (CC0).</li><li>Communes d’Allemagne : VG250 © <a href="https://gdz.bkg.bund.de/" target="_blank" rel="noopener" title="https://gdz.bkg.bund.de/">↗ GeoBasis-DE / BKG</a> (dl-de/by-2-0).</li><li>Communes d’Italie : confini amministrativi © <a href="https://www.istat.it/" target="_blank" rel="noopener" title="https://www.istat.it/">↗ ISTAT</a> (CC BY 4.0).</li><li>Communes d’Autriche : © <a href="https://data.statistik.gv.at/" target="_blank" rel="noopener" title="https://data.statistik.gv.at/">↗ Statistik Austria</a> (CC BY 4.0).</li><li>Communes d’Espagne : © <a href="https://www.ign.es/" target="_blank" rel="noopener" title="https://www.ign.es/">↗ Instituto Geográfico Nacional</a> – CNIG (CC BY 4.0).</li><li>Communes de Tchéquie : RÚIAN © <a href="https://cuzk.gov.cz/" target="_blank" rel="noopener" title="https://cuzk.gov.cz/">↗ ČÚZK</a> (CC BY 4.0) ; de Slovaquie : ZBGIS © <a href="https://www.geoportal.sk/" target="_blank" rel="noopener" title="https://www.geoportal.sk/">↗ ÚGKK SR</a> (CC BY 4.0) ; de Pologne : PRG © <a href="https://www.geoportal.gov.pl/" target="_blank" rel="noopener" title="https://www.geoportal.gov.pl/">↗ GUGiK</a> ; des Pays-Bas : © <a href="https://www.pdok.nl/" target="_blank" rel="noopener" title="https://www.pdok.nl/">↗ Kadaster / PDOK</a> (CC BY 4.0) ; de Slovénie : © <a href="https://www.e-prostor.gov.si/" target="_blank" rel="noopener" title="https://www.e-prostor.gov.si/">↗ GURS</a> (CC BY 4.0) ; de Hongrie : © <a href="https://lechnerkozpont.hu/" target="_blank" rel="noopener" title="https://lechnerkozpont.hu/">↗ Lechner Tudásközpont</a> ; du Québec : © <a href="https://www.donneesquebec.ca/" target="_blank" rel="noopener" title="https://www.donneesquebec.ca/">↗ Gouvernement du Québec</a> (CC BY 4.0).</li><li>Comtés des États-Unis : <a href="https://www.census.gov/" target="_blank" rel="noopener" title="https://www.census.gov/">↗ U.S. Census Bureau</a> (domaine public) ; paroisses d’Angleterre et du pays de Galles : © <a href="https://geoportal.statistics.gov.uk/" target="_blank" rel="noopener" title="https://geoportal.statistics.gov.uk/">↗ ONS</a>, contient des données OS © Crown copyright (OGL v3) ; paroisses civiles d’Écosse : © <a href="https://www.nrscotland.gov.uk/" target="_blank" rel="noopener" title="https://www.nrscotland.gov.uk/">↗ National Records of Scotland</a> (OGL v3) ; paroisses civiles d’Irlande : © <a href="https://tailte.ie/" target="_blank" rel="noopener" title="https://tailte.ie/">↗ Tailte Éireann</a> (CC BY 4.0) ; communes de Finlande : © <a href="https://stat.fi/" target="_blank" rel="noopener" title="https://stat.fi/">↗ Statistics Finland</a> (CC BY 4.0) ; collectivités locales d’Australie : © <a href="https://www.abs.gov.au/" target="_blank" rel="noopener" title="https://www.abs.gov.au/">↗ Australian Bureau of Statistics</a> (CC BY 4.0).</li><li>Communes des autres pays (Portugal, Croatie, Bosnie-Herzégovine, micro-États, pays baltes et nordiques, Balkans, Roumanie, Bulgarie, Grèce, Turquie, Caucase, Ukraine, Biélorussie, Maghreb, Liban, Jordanie, reste du Canada, Mexique, Amérique centrale, Nouvelle-Zélande, Nouvelle-Calédonie, Polynésie…) : © les contributeurs d’<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" title="https://www.openstreetmap.org/copyright">↗ OpenStreetMap</a>, données sous licence <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener" title="https://opendatacommons.org/licenses/odbl/">↗ ODbL 1.0</a>. Même licence pour les communes d’Amérique du Sud, du Moyen-Orient, d’Asie et d’une partie de l’Afrique.</li><li>Communes d’une partie de l’Afrique (Sénégal, Burkina Faso, Côte d’Ivoire, Nigeria, Madagascar, Tanzanie, Afrique du Sud…), de Taïwan, des Caraïbes et du Pacifique (Cuba, Haïti, République dominicaine, Jamaïque, Fidji, Samoa, Tonga…) et contours des petits territoires (Aruba, Curaçao, Bermudes, Gibraltar, Jersey, Guernesey, île de Man, Féroé, Malouines…) : <a href="https://www.geoboundaries.org" target="_blank" rel="noopener" title="https://www.geoboundaries.org">↗ geoBoundaries</a> (William &amp; Mary geoLab), d’après leurs sources (gouvernements, OCHA, Banque mondiale, GRID3…), licences ouvertes indiquées pays par pays dans le fichier de chaque pays (domaine public, CC BY, CC BY IGO, ODbL, CC BY-SA pour le Togo et Taïwan).</li></ul><p>N’importe quel autre lieu peut être saisi librement.</p></article>
                        <article class="maintenance-panel"><h3>Pictogrammes des tableaux</h3><p>Une grande partie des formes des tableaux (animaux, métiers, maison, transports, météo, santé…) vient de <a href="https://pictogrammers.com/library/mdi/" target="_blank" rel="noopener" title="https://pictogrammers.com/library/mdi/">↗ Material Design Icons</a> (Pictogrammers), licence <a href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noopener" title="https://www.apache.org/licenses/LICENSE-2.0">↗ Apache 2.0</a> ; noms traduits en français. Les autres formes sont dessinées pour l’application.</p></article>
                        <article class="maintenance-panel"><h3>Réglages et export</h3><p>Les Réglages regroupent les imports, exports, sauvegardes, réglages d’apparence, listes, calendriers, mesures anciennes, journal des modifications, restauration de suppressions et outils de contrôle. Le travail reste pensé pour une utilisation locale, sans service distant obligatoire.</p></article>
        ${window.LCNDA_EXT?.aboutLibsHtml?.()||''}<!-- 📚 les bibliothèques libres livrées (app-convertir.js) -->
        </div></section>`;
    }
    async function renderMaintenance(token=++state.workspaceToken){
        if(!arguments.length){const shown='m'+(state.maintenanceTab||'');if(state.scrollShown!==shown){if(String(state.scrollShown||'').startsWith('m'))$('#workspace').scrollTop=0;state.scrollShown=shown;}} // une autre page (colonne, « Aller à… ») s'ouvre en haut (app.js scrollPage)
        {const em=window.LCNDA_EXT?.maintenance,tab=state.maintenanceTab; // « #maintenance/__proto__ », « constructor »… ne sont pas des pages
            if(em&&typeof tab==='string'&&Object.hasOwn(em,tab)&&typeof em[tab]==='function')return em[tab](token);}
        if(state.maintenanceTab==='mes_changements')return renderMyChanges(token);
        if(state.maintenanceTab==='base_sante')return renderDbHealth(token);
        if(state.maintenanceTab==='entretien')return renderUpkeep(token);
        if(state.maintenanceTab==='fusion')return renderMergeTool(token);
        if(state.maintenanceTab==='raccourcis')return renderShortcutSettings(token);
        if(state.maintenanceTab==='duplicates')return renderDuplicates(token);if(state.maintenanceTab==='branches')return renderBranches(token);if(state.maintenanceTab==='bulk'){renderBulk(token);mountPlaceReplace(token);window.LCNDA_EXT?.placeDup?.mountMaintenance?.(token);return;}if(state.maintenanceTab==='changes')return renderChanges(token);if(state.maintenanceTab==='repair'){state.maintenanceTab='import';return renderImportTools(token);}if(state.maintenanceTab==='export')return renderExportTools(token);if(state.maintenanceTab==='import')return renderImportTools(token);if(state.maintenanceTab==='safety')return renderDataSafetyTools(token);if(state.maintenanceTab==='labels')return renderLabelTools(token).then(()=>mountLabelRules(token));if(state.maintenanceTab==='event_types')return renderEventTypes(token);if(state.maintenanceTab==='calendar_measures')return renderCalendarMeasureTools(token);if(state.maintenanceTab==='help'||state.maintenanceTab==='faq')return renderHelpGlossary(token);if(state.maintenanceTab==='infos')return renderSoftwareInfos(token);
        // une page retirée des Réglages (ancienne adresse, favori, historique) : on va là où le réglage vit maintenant, jamais une page vide
        if(state.maintenanceTab==='design_board'){state.maintenanceTab='';await setModule('dashboard');window.LCNDA_APP.openWidgetLibraryDialog?.();return;}
        if(!window.LCNDA_APP.designTabs?.().includes(state.maintenanceTab)){state.maintenanceTab=window.LCNDA_APP.reglagesA?.()?'look_theme':'design';persistUiState();renderSidebar();}
        return renderDesignTools(token);
    }
    // « Incohérences avancées » : fondu dans « ✅ Contrôle de la base » (heritage-controle.js, lib/controle.php) ; « Supprimer les familles vides » est dans Entretien.
    /** 🗂 un cadre par personne (réglage genealogie-cadres), seulement pour une fiche qui a plusieurs paires : ses paires dedans, à la place de la première ; les autres paires restent comme avant */
    function dupList(list,art){
        const UI=window.LCNDA_UI;if(!UI?.framesOn?.())return list.map(art).join('');
        const n=new Map();list.forEach(r=>{n.set(r.id1,(n.get(r.id1)||0)+1);n.set(r.id2,(n.get(r.id2)||0)+1);});
        const keyOf=r=>(n.get(r.id1)||0)>=2&&(n.get(r.id1)||0)>=(n.get(r.id2)||0)?r.id1:(n.get(r.id2)||0)>=2?r.id2:0;
        const groups=new Map();list.forEach(r=>{const k=keyOf(r);if(k){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}});
        const done=new Set();let out='';
        for(const r of list){const k=keyOf(r);if(!k||groups.get(k).length<2){out+=art(r);continue;}if(done.has(k))continue;done.add(k);
            const g=groups.get(k),one=Number(r.id1)===Number(k),life=[one?r.birth1:r.birth2,one?r.death1:r.death2];
            out+=UI.personCardHtml({id:k,name:one?`${r.first1||''} ${r.last1||''}`.trim():`${r.first2||''} ${r.last2||''}`.trim(),life:life[0]||life[1]?`${life[0]||'?'} – ${life[1]||'?'}`:'',count:plural(g.length,'doublon possible','doublons possibles'),cls:'dup-pc',body:g.map(art).join('')});}
        return out;
    }
    async function renderDuplicates(token=++state.workspaceToken){const data=await api('duplicate_candidates');if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='duplicates')return;$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Fusion de doublons`),help:`<b class="ui-ph-count">${plural(data.candidates.length,'doublon possible','doublons possibles')}</b> · Le site propose seulement des candidats. La fusion déplace les données vers la fiche gardée puis supprime l’autre fiche.`})}<div class="issue-list">${dupList(data.candidates,row=>`<article class="issue warning"><span class="issue-mark">≈</span><div><h3>${escapeHtml(row.first1+' '+row.last1)} ↔ ${escapeHtml(row.first2+' '+row.last2)}</h3><p>${row.score_max?i18n('Ressemblance {n} %',{n:row.score}):`${row.animal?'🐾 ':''}${i18n('Score {n}/110',{n:row.score})}`} · ${i18n('Naissances : {a} / {b}',{a:row.birth1||'?',b:row.birth2||'?'})} · ${i18n('Décès : {a} / {b}',{a:row.death1||'?',b:row.death2||'?'})}</p></div><div class="page-actions"><button class="button small secondary" data-open-person="${row.id1}">Voir A</button><button class="button small secondary" data-open-person="${row.id2}">Voir B</button><button class="button small" data-merge-target="${row.id1}" data-merge-source="${row.id2}">Fusionner B → A</button><button class="button small" data-merge-target="${row.id2}" data-merge-source="${row.id1}">Fusionner A → B</button></div></article>`)||empty('Aucun doublon évident trouvé.',{icon:'✅'})}</div></section>`;bindTableLinks();$$('[data-merge-target]').forEach(button=>button.addEventListener('click',async()=>{const parentsWarn=await (window.LCNDA_EXT?.mergeParentsWarning?.(button.dataset.mergeTarget,button.dataset.mergeSource)||'');if(!await confirmBox((parentsWarn?`⚠️ ${parentsWarn}\n\n`:'')+'La fiche source sera supprimée après déplacement des événements, médias, sources, notes, enquêtes, preuves, hypothèses et relations.',{title:i18n('Fusionner la fiche #{a} dans la fiche #{b} ?',{a:button.dataset.mergeSource,b:button.dataset.mergeTarget}),okLabel:'Fusionner',danger:true}))return;await api('merge_people',{}, {method:'POST',body:{target_id:button.dataset.mergeTarget,source_id:button.dataset.mergeSource}});toast('Fusion effectuée.');await renderDuplicates();}));(window.LCNDA_EXT?.afterDuplicates||[]).forEach(fn=>{try{fn(data);}catch(error){console.error(error);}});}
    async function renderHypothesesMaintenance(token=++state.workspaceToken){const data=await api('hypotheses');if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='hypotheses')return;$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Hypothèses`),help:`<b class="ui-ph-count">${plural(data.hypotheses.length,'hypothèse')}</b> · Identités incertaines, filiations supposées, lieux ou dates à confirmer. « ↔ Comparer » met les réponses côte à côte, avec les preuves pour et contre, puis la conclusion met la fiche à jour.`})}<div class="investigation-grid">${data.hypotheses.map(item=>`<article class="investigation-card"><div><span class="ui-badge investigation-status ${item.status}">${hypothesisStatus(item.status)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.statement||'Sans argument détaillé.')}</p><small>${escapeHtml(item.person_name)}${item.related_name?` · lié à ${escapeHtml(item.related_name)}`:''} · confiance ${confidenceText(item.confidence)}</small><small class="h-hc-sumline"><span data-hcomp-sum="${item.id}" data-hcomp-pid="all"></span></small></div><div class="page-actions"><button class="button small" data-hcomp-open="${item.id}">↔ Comparer</button><button class="button small secondary" data-open-person="${item.person_id}">Ouvrir</button></div></article>`).join('')||emptyState({text: 'Aucune hypothèse pour l’instant', icon:'💡',hint:'Les hypothèses s’ajoutent depuis la fiche d’une personne.'})}</div></section>`;bindTableLinks();}
    async function renderBranches(token=++state.workspaceToken){
        const data=await api('branches');if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='branches')return;
        const rootField=id=>window.LCNDA_PICKER.pickerField({name:'root_person_id',kind:'person',value:id||null}),setRoot=id=>{$('#branch-form [data-branch-root]').innerHTML=rootField(id);}; // la personne se choisit par son nom, jamais par un numéro
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Branches`),help:`<b class="ui-ph-count">${plural(data.branches.length,'branche')}</b> · Une branche sert à isoler une lignée ou un dossier de travail : Dupont de Corrèze, branche Martin, piste incertaine, etc.`})}
        <div class="ui-notice ui-notice-info branch-merge" data-branch-merge><span class="ui-notice-ico" aria-hidden="true">🌳</span><div><p>${escapeHtml(i18n('Pour réunir ton arbre et celui d’une autre personne (un cousin, un autre logiciel), c’est la page « Fusionner un arbre » : tu décides fiche par fiche.'))}</p><button type="button" class="button small secondary" data-branch-fusion>${escapeHtml(i18n('Fusionner un arbre'))}</button></div></div>
        <form class="maintenance-panel" id="branch-form"><h3>Créer / modifier une branche</h3><input type="hidden" name="id"><div class="form-grid" style="padding:0"><label>Nom<input name="name" required placeholder="Branche DURAND — Valombre"></label><div><span class="pk-lab">Personne racine</span><div data-branch-root>${rootField()}</div></div><label>Couleur<input type="color" name="color" value="#0066cc"></label><label class="span-2">Description<textarea name="description" rows="3" placeholder="Pourquoi cette branche existe, ce qu’elle contient, ce qui reste à vérifier…"></textarea></label></div><div class="page-actions"><button class="button" type="submit">Enregistrer la branche</button><button class="button secondary" type="button" id="branch-current">Utiliser la personne affichée</button><button class="button secondary" type="reset">Vider</button></div></form>
        <div class="branch-grid">${data.branches.map(branch=>`<article class="branch-card" style="--branch-color:${escapeHtml(branch.color||'#0066cc')}"><span></span><div><h3>${escapeHtml(branch.name)}</h3><p>${escapeHtml(branch.description||'Aucune description.')}</p><small>Racine : ${escapeHtml(branch.root_name||'non définie')} · ${plural(Number(branch.people_count||0),'personne')}</small></div><div class="page-actions"><button class="button small secondary" data-edit-branch="${branch.id}">Modifier</button>${branch.root_person_id?`<button class="button small secondary" data-open-person="${branch.root_person_id}">Ouvrir racine</button>`:''}${actionButton('delete','Supprimer',`data-delete-branch="${branch.id}"`)}</div></article>`).join('')||emptyState({text: 'Aucune branche pour l’instant', icon:'🌿',action:{label:'＋ Nouvelle branche',attrs:'data-empty-focus="#branch-form [name=name]"'}})}</div></section>`;
        const form=$('#branch-form');$('#branch-current').addEventListener('click',()=>setRoot(state.currentPersonId));form.addEventListener('reset',()=>{form.elements.id.value='';setRoot(null);});$('[data-branch-fusion]').addEventListener('click',()=>window.LCNDA_APP.openReglage('fusion',''));
        form.addEventListener('submit',async event=>{event.preventDefault();await api('save_branch',{}, {method:'POST',body:formObject(form)});toast('Branche enregistrée.');await renderBranches();});
        $$('[data-edit-branch]').forEach(button=>button.addEventListener('click',()=>{const branch=data.branches.find(item=>Number(item.id)===Number(button.dataset.editBranch));if(!branch)return;form.elements.id.value=branch.id;form.elements.name.value=branch.name||'';setRoot(branch.root_person_id);form.elements.color.value=branch.color||'#0066cc';form.elements.description.value=branch.description||'';form.scrollIntoView({behavior:'smooth',block:'start'});}));
        $$('[data-delete-branch]').forEach(button=>button.addEventListener('click',async()=>{/* H7 : supprimée tout de suite (les personnes restent), « ↶ Annuler » la remet avec ses membres */const id=Number(button.dataset.deleteBranch);await window.LCNDA_APP.deleteWithUndo({action:'delete_branch',body:{id},type:'branch',id,message:'Branche supprimée',after:async()=>{if(state.module!=='maintenance'||state.maintenanceTab!=='branches')return;try{await renderBranches();}catch(error){console.error(error);}}});}));
        bindTableLinks();
    }
    function renderBulk(token=++state.workspaceToken){if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='bulk')return;$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Patronymes`),help:`Rattache un nom à une famille normalisée ou corrige réellement plusieurs fiches. En cas de correction, l’ancien nom est automatiquement conservé comme variante historique.`})}<form class="maintenance-panel" id="bulk-form"><h3>Traiter un patronyme</h3><div class="form-grid" style="padding:0"><label>Nom exact à trouver<input name="match" required placeholder="Dupond"></label><label>Groupe ou nom corrigé<input name="group" required placeholder="Dupont"></label><label class="ui-toggle" style="grid-column:1/-1"><input type="checkbox" name="replace_written"><i></i>Corriger aussi le nom inscrit sur toutes les fiches concernées</label></div><p>Sans cette option, « Dupond » reste affiché mais rejoint le groupe « Dupont ». Avec l’option, le nom devient « Dupont » et « Dupond » est archivé comme ancienne variante.</p><button class="button" type="submit">Prévisualiser puis appliquer</button></form></section><section class="page" style="margin-top:1.5rem">${window.LCNDA_UI.pageHeader({title:i18n(`OCR / HTR sur plusieurs documents`),help:`${i18n('Sélectionne plusieurs documents images et lance la reconnaissance de texte en une seule fois, plutôt que d’ouvrir chaque document un par un.')} ${i18n('Comme pour la reconnaissance individuelle, le texte détecté est toujours <strong>ajouté à la fin</strong> de la transcription existante de chaque document, jamais en remplacement, puis enregistré automatiquement. Uniquement disponible pour les images (pas pour les PDF).')}`})}<div class="maintenance-panel" id="ocr-batch-panel"><h3>1. Choisir les documents</h3><div class="form-grid" style="padding:0"><label>Recherche (titre, nom de fichier, cote…)<input type="text" id="ocr-batch-search" placeholder="Ex : acte, Dupont, 1875…"></label><label class="ui-toggle span-2" style="display:flex;grid-template-columns:auto 1fr;align-items:center"><input type="checkbox" id="ocr-batch-only-empty" checked><i></i>Afficher seulement les documents sans transcription</label></div><div class="page-actions" style="padding:0 0 .8rem;flex-wrap:wrap"><button class="button small secondary" type="button" id="ocr-batch-load">Charger les documents</button><button class="button small secondary" type="button" id="ocr-batch-select-all" disabled>Tout sélectionner</button><button class="button small secondary" type="button" id="ocr-batch-select-none" disabled>Tout désélectionner</button></div><div id="ocr-batch-list" style="max-height:420px;overflow:auto;border:1px solid var(--border,#ddd);border-radius:8px;padding:.4rem"></div><h3>2. Choisir le moteur</h3><div class="form-grid" style="padding:0"><label class="span-2" style="display:flex;gap:1.5rem;align-items:center;grid-template-columns:none"><span class="checkbox-line"><input type="radio" name="ocr-batch-engine" value="ocr" id="ocr-batch-engine-ocr" checked> 🔎 OCR (texte tapuscrit, dans le navigateur)</span><span class="checkbox-line"><input type="radio" name="ocr-batch-engine" value="htr" id="ocr-batch-engine-htr"> ✍ HTR (texte manuscrit, service local)</span></label><label>Langue (HTR)<select id="ocr-batch-language" class="lightbox-input compact"><option value="fra">Français</option><option value="eng">Anglais</option><option value="lat">Latin</option><option value="spa">Espagnol</option><option value="deu">Allemand</option><option value="nld">Néerlandais</option><option value="por">Portugais</option><option value="pol">Polonais</option><option value="rus">Russe</option><option value="dan">Danois</option><option value="swe">Suédois</option><option value="fin">Finlandais</option><option value="nor">Norvégien</option><option value="srp">Serbe</option><option value="hrv">Croate</option><option value="ces">Tchèque</option><option value="slk">Slovaque</option><option value="ron">Roumain</option><option value="ukr">Ukrainien</option><option value="yid">Yiddish</option></select></label><label>Modèle (HTR)<select id="ocr-batch-model" class="lightbox-input compact"><option value="fr-actes">Français · manuscrit généalogique</option><option value="en-handwritten">Anglais · handwritten</option><option value="latin-medieval">Latin / médiéval · ancien</option><option value="spanish-historical">Espagnol · historique</option><option value="german-19">Allemand · registres XIXe</option><option value="dutch-experimental">Néerlandais · expérimental</option><option value="portuguese-16-19">Portugais · XVIe-XIXe</option><option value="polish-experimental">Polonais · expérimental</option><option value="russian-cyrillic">Russe / cyrillique · ancien</option><option value="danish-old-norse">Danois · nordique ancien</option><option value="swedish-old-norse">Suédois · nordique ancien</option><option value="finnish-experimental">Finlandais · expérimental</option><option value="norwegian-old-norse">Norvégien · nordique ancien</option><option value="serbian-cyrillic-old">Serbe · cyrillique ancien</option><option value="croatian-experimental">Croate · expérimental</option><option value="czech-bohemia-19">Tchèque · Bohême XIXe</option><option value="slovak-experimental">Slovaque · expérimental</option><option value="romanian-experimental">Roumain · expérimental</option><option value="ukrainian-cyrillic-old">Ukrainien · cyrillique ancien</option><option value="yiddish-hebrew-script">Yiddish · alphabet hébreu à installer</option></select></label></div><div class="page-actions" style="padding:0 0 .8rem"><button class="button" type="button" id="ocr-batch-run" disabled>${i18n('Lancer sur {n}',{n:plural(0,'document sélectionné','documents sélectionnés')})}</button></div><div id="ocr-batch-progress" hidden><p id="ocr-batch-progress-text"></p><div id="ocr-batch-log" style="max-height:260px;overflow:auto;font-size:.85rem"></div></div></div></section>`;initOcrBatchPanel();$('#bulk-form').addEventListener('submit',async event=>{event.preventDefault();const values=formObject(event.currentTarget);const preview=await api('bulk_preview',{match:values.match});if(!preview.count){toast('Aucune personne ne porte exactement ce nom.','error');return;}const action=values.replace_written?'corriger le nom inscrit en conservant une variante':'rattacher au groupe';if(!await confirmBox(i18n(Number(preview.count)<2?'{n} sera concernée. Confirmer pour {action} ?':'{n} seront concernées. Confirmer pour {action} ?',{n:plural(preview.count,'personne'),action:i18n(action)}),{title:'Corriger en masse ?',okLabel:'Confirmer',danger:false}))return;const result=await api('bulk_group',{}, {method:'POST',body:values});toast(result.result.renamed?i18n(Number(result.result.count)<2?'{n} et ancien nom conservé.':'{n} et anciens noms conservés.',{n:plural(result.result.count,'nom corrigé','noms corrigés')}):i18n(Number(result.result.count)<2?'{n} rattachée au groupe.':'{n} rattachées au groupe.',{n:plural(result.result.count,'personne')}));});}
    function initOcrBatchPanel(){
        const list=$('#ocr-batch-list'),loadBtn=$('#ocr-batch-load'),selectAllBtn=$('#ocr-batch-select-all'),selectNoneBtn=$('#ocr-batch-select-none'),runBtn=$('#ocr-batch-run'),searchInput=$('#ocr-batch-search'),onlyEmptyInput=$('#ocr-batch-only-empty'),progressWrap=$('#ocr-batch-progress'),progressText=$('#ocr-batch-progress-text'),logEl=$('#ocr-batch-log');
        if(!list||!loadBtn||!runBtn)return;
        const ensureSelectOptions=(select,options)=>{
            if(!select)return;
            const existing=new Set([...select.options].map(option=>option.value));
            options.forEach(([value,label])=>{
                if(existing.has(value))return;
                const option=document.createElement('option');
                option.value=value;
                option.textContent=label;
                select.append(option);
            });
        };
        const ocrLanguageOptions=[['fra','Français'],['eng','Anglais'],['spa','Espagnol'],['deu','Allemand'],['ita','Italien'],['nld','Néerlandais'],['por','Portugais'],['pol','Polonais'],['dan','Danois'],['nor','Norvégien'],['swe','Suédois'],['fin','Finlandais'],['ces','Tchèque'],['hun','Hongrois'],['slk','Slovaque'],['est','Estonien'],['lav','Letton'],['lit','Lituanien'],['gle','Irlandais'],['hrv','Croate'],['ell','Grec'],['yid','Yiddish']];
        const htrLanguageOptions=[['ita','Italien'],['hun','Hongrois'],['est','Estonien'],['lav','Letton'],['lit','Lituanien'],['gle','Irlandais'],['ell','Grec']];
        const htrModelOptions=[['italian-medieval','Italien · médiéval / ancien'],['hungarian-experimental','Hongrois · expérimental'],['estonian-experimental','Estonien · expérimental'],['latvian-experimental','Letton · expérimental'],['lithuanian-experimental','Lituanien · expérimental'],['irish-experimental','Irlandais · expérimental'],['greek-historical','Grec · modèle à installer']];
        const htrLanguageSelect=$('#ocr-batch-language');
        if(htrLanguageSelect&&!$('#ocr-batch-ocr-language')){
            htrLanguageSelect.closest('label')?.insertAdjacentHTML('beforebegin',`<label>Langue (OCR)<select id="ocr-batch-ocr-language" class="lightbox-input compact">${ocrLanguageOptions.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>`);
        }
        if(htrLanguageSelect?.closest('label'))htrLanguageSelect.closest('label').hidden=true;
        ensureSelectOptions(htrLanguageSelect,htrLanguageOptions);
        ensureSelectOptions($('#ocr-batch-model'),htrModelOptions);
        let batchItems=[];
        const itemLabel=item=>item.title||item.filename||('Document #'+item.id);
        function selectedItems(){return batchItems.filter(item=>item.__checked);}
        function updateRunButton(){const count=selectedItems().length;runBtn.disabled=count===0;runBtn.textContent=i18n('Lancer sur {n}',{n:plural(count,'document sélectionné','documents sélectionnés')});}
        function renderList(){
            if(!batchItems.length){list.innerHTML=empty('Aucun document trouvé pour ces critères.',{icon:'📄'});selectAllBtn.disabled=true;selectNoneBtn.disabled=true;updateRunButton();return;}
            selectAllBtn.disabled=false;selectNoneBtn.disabled=false;
            list.innerHTML=batchItems.map(item=>`<label class="checkbox-line" style="align-items:flex-start;padding:.35rem 0;border-bottom:1px solid var(--border,#eee)"><input type="checkbox" data-ocr-batch-check="${item.id}" ${item.__checked?'checked':''}><span style="display:flex;gap:.6rem;align-items:center;flex:1"><span style="width:44px;height:44px;flex:none;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:6px;background:#f2f2f2">${item.thumbnail?`<img src="media/${encodeURIComponent(item.thumbnail)}" alt="" style="width:100%;height:100%;object-fit:cover">`:'▣'}</span><span><strong>${escapeHtml(itemLabel(item))}</strong><br><small>${item.transcription?'Transcription existante — le texte sera ajouté à la suite':'Aucune transcription pour l’instant'}</small></span></span></label>`).join('');
            $$('[data-ocr-batch-check]',list).forEach(input=>input.addEventListener('change',event=>{
                const id=Number(event.currentTarget.dataset.ocrBatchCheck);
                const item=batchItems.find(row=>Number(row.id)===id);
                if(item)item.__checked=event.currentTarget.checked;
                updateRunButton();
            }));
            updateRunButton();
        }
        async function loadItems(){
            loadBtn.disabled=true;loadBtn.textContent='Chargement…';
            try{
                const q=searchInput.value.trim();
                const data=await api('list',{type:'media',q,limit:150});
                const onlyEmpty=onlyEmptyInput.checked;
                const previousChecked=new Set(selectedItems().map(item=>Number(item.id)));
                batchItems=(data.rows||[]).filter(row=>normalizedMediaType(row)==='image').filter(row=>!onlyEmpty||!row.transcription).map(row=>({...row,__checked:previousChecked.has(Number(row.id))}));
                renderList();
            }catch(error){
                toast(error.message,'error');
            }finally{
                loadBtn.disabled=false;loadBtn.textContent='Charger les documents';
            }
        }
        loadBtn.addEventListener('click',loadItems);
        selectAllBtn.addEventListener('click',()=>{batchItems.forEach(item=>item.__checked=true);renderList();});
        selectNoneBtn.addEventListener('click',()=>{batchItems.forEach(item=>item.__checked=false);renderList();});
        runBtn.addEventListener('click',async()=>{
            const items=selectedItems();
            if(!items.length)return;
            const engine=$('input[name="ocr-batch-engine"]:checked')?.value||'ocr';
            const ocrLanguage=$('#ocr-batch-ocr-language')?.value||'fra';
            const model=$('#ocr-batch-model')?.value||'fr-actes';
            const language=htrLanguageForModel(model);
            const modelLabel=$('#ocr-batch-model')?.selectedOptions?.[0]?.textContent||model;
            if(!await confirmBox('Le texte détecté sera ajouté à la fin de chaque transcription existante, puis chaque document sera enregistré automatiquement au fur et à mesure.',{title:`Lancer la reconnaissance ${engine==='htr'?'HTR (manuscrit)':'OCR (tapuscrit)'} sur ${plural(items.length,'document')} ?`,okLabel:'Lancer la reconnaissance',danger:false}))return;
            runBtn.disabled=true;loadBtn.disabled=true;selectAllBtn.disabled=true;selectNoneBtn.disabled=true;
            progressWrap.hidden=false;logEl.innerHTML='';
            let done=0,errors=0,Tesseract=null;
            if(engine==='ocr'){
                progressText.textContent='Chargement du moteur OCR…';
                try{Tesseract=await loadOcrEngine();}catch(error){
                    toast(error.message||'Échec du chargement du moteur OCR.','error');
                    progressText.textContent=error.message||'Échec du chargement du moteur OCR.';
                    runBtn.disabled=false;loadBtn.disabled=false;selectAllBtn.disabled=false;selectNoneBtn.disabled=false;
                    return;
                }
            }
            for(const item of items){
                progressText.textContent=`Traitement ${done+1} / ${items.length} — ${itemLabel(item)}`;
                const logLine=document.createElement('div');
                logLine.textContent=`⏳ ${itemLabel(item)}…`;
                logEl.append(logLine);
                logEl.scrollTop=logEl.scrollHeight;
                try{
                    if(normalizedMediaType(item)!=='image')throw new Error('reconnaissance disponible uniquement sur les images');
                    let recognized='';
                    if(engine==='ocr'){
                        const imgSrc=`media/${encodeURIComponent(item.filename)}`;
                        const result=await Tesseract.recognize(imgSrc,ocrLanguage);
                        recognized=(result?.data?.text||'').trim();
                    }else{
                        const data=await api('htr_recognize',{}, {method:'POST',body:{media_id:item.id,model,language}});
                        recognized=(data?.result?.text||'').trim();
                    }
                    if(!recognized){
                        logLine.textContent=i18n('— {name} : aucun texte détecté.',{name:itemLabel(item)});
                    }else{
                        const current=item.transcription||'';
                        const separator=current.trim()?`\n\n${engine==='htr'?i18n('— Texte détecté par HTR ({modele}, à relire) —',{modele:modelLabel}):i18n('— Texte détecté par OCR (à relire) —')}\n`:'';
                        const transcription=current+separator+recognized;
                        await api('save_media_transcription',{}, {method:'POST',body:{media_id:item.id,transcription}});
                        item.transcription=transcription;
                        logLine.textContent=i18n('✓ {name} : texte ajouté ({n}), enregistré.',{name:itemLabel(item),n:plural(recognized.length,'caractère')});
                    }
                }catch(error){
                    errors++;
                    logLine.textContent=i18n('✗ {name} : {err}.',{name:itemLabel(item),err:i18n(error.message||'échec de la reconnaissance')});
                }
                done++;
                logEl.scrollTop=logEl.scrollHeight;
            }
            progressText.textContent=errors?i18n('Terminé : {a}, {b}.',{a:plural(done,'document traité','documents traités'),b:plural(errors,'erreur')}):i18n('Terminé : {a}.',{a:plural(done,'document traité','documents traités')});
            toast(errors?`${plural(done-errors,'document traité','documents traités')}, ${plural(errors,'erreur')}.`:i18n('{n} avec succès.',{n:plural(done,'document traité','documents traités')}), errors?'error':'');
            runBtn.disabled=false;loadBtn.disabled=false;selectAllBtn.disabled=false;selectNoneBtn.disabled=false;
            renderList();
        });
        updateRunButton();
    }
    async function renderChanges(token=++state.workspaceToken){
        const data=await api('changes');
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='changes')return;
        const allActions=[...new Set(data.changes.map(row=>changeWord(row.action)))]; // des mots simples : Ajouté, Modifié, Supprimé…
        let activeFilter=state.changesFilter||'all';
        const bindRestoreButtons=()=>{
            $$('[data-restore-change]').forEach(button=>button.addEventListener('click',async()=>{
                if(!button.hasAttribute('data-restore-merge')&&!await confirmBox('L’élément supprimé sera remis dans la base.',{title:'Restaurer cette suppression ?',okLabel:'Restaurer',danger:false}))return;
                button.disabled=true;
                try{
                    const restored=await api('restore_change',{}, {method:'POST',body:{id:button.dataset.restoreChange}});
                    toast(restoreDoneText(restored));
                    await renderChanges();
                }catch(error){
                    button.disabled=false;
                    toast(error.message,'error');
                }
            }));
        };
        // C6 : « N modifications · Trier : [menu] » et « Voir les 50 suivantes ↓ »
        let changeSort=window.LCNDA_UI?.sortOf?window.LCNDA_UI.sortOf('reglages-journal','recent'):'recent',changeShown=50,changeBar=null,changeMore=null;
        const renderList=()=>{
            let filtered=activeFilter==='all'?data.changes:data.changes.filter(row=>changeWord(row.action)===activeFilter);
            if(changeSort==='old')filtered=[...filtered].reverse();
            const UI=window.LCNDA_UI,list=$('#change-list');
            if(UI?.sortBar&&!changeBar){changeBar=UI.sortBar({count:filtered.length,label:'modification',feminine:true,value:changeSort,options:[['recent','Les plus récentes'],['old','Les plus anciennes']],onChange:v=>{changeSort=v;UI.setSort?.('reglages-journal',v);changeShown=50;renderList();}});list.before(changeBar);}
            if(UI?.moreButton&&!changeMore){changeMore=UI.moreButton({remaining:0,step:50,feminine:true,onClick:()=>{changeShown+=50;renderList();}});list.after(changeMore);}
            changeBar?.setCount(filtered.length);changeMore?.update(filtered.length-changeShown);
            if(changeMore)filtered=filtered.slice(0,changeShown);
            list.innerHTML=filtered.map(row=>{
                const label=row.entity_label||i18n('Élément');
                const technical=changeWord(row.action);
                const restoreButton=row.restore_available
                    ? `<button class="button small secondary" data-restore-change="${row.id}"${row.action==='merge'?' data-restore-merge':''}>${row.action==='merge'?i18n('↶ Annuler la fusion'):i18n('Restaurer')}</button>`
                    : row.restore_blocked
                        ? `<button class="button small secondary is-disabled" disabled title="${escapeHtml(row.restore_block_reason||'Restauration bloquée')}">${i18n('Restaurer')}</button>`
                        : '';
                return `<article class="change-card change-card-framed">${window.LCNDA_UI?.when?.(row.created_at)||`<time>${escapeHtml(row.created_at)}</time>`}<div class="item-title-row"><div><h3>${escapeHtml(row.summary||row.action)}</h3><p><strong>${escapeHtml(label)}</strong> · ${escapeHtml(technical)}${row.entity_type==='source'&&Number(row.entity_id)>0&&row.action!=='delete'?` <button type="button" class="link-button" data-lio2-open="source:${Number(row.entity_id)}">📚 ${escapeHtml(i18n('Ouvrir la source'))} ↗</button>`:''}</p>${row.changed_fields?.length?`<small>${i18n('Champs modifiés : {list}',{list:escapeHtml(row.changed_fields.slice(0,8).join(', '))+(row.changed_fields.length>8?'…':'')})}</small>`:''}${row.restore_blocked?`<small class="cell-muted">${escapeHtml(row.restore_block_reason||'Restauration bloquée')}</small>`:''}</div>${restoreButton}</div></article>`;
            }).join('')||empty('Aucune modification pour ce filtre.',{icon:'🕘'});
            bindRestoreButtons();
        };
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Modifications`),help:`Les modifications effectuées depuis ce site sont enregistrées ici.`})}<div class="change-filter-bar"><button class="button small${activeFilter==='all'?' is-active':''}" data-change-filter="all">Tous</button>${allActions.map(action=>`<button class="button small${activeFilter===action?' is-active':''}" data-change-filter="${escapeHtml(action)}">${escapeHtml(action)}</button>`).join('')}</div><div class="change-timeline" id="change-list"></div></section>`;
        renderList();
        bindTableLinks();
        window.LCNDA_EXT?.journalPeriode?.mount?.($('#workspace .page')); // 🗓 Ce qui a changé entre deux dates (heritage-journal-periode.js)
        $$('[data-change-filter]').forEach(btn=>btn.addEventListener('click',()=>{
            activeFilter=btn.dataset.changeFilter;changeShown=50;
            state.changesFilter=activeFilter;
            $$('[data-change-filter]').forEach(b=>b.classList.toggle('is-active',b===btn));
            renderList();
        }));
    }

    async function renderEventTypes(token=++state.workspaceToken){
        const data=await api('event_types_admin');
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='event_types')return;

        // Trier alphabétiquement (déjà fait côté serveur, on garde l'ordre)
        const types=data.event_types||[];

        const scopeLabel=s=>s==='family'?'Famille':'Personne';
        const usageBadge=n=>n>0?`<span class="event-type-usage">${Number(n).toLocaleString('fr-FR')} evt</span>`:`<span class="event-type-usage is-zero">0 evt</span>`;

        const rows=types.map(t=>`<tr class="event-type-row">
          <td><span class="event-icon" style="--event-color:${escapeHtml(/^#[0-9a-f]{6}$/i.test(String(t.color||''))?t.color:'#0066cc')}">${typeGlyph(t.icon,t.gedcom_tag)}</span></td>
          <td><strong class="event-type-label">${escapeHtml(t.label)}</strong><small class="event-type-sub muted">${escapeHtml(scopeLabel(t.scope))}${t.gedcom_tag?` · ${escapeHtml(t.gedcom_tag)}`:''}<span class="evt-etroit"> · ${Number(t.usage_count)||0} evt</span></small></td>
          <td class="evt-large">${escapeHtml(scopeLabel(t.scope))}</td>
          <td class="evt-large">${escapeHtml(t.gedcom_tag||'—')}</td>
          <td><input type="color" class="event-type-color-input" data-color-event-type="${t.id}" value="${escapeHtml(t.color||'#0066cc')}" title="Changer la couleur" aria-label="${i18n('Couleur de « {name} »',{name:escapeHtml(t.label)})}"></td>
          <td><select class="event-type-icon-select" data-ui-icons="event" data-icon-event-type="${t.id}" title="Changer le pictogramme" aria-label="${i18n('Pictogramme de « {name} »',{name:escapeHtml(t.label)})}">${eventIconOptionsHtml(t.icon)}</select></td>
          <td><label class="event-type-artistic-check" title="Lier au mode Artiste : masqué pour les personnes non artistes"><input type="checkbox" class="event-type-artistic-cb" data-artistic-event-type="${t.id}" ${Number(t.is_artistic)?'checked':''} aria-label="Artistique"> Artiste</label>${Number(t.is_artistic)?`<input type="text" class="event-type-fields-input" data-fields-event-type="${t.id}" value="${escapeHtml((()=>{try{return (JSON.parse(t.custom_fields||'[]')||[]).join(', ');}catch(_){return '';}})())}" placeholder="Dimensions, Technique…" title="Champs spécifiques à l'œuvre, séparés par des virgules">`:''}</td>
          <td class="evt-usage">${usageBadge(t.usage_count)}</td>
          <td><div class="event-type-actions">
            <button class="button small secondary" data-edit-event-type="${t.id}">Renommer</button>
            ${Number(t.usage_count)===0?`<button class="button small danger" data-delete-event-type="${t.id}" data-label="${escapeHtml(t.label)}">Supprimer</button>`:`<span class="muted" style="font-size:.8em">En usage</span>`}
          </div></td>
        </tr>`).join('');

        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Types d’événements`),help:`<b class="ui-ph-count">${plural(types.length,'type')}</b> · Modifier les noms, couleurs et pictogrammes, ajouter de nouveaux types ou supprimer ceux qui ne sont rattachés à aucun événement. Classés par ordre alphabétique. Les types « Artiste » peuvent avoir des champs spécifiques (dimensions, durée…) qui n'apparaissent que pour ce type d'œuvre.`})}

<section class="create-type-panel">
  <h3>Créer un type</h3>
  <form id="event-type-admin-form" class="create-type-form">
    <label class="name-field">Nom<input name="label" required placeholder="Jugement de naissance…" autocomplete="off"></label>
    <label>Portée<select name="scope"><option value="person">Personne</option><option value="family">Famille</option></select></label>
    <label>Couleur<input type="color" name="color" value="#0066cc"></label>
    <div class="create-type-last-group"><span class="create-type-field-label">Pictogramme</span><div style="display:flex;align-items:center;gap:10px"><select name="icon" data-ui-icons="event" style="flex:1;min-width:0">${eventIconOptionsHtml('diamond')}</select><label class="checkbox-line create-type-artistic-inline" style="margin:0;white-space:nowrap;flex-shrink:0"><input type="checkbox" name="is_artistic" value="1" id="create-type-is-artistic"> Artiste</label><button class="button" type="submit" style="padding:9px 22px;flex-shrink:0">Créer le type</button></div></div>
    <label class="span-2" id="create-type-fields-wrap" hidden>Champs spécifiques à l'œuvre (séparés par des virgules)<input name="custom_fields" placeholder="ex. Dimensions, Technique, Lieu de conservation" autocomplete="off"></label>
  </form>
</section>

<section class="maintenance-panel full-width" style="overflow:hidden;margin-top:1.5rem">
  <div class="data-table-wrap evt-types-cadre"><table class="data-table" id="event-types-table">
    <colgroup><col class="evt-c1"><col><col class="evt-c3 evt-large"><col class="evt-c4 evt-large"><col class="evt-c5"><col class="evt-c6"><col class="evt-c7"><col class="evt-c8 evt-usage"><col class="evt-c9"></colgroup>
    <thead><tr><th></th><th>Nom</th><th class="evt-large">Portée</th><th class="evt-large">Tag GEDCOM</th><th>Couleur</th><th>Pictogramme</th><th title="${i18n('Champs œuvre')}">Artiste</th><th class="evt-usage">Utilisation</th><th></th></tr></thead>
    <tbody id="event-types-body">${rows}</tbody>
  </table></div>
</section>

</section>`;

        // Afficher le champ "champs spécifiques" seulement si Artiste est cochée
        const createIsArtistic=$('#create-type-is-artistic');const createFieldsWrap=$('#create-type-fields-wrap');
        if(createIsArtistic&&createFieldsWrap){createIsArtistic.addEventListener('change',()=>{createFieldsWrap.hidden=!createIsArtistic.checked;});}

        // Champs spécifiques (édition directe)
        $$('[data-fields-event-type]').forEach(input=>{
            input.addEventListener('change',async()=>{
                try{
                    await api('save_event_type',{},{method:'POST',body:{id:input.dataset.fieldsEventType,custom_fields:input.value}});
                    toast('Champs mis à jour.');
                    await reloadBootstrap();
                }catch(err){toast(err.message,'error');await renderEventTypes();}
            });
        });

        // Formulaire de création
        $('#event-type-admin-form').addEventListener('submit',async event=>{
            event.preventDefault();
            const body=formObject(event.currentTarget);
            try{
                await api('save_event_type',{},{method:'POST',body});
                toast('Type créé.');
                await reloadBootstrap();
                await renderEventTypes();
            }catch(err){toast(err.message,'error');}
        });

        // Couleur (édition directe)
        $$('[data-color-event-type]').forEach(input=>{
            input.addEventListener('change',async()=>{
                const row=input.closest('tr');const swatch=row.querySelector('.event-icon');
                if(swatch)swatch.style.setProperty('--event-color',input.value);
                try{
                    await api('save_event_type',{},{method:'POST',body:{id:input.dataset.colorEventType,color:input.value}});
                    toast('Couleur mise à jour.');
                    await reloadBootstrap();
                }catch(err){toast(err.message,'error');await renderEventTypes();}
            });
        });

        // Pictogramme (édition directe)
        $$('[data-icon-event-type]').forEach(select=>{
            select.addEventListener('change',async()=>{
                const row=select.closest('tr');const swatch=row.querySelector('.event-icon');
                try{
                    await api('save_event_type',{},{method:'POST',body:{id:select.dataset.iconEventType,icon:select.value}});
                    if(swatch)swatch.textContent=EVENT_ICON_GLYPHS[select.value]||swatch.textContent;
                    toast('Pictogramme mis à jour.');
                    await reloadBootstrap();
                }catch(err){toast(err.message,'error');await renderEventTypes();}
            });
        });

        // Renommer (inline edit)
        $$('[data-edit-event-type]').forEach(btn=>{
            btn.addEventListener('click',()=>{
                const row=btn.closest('tr');
                const labelCell=row.querySelector('.event-type-label');
                const currentLabel=labelCell.textContent;
                const typeId=btn.dataset.editEventType;
                const input=document.createElement('input');
                input.value=currentLabel;input.className='inline-edit-input';
                labelCell.replaceWith(input);input.select();
                btn.textContent='Valider';btn.dataset.validatingEventType=typeId;delete btn.dataset.editEventType;

                const save=async()=>{
                    const newLabel=input.value.trim();
                    if(!newLabel){toast('Le nom ne peut pas être vide.','error');return;}
                    if(newLabel===currentLabel){await renderEventTypes();return;}
                    try{
                        await api('save_event_type',{},{method:'POST',body:{id:typeId,label:newLabel}});
                        toast('Type renommé.');
                        await reloadBootstrap();
                        await renderEventTypes();
                    }catch(err){toast(err.message,'error');}
                };
                btn.addEventListener('click',save,{once:true});
                input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();save();}if(e.key==='Escape')renderEventTypes();});
            });
        });

        // Artistique (toggle inline)
        $$('[data-artistic-event-type]').forEach(cb=>{
            cb.addEventListener('change',async()=>{
                try{
                    await api('save_event_type',{},{method:'POST',body:{id:cb.dataset.artisticEventType,is_artistic:cb.checked?1:0}});
                    await reloadBootstrap();
                }catch(err){toast(err.message,'error');await renderEventTypes();}
            });
        });

        // Supprimer
        $$('[data-delete-event-type]').forEach(btn=>{
            btn.addEventListener('click',async()=>{
                /* R7 : supprimé tout de suite, « ↶ Annuler » le remet (lib/recherche_outils.php) */
                const label=btn.dataset.label||'ce type';
                const redraw=async()=>{await reloadBootstrap();if(state.module==='maintenance'&&state.maintenanceTab==='event_types')await renderEventTypes();};
                try{
                    const r=await api('ro_row_trash',{},{method:'POST',body:{table:'event_types',id:Number(btn.dataset.deleteEventType)}});
                    await redraw();
                    roUndo(i18n('Type « {name} » supprimé',{name:label}),(r?.result||r).undo_id,redraw);
                }catch(err){toast(err.message,'error');}
            });
        });
    }
    function renderAnalyseResult(data){
        const existingPersons=data.existing_persons||0;
        const fusionWarning=data.fusion_needed?`<div class="import-fusion-warning">${i18n('<strong>⚠️ Fusion requise</strong> — La base contient déjà {n}. Veux-tu <strong>remplacer</strong> la base ou <strong>fusionner</strong> avec l’existant ? L’écran de dédoublonnage est disponible dans l’onglet <em>Fusion de doublons</em> après import.',{n:plural(existingPersons,'personne')})}</div>`:'';
        if(data.format==='sqlite'){
            const missing=data.missing_expected_tables?.length?`<p class="muted" style="color:var(--red)">Tables manquantes : ${data.missing_expected_tables.join(', ')}</p>`:'';
            const compat=data.compatible?'✅ Structure compatible':'⚠️ Structure incomplète ou différente';
            const rows=Object.entries(data.counts).map(([t,n])=>`<tr><td>${escapeHtml(t)}</td><td>${Number(n).toLocaleString('fr-FR')}</td></tr>`).join('');
            return `<div class="data-table-wrap" style="margin-top:.75rem"><p><strong>Base SQLite</strong> — ${compat}</p>${missing}<table class="data-table"><thead><tr><th>${i18n('Table')}</th><th>Lignes</th></tr></thead><tbody>${rows}</tbody></table>${fusionWarning}<p class="muted" style="font-size:.85em">ℹ️ Cette analyse ne change rien dans ta base. Pour faire entrer un arbre : « Fusionner un arbre » (ci-dessus) ; pour ouvrir une autre base : Réglages → Mes généalogies.</p></div>`;
        }
        if(data.format==='json'){
            const rows=Object.entries(data.summary||{}).map(([k,n])=>`<tr><td>${escapeHtml(k)}</td><td>${Number(n).toLocaleString('fr-FR')}</td></tr>`).join('');
            return `<div class="data-table-wrap" style="margin-top:.75rem"><p><strong>JSON</strong> — ${i18n('Clés : {list}',{list:(data.keys||[]).map(k=>escapeHtml(String(k))).join(', ')})}</p><table class="data-table"><thead><tr><th>Section</th><th>Entrées</th></tr></thead><tbody>${rows}</tbody></table>${fusionWarning}<p class="muted" style="font-size:.85em">ℹ️ Cette analyse ne change rien dans ta base. Pour faire entrer un arbre : « Fusionner un arbre » (ci-dessus) ; pour ouvrir une autre base : Réglages → Mes généalogies.</p></div>`;
        }
        if(data.format==='csv'){
            return `<div class="data-table-wrap" style="margin-top:.75rem"><p><strong>CSV</strong> — ${plural(data.row_count||0,'ligne')}</p><p class="muted">Colonnes : ${(data.headers||[]).map(k=>escapeHtml(String(k))).join(', ')}</p>${fusionWarning}<p class="muted" style="font-size:.85em">ℹ️ Cette analyse ne change rien dans ta base. Pour faire entrer un arbre : « Fusionner un arbre » (ci-dessus) ; pour ouvrir une autre base : Réglages → Mes généalogies.</p></div>`;
        }
        if(data.format==='mftpkg'){
            const sqliteNote=data.has_sqlite?'✅ Base SQLite détectée dans le paquet':'⚠️ Aucune base SQLite repérée dans le paquet';
            const entries=(data.entries||[]).slice(0,20).map(name=>`<tr><td>${escapeHtml(name)}</td></tr>`).join('');
            const more=data.entry_count>20?`<p class="muted" style="font-size:.85em">${i18n('… et {n}.',{n:plural(data.entry_count-20,'autre élément','autres éléments')})}</p>`:'';
            return `<div class="data-table-wrap" style="margin-top:.75rem"><p><strong>Mac Family Tree (.mftpkg)</strong> — ${i18n('{n} dans le paquet',{n:plural(data.entry_count||0,'élément')})} · ${i18n(sqliteNote)}</p><table class="data-table"><thead><tr><th>Contenu du paquet</th></tr></thead><tbody>${entries}</tbody></table>${more}${fusionWarning}<p class="muted" style="font-size:.85em">ℹ️ Cette analyse ne change rien dans ta base. Pour faire entrer un arbre : « Fusionner un arbre » (ci-dessus) ; pour ouvrir une autre base : Réglages → Mes généalogies.</p></div>`;
        }
        return `<p class="muted">Format non reconnu.</p>`;
    }
    function renderGedcomVerifyResult(data){
        const statusIcon=data.valid?'✅':'❌';
        const versionWarn=''; // 5.5.1 reste la version la plus lue par les autres logiciels (l'app l'exporte par défaut)
        const errHtml=(data.errors||[]).length?`<h4 style="color:var(--red);margin:.5rem 0 .25rem">Erreurs (${data.errors.length})</h4><ul>${data.errors.map(e=>`<li>${escapeHtml(e)}</li>`).join('')}</ul>`:'';
        const warnHtml=(data.warnings||[]).length?`<h4 style="color:var(--orange,#b35c00);margin:.5rem 0 .25rem">Avertissements (${data.warnings.length})</h4><ul>${data.warnings.map(w=>`<li>${escapeHtml(w)}</li>`).join('')}</ul>`:'';
        const preview=data.import_preview||{};
        const previewHtml=preview.rows?`<h4 style="margin:1rem 0 .35rem">Prévisualisation d'import</h4><p class="muted">${i18n('Analyse sans modifier la base : {a}, {b}, {c}.',{a:plural(Number(preview.create||0),'création'),b:plural(Number(preview.possible_merge||0),'fusion possible','fusions possibles'),c:plural(Number(preview.ignored||0),'ignorée')})}</p><table class="data-table"><thead><tr><th>Personne</th><th>Naissance</th><th>Action proposée</th></tr></thead><tbody>${preview.rows.map(row=>`<tr><td>${escapeHtml(row.name||'Sans nom')}</td><td>${escapeHtml(row.birth_year||'—')}</td><td>${row.status==='create'?i18n('Créer'):row.status==='possible_merge'?i18n('Fusion possible'):i18n('Ignorer')}${row.detail?` · ${escapeHtml(row.detail)}`:''}</td></tr>`).join('')}</tbody></table>`:'';
        return `<div class="data-table-wrap" style="margin-top:.75rem"><p><strong>${statusIcon} GEDCOM ${escapeHtml(data.version||'?')}</strong> · Encodage : ${escapeHtml(data.encoding||'?')} · ${plural(data.lines_total||0,'ligne')}</p>${versionWarn}<table class="data-table"><thead><tr><th>Type</th><th>Quantité</th></tr></thead><tbody>${Object.entries(data.counts||{}).map(([k,n])=>`<tr><td>${escapeHtml(k)}</td><td>${Number(n).toLocaleString('fr-FR')}</td></tr>`).join('')}</tbody></table>${previewHtml}${errHtml}${warnHtml}</div>`;
    }

    function safetyComparisonHtml(data){if(!data)return '';const s=data.summary||{};const names=rows=>rows?.length?`<ul>${rows.slice(0,12).map(row=>`<li>${escapeHtml(row.name||row)}</li>`).join('')}</ul>`:'';return `<section class="maintenance-panel"><h3>Résultat de comparaison</h3><p>${[plural(Number(s.persons_added||0),'personne ajoutée','personnes ajoutées'),plural(Number(s.persons_removed||0),'retirée','retirées'),plural(Number(s.dates_changed||0),'date modifiée','dates modifiées'),plural(Number(s.sources_new||0),'source nouvelle','sources nouvelles'),...(s.conflicts!==undefined?[plural(Number(s.conflicts||0),'conflit')]:[])].map(x=>escapeHtml(x).replace(/^([\d\s ., ]+)/,'<strong>$1</strong>')).join(' · ')}.</p>${names(data.persons_added)}${names(data.dates_changed)}${names(data.conflicts)}${names(data.sources_new)}</section>`;}
    async function renderDataSafetyTools(token=++state.workspaceToken){
        const [health,profiles]=await Promise.all([api('data_health_report'),api('database_profiles')]);if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='safety')return;
        const db=health.database||{},media=health.media||{},backups=health.backups||{};const files=media.orphan_files||[];const backupOptions=(backups.files||[]).map(file=>`<option value="${escapeHtml(file.name)}">${escapeHtml(file.name)} · ${formatFileSize(file.size)}</option>`).join('');const compareOptions=[...(profiles.databases||[]).filter(item=>!item.active).map(item=>`<option value="${escapeHtml(item.key)}">Base : ${escapeHtml(item.name)}</option>`),...(backups.files||[]).map(file=>`<option value="backup:${escapeHtml(file.name)}">Sauvegarde : ${escapeHtml(file.name)}</option>`)].join('');const history=(health.comparisons||[]).map(item=>`<li>${window.LCNDA_UI?.when?.(item.created_at)||escapeHtml(item.created_at)} · ${escapeHtml(item.source_name)} · ${plural(item.summary?.persons_added||0,'ajout')}, ${plural(item.summary?.dates_changed||0,'date modifiée','dates modifiées')}</li>`).join('');
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Sécurité & comparaison`),help:`Vérifie la santé de la base, les fichiers médias, les sauvegardes et les différences avant une fusion ou un import.`})}
<section class="maintenance-panel"><h3>Rapport de sauvegarde</h3><div class="form-grid"><p><strong>${i18n('Base')} :</strong> ${escapeHtml(db.key||'')} · ${formatFileSize(db.size||0)}</p><p><strong>Intégrité SQLite :</strong> ${escapeHtml(db.integrity||'inconnue')}</p><p><strong>Données :</strong> ${plural(db.counts?.persons||0,'personne')} · ${plural(db.counts?.media||0,'média')}</p><p><strong>Dernier test de restauration :</strong> ${backups.last_restore_test?`${escapeHtml(backups.last_restore_test.backup_name)} · ${escapeHtml(backups.last_restore_test.integrity)} · ${escapeHtml(backups.last_restore_test.tested_at)}`:'Jamais testé'}</p></div>${backupOptions?`<div class="page-actions"><select id="safety-backup-test">${backupOptions}</select><button class="button secondary" id="safety-test-backup">Tester cette sauvegarde</button></div>`:emptyState({icon:'💾',text:'Aucune sauvegarde locale pour l’instant',hint:'Les sauvegardes se rangent dans data/backups.'})}</section>
<section class="maintenance-panel"><h3>Fichiers médias</h3><p>${plural(Number(media.registered||0),'média enregistré','médias enregistrés')} · ${plural((media.missing||[]).length,'fichier manquant','fichiers manquants')} · ${plural(media.orphan_count||0,'fichier présent mais non rattaché','fichiers présents mais non rattachés')}.</p>${(media.missing||[]).length?`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>${i18n('Média')}</th><th>Fichier attendu</th><th>Réparer</th></tr></thead><tbody>${media.missing.map(item=>`<tr><td>${escapeHtml(item.title||i18n('Média #{id}',{id:item.id}))}</td><td><code>${escapeHtml(item.filename)}</code></td><td><input id="repair-media-${item.id}" list="safety-media-files" placeholder="Nom du fichier retrouvé"><button class="button small secondary" data-repair-media="${item.id}">Réparer</button></td></tr>`).join('')}</tbody></table></div><datalist id="safety-media-files">${files.map(file=>`<option value="${escapeHtml(file.name)}">`).join('')}</datalist>`:empty('Aucun fichier média manquant.',{icon:'✅'})}${files.length?`<p class="muted">${i18n('Fichiers non rattachés détectés : {list}',{list:files.slice(0,12).map(file=>escapeHtml(file.name)).join(' · ')+((media.orphan_count||0)>12?'…':'')})}</p>`:''}</section>
<section class="maintenance-panel"><h3>Base de test</h3><p>Duplique la base ouverte pour essayer un import ou une fusion sans modifier l’original. Les médias restent partagés : ne les supprime pas depuis la copie si tu veux préserver l’original.</p><form id="safety-clone-form" class="page-actions"><input name="name" required placeholder="Ex. essai-import-juillet"><button class="button" type="submit">Créer une copie de test</button></form><p id="safety-clone-result" class="muted"></p></section>
<section class="maintenance-panel"><h3>Comparer la base actuelle à une sauvegarde ou une autre base</h3><p>Rapport : personnes ajoutées ou retirées, dates modifiées et nouvelles sources. La comparaison ne modifie rien.</p>${compareOptions?`<div class="page-actions"><select id="safety-database-source">${compareOptions}</select><button class="button secondary" id="safety-compare-database">Comparer</button></div>`:'<p class="muted">Crée une copie de test ou une sauvegarde pour lancer une comparaison.</p>'}${history?`<details><summary>Journal des comparaisons récentes</summary><ul>${history}</ul></details>`:''}<div id="safety-database-result"></div></section>
<section class="maintenance-panel"><h3>Comparer deux GEDCOM</h3><p>Compare deux versions avant import : personnes ajoutées ou retirées, dates modifiées, nouvelles sources et conflits simples de chronologie.</p><form id="safety-gedcom-compare" class="form-grid"><label>GEDCOM de référence<input type="file" name="file_a" accept=".ged,.gedcom" required></label><label>Nouveau GEDCOM<input type="file" name="file_b" accept=".ged,.gedcom" required></label><div class="page-actions"><button class="button secondary" type="submit">Comparer les GEDCOM</button></div></form><div id="safety-gedcom-result"></div></section></section>`;
        $('#safety-test-backup')?.addEventListener('click',async()=>{try{const result=await api('test_backup_restore',{}, {method:'POST',body:{backup_name:$('#safety-backup-test').value}});toast(result.result.integrity==='ok'?'Sauvegarde lisible et intègre.':'Sauvegarde testée avec avertissement.');await renderDataSafetyTools();}catch(error){toast(error.message,'error');}});
        $$('[data-repair-media]').forEach(button=>button.addEventListener('click',async()=>{const filename=$(`#repair-media-${button.dataset.repairMedia}`)?.value.trim();if(!filename)return window.LCNDA_UI.fail($(`#repair-media-${button.dataset.repairMedia}`),'Indique le fichier retrouvé dans le dossier media.');try{await api('repair_media_path',{}, {method:'POST',body:{media_id:button.dataset.repairMedia,filename}});toast('Chemin du média réparé.');await renderDataSafetyTools();}catch(error){toast(error.message,'error');}}));
        $('#safety-clone-form')?.addEventListener('submit',async event=>{event.preventDefault();try{const result=await api('clone_database',{}, {method:'POST',body:formObject(event.currentTarget)});const copy=result;$('#safety-clone-result').innerHTML=`${i18n('Copie créée : <strong>{name}</strong>.',{name:escapeHtml(copy.name)})} <button class="button small secondary" id="safety-open-clone">Ouvrir cette copie</button>`;$('#safety-open-clone')?.addEventListener('click',async()=>{await api('switch_database',{}, {method:'POST',body:{key:copy.key}});location.reload();});}catch(error){toast(error.message,'error');}});
        $('#safety-compare-database')?.addEventListener('click',async()=>{const target=$('#safety-database-result');target.innerHTML=window.LCNDA_UI.spinner('Comparaison en cours…');try{const comparison=await api('compare_database',{source:$('#safety-database-source').value});await api('save_database_comparison_report',{}, {method:'POST',body:{source_name:comparison.source,summary:comparison.summary}});target.innerHTML=safetyComparisonHtml(comparison);}catch(error){target.innerHTML='';toast(error.message,'error');}});
        $('#safety-gedcom-compare')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,a=form.elements.file_a.files[0],b=form.elements.file_b.files[0],target=$('#safety-gedcom-result');if(!a||!b)return;target.innerHTML=window.LCNDA_UI.spinner('Comparaison en cours…');const fd=new FormData();fd.append('file_a',a);fd.append('file_b',b);fd.append('csrf',state.csrf);try{const response=await fetch('api.php?action=compare_gedcom',{method:'POST',headers:{'X-CSRF-Token':state.csrf},body:fd});const data=await response.json();if(!response.ok||data.error)throw new Error(data.error||'Comparaison impossible');target.innerHTML=safetyComparisonHtml(data);}catch(error){target.innerHTML='';toast(error.message,'error');}});
    }
    /** ⤒ Importer un arbre (K13) : 1. déposer · 2. « Voilà ce qui va entrer » (import_preview : nombres, logiciel d'origine, mises en garde ;
     *  le fichier est gardé côté serveur) · 3. import_pending → message H7 avec « ↶ Annuler » (import_undo). Aussi : LCNDA_APP.importTree(files). */
    function openTreeImport(files){
        const UI=window.LCNDA_UI;if(!UI?.openImportDialog)return;
        const n=(v,a,b)=>plural(Number(v)||0,a,b);
        return UI.openImportDialog({title:'Importer un arbre',accept:'.ged,.gedcom,.gramps,.gpkg,.zip,.gdz,.heredis,.mftpkg,.rmtree,.rmgc,.ftm,.gw,.json,.xml,.gno',what:'GEDCOM, Gramps, GedZip, Hérédis, MacFamilyTree, RootsMagic, GeneWeb, GEDCOM-X',noun:'personne',feminine:true,files,
            intro:'GEDCOM (aussi d’Ancestry, MyHeritage, Geneanet, FamilySearch, Legacy, Family Historian, Ancestris, webtrees…), Gramps (.gramps ou paquet .gpkg), GedZip, Hérédis, MacFamilyTree, RootsMagic (.rmtree, lu directement), GeneWeb (.gw), GEDCOM-X (.json ou .xml de FamilySearch). Family Tree Maker, Généatique et GenoPro : leur export GEDCOM.',
            analyze:async fs=>{
                const d=await importUpload('import_preview',fs[0]);
                const bits=[d.persons!=null?`<b>${escapeHtml(n(d.persons,'personne'))}</b>`:'',d.families?escapeHtml(n(d.families,'famille')):'',d.events?escapeHtml(n(d.events,'événement')):'',d.places?escapeHtml(n(d.places,'lieu','lieux')):'',d.sources?escapeHtml(n(d.sources,'source')):'',d.notes?escapeHtml(n(d.notes,'note')):'',d.media_local?escapeHtml(n(d.media_local,'média')):'',d.media_remote?escapeHtml(n(d.media_remote,'lien vers un média en ligne','liens vers des médias en ligne')):'',d.tags?escapeHtml(n(d.tags,'étiquette')):'',d.witnesses?escapeHtml(n(d.witnesses,'témoin, parrain ou marraine','témoins, parrains ou marraines')):''].filter(Boolean);
                const from=d.producer_label?` — fichier venu de <b>${escapeHtml(d.producer_label)}</b>`:'';
                const unknown=d.persons==null;
                return {count:Number(d.persons)||0,allowEmpty:unknown,data:d,noun:'personne',feminine:true,
                    summaryHtml:unknown?i18n('le fichier <b>{name}</b> (le nombre de fiches se voit à la fin de l’import)',{name:escapeHtml(d.producer_label||d.format||'')}):`${bits.join(', ')}${from}`,
                    notices:(d.notices||[]).map(x=>({kind:x.kind==='warn'?'warn':'info',text:x.text})),
                    goLabel:unknown?'⤒ Importer':undefined};
            },
            run:async an=>{
                const res=await api('import_pending',{},{method:'POST',body:{token:an.data.token}});
                const st=res.stats||{};window.LCNDA_APP.clearLineageCache?.();await reloadBootstrap();
                const warns=[...(Number(st.loops_skipped)?[`${n(st.loops_skipped,'lien familial impossible ignoré','liens familiaux impossibles ignorés')}`]:[]),...(Number(st.media_missing)?[i18n('{n} (la fiche existe, sans le fichier)',{n:n(st.media_missing,'média introuvable','médias introuvables')})]:[]),...(Array.isArray(st.warnings)?st.warnings.slice(0,8).map(String):[])];
                const box=$('#import-tree-result');
                if(box){box.innerHTML=`${UI.notice('ok',i18n('Import de « {name} » : {list}.',{name:an.data.name,list:[n(st.persons,'personne'),st.families?n(st.families,'famille'):'',st.events?n(st.events,'événement'):'',st.media?n(st.media,'média'):'',st.media_links?n(st.media_links,'média en ligne gardé comme lien','médias en ligne gardés comme liens'):'',st.witnesses?n(st.witnesses,'témoin relié','témoins reliés'):''].filter(Boolean).join(', ')}))}<div data-import-start></div>${warns.map(w=>UI.notice('warn',w)).join('')}${window.LCNDA_UI?.twoDigitNotice?.(st.two_digit)||''}<div data-import-report></div>`;startPersonNotice(box.querySelector('[data-import-start]'),st);window.LCNDA_EXT?.gedcomImportReport?.(box.querySelector('[data-import-report]'),st,an.data.name);} // 🔎 rapport de l'import (heritage-gedcom-rapport.js)
                const msg=`${n(st.persons,'personne importée','personnes importées')}${st.producer_label?` (${st.producer_label})`:''}.`;
                if(!res.undo)return {message:msg};
                return {message:msg,undo:async()=>{await api('import_undo',{},{method:'POST',body:{token:res.undo}});window.LCNDA_APP.clearLineageCache?.();await reloadBootstrap();if(box)box.innerHTML=UI.notice('info',i18n('Import de « {name} » annulé : tout ce qu’il avait ajouté a été retiré.',{name:an.data.name}));}};
            }});
    }
    /** ⭐ Après un import : qui est la personne n°1 (Sosa 1, de cujus) et pourquoi ; « Changer… » (avec ↶), ou, si la base
     *  avait déjà la sienne (gardée), la personne n°1 que le fichier désigne, à prendre en un clic (ticket #7). */
    function startPersonNotice(slot,st){
        if(!slot||!(st.start_person||st.start_kept))return;
        const UI=window.LCNDA_UI;
        const WHY={header:'le fichier la désigne comme personne de départ',sosa:'elle porte le numéro Sosa 1 dans le fichier',ancestors:'c’est elle qui a le plus d’ancêtres dans le fichier',first:'c’est la première fiche du fichier (il n’a aucun lien de famille)'};
        let cur={id:Number((st.start_person||st.start_kept).id),name:String((st.start_person||st.start_kept).name||'')};
        const sug=st.start_suggested&&Number(st.start_suggested.id)!==cur.id?{id:Number(st.start_suggested.id),name:String(st.start_suggested.name||''),why:st.start_suggested.why}:null;
        let first=true;
        const paint=()=>{
            const line=first&&st.start_person?i18n('⭐ Personne n°1 (Sosa 1) : <b>{name}</b> — {why}.',{name:escapeHtml(cur.name),why:escapeHtml(i18n(WHY[st.start_person.why]||''))})
                :first?i18n('⭐ Ta base avait déjà sa personne n°1 (Sosa 1) : <b>{name}</b>. Elle est gardée.',{name:escapeHtml(cur.name)})
                :i18n('⭐ Personne n°1 (Sosa 1) : <b>{name}</b>.',{name:escapeHtml(cur.name)});
            const offer=sug&&sug.id!==cur.id?` ${i18n('Le fichier désigne plutôt <b>{name}</b> ({why}).',{name:escapeHtml(sug.name),why:escapeHtml(i18n(WHY[sug.why]||''))})} <button type="button" class="button small secondary" data-start-use>${escapeHtml(i18n('Prendre {name}',{name:sug.name}))}</button>`:'';
            slot.innerHTML=UI.notice('info','');const span=slot.querySelector('.ui-notice > span:last-child')||slot; // UI.notice échappe : le texte (déjà échappé) et les boutons mis après
            span.innerHTML=`${line}${offer} <button type="button" class="button small secondary" data-start-change>${escapeHtml(i18n('Changer…'))}</button>`;
            slot.querySelector('[data-start-use]')?.addEventListener('click',()=>use(sug));
            slot.querySelector('[data-start-change]')?.addEventListener('click',choose);
        };
        const apply=async who=>{await api('set_start_person',{},{method:'POST',body:{person_id:who.id}});await window.LCNDA_APP.useStartPerson?.(who.id);UI.settingsRebase?.();await reloadBootstrap();cur=who;first=false;paint();};
        const use=async who=>{
            const before={...cur};
            try{await apply(who);}catch(error){toast(error.message,'error');return;}
            const u=window.LCNDA_APP.undoToast;const msg=i18n('Personne n°1 (Sosa 1) : {name}',{name:who.name});
            if(u)u(msg,{undo:async()=>{await apply(before);}});else toast(msg);
        };
        const choose=()=>{
            const open=window.LCNDA_EXT?.openDialog,PK=window.LCNDA_PICKER;if(!open||!PK)return;
            let picked='';
            open({eyebrow:'SOSA 1',title:i18n('Qui est la personne n°1 ?'),submitLabel:i18n('Choisir'),
                body:`<p class="muted">${i18n('La personne n°1 (le de cujus) : son père a le n°2, sa mère le n°3… C’est souvent toi.')}</p><div><span class="pk-lab">${i18n('Personne')}</span>${PK.pickerField({name:'start_pick',kind:'person',allowCreate:false})}</div>`,
                onOpen:d=>{d.addEventListener('picker-change',e=>{picked=e.detail.item?.title||'';});setTimeout(()=>d.querySelector('.pk-input')?.focus(),30);},
                onSubmit:f=>{const id=Number(f.elements.start_pick?.value)||0;if(!id)return UI.fail(f.elements.start_pick,i18n('Choisis une personne dans la liste.'));if(id!==cur.id)use({id,name:picked||window.LCNDA_APP.personName?.({})||i18n('Personne sans nom')});}});
        };
        paint();
    }
    window.LCNDA_APP=window.LCNDA_APP||{};window.LCNDA_APP.importTree=openTreeImport;window.LCNDA_APP.startPersonNotice=startPersonNotice;
    // 🗑 Bases mises de côté (lib/bases_de_cote.php) : remettre, ou effacer en deux temps
    function asideBasesHtml(profiles){const rows=profiles.aside||[];if(!rows.length)return '';
        const size=n=>n>=1048576?`${(n/1048576).toFixed(1).replace('.',',')} Mo`:`${Math.max(1,Math.round(n/1024))} Ko`;
        const low=profiles.free>0&&profiles.free<524288000?`<p class="ui-hint">⚠️ ${escapeHtml(i18n('Il reste peu de place sur le disque ({size}). Tu peux effacer des bases mises de côté.',{size:size(profiles.free)}))}</p>`:'';
        return `<div class="db-aside"><h4>Bases mises de côté</h4>${low}<ul class="db-aside-list">${rows.map(b=>`<li data-aside="${escapeHtml(b.id)}"><span class="db-aside-text"><b>${escapeHtml(b.name)}</b><small class="muted">${window.LCNDA_UI.when(b.moved_at)} · ${size(b.size)} · ${escapeHtml(b.days_left>0?i18n('il reste {n}',{n:plural(b.days_left,'jour','jours')}):i18n('sera effacée au prochain démarrage'))}</small></span><span class="db-aside-actions"><button type="button" class="button small secondary" data-aside-back>↶ La remettre</button><button type="button" class="button small danger" data-aside-erase>🗑 Effacer maintenant</button></span></li>`).join('')}</ul><p class="ui-hint">Au bout de 30 jours, une base mise de côté est effacée au démarrage suivant de l’app.</p></div>`;}
    function bindAsideBases(){$('.db-aside-list')?.addEventListener('click',async event=>{const button=event.target.closest('button'),id=button?.closest('[data-aside]')?.dataset.aside;if(!id)return;
        try{
            if(button.matches('[data-aside-back]')){const r=await api('database_put_back',{}, {method:'POST',body:{id}});toast(i18n('Base « {name} » remise.',{name:r.name}));await renderImportTools();return;}
            if(!button.matches('[data-aside-erase]'))return;
            if(!button.dataset.sure){button.dataset.sure='1';button.textContent=i18n('Oui, effacer pour de bon');setTimeout(()=>{if(button.isConnected){delete button.dataset.sure;button.textContent=i18n('🗑 Effacer maintenant');}},6000);return;}
            await api('database_erase',{}, {method:'POST',body:{id}});toast('Base effacée pour de bon.');await renderImportTools();
        }catch(err){toast(err.message,'error');}});}
    async function renderImportTools(token=++state.workspaceToken){const [data,dbProfiles]=await Promise.all([api('deed_preview'),api('database_profiles')]);if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='import')return;$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:i18n(`Importer des données`),help:`Analyse et import depuis GEDCOM, JSON, CSV, SQLite. Chaque format est analysé avant toute modification de la base.`})}
${window.LCNDA_EXT?.rangerTrouve?.porte?`<section class="maintenance-panel" id="import-ranger"><h3>${i18n('📚 Des photos, un PDF, une page web, un tableau')}</h3><p>${i18n('Donne tout ensemble, même mélangé : l’app relie chaque photo à ce qu’on en dit, et tu vérifies avant que rien n’entre.')}</p>${window.LCNDA_EXT.rangerTrouve.porte('button')}</section>`:''}
<section class="maintenance-panel" id="import-tree-panel">
  <h3 data-help="Le fichier est d’abord lu : tu vois combien de personnes, familles, lieux et sources il va ajouter, et d’où il vient (Gramps, Ancestry, MyHeritage…). Tout est ajouté à côté de ta base ; juste après, « ↶ Annuler » retire tout. Pour l’arbre d’un cousin, « Fusionner un arbre » compare d’abord fiche par fiche." data-help-faq="importer un arbre Gramps">⤒ Importer un arbre</h3>
  <p>GEDCOM (.ged, aussi ceux d’Ancestry, MyHeritage, Geneanet, FamilySearch, Legacy, Family Historian, Ancestris, webtrees…), Gramps (.gramps, ou paquet .gpkg avec ses photos), GedZip (.zip, .gdz), Hérédis, MacFamilyTree, RootsMagic, GeneWeb (.gw), GEDCOM-X (.json, .xml). Les photos en ligne d’Ancestry ou de MyHeritage restent des liens : rien n’est téléchargé.</p>
  <div class="page-actions"><button class="button" type="button" data-import-tree>⤒ Importer un arbre…</button></div>
  <div id="import-tree-result"></div>
</section>
${window.LCNDA_EXT?.importPlusPanel?.()||''}

<section class="maintenance-panel">
  <h3 data-help="Une « base » est un fichier qui contient toute une généalogie. Tu peux en avoir plusieurs (la tienne, celle d’un ami) et passer de l’une à l’autre ; rien n’est mélangé." data-help-faq="base">Changer de base SQLite</h3>
  <p>${i18n('Permet d’ouvrir une autre généalogie locale sans réinstaller. Place les bases dans {a} ou {b}, puis recharge après sélection.',{a:'<code>data/</code>',b:'<code>data/bases/</code>'})}</p>
  <p class="muted">Sécurité : les imports sont analysés avant toute modification. Ajouter un GEDCOM ou un autre fichier ne doit pas remplacer la base ouverte sans confirmation explicite.</p>
  <form id="database-profile-form" class="import-form"><label>Base active<select name="key" id="database-profile-select">${(dbProfiles.databases||[]).map(db=>`<option value="${escapeHtml(db.key)}" data-active="${db.active?'1':'0'}" ${db.active?'selected':''}>${escapeHtml(db.name)}${db.active?' — active':''}</option>`).join('')}</select></label><button class="button secondary" type="submit" ${(dbProfiles.databases||[]).length?'':'disabled'}>Utiliser cette base</button><button class="button danger" type="button" id="delete-database-profile" ${(dbProfiles.databases||[]).length?'':'disabled'}>Supprimer la base (gardée 30 jours)</button></form>${asideBasesHtml(dbProfiles)}
  <p class="muted">Base actuelle : ${escapeHtml(dbProfiles.current||'data/genealogy.sqlite')}</p>
</section>

<section class="maintenance-panel">
  <h3 data-help="Lit le fichier sans rien importer et liste ce qui cloche (liens cassés, encodage, version) : utile quand un import échoue ou paraît incomplet." data-help-faq="GEDCOM">🔍 Vérificateur GEDCOM</h3>
  <p>Analyse un fichier .ged sans l'importer : détecte les erreurs de format, les références cassées, l'encodage et la version.</p>
  <form id="verify-gedcom-form" class="import-form"><label>Fichier GEDCOM<input type="file" name="file" accept=".ged,.gedcom"></label><button class="button" type="submit">Vérifier le GEDCOM</button></form>
  <div id="verify-gedcom-result"></div>
</section>

<section class="maintenance-panel">
  <h3 data-help="Le fichier est d’abord analysé : tu vois combien de personnes, familles et sources il contient avant de confirmer. Pour ajouter l’arbre d’un cousin à ta base sans doublons, utilise plutôt « Fusionner un arbre »." data-help-faq="importer un GEDCOM">GEDCOM (.ged) — Import</h3>
  <p>Compatible GEDCOM 5.5.1 et 7.0. Version et encodage détectés automatiquement.</p>
  <form id="import-gedcom-form" class="import-form"><label>Fichier GEDCOM<input type="file" name="file" accept=".ged,.gedcom"></label><button class="button" type="submit">Analyser le GEDCOM</button></form>
  <div id="import-result"></div>
</section>

<section class="maintenance-panel">
  <h3>Mac Family Tree (.mftpkg)</h3>
  <p>Paquet natif Mac Family Tree. Contenu extrait et analysé avant tout import.</p>
  <form id="import-mftpkg-form" class="import-form"><label>Fichier .mftpkg<input type="file" name="file" accept=".mftpkg"></label><button class="button secondary" type="submit">Analyser le .mftpkg</button></form>
  <div id="import-mftpkg-result"></div>
</section>

<section class="maintenance-panel">
  <h3>Base SQLite (.db)</h3>
  <p>Analyse les tables, le nombre de lignes et la compatibilité avec le schéma actuel. Avertit si une fusion est nécessaire.</p>
  <form id="import-db-form" class="import-form"><label>Fichier .db ou .sqlite<input type="file" name="file" accept=".db,.sqlite"></label><button class="button secondary" type="submit">Analyser le .db</button></form>
  <div id="import-db-result"></div>
</section>

<section class="maintenance-panel">
  <h3>JSON</h3>
  <p>Analyse d'un fichier JSON (par exemple l'export JSON de l'app) : ses rubriques et leur nombre d'entrées. Le JSON sert d'archive lisible ; il ne se réimporte pas.</p>
  <form id="import-json-form" class="import-form"><label>Fichier JSON<input type="file" name="file" accept=".json,application/json"></label><button class="button secondary" type="submit">Analyser le JSON</button></form>
  <div id="import-json-result"></div>
</section>

<section class="maintenance-panel">
  <h3>CSV</h3>
  <p>Import CSV pour corrections ou ajouts tabulaires. Colonnes détectées avant tout import.</p>
  <form id="import-csv-form" class="import-form"><label>Fichier CSV<input type="file" name="file" accept=".csv,text/csv"></label><button class="button secondary" type="submit">Analyser le CSV</button></form>
  <div id="import-csv-result"></div>
</section>

<section class="maintenance-panel">
  <h3>Réparations d'import</h3>
  <p>Outils ponctuels pour corriger les libellés issus de l'import sans toucher au reste.</p>
  <h4 style="margin:.75rem 0 .25rem">Convertir Deed en Décès</h4>
  <p>${plural(data.events.length,'événement')} Deed ${data.events.length<2?'trouvé':'trouvés'}.</p>
  ${data.events.length?`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>${i18n('Date')}</th><th>Personne</th><th>Lieu</th></tr></thead><tbody>${data.events.map(event=>`<tr><td>${escapeHtml(event.date_text||event.year||'—')}</td><td>${escapeHtml(event.person||'—')}</td><td>${escapeHtml(event.place||'—')}</td></tr>`).join('')}</tbody></table></div><button class="button danger" id="convert-deed">Convertir en Décès</button>`:empty('Rien à convertir.',{icon:'✅'})}
</section>

</section>`;

    $('[data-import-tree]')?.addEventListener('click',()=>openTreeImport());

    // ── Vérificateur GEDCOM (serveur) ──
    $('#verify-gedcom-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier GEDCOM.','error');return;}const result=$('#verify-gedcom-result');result.innerHTML=window.LCNDA_UI.spinner('Vérification en cours…');try{const d=await importUpload('verify_gedcom',file);result.innerHTML=renderGedcomVerifyResult(d);}catch(err){result.innerHTML='';toast('Vérification impossible : '+err.message,'error');}});

    // ── Prévisualisation GEDCOM (serveur, sans écrire dans la base) ──
    $('#import-gedcom-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier GEDCOM.','error');return;}const result=$('#import-result');result.innerHTML=window.LCNDA_UI.spinner('Prévisualisation en cours…');try{const d=await importUpload('verify_gedcom',file);result.innerHTML=renderGedcomVerifyResult(d);}catch(err){result.innerHTML='';toast('Prévisualisation impossible : '+err.message,'error');}});

    // ── Analyse SQLite .db (serveur) ──
    $('#import-db-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier .db','error');return;}const result=$('#import-db-result');result.innerHTML=window.LCNDA_UI.spinner('Analyse en cours…');try{const d=await importUpload('import_analyse',file);result.innerHTML=renderAnalyseResult(d);}catch(err){result.innerHTML='';toast('Analyse impossible : '+err.message,'error');}});
    bindAsideBases();
    $('#database-profile-form')?.addEventListener('submit',async event=>{event.preventDefault();const key=event.currentTarget.elements.key.value;if(!key)return;try{await api('switch_database',{}, {method:'POST',body:{key}});toast('Base active changée. Rechargement…');setTimeout(()=>location.reload(),350);}catch(err){toast(err.message,'error');}});
    $('#delete-database-profile')?.addEventListener('click',async()=>{
        const select=$('#database-profile-select'),option=select?.selectedOptions?.[0],key=select?.value;
        if(!key)return;
        if(option?.dataset.active==='1'){toast('Impossible de supprimer la base active. Ouvre une autre base avant.','error');return;}
        const label=option?.textContent?.replace(/\s+— active$/,'')||key;
        if(!await confirmBox('La base est rangée à part pendant 30 jours : tu peux la remettre. Passé ce délai, elle est effacée. Les médias ne sont pas touchés.',{title:i18n('Supprimer la base « {name} » ?',{name:label}),okLabel:'Supprimer la base (gardée 30 jours)'}))return;
        try{const r=await api('delete_database',{}, {method:'POST',body:{key}});
            if(r.no_room){if(!await confirmBox(r.error,{title:'Plus de place sur le disque',okLabel:'Effacer pour de bon'}))return;await api('delete_database',{}, {method:'POST',body:{key,forever:true}});toast('Base effacée pour de bon.');}
            else window.LCNDA_APP.undoToast(i18n('Base « {name} » mise de côté pendant 30 jours.',{name:label}),{undo:async()=>{const back=await api('database_put_back',{}, {method:'POST',body:{id:r.id}});r.back=back.key;await renderImportTools();},redo:async()=>{const again=await api('delete_database',{}, {method:'POST',body:{key:r.back}});r.id=again.id;await renderImportTools();}});
            await renderImportTools();}catch(err){toast(err.message,'error');}
    });

    // ── Analyse JSON (serveur) ──
    $('#import-json-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier JSON','error');return;}const result=$('#import-json-result');result.innerHTML=window.LCNDA_UI.spinner('Analyse en cours…');try{const d=await importUpload('import_analyse',file);result.innerHTML=renderAnalyseResult(d);}catch(err){result.innerHTML='';toast('Analyse impossible : '+err.message,'error');}});

    // ── Analyse CSV (serveur) ──
    $('#import-csv-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier CSV','error');return;}const result=$('#import-csv-result');result.innerHTML=window.LCNDA_UI.spinner('Analyse en cours…');try{const d=await importUpload('import_analyse',file);result.innerHTML=renderAnalyseResult(d);}catch(err){result.innerHTML='';toast('Analyse impossible : '+err.message,'error');}});

    // ── GEDZIP stub ──

    // ── Analyse Mac Family Tree .mftpkg (serveur) ──
    $('#import-mftpkg-form').addEventListener('submit',async event=>{event.preventDefault();const file=event.currentTarget.elements.file.files[0];if(!file){toast('Sélectionne un fichier .mftpkg','error');return;}const result=$('#import-mftpkg-result');result.innerHTML=window.LCNDA_UI.spinner('Analyse en cours…');try{const d=await importUpload('import_analyse',file);result.innerHTML=renderAnalyseResult(d);}catch(err){result.innerHTML='';toast('Analyse impossible : '+err.message,'error');}});

    // ── Convertir Deed ──
    $('#convert-deed')?.addEventListener('click',async()=>{if(!await confirmBox('Les événements « Deed » deviendront des événements « Décès ».',{title:i18n('Convertir {n} Deed en Décès ?',{n:plural(data.events.length,'événement')}),okLabel:'Convertir',danger:false}))return;await api('convert_deed_to_death',{},{method:'POST',body:{confirm:'yes'}});toast('Conversion effectuée.');await reloadBootstrap();await renderImportTools();});}
    async function renderHelpGlossary(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='maintenance'||!['help','faq'].includes(state.maintenanceTab))return;
        let dictionary={entries:[]};
        try{dictionary=await api('personal_dictionary');}catch(error){toast('Dictionnaire personnel indisponible : '+error.message,'error');}
        if(token!==state.workspaceToken||state.module!=='maintenance'||!['help','faq'].includes(state.maintenanceTab))return;
        const quickHelp=[
            ['Personnes','Une fiche personne rassemble identité, événements, médias, notes, sources, étiquettes, enquêtes et relations.'],
            ['Sources','Une information importante doit idéalement renvoyer vers une source et une citation précise : registre, vue, page, cote ou URL.'],
            ['Étiquettes','Les étiquettes servent à classer un élément sans changer la donnée généalogique elle-même. Elles peuvent être retirées à tout moment.'],
            ['Journal','Le journal garde une trace des créations, modifications et suppressions. Certaines suppressions peuvent être restaurées selon leur contexte.']
        ];
        const glossary=[
            {term:'Acte',definition:'Document officiel ou religieux qui constate un événement : naissance, baptême, mariage, décès, sépulture, reconnaissance, etc.'},
            {term:'Ascendant',definition:'Personne dont on descend directement : parent, grand-parent, arrière-grand-parent.'},
            {term:'Baptême',definition:'Acte religieux souvent utilisé avant l’état civil pour approcher une naissance. Il mentionne souvent les parents, le parrain et la marraine.'},
            {term:'Branche',definition:'Partie de l’arbre issue d’un couple, d’une lignée ou d’un patronyme.'},
            {term:'Cadastre',definition:'Ensemble de plans et matrices décrivant les propriétés. Utile pour situer une famille, une maison ou une parcelle.'},
            {term:SENS('Citation', 'citation'),definition:'Référence précise à l’endroit où une information a été trouvée : registre, vue, page, cote, URL, date de consultation.'},
            {term:'Collatéral',definition:'Parent qui ne descend pas directement de soi : frère, sœur, oncle, tante, cousin, cousine.'},
            {term:'Commune',definition:'Unité administrative locale. Une commune peut changer de nom, fusionner ou être rattachée à une autre commune.'},
            {term:'Conjoint',definition:'Époux, épouse ou partenaire lié à une union. Dans l’outil, les conjoints servent aussi à construire les familles.'},
            {term:'Descendant',definition:'Personne qui descend directement d’un individu : enfant, petit-enfant, arrière-petit-enfant.'},
            {term:'État civil',definition:'Registres publics de naissance, mariage et décès, instaurés en France à partir de 1792.'},
            {term:'Filiation',definition:'Lien parent-enfant. Une filiation doit être appuyée par une source ou une preuve quand c’est possible.'},
            {term:'GEDCOM',definition:'Format d’échange standard pour transférer une généalogie entre logiciels.'},
            {term:'Homonyme',definition:'Personne portant le même nom, parfois le même prénom, qu’une autre. C’est une cause fréquente de confusion.'},
            {term:'Hypothèse',definition:'Piste non encore prouvée. Elle doit rester identifiable comme incertaine jusqu’à validation.'},
            {term:'Individu',definition:'Fiche personne de l’arbre : identité, événements, médias, notes, sources, étiquettes et relations.'},
            {term:'Lignée',definition:'Suite directe d’ascendants ou de descendants, souvent suivie par un patronyme ou une branche.'},
            {term:'Mariage',definition:'Union civile ou religieuse. L’acte peut donner âges, lieux d’origine, parents, témoins et parfois contrat.'},
            {term:'Matricule',definition:'Registre militaire donnant des informations sur un homme : état civil, signalement, parcours, adresses.'},
            {term:'Mention marginale',definition:'Note ajoutée en marge d’un acte, souvent pour signaler mariage, divorce, décès ou reconnaissance.'},
            {term:'Nom inscrit',definition:'Nom tel qu’il apparaît dans l’acte. Il peut différer du nom normalisé utilisé dans l’arbre.'},
            {term:'Parrain / Marraine',definition:'Personnes citées dans un baptême. Elles sont utiles pour repérer proches, voisins ou branches alliées.'},
            {term:'Patronyme',definition:'Nom de famille, parfois écrit avec de nombreuses variantes selon les actes et les périodes.'},
            {term:'Preuve',definition:'Élément argumenté qui confirme une information ou un lien : acte, faisceau d’indices, comparaison de signatures, etc.'},
            {term:'Recensement',definition:'Liste des habitants d’un lieu à une date donnée. Il aide à suivre une famille entre deux actes.'},
            {term:'Registre paroissial',definition:'Registre tenu par une paroisse avant l’état civil : baptêmes, mariages, sépultures.'},
            {term:'Sosa',definition:'Numérotation des ancêtres directs : 1 pour la personne racine, 2 pour le père, 3 pour la mère, puis doublement à chaque génération.'},
            {term:'Source',definition:'Document ou référence d’où vient une information : acte, registre, site d’archives, livre, photo, témoignage.'},
            {term:'Table décennale',definition:'Index alphabétique des naissances, mariages et décès d’une commune sur dix ans.'},
            {term:'Témoin',definition:'Personne citée dans un acte. Un témoin peut révéler une parenté, un voisinage ou une relation professionnelle.'},
            {term:'Transcription',definition:'Copie lisible du texte d’un document. Elle peut venir d’une saisie manuelle, d’un OCR ou d’un HTR.'},
            {term:'Variante de nom',definition:'Autre forme d’un prénom ou d’un nom repérée dans les actes : orthographe différente, surnom, nom d’usage.'}
        ].sort((a,b)=>a.term.localeCompare(b.term,'fr',{sensitivity:'base'}));
        const groups=glossary.reduce((acc,item)=>{
            const letter=item.term.normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0).toUpperCase();
            (acc[letter]??=[]).push(item);
            return acc;
        },{});
        const glossaryHtml=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'fr')).map(letter=>`<section class="help-letter"><h3>${escapeHtml(letter)}</h3><dl>${groups[letter].map(item=>`<div class="help-term"><dt>${escapeHtml(item.term)}</dt><dd>${escapeHtml(item.definition)}</dd></div>`).join('')}</dl></section>`).join('');
        const oldOccupations=[
            {term:'Aubergiste',definition:'Personne tenant une auberge, fournissant repas, boisson et parfois logement aux voyageurs.'},
            {term:'Bordier',definition:'Petit exploitant agricole tenant une borderie, souvent avec peu de terres.'},
            {term:'Bottier',definition:'Artisan spécialisé dans la fabrication ou la réparation des bottes et chaussures.'},
            {term:'Bourrelier',definition:'Artisan qui fabrique et répare harnais, courroies et pièces de cuir pour les animaux de trait.'},
            {term:'Brassier',definition:'Travailleur manuel vivant de la force de ses bras, proche de journalier ou manouvrier selon les régions.'},
            {term:'Cabaretier',definition:'Tenancier d’un cabaret où l’on sert boissons et parfois repas.'},
            {term:'Charretier',definition:'Conducteur de charrette, chargé du transport de marchandises, bois, grains ou matériaux.'},
            {term:'Charron',definition:'Artisan qui fabrique et répare charrettes, roues et véhicules agricoles.'},
            {term:'Cloutier',definition:'Ouvrier ou artisan fabriquant des clous, souvent dans les régions métallurgiques.'},
            {term:'Cordier',definition:'Artisan qui fabrique des cordes, ficelles ou câbles à partir de chanvre, lin ou autres fibres.'},
            {term:'Cordonnier',definition:'Artisan qui fabrique ou répare les chaussures.'},
            {term:'Cultivateur',definition:'Personne qui exploite la terre. Le terme peut couvrir des situations sociales très différentes.'},
            {term:'Domestique',definition:'Personne employée au service d’une maison, d’une ferme ou d’un maître.'},
            {term:'Écuyer',definition:'Titre ou qualité sociale, parfois noble, dont le sens varie selon l’époque et le contexte local.'},
            {term:'Faiseur de bas',definition:'Ouvrier textile fabriquant des bas, souvent au métier.'},
            {term:'Fendeur',definition:'Ouvrier forestier ou du bois qui fend bûches, merrains ou pièces destinées à divers usages.'},
            {term:'Fermier',definition:'Exploitant tenant une ferme à bail ; peut être beaucoup plus aisé qu’un journalier.'},
            {term:'Fileuse',definition:'Femme travaillant au filage de la laine, du chanvre, du lin ou d’autres fibres.'},
            {term:'Forgeron',definition:'Artisan travaillant le fer, fabriquant et réparant outils, pièces métalliques et ferrures.'},
            {term:'Foulon',definition:'Ouvrier ou exploitant lié au foulage des draps pour les nettoyer et les épaissir.'},
            {term:'Garde champêtre',definition:'Agent communal chargé de surveiller les campagnes, chemins, récoltes et infractions rurales.'},
            {term:'Hostelier',definition:'Ancienne forme proche d’aubergiste ou hôtelier.'},
            {term:'Journalier',definition:'Travailleur payé à la journée, souvent agricole, sans propriété stable.'},
            {term:'Laboureur',definition:'Exploitant agricole possédant ou louant un attelage et des terres ; statut souvent supérieur au simple journalier.'},
            {term:'Lavandière',definition:'Femme qui lave le linge, pour une maison, une institution ou une clientèle.'},
            {term:'Maçon',definition:'Ouvrier du bâtiment travaillant pierre, brique, chaux ou mortier.'},
            {term:'Maréchal-ferrant',definition:'Artisan qui ferre les chevaux et soigne parfois les animaux de trait.'},
            {term:'Manouvrier',definition:'Ouvrier manuel vivant de travaux ponctuels, fréquemment agricoles.'},
            {term:'Marchand',definition:'Terme large désignant une personne faisant commerce ; la marchandise précise est souvent à chercher ailleurs dans l’acte.'},
            {term:'Marguillier',definition:'Laïc chargé de l’administration matérielle d’une paroisse.'},
            {term:'Mendiant',definition:'Personne vivant d’aumônes ; mention pouvant signaler une grande précarité.'},
            {term:'Métayer',definition:'Exploitant agricole qui travaille une terre contre une part des récoltes.'},
            {term:'Meunier',definition:'Personne qui exploite un moulin et transforme les grains en farine.'},
            {term:'Notaire royal',definition:'Officier public recevant actes et contrats sous l’Ancien Régime.'},
            {term:'Perruquier',definition:'Artisan fabriquant, vendant ou entretenant perruques et parfois cheveux postiches.'},
            {term:'Procureur',definition:'Profession juridique ou représentant dans certaines procédures ; sens variable selon l’époque.'},
            {term:'Sage-femme',definition:'Femme assistant les accouchements ; peut apparaître comme déclarante ou témoin.'},
            {term:'Sabotier',definition:'Artisan qui fabrique des sabots en bois.'},
            {term:'Scieur de long',definition:'Ouvrier débitant les troncs en planches avec une grande scie, souvent en équipe.'},
            {term:'Serger',definition:'Tisserand spécialisé dans la serge, étoffe de laine ou laine mêlée.'},
            {term:'Tanneur',definition:'Artisan transformant les peaux en cuir.'},
            {term:'Tailleur d’habits',definition:'Artisan spécialisé dans la confection et l’ajustement des vêtements.'},
            {term:'Tisserand',definition:'Artisan qui fabrique des étoffes sur métier à tisser.'},
            {term:'Tonnelier',definition:'Artisan fabriquant tonneaux, barriques, cuves et autres contenants en bois cerclé.'},
            {term:'Voiturier',definition:'Transporteur de personnes ou marchandises avec voiture, charrette ou attelage.'},
            {term:'Vigneron',definition:'Personne qui cultive la vigne, parfois propriétaire, fermier ou simple ouvrier viticole.'}
        ].sort((a,b)=>a.term.localeCompare(b.term,'fr',{sensitivity:'base'}));
        const oldOccupationsHtml=`<section class="help-letter"><h3>Métiers</h3><dl>${oldOccupations.map(item=>`<div class="help-term"><dt>${escapeHtml(item.term)}</dt><dd>${escapeHtml(item.definition)}</dd></div>`).join('')}</dl></section>`;
        const categoryLabels={abbreviation:'Abréviation',vocabulary:'Vocabulaire local',place:'Lieu-dit',nickname:'Surnom',variant:'Variante',other:'Autre'};
        const entries=Array.isArray(dictionary.entries)?dictionary.entries:[];
        const dictionaryHtml=`<section class="maintenance-panel full-width help-intro"><h3>Dictionnaire personnel</h3><p>Conserve les abréviations, mots locaux, lieux-dits, surnoms et variantes utiles dans tes recherches.</p><form id="personal-dictionary-form" class="form-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem;margin-top:1rem"><input type="hidden" name="id"><label>Terme<input name="term" required placeholder="Ex. Le Grand Chemin"></label><label>Catégorie<select name="category">${Object.entries(categoryLabels).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label><label style="grid-column:1/-1">Définition<textarea name="definition" required placeholder="Sens local, source, contexte ou variante relevée..."></textarea></label><div class="page-actions" style="grid-column:1/-1"><button class="button" type="submit">Ajouter au dictionnaire</button><button class="button secondary" type="button" id="personal-dictionary-reset">↺ Remettre comme au départ</button></div></form>${entries.length?`<div class="data-table-wrap" style="margin-top:1rem"><table class="data-table"><thead><tr><th>Terme</th><th>Catégorie</th><th>Définition</th><th></th></tr></thead><tbody>${entries.map(entry=>`<tr><td>${escapeHtml(entry.term)}</td><td>${escapeHtml(categoryLabels[entry.category]||'Autre')}</td><td>${escapeHtml(entry.definition)}</td><td><button class="button small secondary" type="button" data-edit-personal-dictionary="${entry.id}">Modifier</button> <button class="button small danger" type="button" data-delete-personal-dictionary="${entry.id}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>`:emptyState({text: 'Aucune définition personnelle pour l’instant', icon:'📖',action:{label:'＋ Ajouter une définition',attrs:'data-empty-focus="#personal-dictionary-form [name=term]"'}})}</section>`;
        // Deux pages : « FAQ / tuto » (repères et questions fréquentes) et « Glossaire » (vocabulaire, métiers anciens, aides à la lecture, dictionnaire personnel)
        if(state.maintenanceTab==='faq'){
            $('#workspace').innerHTML=`<section class="page help-page">${window.LCNDA_UI.pageHeader({title:i18n(`Comment faire ?`),help:`Repères rapides pour utiliser l’outil, et les questions fréquentes : pose ta question dans la recherche.`,primary:`<button type="button" class="button" data-tour-start>▶ Relancer la visite guidée</button>`,actions:[`<button type="button" class="button secondary" data-report-problem>🐞 Signaler un problème</button>`,`<button type="button" class="button secondary" data-help-goto="help">📖 Glossaire</button>`]})}
            <div class="help-guide-grid">${quickHelp.map(([title,text])=>`<article class="help-guide-card"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></article>`).join('')}</div>
            ${window.LCNDA_EXT?.faqHtml?.()||''}</section>`;
            $('[data-help-goto]')?.addEventListener('click',()=>{state.maintenanceTab='help';renderSidebar();renderHelpGlossary();});
            return;
        }
        $('#workspace').innerHTML=`<section class="page help-page">${window.LCNDA_UI.pageHeader({title:i18n(`Le vocabulaire`),help:`Vocabulaire généalogique, métiers anciens, aides à la lecture des actes et ton dictionnaire personnel.`,actions:[`<button type="button" class="button secondary" data-help-goto="faq">❓ FAQ / tuto</button>`]})}
        <section class="maintenance-panel full-width help-intro"><h3>Glossaire de généalogie</h3><p>Les termes sont classés par ordre alphabétique. Cette base pourra ensuite recevoir les tutos propres aux modules : personnes, médias, battues, enquêtes, export et maintenance.</p></section>
        <div class="help-glossary">${glossaryHtml}</div>
        <section class="maintenance-panel full-width help-intro old-occupations-intro"><h3>Glossaire des métiers anciens</h3><p>Définitions courtes pour lire les actes et distinguer les statuts sociaux derrière les métiers. Le dictionnaire complet (plus de 500 métiers, outils, mots anciens, ancêtres) est dans Listes : <button type="button" class="table-link" data-trades-list>🛠️ Métiers anciens →</button></p></section>
        <div class="help-glossary">${oldOccupationsHtml}</div>
        ${readingAidsHtml()}
        ${dictionaryHtml}</section>`;
        $('[data-help-goto]')?.addEventListener('click',()=>{state.maintenanceTab='faq';renderSidebar();renderHelpGlossary();});
        bindReadingAids();
        const dictionaryForm=$('#personal-dictionary-form');
        const resetDictionaryForm=()=>{dictionaryForm?.reset();if(dictionaryForm)dictionaryForm.elements.id.value='';const submit=dictionaryForm?.querySelector('[type="submit"]');if(submit)submit.textContent='Ajouter au dictionnaire';};
        dictionaryForm?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;try{await api('save_personal_dictionary_entry',{}, {method:'POST',body:formObject(form)});toast(form.elements.id.value?'Définition modifiée.':'Définition ajoutée.');await renderHelpGlossary();}catch(error){toast(error.message,'error');}});
        $('#personal-dictionary-reset')?.addEventListener('click',resetDictionaryForm);
        $$('[data-edit-personal-dictionary]').forEach(button=>button.addEventListener('click',()=>{const entry=entries.find(item=>Number(item.id)===Number(button.dataset.editPersonalDictionary));if(!entry||!dictionaryForm)return;dictionaryForm.elements.id.value=entry.id;dictionaryForm.elements.term.value=entry.term||'';dictionaryForm.elements.category.value=entry.category||'other';dictionaryForm.elements.definition.value=entry.definition||'';dictionaryForm.querySelector('[type="submit"]').textContent='Enregistrer la modification';dictionaryForm.scrollIntoView({behavior:'smooth',block:'center'});}));
        $$('[data-delete-personal-dictionary]').forEach(button=>button.addEventListener('click',async()=>{const id=Number(button.dataset.deletePersonalDictionary);if(!id)return;const redraw=async()=>{if(state.module==='maintenance'&&state.maintenanceTab==='help')await renderHelpGlossary();};try{const r=await api('ro_row_trash',{}, {method:'POST',body:{table:'personal_dictionary_entries',id}});await redraw();roUndo(i18n('Définition supprimée'),(r?.result||r).undo_id,redraw);}catch(error){toast(error.message,'error');}}));
    }
    async function renderLabelTools(token=++state.workspaceToken){
        const data=await api('labels');
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='labels')return;
        const linkedItemsHtml=label=>{
            const linked=label.linked||{};
            const parts=[];
            if(linked.persons&&linked.persons.length){parts.push('<div class="label-linked-section"><h4>Personnes</h4><div class="label-linked-cards">'+linked.persons.map(p=>{const birth=p.birth_date||p.birth_year||'?';const death=p.death_date||(p.living_status==='living'?'aujourd\u2019hui':p.death_year||'?');return '<button type="button" class="label-linked-card" data-open-person="'+p.id+'"><span class="label-linked-icon gender-'+(p.gender||'unknown')+'">★</span><div><strong>'+escapeHtml(window.LCNDA_APP.personName(p))+'</strong><small>'+escapeHtml(birth+' — '+death)+'</small></div></button>';}).join('')+'</div></div>');}
            if(linked.events&&linked.events.length){parts.push('<div class="label-linked-section"><h4>Événements</h4><div class="label-linked-cards">'+linked.events.map(e=>{const person=e.first_name||e.last_name?window.LCNDA_APP.personName(e):'Personne non rattachée';return '<button type="button" class="label-linked-card"'+(e.person_id?' data-open-person="'+e.person_id+'"':'')+' ><span class="label-linked-icon" style="--event-color:'+escapeHtml(e.color||'#0066cc')+'">'+typeGlyph(e.icon,e.gedcom_tag)+'</span><div><small style="color:var(--blue)">'+escapeHtml(e.date_text||String(e.year||'Date inconnue'))+'</small><strong>'+escapeHtml(e.type_label)+'</strong><small>'+escapeHtml(person+(e.place_name?' · '+e.place_name:'')+(e.country?', '+e.country:''))+'</small></div></button>';}).join('')+'</div></div>');}
            if(linked.notes&&linked.notes.length){parts.push('<div class="label-linked-section"><h4>' + i18n('Notes') + '</h4><div class="label-linked-cards">'+linked.notes.map(n=>'<button type="button" class="label-linked-card"'+(n.person_id?' data-open-person="'+n.person_id+'"':'')+' ><span class="label-linked-icon">\u{1F4DD}</span><div><strong>'+escapeHtml(n.title||'Note sans titre')+'</strong><small>'+escapeHtml(n.person_name||'')+'</small></div></button>').join('')+'</div></div>');}
            if(linked.sources&&linked.sources.length){parts.push('<div class="label-linked-section"><h4>Sources</h4><div class="label-linked-cards">'+linked.sources.map(s=>'<button type="button" class="label-linked-card"'+(s.person_id?' data-open-person="'+s.person_id+'"':'')+' ><span class="label-linked-icon">\u{1F4C4}</span><div><strong>'+escapeHtml(s.title||'Source sans titre')+'</strong><small>'+escapeHtml([s.agency,s.person_name].filter(Boolean).join(' · '))+'</small></div></button>').join('')+'</div></div>');}
            if(linked.census&&linked.census.length){parts.push('<div class="label-linked-section"><h4>Recensements</h4><div class="label-linked-cards">'+linked.census.map(c=>'<div class="label-linked-card is-static"><span class="label-linked-icon">#</span><div><strong>Recensement '+escapeHtml(String(c.year))+'</strong><small>'+escapeHtml([c.address,c.place_name].filter(Boolean).join(' · ')||'Lieu non renseigné')+'</small></div></div>').join('')+'</div></div>');}
            if(linked.views&&linked.views.length){parts.push('<div class="label-linked-section"><h4>Vues enregistrées</h4><div class="label-linked-cards">'+linked.views.map(v=>'<div class="label-linked-card is-static"><span class="label-linked-icon">▣</span><div><strong>'+escapeHtml(v.name||'Vue sans nom')+'</strong><small>'+escapeHtml(v.module==='map'?'Carte':v.module==='graph'?'Graphique':v.module)+'</small></div></div>').join('')+'</div></div>');}
            return parts.length?'<div class="label-linked-items">'+parts.join('')+'</div>':'';
        };
        $('#workspace').innerHTML='<section class="page">'+window.LCNDA_UI.pageHeader({title:i18n(`Catégoriser sans modifier les actes`),help:`Une étiquette peut être attachée à une personne, un lieu, un média, un recensement, une note, une source, une enquête ou une vue enregistrée.`})+'<form class="maintenance-panel" id="label-form"><h3>Créer / modifier une étiquette</h3><input type="hidden" name="id"><div class="form-grid" style="padding:0"><label>Nom<input name="name" required placeholder="À vérifier, branche maternelle, acte illisible…"></label><label>Couleur<input type="color" name="color" value="#0066cc"></label><label class="span-2">Description<textarea name="description" rows="3" placeholder="Usage prévu, règle de classement, nuance…"></textarea></label></div><div class="page-actions"><button class="button" type="submit">Enregistrer</button><button class="button secondary" type="reset">Nouvelle étiquette</button></div></form>'+(data.labels.length?'<div class="page-actions"><button type="button" class="button small secondary" id="label-admin-show-all">Afficher tous les éléments</button><button type="button" class="button small secondary" id="label-admin-hide-all">Masquer tous les éléments</button></div>':'')+'<div class="label-admin-grid">'+(data.labels.map(label=>{const linked=linkedItemsHtml(label)||'<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Aucun élément rattaché.</span></p>';return '<article class="label-admin-card label-list-row"><header><div>'+labelChip(label)+'<small>'+plural(label.link_count||0,'utilisation')+(label.entity_types?' · '+escapeHtml(labelEntityTypesText(label.entity_types)):'')+' </small></div><div class="inline-actions">'+actionButton('edit','Modifier','data-edit-label="'+label.id+'"')+actionButton('delete','Supprimer','data-delete-label="'+label.id+'"')+'</div></header>'+(label.description?'<p>'+escapeHtml(label.description)+'</p>':'')+'<button type="button" class="button small secondary label-list-toggle" data-label-toggle="'+label.id+'">Masquer les éléments</button><div class="label-list-body">'+linked+'</div></article>';}).join('')||emptyState({text: 'Aucune étiquette pour l’instant', icon:'🏷️',action:{label:'＋ Nouvelle étiquette',attrs:'data-empty-focus="#label-form [name=name]"'}}))+'</div></section>';
        const form=$('#label-form');
        form.addEventListener('submit',async event=>{event.preventDefault();await api('save_label',{}, {method:'POST',body:formObject(form)});state.currentLabelsCache=null;toast('Étiquette enregistrée.');await renderLabelTools();});
        form.addEventListener('reset',()=>setTimeout(()=>{form.elements.id.value='';form.elements.color.value='#0066cc';},0));
        $$('[data-edit-label]').forEach(button=>button.addEventListener('click',()=>{const label=data.labels.find(item=>Number(item.id)===Number(button.dataset.editLabel));if(!label)return;form.elements.id.value=label.id;form.elements.name.value=label.name||'';form.elements.color.value=label.color||'#0066cc';form.elements.description.value=label.description||'';form.scrollIntoView({behavior:'smooth',block:'start'});}));
        $$('[data-delete-label]').forEach(button=>button.addEventListener('click',async()=>{/* H7 : supprimée tout de suite (les éléments restent), « ↶ Annuler » la remet, posée aux mêmes endroits */const id=Number(button.dataset.deleteLabel);await window.LCNDA_APP.deleteWithUndo({action:'delete_label',body:{id},type:'label',id,message:'Étiquette supprimée',after:async()=>{state.currentLabelsCache=null;if(state.module!=='maintenance'||state.maintenanceTab!=='labels')return;try{await renderLabelTools();}catch(error){console.error(error);}}});}));
        $$('.label-linked-card[data-open-person]').forEach(btn=>btn.addEventListener('click',()=>{const id=Number(btn.dataset.openPerson);if(id){state.currentPersonId=id;setModule('personnes');}}));
        bindLabelListToggles();
        $('#label-admin-show-all')?.addEventListener('click',()=>{$$('.label-list-body').forEach(body=>{body.hidden=false;});$$('.label-list-toggle').forEach(btn=>btn.textContent='Masquer les éléments');});
        $('#label-admin-hide-all')?.addEventListener('click',()=>{$$('.label-list-body').forEach(body=>{body.hidden=true;});$$('.label-list-toggle').forEach(btn=>btn.textContent='Afficher les éléments');});
    }


    /* ═════════ Audit des onglets §17 : 🔎 Ce que j'ai changé · ↺ Tout remettre par groupe · 🗄 Santé de la base ·
       🔁 Remplacer un lieu par un autre · 🏷 Étiquettes : règles automatiques (serveur : lib/recherche_outils.php) ═════════ */
    const isKiosk=()=>document.body.classList.contains('is-kiosk');
    const roPost=async(action,body)=>{const r=await api(action,{}, {method:'POST',body});return r?.result??r;};
    /** « ↶ Annuler » / « ↷ Rétablir » d'un geste gardé côté serveur (table ro_undo) */
    function roUndo(message,undoId,after){
        if(!undoId){toast(message);return;}
        window.LCNDA_APP.undoToast(message,{undo:async()=>{const r=await roPost('ro_undo',{id:undoId});await after?.('undo');return r?.already?{already:true}:undefined;},redo:async()=>{await roPost('ro_redo',{id:undoId});await after?.('redo');}});
    }
    const roSize=n=>formatFileSize?formatFileSize(Number(n)||0):`${Math.round((Number(n)||0)/1024)} Ko`;
    /** R13 — « Chercher dans cette page » : cache les lignes [data-mc-row] qui ne contiennent pas le texte */
    function pageFilterHtml(ph){return `<label class="mc-find"><span class="sr-only">${escapeHtml(i18n('Chercher dans cette page'))}</span><input type="search" data-mc-find placeholder="${escapeHtml(i18n(ph||'Chercher dans cette page…'))}" aria-label="${escapeHtml(i18n('Chercher dans cette page'))}"></label>`;}
    function bindPageFilter(root){const inp=$('[data-mc-find]',root);if(!inp)return;const fold=x=>String(x||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g,'');
        inp.addEventListener('input',()=>{const q=fold(inp.value.trim());$$('[data-mc-row]',root).forEach(r=>{r.hidden=q&&!fold(r.textContent).includes(q);});$$('[data-mc-group]',root).forEach(g=>{g.hidden=q&&!$$('[data-mc-row]',g).some(r=>!r.hidden);});});}

    /* ── 🔎 Ce que j'ai changé : les réglages (clés « genealogie-* ») qui ne sont plus ceux de départ ── */
    const MC_GROUPS=[['g_look','🎨','Apparence',/design|theme|font|avatar|portrait|toast|look|colou?r|couleur|accessib|contrast|anim|fond|bg-|preset|style/],
        ['g_menus','🧭','Menus, colonne et listes',/menu|order|sidegroup|groups|column|colonne|list|side|tabs|onglet|maintenance|topbar|buttons|bouton|barre/],
        ['g_search','🔎','Recherche',/research|search|recherche|web-site|websearch/],['g_maps','🗺','Cartes',/map|carte|tile|frontier|fonds/],
        ['g_sheets','👤',SENS('Fiches', 'records'),/sheet|person|block|fiche|bloc|pet|animal/],['g_graphs','📊','Graphiques et tableau de bord',/graph|stat|diagram|dashboard|widget|board|chart/],['g_other','⚙️','Autres',/./]];
    const MC_SKIP=/^genealogie-(auto-backup-lock|baissait-ui-v2|last-route|settings-unsent|bg-photo|research-history|je-veux-hist|editor-shortcuts-tab)$|history|recent|seen|draft|cache|tour-done/;
    const MC_NAMES={'genealogie-design':'Apparence (thème, couleurs, police)','genealogie-menu-hidden':'Onglets cachés du menu','genealogie-menu-added':'Onglets ajoutés au menu','genealogie-menu-order':'Ordre du menu',
        'genealogie-research-kind-order':'Ordre des types de recherche','genealogie-research-kind-hidden':'Types de recherche cachés','genealogie-maintenance-groups':'Rangement des pages des Réglages','genealogie-maintenance-order':'Ordre des pages des Réglages',
        'genealogie-research-replace':'Chercher et remplacer : où chercher, majuscules, mot entier','genealogie-ui-sections':'Sections ouvertes ou fermées',
        'genealogie-barres':'Barres d’actions : boutons affichés, menu ⋯ et son ordre','genealogie-menus':'Menus d’actions : ordre des lignes et lignes masquées','genealogie-tresors-groups':'Dossiers des Trésors'};
    /* 🔎 des noms qu’on comprend et « ↗ Y aller » (maquette docs/design/look-navigation-bilan.html, page 07) : clé → [nom, page des Réglages, onglet, ce que c’est].
       Le nom technique reste dans « ⋯ ». Ce que l’app retient toute seule (MC_AUTO) est rangé à part, replié. */
    const MC_PLACES={'genealogie-design':['🎨 Thème et couleurs','look_theme','','le thème, la couleur principale, la police, la taille du texte…'],'genealogie-design-presets':['✎ Mes thèmes','look_theme','Thème','tes thèmes et leur ordre'],
        'genealogie-messages':['💬 Messages après une action','look_msgs','','coin, durée, couleurs, taille, nombre, son'],'genealogie-accessibilite':['♿ Accessibilité','accessibilite','','couleurs, texte, contraste, clavier, mouvement, voix'],
        'genealogie-designs':['🔘 Formes et tailles','look_formes','','boutons, listes, icônes, densité'],'genealogie-toggles':['🔁 Interrupteurs ou cases','look_formes','Interrupteurs',''],'genealogie-look-plus':['✨ Les nouveaux réglages du Look','look_ou','','texte sélectionné, barres de défilement, contour du clavier, interrupteurs, icônes, densité par page, langue des impressions'],
        'genealogie-liens-style':['🔗 Style des liens','look_theme','Texte et liens',''],'genealogie-fonds-onglets':['🧩 Fond des pages','look_theme','Fonds',''],'genealogie-fonds-perso':['🧩 Mes fonds','look_theme','Fonds',''],
        'genealogie-cadres-app':['🖌 Cadres de l’app','look_theme','Cadres',''],'genealogie-cadres-traits':['✏️ Mes traits','look_theme','Cadres',''],'genealogie-cadres-pages':['🖼 Tous les cadres','look_theme','Cadres',''],
        'genealogie-dates':['📅 Écriture des dates','look_theme','Langue, noms, dates, unités',''],'genealogie-noms':['✍️ Écriture des noms','look_theme','Langue, noms, dates, unités',''],'genealogie-distance-unit':['📏 Unité des distances','look_theme','Langue, noms, dates, unités',''],
        'genealogie-accord':['✍️ Accord des mots','look_theme','Langue, noms, dates, unités',''],'genealogie-icone-app':['🖼 Icône de l’app','look_theme','Icône de l’app',''],'genealogie-portraits':['👤 Portraits et avatars','look_portraits','',''],'genealogie-avatar-shapes':['👤 Mes formes d’avatar','look_portraits','',''],
        'genealogie-hidden-rows':['👁 Lignes cachées dans les listes à ranger','look_formes','Listes',''],'genealogie-menu-order':['🧭 Ordre du menu','nav_menus','Menu',''],'genealogie-menu-hidden':['🧭 Onglets cachés du menu','nav_menus','Menu',''],
        'genealogie-menu-names':['🧭 Noms du menu','nav_menus','Menu',''],'genealogie-menu-icons':['😀 Émojis du menu','nav_menus','Menu',''],'genealogie-menu-added':['🧭 Onglets ajoutés au menu','nav_menus','Menu',''],'genealogie-menu-affichage':['👁 Affichage de la barre','nav_menus','Menu',''],
        'genealogie-usage':['🧭 Usage de l’app','nav_menus','Écrans montrés',''],'genealogie-left-column':['▤ Colonne de gauche','nav_menus','Colonne',''],'genealogie-topbar-buttons':['🔲 Boutons en haut à droite','nav_menus','Boutons du haut',''],
        'genealogie-topbar-infos':['🕘 Infos de la barre du haut','nav_menus','Boutons du haut',''],'genealogie-start-screen':['🚪 Écran d’ouverture','nav_menus','Ouverture',''],'genealogie-nav-sets':['🧭 Mes réglages de navigation','look_layouts','',''],
        'genealogie-shortcuts':['⌨️ Raccourcis clavier','raccourcis','',''],'genealogie-editor-shortcuts':['⌨️ Raccourcis dans les outils de modification','raccourcis','',''],'genealogie-shortcut-presets':['⌨️ Raccourcis : réglages enregistrés','raccourcis','',''],'genealogie-je-veux':['🧭 Je veux…','je_veux','',''],'genealogie-mode-simple':['🧓 Mode grand-parent','accessibilite','',''],
        'genealogie-identity-name-variants-display':['🔤 Variantes des noms sur la fiche','design_sheets','Ce qu’on y voit','montrées seulement si remplies, toujours ou jamais'],
        'genealogie-barres':['🧰 Barres d’actions','','','boutons affichés, menu ⋯ et son ordre'],'genealogie-menus':['☰ Menus d’actions','','','ordre des lignes et lignes masquées'],
        'genealogie-reglages-presentation':['🗂 Présentation des Réglages','','','rangés en groupes ou comme avant'],'genealogie-maintenance-groups-a':['🗂 Rangement des pages des Réglages','','',''],'genealogie-maintenance-groups':['🗂 Rangement des pages des Réglages (comme avant)','','','']};
    /** ce que l’app retient toute seule (pas des réglages qu’on a choisis) : [nom, ce que fait le bouton] */
    const MC_AUTO={'genealogie-toolbar-defs':['🧰 Boutons des outils de modification (notés quand on les ouvre)','↺ Refaire la liste'],'genealogie-editor-cmds':['🛠 Commandes des outils de modification (notées quand on les ouvre)','↺ Refaire la liste'], // l’app les note elle-même au démarrage (heritage-keynote.js, heritage-studio.js) : pas des réglages choisis
        'genealogie-organiser-vus':['✨ Les « Nouveau » déjà vus','↺ Tout remontrer comme nouveau'],'genealogie-ui-sections':['▸ Sections ouvertes ou fermées','↺ Tout refermer'],'genealogie-reglages-ouverts':['💾 Cadres « Réglages enregistrés » ouverts ou fermés','↺ Tout refermer']};
    /* les choix « lcnda-… » (gardés sur cet ordinateur) qui sont de vrais réglages, chacun avec son nom : clé → [nom, groupe].
       Tout le reste de « lcnda-… » est l’état de l’écran (onglet ouvert, fenêtre pliée, brouillons, parties) : jamais montré, jamais effacé. */
    const MC_LCNDA={'lcnda-carres-vivants-caches':['⬛ Carrés du haut : personnes vivantes cachées','g_menus'],'lcnda-ecouter-vitesse':['🎧 Écouter : la vitesse de lecture','g_other'],
        'lcnda-map-frontieres':['🗺 Carte : les anciennes frontières montrées','g_maps'],'lcnda-map-compare':['🗺 Carte : la comparaison de deux fonds','g_maps'],
        'lcnda-map-postcards':['🗺 Carte : les cartes postales','g_maps'],'lcnda-map-place-photos':['🗺 Carte : les photos des lieux','g_maps'],
        'lcnda-museum-light':['🏛 Musée : la lumière','g_other'],'lcnda-museum-easy':['🏛 Musée : la visite facile','g_other'],'lcnda-museum-easy-size':['🏛 Musée : la taille du texte de la visite facile','g_other'],
        'lcnda-museum-easy-dark':['🏛 Musée : la visite facile en sombre','g_other'],'lcnda-museum-music':['🏛 Musée : la musique','g_other'],
        'lcnda-listes-galeries-rendu':['🖼 Galeries des listes : couleur ou noir et blanc','g_menus'],'lcnda-side-panel-orientation':['◫ Écran divisé : côte à côte ou l’un sous l’autre','g_menus'],
        'lcnda-side-panel-width':['◫ Écran divisé : la largeur de la deuxième moitié','g_menus'],'lcnda-side-panel-height':['◫ Écran divisé : la hauteur de la deuxième moitié','g_menus'],
        'lcnda-jeux-famille-prefs-v1':['🎲 Jeux de famille : tes choix','g_other'],'lcnda-laby-prefs-v1':['🎲 Labyrinthe : tes choix','g_other'],'lcnda-puzzle-prefs':['🎲 Puzzle : tes choix','g_other'],
        'lcnda-jeux-dos-image':['🎲 Jeux de cartes : ton image au dos des cartes','g_other'],'lcnda-mode-simple-local':['🧓 Mode grand-parent : les réglages de cet ordinateur','g_look']};
    /* les réglages « genealogie-* » sans nom à eux : réunis en une ligne par écran (jamais de nom technique) */
    const MC_SCREENS=[[/^(tx-|htr|transcri|tr-era|ecriture|transcrire)/,'📜 Transcription des actes'],[/^tresor/,'💎 Trésors'],
        [/^(telech|donnees|insee|elections|meteo|historical|wikidata|gov|pays|external|online|inattendues|idees|grande|lot)/,'📊 Données et idées'],
        [/^(menu|side|column|topbar|toolbar|onglets|tab-|sommaire)/,'🧭 Menus, colonne et barres'],[/^(carte|map|tile|addrmap|minicarte|terre|relief|village|commune|parcelles|vols|proximite|autour|world|monde)/,'🗺 Cartes et lieux'],
        [/^(tree|diagram|graph|lineage|arbre|occtree)/,'📊 Arbres et diagrammes'],[/^(retouch|idphoto|faces|photo|media|imgdup|lightbox|gif|collage|caviardage|pipette|color|gradients|patterns|brush)/,'🖼 Photos et images'],
        [/^(audio|ecouter|musique|montage|video|av-|slideshow|presentation|keynote|anim|mt-|story)/,'🎬 Son, vidéo et présentations'],[/^(layout|booklet|decor|vector|board|tableaux|designs|formats|gabarits|cadres|print|export|pdf|liseuse|traitement|texte|glyphes|polices|tableur|house|maison)/,'📐 Documents et mise en page'],
        [/^(source|archive|bases|brevets|periodicals|document|courriers|cite|registre|bureaux|fisc|acts)/,'🗂 Sources et archives'],[/^(succ|droit|decennale|cousinade)/,'⚖️ Dossiers et cousinade'],[/^(suivi|pet|animal)/,'🐾 Suivi des animaux'],
        [/^(person|sheet|fiche|block|bloc|daboville|sosa|gender|identity|family|parents|branches|champs|kin|row-|events)/,'👤 Les fiches'],[/^(enquete|pistes|hypo|questions|battue|adn|gaps|boussole)/,'🔍 Enquêtes'],
        [/^(recherche|research|tout-|list|listes|paniers|ranger|connexions|cx-|trouve|trouvailles|mylists|choix)/,'🔎 Recherche et listes'],[/^(jeux|goose)/,'🎲 Jeux'],
        [/^(recueil|artist|site|web|monographie|heritage|tournee|gazette|recit|rapports|oeuvres)/,'📚 Recueils, artistes et site'],[/^(stats|dashboard|dash|widget|horloges|calculette|carres|pomodoro|journee|calendar)/,'🏠 Tableau de bord et outils'],[/./,'⚙️ Autres écrans']];
    const mcScreen=key=>MC_SCREENS.findIndex(x=>x[0].test(key.slice(11)));
    const mcNamed=key=>!!(MC_LCNDA[key]||MC_PLACES[key]||MC_AUTO[key]||MC_NAMES[key]||mcMenuTab(key));
    const MC_GROUP_PAGE={g_look:'look_theme',g_menus:'nav_menus',g_search:'recherche_fr',g_maps:'design_maps',g_sheets:'design_sheets',g_graphs:''};
    function mcPlace(key,group){const p=MC_PLACES[key];if(p)return {tab:p[1]&&(window.LCNDA_APP.reglagesA?.()||!/^(look_|nav_)/.test(p[1]))?p[1]:(p[1]?'design':''),sub:p[2],what:p[3]};const t=MC_GROUP_PAGE[group]||'';return {tab:t&&(window.LCNDA_APP.reglagesA?.()||!/^(look_|nav_)/.test(t))?t:(t?'design':''),sub:'',what:''};}
    function mcCount(raw){let v;try{v=JSON.parse(raw);}catch(_){return '';}if(Array.isArray(v))return plural(v.length,'élément');if(v&&typeof v==='object')return plural(Object.keys(v).length,'réglage');return '';}
    /* seulement de vrais réglages : le registre (heritage-studio.js, ALL_SKIP) écarte les données et les secrets (réglages enregistrés, panier, parties, chronomètre, clés d’accès, Sosa 1),
       pour que « ↺ Remettre comme au départ » ne les efface jamais */
    function changedSettings(){
        const isSet=window.LCNDA_EXT?.settingsRegistry?.isAllKey;
        const out=[];let n=0;try{n=localStorage.length;}catch(_){return out;}
        for(let i=0;i<n;i++){const key=localStorage.key(i);if(key&&MC_LCNDA[key]){out.push({key,group:MC_LCNDA[key][1],value:localStorage.getItem(key)});continue;}
            if(!key||!/^genealogie-/.test(key)||MC_SKIP.test(key)||(isSet&&!isSet(key)&&!MC_AUTO[key]&&!/-\d+$/.test(key) /* le choix fait sur UNE fiche (« …-12 ») reste dans la liste, comme avant */))continue;
            const g=/* « shortcut-presets » : pas de l’apparence */ /^genealogie-shortcut/.test(key)?MC_GROUPS[MC_GROUPS.length-1]:MC_GROUPS.find(x=>x[3].test(key.slice(11)));out.push({key,group:g[0],value:localStorage.getItem(key)});}
        // les réglages sans nom à eux : une ligne par écran et par groupe
        const rows=[],screens=new Map();
        for(const r of out.sort((a,b)=>a.key.localeCompare(b.key))){
            if(mcNamed(r.key)){rows.push(r);continue;}
            const at=mcScreen(r.key),id=`ecran-${at}-${r.group}`;
            if(!screens.has(id)){const row={key:id,screen:at,group:r.group,keys:[],value:''};screens.set(id,row);rows.push(row);}
            screens.get(id).keys.push(r.key);
        }
        return rows;
    }
    /** « genealogie-menu-jeu » : l’onglet Jeux ajouté au menu (ou retiré) → son vrai nom, pas « Menu jeu » */
    const mcMenuTab=key=>{const k=(key.match(/^genealogie-menu-(\w+)$/)||[])[1],M=window.LCNDA_APP.appModules;return k&&M&&Object.hasOwn(M,k)?M[k][1]:'';};
    const mcName=key=>{const nm=MC_LCNDA[key]?.[0]||MC_PLACES[key]?.[0]||MC_AUTO[key]?.[0]||MC_NAMES[key],tab=nm?'':mcMenuTab(key);return tab?i18n('🧭 L’onglet « {name} »',{name:i18n(tab)}):i18n(nm||'⚙️ Un autre réglage');};
    const mcRowName=r=>r.keys?i18n('{screen} : ses réglages',{screen:i18n(MC_SCREENS[r.screen][1])}):mcName(r.key);
    function mcValue(raw){let v;try{v=JSON.parse(raw);}catch(_){v=raw;}
        if(Array.isArray(v))return plural(v.length,'élément');if(v&&typeof v==='object')return plural(Object.keys(v).length,'réglage');
        if(typeof v==='string'&&/^[a-z0-9_-]+$/i.test(v)&&/[a-z]/i.test(v))return i18n('changé'); // un mot de l’app (« round », « tilted ») : jamais montré tel quel
        if(v===true)return i18n('oui');if(v===false)return i18n('non');const t=String(v??'');return t.length>60?t.slice(0,60)+'…':t;}
    /** après une remise : l'apparence et la colonne suivent tout de suite ; le reste au prochain affichage */
    function afterSettingsReset(){try{window.LCNDA_APP.applyDesign?.();}catch(_){}try{renderSidebar();}catch(_){}}
    function renderMyChanges(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='mes_changements')return;
        const all=changedSettings(),ro=isKiosk(),autoRows=all.filter(r=>MC_AUTO[r.key]),rows=all.filter(r=>!MC_AUTO[r.key]);
        const groups=MC_GROUPS.map(([id,icon,label])=>({id,icon,label,rows:rows.filter(r=>r.group===id)})).filter(g=>g.rows.length);
        const rowHtml=r=>{const pl=mcPlace(r.keys?r.keys[0]:r.key,r.group),n=r.keys?plural(r.keys.length,'réglage'):mcCount(r.value),what=[pl.what?i18n(pl.what):'',n].filter(Boolean).join(' · ')||(mcMenuTab(r.key)&&!MC_PLACES[r.key]?i18n(/^(0|false|"?non"?)?$/.test(r.value||'')?'Caché':'Montré'):mcValue(r.value));
            return `<li class="mc-row" data-mc-row><span class="mc-name"><b>${escapeHtml(mcRowName(r))}</b><small>${escapeHtml(what)}</small></span>${pl.tab?`<button class="button small secondary" type="button" data-mc-go="${escapeHtml(pl.tab)}" data-mc-sub="${escapeHtml(pl.sub||'')}">${escapeHtml(i18n('↗ Y aller'))}</button>`:''}${ro?'':`<button class="icon-button" type="button" data-mc-reset="${escapeHtml(r.key)}" title="${escapeHtml(i18n('Remettre comme au départ'))}" aria-label="${escapeHtml(i18n('Remettre « {name} » comme au départ',{name:mcRowName(r)}))}">↺</button>`}</li>`;};
        const redo=()=>{if(state.module==='maintenance'&&state.maintenanceTab==='mes_changements')renderMyChanges();};
        const resetKeys=(keys,message)=>{window.LCNDA_APP.undoLocalChange(message,keys,()=>keys.forEach(k=>{try{localStorage.removeItem(k);}catch(_){}}),()=>{afterSettingsReset();redo();});afterSettingsReset();redo();};
        $('#workspace').innerHTML=`<section class="page mc-page">${window.LCNDA_UI.pageHeader({title:i18n('Ce que j’ai changé'),icon:'🔎',help:escapeHtml(i18n('Les réglages qui ne sont plus ceux de départ. « ↺ » remet un réglage comme au départ ; « ↶ Annuler » le rétablit. Certains réglages ne changent l’écran qu’après avoir rechargé la page.')),
            actions:ro||!rows.length?[]:[`<button class="button secondary" type="button" data-mc-reset-all>${escapeHtml(i18n('↺ Remettre comme au départ'))}</button>`,`<button class="button secondary" type="button" data-mc-reload>${escapeHtml(i18n('⟳ Recharger la page'))}</button>`]})}
            ${rows.length?pageFilterHtml('Chercher un réglage…'):''}
            ${rows.length?groups.map(g=>`<section class="maintenance-panel mc-group" data-mc-group="${g.id}"><header class="mc-group-head"><h3>${escapeHtml(g.icon)} ${escapeHtml(i18n(g.label))} <small>${g.rows.length}</small></h3>${ro?'':`<button class="button small secondary" type="button" data-mc-reset-group="${g.id}">${escapeHtml(i18n('↺ Remettre comme au départ'))}</button>`}</header>
                <ul class="mc-list">${g.rows.map(rowHtml).join('')}</ul></section>`).join('')
            :emptyState({icon:'✅',text:i18n('Tout est comme au départ.'),hint:i18n('Aucun réglage n’a été changé sur cette généalogie.')})}
            ${autoRows.length?`<section class="maintenance-panel mc-group mc-auto" data-mc-group="auto"><h3>${escapeHtml(i18n('🧠 Ce que l’app retient toute seule'))}</h3><p class="muted">${escapeHtml(i18n('Ce ne sont pas des réglages que tu as choisis : l’app s’en souvient pour toi. Ils sont rangés à part, repliés.'))}</p>
                <details data-mc-auto><summary>${escapeHtml(i18n('Montrer ({n}) ▸',{n:autoRows.length}))}</summary><ul class="mc-list">${autoRows.map(r=>`<li class="mc-row" data-mc-row><span class="mc-name"><b>${escapeHtml(mcName(r.key))}</b><small>${escapeHtml(mcCount(r.value))}</small></span>${ro?'':`<button class="button small secondary" type="button" data-mc-reset="${escapeHtml(r.key)}">${escapeHtml(i18n(MC_AUTO[r.key][1]))}</button>`}</li>`).join('')}</ul></details></section>`:''}</section>`;
        const page=$('#workspace .mc-page');bindPageFilter(page);
        page.addEventListener('click',event=>{
            const one=event.target.closest('[data-mc-reset]');if(one){const r=all.find(x=>x.key===one.dataset.mcReset);if(r)resetKeys(r.keys||[r.key],i18n('Réglage remis comme au départ : « {name} »',{name:mcRowName(r)}));return;}
            const grp=event.target.closest('[data-mc-reset-group]');if(grp){const g=groups.find(x=>x.id===grp.dataset.mcResetGroup);if(g)resetKeys(g.rows.flatMap(r=>r.keys||[r.key]),i18n('« {group} » remis comme au départ',{group:i18n(g.label)}));return;}
            if(event.target.closest('[data-mc-reset-all]')){resetKeys(rows.flatMap(r=>r.keys||[r.key]),i18n('Tous les réglages remis comme au départ'));return;}
            if(event.target.closest('[data-mc-reload]'))location.reload();
            const go=event.target.closest('[data-mc-go]');if(go){const tab=go.dataset.mcGo,sub=go.dataset.mcSub;state.maintenanceTab=tab;if(sub)state.regATab={...(state.regATab||{}),[tab]:sub};persistUiState();renderSidebar();renderMaintenance();}
        });
    }

    /* ── 🗄 Santé de la base : taille, lignes par table, compacter ── */
    async function renderDbHealth(token=++state.workspaceToken){
        const live=()=>token===state.workspaceToken&&state.module==='maintenance'&&state.maintenanceTab==='base_sante';
        if(!live())return;
        $('#workspace').innerHTML=`<section class="loading-screen">${window.LCNDA_UI.spinner(i18n('Mesure de la base…'))}</section>`;
        let d;try{d=await api('ro_db_health');}catch(error){$('#workspace').innerHTML=`<section class="page">${emptyState({icon:'⚠️',text:error.message})}</section>`;return;}
        if(!live())return;
        const bar=window.LCNDA_EXT?.researchBar;
        const cards=[[i18n('Base'),roSize(d.db_size),d.path_name],[i18n('Place à récupérer'),roSize(d.free_size),i18n('rendue en compactant')],[i18n('Journal en cours'),roSize(d.wal_size),i18n('fichier -wal')],[i18n('Médias'),roSize(d.media_size),plural(d.media_files,'fichier')],[i18n('Lignes en tout'),Number(d.rows_total).toLocaleString('fr-FR'),plural(d.tables.length,'table')]];
        $('#workspace').innerHTML=`<section class="page dbh-page">${window.LCNDA_UI.pageHeader({title:i18n('Santé de la base'),icon:'🗄',help:escapeHtml(i18n('La taille de la base et des médias, et le nombre de lignes de chaque table. « Compacter » rend au disque la place laissée par les suppressions : rien n’est effacé.')),
            primary:isKiosk()?'':`<button class="button" type="button" data-dbh-vacuum>${escapeHtml(i18n('🧹 Compacter la base'))}</button>`,actions:bar?bar.headActions():[]})}
            <div class="dbh-cards">${cards.map(([l,v,h])=>`<article class="dbh-card"><span>${escapeHtml(l)}</span><b>${escapeHtml(v)}</b><small>${escapeHtml(h||'')}</small></article>`).join('')}</div>
            ${Number(d.two_digit)?`<div class="dbh-dates" data-dbh-dates>${window.LCNDA_UI.notice('warn',escapeHtml(plural(Number(d.two_digit),'date avec une année à deux chiffres','dates avec une année à deux chiffres'))+` <button type="button" class="button small secondary" data-dbh-two>${escapeHtml(i18n('Les voir dans « ✅ Contrôle de la base »'))}</button>`)}</div>`:''}
            ${pageFilterHtml('Chercher une table…')}
            <div class="data-table-wrap"><table class="data-table dbh-table"><thead><tr><th>${escapeHtml(i18n('Table'))}</th><th class="num">${escapeHtml(i18n('Lignes'))}</th></tr></thead><tbody>${d.tables.map(t=>`<tr data-mc-row><td>${escapeHtml(t.name)}</td><td class="num">${Number(t.rows).toLocaleString('fr-FR')}</td></tr>`).join('')}</tbody></table></div></section>`;
        const page=$('#workspace .dbh-page');bindPageFilter(page);
        bar?.bindExportPrint(page,()=>({title:i18n('Santé de la base'),head:[i18n('Table'),i18n('Lignes')],rows:d.tables.map(t=>[t.name,String(t.rows)])}));
        $('[data-dbh-two]',page)?.addEventListener('click',()=>window.LCNDA_EXT?.openControle?.({sort:'dates'}));
        $('[data-dbh-vacuum]',page)?.addEventListener('click',async event=>{const b=event.currentTarget;b.disabled=true;b.innerHTML=`<span class="ui-spin" aria-hidden="true"></span>${escapeHtml(i18n('Compactage…'))}`;
            try{const r=await roPost('ro_db_vacuum',{});toast(i18n('Base compactée : {a} → {b}.',{a:roSize(r.before),b:roSize(r.after)}));}catch(error){toast(error.message,'error');}
            if(live())renderDbHealth();});
    }

    /* ── 🔁 Modifications groupées : remplacer un lieu par un autre ── */
    function mountPlaceReplace(token){
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='bulk')return;
        const ws=$('#workspace');if(!ws||ws.querySelector('[data-pr-panel]'))return;
        const P=window.LCNDA_PICKER;
        const sec=document.createElement('section');sec.className='page';sec.style.marginTop='1.5rem';sec.dataset.prPanel='';
        sec.innerHTML=`${window.LCNDA_UI.pageHeader({title:i18n('Remplacer un lieu par un autre'),icon:'🔁',help:escapeHtml(i18n('Tous les événements (et le reste : recensements, dépouillements…) du premier lieu passent au second. Pour nettoyer les lieux après un import : « St Martin » → « Saint-Martin-des-Champs ». « ↶ Annuler » remet tout.'))})}
            <form class="maintenance-panel" data-pr-form><div class="form-grid" style="padding:0">
                <div class="pk-host"><span>${escapeHtml(i18n('Lieu à remplacer'))}</span><div data-pr-from>${P?P.pickerField({name:'from',kind:'place',allowCreate:false}):''}</div></div>
                <div class="pk-host"><span>${escapeHtml(i18n('Remplacé par'))}</span><div data-pr-to>${P?P.pickerField({name:'to',kind:'place',allowCreate:false}):''}</div></div>
                <label class="span-2 checkbox-line"><input type="checkbox" name="delete_from" value="1"> ${escapeHtml(i18n('Supprimer ensuite le lieu remplacé (il ne sert plus)'))}</label>
            </div><div class="page-actions"><button class="button secondary" type="submit">${escapeHtml(i18n('Voir l’aperçu'))}</button></div></form><div data-pr-out></div>`;
        ws.append(sec);
        const form=$('[data-pr-form]',sec),out=$('[data-pr-out]',sec);
        const preview=async()=>{
            const v=formObject(form);if(!Number(v.from)||!Number(v.to)){out.innerHTML=`<p class="muted">${escapeHtml(i18n('Choisis les deux lieux.'))}</p>`;return;}
            out.innerHTML=window.LCNDA_UI.spinner(i18n('Aperçu…'));
            let d;try{d=await api('ro_place_replace_preview',{from:v.from,to:v.to});}catch(error){out.innerHTML=`<p class="muted">${escapeHtml(error.message)}</p>`;return;}
            const counts=Object.entries(d.counts||{}).map(([t,n])=>`${t} : ${n}`).join(' · ');
            out.innerHTML=`<div class="maintenance-panel pr-preview"><p><b>${escapeHtml(i18n('« {a} » → « {b} »',{a:window.LCNDA_APP.placeDisplay?.(d.from)||d.from.name,b:window.LCNDA_APP.placeDisplay?.(d.to)||d.to.name}))}</b> · ${escapeHtml(i18n('{n} élément(s) changeront de lieu',{n:d.total}))}${counts?` <small class="muted">(${escapeHtml(counts)})</small>`:''}</p>
                ${(d.events||[]).length?`<ul class="pr-events">${d.events.map(e=>`<li>${e.person_id?`<button class="table-link" type="button" data-open-person="${Number(e.person_id)}">${escapeHtml(e.who||i18n('Personne sans nom'))}</button>`:escapeHtml(e.who||'')} · ${escapeHtml(e.type)} ${escapeHtml(e.date_text||e.year||'')}</li>`).join('')}</ul>`:''}
                ${isKiosk()?'':`<div class="page-actions"><button class="button" type="button" data-pr-apply ${d.total||v.delete_from?'':'disabled'}>${escapeHtml(i18n('🔁 Remplacer le lieu'))}</button></div>`}</div>`;
            bindTableLinks();
            $('[data-pr-apply]',out)?.addEventListener('click',async()=>{
                try{const r=await roPost('ro_place_replace_apply',{from:Number(v.from),to:Number(v.to),delete_from:form.elements.delete_from.checked?1:0});
                    out.innerHTML='';roUndo(i18n('🔁 Lieu remplacé : {n} élément(s) déplacé(s)',{n:r.count}),r.undo_id,()=>{out.innerHTML='';});
                }catch(error){toast(error.message,'error');}
            });
        };
        form.addEventListener('submit',event=>{event.preventDefault();preview();});
    }

    /* ── 🏷 Étiquettes : règles automatiques (« Poilu » à tout homme né entre 1870 et 1900) ── */
    async function mountLabelRules(token){
        if(token!==state.workspaceToken||state.module!=='maintenance'||state.maintenanceTab!=='labels')return;
        const ws=$('#workspace .page');if(!ws)return;
        let d;try{d=await api('ro_label_rules');}catch(_){return;}
        if(token!==state.workspaceToken||state.maintenanceTab!=='labels')return;
        $('[data-lr-panel]',ws)?.remove();
        const ro=isKiosk(),sec=document.createElement('section');sec.className='maintenance-panel lr-panel';sec.dataset.lrPanel='';
        const labelOpts=sel=>`<option value="0">${escapeHtml(i18n('＋ Nouvelle étiquette…'))}</option>`+d.labels.map(l=>`<option value="${Number(l.id)}" ${Number(sel)===Number(l.id)?'selected':''}>${escapeHtml(l.name)}</option>`).join('');
        sec.innerHTML=`<h3>${escapeHtml(i18n('🏷 Règles automatiques'))}</h3><p class="muted">${escapeHtml(i18n('Une règle pose une étiquette sur toutes les personnes qui y répondent, par exemple « Poilu » à tout homme né entre 1870 et 1900. « ▶ Appliquer » la pose ; « ↶ Annuler » la retire.'))}</p>
            <ul class="lr-list">${d.rules.map(r=>`<li class="lr-row" data-lr-id="${r.id}"><span class="lr-name"><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.describe)}</small></span><span class="ui-badge" style="--badge-color:${escapeHtml(r.label_color||'#0066cc')}">🏷 ${escapeHtml(r.label_name||'?')}</span>${ro?'':`<button class="button small" type="button" data-lr-apply="${r.id}">${escapeHtml(i18n('▶ Appliquer'))}</button><button class="icon-button" type="button" data-lr-more="${r.id}" title="${escapeHtml(i18n('Plus d’actions'))}" aria-label="${escapeHtml(i18n('Plus d’actions'))}">⋯</button>`}</li>`).join('')||`<li class="is-empty">${empty(i18n('Aucune règle pour l’instant.'),{icon:'🏷️'})}</li>`}</ul>
            ${ro?'':`<form class="lr-form" data-lr-form><input type="hidden" name="id" value="0"><div class="form-grid" style="padding:0">
                <label>${escapeHtml(i18n('Nom de la règle'))}<input name="name" maxlength="120" placeholder="${escapeHtml(i18n('Ex : Poilus'))}"></label>
                <label>${escapeHtml(i18n('Étiquette à poser'))}<select name="label_id">${labelOpts(0)}</select></label>
                <label data-lr-newlabel>${escapeHtml(i18n('Nom de la nouvelle étiquette'))}<input name="label_name" maxlength="80" placeholder="${escapeHtml(i18n('Ex : Poilu'))}"></label>
                <label>${escapeHtml(i18n('Sexe'))}<select name="gender"><option value="">${escapeHtml(i18n('Indifférent'))}</option><option value="male">${escapeHtml(i18n('Homme'))}</option><option value="female">${escapeHtml(i18n('Femme'))}</option></select></label>
                <label>${escapeHtml(i18n('Né(e) en ou après'))}<input name="born_from" type="number" min="1" max="2200" placeholder="1870"></label>
                <label>${escapeHtml(i18n('Né(e) en ou avant'))}<input name="born_to" type="number" min="1" max="2200" placeholder="1900"></label>
                <label>${escapeHtml(i18n('Lieu (contient)'))}<input name="place" maxlength="100" placeholder="${escapeHtml(i18n('Ex : Corrèze'))}"></label>
                <label>${escapeHtml(i18n('Métier (contient)'))}<input name="occupation" maxlength="100" placeholder="${escapeHtml(i18n('Ex : cultivateur'))}"></label>
                <label>${escapeHtml(i18n('Nom (contient)'))}<input name="last_name" maxlength="100" placeholder="MAZAUD"></label>
                <label>${escapeHtml(i18n('Qui'))}<select name="living"><option value="">${escapeHtml(i18n('Vivants et décédés'))}</option><option value="living">${escapeHtml(i18n('Seulement les vivants'))}</option><option value="deceased">${escapeHtml(i18n('Seulement les décédés'))}</option></select></label>
                ${d.searches.length?`<label>${escapeHtml(i18n('Et dans la recherche enregistrée'))}<select name="saved_search"><option value="0">${escapeHtml(i18n('Aucune'))}</option>${d.searches.map(x=>`<option value="${Number(x.id)}">${escapeHtml(x.name)}</option>`).join('')}</select></label>`:''}
            </div><p class="muted" data-lr-preview></p><div class="page-actions"><button class="button secondary" type="button" data-lr-check>${escapeHtml(i18n('Voir qui est concerné'))}</button><button class="button" type="submit">${escapeHtml(i18n('💾 Enregistrer la règle'))}</button></div></form>`}`;
        const formSection=$('#label-form',ws)?.closest('section, form')||null;
        if(formSection&&formSection.parentElement===ws)formSection.after(sec);else ws.append(sec);
        const form=$('[data-lr-form]',sec);
        const criteria=()=>{const v=formObject(form);return {gender:v.gender||'',born_from:v.born_from||0,born_to:v.born_to||0,place:v.place||'',occupation:v.occupation||'',last_name:v.last_name||'',living:v.living||'',saved_search:v.saved_search||0};};
        const syncNew=()=>{const box=$('[data-lr-newlabel]',form);if(box)box.hidden=Number(form.elements.label_id.value)>0;};
        if(form){syncNew();form.elements.label_id.addEventListener('change',syncNew);
            $('[data-lr-check]',form).addEventListener('click',async()=>{const box=$('[data-lr-preview]',form);box.textContent=i18n('Calcul…');
                try{const r=await api('ro_label_rule_preview',{criteria:JSON.stringify(criteria()),label_id:form.elements.label_id.value});
                    box.innerHTML=`${escapeHtml(i18n('{n} personne(s) : {what}.',{n:r.count,what:r.describe}))}${r.already?` ${escapeHtml(i18n('{n} l’ont déjà.',{n:r.already}))}`:''} ${r.sample.map(p=>`<button class="table-link" type="button" data-open-person="${p.id}">${escapeHtml(p.name)}${p.birth_year?` (${escapeHtml(p.birth_year)})`:''}</button>`).join(', ')}${r.count>r.sample.length?' …':''}`;bindTableLinks();
                }catch(error){box.textContent=error.message;}});
            form.addEventListener('submit',async event=>{event.preventDefault();const v=formObject(form);
                try{await roPost('ro_label_rule_save',{id:Number(v.id)||0,name:v.name||'',label_id:Number(v.label_id)||0,label_name:v.label_name||'',criteria:criteria()});toast(i18n('Règle enregistrée.'));await mountLabelRules(token);}catch(error){toast(error.message,'error');}});
        }
        const refreshAll=async()=>{if(state.module!=='maintenance'||state.maintenanceTab!=='labels')return;const t=++state.workspaceToken;state.currentLabelsCache=null;await renderLabelTools(t);await mountLabelRules(t);};
        const apply=async id=>{try{const r=await roPost('ro_label_rule_apply',{id});await refreshAll();roUndo(i18n('🏷 « {label} » posée sur {n} personne(s)',{label:r.label||'',n:r.added||0}),r.undo_id,refreshAll);}catch(error){toast(error.message,'error');}};
        const edit=rule=>{if(!form)return;form.elements.id.value=rule.id;form.elements.name.value=rule.name;form.elements.label_id.value=String(rule.label_id);syncNew();Object.entries(rule.criteria).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v||(k==='saved_search'?'0':'');});form.scrollIntoView({behavior:'smooth',block:'center'});};
        const del=async id=>{try{const r=await roPost('ro_label_rule_delete',{id});await mountLabelRules(token);roUndo(i18n('Règle supprimée'),r.undo_id,()=>mountLabelRules(state.workspaceToken));}catch(error){toast(error.message,'error');}};
        const items=rule=>[{icon:'▶',label:i18n('Appliquer'),run:()=>apply(rule.id)},{icon:'✎',label:i18n('Modifier'),run:()=>edit(rule)},{icon:'🗑',label:i18n('Supprimer'),danger:true,run:()=>del(rule.id)}];
        sec.addEventListener('click',event=>{const a=event.target.closest('[data-lr-apply]');if(a){apply(Number(a.dataset.lrApply));return;}
            const m=event.target.closest('[data-lr-more]');if(m){const rule=d.rules.find(r=>r.id===Number(m.dataset.lrMore));if(rule)window.LCNDA_UI.menuAt(m,items(rule));}});
        if(!ro)sec.addEventListener('contextmenu',event=>{const li=event.target.closest('[data-lr-id]');if(!li)return;const rule=d.rules.find(r=>r.id===Number(li.dataset.lrId));if(rule)window.LCNDA_UI.contextMenu(event,items(rule));});
    }
    window.LCNDA_EXT=window.LCNDA_EXT||{};
    window.LCNDA_EXT.reglagesOutils={changedSettings,renderMyChanges,renderDbHealth,mountPlaceReplace,mountLabelRules};

    window.LCNDA_PARTS = window.LCNDA_PARTS || {};
    Object.assign(window.LCNDA_PARTS, {renderMaintenance, renderMaintenanceSidebar});
    if (state.module === 'maintenance' && state.bootstrap) renderSidebar(); // la colonne de gauche attendait ce fichier (sinon le démarrage s'en charge)
})();
