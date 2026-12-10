/* LCNDA — 🧩 Les modèles de l'Éditeur de blocs (Réglages → Éditeur de blocs → « ＋ Nouveau bloc » → « Par quoi commencer ? », heritage-more.js).
 *  Un modèle est un point de départ fait de pièces qui existent déjà : des champs (👤 Personnes : les types de l'Éditeur de blocs) et / ou
 *  des morceaux de la bibliothèque commune (🔍 Enquêtes, 🗂 Fiches : heritage-blocs-communs*.js). Chaque pièce se change ou se retire
 *  ensuite dans l'éditeur. Un modèle n'est proposé que si ses cibles contiennent TOUTES les cases cochées (Personnes, Enquêtes, Fiches).
 *  Pas de doublon : un modèle qui recouvre un bloc existant PART de ce bloc (from : un bloc de l'app de l'éditeur, ou bpp:<clé> pour
 *  les blocs de la fiche en plus) et ajoute ses pièces, ou n'est montré qu'une fois (MERGED_MODELS : fondus dans un modèle ou un bloc déjà là).
 *  Champ : [type, intitulé, choix | {calc}] ; morceau : {k: sorte, t: titre, i: icône, cols: [[nom, type, choix]], fields: [[nom, type, choix]]}
 *  (types des colonnes et des champs d'un morceau : text, number, date, check, choice, person, link).
 *  📋 « À partir d'un bloc existant » : EXISTING_PARTS donne les morceaux de départ des blocs de l'app sans champs (Enquêtes, Fiches).
 * API : window.LCNDA_EXT.blocModels = {FAMILIES, MODELS, MERGED_MODELS, fits(model, targets), byId(id), EXISTING_PARTS, existingParts(host, key, name, icon)}. Essais : tests/test-modeles-blocs.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const SRC = [['text', 'Source (cote, registre, page)'], ['url', 'Source en ligne ↗']];
    const P = ['person'], E = ['enquete'], F = ['fiche'];
    /** les familles (l'ordre des rubriques) */
    const FAMILIES = [
        ['start', '✨', 'Pour commencer'],
        ['p_vie', '👪', 'Personnes · vie et famille'],
        ['p_guerre', '🎖', 'Personnes · guerre et voyages'],
        ['p_travail', '🛠', 'Personnes · travail et charges'],
        ['p_memoire', '📖', 'Personnes · papiers et mémoire'],
        ['e_cherche', '🔍', 'Enquêtes · chercher'],
        ['e_prouver', '⚖', 'Enquêtes · départager, prouver'],
        ['f_lieux', '🏘', 'Fiches · lieux'],
        ['f_histoire', '📅', 'Fiches · histoire et archives'],
    ];
    const MODELS = [
        // ─── les 4 de toujours (Bloc vide en tête, partout) ───
        {id: 'vide', old: 3, family: 'start', icon: '🧩', name: 'Bloc vide', desc: 'Un champ ou un morceau, et tu ajoutes le reste.', targets: ['person', 'enquete', 'fiche'], fields: [['text', 'Titre']], parts: [{k: 'text', t: 'Texte', i: '📝'}]},
        {id: 'decorations', old: 0, family: 'p_guerre', icon: '🎖️', name: 'Décorations et médailles', desc: 'Médailles, décorations, distinctions reçues.', targets: P},
        {id: 'maison', old: 1, family: 'p_vie', icon: '🏡', name: 'Maison de famille', desc: 'Les maisons où la famille a vécu ; pour une fiche : l’histoire de la maison, ses habitants, son plan.', targets: ['person', 'fiche'],
            parts: [{k: 'addr', t: 'Histoire de l’adresse', i: '🏠'}, {k: 'table', t: 'Habitants successifs', i: '👪', cols: [['Habitant', 'person'], ['Du', 'date'], ['Au', 'date'], ['Source', 'link']]}, {k: 'cadas', t: 'Plan cadastral annoté', i: '📐'}, {k: 'photod', t: 'Photo à dater', i: '📸'}, {k: 'map', t: 'Carte', i: '🗺'}]},
        {id: 'temoignage', old: 2, family: 'p_memoire', icon: '🎙️', name: 'Témoignage enregistré', desc: 'Souvenirs racontés par un proche : qui raconte, son lien, l’enregistrement, la transcription.', targets: ['person', 'enquete', 'fiche'],
            extra: [['text', 'Lien avec la personne'], ['place', 'Lieu de l’enregistrement'], ...SRC],
            parts: [{k: 'fields', t: 'Qui raconte', i: '🗣', fields: [['Raconté par', 'person'], ['Lien avec la personne', 'text'], ['Enregistré le', 'date'], ['Lieu', 'text']]}, {k: 'oral', t: 'Témoignage oral', i: '🗣'}, {k: 'files', t: 'Enregistrement', i: '📎'}]},

        // ─── 👤 Personnes ───
        {id: 'service_militaire', family: 'p_guerre', icon: '🎖', name: 'Service militaire', desc: 'Matricule, régiment, campagnes, parcours sur la carte, blessures, sources.', targets: P, from: 'Militaire (registre matricule)',
            fields: [['text', 'Régiment, unité'], ['text', 'Grade'], ['date', 'Incorporé le'], ['date', 'Libéré le'], ['longtext', 'Campagnes'], ['journey', 'Parcours sur la carte'], ['longtext', 'Blessures, maladies'], ['text', 'Décorations'], ['person', 'Compagnon d’armes'], ...SRC]},
        {id: 'emigration', family: 'p_guerre', icon: '🚢', name: 'Émigration ou grand voyage', desc: 'Le départ, le voyage étape par étape, l’arrivée, les papiers.', targets: P, from: 'Départs et émigration',
            fields: [['select', 'Moyen de transport', ['bateau', 'train', 'diligence', 'à pied', 'avion', 'autre']], ['text', 'Papiers (passeport, visa)'], ['place', 'Premier lieu de vie à l’arrivée'], ['journey', 'Le voyage étape par étape'], ['text', 'Source (cote, registre, page)']]},
        {id: 'recensements', family: 'p_vie', icon: '📋', name: 'Recensements année par année', desc: 'Une ligne par recensement : commune, adresse, ménage, métier, âge noté.', targets: P, from: 'Recensement',
            fields: [['select', 'Place dans le ménage', ['chef de ménage', 'épouse', 'enfant', 'parent', 'domestique', 'pensionnaire', 'autre']], ['text', 'Âge noté'], ['text', 'Nationalité notée'], ['longtext', 'Ménage (qui vit avec lui ou elle)'], ['text', 'Source (cote, registre, page)']]},
        {id: 'succession', family: 'p_vie', icon: '⚖️', name: 'Succession et héritage', desc: 'Testament, partage, inventaire : les héritiers, ce qu’ils reçoivent.', targets: P,
            fields: [['select', 'Acte', ['testament', 'partage', 'inventaire après décès', 'déclaration de succession', 'donation', 'autre']], ['date', 'Date'], ['text', 'Notaire, étude'], ['person', 'Héritier'], ['text', 'Part reçue'], ['longtext', 'Biens transmis'], ['text', 'Montant (tel qu’écrit)'], ['media', 'Actes'], ...SRC]},
        {id: 'mariage', family: 'p_vie', icon: '💍', name: 'Mariage en détail', desc: 'Le conjoint, le contrat, les témoins, les bans, la noce.', targets: P, from: 'Conjoints',
            fields: [['text', 'Contrat de mariage : notaire, date'], ['person', 'Témoin'], ['person', 'Témoin (2)'], ['text', 'Publication des bans'], ['text', 'Dispense'], ['longtext', 'Récit de la noce'], ...SRC]},
        {id: 'naissance', family: 'p_vie', icon: '👶', name: 'Naissance et parrainage', desc: 'Naissance, baptême, parrain et marraine, prénoms donnés.', targets: P,
            fields: [['person_info', 'Naissance (date et lieu)'], ['date', 'Baptême le'], ['place', 'Église, paroisse'], ['person', 'Parrain'], ['person', 'Marraine'], ['person', 'Sage-femme, déclarant'], ['text', 'Prénoms donnés'], ['longtext', 'Circonstances'], ['media', 'Acte'], ...SRC, ['auto', 'Repris des actes (parrain, marraine, témoin)', {calc: 'godchildren'}]]},
        {id: 'marin', family: 'p_travail', icon: '⚓', name: 'Marin ou pêcheur', desc: 'Inscription maritime, navires, embarquements, ports, campagnes de pêche.', targets: P,
            fields: [['text', 'Inscription maritime (quartier, folio)'], ['text', 'Navire'], ['select', 'Rôle à bord', ['mousse', 'novice', 'matelot', 'patron', 'capitaine', 'mécanicien', 'pêcheur', 'autre']], ['date', 'Embarqué le'], ['date', 'Débarqué le'], ['place', 'Port'], ['text', 'Pêche, campagne'], ['longtext', 'Naufrage, événements'], ['journey', 'Ses voyages'], ['media', 'Rôle d’équipage, photos'], ...SRC]},
        {id: 'ouvrier', family: 'p_travail', icon: '🏭', name: 'Carrière d’ouvrier', desc: 'Usines, postes, salaires, livret ouvrier, syndicat.', targets: P, from: 'Métiers',
            fields: [['text', 'Usine, atelier'], ['text', 'Poste, qualification'], ['text', 'Salaire (tel qu’écrit)'], ['text', 'Livret ouvrier, matricule'], ['text', 'Syndicat, mutuelle'], ['longtext', 'Accidents, grèves, souvenirs'], ['media', 'Photos, fiches de paie'], ['text', 'Source (cote, registre, page)']]},
        {id: 'paysan', family: 'p_travail', icon: '🌾', name: 'Paysan et terres', desc: 'Statut, terres telles qu’écrites, cultures, bêtes, parcelles.', targets: P,
            fields: [['select', 'Statut', ['propriétaire exploitant', 'fermier', 'métayer', 'journalier', 'domestique de ferme', 'autre']], ['text', 'Terres (telles qu’écrites)'], ['place', 'Ferme, lieu-dit'], ['text', 'Cultures, bêtes'], ['text', 'Parcelles du cadastre'], ['date', 'Du'], ['date', 'Au'], ['longtext', 'Récoltes, années difficiles'], ['media', 'Photos, baux'], ...SRC]},
        {id: 'loi_eglise', family: 'p_travail', icon: '🎓', name: 'Hommes et femmes de loi ou d’église', desc: 'Charges et nominations : notaire, juge, curé, religieuse… avec les dates.', targets: P,
            fields: [['select', 'Charge', ['notaire', 'avocat', 'juge', 'greffier', 'huissier', 'prêtre', 'curé', 'vicaire', 'pasteur', 'rabbin', 'religieuse', 'religieux', 'autre']], ['text', 'Intitulé exact'], ['place', 'Lieu, ressort, paroisse'], ['date', 'Nommé le'], ['date', 'Jusqu’au'], ['text', 'Ordination, réception'], ['person', 'Prédécesseur'], ['person', 'Successeur'], ['longtext', 'Faits notés'], ['media', 'Documents'], ...SRC]},
        {id: 'correspondance', family: 'p_memoire', icon: '✉️', name: 'Correspondance d’une personne', desc: 'Ses lettres : sens, correspondant, transcription, où est l’original.', targets: P, from: 'Correspondance',
            fields: [['text', 'Langue'], ['text', 'Cote, où est l’original'], ['text', 'Nombre de pages'], ['url', 'Source en ligne ↗']]},
        {id: 'album', family: 'p_memoire', icon: '📸', name: 'Album d’une vie', desc: 'Une photo par moment de sa vie : date, âge, lieu, légende, avec qui.', targets: P,
            fields: [['date', 'Date'], ['text', 'Âge'], ['place', 'Lieu'], ['text', 'Légende'], ['person', 'Avec'], ['media', 'Photo'], ['longtext', 'Souvenir'], ['text', 'Photographe, source']]},

        // ─── 🔍 Enquêtes ───
        {id: 'mur', family: 'e_cherche', icon: '🧱', name: 'Mur de briques', desc: 'Ce qu’on sait, les hypothèses, ce qui a déjà été cherché, la prochaine étape.', targets: E,
            parts: [{k: 'fields', t: 'Ce qu’on sait', i: '🧾', fields: [['Personne', 'person'], ['Dernière date connue', 'date'], ['Dernier lieu connu', 'text']]}, {k: 'htree', t: 'Hypothèses', i: '🔀'}, {k: 'table', t: 'Déjà cherché', i: '📋', cols: [['Où', 'text'], ['Quand', 'date'], ['Résultat', 'text'], ['Fait', 'check']]}, {k: 'grid', t: 'Grille des sources', i: '⚖'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'next', t: 'Prochaine étape', i: '🎯'}]},
        {id: 'homonymes', family: 'e_prouver', icon: '👥', name: 'Homonymes à départager', desc: 'Deux personnes du même nom côte à côte, les indices, la preuve.', targets: E,
            parts: [{k: 'cands', t: 'Candidats côte à côte', i: '👥'}, {k: 'table', t: 'Indices', i: '📋', cols: [['Indice', 'text'], ['Candidat A', 'text'], ['Candidat B', 'text'], ['Source', 'link']]}, {k: 'proof', t: 'Grille de la preuve', i: '✅'}, {k: 'qa', t: 'Questions', i: '❓'}]},
        {id: 'acte', family: 'e_cherche', icon: '📜', name: 'Retrouver un acte', desc: 'L’acte cherché, les paroisses voisines, les registres vus, les courriers.', targets: E,
            parts: [{k: 'fields', t: 'L’acte cherché', i: '🧾', fields: [['Sorte d’acte', 'choice', ['naissance', 'baptême', 'mariage', 'décès', 'sépulture', 'autre']], ['Personne', 'person'], ['Date estimée', 'text'], ['Lieu supposé', 'text']]}, {k: 'parishes', t: 'Paroisses voisines à voir', i: '⛪'}, {k: 'table', t: 'Registres vus', i: '📋', cols: [['Registre', 'text'], ['Années', 'text'], ['Vu le', 'date'], ['Trouvé', 'check']]}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'mail', t: 'Courriers', i: '✉️'}]},
        {id: 'adn', family: 'e_prouver', icon: '🧬', name: 'Piste ADN', desc: 'Les correspondances, le petit arbre, les hypothèses, les ancêtres en commun.', targets: E,
            parts: [{k: 'dnam', t: 'Correspondances ADN', i: '🧬'}, {k: 'ptree', t: 'Petit arbre', i: '🌳'}, {k: 'htree', t: 'Hypothèses', i: '🔀'}, {k: 'table', t: 'Ancêtres en commun', i: '📋', cols: [['Ancêtre', 'person'], ['Correspondance', 'text'], ['cM', 'number'], ['Sûr', 'check']]}, {k: 'next', t: 'Prochaine étape', i: '🎯'}]},
        {id: 'legende', family: 'e_prouver', icon: '🗝', name: 'Vérifier une légende de famille', desc: 'Ce qu’on raconte, qui le raconte, les preuves pour et contre.', targets: E,
            parts: [{k: 'fields', t: 'La légende', i: '🗝', fields: [['Ce qu’on raconte', 'text'], ['Raconté par', 'person'], ['Depuis quand', 'text']]}, {k: 'oral', t: 'Témoignage oral', i: '🗣'}, {k: 'table', t: 'Preuves pour et contre', i: '📋', cols: [['Fait', 'text'], ['Pour ou contre', 'choice', ['pour', 'contre', 'neutre']], ['Source', 'link']]}, {k: 'conf', t: 'Niveau de confiance par fait', i: '📊'}, {k: 'qa', t: 'Questions', i: '❓'}]},
        {id: 'enfant_trouve', family: 'e_cherche', icon: '🚪', name: 'Enfant trouvé ou parent inconnu', desc: 'À partir du bloc « Enfant placé » : l’hospice, le registre, les parents possibles.', targets: E, fromParts: 'Enfant placé',
            parts: [{k: 'depouil', t: 'Registre de l’hospice', i: '📖'}, {k: 'cands', t: 'Parents possibles', i: '👥'}, {k: 'htree', t: 'Hypothèses', i: '🔀'}, {k: 'mail', t: 'Demandes aux archives', i: '✉️'}]},
        {id: 'ailleurs', family: 'e_cherche', icon: '🌍', name: 'Ancêtre venu d’ailleurs', desc: 'D’où il venait, son parcours, les écritures de son nom, où chercher là-bas.', targets: E,
            parts: [{k: 'fields', t: 'D’où il venait', i: '🧾', fields: [['Pays, région d’origine', 'text'], ['Arrivé vers', 'date'], ['Langue', 'text'], ['Raison du départ', 'text']]}, {k: 'route', t: 'Parcours d’une vie', i: '🛤'}, {k: 'table', t: 'Écritures de son nom', i: '📋', cols: [['Écriture', 'text'], ['Où', 'text'], ['Date', 'date'], ['Source', 'link']]}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'where2', t: 'Où chercher là-bas', i: '🌐'}, {k: 'illeg', t: 'Mots illisibles', i: '🔤'}]},
        {id: 'tombe', family: 'e_cherche', icon: '🪦', name: 'Retrouver une tombe', desc: 'À partir du bloc « Sépulture » : où chercher, à faire, courriers, photos.', targets: E, fromParts: 'Sépulture',
            parts: [{k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'sched', t: 'À faire', i: '📅'}, {k: 'mail', t: 'Courriers à la mairie', i: '✉️'}, {k: 'gallery', t: 'Photos de la tombe', i: '🖼'}, {k: 'map', t: 'Carte', i: '🗺'}]},
        {id: 'date_incertaine', family: 'e_prouver', icon: '⏳', name: 'Date incertaine', desc: 'La fourchette, les indices de date, la confiance.', targets: E,
            parts: [{k: 'fields', t: 'L’événement', i: '🧾', fields: [['Événement', 'text'], ['Date la plus tôt', 'date'], ['Date la plus tard', 'date']]}, {k: 'table', t: 'Indices de date', i: '📋', cols: [['Indice', 'text'], ['Ce qu’il donne', 'text'], ['Source', 'link']]}, {k: 'proof', t: 'Grille de la preuve', i: '✅'}, {k: 'conf', t: 'Niveau de confiance par fait', i: '📊'}]},
        {id: 'lieu_introuvable', family: 'e_cherche', icon: '🗺', name: 'Lieu introuvable', desc: 'Le nom écrit, les lieux candidats, la carte, le cadastre.', targets: E,
            parts: [{k: 'fields', t: 'Le nom écrit', i: '🧾', fields: [['Nom écrit', 'text'], ['Dans l’acte de', 'text'], ['Variantes', 'text']]}, {k: 'table', t: 'Lieux candidats', i: '📋', cols: [['Lieu', 'text'], ['Commune d’aujourd’hui', 'text'], ['Distance', 'text'], ['Retenu', 'check']]}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'cadas', t: 'Plan cadastral', i: '📐'}, {k: 'illeg', t: 'Mots illisibles', i: '🔤'}]},

        // ─── 🗂 Fiches ───
        {id: 'village', family: 'f_lieux', icon: '🏘', name: 'Un village', desc: 'Le village, son époque, ses familles, la carte, les livres.', targets: F,
            parts: [{k: 'fields', t: 'Le village', i: '🧾', fields: [['Commune', 'text'], ['Département', 'text'], ['Paroisse', 'text'], ['Habitants', 'number']]}, {k: 'epoque', t: 'Contexte époque et lieu', i: '🌍'}, {k: 'table', t: 'Familles du village', i: '📋', cols: [['Famille', 'text'], ['Depuis', 'date'], ['Métier', 'text']]}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'metier', family: 'f_histoire', icon: '🛠', name: 'Un métier', desc: 'Le métier, ce qu’il faisait, ceux de la famille qui l’ont exercé.', targets: F,
            parts: [{k: 'fields', t: 'Le métier', i: '🧾', fields: [['Métier', 'text'], ['Autres noms', 'text'], ['Époque', 'text']]}, {k: 'text', t: 'Ce qu’il faisait', i: '📝'}, {k: 'table', t: 'Ceux de la famille', i: '📋', cols: [['Personne', 'person'], ['Période', 'text'], ['Lieu', 'text']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'regiment', family: 'f_histoire', icon: '⚔️', name: 'Un régiment ou une guerre', desc: 'Le régiment, son parcours, les soldats de la famille, le journal de marche.', targets: F,
            parts: [{k: 'fields', t: 'Le régiment', i: '🧾', fields: [['Nom', 'text'], ['Guerre', 'text'], ['Garnison', 'text']]}, {k: 'route', t: 'Parcours', i: '🛤'}, {k: 'table', t: 'Soldats de la famille', i: '📋', cols: [['Soldat', 'person'], ['Grade', 'text'], ['Du', 'date'], ['Au', 'date']]}, {k: 'excerpt', t: 'Extrait du journal de marche', i: '✂'}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'evenement', family: 'f_histoire', icon: '📅', name: 'Un événement historique', desc: 'L’événement, son contexte, qui l’a vécu dans la famille.', targets: F,
            parts: [{k: 'fields', t: 'L’événement', i: '🧾', fields: [['Événement', 'text'], ['Date', 'date'], ['Lieu', 'text']]}, {k: 'epoque', t: 'Contexte époque et lieu', i: '🌍'}, {k: 'table', t: 'Qui l’a vécu dans la famille', i: '📋', cols: [['Personne', 'person'], ['Âge', 'number'], ['Où', 'text']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'paroisse', family: 'f_lieux', icon: '⛪', name: 'Une paroisse ou une commune', desc: 'Les registres, les curés et les maires, la carte, le cadastre.', targets: F,
            parts: [{k: 'fields', t: 'La paroisse', i: '🧾', fields: [['Nom', 'text'], ['Diocèse, département', 'text'], ['Registres depuis', 'date']]}, {k: 'table', t: 'Curés et maires', i: '📋', cols: [['Nom', 'text'], ['Charge', 'text'], ['Du', 'date'], ['Au', 'date']]}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'cadas', t: 'Plan cadastral', i: '📐'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'chateau', family: 'f_lieux', icon: '🏰', name: 'Un château ou un domaine', desc: 'Le domaine, ses propriétaires successifs, le plan, les photos.', targets: F,
            parts: [{k: 'fields', t: 'Le domaine', i: '🧾', fields: [['Nom', 'text'], ['Commune', 'text'], ['Construit', 'text']]}, {k: 'table', t: 'Propriétaires successifs', i: '📋', cols: [['Propriétaire', 'text'], ['Du', 'date'], ['Au', 'date'], ['Source', 'link']]}, {k: 'cadas', t: 'Plan cadastral annoté', i: '📐'}, {k: 'photod', t: 'Photo à dater', i: '📸'}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'train', family: 'f_lieux', icon: '🚂', name: 'Une ligne de train ou de tram', desc: 'La ligne, ses gares, ceux de la famille qui y ont travaillé.', targets: F,
            parts: [{k: 'fields', t: 'La ligne', i: '🧾', fields: [['Ligne', 'text'], ['Ouverte', 'date'], ['Fermée', 'date'], ['Compagnie', 'text']]}, {k: 'table', t: 'Gares', i: '🚉', cols: [['Gare', 'text'], ['Commune', 'text'], ['Ouverte', 'date']]}, {k: 'table', t: 'Ceux de la famille qui y ont travaillé', i: '👷', cols: [['Personne', 'person'], ['Métier', 'text'], ['Période', 'text']]}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'catastrophe', family: 'f_histoire', icon: '🌊', name: 'Une catastrophe locale', desc: 'Inondation, incendie, épidémie : ce qui s’est passé, la famille, la presse.', targets: F,
            parts: [{k: 'fields', t: 'La catastrophe', i: '🧾', fields: [['Catastrophe', 'text'], ['Date', 'date'], ['Lieu', 'text'], ['Victimes', 'number']]}, {k: 'table', t: 'La famille touchée', i: '📋', cols: [['Personne', 'person'], ['Ce qui lui est arrivé', 'text'], ['Source', 'link']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'oral', t: 'Témoignage oral', i: '🗣'}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'fonds', family: 'f_histoire', icon: '🧾', name: 'Un fonds d’archives', desc: 'Le fonds, son inventaire, ce qui a été vu, les fichiers.', targets: F,
            parts: [{k: 'fields', t: 'Le fonds', i: '🧾', fields: [['Fonds', 'text'], ['Service d’archives', 'text'], ['Cotes', 'text'], ['Dates extrêmes', 'text'], ['Conditions d’accès', 'text']]}, {k: 'table', t: 'Inventaire', i: '📋', cols: [['Cote', 'text'], ['Contenu', 'text'], ['Années', 'text'], ['Vu', 'check']]}, {k: 'files', t: 'Fichiers joints', i: '📎'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},

        // ─── 20 de plus (blocs-fenetres) : 👤 8, 🔍 6, 🗂 6 ───
        {id: 'commerce', family: 'p_travail', icon: '🏪', name: 'Commerçant ou artisan', desc: 'La boutique ou l’atelier, la patente, le registre du commerce, les apprentis.', targets: P,
            fields: [['select', 'Métier', ['boulanger', 'boucher', 'épicier', 'cordonnier', 'forgeron', 'menuisier', 'tailleur', 'couturière', 'aubergiste', 'cafetier', 'marchand', 'autre']], ['text', 'Enseigne, raison sociale'], ['place', 'Adresse de la boutique ou de l’atelier'], ['date', 'Ouvert le'], ['date', 'Fermé ou cédé le'], ['text', 'Patente (classe, montant)'], ['text', 'Registre du commerce (numéro, greffe)'], ['person', 'Apprenti'], ['person', 'Associé, repreneur'], ['longtext', 'Clients, produits, souvenirs'], ['media', 'Photos, factures, en-têtes'], ...SRC]},
        {id: 'administration', family: 'p_travail', icon: '📯', name: 'Carrière dans l’administration', desc: 'Instituteur, facteur, gendarme, douanier… : les postes, les mutations, les promotions.', targets: P,
            fields: [['select', 'Administration', ['Instruction publique', 'Postes', 'Gendarmerie', 'Douanes', 'Eaux et forêts', 'Ponts et chaussées', 'Chemins de fer', 'Préfecture, mairie', 'Finances', 'autre']], ['text', 'Grade, emploi'], ['place', 'Poste, résidence'], ['date', 'Nommé le'], ['date', 'Muté ou parti le'], ['select', 'Mouvement', ['entrée', 'mutation', 'promotion', 'sanction', 'congé', 'retraite', 'autre']], ['text', 'Dossier de carrière (cote)'], ['longtext', 'Notes, appréciations'], ['journey', 'Ses postes sur la carte'], ['media', 'Arrêtés, photos'], ...SRC]},
        {id: 'associations', family: 'p_vie', icon: '🎺', name: 'Vie associative et loisirs', desc: 'Fanfare, club sportif, société de secours mutuel… : son rôle, les dates, les photos.', targets: P,
            fields: [['select', 'Société', ['fanfare, harmonie', 'chorale', 'club sportif', 'société de secours mutuel', 'amicale', 'anciens combattants', 'société de tir', 'cercle, café', 'confrérie', 'syndicat', 'autre']], ['text', 'Nom de la société'], ['place', 'Lieu'], ['date', 'Entré le'], ['date', 'Sorti le'], ['text', 'Rôle (membre, président, trésorier…)'], ['text', 'Instrument, sport, discipline'], ['person', 'Avec'], ['longtext', 'Fêtes, concours, souvenirs'], ['media', 'Photos, cartes de membre, programmes'], ...SRC]},
        {id: 'signalement', family: 'p_memoire', icon: '🧍', name: 'Signalement', desc: 'Taille, cheveux, yeux, marques particulières, d’après le registre matricule ou un passeport.', targets: P,
            fields: [['date', 'Relevé le'], ['select', 'D’après', ['registre matricule', 'passeport', 'livret ouvrier', 'fiche anthropométrique', 'carte d’identité', 'autre']], ['text', 'Taille'], ['text', 'Cheveux'], ['text', 'Sourcils'], ['text', 'Yeux'], ['text', 'Front, nez, bouche, menton'], ['text', 'Visage, teint'], ['text', 'Marques particulières'], ['text', 'Degré d’instruction'], ['media', 'Page du registre, photo'], ...SRC]},
        {id: 'affaires_justice', family: 'p_memoire', icon: '⚖️', name: 'Affaires de justice', privacy: 'deceased', desc: 'Procès, témoin, condamnation, avec la cote d’archives. Seulement pour une personne décédée.', targets: P,
            fields: [['select', 'Sorte', ['procès', 'témoignage', 'plainte', 'condamnation', 'acquittement', 'amende', 'prison', 'grâce, amnistie', 'autre']], ['select', 'Rôle', ['accusé', 'témoin', 'plaignant', 'victime', 'juré', 'autre']], ['text', 'Tribunal, juridiction'], ['date', 'Date'], ['place', 'Lieu'], ['longtext', 'Faits reprochés'], ['text', 'Peine, décision'], ['text', 'Cote d’archives'], ['media', 'Jugement, articles'], ...SRC]},
        {id: 'biens_ventes', family: 'p_vie', icon: '🏷', name: 'Biens achetés et vendus', desc: 'Actes de vente, parcelles, prix tels qu’écrits.', targets: P,
            fields: [['select', 'Acte', ['achat', 'vente', 'échange', 'donation', 'bail', 'adjudication', 'autre']], ['date', 'Date'], ['text', 'Notaire, étude'], ['text', 'Bien'], ['text', 'Parcelles (section, numéro)'], ['text', 'Surface (telle qu’écrite)'], ['text', 'Prix (tel qu’écrit)'], ['place', 'Lieu'], ['person', 'Acheteur ou vendeur'], ['media', 'Acte, plan'], ...SRC, ['auto', 'Montants et mesures expliqués', {calc: 'amounts'}]]},
        {id: 'prisonnier', family: 'p_guerre', icon: '⛓', name: 'Prisonnier, réfugié ou évacué', desc: 'Captivité, exode ou évacuation : les lieux, les dates, le retour.', targets: P,
            fields: [['select', 'Situation', ['prisonnier de guerre', 'interné', 'déporté', 'réfugié', 'évacué', 'exilé', 'autre']], ['text', 'Camp, centre, lieu d’accueil'], ['date', 'Parti ou pris le'], ['date', 'Revenu le'], ['text', 'Matricule, numéro'], ['journey', 'Les lieux étape par étape'], ['select', 'Retour', ['revenu', 'resté sur place', 'mort en captivité', 'disparu', 'autre']], ['longtext', 'Lettres, récit, conditions'], ['media', 'Fiches, lettres, photos'], ...SRC]},
        {id: 'papiers_detail', family: 'p_memoire', icon: '🪪', name: 'Papiers d’identité en détail', privacy: 'living', desc: 'Passeports, livrets, cartes : les numéros, les dates, qui les a délivrés. Jamais pour une personne vivante.', targets: P,
            fields: [['select', 'Papier', ['passeport', 'livret de famille', 'livret militaire', 'livret ouvrier', 'carte d’identité', 'carte de séjour', 'carte d’électeur', 'permis', 'autre']], ['text', 'Numéro'], ['date', 'Délivré le'], ['date', 'Valable jusqu’au'], ['text', 'Délivré par'], ['place', 'Lieu de délivrance'], ['text', 'Visas, tampons'], ['text', 'Où est l’original'], ['media', 'Scan'], ...SRC]},
        {id: 'divorce', family: 'e_prouver', icon: '💔', name: 'Divorce ou séparation', desc: 'Le jugement, la mention en marge, les enfants, les demandes au tribunal.', targets: E,
            parts: [{k: 'fields', t: 'Le couple', i: '🧾', fields: [['Époux', 'person'], ['Épouse', 'person'], ['Mariés le', 'date'], ['Sorte', 'choice', ['divorce', 'séparation de corps', 'séparation de biens', 'abandon du domicile', 'autre']], ['Jugement le', 'date'], ['Tribunal', 'text']]}, {k: 'table', t: 'Actes à trouver', i: '📋', cols: [['Acte', 'text'], ['Où', 'text'], ['Cote', 'text'], ['Trouvé', 'check']]}, {k: 'excerpt', t: 'Mention en marge', i: '✂'}, {k: 'table', t: 'Les enfants', i: '👶', cols: [['Enfant', 'person'], ['Confié à', 'text']]}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'mail', t: 'Demandes au tribunal', i: '✉️'}]},
        {id: 'changement_nom', family: 'e_cherche', icon: '🔤', name: 'Changement de nom', desc: 'Francisation, nom de guerre, erreur d’état civil : l’ancien nom, le nouveau, la preuve.', targets: E,
            parts: [{k: 'fields', t: 'Le changement', i: '🧾', fields: [['Personne', 'person'], ['Ancien nom', 'text'], ['Nouveau nom', 'text'], ['Raison', 'choice', ['francisation', 'nom de guerre', 'erreur d’état civil', 'décret', 'adoption, reconnaissance', 'autre']], ['Date', 'date']]}, {k: 'table', t: 'Écritures du nom', i: '📋', cols: [['Écriture', 'text'], ['Où', 'text'], ['Date', 'date'], ['Source', 'link']]}, {k: 'excerpt', t: 'Décret ou jugement rectificatif', i: '✂'}, {k: 'proof', t: 'Grille de la preuve', i: '✅'}, {k: 'qa', t: 'Questions', i: '❓'}]},
        {id: 'disparu', family: 'e_cherche', icon: '🌫', name: 'Disparu sans acte de décès', desc: 'En mer, à la guerre, parti sans nouvelles : les dernières traces, le jugement déclaratif, les pistes.', targets: E,
            parts: [{k: 'fields', t: 'Les dernières traces', i: '🧾', fields: [['Personne', 'person'], ['Dernière trace', 'date'], ['Dernier lieu connu', 'text'], ['Circonstance', 'choice', ['en mer', 'à la guerre', 'parti sans nouvelles', 'émigré', 'autre']]]}, {k: 'table', t: 'Déjà cherché', i: '📋', cols: [['Où', 'text'], ['Quand', 'date'], ['Résultat', 'text'], ['Fait', 'check']]}, {k: 'htree', t: 'Hypothèses', i: '🔀'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'mail', t: 'Demandes (jugement déclaratif, ministère)', i: '✉️'}, {k: 'next', t: 'Prochaine étape', i: '🎯'}]},
        {id: 'filiation', family: 'e_prouver', icon: '🔗', name: 'Filiation à prouver', desc: 'Reconnaissance, légitimation, enfant naturel : les actes, les mentions, la preuve.', targets: E,
            parts: [{k: 'fields', t: 'L’enfant', i: '🧾', fields: [['Enfant', 'person'], ['Né le', 'date'], ['Situation', 'choice', ['enfant naturel', 'reconnu', 'légitimé', 'adopté', 'père inconnu', 'autre']], ['Parent supposé', 'person']]}, {k: 'table', t: 'Actes et mentions', i: '📋', cols: [['Acte', 'text'], ['Date', 'date'], ['Ce qu’il dit', 'text'], ['Source', 'link']]}, {k: 'cands', t: 'Parents possibles', i: '👥'}, {k: 'proof', t: 'Grille de la preuve', i: '✅'}, {k: 'conf', t: 'Niveau de confiance par fait', i: '📊'}]},
        {id: 'nationalite', family: 'e_cherche', icon: '🛂', name: 'Nationalité et naturalisation', desc: 'Le dossier de naturalisation, le décret, le Journal officiel, les papiers d’étranger.', targets: E,
            parts: [{k: 'fields', t: 'Le dossier', i: '🧾', fields: [['Personne', 'person'], ['Nationalité d’origine', 'text'], ['Demande le', 'date'], ['Décret le', 'date'], ['Numéro de dossier', 'text']]}, {k: 'table', t: 'Pièces du dossier', i: '📋', cols: [['Pièce', 'text'], ['Cote', 'text'], ['Année', 'text'], ['Vue', 'check']]}, {k: 'excerpt', t: 'Journal officiel', i: '✂'}, {k: 'where2', t: 'Où chercher', i: '🌐'}, {k: 'mail', t: 'Demandes aux archives', i: '✉️'}]},
        {id: 'photo_identifier', family: 'e_prouver', icon: '📷', name: 'Identifier une photo', photo: true, desc: 'Qui est sur la photo, quand et où : les indices, les personnes possibles ; avec un lien vers 🔎 Enquête photo.', targets: E,
            parts: [{k: 'photod', t: 'Photo à dater', i: '📸'}, {k: 'cands', t: 'Personnes possibles', i: '👥'}, {k: 'table', t: 'Indices', i: '📋', cols: [['Indice', 'text'], ['Ce qu’il donne', 'text'], ['Source', 'link']]}, {k: 'ba', t: 'Comparer avec une autre photo', i: '🖼'}, {k: 'conf', t: 'Niveau de confiance par fait', i: '📊'}]},
        {id: 'ecole', family: 'f_lieux', icon: '🏫', name: 'Une école', desc: 'L’école, ses instituteurs, les élèves de la famille, les photos de classe.', targets: F,
            parts: [{k: 'fields', t: 'L’école', i: '🧾', fields: [['Nom', 'text'], ['Commune', 'text'], ['Ouverte', 'date'], ['Fermée', 'date']]}, {k: 'table', t: 'Instituteurs et institutrices', i: '🧑‍🏫', cols: [['Nom', 'text'], ['Du', 'date'], ['Au', 'date']]}, {k: 'table', t: 'Élèves de la famille', i: '🎒', cols: [['Élève', 'person'], ['Années', 'text'], ['Certificat d’études', 'check']]}, {k: 'photod', t: 'Photo de classe à dater', i: '📸'}, {k: 'map', t: 'Carte', i: '🗺'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'entreprise', family: 'f_histoire', icon: '🏗', name: 'Une entreprise ou une usine familiale', desc: 'Les fondateurs et dirigeants, ceux de la famille qui y ont travaillé, la presse, les archives.', targets: F,
            parts: [{k: 'fields', t: 'L’entreprise', i: '🧾', fields: [['Nom', 'text'], ['Activité', 'text'], ['Commune', 'text'], ['Fondée', 'date'], ['Fermée', 'date']]}, {k: 'table', t: 'Dirigeants successifs', i: '📋', cols: [['Dirigeant', 'person'], ['Du', 'date'], ['Au', 'date']]}, {k: 'table', t: 'La famille à l’usine', i: '👷', cols: [['Personne', 'person'], ['Poste', 'text'], ['Période', 'text']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'files', t: 'Archives de l’entreprise', i: '📎'}, {k: 'map', t: 'Carte', i: '🗺'}]},
        {id: 'navire', family: 'f_histoire', icon: '⛵', name: 'Un navire', desc: 'Le navire, ses voyages, ceux de la famille à bord, la presse, les photos.', targets: F,
            parts: [{k: 'fields', t: 'Le navire', i: '🧾', fields: [['Nom', 'text'], ['Type', 'text'], ['Port d’attache', 'text'], ['Lancé', 'date'], ['Fin', 'text']]}, {k: 'route', t: 'Ses voyages', i: '🛤'}, {k: 'table', t: 'La famille à bord', i: '⚓', cols: [['Personne', 'person'], ['Rôle à bord', 'text'], ['Du', 'date'], ['Au', 'date']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'photod', t: 'Photo du navire', i: '📸'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
        {id: 'cimetiere', family: 'f_lieux', icon: '🕯', name: 'Un cimetière', desc: 'Le plan, les tombes de la famille, les photos.', targets: F,
            parts: [{k: 'fields', t: 'Le cimetière', i: '🧾', fields: [['Nom', 'text'], ['Commune', 'text'], ['Ouvert', 'date'], ['Gardien, mairie', 'text']]}, {k: 'cadas', t: 'Plan du cimetière', i: '📐'}, {k: 'table', t: 'Tombes de la famille', i: '🪦', cols: [['Défunt', 'person'], ['Carré, allée, numéro', 'text'], ['Concession', 'text'], ['Photo', 'check']]}, {k: 'files', t: 'Photos des tombes', i: '📎'}, {k: 'map', t: 'Carte', i: '🗺'}]},
        {id: 'rue', family: 'f_lieux', icon: '🛣', name: 'Une rue ou un quartier', desc: 'Les numéros, qui y a vécu et quand, les commerces, les photos.', targets: F,
            parts: [{k: 'fields', t: 'La rue', i: '🧾', fields: [['Nom', 'text'], ['Commune', 'text'], ['Anciens noms', 'text']]}, {k: 'table', t: 'Qui y a vécu', i: '🏠', cols: [['Numéro', 'text'], ['Habitant', 'person'], ['Du', 'date'], ['Au', 'date'], ['Source', 'link']]}, {k: 'table', t: 'Commerces et ateliers', i: '🏪', cols: [['Numéro', 'text'], ['Commerce', 'text'], ['Période', 'text']]}, {k: 'addr', t: 'Histoire d’une adresse', i: '🏠'}, {k: 'photod', t: 'Photo à dater', i: '📸'}, {k: 'map', t: 'Carte', i: '🗺'}]},
        {id: 'association', family: 'f_histoire', icon: '🎗', name: 'Une association ou une confrérie', desc: 'La société, ses présidents, les membres de la famille, ses fêtes.', targets: F,
            parts: [{k: 'fields', t: 'L’association', i: '🧾', fields: [['Nom', 'text'], ['Sorte', 'choice', ['fanfare', 'club sportif', 'société de secours mutuel', 'confrérie', 'amicale', 'syndicat', 'autre']], ['Commune', 'text'], ['Fondée', 'date']]}, {k: 'table', t: 'Présidents successifs', i: '📋', cols: [['Président', 'person'], ['Du', 'date'], ['Au', 'date']]}, {k: 'table', t: 'Membres de la famille', i: '👪', cols: [['Membre', 'person'], ['Rôle', 'text'], ['Période', 'text']]}, {k: 'press', t: 'Revue de presse', i: '📰'}, {k: 'photod', t: 'Photo de groupe à dater', i: '📸'}, {k: 'biblio', t: 'Bibliographie', i: '📚'}]},
    ];
    /** fondus (montrés une seule fois) : le modèle demandé → où il est */
    const MERGED_MODELS = [
        {name: 'Scolarité et diplômes', icon: '🏫', into: 'Scolarité', where: 'app'},
        {name: 'Adresses successives', icon: '🏠', into: 'Blocs de la fiche en plus', where: 'app'},
        {name: 'Santé et cause du décès', icon: '🩺', into: 'Santé', where: 'app'},
        {name: 'Témoignage de famille', icon: '🗣', into: 'Témoignage enregistré', where: 'model'},
        {name: 'Une maison de famille', icon: '🏚', into: 'Maison de famille', where: 'model'},
    ];
    const fits = (m, tg) => tg.length > 0 && tg.every(t => m.targets.includes(t));
    const byId = id => MODELS.find(m => m.id === id) || null;

    /* 📋 « À partir d'un bloc existant » : les blocs de l'app qui n'ont pas de champs à eux (ils montrent ce que la base sait déjà) ont
     * ici leurs morceaux « de départ » (même forme que parts d'un modèle) ; une clé inconnue devient un morceau « Texte » à son nom. */
    const tbl = (t, i, cols) => ({k: 'table', t, i, cols});
    const EXISTING_PARTS = {
        enquete: {
            persons: [tbl('Personnes liées', '👥', [['Personne', 'person'], ['Rôle', 'choice', ['principale', 'secondaire']], ['Note', 'text']])],
            question: [{k: 'fields', t: 'Question', i: '❓', fields: [['Ce que je cherche', 'text'], ['Personne', 'person'], ['Depuis', 'date']]}],
            known: [{k: 'text', t: 'Ce que je sais', i: '💡'}],
            documents: [tbl('Documents disponibles', '📄', [['Document', 'text'], ['État', 'choice', ['à demander', 'demandé', 'reçu', 'lu']], ['Cote', 'text'], ['Lien', 'link']])],
            conclusion: [{k: 'text', t: 'Conclusion', i: '✅'}, {k: 'conf', t: 'Niveau de confiance par fait', i: '📊'}],
            journal: [tbl('Journal (pistes)', '🧭', [['Piste', 'text'], ['État', 'choice', ['à explorer', 'en cours', 'explorée', 'impasse']], ['Date', 'date'], ['Source', 'link']])],
            negatives: [tbl('Recherches sans résultat', '🚫', [['Registre', 'text'], ['Années', 'text'], ['Vu le', 'date'], ['Où', 'text']])],
            pieces: [{k: 'gallery', t: 'Pièces (médias)', i: '🖼'}, {k: 'files', t: 'Fichiers joints', i: '📎'}],
            diagrams: [{k: 'mind', t: 'Carte mentale', i: '🧠'}],
            boards: [{k: 'sketch', t: 'Croquis', i: '✏️'}],
            progress: [{k: 'counter', t: 'Avancement', i: '📊'}],
            tree: [{k: 'ptree', t: 'Petit arbre', i: '🌳'}],
            lifeline: [{k: 'timeline', t: 'Frise de sa vie', i: '🕰'}],
            known_db: [{k: 'fields', t: 'Ce que la base sait déjà', i: '📋', fields: [['Naissance', 'text'], ['Décès', 'text'], ['Lieux', 'text'], ['Métiers', 'text']]}],
            context: [{k: 'epoque', t: 'Contexte de l’époque', i: '🗓'}],
            homonyms: [{k: 'cands', t: 'Homonymes possibles', i: '👥'}],
            dna: [{k: 'dnam', t: 'ADN', i: '🧬'}],
            where: [{k: 'where2', t: 'Où chercher', i: '🏛'}],
            searches: [{k: 'links', t: 'Recherches toutes prêtes', i: '🔎'}],
            map: [{k: 'map', t: 'Carte des lieux', i: '🗺'}],
            needs: [tbl('Ce qui manque', '🧩', [['Besoin', 'text'], ['Ce qui y répond', 'text'], ['Fait', 'check']])],
            deadlines: [{k: 'sched', t: 'Prochaines échéances', i: '⏰'}],
            letters: [{k: 'mail', t: 'Courriers', i: '📬'}],
            family_q: [{k: 'qa', t: 'Questions pour la famille', i: '💬'}],
            links: [{k: 'links', t: 'Liens utiles', i: '🔗'}],
            postit: [{k: 'text', t: 'Post-it', i: '📌'}],
            time: [{k: 'chrono', t: 'Temps passé', i: '⏱'}],
            gallery: [{k: 'gallery', t: 'Galerie', i: '🖼'}],
            proscons: [tbl('Pour et contre', '⚖️', [['Hypothèse', 'text'], ['Pour', 'text'], ['Contre', 'text'], ['Solidité', 'choice', ['faible', 'moyenne', 'forte']]])],
            transcripts: [{k: 'excerpt', t: 'Transcriptions liées', i: '📝'}],
            sources: [tbl('Sources liées', '📚', [['Source', 'text'], ['Qualité', 'choice', ['originale', 'copie', 'témoignage', 'à vérifier']], ['Cote', 'text'], ['Lien', 'link']])],
            kin: [tbl('Frères, sœurs et oncles', '👨‍👩‍👧', [['Personne', 'person'], ['Lien', 'choice', ['frère', 'sœur', 'oncle', 'tante', 'autre']], ['Acte', 'link']])],
            fan: [tbl('L’entourage', '🏘', [['Personne', 'person'], ['Rôle', 'choice', ['témoin', 'parrain', 'marraine', 'voisin', 'autre']], ['Acte', 'text']])],
            day: [{k: 'thatday', t: 'La journée de l’acte', i: '🌦'}],
            variants: [tbl('Variantes du nom à essayer', '🔤', [['Écriture', 'text'], ['Où', 'text'], ['Essayé', 'check']])],
            places_id: [tbl('Lieux à identifier', '📍', [['Lieu', 'text'], ['Commune d’aujourd’hui', 'text'], ['Département', 'text'], ['Trouvé', 'check']])],
            notaries: [tbl('Les notaires du coin', '📜', [['Notaire', 'text'], ['Étude', 'text'], ['Cotes des minutes', 'text'], ['Années', 'text']])],
            dates: [{k: 'datecalc', t: 'Convertisseur de dates', i: '📆'}],
            registers: [tbl('Registres vus et à voir', '🗃', [['Registre', 'text'], ['Années', 'text'], ['Vu', 'check']])],
            method: [tbl('La méthode pas à pas', '🧭', [['Étape', 'text'], ['Fait', 'check']])],
            wall: [{k: 'mind', t: 'Mur d’enquête', i: '📌'}],
            summary: [{k: 'text', t: 'Où j’en suis', i: '📝'}],
            contradictions: [tbl('Contradictions entre sources', '⚖️', [['Fait', 'text'], ['Une source dit', 'text'], ['Une autre source dit', 'text'], ['Retenu', 'check']])],
            hypo: [tbl('Hypothèses en %', '🎲', [['Hypothèse', 'text'], ['Probabilité (%)', 'number']])],
            signatures: [{k: 'gallery', t: 'Signatures comparées', i: '✍️'}],
            compare: [{k: 'ba', t: 'Comparer deux images', i: '🖼'}],
        },
        fiche: {
            text: [{k: 'text', t: 'Texte', i: '📝'}],
            images: [{k: 'files', t: 'Images et documents', i: '🖼️'}],
            people: [tbl('Personnes', '👥', [['Personne', 'person'], ['Lien avec le sujet', 'text']])],
            dates: [tbl('Frise de dates', '📅', [['Date', 'date'], ['Ce qui s’est passé', 'text']])],
            quote: [{k: 'excerpt', t: 'Citation', i: '❝'}],
            links: [tbl('Liens', '🔗', [['Nom', 'text'], ['Lien', 'link'], ['Note', 'text']])],
            divider: [{k: 'text', t: 'Intertitre', i: '➖'}],
            screen: [{k: 'fields', t: 'Écran de l’app', i: '📺', fields: [['Écran', 'text'], ['Note', 'text']]}],
            diagram: [{k: 'mind', t: 'Diagramme', i: '🏛️'}],
            widget: [{k: 'keyfig', t: 'Chiffres clés', i: '📊'}],
            photomap: [{k: 'map', t: 'Carte de photos', i: '📸'}],
            auto: [tbl('Les personnes de la base qui…', '🤖', [['Personne', 'person'], ['Métier', 'text'], ['Lieu', 'text'], ['Période', 'text']])],
            basket: [tbl('Panier', '🧺', [['Chose', 'text'], ['Source', 'link']])],
            data: [tbl('Données', '📊', [['Nom', 'text'], ['Date', 'date'], ['Lieu', 'text'], ['Source', 'link']])],
        },
    };
    /** les morceaux de départ d'un bloc de l'app (hôte « enquete » ou « fiche ») */
    const existingParts = (host, key, name, icon) => (EXISTING_PARTS[host]?.[key] || [{k: 'text', t: name || 'Texte', i: icon || '📝'}]).map(sp => ({...sp}));
    ext.blocModels = {FAMILIES, MODELS, MERGED_MODELS, fits, byId, EXISTING_PARTS, existingParts};
})();
