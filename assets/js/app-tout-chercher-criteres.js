/* LCNDA — 🔎 Tout chercher : le volet « ＋ Ajouter un critère » (maquette-tout-chercher-complet.html, cartes au trait noir, ombre bleue).
 *  15 onglets ; dans chacun des cartes (barre de titre noire, lignes « étiquette | réglage », pastilles à cocher qui passent en bleu).
 *  Chaque critère rempli s'écrit dans la barre (« métier:meunier ») et devient une étiquette ✕ ; écrire dans la barre remplit le volet :
 *  la barre est la seule vérité (le serveur lit les deux : lib/tout_chercher.php, tc_full_options).
 *  Ce que le serveur ne sait pas encore faire reste visible, grisé, « bientôt » (la raison en bulle) : jamais de faux résultats.
 *  🔎 « Chercher un critère », « Tout replier », « ↶ Tout effacer » (↶ Annuler), « 💾 Enregistrer ces critères » (genealogie-tout-chercher : crit,
 *  aussi dans les « 💾 Réglages enregistrés »).
 *  ⋯ Réorganiser : les onglets, les cartes d'un onglet, les lignes d'une carte — LA fenêtre commune (UI.menus.open : glisser ⠿, ↑ / ↓,
 *  Affiché / Masqué, ↺, ↶ Annuler), gardée dans « genealogie-menus » (clés tc:tabs, tc:cards:…, tc:card:…) ; « ↶ Réinitialiser » remet tout.
 *  API : LCNDA_EXT.tcCrit = {html(ctx), bind(box, ctx) (une fois), mount(box, ctx) (après chaque dessin), TABS, CARDS, SOON}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const B = () => ext.tcBar;
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    /* ═════ les onglets et leurs cartes ═════ */
    const TABS = [['main', '⭐', 'Principal', ['parts', 'read', 'who', 'when', 'place']], ['people', '👤', 'Personnes', ['ident', 'who']], ['family', '👪', 'Famille', ['family', 'ages']],
        ['dates', '📅', 'Dates', ['when', 'ages']], ['places', '📍', 'Lieux', ['place']], ['acts', '📜', 'Actes et sources', ['acts']], ['docs', '🖼', 'Documents', ['docs']],
        ['jobs', '⚒', 'Métiers et vie', ['jobs']], ['mil', '⚔', 'Militaire', ['mil']], ['goods', '💰', 'Biens', ['goods']], ['dna', '🧬', 'ADN', ['dna']],
        ['ctx', '🌍', 'Contexte', ['ctx']], ['work', '🧩', 'Mon travail', ['work']], ['quality', '✔', 'Qualité', ['quality']], ['expert', '🧪', 'Expert', ['read', 'results', 'parts']]];
    // pourquoi « bientôt » (la bulle) : ce qui manque dans la base ou dans le moteur
    const WHY = {data: 'Ces informations ne sont pas encore rangées dans la base : ce critère viendra avec elles.', engine: 'Le moteur de recherche ne sait pas encore le calculer.',
        view: 'Ces façons de voir les résultats viendront avec la suite de « Tout chercher ».'};
    const soon = (id, label, why = 'engine', type = 'chip') => ({id, label, soon: why, type});
    const PARTS = [['persons', 'Personnes'], ['sources', 'Sources et transcriptions'], ['documents', 'Documents et photos'], ['investigations', 'Enquêtes'], ['sheets', 'Fiches'],
        ['places', 'Lieux'], ['work', 'Atelier, Journal, Paniers'], ['succession', 'Successions'], ['data', 'Données installées']];
    const SEL = (id, label, bar, options, extra = {}) => ({id, label, type: 'select', bar, options, ...extra});
    const CARDS = {
        parts: {icon: '📂', t: 'Où chercher', rows: [...PARTS.map(([k, l]) => ({id: 'p-' + k, type: 'part', part: k, label: l})),
            {id: 'p-maps', type: 'part', part: 'maps', label: 'Cartes et diagrammes'}, {id: 'p-games', type: 'part', part: 'games', label: 'Trésors'}, {id: 'p-trash', type: 'part', part: 'trash', label: 'Corbeille'},
            SEL('p-field', 'Dans le champ', 'champ', [['', 'tous'], ['nom', 'le nom'], ['prénom', 'le prénom'], ['métier', 'le métier'], ['note', 'les notes'], ['lieu', 'le lieu'], ['titre', 'le titre']])]},
        read: {icon: '🔤', t: 'Comment lire les mots', rows: [{id: 'o-accents', type: 'opt', o: 'accents', label: 'Sans tenir compte des accents'}, {id: 'o-phon', type: 'opt', o: 'phon', label: 'Sons proches (Mazaud ≈ Mazaut)'},
            {id: 'o-phonest', type: 'opt', o: 'phon_est', label: '🔤 + Europe de l’Est (Schmidt ≈ Szmit, Smit)'}, // heritage-idees36-a2.js, lib/idees36_a.php
            {id: 'o-word', type: 'opt', o: 'word', label: 'Mot entier seulement'}, {id: 'o-casse', type: 'opt', o: 'casse', label: 'Majuscules exactes'},
            {id: 'o-fuzzy', type: 'flag', bar: 'lire', val: 'fautes', label: 'Orthographe proche, fautes tolérées'}, {id: 'o-given', type: 'flag', bar: 'lire', val: 'prénoms', label: 'Variantes de prénoms (Jean ≈ Jehan)'},
            {id: 'o-oldnames', type: 'flag', bar: 'lire', val: 'anciens-noms', label: 'Anciens noms de lieux'}, {id: 'o-near', type: 'num', bar: 'proche', label: 'Mots proches : au plus', unit: 'mots d’écart'}]},
        who: {icon: '👥', t: 'Parmi quelles personnes', rows: [{id: 'w-who', type: 'who', label: 'Parmi'}, {id: 'w-gens', type: 'gens', label: 'Générations'},
            {id: 'w-cousins', type: 'text', bar: 'cousins', kind: 'person', label: 'Cousins de…'}, {id: 'w-line', type: 'text', bar: 'ligneepere', kind: 'person', label: 'Lignée de père en fils de…'},
            {id: 'w-line2', type: 'text', bar: 'ligneemere', kind: 'person', label: 'Lignée de mère en fille de…'}, {id: 'w-contemp', type: 'text', bar: 'contemporains', kind: 'person', label: 'Contemporains de…'},
            {id: 'w-same', type: 'text', bar: 'memelieu', kind: 'person', label: 'Même lieu que…'}]},
        ident: {icon: '👤', t: 'Identité', rows: [{id: 'i-nom', type: 'text', bar: 'nom', label: SENS('Nom', 'surname')}, {id: 'i-prenom', type: 'text', bar: 'prenom', label: 'Prénom'},
            SEL('i-sexe', 'Sexe', 'sexe', [['', 'tous'], ['femme', 'femmes'], ['homme', 'hommes']]), SEL('i-statut', 'Statut', 'statut', [['', 'tous'], ['décédé', 'décédés'], ['vivant', 'vivants'], ['à-vérifier', 'à vérifier']])]},
        when: {icon: '📅', t: 'Quand', rows: [{id: 'd-years', type: 'years', label: 'Années'}, SEL('d-century', 'ou siècle', 'siecle', [['', '—'], ...[12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map(n => [String(n), '{n}e siècle'])], {group: ['annee', 'avant', 'apres', 'siecle', 'decennie']}),
            {id: 'd-on', type: 'on', label: 'Porte sur'}, {id: 'd-days', type: 'days', label: 'Ces derniers jours'}, {id: 'd-type', type: 'evtype', label: 'Événement'},
            SEL('d-pendant', 'Pendant', 'pendant', [['', '—'], ['révolution', 'la Révolution'], ['guerre', 'une guerre'], ['épidémie', 'une épidémie'], ['famine', 'une famine'], ['hiver', 'un hiver terrible']]),
            {id: 'd-approx', type: 'flag', bar: 'date', val: 'approx', label: 'date approximative'},
            SEL('d-month', 'Mois', 'mois', [['', '—'], ...['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'].map(m => [m, m])]),
            SEL('d-day', 'Jour de la semaine', 'jour', [['', '—'], ...['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map(d => [d, d])]),
            SEL('d-season', 'Saison', 'saison', [['', '—'], ['hiver', 'hiver (décembre à février)'], ['printemps', 'printemps (mars à mai)'], ['été', 'été (juin à août)'], ['automne', 'automne (septembre à novembre)']]),
            SEL('d-cal', 'Calendrier (républicain, julien)', 'calendrier', [['', '—'], ['républicain', 'républicain'], ['julien', 'julien'], ['grégorien', 'grégorien']])]},
        ages: {icon: '⏳', t: 'Âges et durées', rows: [{id: 'a-death', type: 'range', bar: 'agedeces', label: 'Âge au décès entre', unit: 'ans'}, {id: 'a-marr', type: 'range', bar: 'agemariage', label: 'Âge au mariage entre', unit: 'ans'},
            {id: 'a-gap', type: 'range', bar: 'ecartage', label: 'Écart d’âge des époux entre', unit: 'ans'}, {id: 'a-len', type: 'range', bar: 'dureemariage', label: 'Durée du mariage entre', unit: 'ans'},
            {id: 'a-bapt', type: 'range', bar: 'delaibapteme', label: 'Délai du baptême entre', unit: 'jours'},
            {id: 'a-mother', type: 'range', bar: 'agemere', label: 'Âge de la mère à la naissance entre', unit: 'ans'}, {id: 'a-father', type: 'range', bar: 'agepere', label: 'Âge du père à la naissance entre', unit: 'ans'}]},
        place: {icon: '📍', t: 'Où', rows: [{id: 'l-around', type: 'around', label: 'Lieu'}, {id: 'l-km', type: 'km', label: 'Rayon'}, {id: 'l-text', type: 'text', bar: 'lieu', kind: 'place', label: 'ou commune / département / pays'},
            SEL('l-of', 'Lieu de', 'lieude', [['', 'n’importe quel événement'], ['naissance', 'naissance'], ['décès', 'décès'], ['mariage', 'mariage']]),
            {id: 'l-dist', type: 'gt', bar: 'distance', label: 'Distance naissance → décès plus de', unit: 'km'},
            {id: 'l-migr', type: 'flag', bar: 'avec', val: 'migration', label: 'a migré'}, {id: 'l-abroad', type: 'flag', bar: 'avec', val: 'etranger', label: 'à l’étranger'},
            {id: 'l-draw', type: 'zone', label: 'Zone dessinée sur la carte'}, {id: 'l-alt', type: 'range', bar: 'altitude', label: 'Altitude entre', unit: 'm'},
            {id: 'l-gone', type: 'flag', bar: 'avec', val: 'commune-disparue', label: 'Commune disparue'}]},
        family: {icon: '👪', t: 'Famille', rows: [SEL('f-kids', 'Enfants', 'enfants', [['', 'peu importe'], ['0', 'aucun'], ['1..3', '1 à 3'], ['4..7', '4 à 7'], ['>7', 'plus de 7']]),
            SEL('f-marr', 'Mariages', 'mariages', [['', 'peu importe'], ['1', '1'], ['2+', '2 et plus']]),
            {id: 'f-noparents', type: 'flag', bar: 'sans', val: 'parents', label: 'sans parents'}, {id: 'f-nospouse', type: 'flag', bar: 'sans', val: 'conjoint', label: 'sans conjoint'},
            {id: 'f-widow', type: 'flag', bar: 'avec', val: 'veuf', label: 'veuf, veuve'}, {id: 'f-natural', type: 'flag', bar: 'avec', val: 'enfant-naturel', label: 'enfant naturel'},
            {id: 'f-placed', type: 'flag', bar: 'avec', val: 'placement', label: 'placé, adopté'}, {id: 'f-twins', type: 'flag', bar: 'avec', val: 'jumeau', label: 'jumeaux'},
            {id: 'f-cousins', type: 'flag', bar: 'avec', val: 'mariage-cousins', label: 'mariage entre cousins'}, {id: 'f-step', type: 'flag', bar: 'avec', val: 'famille-recomposee', label: 'famille recomposée'},
            {id: 'f-implex', type: 'flag', bar: 'avec', val: 'implexe', label: 'implexe'},
            SEL('f-rank', 'Rang (aîné, benjamin)', 'rang', [['', 'peu importe'], ['aîné', 'l’aîné(e)'], ['cadet', 'ni l’aîné ni le dernier'], ['benjamin', 'le benjamin, la benjamine'], ['unique', 'enfant unique']])]},
        acts: {icon: '📜', t: 'Actes et sources', rows: [{id: 's-src', type: 'sources', label: 'Sources'}, {id: 's-txt', type: 'flag', bar: 'avec', val: 'texte', label: 'transcrit'},
            {id: 's-cote', type: 'text', bar: 'cote', label: 'Cote'},
            SEL('s-type', 'Type d’acte', 'acte', [['', 'peu importe'], ['naissance', 'naissance'], ['baptême', 'baptême'], ['mariage', 'mariage'], ['décès', 'décès'], ['sépulture', 'sépulture'], ['notarial', 'acte notarié'], ['notoriété', 'acte de notoriété'], ['recensement', 'recensement'], ['militaire', 'militaire'], ['lettre', 'lettre'], ['autre', 'autre']]),
            SEL('s-reg', 'Registre (paroissial, état civil, notarié)', 'registre', [['', 'peu importe'], ['paroissial', 'registre paroissial'], ['état-civil', 'état civil'], ['notarial', 'notarié'], ['recensement', 'recensement'], ['militaire', 'militaire'], ['cadastre', 'cadastre'], ['judiciaire', 'judiciaire'], ['hospitalier', 'hospitalier'], ['presse', 'presse'], ['correspondance', 'correspondance'], ['autre', 'autre']]),
            SEL('s-role', 'Cité comme (parrain, témoin…)', 'cite', [['', 'peu importe'], ['parrain', 'parrain ou marraine'], ['témoin', 'témoin'], ['déclarant', 'déclarant'], ['tout', 'parrain, témoin ou déclarant']]),
            {id: 's-contra', type: 'flag', bar: 'avec', val: 'contradiction', label: 'Sources contradictoires'},
            SEL('s-proof', 'Preuve', 'preuve', [['', 'peu importe'], ['prouvée', 'prouvé'], ['probable', 'probable'], ['possible', 'possible'], ['réfutée', 'réfuté'], ['à-vérifier', 'à vérifier']]),
            {id: 's-signed', type: 'flag', bar: 'signe', val: 'oui', label: 'signé'}, {id: 's-nosign', type: 'flag', bar: 'signe', val: 'non', label: 'ne sait signer'},
            {id: 's-margin', type: 'flag', bar: 'avec', val: 'mention-marginale', label: 'mention marginale'}, {id: 's-lang', type: 'text', bar: 'langue', label: 'Langue (latin, occitan…)'}]},
        docs: {icon: '🖼', t: 'Documents', rows: [SEL('m-type', 'Type', 'type', [['', 'tous'], ['acte', 'acte'], ['photo', 'photo'], ['carte', 'carte postale'], ['lettre', 'lettre']]),
            {id: 'm-fmt', type: 'formats', label: 'Format'}, {id: 'm-mo', type: 'num', bar: 'taille', label: 'Taille : plus de', unit: 'Mo', step: '0.1'},
            {id: 'm-px', type: 'num', bar: 'largeur', label: 'Largeur : au moins', unit: 'px'},
            {id: 'm-nodate', type: 'flag', bar: 'sans', val: 'date', label: 'sans date'}, {id: 'm-person', type: 'flag', bar: 'avec', val: 'personne', label: 'personne identifiée'},
            {id: 'm-nolink', type: 'flag', bar: 'sans', val: 'lien', label: 'rattaché à aucune fiche'},
            {id: 'm-corr', type: 'text', bar: 'correspondant', label: 'Expéditeur ou destinataire'},
            {id: 'm-pages', type: 'range', bar: 'pages', label: 'Pages entre', unit: 'pages'}, {id: 'm-dur', type: 'range', bar: 'duree', label: 'Durée entre', unit: 'min'},
            {id: 'm-dup', type: 'flag', bar: 'avec', val: 'doublon-image', label: 'doublon d’image'}]},
        jobs: {icon: '⚒', t: 'Métiers et vie', rows: [{id: 'j-job', type: 'text', bar: 'metier', label: 'Métier'}, {id: 'j-father', type: 'text', bar: 'metierpere', label: 'Métier du père'},
            {id: 'j-cause', type: 'text', bar: 'cause', label: 'Cause du décès'},
            SEL('j-family', 'Famille de métier', 'famillemetier', [['', 'peu importe'], ['agriculture', 'agriculture et forêt'], ['artisanat', 'artisanat'], ['industrie', 'industrie, mines'], ['commerce', 'commerce'], ['transports', 'transports et mer'], ['services', 'services, domestiques'], ['armée', 'armée et police'], ['clergé', 'clergé'], ['libérales', 'professions libérales, école, administration'], ['rentiers', 'rentiers, rangs et statuts'], ['foyer', 'au foyer, sans profession']]),
            {id: 'j-change', type: 'flag', bar: 'avec', val: 'changement-metier', label: 'a changé de métier'}, {id: 'j-gone', type: 'flag', bar: 'avec', val: 'metier-disparu', label: 'métier disparu'},
            {id: 'j-owner', type: 'flag', bar: 'avec', val: 'proprietaire', label: 'propriétaire'}, {id: 'j-noble', type: 'flag', bar: 'avec', val: 'noble', label: 'noble'}, {id: 'j-clergy', type: 'flag', bar: 'avec', val: 'clerge', label: 'clergé'},
            {id: 'j-elected', type: 'flag', bar: 'avec', val: 'elu', label: 'élu'}, {id: 'j-read', type: 'flag', bar: 'avec', val: 'sait-lire', label: 'sait lire'}, {id: 'j-diploma', type: 'text', bar: 'diplome', label: 'Diplôme (« oui » : n’importe lequel)'}]},
        mil: {icon: '⚔', t: 'Militaire', rows: [{id: 'x-mpf', type: 'flag', bar: 'avec', val: 'mpf', label: 'mort pour la France'},
            {id: 'x-class', type: 'range', bar: 'classe', label: 'Classe entre'}, {id: 'x-reg', type: 'text', bar: 'regiment', label: 'Régiment'},
            {id: 'x-hurt', type: 'flag', bar: 'avec', val: 'blessé', label: 'blessé'}]},
        goods: {icon: '💰', t: 'Biens', rows: [{id: 'g-succ', type: 'flag', bar: 'avec', val: 'succession', label: 'avec une succession'},
            {id: 'g-dot', type: 'range', bar: 'dot', label: 'Dot ou montant (en euros d’aujourd’hui)', unit: '€', nk: 1},
            {id: 'g-will', type: 'flag', bar: 'avec', val: 'testament', label: 'testament', nk: 1}]},
        dna: {icon: '🧬', t: 'ADN', rows: [{id: 'n-tested', type: 'flag', bar: 'avec', val: 'adn', label: 'testé ADN', nk: 1}, {id: 'n-cm', type: 'range', bar: 'cm', label: 'ADN partagé entre', unit: 'cM', nk: 1},
            {id: 'n-hg', type: 'text', bar: 'haplogroupe', label: 'Haplogroupe', nk: 1}]},
        ctx: {icon: '🌍', t: 'Contexte', rows: [SEL('c-pendant', 'Pendant', 'pendant', [['', '—'], ['révolution', 'la Révolution'], ['guerre', 'une guerre'], ['épidémie', 'une épidémie'], ['famine', 'une famine'], ['hiver', 'un hiver terrible']]),
            {id: 'c-data', type: 'part', part: 'data', label: '🧰 Chercher aussi dans les Données installées'},
            SEL('c-lent', 'Carême, Avent', 'liturgie', [['', '—'], ['carême', 'pendant le Carême'], ['avent', 'pendant l’Avent']]),
            {id: 'c-sameday', type: 'flag', bar: 'avec', val: 'même-jour', label: 'Le même jour qu’un événement de l’histoire'},
            SEL('c-weather', 'Le temps qu’il faisait ce jour-là', 'meteo', [['', '—'], ['pluie', 'pluie'], ['neige', 'neige'], ['gel', 'gel'], ['chaleur', 'chaleur (30 °C et plus)'], ['sec', 'sans pluie']])]},
        work: {icon: '🧩', t: 'Mon travail', rows: [{id: 'k-inv', type: 'text', bar: 'enquete', label: 'Enquête'}, {id: 'k-fav', type: 'flag', bar: 'avec', val: 'favori', label: 'favori'},
            SEL('k-state', 'État de l’enquête', 'etatenquete', [['', 'peu importe'], ['en-cours', 'en cours'], ['en-pause', 'en pause'], ['terminée', 'terminée']], {nk: 1}),
            {id: 'k-task', type: 'flag', bar: 'avec', val: 'tâche', label: 'tâche ouverte', nk: 1}, {id: 'k-pin', type: 'flag', bar: 'avec', val: 'épinglé', label: 'épinglé', nk: 1},
            {id: 'k-seen', type: 'flag', bar: 'avec', val: 'vu-récemment', label: 'vu récemment', nk: 1}, {id: 'k-import', type: 'text', bar: 'importe', label: 'Importé depuis', nk: 1},
            {id: 'k-by', type: 'text', bar: 'saisipar', label: 'Saisi par', nk: 1}, {id: 'k-leads', type: 'flag', bar: 'avec', val: 'pistes', label: 'pistes à creuser', nk: 1},
            {id: 'k-missing', type: 'flag', bar: 'avec', val: 'acte-manquant', label: 'acte manquant', nk: 1}, {id: 'k-end', type: 'flag', bar: 'avec', val: 'fin-de-ligne', label: 'fin de ligne', nk: 1}]},
        quality: {icon: '✔', t: 'Qualité et état', rows: [{id: 'q-nodate', type: 'flag', bar: 'sans', val: 'date', label: 'sans date'}, {id: 'q-noplace', type: 'flag', bar: 'sans', val: 'lieu', label: 'sans lieu'},
            {id: 'q-vague', type: 'flag', bar: 'sans', val: 'coordonnees', label: 'lieu imprécis'}, {id: 'q-photo', type: 'state', st: 'photo', label: 'Photo'}, {id: 'q-txt', type: 'state', st: 'texte', label: 'Texte lu'},
            {id: 'q-2src', type: 'flag', bar: 'avec', val: '2-sources', label: 'au moins 2 sources'},
            {id: 'q-incoh', type: 'flag', bar: 'avec', val: 'incohérence', label: 'incohérence', nk: 1}, {id: 'q-dup', type: 'flag', bar: 'avec', val: 'doublon', label: 'doublon possible', nk: 1},
            {id: 'q-homonym', type: 'flag', bar: 'avec', val: 'homonyme', label: 'homonyme'}, {id: 'q-check', type: 'flag', bar: 'avec', val: 'à-vérifier', label: 'à vérifier', nk: 1},
            {id: 'q-hyp', type: 'flag', bar: 'avec', val: 'hypothèse', label: 'hypothèse', nk: 1}, {id: 'q-reread', type: 'flag', bar: 'avec', val: 'à-relire', label: 'à relire', nk: 1},
            {id: 'q-filled', type: 'gt', bar: 'rempli', label: 'Fiche remplie à plus de', unit: '%'}]},
        results: {icon: '📊', t: 'Résultats', rows: [{id: 'r-sort', type: 'sort', label: 'Trier'}, {id: 'r-max', type: 'num', bar: 'max', label: 'Nombre max', unit: 'par sorte'},
            {id: 'r-view', type: 'view', label: 'Voir'}, {id: 'r-group', type: 'grp', label: 'Grouper par'}, {id: 'r-one', type: 'one', label: 'un par nom'},
            {id: 'r-alert', type: 'alert', label: '🔔 me prévenir des nouveaux résultats'},
            {id: 'r-map', type: 'mapv', label: '🗺 Voir sur une carte'}, {id: 'r-tree', type: 'treev', label: '🌳 Voir dans un arbre, un diagramme'}]},
    };
    /* 🔎 « c1 » (lib/tout_chercher_c1.php) : surnoms, prénoms reçus, enfants, remariages, distances, sources, couleurs */
    {
        const F = (id, val, label, bar = 'avec', extra = {}) => ({id, type: 'flag', bar, val, label, ...extra});
        const R = (id, bar, label, unit) => ({id, type: 'range', bar, label, unit});
        CARDS.ident.rows.push(F('i-c1-nick', 'surnom', 'avec un surnom (« dit … »)'), {id: 'i-c1-nicktxt', type: 'text', bar: 'surnom', label: 'Surnom'},
            SEL('i-c1-given', 'Prénom reçu de', 'prenomrecu', [['', 'peu importe'], ['frère', 'un frère ou une sœur mort avant'], ['parrain', 'son parrain ou sa marraine'], ['grand-parent', 'un grand-parent'],
                ['parent', 'son père ou sa mère'], ['oncle', 'un oncle ou une tante'], ['saint', 'le saint du jour']]),
            SEL('i-c1-epoch', 'Prénom pour son époque', 'prenomepoque', [['', 'peu importe'], ['rare', 'rare'], ['courant', 'courant']]),
            F('i-c1-nosex', 'sexe', 'sans sexe', 'sans'), F('i-c1-noname', 'nom', 'sans nom de famille', 'sans'));
        CARDS.who.rows.push({id: 'w-c1-godof', type: 'text', bar: 'parraindu', kind: 'person', label: 'Parrain ou marraine de'}, {id: 'w-c1-bday', type: 'text', bar: 'memeanniv', kind: 'person', label: 'Né le même jour de l’année que'});
        CARDS.family.rows.push(R('f-c1-young', 'enfantsmorts', 'Enfants morts avant 5 ans entre', 'enfants'), F('f-c1-childbed', 'morte-en-couches', 'mère morte en couches'),
            F('f-c1-outlived', 'survécu-à-ses-enfants', 'a survécu à tous ses enfants'), F('f-c1-remarry', 'remarié-dans-l-année', 'remarié dans l’année du veuvage'),
            F('f-c1-half', 'demi-frère', 'demi-frères ou demi-sœurs'), F('f-c1-double', 'doubles-noces', 'doubles noces (deux mariages le même jour)'),
            F('f-c1-legit', 'né-avant-le-mariage', 'né avant le mariage des parents, reconnu'), R('f-c1-grand', 'petitsenfants', 'Petits-enfants entre', 'petits-enfants'));
        CARDS.ages.rows.push(R('a-c1-months', 'moismariage', 'Premier enfant né après le mariage entre', 'mois'), F('a-c1-deathwed', 'mort-dans-l-année-du-mariage', 'mort dans l’année du mariage'),
            F('a-c1-100', 'centenaire', 'centenaire (100 ans et plus)'), {id: 'a-c1-agein', type: 'text', bar: 'ageen', label: 'Âge en une année (1789:20..30)'});
        CARDS.place.rows.push(F('l-c1-same', 'migration', 'né et mort au même endroit', 'sans'), R('l-c1-places', 'lieuxvie', 'Nombre de lieux de vie entre', 'lieux'),
            R('l-c1-spouse', 'conjointkm', 'Conjoint né à une distance entre', 'km'), F('l-c1-village', 'conjoint-même-village', 'conjoint du même village'),
            F('l-c1-country', 'changé-de-pays', 'lieu qui a changé de pays'), R('l-c1-far', 'mortloin', 'Mort loin du dernier lieu de vie, entre', 'km'));
        CARDS.acts.rows.push(F('s-c1-nocall', 'cote', 'source sans cote', 'sans'), R('s-c1-cited', 'citations', 'Source citée entre', 'fois'), R('s-c1-witness', 'actestemoin', 'Témoin ou parrain dans un nombre d’actes entre', 'actes'));
        CARDS.docs.rows.push(SEL('m-c1-tint', 'Couleur', 'teinte', [['', 'peu importe'], ['couleur', 'en couleur'], ['noir-et-blanc', 'noir et blanc']]), F('m-c1-nobody', 'personne', 'photo où personne n’est nommé', 'sans'));
        CARDS.work.rows.push(F('k-c1-basket', 'panier', 'dans un panier', 'avec', {nk: 1}), F('k-c1-label', 'étiquette', 'avec une étiquette'));
    }
    /* 🔎 « c2 » (lib/tout_chercher_c2.php) : morts, fratries, mariages, Sosa, portraits, lettres, souvenirs… */
    {
        const F = (id, val, label, bar = 'avec', extra = {}) => ({id, type: 'flag', bar, val, label, ...extra});
        CARDS.place.rows.push(SEL('l-deathat', 'Mort à', 'morta', [['', 'peu importe'], ['hôpital', 'l’hôpital'], ['hospice', 'l’hospice, l’asile'], ['mer', 'en mer'], ['étranger', 'l’étranger'], ['colonies', 'aux colonies (avant l’indépendance)']]),
            F('l-grave', 'sépulture', 'sépulture connue (tombe, lieu d’inhumation)'));
        CARDS.family.rows.push(F('f-sibwed', 'mariage-même-jour-fratrie', 'marié le même jour qu’un frère ou une sœur'), {id: 'f-span', type: 'range', bar: 'ecartfratrie', label: 'Écart entre l’aîné et le dernier enfant', unit: 'ans'},
            F('f-late', 'enfant-tardif', 'enfant après 45 ans (mère) ou 60 ans (père)'), {id: 'f-paths', type: 'range', bar: 'chemins', label: 'Implexe : ancêtre présent', unit: 'fois'},
            F('f-extinct', 'branche-éteinte', 'branche éteinte', 'avec', {nk: 1}),
            SEL('f-bornwed', 'Né le jour du mariage des parents', 'nemariage', [['', 'peu importe'], ['jour', 'le jour même'], ['mois', 'le mois même']]),
            F('f-outhome', 'né-hors-domicile', 'né hors du domicile des parents'), F('f-found', 'enfant-trouvé', 'enfant trouvé, parents inconnus'), F('f-posthum', 'posthume', 'enfant posthume'),
            F('f-wifeolder', 'épouse-plus-âgée', 'épouse plus âgée'), F('f-widows', 'veuf-épouse-veuve', 'un veuf épouse une veuve'), F('f-swap', 'échange-mariages', 'échange de mariages entre deux fratries'),
            F('f-groomvil', 'mariage-village-époux', 'mariage dans le village de l’époux'), F('f-contract', 'contrat-mariage', 'contrat de mariage'), F('f-divorce', 'divorce', 'divorce, séparation'));
        CARDS.who.rows.push(F('w-sosapair', 'sosa-pair', 'Sosa pair (côté père)'), F('w-sosaimpair', 'sosa-impair', 'Sosa impair (côté mère)'));
        CARDS.ident.rows.push(F('i-portrait', 'portrait', 'avec un portrait'), F('i-noportrait', 'portrait', 'sans portrait', 'sans'), F('i-othersex', 'prénom-autre-sexe', 'prénom surtout donné à l’autre sexe'));
        CARDS.docs.rows.push(F('m-letter', 'lettre', 'cité dans une lettre ou une carte postale'), F('m-memory', 'mémoire', 'un souvenir dans la Mémoire familiale'));
        CARDS.quality.rows.push(F('q-nobirth', 'naissance', 'baptême sans naissance', 'sans'), F('q-nobapt', 'baptême', 'naissance sans baptême', 'sans'), F('q-agediff', 'âge-différent', 'âge écrit au décès ≠ âge calculé'));
        CARDS.ages.rows.push(SEL('a-deathnear', 'Mort près d’un proche', 'mortproche', [['', 'peu importe'], ['jour', 'le même jour'], ['semaine', 'la même semaine']]), F('a-deathyear', 'mort-année-naissance-enfant', 'mort l’année de la naissance d’un enfant'));
        CARDS.ctx.rows.push(F('c-cluster', 'décès-groupés', 'décès groupés au même lieu (épidémie locale ?)'));
        CARDS.jobs.rows.push(F('j-accident', 'accident', 'mort par accident'));
        // 👁 l'historique des fiches ouvertes (lib/fiches_ouvertes.php) : pas en consultation (c'est celui du propriétaire)
        CARDS.work.rows.push({id: 'k-hist', type: 'hist', label: 'Historique des fiches ouvertes', nk: 1}, F('k-never', 'jamais-ouvert', 'Fiche jamais ouverte (depuis le début de l’historique)', 'avec', {nk: 1}),
            F('k-opened', 'déjà-ouvert', 'Fiche déjà ouverte', 'avec', {nk: 1}),
            SEL('k-openedwhen', 'Fiche ouverte', 'ouvert', [['', 'peu importe'], ['7j', 'ces 7 derniers jours'], ['mois', 'ces 30 derniers jours'], ['année', 'ces 12 derniers mois'], [String(new Date().getFullYear()), 'cette année']], {nk: 1}));
    }
    /* 🔎 « c3 » (lib/tout_chercher_c3.php) : lieux de vie, métiers, sources, documents, génération */
    {
        const F = (id, val, label, bar = 'avec', extra = {}) => ({id, type: 'flag', bar, val, label, ...extra});
        CARDS.place.rows.push(F('l-exode', 'exode-rural', 'exode rural (né au village, vécu en ville)'), F('l-back', 'retour-village', 'revenu mourir au village natal'),
            F('l-kidsplaces', 'enfants-lieux-différents', 'enfants nés chacun dans un lieu différent'), F('l-nocoord', 'coordonnees', 'lieu sans coordonnées', 'sans'),
            {id: 'l-dept', type: 'text', bar: 'departement', label: 'Département (ancien nom possible)'}, {id: 'l-addr', type: 'text', bar: 'memeadresse', kind: 'person', label: 'Même rue, même adresse que…'});
        CARDS.jobs.rows.push(SEL('j-like', 'Même métier que', 'metiercomme', [['', 'peu importe'], ['père', 'le père'], ['mère', 'la mère'], ['grand-père', 'un grand-père']]),
            SEL('j-domain', 'Domaine du métier (eau, forêt, mine, route…)', 'domainemetier', [['', 'peu importe'], ['terre', 'la terre et les bêtes'], ['forêt', 'la forêt et le bois'], ['fer', 'le fer et les métaux'],
                ['fil', 'le fil, le tissu et l’habit'], ['cuir', 'le cuir et les peaux'], ['bâtiment', 'le bâtiment et la pierre'], ['table', 'le pain, la viande et la table'], ['commerce', 'le commerce et les marchés'],
                ['route', 'la route et le transport'], ['eau', 'la rivière et la mer'], ['service', 'le service et la maison'], ['justice', 'la justice, l’administration et l’école'], ['église', 'l’Église'],
                ['soins', 'les soins'], ['armée', 'l’armée et la police'], ['mine', 'la mine, la carrière, le verre et la terre cuite'], ['papier', 'le papier, le livre, l’art et la musique'], ['rangs', 'les rangs et les statuts']]),
            {id: 'j-count', type: 'range', bar: 'nbmetiers', label: 'Nombre de métiers différents entre', unit: 'métiers'},
            F('j-siblings', 'métier-différent-fratrie', 'métier différent de ses frères et sœurs'), F('j-woman', 'femme-métier', 'femme avec un métier noté'));
        CARDS.mil.rows.push(SEL('x-service', 'Garde national, pompier, carrière', 'service', [['', 'peu importe'], ['garde-national', 'garde national'], ['pompier', 'pompier'], ['carrière', 'soldat de carrière']]));
        CARDS.acts.rows.push(F('s-onesrc', 'une-seule-source', 'une seule source pour tout'), F('s-imglink', 'lien-image', 'source en ligne avec le lien de l’image'),
            F('s-releve', 'relevé', 'trouvé par un relevé ou une table, pas l’original', 'avec', {nk: 1}), F('s-census', 'date-recensement', 'naissance datée par un recensement seulement'),
            F('s-tree', 'autre-arbre', 'venu d’un cousin ou d’un autre arbre', 'avec', {nk: 1}),
            SEL('s-by', 'Transcription faite', 'transcritpar', [['', 'peu importe'], ['main', 'à la main'], ['ia', 'par l’IA (écriture à la main)'], ['ocr', 'par l’OCR']]));
        CARDS.docs.rows.push(SEL('m-dated', 'Photo datée par', 'dateepar', [['', 'peu importe'], ['mode', 'la mode'], ['mode-sûr', 'la mode (indice sûr)'], ['photographe', 'le photographe'], ['photographe-sûr', 'le photographe (indice sûr)']], {nk: 1}),
            {id: 'm-ocr', type: 'text', bar: 'ocr', label: 'Texte reconnu (OCR) contient'}, F('m-voice', 'voix', 'voix ou vidéo de la personne'), F('m-small', 'trop-petit', 'trop petit pour imprimer'));
        CARDS.who.rows.push({id: 'w-gen', type: 'num', bar: 'generation', label: 'Génération n°', unit: 'depuis la personne de départ'});
        CARDS.family.rows.push(F('f-alone', 'isolé', 'personne isolée (ni parents, ni conjoint, ni enfants)'));
        CARDS.work.rows.push(F('k-neverseen', 'jamais-regardé', 'Jamais regardé (hors recherches enregistrées)', 'avec', {nk: 1})); // 👁 jamais ouverte, et dans aucune recherche enregistrée
    }
    const SOON = Object.values(CARDS).flatMap(c => c.rows.filter(r => r.soon).map(r => [c.t, r.label, r.soon]));

    /* ═════ ⋯ Réorganiser : la fenêtre commune (UI.menus) ═════ */
    const M = () => UI().menus;
    const ordered = (list, id) => {
        const p = M()?.prefsOf?.(id) || {order: [], hidden: []}, pos = new Map(p.order.map((k, i) => [k, i])), hid = new Set(p.hidden);
        const known = list.filter(x => pos.has(x.key)).sort((a, b) => pos.get(a.key) - pos.get(b.key)), rest = list.filter(x => !pos.has(x.key));
        // une ligne absente de l'ordre gardé garde sa place naturelle
        const out = [...known]; rest.forEach(x => { const i = list.indexOf(x); out.splice(Math.min(i, out.length), 0, x); });
        return out.filter(x => !hid.has(x.key));
    };
    const tabsOf = () => { const t = ordered(TABS.map(([key, icon, label, cards]) => ({key, icon, label, cards})), 'tc:tabs'); return t.length ? t : [{key: 'main', icon: '⭐', label: 'Principal', cards: TABS[0][3]}]; };
    const cardsOf = tab => ordered((TABS.find(x => x[0] === tab)?.[3] || []).map(key => ({key, ...CARDS[key]})), `tc:cards:${tab}`);
    const rowsOf = card => ordered(CARDS[card].rows.map(r => ({key: r.id, ...r})), `tc:card:${card}`);
    function reorg(kind, ref, ctx) {
        const m = M(); if (!m?.open || m.readOnly?.()) return;
        let id, entries, title;
        if (kind === 'tabs') { id = 'tc:tabs'; entries = TABS.map(([key, icon, label]) => ({key, g: '', icon, label: T(label)})); title = T('Onglets des critères'); }
        else if (kind === 'cards') { id = `tc:cards:${ref}`; entries = (TABS.find(x => x[0] === ref)?.[3] || []).map(key => ({key, g: '', icon: CARDS[key].icon, label: T(CARDS[key].t)})); title = T('Cartes de l’onglet « {x} »', {x: T(TABS.find(x => x[0] === ref)?.[2] || '')}); }
        else { id = `tc:card:${ref}`; entries = CARDS[ref].rows.map(r => ({key: r.id, g: '', icon: '', label: T(r.label) + (r.soon ? ` (${T('bientôt')})` : '')})); title = T(CARDS[ref].t); }
        const dlg = m.open(id, entries, title);
        if (!dlg) return;
        const redraw = () => setTimeout(() => ctx.redraw(), 0);
        ['change', 'click', 'dragend', 'close'].forEach(ev => dlg.addEventListener(ev, redraw));
    }
    /** ↶ Réinitialiser : l'ordre et les lignes cachées du volet, tels qu'au départ */
    function resetReorg(ctx) {
        const m = M(); if (!m || m.readOnly?.()) return;
        let all = {}; try { all = JSON.parse(localStorage.getItem(m.KEY) || '{}') || {}; } catch (_) {}
        const mine = Object.keys(all).filter(k => k.startsWith('tc:'));
        if (!mine.length) { A().toast?.(T('Le volet est déjà rangé comme au départ.')); return; }
        const before = Object.fromEntries(mine.map(k => [k, m.prefsOf(k)]));
        const clear = () => { mine.forEach(k => m.savePrefs(k, null)); ctx.redraw(); };
        clear();
        A().undoToast?.(T('Volet des critères remis comme au départ'), {undo: () => { Object.entries(before).forEach(([k, p]) => m.savePrefs(k, p)); ctx.redraw(); }, redo: clear});
    }

    /* ═════ dessiner ═════ */
    const opt = (v, l, sel) => `<option value="${esc(v)}"${fold(v) === fold(sel) ? ' selected' : ''}>${esc(T(l, {n: v}))}</option>`;
    const tok = (q, key) => B().tokens(q).filter(t => t.canon === key);
    const val = (q, key) => { const t = tok(q, key); return t.length ? t[t.length - 1].value : ''; };
    const rangeOf = v => {
        const s = String(v || '').replace(/\s*(ans|km)$/u, '').replace(/[–—]/g, '..');
        let m;
        if ((m = s.match(/^(-?\d+)\.\.(-?\d+)?$/))) return [m[1], m[2] || ''];
        if ((m = s.match(/^\.\.(-?\d+)$/))) return ['', m[1]];
        if ((m = s.match(/^>(=?)(-?\d+)$/))) return [String(Number(m[2]) + (m[1] ? 0 : 1)), ''];
        if ((m = s.match(/^<(=?)(-?\d+)$/))) return ['', String(Number(m[2]) - (m[1] ? 0 : 1))];
        if ((m = s.match(/^(\d+)\+$/))) return [m[1], ''];
        if (/^-?\d+$/.test(s)) return [s, s];
        return ['', ''];
    };
    const numIn = (attrs, v, label, extra = '') => `<input type="number" ${attrs} value="${esc(v)}" aria-label="${esc(T(label))}"${extra}>`;
    function rowHtml(r, ctx) {
        const q = ctx.q(), o = ctx.o(), ro = ctx.kiosk();
        const lab = `<span class="lab">${esc(T(r.label))}</span>`;
        const fr = (ctl, extra = '') => `<div class="tc-fr" data-tc-row="${esc(r.id)}"${extra}>${lab}<span class="ctl">${ctl}</span></div>`;
        const tg = (input, extra = '') => `<label class="tc-tg" data-tc-row="${esc(r.id)}"${extra}>${input} ${esc(T(r.label))}</label>`;
        if (r.mine) return ext.tcMon?.rowHtml?.(r, ctx) || ''; // 🔎 « mon » : un critère à moi
        if (r.soon) {
            const why = T(WHY[r.soon] || WHY.engine), mark = `<small class="tc-soon">${esc(T('bientôt'))}</small>`;
            return r.type === 'row' ? `<div class="tc-fr is-soon" data-tc-row="${esc(r.id)}" title="${esc(why)}" aria-disabled="true">${lab}<span class="ctl">${mark}</span></div>`
                : `<label class="tc-tg is-soon" data-tc-row="${esc(r.id)}" title="${esc(why)}" aria-disabled="true"><input type="checkbox" disabled> ${esc(T(r.label))} ${mark}</label>`;
        }
        if (ro && r.nk) return ''; // 🔎 « work » : le travail, l'ADN, les doutes, les successions : pas en consultation
        switch (r.type) {
            case 'part': {
                if (ro && ['work', 'succession', 'maps', 'games', 'trash'].includes(r.part)) return '';
                const parts = ctx.partsNow();
                return tg(`<input type="checkbox" data-tc-part="${esc(r.part)}"${parts.includes(r.part) ? ' checked' : ''}>`);
            }
            case 'opt': return tg(`<input type="checkbox" data-tc-opt="${esc(r.o)}"${o[r.o] ? ' checked' : ''}>`);
            case 'flag': return tg(`<input type="checkbox" data-tc-flag="${esc(r.bar)}:${esc(r.val)}"${B().hasFlag(q, r.bar, r.val) ? ' checked' : ''}>`);
            case 'zone': { // 🔎 « fam » : la zone dessinée au lasso de la Carte (zone:"lat,lon;…")
                const n = val(q, 'zone').split(';').filter(x => /^\s*-?\d/.test(x)).length;
                return fr(`${n ? `<span class="u">${esc(T('zone de {n} points', {n}))}</span> <button type="button" class="button small secondary" data-tc-zone-clear aria-label="${esc(T('Enlever la zone'))}">✕</button> ` : ''}<button type="button" class="button small secondary" data-tc-zone-draw>${esc(T(n ? '✏ Redessiner' : '✏ Dessiner sur la carte'))}</button>`);
            }
            case 'state': {
                const w = B().hasFlag(q, 'avec', r.st), wo = B().hasFlag(q, 'sans', r.st);
                return fr(`<select data-tc-st="${esc(r.st)}" aria-label="${esc(T(r.label))}">${opt('', 'peu importe', w ? 'avec' : wo ? 'sans' : '')}${opt('avec', 'avec', w ? 'avec' : wo ? 'sans' : '')}${opt('sans', 'sans', w ? 'avec' : wo ? 'sans' : '')}</select>`);
            }
            case 'sources': {
                const cur = B().hasFlag(q, 'sans', 'source') ? 'sans:source' : B().hasFlag(q, 'avec', '2-sources') ? 'avec:2-sources' : B().hasFlag(q, 'avec', 'source') ? 'avec:source' : '';
                return fr(`<select data-tc-sources aria-label="${esc(T(r.label))}">${[['', 'peu importe'], ['sans:source', 'aucune'], ['avec:source', 'au moins une'], ['avec:2-sources', 'au moins 2']].map(([v, l]) => opt(v, l, cur)).join('')}</select>`);
            }
            case 'text': return fr(`<input type="text" data-tc-text="${esc(r.bar)}"${r.kind ? ` data-tc-kind="${esc(r.kind)}"` : ''} value="${esc(val(q, r.bar))}" autocomplete="off" spellcheck="false" aria-label="${esc(T(r.label))}">`);
            case 'select': {
                const v = val(q, r.bar);
                return fr(`<select data-tc-sel="${esc(r.bar)}"${r.group ? ` data-tc-group="${esc(r.group.join(','))}"` : ''} aria-label="${esc(T(r.label))}">${r.options.map(([k, l]) => opt(k, l, v)).join('')}</select>`);
            }
            case 'range': { const [a, b] = rangeOf(val(q, r.bar)); return fr(`${numIn(`data-tc-range="${esc(r.bar)}" data-tc-end="a"`, a, r.label)}<span class="u">${esc(T('et'))}</span>${numIn(`data-tc-range="${esc(r.bar)}" data-tc-end="b"`, b, r.label)}${r.unit ? `<span class="u">${esc(T(r.unit))}</span>` : ''}`); }
            case 'gt': { const [a] = rangeOf(val(q, r.bar)); return fr(`${numIn(`data-tc-gt="${esc(r.bar)}"`, a ? Number(a) - 1 : '', r.label, ' min="0"')}<span class="u">${esc(T(r.unit))}</span>`); }
            case 'num': { const v = String(val(q, r.bar)).replace(/^>=?\s*/, '').replace(/\s*(mo|px)$/i, ''); return fr(`${numIn(`data-tc-num="${esc(r.bar)}"`, v, r.label, ` min="0"${r.step ? ` step="${r.step}"` : ''}`)}${r.unit ? `<span class="u">${esc(T(r.unit))}</span>` : ''}`); }
            case 'years': {
                const on = tok(q, 'ajoute').length ? 'ajoute' : tok(q, 'modifie').length ? 'modifie' : 'annee';
                const raw = val(q, on), days = /^\d+\s*j$/i.test(raw);
                let [a, b] = days ? ['', ''] : rangeOf(raw);
                if (on === 'annee' && !a && !b) { a = val(q, 'apres'); b = val(q, 'avant'); }
                if (!a && !b) { a = o.when?.from ?? ''; b = o.when?.to ?? ''; }
                return fr(`${numIn('data-tc-f="when.from"', a, 'De l’année')}<span class="u">${esc(T('à'))}</span>${numIn('data-tc-f="when.to"', b, 'À l’année')}`);
            }
            case 'on': {
                const on = tok(q, 'ajoute').length ? 'added' : tok(q, 'modifie').length ? 'modified' : (o.when?.on || 'event');
                return fr(`<select data-tc-f="when.on" aria-label="${esc(T(r.label))}">${opt('event', 'la date de l’événement', on)}${opt('added', 'la date d’ajout dans l’app', on)}${opt('modified', 'la date de modification', on)}</select>`);
            }
            case 'days': {
                const raw = val(q, 'ajoute') || val(q, 'modifie'), m = String(raw).match(/^(\d+)\s*j$/i);
                return fr(`${numIn('data-tc-days', m ? m[1] : '', r.label, ' min="1"')}<span class="u">${esc(T('jours (ajout ou modification)'))}</span>`);
            }
            case 'evtype': {
                const v = val(q, 'evenement'), types = ctx.choices()?.types || [];
                return fr(`<select data-tc-sel="evenement" aria-label="${esc(T(r.label))}">${opt('', 'tous', v)}${types.map(t => opt(t.label, t.label, v)).join('')}</select>`);
            }
            case 'formats': {
                const v = fold(val(q, 'format')).split(/[,+]/), M2 = {image: ['image', 'images'], pdf: ['pdf'], son: ['son', 'sons', 'audio'], video: ['video', 'videos']};
                return `<div class="tc-fr" data-tc-row="${esc(r.id)}">${lab}<span class="ctl">${[['image', 'image'], ['pdf', 'PDF'], ['son', 'son'], ['video', 'vidéo']].map(([k, l]) => `<label class="tc-tg"><input type="checkbox" data-tc-fmt="${k}"${M2[k].some(x => v.includes(x)) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</span></div>`;
            }
            case 'who': {
                const W = [['all', 'Tout le monde'], ['branche', 'Une branche'], ['ascendants', 'Ascendants de…'], ['descendants', 'Descendants de…'], ['etiquette', 'Une étiquette'], ['liste', 'Une liste'], ...(ro ? [] : [['panier', 'Un panier']]), ['sosa', 'Sosa de … à …']];
                const t = B().tokens(q).filter(x => W.some(w => w[0] === x.canon)).pop(), mode = ctx.whoMode() || t?.canon || 'all';
                let ctl = '';
                if (mode === 'sosa') { const [a, b] = rangeOf(t?.canon === 'sosa' ? t.value : ''); ctl = `${numIn('data-tc-sosa="a" min="1"', a, 'Sosa de')}<span class="u">${esc(T('à'))}</span>${numIn('data-tc-sosa="b" min="1"', b, 'Sosa jusqu’à')}`; }
                else if (mode !== 'all') ctl = `<input type="text" data-tc-who-val${mode === 'ascendants' || mode === 'descendants' ? ' data-tc-kind="person"' : ''} value="${esc(t?.canon === mode ? t.value : '')}" autocomplete="off" spellcheck="false" aria-label="${esc(T('Nom', {ctx: 'surname'}))}">`;
                return `<div class="tc-fr" data-tc-row="${esc(r.id)}">${lab}<span class="ctl"><select data-tc-who-mode aria-label="${esc(T(r.label))}">${W.map(([k, l]) => opt(k, l, mode)).join('')}</select>${ctl}</span></div>`;
            }
            case 'gens': return fr(`${numIn('data-tc-gens min="1" max="40"', o.who?.gens || 30, r.label)}<span class="u">${esc(T('pour les ascendants et descendants'))}</span>`);
            case 'around': { const t = tok(q, 'autour').pop(); return fr(`<input type="text" data-tc-around data-tc-kind="place" value="${esc(t ? t.value : '')}" autocomplete="off" spellcheck="false" aria-label="${esc(T(r.label))}">`); }
            case 'km': { const t = tok(q, 'autour').pop(); return fr(`${numIn('data-tc-f="where.km" min="0" max="500"', t?.km ? t.km : (o.where?.km ?? 20), r.label)}<span class="u">km</span>`); }
            case 'sort': return fr(`<select data-tc-sortc aria-label="${esc(T(r.label))}">${opt('rel', 'pertinence', ctx.sort())}${opt('date', 'date', ctx.sort())}${opt('name', 'nom', ctx.sort())}${opt('rand', 'au hasard (échantillon)', ctx.sort())}</select>`);
            case 'view': { const V = ext.tcVues; if (!V) return ''; return fr(`<select data-tc-viewc="view" aria-label="${esc(T(r.label))}">${V.VIEWS.map(([k, i, l]) => `<option value="${k}"${k === ctx.view() ? ' selected' : ''}>${i} ${esc(T(l))}</option>`).join('')}</select>`); }
            case 'grp': { const V = ext.tcVues; if (!V) return ''; return fr(`<select data-tc-viewc="group" aria-label="${esc(T(r.label))}">${V.GROUPS.map(([k, l]) => opt(k, l, ctx.group())).join('')}</select>`); }
            case 'one': return tg(`<input type="checkbox" data-tc-one${ctx.one() ? ' checked' : ''}>`);
            case 'mapv': return ext.tcVues?.VIEWS.some(v => v[0] === 'map') ? tg(`<input type="checkbox" data-tc-mapv${ctx.view() === 'map' ? ' checked' : ''}>`) : '';
            case 'treev': return ext.tcVues?.VIEWS.some(v => v[0] === 'tree') ? tg(`<input type="checkbox" data-tc-treev${ctx.view() === 'tree' ? ' checked' : ''}>`) : ''; // 🌳 les personnes trouvées et leurs liens
            case 'hist': { const H = ext.fichesOuvertes; if (!H) return ''; return `<p class="tc-note tc-hist" data-tc-row="${esc(r.id)}">👁 <span data-fo-since>${esc(H.sinceText())}</span> <button type="button" class="link-button" data-tc-hist>${esc(T('Réglages'))}</button></p>`; }
            case 'alert': return ro ? '' : fr(`<button type="button" class="button small secondary" data-tc-alertc>${esc(T('🔔 Me prévenir'))}</button>`);
        }
        return '';
    }
    /** les lignes d'une carte : les pastilles qui se suivent sont rangées ensemble */
    function rowsHtml(rows, ctx) {
        let out = '', chips = '';
        const flush = () => { if (chips) out += `<div class="tc-tgs">${chips}</div>`; chips = ''; };
        rows.forEach(r => { const h = rowHtml(r, ctx); if (!h) return; if (h.startsWith('<label class="tc-tg')) chips += h; else { flush(); out += h; } });
        flush();
        return out;
    }
    function cardHtml(key, ctx, rows = null, folded = false) {
        const c = CARDS[key], ro = M()?.readOnly?.() || ctx.kiosk();
        return `<section class="tc-cc${folded ? ' is-folded' : ''}" data-tc-card="${esc(key)}"><h3><button type="button" class="tc-cc-t" data-tc-fold="${esc(key)}" aria-expanded="${!folded}">${esc(c.icon)} ${esc(T(c.t))}</button>${ro ? '' : `<button type="button" class="tc-cc-m" data-tc-reorg="card:${esc(key)}" title="${esc(T('⋯ Réorganiser cette carte'))}" aria-label="${esc(T('⋯ Réorganiser cette carte'))}">⋯</button>`}</h3>
            <div class="tc-ccb"${folded ? ' hidden' : ''}>${rowsHtml(rows || rowsOf(key), ctx)}${rows ? '' : ext.tcMon?.cardFoot?.(key, ctx) || ''}</div></section>`;
    }
    /** le volet (ctx : voir app-tout-chercher.js) */
    function html(ctx) {
        const st = ctx.state(), tabs = tabsOf(), ro = M()?.readOnly?.() || ctx.kiosk();
        if (!tabs.some(t => t.key === st.tab)) st.tab = tabs[0].key;
        const find = fold(st.find || '');
        let body;
        if (find) {
            const seen = new Set(), cards = [];
            TABS.forEach(([, , , cs]) => cs.forEach(k => { if (seen.has(k)) return; seen.add(k); const rows = rowsOf(k).filter(r => fold(T(r.label)).includes(find) || fold(r.label).includes(find) || fold(T(CARDS[k].t)).includes(find)); if (rows.length) cards.push(cardHtml(k, ctx, rows)); }));
            body = cards.length ? `<div class="tc-ccgrid">${cards.join('')}</div>` : `<p class="tc-note">${esc(T('Aucun critère ne contient « {q} ».', {q: st.find}))}</p>`;
        } else {
            body = `<div class="tc-ccgrid">${cardsOf(st.tab).map(c => cardHtml(c.key, ctx, null, st.folded.has(c.key))).join('')}</div>`;
        }
        const saved = ctx.savedCrit();
        return `<h2>${esc(T('＋ Ajouter un critère'))}</h2>
            <div class="tc-crit-top"><input type="search" data-tc-find value="${esc(st.find || '')}" placeholder="${esc(T('🔍 Chercher un critère : « parrain », « métier », « photo »…'))}" aria-label="${esc(T('Chercher un critère'))}" autocomplete="off">
                <button type="button" class="button small secondary" data-tc-foldall>${esc(st.folded.size ? T('Tout déplier') : T('Tout replier'))}</button>
                <button type="button" class="button small secondary" data-tc-clear>${esc(T('↶ Tout effacer'))}</button>
                ${ro ? '' : `<button type="button" class="button small secondary" data-tc-savecrit>${esc(T('💾 Enregistrer ces critères'))}</button>`}</div>
            <p class="tc-note">${esc(T('Chaque critère rempli devient une étiquette ✕ et s’écrit aussi dans la barre (ex. métier:meunier) : on apprend la syntaxe en cliquant.'))}</p>
            <div class="tc-tabs" role="tablist" aria-label="${esc(T('Onglets des critères'))}">${tabs.map(t => `<button type="button" role="tab" data-tc-tab="${esc(t.key)}" aria-selected="${t.key === st.tab && !find}"${t.key === st.tab && !find ? ' class="on"' : ''}>${esc(t.icon)} ${esc(T(t.label))}</button>`).join('')}
                ${ro ? '' : `<button type="button" class="tc-tab-m" data-tc-reorg="tabs" title="${esc(T('⋯ Réorganiser les onglets'))}">⋯ ${esc(T('Réorganiser'))}</button>`}</div>
            ${ro || find ? '' : `<div class="tc-crit-tools"><button type="button" class="button small secondary" data-tc-reorg="cards:${esc(st.tab)}">⋯ ${esc(T('Réorganiser les cartes de cet onglet'))}</button><button type="button" class="button small secondary" data-tc-reorg-reset>${esc(T('↺ Remettre comme au départ'))}</button></div>`}
            ${body}
            ${saved.length ? `<div class="tc-critsaved"><b>💾 ${esc(T('Mes critères enregistrés'))}</b> ${saved.map(s => `<span class="tc-chip"><button type="button" class="tc-open" data-tc-usecrit="${esc(s.id)}">▶ ${esc(s.name)}</button>${ro ? '' : `<button type="button" class="tc-chip-x" data-tc-delcrit="${esc(s.id)}" aria-label="${esc(T('Supprimer « {n} »', {n: s.name}))}">✕</button>`}</span>`).join(' ')}</div>` : ''}
            <p class="tc-note">${esc(T('Un critère ne s’applique qu’aux parties où il a un sens : les autres sont laissées de côté (c’est dit au-dessus des résultats). « bientôt » : pas encore possible, rien n’est inventé.'))}</p>`;
    }

    /* ═════ le volet → la barre ═════ */
    function bind(box, ctx) {
        const st = ctx.state();
        const put = (key, value, group, extra) => ctx.setQ(B().setField(ctx.q(), key, value, group, extra));
        const toggle = (key, v, on) => { const q = B().removeWhere(ctx.q(), t => t.canon === key && B().fold(t.value) === B().fold(v)); ctx.setQ(on ? `${q} ${B().WRITE[key] || key}:${v}`.trim() : q); };
        const rng = (a, b) => (a === '' && b === '' ? '' : a !== '' && b !== '' ? (a === b ? a : `${a}..${b}`) : a !== '' ? `${a}..` : `..${b}`);
        const years = () => {
            const a = box.querySelector('[data-tc-f="when.from"]')?.value.trim() || '', b = box.querySelector('[data-tc-f="when.to"]')?.value.trim() || '';
            const on = box.querySelector('[data-tc-f="when.on"]')?.value || 'event', key = on === 'added' ? 'ajoute' : on === 'modified' ? 'modifie' : 'annee';
            const days = box.querySelector('[data-tc-days]')?.value.trim() || '';
            const v = on !== 'event' && days && a === '' && b === '' ? `${days}j` : rng(a, b);
            ctx.setO(o => { o.when = {...o.when, from: '', to: '', on: 'event', days: 0}; });
            put(key, v, ['annee', 'avant', 'apres', 'siecle', 'decennie', 'ajoute', 'modifie']);
        };
        const who = () => {
            const mode = box.querySelector('[data-tc-who-mode]')?.value || 'all';
            const group = ['branche', 'ascendants', 'descendants', 'etiquette', 'liste', 'panier', 'sosa'];
            ctx.setO(o => { o.who = {...o.who, mode: 'all', ref: '', id: 0}; });
            if (mode === 'all') { put('branche', '', group); return; }
            if (mode === 'sosa') { const a = box.querySelector('[data-tc-sosa="a"]')?.value.trim() || '', b = box.querySelector('[data-tc-sosa="b"]')?.value.trim() || ''; put('sosa', rng(a, b), group); return; }
            put(mode, box.querySelector('[data-tc-who-val]')?.value.trim() || '', group);
        };
        const around = () => {
            const name = box.querySelector('[data-tc-around]')?.value.trim() || '', km = box.querySelector('[data-tc-f="where.km"]')?.value.trim() || '';
            ctx.setO(o => { o.where = {...o.where, place_id: 0, text: ''}; if (km !== '') o.where.km = Number(km) || 0; });
            put('autour', name, ['autour', 'lieu'], name && km !== '' ? `${Number(km) || 0}km` : '');
        };
        const apply = el => {
            if (el.matches('[data-tc-part]')) { ctx.setPart(el.dataset.tcPart, el.checked); return; }
            if (el.matches('[data-tc-opt]')) { ctx.setOpt(el.dataset.tcOpt, el.checked); return; }
            if (el.matches('[data-tc-flag]')) { const [k, v] = el.dataset.tcFlag.split(':'); toggle(k, v, el.checked); return; }
            if (el.matches('[data-tc-st]')) { const k = el.dataset.tcSt; let q = B().removeWhere(ctx.q(), t => (t.canon === 'avec' || t.canon === 'sans') && B().chipOf(t) === 'state' && B().fold(t.value).startsWith(k.slice(0, 4))); if (el.value) q = `${q} ${el.value}:${k}`.trim(); ctx.setQ(q); return; }
            if (el.matches('[data-tc-sources]')) { let q = B().removeWhere(ctx.q(), t => ((t.canon === 'avec' || t.canon === 'sans') && /^sources?$/.test(B().fold(t.value))) || B().flagOf(t) === 'sources2'); if (el.value) q = `${q} ${el.value}`.trim(); ctx.setQ(q); return; }
            if (el.matches('[data-tc-text]')) { put(el.dataset.tcText, el.value); return; }
            if (el.matches('[data-tc-sel]')) { put(el.dataset.tcSel, el.value, el.dataset.tcGroup ? el.dataset.tcGroup.split(',') : undefined); return; }
            if (el.matches('[data-tc-range]')) { const k = el.dataset.tcRange, a = box.querySelector(`[data-tc-range="${k}"][data-tc-end="a"]`).value.trim(), b = box.querySelector(`[data-tc-range="${k}"][data-tc-end="b"]`).value.trim(); put(k, rng(a, b)); return; }
            if (el.matches('[data-tc-gt]')) { put(el.dataset.tcGt, el.value.trim() !== '' ? `>${el.value.trim()}` : ''); return; }
            if (el.matches('[data-tc-num]')) { put(el.dataset.tcNum, el.value.trim()); return; }
            if (el.matches('[data-tc-f="when.from"], [data-tc-f="when.to"], [data-tc-f="when.on"], [data-tc-days]')) { years(); return; }
            if (el.matches('[data-tc-fmt]')) { put('format', [...box.querySelectorAll('[data-tc-fmt]:checked')].map(x => x.dataset.tcFmt).join('+')); return; }
            if (el.matches('[data-tc-who-mode]')) { st.whoMode = el.value; if (el.value === 'all') who(); ctx.redraw(); return; }
            if (el.matches('[data-tc-who-val], [data-tc-sosa]')) { who(); return; }
            if (el.matches('[data-tc-gens]')) { ctx.setO(o => { o.who = {...o.who, gens: Math.max(1, Math.min(40, Number(el.value) || 30))}; }); ctx.changed(); return; }
            if (el.matches('[data-tc-around], [data-tc-f="where.km"]')) { around(); return; }
            if (el.matches('[data-tc-sortc]')) { ctx.setSort(el.value); return; }
            if (el.matches('[data-tc-viewc]')) { ctx.setView(el.dataset.tcViewc, el.value); return; }
            if (el.matches('[data-tc-one]')) { ctx.setView('one', el.checked); return; }
            if (el.matches('[data-tc-mapv]')) { ctx.setView('view', el.checked ? 'map' : 'list'); return; } // 🗺 « work »
            if (el.matches('[data-tc-treev]')) { ctx.setView('view', el.checked ? 'tree' : 'list'); return; } // 🌳
        };
        let typing = 0;
        box.addEventListener('change', e => { if (e.target.closest('[data-tc-crit]') !== box || e.target.matches('[data-tc-find]')) return; clearTimeout(typing); apply(e.target); });
        box.addEventListener('input', e => {
            const t = e.target;
            if (t.matches('[data-tc-find]')) { st.find = t.value; ctx.redraw({keepFind: true}); return; }
            if (t.matches('input[type=text], input[type=number]')) { clearTimeout(typing); typing = setTimeout(() => apply(t), 450); }
        });
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
            if (b.matches('[data-tc-tab]')) { st.tab = b.dataset.tcTab; st.find = ''; ctx.redraw(); box.querySelector(`[data-tc-tab="${CSS.escape(st.tab)}"]`)?.focus(); return; }
            if (b.matches('[data-tc-fold]')) { const k = b.dataset.tcFold; if (st.folded.has(k)) st.folded.delete(k); else st.folded.add(k); ctx.redraw(); box.querySelector(`[data-tc-fold="${CSS.escape(k)}"]`)?.focus(); return; }
            if (b.matches('[data-tc-foldall]')) { const keys = cardsOf(st.tab).map(c => c.key); if (st.folded.size) st.folded.clear(); else keys.forEach(k => st.folded.add(k)); ctx.redraw(); return; }
            if (b.matches('[data-tc-clear]')) { ctx.clearAll(); return; }
            if (b.matches('[data-tc-hist]')) { ext.fichesOuvertes?.openSettings?.(); return; } // 👁 Réglages → Fiches ouvertes
            if (b.matches('[data-tc-savecrit]')) { ctx.saveCrit(); return; }
            if (b.matches('[data-tc-usecrit]')) { ctx.useCrit(b.dataset.tcUsecrit); return; }
            if (b.matches('[data-tc-delcrit]')) { ctx.delCrit(b.dataset.tcDelcrit); return; }
            if (b.matches('[data-tc-reorg-reset]')) { resetReorg(ctx); return; }
            if (b.matches('[data-tc-alertc]')) { ctx.alert(); return; }
            if (b.matches('[data-tc-zone-draw]')) { ext.carteAjouts?.drawForTc?.(ctx.q()); return; } // 🔎 « fam »
            if (b.matches('[data-tc-zone-clear]')) { put('zone', ''); return; }
            if (b.matches('[data-tc-reorg]')) { const [kind, ref] = b.dataset.tcReorg.split(':'); reorg(kind, ref, ctx); return; }
        });
        // ← → entre les onglets (comme partout)
        box.addEventListener('keydown', e => {
            const t = e.target; if (!t.matches?.('[data-tc-tab]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            const all = [...box.querySelectorAll('[data-tc-tab]')], i = all.indexOf(t);
            const n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
            e.preventDefault(); all[n].click();
        });
        box._tcApply = el => { clearTimeout(typing); apply(el); };
    }
    /** après chaque dessin : les propositions des champs du volet, par la liste standard (lieux, personnes : picker_search ; noms, métiers… : la base) */
    function mount(box, ctx) {
        const st = ctx.state(), apply = el => box._tcApply?.(el);
        const P = window.LCNDA_PICKER;
        if (P?.pickerSuggest) {
            box.querySelectorAll('[data-tc-text], [data-tc-around], [data-tc-who-val]').forEach(inp => {
                const key = inp.dataset.tcText || (inp.matches('[data-tc-around]') ? 'autour' : box.querySelector('[data-tc-who-mode]')?.value || '');
                const kind = inp.dataset.tcKind || '';
                if (!kind && !['nom', 'prenom', 'metier', 'metierpere', 'enquete', 'cote', 'branche', 'etiquette', 'liste', 'panier'].includes(key)) return;
                const sg = P.pickerSuggest(inp, {
                    ask: () => ({kind: kind || 'value', key, q: inp.value.trim(), min: kind ? 2 : 1}),
                    fetch: ask => (ask.kind === 'value' ? A().api('tout_chercher_suggest', {k: key, q: ask.q}) : A().api('picker_search', {kind: ask.kind, q: ask.q, offset: 0, limit: 8})),
                    onPick: it => { inp.value = kind === 'place' ? (it.name || it.title) : kind === 'person' ? String(it.title || '').replace(/\s*\(.*$/, '') : it.title; apply(inp); },
                });
                inp.addEventListener('input', () => sg.refresh());
                st.suggests.push(sg);
            });
        }
    }

    ext.tcCrit = {html, bind, mount, TABS, CARDS, SOON, WHY};
})();
