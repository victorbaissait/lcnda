/* LCNDA — 🧩 Les modèles de l'Éditeur de blocs (Réglages → Éditeur de blocs → « ＋ Nouveau bloc » → « Par quoi commencer ? », heritage-more.js).
 *  Un modèle est un point de départ fait de pièces qui existent déjà : des champs (👤 Personnes : les types de l'Éditeur de blocs) et / ou
 *  des morceaux de la bibliothèque commune (🔍 Enquêtes, 🗂 Fiches : heritage-blocs-communs*.js). Chaque pièce se change ou se retire
 *  ensuite dans l'éditeur. Un modèle n'est proposé que si ses cibles contiennent TOUTES les cases cochées (Personnes, Enquêtes, Fiches).
 *  Pas de doublon : un modèle qui recouvre un bloc existant PART de ce bloc (from : un bloc de l'app de l'éditeur, ou bpp:<clé> pour
 *  les blocs de la fiche en plus) et ajoute ses pièces, ou n'est montré qu'une fois (MERGED_MODELS : fondus dans un modèle ou un bloc déjà là).
 *  Champ : [type, intitulé, choix | {calc}] ; morceau : {k: sorte, t: titre, i: icône, cols: [[nom, type, choix]], fields: [[nom, type, choix]]}
 *  (types des colonnes et des champs d'un morceau : text, number, date, check, choice, person, link).
 * API : window.LCNDA_EXT.blocModels = {FAMILIES, MODELS, MERGED_MODELS, fits(model, targets), byId(id)}. Essais : tests/test-modeles-blocs.js */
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
    ext.blocModels = {FAMILIES, MODELS, MERGED_MODELS, fits, byId};
})();
