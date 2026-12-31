# LCNDA — règles de l’interface

Application de généalogie en français (PHP 8 + SQLite, JavaScript sans framework). L'utilisateur n'est pas développeur : textes de l'interface en français simple, tutoiement.

## Choix d'une personne : UN SEUL modèle, partout (validé par l'utilisateur — très important)

Chaque fois qu'un outil (existant ou nouveau) demande de choisir une ou plusieurs personnes, il utilise le modèle unique validé, jamais un champ fait à la main :

- Maquettes validées : `docs/design/choix-personne.html` (une personne / plusieurs) et `docs/design/choix-personnes-roles.html` (personne principale + principales + secondaires).
- **Au repos** : loupe 🔍, texte d'aide « Nom, prénom… (2 lettres suffisent) ».
- **Liste** : « N fiches trouvées » ; chaque ligne = rond d'initiales (bleu homme, rose femme, gris inconnu, orange 🐾 animal ; la photo de la fiche si elle existe), Prénom NOM (nom en capitales, lettres tapées surlignées), « ° date lieu · † date lieu », indice si homonymes (« fils de… », « épouse de… »), badge Sosa à droite. Clavier ↑ ↓ Entrée Échap. En bas « ＋ Créer la fiche « … » » et, seulement là où un nom libre a du sens, « ✎ Garder le texte sans fiche ». Rien trouvé : « Aucune fiche pour « … ». Vérifie l'orthographe, ou : ＋ Créer la fiche ».
- **Choisie** : une pastille (initiales/photo, nom, années, Sosa) avec « ↗ Fiche » et « × » pour changer. Plusieurs personnes : des pastilles + une case « ＋ Ajouter une personne… ».
- **Avec des rôles** : « ⭐ Personne principale » (une seule, grande carte avec « ★ PRINCIPALE », « ↗ Fiche », « Changer » — l'ancienne descend dans les principales), zone bleue « ★ Autres personnes principales », zone grise « ☆ Personnes secondaires » ; sur chaque pastille un rôle facultatif (témoin, parrain, marraine, voisin, employeur, officier, déclarant… ou mot libre), ★/☆ pour changer de zone (ou glisser), × pour retirer ; une personne sans fiche = pastille grise « ? ». À la lecture : la principale en grand, puis lignes « ★ Principales » (pastilles bleues) et « ☆ Secondaires » (pastilles grises), rôle à côté du nom, clic = ouvrir la fiche.

## Choisir un lieu, et toute autre chose : même modèle (validé)

> **STANDARD OBLIGATOIRE** (validé par l'utilisateur) : personnes, lieux et tout le reste (sources, médias, enquêtes, battues, étiquettes, maisons, revues, employeurs, recensements, événements…) se choisissent **toujours** avec ce même menu de recherche. Tout nouvel outil qui fait choisir quelque chose dans la base l'utilise tel quel, sans variante ni champ fait à la main.

Maquette : `docs/design/choix-lieux-et-autres.html`. Même champ, même liste, même pastille, mêmes touches que pour les personnes ; seuls le symbole de gauche et la ligne grise changent.

- **Lieux** : icône 📍 dans le champ. Liste rangée en groupes : « Dans ta généalogie » (repère bleu plein + badge « N événements »), « Communes de France (pas encore dans ta base) » (repère blanc + badge « Commune »), puis « Villes du monde » (repère blanc + pays). Chaque ligne : nom (lettres tapées surlignées), « Département (n°) · Région · Pays » ou « Région · Pays », population, ancien nom si connu.
  - **Jamais bloqué par les homonymes** : pas de limite fixe — la liste défile et charge la suite en descendant ; on peut préciser en tapant le département, son numéro, la région ou le pays après le nom (« saint-martin gers », « saint-martin 32 », « springfield usa ») ; les plus peuplées d'abord à pertinence égale.
  - En bas : « ＋ Créer le lieu « … » » et « 🗺 Choisir sur la carte ». Rien trouvé : « Aucun lieu pour « … ». Vérifie l'orthographe, ou : ».
  - Choisi : pastille (repère, nom, département) avec « ↗ Lieu », « 🗺 » (sur la carte) et « × ». Plusieurs lieux : pastilles + « ＋ Ajouter un lieu… ».
  - Un lieu « pas encore dans ta base » n'y entre qu'une fois choisi.
- **Tout le reste** (sources 📚, médias en vignette, enquêtes 🔍, battues, étiquettes en pastille de couleur, maisons en vignette, revues, employeurs, recensements, événements…) : symbole ou vignette à gauche, nom, ligne grise utile, badge à droite ; choisi → même pastille avec « ↗ Ouvrir » et « × ».
- **Recherche mélangée** (« une personne, une enquête, un lieu… ») : filtres en haut avec le nombre trouvé (« Tout (9) », « 👤 Personnes (2) »…), résultats rangés par sorte, chaque ligne au format de sa sorte ; Tab passe d'un filtre à l'autre.
- **Aussi dans les barres de recherche et l'autocomplétion** (validé par l'utilisateur — c'est le standard) : quand on tape un lieu, un nom, un métier… dans une barre de texte (« 🔎 Tout chercher », `autour:`, `lieu:`, champs de critères…), la liste de propositions est **cette même liste standard** (même lookup, même rendu : nom en gras, ligne grise « Département (n°) · Région · Pays » + nombre de fiches, mêmes groupes, mêmes touches ↑ ↓ Entrée Échap). Jamais une petite liste faite à la main pour un seul outil.
- **Ne changent pas** : les petits menus à choix fixes (Portrait / Paysage, Style, État…) restent des menus déroulants simples.

## Choisir une image (ou un son, une vidéo) dans la base : fenêtre unique en vignettes (validé)

> **STANDARD OBLIGATOIRE** (validé par l'utilisateur) : partout où l'on prend une image, un son ou une vidéo de l'app (faire-part, mise en page, retouche, diaporama, montage, tableaux, maison, sceaux, musée, tableau de bord…), c'est cette fenêtre, jamais une galerie faite à la main.

Maquette : `docs/design/choix-image.html`.
- **En haut** : case de recherche au style du menu de choix (titre, cote, personnes, lieu, année) + filtres avec le nombre trouvé : « Tout (n) », « 📷 Photos (n) », « 📄 Documents (n) », la personne de l'outil (pastille « 👤 Nom × », mise d'office si l'outil en a une), « 🕘 Récentes », « ⭐ Portraits » ; taille des vignettes (grandes / petites / liste), retenue d'une fois sur l'autre.
- **Vignettes** : image, étiquette de sorte (PHOTO, ACTE, CARTE…), titre, « année · lieu » ou cote. Une seule image : clic = choisie, Entrée = valider. Plusieurs : case ✓ sur chaque vignette, compteur « N images · N choisies », bouton « Utiliser ces N images ». Clavier ↑ ↓ ← →, Espace pour cocher, Entrée.
- **Aperçu à droite** : l'image en grand, titre, sorte · année · lieu, taille en pixels et « assez grande pour imprimer en A5 » (ou trop petite), cote, pastilles des personnes, « ↗ Ouvrir le média ».
- **En bas** : zone « 📁 Glisse une image ici, colle-la (⌘V) ou importe-la depuis l'ordinateur » ; boutons « 📁 Importer… » et « 📋 Coller » à gauche ; « Annuler » et le bouton principal à droite. Une image importée entre dans les médias et se coche.
- **Dans un champ** : la même pastille que le menu de choix (petite vignette, titre, année, « ↗ Ouvrir », « 🖼 Changer », « × ») ; « Changer » rouvre la fenêtre filtrée sur la personne de l'outil.
- **Sons et vidéos** : même fenêtre, vignette avec ▶ et la durée.

## Champs et petits éléments communs (C1 à C8, validés)

Maquette : `docs/design/champs-communs.html`. Un seul composant pour chacun, partout :
- **C1 Cases de recherche / filtres de listes** : comme le menu de choix — loupe à gauche, « Chercher… » + exemples, × pour vider, Échap vide aussi, touche « / » pour aller dans la case ; plus de bouton ⌕.
- **C2 Couleur — le standard pour choisir une couleur, partout dans l'app** (validé) : pastille + nom/code, puis une seule fenêtre, la même partout (texte, formes, tableaux, réglages, retouche, montage…), jamais la fenêtre du système :
  1. **Couleurs de l'app**, puis **Récentes** (partagées), d'un clic ;
  2. **Choisir une autre couleur** : bandeau « nouvelle » / « actuelle », puis 4 onglets — **Nuances** (carré clair/foncé × terne/vif et barre des teintes, comme Photoshop), **TLS** (Teinte, Lumière, Saturation), **RVB** (Rouge, Vert, Bleu, 0 à 255), **CMJN** (Cyan, Magenta, Jaune, Noir, en %) ; les fonds des curseurs montrent la couleur obtenue ; l'onglet choisi est retenu ;
  3. **💧 Pipette** (n'importe où dans la fenêtre) et le **code #** (à taper ou coller), « Aucune » (hachuré) et la transparence quand ça a un sens ;
  4. **Annuler** (remet la couleur d'avant) / **OK**.
  Style : celui de l'app — cases carrées à trait noir, cadre noir et ombre bleue ; tout est carré (repère du carré de nuances, poignées des curseurs). La fenêtre se replace pour rester dans l'écran. Dans la retouche, les deux carrés (devant / derrière) ouvrent cette fenêtre ; ils sont noir et blanc au départ, X les intervertit, D les remet.
  **Règle absolue : la fenêtre du système (petit dégradé + R/V/B du navigateur) ne s'ouvre JAMAIS**, ni par une pastille arc-en-ciel « Une couleur à moi » / « autre couleur », ni au clavier, ni par le code. Le filet de `assets/js/app-ui.js` y veille pour tout `input type=color` (clic, étiquette, Espace/Entrée, `.click()`, `.showPicker()`, inputs ajoutés plus tard, cachés ou hors de la page) et ouvre ce sélecteur à la place ; la couleur choisie arrive par les événements `input` puis `change` habituels.
  Pour du code neuf : `LCNDA_UI.colorField({value, allowNone, alpha, compact})` (un champ tout fait), ou `LCNDA_UI.openColorBox(élémentCliqué, {get: () => couleur, set: (c, final) => …})` (le sélecteur sous n'importe quel bouton), ou `LCNDA_UI.openColorFor(input)` pour un input couleur existant. Un simple `<input type="color">` marche aussi (le filet s'en charge). Ne jamais appeler la fenêtre du système soi-même ; seule exception possible : `data-ui-native` sur l'input ou un parent, à justifier. L'essai `tests/test-couleurs-partout.js` (et sa garde sur le code) échoue si une fenêtre du système peut encore s'ouvrir.
- **C3 Curseurs** : libellé · curseur · case chiffrée tapable avec unité (%, mm, °, px, ppp) ; double-clic = valeur de départ.
- **Largeurs des blocs et sections** (validé) : toujours proposées dans cet ordre, partout (fiches, pages de profils et d'artiste, Fiches, onglets, widgets, tableau de bord, village, livrets) : **1 (toute la ligne), ½, ⅓, ¼, ⅔, ¾** — en boutons ou en menu, même ordre.
- **C4 Dates** : texte libre comme dans un acte (« 7 mai 1925 », « 08/12/1960 », « vers 1784 », « avant 1800 », « entre 1880 et 1885 », « an II ») ; dessous « ✓ Compris : … » ou « ⚠️ date impossible » ; 📅 facultatif.
- **C5 Onglets** : deux modèles seulement — onglets de page (segmenté, bleu = actif) et filtres (pastilles avec le nombre trouvé, noir = actif) ; classe active unique `is-active`.
- **C6 Listes** : barre « N éléments · Trier : [menu] » (plus récents, plus anciens, A → Z, Z → A + choix propres) et « Voir les N suivants ↓ » en bas.
- **C7 Chargement et messages** : un seul rond qui tourne + texte (ou squelettes gris pour une liste) ; messages dans la page en 4 sortes : ℹ️ info (bleu), ⚠️ attention (jaune), ⛔ erreur (rouge), ✓ réussi (vert).
- **C8 Aide et petits boutons** : bulle « ? » (une phrase + « En savoir plus (FAQ) → ») ; 3 tailles de boutons icône (32, 26, outil) ; × pour fermer partout, ✕/🗑 pour retirer ; un seul aspect désactivé (opacité .45, curseur interdit) ; interrupteur pour on/off.

## Éditeurs (E1 à E5, validés)

Maquette : `docs/design/editeurs.html`.
- **E1 Barre du haut** : icône · nom tapable · menus (Fichier, Édition, Objet, Affichage…) · ↶ ↷ · … · « ✓ Enregistré » · ⚙️ Personnaliser · ⤓ Exporter ▾ (un seul menu) · 💾 Enregistrer (bleu) · ⛶ · ×. « ✓ Enregistré » toujours dans cette zone, sans toast.
- **E2 Panneau de droite** : sections repliables dans le même ordre (Position et taille, Couleur, Texte, Effets…), mêmes champs (C2, C3), sections ouvertes retenues.
- **E3 Export** : une seule fenêtre — PDF, PNG, JPG, SVG, Imprimer, Fichier de l'outil ; qualité ; fond perdu et traits de coupe ; nom du fichier ; « Ranger aussi une copie dans les médias » ; aperçu ; Annuler / « ⤓ Exporter en … ».
- **E4 Déposer un fichier** : partout la même zone « 📁 Glisse ici…, colle-le (⌘V) ou choisis-le » qui s'allume en bleu au survol ; le fichier entre dans les médias.
- **E5 Police** : une seule liste — recherche, récentes en haut, polices de l'app et de l'ordinateur, chaque nom écrit dans sa police avec le texte choisi.

## Messages après une action et barre des listes (H7 et H10, validés)

Maquette : `docs/design/messages-et-listes.html`.
- **H7 Défaire au lieu de demander avant** : tous les messages après une action s'affichent au même endroit (en bas à gauche), pendant la même durée (6 s, avec une barre bleue du temps qui reste, en pause quand la souris est dessus). Quatre sortes : action faite avec « ↶ Annuler » (noir), « ✓ Enregistré » (vert), « ↶ Annulé : … » avec « ↷ Rétablir » (noir), erreur avec « Réessayer » (rouge). Pour ce qu'on peut défaire (une note, un objet, une ligne…), plus de question avant : on supprime et on propose « ↶ Annuler ». La fenêtre « Es-tu sûr ? » (`confirmBox`) reste seulement pour ce qui ne se défait pas (une fiche entière avec tout ce qui s'y rattache, vider la corbeille, écraser une base).
- **H10 Même barre au-dessus de toutes les listes**, toujours dans cet ordre : 🔍 Chercher (C1) · Filtrer ▾ (avec le nombre de filtres actifs en pastille bleue) · [Liste | Fiches] · Trier : … ▾ (C6). Le menu Filtrer est rangé par rubriques (Genre, Lieu de naissance avec le menu de choix de lieu, Étiquette…). Les filtres actifs s'affichent sous la barre en pastilles bleues « Femmes × » qu'on retire d'un clic, plus « Tout effacer ». Chaque liste retient ses réglages (recherche, filtres, tri, affichage).
  - **Sur toutes les listes** (validé, maquette `docs/design/h10-listes.html`, 12 points, versions « Proposé ») : la même barre `UI.listBar` sur les 31 listes qui ne l'avaient pas (Métiers anciens, Cercle autour des ancêtres, Branches fermées, Lieux précis, Villages, Paroisses, Cartes anciennes, Circuits, Papiers de famille, Cartes d'électeur, Passeports, Inventaires après décès, Armoiries, Objets de famille, Mémoire familiale, Recensements : tous les foyers, Visites d'archives, Le monde autour, Épidémies (crises), Poilus, Résistants, Départs, Enfants placés, Demandes d'entraide, Salons, Lettres aux descendants, Bougies, Partages temporaires, Passeport des lieux, Actes manquants, Gazettes) ; les 10 qui l'avaient (Audios, Vidéos, Cartes postales, Recueils, Annonces dans la presse, Projets de l'Atelier, Tableaux, Fiches thématiques, Mise en page, Recensement) alignées : en-tête K5, mots des tris C6, une rubrique de plus quand le tableau en propose une (Recueils → Lieu 📍, Fiches thématiques → Étiquette 🏷, Recensement › Groupes → Espèce).
  - **Ce qui part dans Filtrer** : cases faites main, menus « Toutes les sortes », interrupteurs « Seulement les miens », boutons « À faire / Faits / Tous », pastilles des Trésors : chacun devient une rubrique, avec son nombre à droite de chaque choix (`options: [[valeur, libellé, pastille, nombre]]`) et sa pastille bleue. Personnes, lieux, étiquettes : le menu de choix unique. Les boutons des barres d'outils montent dans l'en-tête K5 (« Imprimer… » → 🖨 L1, « Exporter en CSV » → « ⤓ Exporter ▾ »).
  - **Tris** : d'abord « Les plus récents · Les plus anciens · A → Z · Z → A » (au féminin pour une liste de choses féminines), puis ceux de la liste ; une liste sans date d'ajout (dictionnaire, année) garde A → Z / Z → A et ses tris propres. Cliquer un titre de colonne trie toujours et met « Trier » à jour (`bar.setSort(valeur, libellé)`).
  - **Choix 2 — liste tout à fait vide** : la barre est cachée, la grande boîte K10 seule (avec son bouton pour commencer) ; une liste filtrée jusqu'à zéro garde sa barre et montre la boîte 🔍 « Rien ne correspond » avec « Tout effacer ».
  - **Choix 8 — les deux calendriers** (🗓️ Mon agenda, 📜 Calendrier de la famille) : seulement 🔍 et Filtrer ▾, dans leur barre (pas de Trier, pas de « Liste | Fiches » : les vues et le temps font l'ordre). La recherche garde les événements qui correspondent dans toutes les vues ; Filtrer : Sorte (la légende en est le raccourci), et pour le Calendrier de la famille Personne 👤 et Lieu 📍 (à la place de l'ancien champ de lieu).
  - **Choix 10 — Mes listes** : « Liste | Fiches » + « Plus ▾ » (📚 Par groupe, 🧩 Colonnes à glisser, 🕰 Frise, 🖼 Galerie ; celle qu'on choisit s'écrit dans le bouton) ; en haut « ⤓ Exporter ▾ » (📄 CSV, 🧮 Ouvrir dans le tableur, 📊 Fichier Excel — ce qu'on voit) et « 🖨 Imprimer » (L1 : la vue affichée ou toute la liste, les colonnes à garder) ; ✎ Modifier, ⧉ Dupliquer, 🗑 Supprimer dans « ⋯ ». Filtrer : une rubrique par colonne (valeurs avec leur nombre, « contient… », une période), **toujours rangés dans la liste** (export, widget, autres appareils) ; le ▾ d'un titre de colonne ouvre Filtrer sur sa rubrique ; la recherche 🔍 et le tri sont retenus sur l'appareil.
  - **Trésors** (Lettres, Bougies, Partages, Passeport des lieux, Actes manquants, Gazettes) : les pastilles deviennent la rubrique « État » ; le choix de départ (« Allumées », « En cours ») se voit en pastille. **Jamais de recherche dans le texte d'une lettre scellée** (seulement titre, « De », « Pour », date). « 🔍 Ouvrir l'assistant « Que manque-t-il ? » » est dans l'en-tête.
  - **Sans barre** : « 🗣️ Langues de la famille » (un résumé) et les pages d'une seule chose (un village, un circuit, un lieu précis, un site ou un groupe du Recensement…) ; dans « Épidémies, guerres, hivers terribles », la barre est sur les crises seulement. Une carte au-dessus d'une liste qui montre les mêmes choses (Départs, Enfants placés, Résistants) suit les filtres.

## Colonne de gauche (validé)

- **Pas de colonne de gauche → rien à gauche.** Un écran qui n'a pas sa propre colonne de gauche (✨ Trésors, par exemple) n'en affiche aucune : la page prend toute la largeur, sans bouton « Liste → ». Jamais la colonne de l'écran d'avant (avant, les Réglages restaient affichés dans Trésors). Ça vaut pour tout écran, présent ou à venir : `renderSidebar` (app.js) ne garde la colonne que pour les onglets de `SIDEBAR_MODULES` ; un nouvel onglet qui a une colonne s'y ajoute, sinon il n'a rien à gauche (classe `no-side` sur `#app`).
- **Son dessin se règle à un seul endroit** : Réglages → « Menus, colonne et listes » → onglet « Colonne » (où, « Partir de » Comme avant / Nouveau, 9 styles d'entrées dont les **boutons encadrés par défaut**, onglets, numéros, taille, « Liste | Fiches », largeur ; app-colonne.js). Maquette validée : docs/design/apparence-simplifiee.html.

## Réglages : un réglage, un seul endroit (validé)

- **Une seule forme** pour les portraits et les petits carrés numérotés : Réglages → « Portraits et avatars » → « 1 · La forme » (`genealogie-design.avatarShape`, `LCNDA_PORTRAITS.setShape`). Jamais un second menu de forme ailleurs.
- **Onglets des pages des Réglages : noms courts, sur une seule ligne** (Menu, Colonne, Listes, Pages, Boutons du haut, Recherche, Graphiques) ; le nom complet est dans la bulle (`title`, 3ᵉ élément de `REGLAGES_A_PIECES`). Sur un petit écran, la barre défile au lieu de passer à la ligne.
- Un bouton « Réordonner » ou « Réglages » d'un écran **amène sur le réglage** (la bonne page et le bon onglet, `state.regATab[page] = 'Nom de l’onglet'`) plutôt que d'ouvrir une copie dans une fenêtre.

## Artistes, œuvres et catalogue raisonné (validé)

Maquette : `docs/design/artistes.html` (fiches A à H). Un seul moteur de « types » configurables : chaque sorte (disque, album, morceau, enregistrement, exemplaire, livre, œuvre d'art, exposition, film…) est une définition (groupes, champs typés, champs affichés par défaut, liens possibles).
- **Musique** : Morceau (l'œuvre) → Enregistrements (prise, mixage, remaster, version, en public ; fichier son, crédits, « fait d'après ») → Pistes → Parutions (album, single, réédition, pressage : label, n° de catalogue, format, pays) → Exemplaire. Crédits à chaque niveau avec le menu de choix des personnes et un rôle.
- **Œuvre d'art** : numéros (catalogue raisonné, inventaires), technique, dimensions, signature, où elle est et propriétaire, attribution ; provenance (étapes, ventes, prix), expositions (fiches liées), bibliographie, états et restaurations, œuvres liées, tirages et fontes.
- **Partout** : « ＋ Ajouter un champ », liens lisibles des deux côtés (« Lié à »), images et sons par la fenêtre unique.
- **Modulable** : panneau « ⚙️ Champs affichés » (👁 afficher/masquer, ⠿ ou ↑↓ réordonner, champs perso, ↺) pour la fiche, la liste, les vignettes et l'export ; page de l'artiste à sections ordonnables ; tout dans les « 💾 Réglages enregistrés ».
- **Catalogue raisonné** : liste dédiée (barre H10) et, dans la mise en page, l'assistant « 📖 Nouveau catalogue raisonné » (et « 💿 Discographie ») : parties et champs de notice à choisir, notices dynamiques.

## Profils, types d'œuvres et blocs communs (validé)

Maquette : `docs/design/profils-et-oeuvres.html` (images I à AC). Même moteur de « types » configurables que les outils Artistes : tout est une fiche d'un type (définition : champs, groupes, liens, affichage par défaut), avec les mêmes listes (H10), le même panneau « ⚙️ Champs affichés », la même frise et la même carte.
- **Types d'œuvres** : 131 types en 12 familles (arts visuels, musique, scène, écrit, image animée et son, design et métiers d'art, espace et paysage, numérique et jeux, modélisme et loisirs, saveurs et senteurs, fiches qui relient, mes types). Chaînes : sculpture → fontes, pièce → mises en scène → représentations → tournées, série → saisons → épisodes, morceau → enregistrements → parutions.
- **Créer son type** : assistant en 5 étapes, 24 sortes de champs, champs repris d'autres types, liens, liste et vignettes.
- **Métiers d'art** : les 16 domaines et la liste officielle des métiers ; profil « artisan d'art » (apprentissage, compagnonnage, MOF, Maître d'art, EPV, atelier, poinçons).
- **Inventions et découvertes** : brevets par pays, prototypes, licences ; découvertes (espèce, comète, gène, site…), nommage, publications.
- **Profils à cocher** sur une fiche (artiste, artisan d'art, acteur/performeur, sportif, politique, scientifique, explorateur, militaire, agriculteur… et ses propres profils) : chaque profil ajoute ses sections ; une personne peut en avoir plusieurs ; page combinée avec frise colorée par profil.
- **Représentations façon setlist.fm** : concert/spectacle avec setlist (rappels, reprises, invités, notes), tournées, statistiques (titres les plus joués, première/dernière fois…).
- **Blocs pour toute personne** : « 📰 Dans les médias » (+ liste Revue de presse), « 🏆 Concours et récompenses » (décorations, championnats, concours insolites ; liste Palmarès), « 🎓 Diplômes et formation ».

**Mode d’emploi technique (à suivre pour tout nouvel outil) : `docs/PICKER.md`** — composant `assets/js/app-picker.js` (`pickerField`, `pickerView`, `openPicker`), styles `assets/css/picker.css`, recherche `lib/picker.php` (`picker_search`).

## Outils communs à utiliser (window.LCNDA_APP)

- `confirmBox(message, {title, okLabel, danger})` au lieu de `confirm()` ; `toast()` au lieu de `alert()` ; `askText()` pour une question.
- `plural(n, 'personne')` pour tout nombre variable (0 et 1 au singulier, jamais « (s) »).
- `emptyState({icon, text, hint, action})` / `empty(text, {...})` pour une liste vide, avec le bouton pour commencer.
- Mots : « Enregistrer » (pas « Sauvegarder », sauf la « Sauvegarde » de la base), « Supprimer », « Retirer » (détacher sans supprimer), « Modifier », « Annuler », « Fermer », « ＋ Ajouter… », « ＋ Nouveau… ».
- Bas des fenêtres (`.modal-actions`) : Supprimer à gauche, Annuler puis bouton principal à droite.
- Raccourci clavier d'un bouton : `data-shortcut="⌘S"` (affiché dans la bulle d'aide).
- Pas de `<input type=file>` nu : app-harmony.js le transforme en « 📁 Choisir un fichier ».

## Harmonisation L (validé)

Maquette : `docs/design/harmonisation-L.html` (versions « Proposé »).
- **L1 Une seule fenêtre « Imprimer »** : jamais de nouvel onglet ni `window.print()` ; tout passe par `UI.openPrintDialog({title, options, html})` (K13), sans fenêtre surgissante. Haut fixe (A4 / A5 / ✎ Autre, Portrait / Paysage), puis la zone bleue « Ce qu’on imprime » remplie par l’outil (cases et choix ronds, jamais de menu caché), puis Pages (Toutes / Celle affichée / Choisir « 1-3, 7 ») et Exemplaires ; vrai aperçu à droite avec ‹ ›, mis à jour à chaque choix ; format et sens retenus par outil ; bas : Annuler · ⤓ PDF · 🖨 Imprimer. « 🖨 Imprimer » de l’export E3 ouvre la même fenêtre déjà réglée ; ⌘P l’ouvre.
- **L2 Un même cadre pour tous les jeux** : en-tête K5 « Jeu · Memory » + le nom du jeu choisi ; « Nouvelle partie » dans cet ordre : ① le jeu (vignettes) · ② les joueurs (pastille C2, nom, fiche reliée par le menu de choix, ⠿, ×, « 🤖 Contre l’ordinateur ») · ③ les personnes du jeu (Sosa / branche / choisir / tout ; jamais les vivants ni les fiches confidentielles) · ④ les réglages du jeu + Ensembles prêts + 💾 Réglages enregistrés. En jeu, même barre : qui joue · scores · chrono · ↶ · 💡 (reste) · ⏸ · ⋯ (Échap = ⏸). Fin : 🏆, score, record avec la date K4, « ↻ Rejouer », « Nouvelle partie », 🖨 par L1 si utile. Parties en cours dans la colonne de gauche. Le bunker garde son écran d’aventure.
- **L3 Une seule fenêtre « 🕘 Versions »** (Fichier → 🕘 Versions… de tous les éditeurs) : filtres C5 « Tout / ✎ Nommées / 🕘 Automatiques », rangée par Aujourd’hui · Cette semaine · Plus ancien, dates K4, une ligne utile selon l’outil ; « Maintenant » en haut (K8 « EN COURS ») ; clic = aperçu à droite ; deux cases = comparaison (texte barré / ajouté, deux sons A / B, image avec un trait à glisser) ; « ↺ Revenir à cette version » sans question (l’actuelle est gardée d’abord, H7 « ↶ Annuler ») ; ⋯ : Renommer, ⧉ Copie, ⤓ Exporter, 🗑 Supprimer (H7) ; « Fermer » seul en bas.
- **L4 Grille d’icônes** : dès qu’un choix dépasse 12 icônes (ou fonds), une grille avec case C1 (nom + mots en plus), pastilles C5 avec le nombre (« Tout (75) », « 🕘 Récentes »…), récentes d’abord, vignettes 74 px (104 px pour les fonds), flèches / Entrée / Échap, « Aucune » quand ça a un sens ; choisi → la pastille du menu de choix. En dessous de 12, le petit menu simple reste.
- **L5 Une seule aide grise sous les champs** : `.ui-hint` (12,5 px, gris #666 / #a5abb6 en sombre, interligne 1,45, 4 px sous le champ, 60 lettres au plus), sous le champ (sous le texte pour un interrupteur ou une case), une ou deux phrases, puis « En savoir plus (FAQ) → » ; le « ? » C8 reste pour le pourquoi ; une seule ligne à la fois : ⛔ K1 > ⚠️ / ✓ Compris > aide (`.is-ok`, `.is-error`). Plus de classe d’aide propre à un outil.
- **L6 Chercher dans une page des Réglages** : toute page de plus de ~20 lignes ou 4 cadres a la case C1 sous l’en-tête K5, collée en haut ; « / », Échap, × ; filtre lignes, réglages, titres, aides et touches ; « 2 sur 22 » sur les rubriques, cadres avec un résultat ouverts, les autres repliés en une ligne grise ; lettres surlignées ; « N lignes · N cachées · Tout montrer » ; rien trouvé : ligne K10 avec « 🔍 Chercher dans tous les Réglages » ; vidée en quittant la page.

## Barres d'actions (validé)

- **Barres d'actions : ⚙ Réorganiser dans ⋯, une ligne sur grand écran, débordement dans ⋯.** Toute barre de boutons du haut d'une page qui a un menu « ⋯ » est « à la carte » : `assets/js/app-barres.js` (`UI.bars`), essais `tests/test-barres.js`.
  - La barre porte une clé stable `data-bar-key` (`UI.pageHeader({barKey: 'fiche'})`, ou `data-bar-key` sur `<header class="page-header">`) ; sans clé, l'en-tête rangé par K5 en reçoit une (`auto:module:…`). Chaque bouton : `data-bar-item="id"` (sinon tiré de son `data-…` ou de son nom), `data-bar-def="button|menu"` pour sa place de départ (sinon la règle K5).
  - Au bout du ⋯ : « ⚙ Réorganiser cette barre… » : chaque bouton « Affiché » / « Dans ⋯ » / « Masqué », ⠿ glisser ou ↑ / ↓, « ↺ Remettre comme au départ », « ↶ Annuler » pour chaque changement (jamais `confirm()`). « ⋯ » et « ⚙ Réorganiser » ne se cachent jamais. Gardé dans la base et « 💾 Réglages enregistrés » (`genealogie-barres` ; avant : `lcnda-barres`, repris une fois, une entrée par clé).
  - Grand écran : une seule ligne ; ce qui ne tient pas passe tout seul dans ⋯ (mesuré, ResizeObserver). ≤ 600 px : la barre peut passer à la ligne, jamais de débordement à 390 px.
  - Les deux états d'une même page (lecture / organisation) gardent les mêmes boutons aux mêmes places (une seule clé) ; un bouton d'organisation (« ＋ Bloc ») reste en lecture et y passe tout seul.
  - Une page qui range déjà sa barre elle-même (enquête : « Boutons du haut » ; fiche personne : « Boutons de l'en-tête ») garde son réglage : `data-bar-own` (débordement seulement) et « ⚙ Réorganiser cette barre… » ouvre sa propre fenêtre.
  - Consultation, base en lecture seule, appareil invité : la barre telle qu'elle a été rangée, sans « ⚙ Réorganiser ».
  - Les barres d'outils des pages sans en-tête (`.tool-strip` : Graphiques, Statistiques, Monographie, Carte ; `.dgo-bar` : liste des Diagrammes) et la barre d'une partie de page qui a 3 boutons ou plus (`.section-title > .page-actions`) sont inscrites toutes seules (`TOOLBARS` dans `app-barres.js`, clés `outils:…`, essais `tests/test-barres-outils.js`). Une barre d'outils : une seule ligne à toutes les largeurs (plus de défilement de côté), le titre devant, ⋯ au bout ; un groupe de boutons est défait (chaque bouton à part) ; un champ et son étiquette, un interrupteur et son année, le zoom (− curseur +) bougent d'un seul bloc. « 🖼 Cadres de la page… » va dans ce ⋯ (plus de ⋯ à part). Un ⋯ qui contient un champ s'ouvre tel quel, sous le ⋯ (le vrai champ), et reste ouvert pendant qu'on s'en sert.
  - **Le menu ⋯ d'une barre (validé)** : un seul aspect, celui du menu de l'app (`UI.menuAt`) — cadre noir, coins carrés, ombre bleue décalée ; une ligne par place : colonne d'icône, nom, raccourci à droite (« 🖨 Imprimer ⌘P »), un trait avant « ⚙ Réorganiser cette barre… » (toujours en dernier, jamais grisé). Une place passée dans ⋯ devient une vraie ligne de menu : un bouton n'est plus un bouton nu ; un interrupteur (« 🛡 Vue solidité », « 🐾 avec les animaux ») garde son interrupteur dessiné, à droite, et marche ; un champ garde son champ ; une aide écrite (« Molette : zoomer… ») est une ligne grise. Revenue dans la barre, elle est telle qu'avant. (`app-barres.js` : `deco()` / `undeco()`, `barres.css`.)
  - **Une place à un seul endroit** : ce qu'un autre module met dans ⋯ (« 🖼 Cadres de la page… », 🖨…) est une place de la barre (`data-ph-more` = « Dans ⋯ » au départ) ; mise dans la barre ou masquée, elle n'est plus ajoutée au ⋯ à l'ouverture (`UI.bars.holds(⋯, sélecteur)`, à demander par tout module qui ajoute une ligne à un ⋯).
  - **L'ordre du ⋯** : dans « ⚙ Réorganiser cette barre… », la section « Ordre dans le menu ⋯ » (⠿ glisser, ↑ / ↓ au clavier) ; gardé par barre (`genealogie-barres` → `menu`), « ↺ Revenir au réglage d'origine » (l'ordre de la barre), « ↶ Annuler » ; « ⚙ Réorganiser » reste au bout.
  - **Les aides écrites d'une barre** (« Molette : zoomer · Maj + molette ou glisser : déplacer » des Graphiques) sont des places comme les autres : visibles au départ, « Dans ⋯ » ou « Masqué » au choix (nom clair dans la fenêtre : `data-bar-label`, « 🖱 Aide de la souris »).
  - **Règle durable, pour toute nouvelle barre (pages, fenêtres, panneaux, ex. 🗺 Plan du réseau `data-bar-key="metros-plan"`)** : jamais une rangée de boutons faite à la main ; toujours `app-barres.js` (`data-bar-key`, `data-bar-item`, `UI.bars.arrange(row)`), donc « ⚙ Réorganiser dans ⋯ », une seule ligne sur grand écran, le reste dans ⋯. Style : traits noirs nets, coins carrés, ombre bleue décalée ; thème sombre ; rien ne déborde à 390 px. Un essai vérifie la barre (classe `bar-on`, ⋯ et « ⚙ Réorganiser ») et la largeur à 1440 et 390 px, clair et sombre.
- **Une zone qui défile et dont le contenu se met à sa largeur** (la page d'un PDF, une feuille, une image, des vignettes) garde la place de sa barre : `scrollbar-gutter: stable`, et la largeur se calcule sans la marge ni le cadre. Sinon, sous Windows, sous Linux et sur un Mac à souris, à certaines hauteurs de fenêtre, la barre vient, le contenu rétrécit, la barre part, le contenu grandit… sans fin. Les navigateurs d'essai cachent les barres : `R.start({barres: true})` les montre (essai : `SEUL=barres node tests/test-lire-pdf.js`).
- **Pas de barre en travers pour quelques points de trop** : une suite de liens passe à la ligne (jamais `white-space: nowrap` et `overflow-x: auto` sur un bandeau), une grille à deux colonnes n'en garde qu'une quand la place manque (`repeat(auto-fit, minmax(min(100%, max(20rem, 50% - 11px)), 1fr))`), un tableau serre ses cases. `node tests/test-barres-inutiles.js` (`TOUT=1` : tous les écrans) le vérifie avec de vraies barres.
- **Un export dit toujours s'il a marché** : il part par `ext.exporteLance` (`assets/js/app-export-diagnostic.js`), jamais par `location.href` ni par un formulaire envoyé tel quel. Mode d'emploi : docs/UI.md, « Le diagnostic d'un export ».
- **Un bloc de la fiche ne demande rien tout seul à Internet** : son action est dans `ACTIONS` (`assets/js/app-fiche-lazy.js`)
  et sa demande dit d'où elle vient, `api(action, params, {bloc: el})`. Il attend alors son bouton, même derrière une fenêtre.
  Un outil lancé d'un clic passe par `LCNDA_FICHE_NET.voulu(run, host)` (`tests/test-choix-vie-privee.js`).
- **Toute liste à ranger a sa recherche dès 8 éléments** (« Réorganiser cette barre », « Organiser », « Réordonner », « Ranger », colonnes, Réglages…) : `assets/js/app-reorder-search.js` (`UI.reorderSearch`), essai `tests/test-reorganiser-recherche.js`, mode d'emploi dans docs/UI.md « 🔍 Chercher dans une liste à ranger ».
  - Elle se pose toute seule sur les formes connues (`.order-list > .order-row`, `.dashboard-reorder-list`, `.dgs-plist`, `.h-pet-layout`…) : une nouvelle liste reprend une de ces formes, ou ajoute une ligne à `RULES`. Jamais une recherche faite à la main dans une fenêtre de rangement.
  - Chercher cache, c'est tout : ni l'ordre ni ce qui est masqué ne changent ; ↑ ↓ rangent dans l'ordre complet ; glisser est en pause.
  - Chaque ligne : ⠿, numéro, icône (une colonne, vide s'il n'y en a pas), nom **collé à gauche**, puis les boutons à droite. Un nom clair, jamais « • » ni une valeur (« 3 679 évt ») : `data-bar-name` sur la place de la barre ; la clé gardée n'en dépend pas.

## Menus d'actions (validé)

- **Tout menu d'actions se range : « ⚙ Réorganiser ce menu… » en dernière ligne.** Tout menu « ⋯ » et tout clic droit de l'app passe par `UI.menuAt` / `UI.contextMenu` (K14) ; `assets/js/app-menus.js` (`UI.menus`, branché dans `UI.menuAt`) y ajoute, après un trait, « ⚙ Réorganiser ce menu… » (classe `.ui-actmenu-cfg`, `data-menu-cfg` : pas une action de l'objet, jamais cachée, jamais grisée). Essais : `tests/test-menus-reorganiser.js`.
  - La fenêtre : la liste de « Réorganiser cette barre » (même allure) — ⠿ glisser ou ↑ / ↓ (Alt + ↑ / ↓ au clavier) pour l'ordre, « Affiché » / « Masqué » pour chaque ligne, « ↺ Revenir au réglage d’origine » ; chaque changement s'applique tout de suite avec « ↶ Annuler » (`UI.autoSaveDialog`, jamais `confirm()`).
  - **Un id stable par menu** : `UI.menuAt(btn, items, {title, id: 'tresors:carte'})` — à donner pour tout nouveau menu (« module:objet », jamais un nom ni un numéro de fiche). Sans `id` : tiré de l'appelant (fichier + nom de fonction), sinon du titre (sans ce qui est entre « » ni les nombres), sinon des deux premières lignes. Les ⋯ en `<details>` et les clics droits faits par `app-actions.js` : `more:module:…` / `ligne:module:…` d'après la classe ou le `data-…` de la ligne.
  - **Une clé stable par ligne** : `{key: 'fav', icon, label, run}` — obligatoire pour une ligne dont le nom change (« Mettre en favori » / « Retirer des favoris ») ; sinon le nom avant traduction (sans icône, sans « … », sans nombres).
  - Les traits : ceux du menu d'origine ; une ligne déplacée dans un autre groupe est entourée de traits. Une ligne rouge (`danger` : Supprimer, Cacher) se range comme les autres et reste rouge (menu et fenêtre). Sans réglage, elle reste en bas (K14).
  - Gardé dans `genealogie-menus` = `{idDuMenu: {order: [clés], hidden: [clés]}}` : suit la base (`app_settings`) et « 💾 Réglages enregistrés : toute l’app ». Une ligne que le menu ajoute plus tard vient à sa place d'origine ; une clé inconnue est ignorée.
  - Pas de « ⚙ Réorganiser ce menu… » : dans un menu d'une seule ligne ; dans le ⋯ d'une barre (il a déjà « ⚙ Réorganiser cette barre… ») ; en consultation, base en lecture seule, appareil invité (les choix gardés s'appliquent) ; avec `{reorder: false}` (un menu qui est un choix et non des actions : émojis…).

## Jamais « Personne #N » (règle de l'utilisateur, très important)

- **Nulle part à l'écran un numéro à la place d'un nom** : jamais « Personne #1306 », « Fiche #12 », « #12 » pour une personne. Toujours son nom (prénom + NOM, avec les années si c'est utile).
- Une fiche pas encore chargée : son nom est demandé (`LCNDA_APP.ensurePersonName(id)`, action `person_labels`) ; dans du HTML, `LCNDA_APP.personNameSlot(id)` pose un `<span data-pn-fill>` rempli tout seul. `summaryFromState()` ne fabrique plus de nom (`unknownName`).
- Vraiment sans nom (fiche vide, supprimée) : « Personne sans nom » (une personne confidentielle : « Personne confidentielle ») — jamais le numéro. Côté serveur (PHP), la même chose.
- Un numéro de fiche peut rester **à côté** du nom quand il sert à distinguer (homonymes, « Fiche individuelle · n° »), jamais **à la place**. Les journaux techniques (non montrés) ne sont pas concernés. Essai : `tests/test-barres-outils.js` (cherche tout modèle « Personne #… » dans le code et vérifie l'en-tête des Graphiques).

## Premier lancement et base d'exemple (validé)

Maquette : `docs/design/premier-lancement.html`. Code : `lib/premier.php`, `lib/exemple.php`, `assets/js/app-premier.js`, `assets/css/premier.css`. Test : `tests/test-premier-lancement.js`.
- L'écran ne se montre qu'à une base vide : une base qui a des fiches (ou déjà commencée, réglage `genealogie-premier`) ne le voit jamais ; jamais en mode simple ni en mode consultation.
- Un usage ne change que l'affichage (onglets montrés / cachés par les réglages du menu, onglets à soi, noms, premier écran) : aucune donnée supprimée, réversible dans Réglages → Apparence → « 🧭 Usage de l'app ». Un nouvel usage s'ajoute dans `USAGES` (app-premier.js) et `PREMIER_USAGES` (premier.php).
- **Base d'exemple** : toujours une généalogie à part (« Mes généalogies »), jamais dans la vraie base ; **personne né après 1950, aucun vivant** (règle de l'utilisateur, vérifiée par `exemple_build` et le test) ; noms inventés, vraies communes ; images dessinées par `scripts/exemple-photos.php` (sépia, sans visage, rien de téléchargé).

## Rien d'oublié quand on transforme (demandé par l'utilisateur — très important)

> « À chaque fois que tu transformes quelque chose, retiens bien de vérifier que rien n'a été oublié. »

- Avant de toucher à un écran, un menu ou une liste : relever **tout** ce qu'il contient (boutons, réglages, raccourcis, textes d'aide, cas vides, mode consultation, téléphone).
- Après : comparer ligne à ligne avec l'état d'avant. Chaque chose est toujours là, déplacée (et on sait où), ou enlevée exprès (et c'est dit).
- Un réglage déplacé reste trouvable depuis son ancienne place et par « 🔎 Rechercher un réglage ». Rien de ce que l'utilisateur a déjà réglé ou enregistré ne se perd.
- Dire le résultat, y compris ce qui n'a pas pu être vérifié.

## Tout dessin se refait (demandé par l'utilisateur — très important)

> « À la condition qu'on puisse refaire le design : que l'utilisateur puisse le refaire simplement ou de manière avancée dans les outils de modification. »

- Chaque diagramme, carte ou illustration fabriqué par l'app passe par « 🎨 Refaire le dessin » (`assets/js/app-refaire-core.js`, `heritage-diagram-refaire.js`) : on touche un morceau, on change sa couleur, son texte, sa taille, sa place, on le cache ou on met une image. En avancé : il s'ouvre morceau par morceau dans le Dessin vectoriel, la mise en page, la Retouche ou en code.
- Quand on écrit un nouveau dessin : `data-pc="sorte:clé"` et `data-pn="Nom lisible"` sur chaque morceau que quelqu'un pourrait vouloir changer ; une clé stable (tirée du nom de la chose, jamais de son rang) pour que la retouche reste quand les chiffres changent. `fond` = le fond du dessin ; `page` est réservé au fond de la page.
- Une retouche ne montre jamais ce qui est masqué (personne vivante, confidentielle).

## Diagrammes : plusieurs données par défaut (validé par l'utilisateur — très important)

- Tout diagramme qui prend des chiffres (« 📊 Partir des données » : Mon arbre, Une liste, Une question) permet d'en mettre **plusieurs** dès qu'il a du sens : « ＋ Ajouter une donnée » et « ＋ Un calcul (A ÷ B, A − B…) », le mécanisme commun de `assets/js/heritage-diagram-options.js` (pas une copie à part).
- Cela vaut pour **chaque nouveau type de diagramme créé à l'avenir**, cartes comprises (plusieurs calques ou un bouton pour passer d'une donnée à l'autre, ou un calcul par zone).
- Seuls les dessins qui ne montrent qu'un chiffre (jauge, compteur…) gardent une seule donnée ; dire pourquoi dans le commentaire du type.
- Un essai le vérifie pour chaque nouveau type.

## Habitudes

- Après une modif d'un asset, monter son `?v=N` dans `index.php`.
- Nouveau CSS : avant le bloc « Mode sombre automatique » de `app.css` / `heritage.css`, puis `python3 scripts/build-dark-css.py`.
- Ajouter une entrée à la FAQ (`assets/js/heritage-more.js`) pour chaque nouveauté visible.
- Un écran se regarde à 1 440, 1 280 et 1 000 points de large, et avec un grand texte (Réglages → Thème et couleurs → Texte et liens, 125 et 150 %) : rien ne sort de son cadre,
  rien ne s'écrit sur autre chose. Une largeur qui dépend du texte s'écrit en `rem`, un cadre qui peut être étroit se règle par `@container`.
  Une grille de cases où l'on lit s'écrit `minmax(min(100%, 9.375rem), 1fr)` (jamais `150px`) ; dans un formulaire, un libellé en grille porte `grid-template-columns: minmax(0, 1fr)` : le champ prend
  la largeur de sa colonne, jamais plus (`tests/test-fenetres-grand-texte.js`).
- Une case à cocher et son texte restent sur la même ligne, la case à gauche : `UI.checkHtml` / `UI.toggleHtml` (classe `.checkbox-line`). Une règle d'outil qui met les libellés en colonne
  (`.outil label { flex-direction: column }`, `display: grid`) laisse de côté ceux qui portent une case : `label:not(:has(> input[type="checkbox"]))`.
- Une carte posée dans une fenêtre (`.sv-map`, `.h-slippy`…) porte `isolation: isolate` : ses boutons et son crédit ne passent pas par-dessus le bouton « Fermer » quand la fenêtre défile.
- **Un mot n'est jamais coupé en deux au milieu** (« Événement/s ») : une case trop étroite pour son plus long mot passe à moins de colonnes, serre ses écarts ou écrit un peu plus petit (`@container`), et garde `overflow-wrap` pour les seules adresses. **Un champ ne touche pas son libellé** : un `label` écrit sur une ligne est en `inline-flex` avec un écart d'au moins 8 px. **Un interrupteur par ligne** dans un panneau de réglages ; deux interrupteurs à la suite gardent 14 px (`saisies.css`). Gardé par `tests/test-mots-entiers.js`.
- **Ce qu'on accroche au-dessus d'un champ** (le 📎 de `app-inserer.js`) suit ce champ quand la page ou la fenêtre défile, et disparaît quand son coin n'est plus visible. Gardé par `tests/test-inserer.js`.
- **Une copie d'un arbre part dans son cadre** : la couleur des traits, la police et le fond choisis (🎨 Design) sont posés sur `.tree-stage.td-on`, pas sur l'arbre. Tout ce qui copie un graphique (feuille, fichier, grand format) passe par `LCNDA_APP.graphDansSonCadre(copie, original, sansFond)` et ajoute deux fois `LCNDA_APP.graphMarge(original, sansFond)` à sa largeur et à sa hauteur. Gardé par `tests/test-dessin-imprime.js`. **Les couleurs et la police choisies** (accent, hommes et femmes, badges) sont posées sur `<html>`, pas dans les feuilles de style : une copie de l'écran ajoute `LCNDA_UI.choixCss()` à ses styles.
- Un dessin s'imprime entier sur la feuille : `UI.printSheets` avec `fit` (`max` : au plus tant de fois plus grand). Le navigateur, seul, coupe à droite ce qui est bien plus large que la page
  (`tests/test-impression-graphiques.js`).
- Une date montrée s'écrit en toutes lettres, dans la langue de l'écran (`LCNDA_I18N.fmtDate`), jamais « 2026-12-24 ».
- 🛡 La fenêtre principale refuse le code venu d'ailleurs (`lib/csp.php`) : pas de `onclick=…`, `onerror=…`, `onsubmit=…` dans le HTML
  (passer par `addEventListener`, ou les attributs communs de `assets/js/app-csp.js` : `data-lc-nosubmit`, `data-lc-imgfail`,
  `data-lc-click`), pas d'`eval` / `new Function`, pas de script d'une autre adresse. Un `<script>` écrit dans `index.php` porte
  `<?= csp_nonce_attr() ?>` ; une page faite par l'app dans un cadre `srcdoc` ou une fenêtre `about:blank` hérite de la règle :
  ses scripts passent par `window.LCNDA_CSP.withNonce(html)` (jamais pour du HTML venu d'un fichier ou d'internet). `tests/test-csp.js`.
