/* LCNDA — ＋ Ajouter un onglet (maquette docs/design/onglets-et-successoral-outils.html, partie A : A1 à A3).
 * Un catalogue d'onglets en option, pour tous les usages, à partir de ce qui existe déjà :
 *  1. des parties de l'app cachées au départ (📄 Documents, ✨ Trésors, 📒 Fiches, 🧬 ADN, 🎨 Catalogue, 🐾 Animaux, 🐾 Suivi,
 *     ⚖️ Successions) : « montrées », comme la case de Réglages → Menus (genealogie-menu-hidden + repère genealogie-menu-<onglet>) ;
 *  2. un raccourci vers une liste ou un outil : un « onglet à soi » de sorte « raccourci » (genealogie-custom-tabs,
 *     {kind: 'screen', target: 'list:courriers'}, identifiants fixes ct_add… : deux clics ne font jamais deux onglets).
 * Rien de neuf n'est stocké, sauf la liste des onglets ajoutés à la main (genealogie-menu-added) : un changement d'usage ne
 * les cache jamais (app-premier.js, usageChanges). « Conseillé pour ton usage » : le tableau usage × onglet (A2) ; plusieurs
 * usages : conseillé pour au moins l'un ; « — » (absent du catalogue) pour tous les usages allumés.
 * Entrées : le ＋ au bout du menu (petit et gris, toujours là ; case « Montrer le ＋ au bout du menu ») et Réglages → Menus,
 * colonne et listes → « Menu » → « ＋ Ajouter un onglet… » sous le titre « Ordre et noms du menu principal » ; pas de ＋ en
 * mode consultation ni en mode simple. A3 : un raccourci se « Retire » dans la liste de l'ordre du menu (↶ Annuler).
 * « ⠿ Ordre du menu » (4e bouton du haut) : les onglets du menu, à glisser (⠿, ou Alt + ↑ / ↓ au clavier) ; le même ordre et le même
 * stockage que Réglages → Menus (genealogie-menu-order, LCNDA_APP.orderedMenuKeys / applyMenuOrder). Chaque ligne a sa case « Afficher dans le menu »
 * (onglets cachés compris, grisés) : la même que Réglages → Menus (genealogie-menu-hidden / « caché » d'un onglet à soi), ↶ Annuler,
 * au moins un onglet reste dans le menu (Réglages y est toujours), rien en mode consultation.
 * « ＋ Une autre liste… » / « ＋ Un autre outil… » : n'importe quelle liste ou outil, choisi dans le menu de choix des raccourcis
 * (LCNDA_EXT.shortcuts.chooseTargets, recherche mêlée), devient un raccourci au bout du menu (identifiant fixe ct_p…, tiré de la cible).
 * « Mettre mes onglets à la fin du menu » (genealogie-menu-own-last, coché au départ) : les onglets à soi arrivent au bout, regroupés
 * dans les listes de la fenêtre ; un ordre réglé à la main ne bouge pas (« ⤓ Regrouper mes onglets à la fin » le fait sur demande).
 * 24 propositions de plus (docs/design/onglets-proposer.html) : 68 entrées. Battues, Tableaux, Atelier ouvrent la partie d'Enquêtes
 * (tool:battues…), Cousinades et 🎧 Mes podcasts leur liste, ✈️ Vols et trains son outil : « need » cache l'entrée tant que l'écran n'est pas chargé.
 * Chaque entrée a un thème (th). 🗂 La nouvelle fenêtre rangée (même maquette, « Ranger la fenêtre ») : puces de thèmes, groupes pliés
 * (« cochés / tous »), tri, cartes ou liste serrée, 👁 « Ne plus me le proposer » ; réglages dans genealogie-onglets-rangement. Le choix de la
 * fenêtre : genealogie-onglets-fenetre ('old' | 'new' ; absente : l'ancienne si la base sert déjà, la nouvelle sinon, et la question en haut,
 * 3 ouvertures au plus) ; lien en bas de la fenêtre et Réglages → Menus → ⚙️ Réglages avancés.
 * Essais : tests/test-onglets-plus-ordre.js, tests/test-successoral-outils.js, tests/test-onglets-plus-montrer.js, tests/test-onglets-plus3.js.
 */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root && root.document) m.mount(root);
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';
    // les 10 usages, dans l'ordre du tableau A2 (app-premier.js, USAGES)
    const USAGE_ORDER = ['genealogie', 'lignee', 'recensement', 'maison', 'artiste', 'archives', 'nom', 'entreprise', 'souvenirs', 'successoral', 'diagrammes']; // la 11e lettre de « rec » : 📊 Diagrammes et cartes (app-premier.js)
    // Y = déjà montré par l'usage · R = conseillé · P = possible · N = n'a pas de sens ici (absent du catalogue)
    const CATALOG = [
        {k: 'documents', th: 'famille', g: 1, icon: '📄', name: 'Documents', desc: 'Tes photos, actes, lettres de A à Z, rangés en dossiers.', module: 'documents', rec: 'RPPRRYRRRYP', words: 'document photo acte lettre papier'},
        {k: 'tresors', th: 'famille', g: 1, icon: '✨', name: 'Trésors de famille', desc: 'Lettres à ouvrir plus tard, recettes, musée de famille.', module: 'tresors', rec: 'RPNRPYPPYNP', words: 'trésor souvenir recette musée'},
        {k: 'fiches', th: 'creer', g: 1, icon: '📒', name: 'Fiches', desc: 'Fiches thématiques : un métier, une guerre, un village.', module: 'fiches', rec: 'RPPRPRRRPPP', words: 'fiche thème métier guerre village'},
        {k: 'paniers', th: 'recherche', g: 1, icon: '🧺', name: 'Paniers', desc: 'Tes paniers rangés en dossiers, des idées à y mettre, et une recherche qui crée un panier. La pastille 🧺 reste là, même onglet éteint.', module: 'paniers', rec: 'RPPRPRRRPRP', isNew: true, words: 'panier dossier recherche idée rassembler collecter'},
        {k: 'diagrammes', th: 'creer', g: 1, icon: '📈', name: 'Diagrammes', desc: 'Hémicycles, frises de vies, pyramides des âges, flux… tous tes diagrammes au même endroit, sans quitter l’onglet.', module: 'diagrammes', after: 'graphiques', rec: 'RPPRPRRPRRY', isNew: true, words: 'diagramme graphique frise pyramide hémicycle camembert dessin'},
        {k: 'donnees', th: 'creer', g: 1, icon: '📊', name: 'Données', desc: 'Le récap des listes de données, la question en français et les 20 thèmes, dans le menu du haut. Le même écran que Listes → 🧰 Données, pas une copie.', module: 'donnees', rec: 'RPPRPRRPRRY', isNew: true, words: 'données liste récap question thème séisme bataille musée'},
        {k: 'recueils', th: 'archives', g: 1, icon: '📚', name: 'Recueils', desc: 'Tes registres, cahiers et albums photographiés page par page, dans le menu du haut. Le même écran que Listes → Recueils, pas une copie.', module: 'recueils', rec: 'PPPPPPPPPPP', isNew: true, words: 'recueil recueils registre cahier album pages photographiées transcrire'},
        {k: 'villages', th: 'lieux', g: 1, icon: '🏘️', name: 'Fiche d’un village', desc: 'Choisis une commune : ses familles, ses métiers, sa population, sa carte. Le même écran que Listes → Fiche d’un village, pas une copie.', module: 'villages', rec: 'PPPPPPPPPPP', isNew: true, words: 'village commune fiche paroisse cassini population'},
        {k: 'depouillements', th: 'archives', g: 1, icon: '📑', name: 'Dépouillements', desc: 'Les registres que tu dépouilles, page par page. Le même écran que Listes → Dépouillements, pas une copie.', module: 'depouillements', rec: 'PPPPPPPPPPP', isNew: true, words: 'dépouillement dépouillements depouillement registre page relevé'},
        {k: 'mon_agenda', th: 'recherche', g: 1, icon: '🗓', name: 'Mon agenda', desc: 'Salons, visites d’archives, rappels, au jour, à la semaine, au mois. Le même écran que Listes → Mon agenda, pas une copie.', module: 'agenda', rec: 'PPPPPPPPPPP', isNew: true, words: 'agenda calendrier rendez-vous semaine mois relance relances visites'},
        {k: 'calendrier', th: 'histoire', g: 1, icon: '📜', name: 'Calendrier de la famille', desc: 'Les naissances, mariages et décès des fiches, au jour, au mois ou à l’année. Le même écran que Listes → Calendrier de la famille, pas une copie.', module: 'calendrier', rec: 'PPPPPPPPPPP', isNew: true, words: 'calendrier famille anniversaire naissance mariage décès'},
        {k: 'jeu', th: 'loisirs', g: 1, icon: '🎲', name: 'Jeux', desc: 'Puzzle, labyrinthe, Pousse-cartons, cartes, échecs… tous les jeux de la famille, en un clic depuis le menu.', module: 'jeu', rec: 'PPPPPPPPPPP', isNew: true, words: 'jeu jeux jouer puzzle labyrinthe cartons partie'},
        {k: 'adn', th: 'famille', g: 1, icon: '🧬', name: 'ADN', desc: 'Tes correspondances ADN et leurs liens.', module: 'adn', rec: 'PNNNNNRNPPN', words: 'adn dna correspondance'},
        {k: 'catalogue', th: 'creer', g: 1, icon: '🎨', name: 'Catalogue raisonné', desc: 'Les œuvres d’un artiste, albums, expositions.', module: 'catalogue', rec: 'PNNPYRNPPNN', words: 'artiste œuvre oeuvre exposition album'},
        {k: 'animaux', th: 'animaux', g: 1, icon: '🐾', name: 'Animaux', desc: 'Pedigree, portées. (Suivi des animaux : à part.)', module: 'animaux', rec: 'PYYPNNNNPNN', words: 'animal chien chat cheval pedigree portée'},
        {k: 'suivi', th: 'animaux', g: 1, icon: '🐾', name: 'Suivi des animaux', desc: 'Baguage, puces, observations, trajets.', module: 'suivi', rec: 'PYYPNNNNPNN', words: 'animal suivi baguage observation'},
        {k: 'successoral', th: 'recherche', g: 1, icon: '⚖️', name: 'Recherche d’héritiers', desc: 'Dossiers de succession, pour un notaire.', module: 'successoral', rec: 'PNNNNNNNNYN', pro: true, words: 'succession successions héritier héritiers notaire dossier dossiers de succession généalogiste successoral'},
        /* ── 24 propositions (maquette docs/design/onglets-proposer.html, « Les propositions ») : toujours le même écran, jamais une copie ;
         *    « need » : l'écran vient d'un autre fichier, la carte reste cachée tant qu'il n'est pas là (LCNDA_EXT.<chemin>) ── */
        {k: 'carnets_vie', th: 'famille', g: 1, icon: '📒', name: 'Carnets de la vie', desc: 'Les 25 carnets du quotidien : maison, véhicules, prêts, potager, randonnées, mon journal…', target: 'list:carnets_vie', need: 'carnetsVie.open', rec: 'PPPPPPPPRPP', isNew: true, words: 'carnet carnets vie quotidien maison voiture prêt prêts cave potager jardin randonnée journal comptes vacances collection'},
        {k: 'musique', th: 'loisirs', g: 1, icon: '🎵', name: 'Ma musique', desc: 'Ta musique à toi : lecteur, listes, aléatoire, paroles, et le lien avec tes ancêtres (la radio de la famille). Rien en ligne.', module: 'musique', rec: 'PPPPPPPPRPP', isNew: true, words: 'musique morceau chanson album artiste lecteur playlist liste aleatoire paroles radio'},
        {k: 'ecouter', th: 'loisirs', g: 1, icon: '🎧', name: 'Écouter et podcasts', desc: 'Le carré 🎧 et « Mes podcasts » rangés en dossiers.', target: 'list:podcasts', need: 'podcasts.openLibrary', rec: 'PPPPPPPPRPP', isNew: true, words: 'écouter podcast podcasts audio son émission épisode radio'},
        {k: 'vols_trains', th: 'lieux', g: 1, icon: '✈️', name: 'Vols et trains', desc: 'Le suivi des vols et des trains pour les cousinades.', target: 'tool:volstrains', need: 'volsTrains.open', rec: 'PNNPPNPPRNP', isNew: true, words: 'vol vols avion train trains gare aéroport arrivée cousinade voyage'},
        {k: 'battues', th: 'recherche', g: 1, icon: '🔦', name: 'Battues', desc: 'Aujourd’hui caché dans Enquêtes : la liste des battues et leur carte en un clic.', target: 'tool:battues', need: 'shortcuts.openTarget', rec: 'RNNRNRRNNRP', isNew: true, words: 'battue battues commune registre carte dépouiller enquête'},
        {k: 'tableaux', th: 'recherche', g: 1, icon: '🧩', name: 'Tableaux', desc: 'Les tableaux libres (notes, flèches, photos), aujourd’hui dans Enquêtes.', target: 'tool:tableaux', need: 'shortcuts.openTarget', rec: 'RPPRRRRPPRR', isNew: true, words: 'tableau tableaux freeform note flèche photo libre mur'},
        {k: 'atelier', th: 'creer', g: 1, icon: '📚', name: 'Atelier (projets d’écriture)', desc: 'Les projets de l’Atelier, aujourd’hui dans Enquêtes.', target: 'tool:atelier', need: 'shortcuts.openTarget', rec: 'RPPRRRRPRPP', isNew: true, words: 'atelier projet écriture écrire récit livre chapitre'},
        {k: 'cousinades', th: 'famille', g: 1, icon: '🎉', name: 'Cousinades', desc: 'L’outil complet : invitations, plan de table, passeports, badges.', target: 'list:cousinades', need: 'cousinade.open', rec: 'RNNPPNRNRNN', isNew: true, words: 'cousinade cousinades fête réunion invitation plan de table badge passeport cousins'},
        {k: 'courriers', th: 'archives', g: 2, icon: '📮', name: 'Courriers', desc: 'Le Registre de courriers : demandes d’actes, relances, réponses.', target: 'list:courriers', where: 'Listes → Archives et sources → Registre de courriers', rec: 'RPNPPRRPPRN', words: 'courrier lettre relance demande acte mairie'},
        {k: 'transcriptions', th: 'archives', g: 2, icon: '📜', name: 'Transcriptions d’actes', desc: 'Tes actes recopiés, mot à mot.', target: 'list:act_transcriptions_list', where: 'Listes → Archives et sources', rec: 'RNNRNPRPNRN', words: 'acte transcription recopie'},
        // 🗓 l'ancien raccourci « Mon agenda » (partie 2) est retiré : il faisait doublon avec l'onglet 🗓 Mon agenda de la partie 1
        {k: 'rappels', th: 'recherche', g: 2, icon: '⏰', name: 'Rappels', desc: 'Les choses à faire, avec leur date.', target: 'list:reminders', where: 'Listes → Recherche et organisation', rec: 'RPRPPPPRPRP', words: 'rappel tâche à faire'},
        {k: 'medias', th: 'famille', g: 2, icon: '🖼', name: 'Médias', desc: 'Toutes les images, sons, vidéos en tableau.', target: 'list:media', where: 'Listes → Médias et documents', rec: 'PPPPRPPPPPR', words: 'média image photo son vidéo'},
        {k: 'questions', th: 'famille', g: 2, icon: '💬', name: 'Questions aux proches', desc: 'Questionnaires pour recueillir les souvenirs.', target: 'list:family_questions', where: 'Listes → Médias et documents', rec: 'RNNRPPPPRNN', words: 'question questionnaire souvenir proche'},
        {k: 'maisons', th: 'lieux', g: 2, icon: '🏠', name: 'Maisons de famille', desc: 'Les maisons, pièce par pièce, et qui y a vécu.', target: 'list:houses', where: 'Listes → Lieux et maisons', rec: 'PNNYPPPPPNP', words: 'maison lieu pièce'},
        {k: 'vivants', th: 'famille', g: 2, icon: '📇', name: 'Répertoire des vivants', desc: 'Adresses et contacts des cousins vivants.', target: 'list:living_contacts', where: 'Listes → Personnes et familles', rec: 'PPNNPNPPPRN', words: 'adresse contact vivant cousin répertoire'},
        {k: 'archives', th: 'archives', g: 2, icon: '🏛', name: 'Archives', desc: 'Les dépôts, leurs cotes, leurs horaires.', target: 'list:archives', where: 'Listes → Archives et sources', rec: 'RNNRPRRPNRN', words: 'archive dépôt cote'},
        {k: 'visites', th: 'archives', g: 2, icon: '🧭', name: 'Visites d’archives', desc: 'Le planificateur : quoi consulter, où, quand.', target: 'list:archive_visits', where: 'Listes → Archives et sources', rec: 'RNNRPRRPNRN', words: 'visite archive planificateur'},
        {k: 'heritages', th: 'archives', g: 2, icon: '📜', name: 'Héritages des ancêtres', desc: 'Qui a hérité de quoi d’après les actes anciens.', target: 'list:successions', where: 'Listes → Médias et documents', rec: 'PNNRNPPNPPN', words: 'héritage héritages et successions succession acte ancien testament partage inventaire'},
        {k: 'sources', th: 'archives', g: 2, icon: '🗂', name: 'Sources', desc: 'Toutes les sources citées, avec leurs cotes.', target: 'list:sources_list', where: 'Listes → Archives et sources', rec: 'RRRRRRRRRRR', isNew: true, words: 'source sources cote citation référence preuve'},
        {k: 'ranger', th: 'archives', g: 2, icon: '📚', name: 'Ranger ce qu’on a trouvé', desc: 'Photos, PDF, page web, tableau : tout est trié et relié.', target: 'list:ranger_trouve', where: 'Listes → Recherche et organisation', rec: 'RPRPPRRPPRN', isNew: true, words: 'ranger trouvé trouvaille photo pdf page web html tableau excel registre relevé document lire ia cousin combiner relier'},
        {k: 'recensements', th: 'archives', g: 2, icon: '🧾', name: 'Recensements', desc: 'Les recensements et les foyers.', target: 'list:census', where: 'Listes → Archives et sources · et aussi : Recensements : tous les foyers', rec: 'RNNRNRRNPRP', isNew: true, words: 'recensement recensements foyer ménage habitants dénombrement'},
        {k: 'journal', th: 'recherche', g: 2, icon: '📓', name: 'Journal de recherche', desc: 'Ce que tu as fait, jour après jour.', target: 'list:research_journal', where: 'Listes → Archives et sources', rec: 'RPPRPRRPPRP', isNew: true, words: 'journal recherche jour carnet suivi fait'},
        {k: 'notes', th: 'recherche', g: 2, icon: '🗒', name: 'Notes', desc: 'Toutes les notes, et les « à trier ».', target: 'list:notes_list', where: 'Listes → Recherche et organisation · et aussi : À trier', rec: 'RPPPPPPPRPP', isNew: true, words: 'note notes trier à trier mémo'},
        {k: 'lieux', th: 'lieux', g: 2, icon: '📍', name: 'Lieux', desc: 'Tous les lieux et lieux précis.', target: 'list:places', where: 'Listes → Lieux et maisons · et aussi : Lieux précis', rec: 'RPPRPPRPPPR', isNew: true, words: 'lieu lieux commune village adresse précis'},
        {k: 'cartes_anciennes', th: 'lieux', g: 2, icon: '🗺', name: 'Cartes anciennes et cadastre', desc: 'Les plans et cartes anciennes rangés.', target: 'list:old_maps', where: 'Listes → Lieux et maisons · et aussi : Cadastre', rec: 'PNNRPRPNPPR', isNew: true, words: 'carte cartes ancienne plan cadastre cassini napoléonien'},
        {k: 'sorties', th: 'lieux', g: 2, icon: '🚶', name: 'Sorties sur le terrain', desc: 'Les visites de lieux : cimetières, maisons, villages.', target: 'list:field_trips', where: 'Listes → Lieux et maisons', rec: 'PPPRPPPNPPP', isNew: true, words: 'sortie terrain circuit visite cimetière tombe maison village'},
        {k: 'familles', th: 'famille', g: 2, icon: '👨‍👩‍👧', name: 'Familles et noms de famille', desc: 'Les couples, les patronymes, leurs variantes.', target: 'list:families_list', where: 'Listes → Familles et couples · et aussi : Noms de famille', rec: 'RNNPNPRNPRP', isNew: true, words: 'famille familles couple mariage nom patronyme variante'},
        {k: 'sosa', th: 'famille', g: 2, icon: '🔢', name: 'Sosa', desc: 'La liste des ancêtres numérotés.', target: 'list:sosa', where: 'Listes → Personnes et familles', rec: 'RNNPNNPNPPP', isNew: true, words: 'sosa numéro ancêtre ancêtres kekulé ascendance'},
        {k: 'doutes', th: 'recherche', g: 2, icon: '❓', name: 'Doutes et preuves', desc: 'Les doutes, les dossiers de preuve, les branches fragiles.', target: 'list:doutes', where: 'Listes → Doutes · et aussi : Dossiers de preuve, Branches fragiles', rec: 'RNNPNRRNNRN', isNew: true, words: 'doute doutes preuve dossier branche fragile vérifier hypothèse'},
        {k: 'budget', th: 'recherche', g: 2, icon: '💶', name: 'Budget de recherche', desc: 'Abonnements, actes commandés, frais.', target: 'list:research_budget', where: 'Listes → Recherche et organisation', rec: 'PNNPNPPPNRN', isNew: true, words: 'budget argent dépense frais abonnement acte commandé'},
        {k: 'entraide', th: 'recherche', g: 2, icon: '🤝', name: 'Entraide et salons', desc: 'Demandes d’aide, salons et forums de généalogie.', target: 'list:help_requests', where: 'Listes → Demandes d’entraide · et aussi : Salons et événements', rec: 'PNNPNPPNNPN', isNew: true, words: 'entraide aide demande salon salons forum association'},
        {k: 'histoire', th: 'histoire', g: 2, icon: '🌍', name: 'Histoire', desc: 'Événements du monde, grands mouvements, contexte d’époque.', target: 'list:world_events', where: 'Listes → Histoire · et aussi : Grands mouvements, Épidémies, guerres, hivers', rec: 'PNNRPPPPRPR', isNew: true, words: 'histoire événement monde guerre épidémie époque contexte mouvement'},
        {k: 'poilus', th: 'histoire', g: 2, icon: '🎖', name: 'Poilus et résistants', desc: 'Les listes des soldats et des résistants de la famille.', target: 'list:poilus_list', where: 'Listes → Poilus 14-18 · et aussi : Résistants', rec: 'RNNPNPPNRNN', isNew: true, words: 'poilu poilus soldat guerre 14-18 résistant résistance militaire'},
        {k: 'presse', th: 'histoire', g: 2, icon: '📰', name: 'Revue de presse', desc: 'Articles, petites annonces, palmarès.', target: 'list:press_review', where: 'Listes → Revue de presse · et aussi : Petites annonces, Palmarès', rec: 'PNNPRPPRPPN', isNew: true, words: 'presse journal article annonce palmarès gazette'},
        {k: 'creations', th: 'creer', g: 2, icon: '🎨', name: 'Créations', desc: 'Œuvres et carrières de la famille, par domaine.', target: 'list:creations_all', where: 'Listes → Créations et carrières', rec: 'PNNPRNPPPNP', isNew: true, words: 'création créations œuvre oeuvre carrière artiste musique sport'},
        {k: 'objets', th: 'famille', g: 2, icon: '🏺', name: 'Objets et souvenirs', desc: 'Les objets de famille et les souvenirs racontés.', target: 'list:family_objects', where: 'Listes → Objets de famille · et aussi : Mémoire familiale', rec: 'PNNRPPPNRNN', isNew: true, words: 'objet objets souvenir souvenirs mémoire héritage meuble bijou'},
        {k: 'livres', th: 'creer', g: 2, icon: '📖', name: 'Livres', desc: 'Les livres de l’atelier de mise en page.', target: 'list:layout_books', where: 'Listes → Créer et raconter', rec: 'PPPPRPPPRPR', isNew: true, words: 'livre livres mise en page album imprimer'},
        {k: 'ou_chercher', th: 'recherche', g: 3, icon: '🌍', name: 'Où chercher ?', desc: 'Les bons sites pour la personne ouverte.', target: 'search:ou_chercher', where: 'Recherche → Type de recherche', rec: 'RNNPNNRNNRN', words: 'chercher site internet recherche'},
        {k: 'doublons', th: 'recherche', g: 3, icon: '🧩', name: 'Doublons', desc: 'Trouver et fusionner les fiches en double.', target: 'maint:duplicates', where: 'Réglages → Fusion de doublons', rec: 'PPPPPPRPPPN', words: 'doublon fusion double'},
        {k: 'controle', th: 'recherche', g: 3, icon: '✅', name: 'Contrôle de la base', desc: 'Dates impossibles, liens bizarres.', target: 'maint:controle', where: 'Réglages → Contrôle de la base', rec: 'PPPPPPRPPPN', words: 'contrôle erreur date lien'},
        {k: 'nom', th: 'famille', g: 3, icon: '🔤', name: 'Le nom étudié', desc: 'Les porteurs d’un nom, ses variantes.', target: 'stat:surnames', where: 'Graphiques → statistique des noms', rec: 'PNNNNNYNNNN', words: 'nom patronyme variante porteur'},
        {k: 'entreprise', th: 'recherche', g: 3, icon: '🏭', name: 'L’entreprise', desc: 'Employeurs, salariés, membres.', target: 'list:employers', where: 'Listes → Employeurs', rec: 'PNNPNPNYNNN', words: 'entreprise employeur salarié association'},
        {k: 'outil_transcription', th: 'archives', g: 3, icon: '📜', name: 'Atelier de transcription', desc: 'Lire et recopier un acte ancien, repérer les noms.', target: 'tool:transcription', where: 'Listes → Outils de modification', rec: 'RRRRPRRPPRN', words: 'transcription acte lire recopier htr écriture'},
        {k: 'outil_retouche', th: 'creer', g: 3, icon: '🎚️', name: 'Retouche des photos', desc: 'Recadrer, éclaircir, redresser une photo.', target: 'tool:retouche', where: 'Listes → Outils de modification', rec: 'RPPPRPPPRPR', words: 'retouche photo recadrer éclaircir'},
        {k: 'outil_restaurer', th: 'creer', g: 3, icon: '🧭', name: 'Restaurer une vieille photo', desc: 'Taches, rayures, couleurs passées.', target: 'tool:restaurer', where: 'Listes → Outils de modification', rec: 'RPPPRPPPRPP', words: 'restaurer vieille photo tache rayure'},
        {k: 'outil_montage', th: 'creer', g: 3, icon: '🎬', name: 'Montage vidéo', desc: 'Un petit film avec tes photos et vidéos.', target: 'tool:montage', where: 'Listes → Outils de modification', rec: 'PPPPRPPPRPP', words: 'montage vidéo film'},
        {k: 'outil_son', th: 'creer', g: 3, icon: '🎧', name: 'Son (nouveau projet)', desc: 'Enregistrer et monter un témoignage.', target: 'tool:son', where: 'Listes → Outils de modification', rec: 'PPPPPPPPRPP', words: 'son audio témoignage enregistrer'},
        {k: 'outil_dessin', th: 'creer', g: 3, icon: '✒️', name: 'Dessin vectoriel', desc: 'Dessiner un plan, un blason, une affiche.', target: 'tool:dessin', where: 'Listes → Outils de modification', rec: 'PPPRRPPPPPY', words: 'dessin vectoriel plan blason'},
        {k: 'outil_miseenpage', th: 'creer', g: 3, icon: '📐', name: 'Atelier de mise en page (livres)', desc: 'Un livre de famille, page par page.', target: 'tool:miseenpage', where: 'Listes → Outils de modification', rec: 'RRPPRPRPRPR', words: 'livre mise en page album'},
        {k: 'outil_diaporama', th: 'creer', g: 3, icon: '🎞️', name: 'Présentation et diaporama', desc: 'Montrer ta recherche en grand.', target: 'tool:diaporama', where: 'Listes → Outils de modification', rec: 'PPPPRPPPRPR', words: 'diaporama présentation'},
        {k: 'outil_fairepart', th: 'creer', g: 3, icon: '📰', name: 'Faire-part et affiches', desc: 'Une cousinade, un anniversaire, une affiche.', target: 'tool:fairepart', where: 'Listes → Outils de modification', rec: 'PPPPPPPPRPR', words: 'faire-part affiche cousinade invitation'},
        {k: 'outil_sceaux', th: 'archives', g: 3, icon: '🔤', name: 'Signatures et sceaux', desc: 'Les signatures relevées dans les actes.', target: 'tool:sceaux', where: 'Listes → Outils de modification', rec: 'PPPPPRPPPPN', words: 'signature sceau'},
        {k: 'outil_arbre', th: 'creer', g: 3, icon: '🌳', name: 'Arbre décoratif', desc: 'Un bel arbre à imprimer ou offrir.', target: 'tool:arbre', where: 'Listes → Outils de modification', rec: 'RRPPPPRPRPN', words: 'arbre décoratif imprimer offrir'},
        {k: 'outil_assembler', th: 'creer', g: 3, icon: '🧷', name: 'Assembler des photos', desc: 'Coller plusieurs photos d’un registre en une.', target: 'tool:assembler', where: 'Listes → Outils de modification', rec: 'PPPPPRPPPPN', words: 'assembler coller photos registre'},
    ];
    const GROUPS = {1: ['Des parties de l’app, cachées au départ', 'Elles existent déjà : cocher les montre dans le menu.'], 2: ['Un raccourci vers une liste', 'Il devient un « onglet à soi » (Éditeur d’onglets).'], 3: ['Un raccourci vers un outil', '']};
    /* 🗂 « Ranger la fenêtre » (maquette onglets-proposer.html) : les thèmes (champ th de chaque entrée), dans l'ordre des puces */
    const THEMES = [['famille', '👥', 'Famille'], ['lieux', '📍', 'Lieux'], ['archives', '🏛', 'Archives'], ['recherche', '🔎', 'Recherche'], ['histoire', '📜', 'Histoire'], ['creer', '🛠', 'Créer'], ['loisirs', '🎲', 'Loisirs'], ['animaux', '🐾', 'Animaux']];
    const SORTS = [['theme', 'Par thème', '✓ on trouve vite · ✗ plus long'], ['az', 'De A à Z', '✓ simple · ✗ mélange les sujets'], ['rec', 'Conseillés d’abord', '✓ pour toi en premier · ✗ les autres plus bas'], ['menu', 'Ceux du menu d’abord', '✓ voir ce qu’on a · ✗ les nouveaux plus bas']];
    const VIEWS = [['cards', 'En cartes avec la phrase', '✓ on comprend chaque onglet · ✗ long'], ['compact', 'En liste serrée, une ligne chacun', '✓ tout tient sur un écran · ✗ sans explication']];
    const WIN_KEY = 'genealogie-onglets-fenetre', RG_KEY = 'genealogie-onglets-rangement'; // 'old' | 'new' | absente · {th, fold, sort, view, hidden, showHidden, asked}
    const WINS = [['old', 'Garder comme aujourd’hui', '✓ rien ne change, on retrouve tout à sa place · ✗ longue avec beaucoup d’onglets'], ['new', 'La nouvelle fenêtre rangée', '✓ thèmes, groupes pliés, tri, masquer · ✗ il faut prendre l’habitude']];
    /** les préférences de rangement, nettoyées (une valeur inconnue reprend sa valeur de départ) */
    function cleanRg(v) {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, ths = THEMES.map(t => t[0]), ks = new Set(CATALOG.map(c => c.k));
        const fold = {}; if (o.fold && typeof o.fold === 'object') Object.entries(o.fold).forEach(([k, x]) => { if (ths.includes(k)) fold[k] = x ? 1 : 0; });
        return {th: ths.includes(o.th) ? o.th : '', fold, sort: SORTS.some(x => x[0] === o.sort) ? o.sort : 'theme', view: o.view === 'compact' ? 'compact' : 'cards',
            hidden: Array.isArray(o.hidden) ? [...new Set(o.hidden.filter(k => ks.has(k)))] : [], showHidden: !!o.showHidden, asked: Math.max(0, Math.min(9, Number(o.asked) || 0))};
    }
    /** la fenêtre à montrer quand la clé est absente : l'ancienne si la base sert déjà (ou après 3 ouvertures sans réponse), la nouvelle pour une nouvelle installation */
    const defaultWin = (used, asked) => (used || asked >= 3 ? 'old' : 'new');
    const FLAGGED = ['animaux', 'suivi', 'documents', 'catalogue', 'tresors', 'successoral', 'fiches', 'paniers', 'donnees', 'diagrammes', 'adn', 'jeu', 'recueils', 'villages', 'depouillements', 'agenda', 'calendrier', 'musique']; // cachés au départ tant que leur repère n'est pas posé (app.js, menuHiddenKeys)
    /** pour les usages allumés : 'shown' (déjà montré par l'usage), 'rec' (conseillé), 'ok' (possible), 'off' (absent du catalogue) */
    function status(item, usages) {
        const set = (Array.isArray(usages) && usages.length ? usages : ['genealogie']).map(u => USAGE_ORDER.indexOf(u)).filter(i => i >= 0);
        const marks = set.map(i => item.rec[i] || 'P');
        if (!marks.length) return 'ok';
        if (marks.includes('Y')) return 'shown';
        if (marks.includes('R')) return 'rec';
        if (marks.every(m => m === 'N')) return 'off';
        return 'ok';
    }
    const idOf = item => 'ct_add' + item.k.replace(/[^a-z0-9]/g, '').slice(0, 18);
    const slug = s => String(s || '').toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');
    /** la recherche du catalogue : nom, description, mots-clés (sans accents) */
    const matches = (item, q, tr = s => s) => { const w = slug(q).trim(); if (!w) return true; const hay = slug([tr(item.name), tr(item.desc), item.name, item.desc, item.words].join(' ')); return w.split(/\s+/).every(x => hay.includes(x)); };

    function mount(win) {
        const doc = win.document;
        const A = () => win.LCNDA_APP, UI = () => win.LCNDA_UI;
        const ext = win.LCNDA_EXT = win.LCNDA_EXT || {};
        const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
        const i18n = (s, v) => (win.LCNDA_I18N ? win.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
        const ls = {get(k, d) { try { const v = JSON.parse(win.localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } }, raw(k) { try { return win.localStorage.getItem(k); } catch (_) { return null; } },
            put(k, v) { try { if (v == null) win.localStorage.removeItem(k); else win.localStorage.setItem(k, v); } catch (_) {} }};
        const kiosk = () => doc.body?.classList.contains('is-kiosk');
        /** une entrée dont l'écran vient d'un autre fichier (need : 'podcasts.openLibrary'…) : cachée tant qu'il n'est pas chargé */
        const ready = item => !item.need || !!String(item.need).split('.').reduce((o, k) => (o == null ? o : o[k]), ext);
        const rg = () => cleanRg(ls.get(RG_KEY, null));
        const putRg = patch => ls.put(RG_KEY, JSON.stringify({...rg(), ...patch}));
        const winKey = () => { const v = ls.raw(WIN_KEY); return v === 'old' || v === 'new' ? v : ''; };
        /** la base sert déjà : des onglets réglés à la main, ou un usage choisi ailleurs que sur l'écran de premier lancement de cet ordinateur */
        const baseUsed = () => ownTabs().length > 0 || ['genealogie-menu-order', 'genealogie-menu-added', 'genealogie-menu-icons', 'genealogie-menu-names'].some(k => ls.raw(k) != null)
            || (ls.raw('genealogie-usage') != null && ls.raw('lcnda-premier-choice') == null);
        const simple = () => doc.documentElement.classList.contains('ms-open');
        const usages = () => { const c = ls.get('genealogie-usage', null); return Array.isArray(c?.usages) && c.usages.length ? c.usages : ['genealogie']; };
        const plusOn = () => ls.raw('genealogie-menu-plus') !== '0';
        const ownTabs = () => (A()?.customTabs ? A().customTabs() : ls.get('genealogie-custom-tabs', []) || []);
        const nav = () => doc.querySelector('.main-nav');
        const hiddenKeys = () => (A()?.menuHiddenKeys ? A().menuHiddenKeys() : ls.get('genealogie-menu-hidden', []) || []);
        const ownLast = () => (A()?.menuOwnLast ? A().menuOwnLast() : ls.raw('genealogie-menu-own-last') !== '0');
        /** mes raccourcis qui ne sont pas dans le catalogue (ajoutés par « Une autre liste… », l'Éditeur d'onglets…) : g = 2 (listes) ou 3 (outils) */
        const isListTarget = t => /^(list|mylist|village):/.test(String(t || ''));
        const extraOwn = g => ownTabs().filter(t => t.kind === 'screen' && t.target && !CATALOG.some(c => c.target === t.target) && (g === 2) === isListTarget(t.target));
        /** l'onglet est-il dans le menu ? (une partie de l'app montrée, ou un onglet à soi visible vers le même écran) */
        const inMenu = item => item.module ? !!nav()?.querySelector(`.nav-item[data-module="${item.module}"]:not([data-board])`) && !hiddenKeys().includes(item.module)
            : ownTabs().some(t => t.kind === 'screen' && t.target === item.target && !t.hidden);
        const SNAP = ['genealogie-menu-hidden', 'genealogie-menu-order', 'genealogie-custom-tabs', 'genealogie-menu-added', ...FLAGGED.map(k => `genealogie-menu-${k}`)];
        const snapshot = () => Object.fromEntries(SNAP.map(k => [k, ls.raw(k)]));
        const restore = snap => { Object.entries(snap).forEach(([k, v]) => ls.put(k, v)); A()?.applyMenuOrder?.(); paintPlus(); };
        /** ↶ d'un geste sur les onglets : seulement lui ; les onglets faits, rangés ou cachés depuis restent (UI.undoOnlyRaw, app-ui.js) */
        const back = (snap, done = () => refreshDialog()) => { const later = snapshot(); return () => { const now = snapshot(); restore(Object.fromEntries(Object.entries(snap).map(([k, v]) => [k, window.LCNDA_UI.undoOnlyRaw(now[k], later[k], v)]))); done(); }; };
        /** l'ordre actuel du menu (tous les onglets, cachés compris), tel que dessiné */
        const domOrder = () => [...(nav()?.querySelectorAll('.nav-item[data-module]:not([data-board]), .nav-custom-tab[data-board]') || [])].map(b => b.dataset.board || b.dataset.module).filter((k, i, l) => k && l.indexOf(k) === i);
        const menuKeys = () => (A()?.orderedMenuKeys ? A().orderedMenuKeys() : domOrder());
        /** un onglet ajouté arrive à la fin, avant Réglages ; une partie de l'app, avant mes onglets du bout (« Mettre mes onglets à la fin du menu ») */
        const toEnd = key => {
            const own = new Set(ownTabs().map(t => t.id)), o = menuKeys().filter(k => k !== key), m = o.indexOf('maintenance');
            let at = m < 0 ? o.length : m;
            if (!own.has(key) && ownLast()) while (at > 0 && own.has(o[at - 1])) at--;
            o.splice(at, 0, key); ls.put('genealogie-menu-order', JSON.stringify(o)); A()?.applyMenuOrder?.();
        };
        /** 📈 un onglet qui va à côté d'un autre (Diagrammes après Graphiques), pas à la fin */
        const toAfter = (key, after) => { const o = menuKeys().filter(k => k !== key), i = o.indexOf(after); if (i < 0) return toEnd(key); o.splice(i + 1, 0, key); ls.put('genealogie-menu-order', JSON.stringify(o)); A()?.applyMenuOrder?.(); };
        /** ⤓ mes onglets regroupés à la fin (avant Réglages s'il est dernier), dans l'ordre où ils sont */
        const ownGrouped = order => { const own = new Set(ownTabs().map(t => t.id)), mine = order.filter(k => own.has(k)), rest = order.filter(k => !own.has(k)), m = rest.indexOf('maintenance'); rest.splice(m >= 0 && m === rest.length - 1 ? m : rest.length, 0, ...mine); return rest; };
        const label = item => `${item.icon} ${i18n(item.name)}`;
        function setShown(item, on) {
            const snap = snapshot();
            let added = ls.get('genealogie-menu-added', []); if (!Array.isArray(added)) added = [];
            if (item.module) {
                let hidden = ls.get('genealogie-menu-hidden', []); if (!Array.isArray(hidden)) hidden = [];
                hidden = on ? hidden.filter(k => k !== item.module) : [...new Set([...hidden, item.module])];
                ls.put('genealogie-menu-hidden', JSON.stringify(hidden));
                if (FLAGGED.includes(item.module)) ls.put(`genealogie-menu-${item.module}`, '1');
                added = on ? [...new Set([...added, item.module])] : added.filter(k => k !== item.module);
                ls.put('genealogie-menu-added', JSON.stringify(added));
                A()?.applyMenuOrder?.();
                if (on) { if (item.after) toAfter(item.module, item.after); else toEnd(item.module); }
            } else {
                const list = ownTabs().map(t => ({...t}));
                const same = list.filter(t => t.kind === 'screen' && t.target === item.target);
                let id;
                if (on) {
                    const cur = same.find(t => t.id === idOf(item)) || same[0];
                    if (cur) { cur.hidden = false; id = cur.id; }
                    else { id = idOf(item); list.push({id, name: i18n(item.name), icon: item.icon, kind: 'screen', target: item.target, intro: i18n('Ajouté depuis « ＋ Ajouter un onglet ».'), hidden: false}); }
                } else same.forEach(t => { t.hidden = true; }); // caché, pas effacé : on le retrouve coché ici
                if (A()?.saveCustomTabs) A().saveCustomTabs(list); else ls.put('genealogie-custom-tabs', JSON.stringify(list));
                if (on) toEnd(id);
            }
            paintPlus();
            const msg = on ? i18n('✓ Onglet « {name} » ajouté', {name: label(item)}) : i18n('Onglet « {name} » caché', {name: label(item)});
            if (A()?.undoToast) A().undoToast(msg, {undo: back(snap)});
        }
        /** un de mes raccourcis hors catalogue : caché / remontré (rien n'est effacé) */
        function setOwnShown(id, on) {
            const snap = snapshot(), list = ownTabs().map(t => ({...t})), t = list.find(x => x.id === id); if (!t) return;
            t.hidden = !on;
            if (A()?.saveCustomTabs) A().saveCustomTabs(list); else ls.put('genealogie-custom-tabs', JSON.stringify(list));
            if (on) toEnd(id);
            paintPlus();
            const name = `${t.icon || ''} ${t.name || ''}`.trim();
            A()?.undoToast?.(on ? i18n('✓ Onglet « {name} » ajouté', {name}) : i18n('Onglet « {name} » caché', {name}), {undo: back(snap)});
        }
        /** ＋ Une autre liste… / ＋ Un autre outil… : le menu de choix des raccourcis (recherche mêlée), réduit aux listes ou aux outils */
        const tabIdFor = target => { let h = 5381; for (const ch of String(target)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return 'ct_p' + h.toString(36) + String(target).length.toString(36); };
        const splitIcon = s => { const m = String(s || '').match(/^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)\s+(.+)$/u); return m ? [m[1], m[2]] : ['', String(s || '')]; };
        async function addMore(kind) {
            const sc = ext.shortcuts; if (!sc?.chooseTargets) { A()?.toast?.(i18n('La fenêtre n’est pas encore prête. Réessaie dans un instant.'), 'error'); return; }
            const lists = kind === 'list';
            const got = await sc.chooseTargets({eyebrow: i18n('MENU'), title: lists ? i18n('＋ Une liste dans le menu') : i18n('＋ Un outil dans le menu'), submitLabel: i18n('Ajouter au menu'),
                intro: lists ? i18n('Choisis une ou plusieurs listes : chacune devient un onglet au bout du menu.') : i18n('Choisis un ou plusieurs outils (un graphique, une page des Réglages, la retouche des photos…) : chacun devient un onglet au bout du menu.'),
                only: r => lists ? /^list:/.test(r.target) : /^(graph|stat|maint|tool):/.test(r.target)});
            if (!got?.length) return;
            const snap = snapshot(), list = ownTabs().map(t => ({...t})), names = [], ids = [];
            got.forEach(l => {
                const same = list.find(t => t.kind === 'screen' && t.target === l.target);
                if (same) { same.hidden = false; ids.push(same.id); names.push(`${same.icon || ''} ${same.name || ''}`.trim()); return; }
                const d = sc.describe ? sc.describe(l.target) : {}, [ic, base] = splitIcon(l.name || d.label || l.target);
                const id = tabIdFor(l.target), icon = ic || d.icon || (lists ? '📋' : '🛠️');
                list.push({id, name: base.slice(0, 60), icon, kind: 'screen', target: l.target, intro: i18n('Ajouté depuis « ＋ Ajouter un onglet ».'), hidden: false});
                ids.push(id); names.push(`${icon} ${base}`.trim());
            });
            if (A()?.saveCustomTabs) A().saveCustomTabs(list); else ls.put('genealogie-custom-tabs', JSON.stringify(list));
            ids.forEach(toEnd);
            paintPlus(); refreshDialog();
            const msg = names.length === 1 ? i18n('✓ Onglet « {name} » ajouté', {name: names[0]}) : i18n('✓ Onglets ajoutés au menu : {names}', {names: names.join(', ')});
            A()?.undoToast?.(msg, {undo: back(snap)});
        }
        /** 👁 l'onglet est-il montré dans le menu ? (Réglages y reste toujours ; même règle que app.js, applyMenuOrder) */
        const keyShown = key => key === 'maintenance' || (!hiddenKeys().includes(key) && !ownTabs().find(t => t.id === key)?.hidden);
        /** 👁 « Montré » dans ⠿ Ordre du menu : le même réglage que Réglages → Menus (genealogie-menu-hidden, ou « caché » d'un onglet à soi), avec ↶ Annuler ;
         *  au moins un onglet (en plus de Réglages) reste dans le menu ; rien en mode consultation */
        function setKeyShown(key, on) {
            if (kiosk() || key === 'maintenance') return false;
            if (!on && !menuKeys().some(k => k !== key && k !== 'maintenance' && navButton(k) && keyShown(k))) { A()?.toast?.(i18n('Il faut garder au moins un onglet dans le menu.'), 'error'); return false; }
            const snap = snapshot(), mine = ownTabs().map(t => ({...t})), t = mine.find(x => x.id === key);
            if (t) { t.hidden = !on; if (A()?.saveCustomTabs) A().saveCustomTabs(mine); else ls.put('genealogie-custom-tabs', JSON.stringify(mine)); }
            if (!t || !on) { // un onglet à soi remontré sort aussi de la liste des cachés (Réglages → Menus l'y met)
                let hidden = ls.get('genealogie-menu-hidden', null); if (!Array.isArray(hidden)) hidden = hiddenKeys();
                hidden = on ? hidden.filter(k => k !== key) : [...new Set([...hidden, key])];
                ls.put('genealogie-menu-hidden', JSON.stringify(hidden));
            } else { const hidden = ls.get('genealogie-menu-hidden', []); if (Array.isArray(hidden) && hidden.includes(key)) ls.put('genealogie-menu-hidden', JSON.stringify(hidden.filter(k => k !== key))); }
            if (FLAGGED.includes(key)) ls.put(`genealogie-menu-${key}`, '1');
            A()?.applyMenuOrder?.(); paintPlus(); orderChanged = true;
            const b = navButton(key), name = b ? [...b.childNodes].filter(x => !(x.nodeType === 1 && x.tagName === 'SPAN')).map(x => x.textContent).join('').trim() : key;
            A()?.undoToast?.(on ? i18n('Onglet « {name} » remis dans le menu', {name}) : i18n('Onglet « {name} » caché', {name}), {undo: back(snap)});
            return true;
        }
        /** ⠿ l'ordre du menu changé dans la fenêtre : les onglets cachés gardent leur place */
        let orderChanged = false;
        function saveOrder(list) {
            const vis = [...list.querySelectorAll('.order-row[data-order-key]')].map(r => r.dataset.orderKey), set = new Set(vis), full = menuKeys();
            let i = 0; const next = full.map(k => (set.has(k) ? vis[i++] : k));
            if (next.join('|') === full.join('|')) return;
            const snap = snapshot();
            ls.put('genealogie-menu-order', JSON.stringify(next)); A()?.applyMenuOrder?.(); paintPlus(); orderChanged = true;
            list.querySelectorAll('.order-row .order-number').forEach((n, j) => { n.textContent = String(j + 1).padStart(2, '0'); });
            A()?.undoToast?.(i18n('Ordre du menu changé'), {undo: back(snap)});
        }

        /* ── la fenêtre « ＋ Ajouter un onglet » ── */
        let dlgState = {filter: 'all', q: ''};
        let refreshDialog = () => {};
        const usageName = () => { const list = ext.premierLancement?.usages?.() || []; return usages().map(k => { const u = list.find(x => x.k === k); return u ? `${u.ic} ${i18n(u.short)}` : k; }).join(' · '); };
        function cardHtml(item, st, o = null) {
            const on = inMenu(item);
            const tags = [st === 'rec' ? `<span class="tp-tag is-rec">${esc(i18n('conseillé pour toi'))}</span>` : '', st === 'shown' ? `<span class="tp-tag is-shown">${esc(i18n('montré par ton usage'))}</span>` : '', item.pro ? `<span class="tp-tag is-pro">${esc(i18n('métier'))}</span>` : '', item.isNew ? `<span class="tp-tag is-new">${esc(i18n('nouveau'))}</span>` : ''].join('');
            return `<label class="tp-card${on ? ' is-on' : ''}" data-tp-card="${esc(item.k)}"><input type="checkbox" data-tp-item="${esc(item.k)}" ${on ? 'checked' : ''}><span class="tp-ico" aria-hidden="true">${item.icon}</span><span class="tp-txt"><b>${esc(i18n(item.name))}</b><small>${esc(i18n(item.desc))}</small>${item.where ? `<small class="tp-where">${esc(i18n(item.where))}</small>` : ''}${tags ? `<span class="tp-tags">${tags}</span>` : ''}</span>${o ? `<button type="button" class="tp-hide${o.hidden ? ' is-hidden' : ''}" data-tp-hide="${esc(item.k)}" title="${esc(o.hidden ? i18n('Le proposer de nouveau') : i18n('Ne plus me le proposer'))}" aria-label="${esc(o.hidden ? i18n('Le proposer de nouveau') : i18n('Ne plus me le proposer'))} : ${esc(i18n(item.name))}">${o.hidden ? '↺' : '👁'}</button>` : ''}</label>`;
        }
        function ownCardHtml(t) {
            const on = !t.hidden, d = ext.shortcuts?.describe ? ext.shortcuts.describe(t.target) : null;
            return `<label class="tp-card is-own${on ? ' is-on' : ''}" data-tp-own-card="${esc(t.id)}"><input type="checkbox" data-tp-own="${esc(t.id)}" ${on ? 'checked' : ''}><span class="tp-ico" aria-hidden="true">${esc(t.icon || '🗂️')}</span><span class="tp-txt"><b>${esc(t.name || i18n('Mon onglet'))}</b>${d?.what ? `<small class="tp-where">${esc(i18n(d.what))}</small>` : ''}<span class="tp-tags"><span class="tp-tag is-own">${esc(i18n('mon onglet'))}</span></span></span></label>`;
        }
        /** ⠿ Ordre du menu : les onglets montrés, dans l'ordre du menu */
        function navButton(key) { const n = nav(); if (!n) return null; return /^ct_/.test(key) ? n.querySelector(`.nav-custom-tab[data-board="${key}"]`) : n.querySelector(`.nav-item[data-module="${key}"]:not([data-board])`); }
        /* 🙂 l'émoji de chaque onglet, réglé ici (même réglage que Réglages → Menus : genealogie-menu-icons) */
        const EMOJI_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[\uFE0F\u200D\u20E3]|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator})*)\s*/u;
        const stripIcon = t => String(t || '').replace(EMOJI_RE, '').trim();
        const iconOf = t => (String(t || '').match(EMOJI_RE) || [])[1] || '';
        const iconsMap = () => { const o = ls.get('genealogie-menu-icons', {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
        const iconBtn = (k, txt) => { const ic = iconOf(txt); return `<button type="button" class="tp-icon-btn${ic ? '' : ' is-empty'}" data-tp-icon="${esc(k)}" title="${esc(i18n('Changer l’émoji de l’onglet'))}" aria-label="${esc(i18n('Émoji de l’onglet « {n} »', {n: stripIcon(txt) || k}))}">${ic ? esc(ic) : '＋🙂'}</button>`; };
        function setIcon(k, v) {
            const snap = Object.fromEntries(['genealogie-menu-icons'].map(x => [x, ls.raw(x)])), o = iconsMap();
            if (v === null) delete o[k]; else o[k] = String(v).replace(/[<>&"'`\s]/g, '').slice(0, 48);
            ls.put('genealogie-menu-icons', Object.keys(o).length ? JSON.stringify(o) : null);
            A()?.applyMenuOrder?.(); A()?.renderSidebar?.(); paintPlus(); orderChanged = true; refreshDialog();
            A()?.undoToast?.(i18n('Émoji de l’onglet changé'), {undo: () => { Object.entries(snap).forEach(([x, val]) => ls.put(x, val)); A()?.applyMenuOrder?.(); A()?.renderSidebar?.(); paintPlus(); refreshDialog(); }});
        }
        function openIconMenu(btn) {
            const k = btn.dataset.tpIcon, has = Object.prototype.hasOwnProperty.call(iconsMap(), k);
            const pick = () => { const run = v => { if (v != null) setIcon(k, v); }; if (UI()?.pickEmojiGrid) UI().pickEmojiGrid(btn, run, {title: i18n('Émoji de l’onglet')}); else if (win.LCNDA_EXT?.pickEmoji) win.LCNDA_EXT.pickEmoji(btn, run); };
            if (!UI()?.menuAt) return pick();
            UI().menuAt(btn, [{icon: '🙂', label: i18n('Choisir un émoji…'), run: pick}, {icon: '∅', label: i18n('Sans émoji'), run: () => setIcon(k, '')}, {icon: '↺', label: i18n('L’émoji d’origine'), disabled: !has, run: () => setIcon(k, null)}], {title: i18n('Émoji de l’onglet')});
        }
        function orderHtml() {
            const own = new Set(ownTabs().map(t => t.id));
            // 👁 tous les onglets du menu, cachés compris (grisés) : la case « Montré » est la même que dans Réglages → Menus
            const rows = menuKeys().map(k => [k, navButton(k)]).filter(([, b]) => b);
            const shownKeys = rows.filter(([k]) => keyShown(k)).map(([k]) => k), grouped = ownGrouped(menuKeys()).filter(k => shownKeys.includes(k)).join('|') === shownKeys.join('|');
            let n = 0;
            return `<p class="ui-hint">${esc(i18n('Glisse ⠿ pour changer l’ordre des onglets du menu, ou prends ⠿ au clavier (Tab) puis Alt + ↑ / ↓. C’est le même ordre que dans Réglages → Menus.'))}</p>
                <p class="ui-hint">${esc(i18n('La case à droite : décochée, l’onglet est caché (pas effacé) ; cochée, il revient. C’est la même case que dans Réglages → Menus ; Réglages reste toujours dans le menu.'))}</p>
                <div class="order-list tp-order" data-tp-order>${rows.map(([k, b]) => { const txt = [...b.childNodes].filter(x => !(x.nodeType === 1 && x.tagName === 'SPAN')).map(x => x.textContent).join('').trim(), on = keyShown(k), fixed = k === 'maintenance';
                    return `<div class="order-row has-visibility${own.has(k) ? ' is-own' : ''}${on ? '' : ' is-hidden'}" data-order-key="${esc(k)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(++n).padStart(2, '0')}</span>${iconBtn(k, txt)}<b>${esc(stripIcon(txt) || k)}</b>${own.has(k) ? `<span class="tp-tag is-own">${esc(i18n('mon onglet'))}</span>` : ''}<label class="order-visible tp-vis" title="${esc(fixed ? i18n('Toujours visible') : i18n('Afficher dans le menu'))}"><input type="checkbox" data-tp-vis="${esc(k)}" ${on ? 'checked' : ''} ${fixed ? 'disabled' : ''} aria-label="${esc(i18n('Afficher « {name} » dans le menu', {name: txt || k}))}"></label></div>`; }).join('')}</div>
                <label class="checkbox-line tp-own-last"><input type="checkbox" data-tp-own-last ${ownLast() ? 'checked' : ''}> ${esc(i18n('Mettre mes onglets à la fin du menu'))}</label>
                <p class="ui-hint">${esc(i18n('Un onglet que tu crées arrive au bout du menu ; l’ordre que tu as déjà réglé ne bouge pas.'))}</p>
                ${own.size && !grouped ? `<p><button type="button" class="button small secondary" data-tp-own-group>${esc(i18n('↓ Regrouper mes onglets à la fin'))}</button></p>` : ''}`;
        }
        function bodyHtml() {
            const u = usages(), all = CATALOG.filter(ready).map(item => ({item, st: status(item, u)})).filter(x => x.st !== 'off');
            const f = dlgState.filter, q = dlgState.q;
            // mes raccourcis hors catalogue : regroupés à la fin de leur groupe (2 · listes, 3 · outils)
            const ownMatch = t => { const w = slug(q).trim(); return !w || w.split(/\s+/).every(x => slug(`${t.name} ${t.target}`).includes(x)); };
            const own = {2: extraOwn(2), 3: extraOwn(3)};
            const ownPick = g => (f === 'rec' ? [] : own[g].filter(t => ownMatch(t) && (f !== 'menu' || !t.hidden)));
            const rec = all.filter(x => x.st === 'rec'), shown = all.filter(x => inMenu(x.item)), ownOn = [...own[2], ...own[3]].filter(t => !t.hidden).length;
            const pick = all.filter(x => matches(x.item, q, i18n) && (f === 'rec' ? x.st === 'rec' : f === 'menu' ? inMenu(x.item) : true));
            const phone = win.matchMedia?.('(max-width: 640px)').matches;
            const more = g => (f === 'all' && g > 1 ? `<p class="tp-more"><button type="button" class="button small secondary" data-tp-more="${g === 2 ? 'list' : 'tool'}">${esc(g === 2 ? i18n('＋ Une autre liste…') : i18n('＋ Un autre outil…'))}</button></p>` : '');
            let groups;
            if (f === 'order') groups = orderHtml();
            else if (dlgState.mode === 'new') groups = newHtml(all, pick, [...ownPick(2), ...ownPick(3)], more);
            else if (phone && f === 'all' && !q) {
                const r = pick.filter(x => x.st === 'rec'), rest = pick.filter(x => x.st !== 'rec');
                groups = `${r.length ? `<section class="tp-group"><h4>${esc(i18n('Conseillés pour toi'))}</h4><div class="tp-cards">${r.map(x => cardHtml(x.item, x.st)).join('')}</div></section>` : ''}<details class="tp-group tp-rest"><summary>${esc(i18n('Tout le reste ▾'))}</summary><div class="tp-cards">${rest.map(x => cardHtml(x.item, x.st)).join('')}${[...ownPick(2), ...ownPick(3)].map(ownCardHtml).join('')}</div>${more(2)}${more(3)}</details>`;
            } else groups = [1, 2, 3].map(g => { const xs = pick.filter(x => x.item.g === g), mine = g > 1 ? ownPick(g) : []; return xs.length || mine.length || (f === 'all' && g > 1) ? `<section class="tp-group" data-tp-group="${g}"><h4>${esc(`${g} · ${i18n(GROUPS[g][0])}`)}</h4>${GROUPS[g][1] ? `<p class="ui-hint">${esc(i18n(GROUPS[g][1]))}</p>` : ''}<div class="tp-cards">${xs.map(x => cardHtml(x.item, x.st)).join('')}${mine.map(ownCardHtml).join('')}</div>${more(g)}</section>` : ''; }).join('');
            const sw = dlgState.mode === 'new' ? ['old', i18n('Revenir à l’ancienne fenêtre')] : ['new', i18n('Passer à la nouvelle fenêtre')]; // en haut, au même endroit dans les deux : un clic pour aller, un clic pour revenir
            return `${dlgState.ask ? askHtml() : ''}<div class="tp-top"><div><p class="tp-q">${esc(i18n('Qu’est-ce que tu veux avoir sous la main ?'))}</p>
                <p class="tp-usage">${esc(i18n('Ton usage : {u}', {u: usageName()}))} <button type="button" class="link-button" data-tp-usage>${esc(i18n('changer'))}</button></p></div>
                <button type="button" class="button small secondary tp-winswitch" data-tp-win="${sw[0]}">⇄ ${esc(sw[1])}</button></div>
                <label class="tp-search"${f === 'order' ? ' hidden' : ''}><span class="sr-only">${esc(i18n('Chercher un onglet'))}</span><input type="search" data-tp-q value="${esc(q)}" placeholder="${esc(i18n('🔍 Chercher un onglet… (courrier, acte, agenda)').replace(/^🔍\s*/u, ''))}" autocomplete="off"></label>
                <div class="segmented tp-filter" role="tablist">${[['all', i18n('Tous')], ['rec', i18n('Conseillés ({n})', {n: rec.length})], ['menu', i18n('Déjà dans le menu ({n})', {n: shown.length + ownOn})], ['order', i18n('⠿ Ordre du menu')]].map(([k, l]) => `<button type="button" role="tab" data-tp-filter="${k}" class="${f === k ? 'is-active' : ''}" aria-selected="${f === k}">${esc(l)}</button>`).join('')}</div>
                <div class="tp-list">${groups || `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(i18n('Aucun onglet ne correspond.'))}</span></p>`}</div>
                ${f === 'order' ? '' : `<p class="ui-hint">${esc(i18n('Une carte cochée = l’onglet est dans le menu. Cocher l’ajoute à la fin du menu ; décocher le cache (un raccourci est caché, pas effacé).'))}</p>`}
                <p class="tp-own"><button type="button" class="button small secondary" data-tp-newpage="web">${esc(i18n('🌐 Une page web (archives en ligne) et mes notes…'))}</button> <button type="button" class="button small secondary" data-tp-newpage="fiche">${esc(i18n('📒 Une Fiche comme onglet…'))}</button></p>
                <p><button type="button" class="button small secondary" data-tp-editor>${esc(i18n('↗ Faire un onglet à moi (Éditeur d’onglets)'))}</button></p>`;
        }
        /* ── 🗂 la nouvelle fenêtre rangée : puces de thèmes, groupes pliés, tri, cartes ou liste serrée, 👁 ne plus proposer ── */
        const radios = (name, list, cur) => list.map(([v, l, pc]) => `<label class="tp-radio"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''}> <span><b>${esc(i18n(l))}</b> <small class="muted">${esc(i18n(pc))}</small></span></label>`).join('');
        function askHtml() {
            return `<fieldset class="tp-ask" data-tp-ask><legend>${esc(i18n('🆕 La fenêtre peut maintenant se ranger par thèmes. Tu préfères ?'))}</legend>${radios('tp-win', WINS, '')}</fieldset>`;
        }
        const themeLabel = t => `${t[1]} ${i18n(t[2])}`;
        /** le groupe est-il plié ? choisi à la main, sinon ouvert seulement s'il a un onglet conseillé ; jamais plié pendant une recherche */
        const folded = (th, all) => { if (dlgState.q.trim()) return false; const R = rg(); return th in R.fold ? !!R.fold[th] : !all.some(x => x.item.th === th && x.st === 'rec'); };
        function newHtml(all, pick, mine, more) {
            const R = rg(), hid = new Set(R.hidden), nHid = all.filter(x => hid.has(x.item.k)).length;
            const xs = pick.filter(x => (!R.th || x.item.th === R.th) && (R.showHidden || !hid.has(x.item.k)));
            const card = x => cardHtml(x.item, x.st, {hidden: hid.has(x.item.k)});
            const chips = `<div class="tp-themes" role="group" aria-label="${esc(i18n('Thèmes'))}">${[['', '', 'Tous'], ...THEMES].map(t => `<button type="button" class="tp-chip" data-tp-th="${t[0]}" aria-pressed="${R.th === t[0]}">${esc(t[0] ? themeLabel(t) : i18n('Tous'))}</button>`).join('')}</div>`;
            const now = `${i18n((SORTS.find(x => x[0] === R.sort) || SORTS[0])[1])} · ${i18n(R.view === 'compact' ? 'En liste serrée' : 'En cartes')}`;
            const arrange = `<details class="tp-arrange"${dlgState.arrOpen ? ' open' : ''} data-tp-arrange><summary>${esc(i18n('⚙️ Ranger et afficher'))} <small class="muted">— ${esc(now)}</small></summary>
                <fieldset><legend>${esc(i18n('Ranger', {ctx: 'sort'}))}</legend>${radios('tp-sort', SORTS, R.sort)}</fieldset>
                <fieldset><legend>${esc(i18n('Afficher'))}</legend>${radios('tp-view', VIEWS, R.view)}</fieldset>
                <label class="checkbox-line"><input type="checkbox" data-tp-showhid ${R.showHidden ? 'checked' : ''}> ${esc(i18n('Montrer aussi ceux que j’ai masqués'))}${nHid ? ` (${nHid})` : ''}</label></details>`;
            let body;
            if (R.sort === 'theme') body = THEMES.filter(t => !R.th || t[0] === R.th).map(t => {
                const v = xs.filter(x => x.item.th === t[0]); if (!v.length) return '';
                const f = folded(t[0], all), on = v.filter(x => inMenu(x.item)).length;
                return `<section class="tp-group tp-tgroup" data-tp-tgroup="${t[0]}"><h4><button type="button" class="tp-fold" data-tp-fold="${t[0]}" aria-expanded="${!f}"><span aria-hidden="true">${f ? '▸' : '▾'}</span> ${esc(themeLabel(t))} <small class="tp-count">${esc(i18n('{a} / {b}', {a: on, b: v.length}))}</small></button></h4>${f ? '' : `<div class="tp-cards">${v.map(card).join('')}</div>`}</section>`;
            }).join('');
            else {
                const name = x => i18n(x.item.name), cmp = (a, b) => name(a).localeCompare(name(b), doc.documentElement.lang || 'fr');
                const key = x => (R.sort === 'rec' ? (x.st === 'rec' ? 0 : 1) : R.sort === 'menu' ? (inMenu(x.item) ? 0 : 1) : 0);
                const v = xs.slice().sort((a, b) => key(a) - key(b) || cmp(a, b));
                body = v.length ? `<section class="tp-group"><div class="tp-cards">${v.map(card).join('')}</div></section>` : '';
            }
            const own = R.th ? '' : mine.map(ownCardHtml).join('');
            if (!body) body = `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(i18n('Aucun onglet ne correspond.'))}</span></p>`;
            if (own) body += `<section class="tp-group"><h4>${esc(i18n('🗂 Mes autres raccourcis'))}</h4><div class="tp-cards">${own}</div></section>`;
            if (body && dlgState.filter === 'all') body += `${more(2)}${more(3)}`;
            return `${chips}${arrange}<div class="tp-new${R.view === 'compact' ? ' is-compact' : ''}">${body}</div>`;
        }
        function openCatalog() {
            if (kiosk() || simple()) return;
            // 🆕 la question « ancienne ou nouvelle fenêtre » : tant que la clé est absente, 3 ouvertures au plus ; sans réponse, rien ne change
            const R0 = rg(), key = winKey(), ask = !key && R0.asked < 3;
            const mode = key || defaultWin(baseUsed(), R0.asked);
            if (ask) putRg({asked: R0.asked + 1});
            dlgState = {filter: 'all', q: '', mode, ask, arrOpen: false};
            const open = ext.openDialog; if (!open) return;
            const d = open({eyebrow: i18n('MENU'), title: i18n('＋ Ajouter un onglet'), wide: true, submitLabel: 'Fermer', onSubmit: () => true, body: `<div class="tp-cat" data-tp-cat>${bodyHtml()}</div>`,
                onOpen: dlg => {
                    const box = dlg.querySelector('[data-tp-cat]');
                    orderChanged = false;
                    const bindOrder = () => { const list = box.querySelector('[data-tp-order]'); if (!list || list.dataset.bound) return; list.dataset.bound = '1'; A()?.setupDragOrder?.(list); list.addEventListener('dragend', () => setTimeout(() => saveOrder(list), 0)); };
                    refreshDialog = () => { if (!dlg.isConnected) return; const q = box.querySelector('[data-tp-q]'), had = doc.activeElement === q, pos = q?.selectionStart; box.innerHTML = bodyHtml(); bindOrder(); if (had) { const n = box.querySelector('[data-tp-q]'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } };
                    // Réglages → Menus ouvert derrière : redessiné à la fermeture, pour montrer le même ordre
                    dlg.addEventListener('close', () => { if (orderChanged && doc.getElementById('menu-order') && A()?.state?.module === 'maintenance') A().setModule('maintenance'); });
                    box.addEventListener('input', e => { if (e.target.matches('[data-tp-q]')) { dlgState.q = e.target.value; refreshDialog(); } dlg.dataset.dirty = ''; }); // tout s'applique tout de suite : rien à « enregistrer » en fermant
                    box.addEventListener('toggle', e => { if (e.target.matches?.('[data-tp-arrange]')) dlgState.arrOpen = e.target.open; }, true);
                    box.addEventListener('change', e => { dlg.dataset.dirty = '';
                        const t = e.target;
                        if (t.name === 'tp-win') { setWin(t.value); dlgState.ask = false; refreshDialog(); return; }
                        if (t.name === 'tp-sort' || t.name === 'tp-view') { putRg(t.name === 'tp-sort' ? {sort: t.value} : {view: t.value}); refreshDialog(); return; }
                        if (t.matches('[data-tp-showhid]')) { putRg({showHidden: t.checked}); refreshDialog(); return; }
                        const o = e.target.closest('[data-tp-own]'); if (o) { setOwnShown(o.dataset.tpOwn, o.checked); refreshDialog(); return; }
                        if (e.target.closest('[data-tp-own-last]')) { setOwnLast(e.target.checked); refreshDialog(); return; }
                        const v = e.target.closest('[data-tp-vis]'); if (v) { if (!setKeyShown(v.dataset.tpVis, v.checked)) v.checked = !v.checked; refreshDialog(); return; }
                        const c = e.target.closest('[data-tp-item]'); if (!c) return; const item = CATALOG.find(x => x.k === c.dataset.tpItem); if (item) { setShown(item, c.checked); refreshDialog(); } });
                    box.addEventListener('click', e => {
                        const f = e.target.closest('[data-tp-filter]'); if (f) { dlgState.filter = f.dataset.tpFilter; return refreshDialog(); }
                        const hb = e.target.closest('[data-tp-hide]'); if (hb) { e.preventDefault(); return setOffered(hb.dataset.tpHide, hb.classList.contains('is-hidden')); }
                        const th = e.target.closest('[data-tp-th]'); if (th) { putRg({th: th.dataset.tpTh}); return refreshDialog(); }
                        const fo = e.target.closest('[data-tp-fold]'); if (fo) { const k = fo.dataset.tpFold, all = CATALOG.filter(ready).map(item => ({item, st: status(item, usages())})); putRg({fold: {...rg().fold, [k]: folded(k, all) ? 0 : 1}}); return refreshDialog(); }
                        const sw = e.target.closest('button[data-tp-win]'); if (sw) { setWin(sw.dataset.tpWin); dlgState.ask = false; refreshDialog(); return box.querySelector('button[data-tp-win]')?.focus(); }
                        const ib = e.target.closest('[data-tp-icon]'); if (ib) { e.preventDefault(); return openIconMenu(ib); }
                        const mo = e.target.closest('[data-tp-more]'); if (mo) { addMore(mo.dataset.tpMore); return; }
                        if (e.target.closest('[data-tp-own-group]')) { const snap = snapshot(); ls.put('genealogie-menu-order', JSON.stringify(ownGrouped(menuKeys()))); A()?.applyMenuOrder?.(); paintPlus(); orderChanged = true; refreshDialog(); A()?.undoToast?.(i18n('Tes onglets sont regroupés à la fin du menu'), {undo: back(snap)}); return; }
                        const np = e.target.closest('[data-tp-newpage]'); if (np) { dlg.close(); return ext.tabsEditorStart ? ext.tabsEditorStart(np.dataset.tpNewpage) : null; } // 🌐 📒 heritage-tabs.js (audit §18)
                        if (e.target.closest('[data-tp-editor]')) { dlg.close(); return A()?.openCustomScreen ? A().openCustomScreen('maint:tabs_editor') : (A().state.maintenanceTab = 'tabs_editor', A().setModule('maintenance')); }
                        if (e.target.closest('[data-tp-usage]')) { dlg.close(); A().state.maintenanceTab = 'nav_menus'; A().setModule('maintenance'); setTimeout(() => doc.getElementById('lc-usage')?.scrollIntoView({block: 'start'}), 900); }
                    });
                }});
            return d;
        }
        /** 🆕 l'ancienne ou la nouvelle fenêtre (genealogie-onglets-fenetre), avec ↶ Annuler */
        function setWin(v, quiet = false) {
            if (v !== 'old' && v !== 'new') return;
            const prev = ls.raw(WIN_KEY); ls.put(WIN_KEY, v); dlgState.mode = v;
            doc.querySelectorAll('[data-tp-settings] input[name="tp-win-set"]').forEach(x => { x.checked = x.value === v; });
            if (!quiet) A()?.undoToast?.(v === 'new' ? i18n('La fenêtre « Ajouter un onglet » est rangée par thèmes') : i18n('La fenêtre « Ajouter un onglet » reste comme avant'), {undo: () => { ls.put(WIN_KEY, prev); dlgState.mode = winKey() || defaultWin(baseUsed(), rg().asked); doc.querySelectorAll('[data-tp-settings] input[name="tp-win-set"]').forEach(x => { x.checked = x.value === winKey(); }); refreshDialog(); }});
        }
        /** 👁 « Ne plus me le proposer » : l'onglet reste disponible (« Montrer aussi ceux que j'ai masqués »), ↶ Annuler */
        function setOffered(k, on) {
            const item = CATALOG.find(x => x.k === k); if (!item) return;
            const prev = rg().hidden, next = on ? prev.filter(x => x !== k) : [...new Set([...prev, k])];
            putRg({hidden: next}); refreshDialog();
            A()?.undoToast?.(on ? i18n('« {name} » est de nouveau proposé', {name: label(item)}) : i18n('« {name} » n’est plus proposé', {name: label(item)}), {undo: () => { putRg({hidden: prev}); refreshDialog(); }});
        }
        /** la case « Mettre mes onglets à la fin du menu » (fenêtre et Réglages → Menus), avec ↶ Annuler */
        function setOwnLast(on) {
            const prev = ls.raw('genealogie-menu-own-last');
            ls.put('genealogie-menu-own-last', on ? null : '0'); A()?.applyMenuOrder?.(); paintPlus();
            doc.querySelectorAll('[data-tp-own-last]').forEach(x => { x.checked = on; });
            A()?.undoToast?.(on ? i18n('Tes nouveaux onglets arrivent à la fin du menu') : i18n('Tes nouveaux onglets ne vont plus forcément à la fin du menu'), {undo: () => { ls.put('genealogie-menu-own-last', prev); A()?.applyMenuOrder?.(); paintPlus(); doc.querySelectorAll('[data-tp-own-last]').forEach(x => { x.checked = ownLast(); }); }});
        }

        /* ── le ＋ au bout du menu ── */
        function paintPlus() {
            const n = nav(); if (!n) return;
            let b = n.querySelector(':scope > .nav-add-tab');
            const show = plusOn() && !kiosk() && !simple() && win.GENEALOGY_READY !== false;
            if (!show) { b?.remove(); return; }
            if (!b) { b = doc.createElement('button'); b.type = 'button'; b.className = 'nav-add-tab'; b.dataset.tabPlus = ''; b.innerHTML = '<span aria-hidden="true">＋</span><b class="nav-add-txt"></b>'; }
            const t = i18n('Ajouter un onglet'); if (b.getAttribute('aria-label') !== t) { b.title = t; b.setAttribute('aria-label', t); b.querySelector('.nav-add-txt').textContent = i18n('＋ Ajouter un onglet').replace(/^＋\s*/, ''); }
            if (n.lastElementChild !== b) n.appendChild(b); // toujours le dernier (applyMenuOrder range les autres)
        }
        /* ── Réglages → Menus : le bouton, la case « Montrer le ＋ », « Retirer » sur les raccourcis ── */
        function paintSettings() {
            const list = doc.getElementById('menu-order'); if (!list) return;
            const panel = list.closest('section') || list.parentElement;
            if (!panel.querySelector('[data-tp-settings]')) {
                const bar = doc.createElement('div'); bar.className = 'tp-settings'; bar.dataset.tpSettings = '';
                bar.innerHTML = `<button type="button" class="button small" data-tab-plus>${esc(i18n('＋ Ajouter un onglet…'))}</button><label class="checkbox-line"><input type="checkbox" data-tp-plus-show ${plusOn() ? 'checked' : ''}> ${esc(i18n('Montrer le ＋ au bout du menu'))}</label><label class="checkbox-line"><input type="checkbox" data-tp-own-last ${ownLast() ? 'checked' : ''}> ${esc(i18n('Mettre mes onglets à la fin du menu'))}</label>`
                    + (kiosk() ? '' : `<details class="tp-adv"><summary>${esc(i18n('⚙️ Réglages avancés'))}</summary><fieldset class="tp-ask"><legend>${esc(i18n('La fenêtre « Ajouter un onglet »'))}</legend>${WINS.map(([v, l, pc]) => `<label class="tp-radio"><input type="radio" name="tp-win-set" value="${v}" ${(winKey() || defaultWin(baseUsed(), rg().asked)) === v ? 'checked' : ''}> <span><b>${esc(i18n(l))}</b> <small class="muted">${esc(i18n(pc))}</small></span></label>`).join('')}</fieldset></details>`);
                // sous le titre du cadre (et sa phrase) : le titre reste le premier du cadre (lecteurs d'écran, « Chercher dans cette page », plan de la page)
                const h = panel.querySelector('h3'), at = h?.nextElementSibling?.matches('p') ? h.nextElementSibling : h; if (at) at.after(bar); else panel.prepend(bar);
            }
            const tabs = Object.fromEntries(ownTabs().map(t => [t.id, t]));
            list.querySelectorAll('.order-row[data-order-key^="ct_"]').forEach(row => {
                const t = tabs[row.dataset.orderKey]; if (!t || t.kind !== 'screen' || row.querySelector('[data-tp-remove]')) return;
                const b = doc.createElement('button'); b.type = 'button'; b.className = 'button small secondary tp-remove'; b.dataset.tpRemove = t.id; b.textContent = i18n('Retirer'); b.title = i18n('Retirer ce raccourci du menu (un onglet de l’app ne se retire pas : il se cache)');
                row.appendChild(b);
            });
        }
        doc.addEventListener('click', e => {
            const t = e.target; if (!t.closest) return;
            if (t.closest('[data-tab-plus]')) { e.preventDefault(); openCatalog(); return; }
            const rm = t.closest('[data-tp-remove]');
            if (rm) {
                e.preventDefault();
                const id = rm.dataset.tpRemove, snap = snapshot(), tab = ownTabs().find(x => x.id === id); if (!tab) return;
                const list = ownTabs().filter(x => x.id !== id);
                if (A()?.saveCustomTabs) A().saveCustomTabs(list); else ls.put('genealogie-custom-tabs', JSON.stringify(list));
                rm.closest('.order-row')?.remove();
                A()?.undoToast?.(i18n('Onglet « {name} » retiré du menu', {name: `${tab.icon || ''} ${tab.name || ''}`.trim()}), {undo: back(snap, () => { if (A()?.state?.module === 'maintenance') A().setModule('maintenance'); })});
            }
        });
        doc.addEventListener('change', e => {
            const ol = e.target.closest?.('[data-tp-settings] [data-tp-own-last]'); if (ol) { setOwnLast(ol.checked); return; }
            if (e.target.name === 'tp-win-set' && e.target.closest('[data-tp-settings]')) { if (!kiosk()) setWin(e.target.value); return; }
            const c = e.target.closest?.('[data-tp-plus-show]'); if (!c) return;
            const prev = ls.raw('genealogie-menu-plus');
            ls.put('genealogie-menu-plus', c.checked ? null : '0'); paintPlus();
            A()?.undoToast?.(c.checked ? i18n('Le ＋ est au bout du menu') : i18n('Le ＋ n’est plus au bout du menu'), {undo: () => { ls.put('genealogie-menu-plus', prev); paintPlus(); const x = doc.querySelector('[data-tp-plus-show]'); if (x) x.checked = plusOn(); }});
        });
        const start = () => {
            if (!nav() || !A()) return setTimeout(start, 200);
            paintPlus();
            new win.MutationObserver(() => paintPlus()).observe(nav(), {childList: true});
            const again = () => paintPlus();
            new win.MutationObserver(again).observe(doc.body, {attributes: true, attributeFilter: ['class']});
            new win.MutationObserver(again).observe(doc.documentElement, {attributes: true, attributeFilter: ['class', 'lang']});
            const ws = doc.getElementById('workspace'); let t = 0;
            if (ws) new win.MutationObserver(() => { clearTimeout(t); t = setTimeout(paintSettings, 60); }).observe(ws, {childList: true, subtree: true});
            win.addEventListener('storage', e => { if (/^genealogie-(menu|custom-tabs|usage)/.test(e.key || '')) paintPlus(); });
        };
        if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else setTimeout(start, 0);
        ext.tabsPlus = {open: openCatalog, catalog: () => CATALOG.map(x => ({...x})), status, inMenu, ready: k => { const it = CATALOG.find(x => x.k === k); return !!it && ready(it); }, setShown: (k, on) => { const it = CATALOG.find(x => x.k === k); if (it && ready(it)) setShown(it, on); }, addMore, ownGrouped, tabIdFor, setWin, win: () => dlgState.mode || winKey() || defaultWin(baseUsed(), rg().asked)};
    }
    return {CATALOG, USAGE_ORDER, GROUPS, THEMES, SORTS, WIN_KEY, RG_KEY, cleanRg, defaultWin, status, idOf, matches, mount};
});
