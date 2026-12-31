<?php
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';
// 🔐 généalogie protégée par un mot de passe et séance pas encore ouverte : l'écran de verrou seul, rien de la base (lib/verrou_page.php)
if (glock_request_blocked()) { require __DIR__ . '/lib/verrou_page.php'; exit; }
require_once __DIR__ . '/lib/premier.php';
require_once __DIR__ . '/lib/i18n.php'; // 🌐 langue de l'app (cookie lcnda_lang ; assets/js/app-i18n.js)
require_once __DIR__ . '/lib/csp.php'; // 🛡 protection contre le code venu d'ailleurs (script-src, jeton de la page)
// Le fichier peut exister sans contenir de généalogie : une simple analyse de
// fichier sur l'écran d'installation (ou un import qui a échoué en cours de route)
// crée déjà le fichier SQLite vide. Dans ce cas on doit rester sur l'écran
// d'installation au lieu de basculer sur une application sans aucune personne.
// 🧭 Une base commencée vide depuis le premier lancement (« Commencer avec une base vide ») est prête aussi.
$ready = premier_db_ready(DB_PATH);
i18n_page_lang(!$ready); // 🌐 tout premier lancement : la langue de l'ordinateur
$installCsrf = csrf_token();
header('Cache-Control: no-store, private');
// Pas d'affichage dans le cadre d'un autre site (le « deuxième écran » de l'app reste possible : même origine)
header('X-Frame-Options: SAMEORIGIN');
header('Content-Security-Policy: ' . csp_main_policy()); // 🛡 seulement les scripts de l'app et ceux de la page qui ont son jeton (lib/csp.php)
header('X-Content-Type-Options: nosniff');
?>
<!doctype html>
<html lang="<?= htmlspecialchars(i18n_page_lang(), ENT_QUOTES) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>Carnet numérique des ancêtres</title>
    <script src="assets/js/app-csp.js?v=1"<?= csp_nonce_attr() ?>></script><!-- 🛡 le jeton de la page pour ce que l’app dessine dans un cadre, et les petits gestes sans « onclick=… » (lib/csp.php) -->
    <script src="assets/js/app-observateurs.js?v=6"></script>
    <script src="assets/js/heritage-desk-view.js?v=2"></script><!-- 🪟 la vue « un seul widget, lecture seule » d’un widget posé sur le bureau (avant app.js ; sans ?view={…"desk"…} elle ne fait rien) -->
    <link rel="stylesheet" href="assets/css/app.css?v=347">
    <link rel="stylesheet" href="assets/css/picker.css?v=10">
    <link rel="stylesheet" href="assets/css/lieux-doublons.css?v=4">
    <link rel="stylesheet" href="assets/css/heritage.css?v=317">
    <link rel="stylesheet" href="assets/css/atelier-suite.css?v=2"><!-- 📚 Atelier de recherche, la suite (heritage-research-plus.js) -->
    <link rel="stylesheet" href="assets/css/champs-plus.css?v=2"><!-- 🧩 champs des blocs : palette en catégories, ⚙ Ranger, nouvelles sortes (heritage-champs-*.js) -->
    <link rel="stylesheet" href="assets/css/champs-plus-3.css?v=4"><!-- 🧩 champs 📝 textes et 🖼️ médias (heritage-champs-textes.js, heritage-champs-medias.js) -->
    <link rel="stylesheet" href="assets/css/recueil-etat.css?v=13">
    <link rel="stylesheet" href="assets/css/recueil-depouillement.css?v=3"><!-- 📚↔📑 recueil relié à ses dépouillements -->
    <link rel="stylesheet" href="assets/css/recueil-dossiers.css?v=2">
    <link rel="stylesheet" href="assets/css/transcription-actes.css?v=19">
    <link rel="stylesheet" href="assets/css/heritage-diagram-genea.css?v=3">
    <link rel="stylesheet" href="assets/css/heritage-diagram-cartes.css?v=8">
    <link rel="stylesheet" href="assets/css/heritage-diagram-more.css?v=1">
    <link rel="stylesheet" href="assets/css/heritage-diagram-famille.css?v=1">
    <link rel="stylesheet" href="assets/css/heritage-diagram-adn-chiffres.css?v=4">
    <link rel="stylesheet" href="assets/css/heritage-diagram-cartes2.css?v=1">
    <link rel="stylesheet" href="assets/css/heritage-diagram-calques.css?v=1">
    <link rel="stylesheet" href="assets/css/heritage-diagram-options.css?v=11">
    <link rel="stylesheet" href="assets/css/heritage-diagram-perso.css?v=15">
    <link rel="stylesheet" href="assets/css/heritage-diagram-theme-survol.css?v=2"><!-- 🌗 🖱 🌐 diagrammes : thème, style par sorte, survol, page web -->
    <link rel="stylesheet" href="assets/css/course.css?v=3"><!-- 🎢 vidéos d’évolution : données, dessins, mouvement -->
    <link rel="stylesheet" href="assets/css/diagrammes-animes.css?v=1"><!-- 🎬 diagrammes animés : entrée en scène, un diagramme devient un autre -->
    <link rel="stylesheet" href="assets/css/heritage-diagram-donnees.css?v=2">
    <link rel="stylesheet" href="assets/css/heritage-diagram-ensembles.css?v=3"><!-- ⭐ Favoris et ensembles de la galerie des diagrammes -->
    <link rel="stylesheet" href="assets/css/onglets-organiser.css?v=1"><!-- 🗂 Organiser les onglets : au style de l’app -->
    <link rel="stylesheet" href="assets/css/page-blocs.css?v=9"><!-- ⚙︎ Disposition des blocs d’une page (ui-page-blocs.js) -->
    <link rel="stylesheet" href="assets/css/layout.css?v=18">
    <link rel="stylesheet" href="assets/css/museum.css?v=3">
    <link rel="stylesheet" href="assets/css/musee-plus.css?v=1"><!-- 🏛 Musée+ : l’aménagement (maquette musee-plus-20) -->
    <link rel="stylesheet" href="assets/css/tresors.css?v=19">
    <link rel="stylesheet" href="assets/css/tresors-design.css?v=2"><!-- 🎨 Design de chaque trésor -->
    <link rel="stylesheet" href="assets/css/tresors-t4.css?v=2"><!-- 📤 Envoyer vers… (destinations en plus) · ⤓ Télécharger (menu commun) -->
    <link rel="stylesheet" href="assets/css/tresors-t1.css?v=1"><!-- ⚙️ Réglages de ce trésor -->
    <link rel="stylesheet" href="assets/css/manques-saisie.css?v=1"><!-- 🔤 correcteur d’orthographe, ✍️ phrases du récit -->
    <link rel="stylesheet" href="assets/css/tresors-t2.css?v=4"><!-- 🖼 portraits, 🎨 styles tout prêts, l’accueil des trésors (📌 🎁 tri, affichage, 🏷 étiquettes), 📚 livret -->
    <link rel="stylesheet" href="assets/css/tresors-mes.css?v=7"><!-- 🪄 Créer son trésor -->
    <link rel="stylesheet" href="assets/css/diagrams.css?v=32">
    <link rel="stylesheet" href="assets/css/ui.css?v=61">
    <link rel="stylesheet" href="assets/css/saisies.css?v=6">
    <link rel="stylesheet" href="assets/css/board-shapelib.css?v=3">
    <link rel="stylesheet" href="assets/css/boards-plus-b.css?v=5">
    <link rel="stylesheet" href="assets/css/boards-plus-a.css?v=2">
    <link rel="stylesheet" href="assets/css/boards-fonds.css?v=2">
    <link rel="stylesheet" href="assets/css/fonds-partout.css?v=3">
    <link rel="stylesheet" href="assets/css/fond-degrade.css?v=2"><!-- 🌈 dégradé derrière le motif, 📑 fonds par onglet, la Carte autour de la carte (app-fond-degrade.js, app-fond.js) --><!-- 🧩 la grille commune des fonds dans les autres outils (app-fond-partout.js) -->
    <link rel="stylesheet" href="assets/css/shape-picker.css?v=1"><!-- 📚 le sélecteur de formes commun (avatar, traits de cadre, fonds) -->
    <link rel="stylesheet" href="assets/css/ui-objets.css?v=3"><!-- 🗂 Calques et éléments (panneau commun des éditeurs) -->
    <link rel="stylesheet" href="assets/css/artist.css?v=8">
    <link rel="stylesheet" href="assets/css/onglets.css?v=26">
    <link rel="stylesheet" href="assets/css/catalogue-plus.css?v=3">
    <link rel="stylesheet" href="assets/css/audit-chrono.css?v=2">
    <link rel="stylesheet" href="assets/css/audit-listes.css?v=5">
    <link rel="stylesheet" href="assets/css/audit-recherche.css?v=8">
    <link rel="stylesheet" href="assets/css/recherche-carte.css?v=3">
    <link rel="stylesheet" href="assets/css/audit-enquetes.css?v=7">
    <link rel="stylesheet" href="assets/css/battue-plus.css?v=4"><!-- 🔦 Battue, ce qui s’ajoute (heritage-battue-plus.js) -->
    <link rel="stylesheet" href="assets/css/enquetes-six.css?v=1"><!-- 🕵️ Enquêtes : grille 3 × 2, 📷 Enquête photo, 📌 Pistes -->
    <link rel="stylesheet" href="assets/css/enquete-perso.css?v=14"><!-- 🧩 page d’une enquête à la carte -->
    <link rel="stylesheet" href="assets/css/enquete-blocs2.css?v=2"><!-- 🧱 15 blocs de plus pour une enquête (frères et oncles, entourage, mur d’enquête…) -->
    <link rel="stylesheet" href="assets/css/blocs-communs34.css?v=3"><!-- 🧱 blocs riches, lots 3 et 4 (enquête et fiches) -->
    <link rel="stylesheet" href="assets/css/blocs-communs56.css?v=3"><!-- 🧱 blocs riches, lots 5 et 6 (enquête et fiches) -->
    <link rel="stylesheet" href="assets/css/enquete-modeles.css?v=4"><!-- 🗂 modèles d’enquête et blocs du lot 7 -->
    <link rel="stylesheet" href="assets/css/blocs-enquetes-2.css?v=3"><!-- 🧱 blocs d’enquête, 2e série (enquête et fiches) -->
    <link rel="stylesheet" href="assets/css/blocs-fisc.css?v=2"><!-- 🧾 La mort vue par le fisc (enquête, fiche, pièces numérotées) -->
    <link rel="stylesheet" href="assets/css/greffes.css?v=1">
    <link rel="stylesheet" href="assets/css/bureaux.css?v=2"><!-- les greffes des archives : la faute d’un acte, la mention marginale -->
    <link rel="stylesheet" href="assets/css/blocs-modeles-3.css?v=2"><!-- 🧩 pièces des modèles de blocs, 3e série : photo numérotée, âges et durées calculés -->
    <link rel="stylesheet" href="assets/css/blocs-fiches-3.css?v=2"><!-- 📒 blocs des fiches, 3e série (fiches et enquête) -->
    <link rel="stylesheet" href="assets/css/fiches-plus.css?v=2"><!-- 📒 fiches : 10 blocs de plus, mise en page, page de garde -->
    <link rel="stylesheet" href="assets/css/audit-cartes.css?v=17">
    <link rel="stylesheet" href="assets/css/arbre-design.css?v=11"><!-- 🎨 design des arbres (app-arbre-design.js) -->
    <link rel="stylesheet" href="assets/css/arbre-design-formes.css?v=5"><!-- 🎨 design des arbres ++ : formes, liens, bandes, fonds, « Créer le mien » (app-arbre-design-formes.js) -->
    <link rel="stylesheet" href="assets/css/arbre-calques.css?v=1"><!-- 🎨 calques des vrais arbres : liens en SVG, bande des générations (app-arbre-calques.js) -->
    <link rel="stylesheet" href="assets/css/audit-personnes.css?v=9">
    <link rel="stylesheet" href="assets/css/sources-partagees.css?v=1"><!-- 📎 sources partagées : réutiliser une source, « ↪ Utiliser aussi pour… », liste des Sources (app-sources-partagees.js) -->
    <link rel="stylesheet" href="assets/css/saisie-acte.css?v=4"><!-- 🧾 « Saisir depuis l’acte », 🖼 image de l’acte d’une citation, 👥 « Partager avec… » (app-saisie-acte.js) -->
    <link rel="stylesheet" href="assets/css/sources-partagees-cd.css?v=2"><!-- 🏠 recensement, foyer partagé et 👥 événements partagés (app-sources-partagees-cd.js) -->
    <link rel="stylesheet" href="assets/css/audit-dashboard.css?v=7">
    <link rel="stylesheet" href="assets/css/audit-options.css?v=4">
    <link rel="stylesheet" href="assets/css/anim-studio.css?v=9">
    <link rel="stylesheet" href="assets/css/onglets-plus.css?v=9">
    <link rel="stylesheet" href="assets/css/menu-cache.css?v=1"><!-- 👁 Affichage de la barre de menu : se cache toute seule (app-menu-cache.js) -->
    <link rel="stylesheet" href="assets/css/scene.css?v=3">
    <link rel="stylesheet" href="assets/css/oeuvres.css?v=4">
    <link rel="stylesheet" href="assets/css/profils.css?v=9">
    <link rel="stylesheet" href="assets/css/sciences.css?v=3">
    <link rel="stylesheet" href="assets/css/faces.css?v=3">
    <link rel="stylesheet" href="assets/css/blocs.css?v=3">
    <link rel="stylesheet" href="assets/css/blocs-personne-plus.css?v=3"><!-- 🧩 blocs de la fiche en plus, modèles de l’Éditeur de blocs -->
    <link rel="stylesheet" href="assets/css/fiche-blocs-direct.css?v=4"><!-- 👁 cacher / ＋ ajouter un bloc depuis la fiche -->
    <link rel="stylesheet" href="assets/css/blocs-fenetres.css?v=2"><!-- 🧩 les fenêtres « ajouter / créer un bloc » : une seule mise en page (Nouveau bloc, Fiche, Enquête, bloc composé) -->
    <link rel="stylesheet" href="assets/css/cadres.css?v=23"><!-- 🖌 cadres des blocs, widgets et sections -->
    <link rel="stylesheet" href="assets/css/creations.css?v=3">
    <link rel="stylesheet" href="assets/css/puzzle.css?v=5">
    <link rel="stylesheet" href="assets/css/labyrinthe.css?v=2">
    <link rel="stylesheet" href="assets/css/jeux-famille.css?v=12">
    <link rel="stylesheet" href="assets/css/jeux-patience.css?v=5">
    <link rel="stylesheet" href="assets/css/jeux-plateau.css?v=5">
    <link rel="stylesheet" href="assets/css/jeux-plateau2.css?v=4"><!-- 🟤 Backgammon, 🌰 Awalé, 🔳 Moulin, ✡ Dames chinoises, ⚂ 421 -->
    <link rel="stylesheet" href="assets/css/jeux-plateau3.css?v=3"><!-- ⬡ Hex, ⬢ Fanorona, 🚧 Course à barricades, 🔥 Nim et Marienbad, 🔠 Mots sur la grille -->
    <link rel="stylesheet" href="assets/css/jeux-plateau4.css?v=4"><!-- ☥ Senet, 🏺 Jeu royal d’Ur, 👑 Tablut, 🐘 Échecs chinois -->
    <link rel="stylesheet" href="assets/css/jeux-cartes.css?v=6">
    <link rel="stylesheet" href="assets/css/jeux-cartes2.css?v=4"><!-- 🂡 Nain jaune, Bataille corse, Pouilleux ; 📝 Petits papiers -->
    <link rel="stylesheet" href="assets/css/jeux-cartes3.css?v=2"><!-- 🂡 Whist, Manille, Rami à poser -->
    <link rel="stylesheet" href="assets/css/jeux-cartes4.css?v=3"><!-- 🂡 Piquet, Écarté, Barbu ; ⚅ Dix mille -->
    <link rel="stylesheet" href="assets/css/jeux-cartes6.css?v=3"><!-- 🂡 Belote coinchée, Tarot à 3 et à 5, Canasta ; 🗺 Aluette, Truc, Bourre, Jass, Scopa -->
    <link rel="stylesheet" href="assets/css/jeux-cartes7.css?v=2"><!-- 🗺 Mus, Briscola, Skat, Cribbage, Tute ; 🐦 Le coucou -->
    <link rel="stylesheet" href="assets/css/jeux-autrefois.css?v=3"><!-- 🦊 Renard et poules, ⛁ Alquerque, ☗ Échecs japonais, 💍 Bésigue -->
    <link rel="stylesheet" href="assets/css/jeux-reflexion.css?v=2"><!-- 🔢 2048, 💧 Démineur, 🀄 Mahjong, ⚫ Reversi, ⚪ Go -->
    <link rel="stylesheet" href="assets/css/jeu-trois-tuiles.css?v=3"><!-- 🀄 Jeu des trois tuiles -->
    <link rel="stylesheet" href="assets/css/jeux-cousinade.css?v=3"><!-- 📱 Quiz de la cousinade, 📖 Dictionnaire des vieux mots, 🤥 Le tricheur -->
    <link rel="stylesheet" href="assets/css/jeux-defis.css?v=6"><!-- 📦 Pousse-cartons, 🟫 Pentominos, 🔵 Symboles, 🔢 Le compte est bon, ✏️ Mots en grille -->
    <link rel="stylesheet" href="assets/css/jeux-cartons2.css?v=4"><!-- 📦 Pousse-cartons, partie 2 : salles spéciales -->
    <link rel="stylesheet" href="assets/css/jeux-cartons3.css?v=3"><!-- 📦 Pousse-cartons, partie 3 : les réserves en mouvement -->
    <link rel="stylesheet" href="assets/css/jeux-atelier-niveaux.css?v=3"><!-- 🛠 Pousse-cartons : l'atelier de niveaux (app-jeu-atelier-niveaux.js) -->
    <link rel="stylesheet" href="assets/css/jeux-mots.css?v=3"><!-- 🔎 Mot mystère, 🪢 Pendu, 🔀 Anagrammes, 🔢 Code secret, 🧩 Taquin, 📐 Tangram -->
    <link rel="stylesheet" href="assets/css/jeux-mots2.css?v=3"><!-- 🔤 Le mot le plus long, 🅰️ Petit bac, 🧩 Charades -->
    <link rel="stylesheet" href="assets/css/jeux-mots-memoire.css?v=6"><!-- 🟩 Mot en six essais, 🔠 Lettres voisines, ✍️ Vrai mot de l’acte, 📰 Mots fléchés, 🔮 L’app devine, 🎵 Mélodie, 👀 Kim des visages -->
    <link rel="stylesheet" href="assets/css/jeux-des-rebus.css?v=2"><!-- ♦️ Poker d’as, 🐷 Le cochon, ⚀ Zanzibar, 🔣 Rébus -->
    <link rel="stylesheet" href="assets/css/jeux-reflexes-des.css?v=4"><!-- 📦 Cartons qui tombent, ✉️ Serpent du facteur, 🧱 Mur de briques, 🎲 Dés menteurs, 📦 Ferme la boîte, ⚪ Jacquet, go 19 × 19 -->
    <link rel="stylesheet" href="assets/css/jeux-famille2.css?v=3"><!-- 🃏 7 familles, 🎱 Loto, 📍 Où est-il né ?, 🖼 Portrait qui se dévoile, ⚖️ Plus vieux ?, 🌳 Rebâtir l’arbre -->
    <link rel="stylesheet" href="assets/css/jeux-famille3.css?v=4"><!-- 🧬 Quel lien de parenté ?, ✍️ Memory des signatures, 👶 Le prénom de quelle époque ?, 🛠 Le bon métier -->
    <link rel="stylesheet" href="assets/css/jeux-casse-tete.css?v=3"><!-- ▦ Logimages, 🧮 Sudoku, ⚪ Solitaire à billes, 🗼 Tours de Hanoï, 💡 Interrupteurs -->
    <link rel="stylesheet" href="assets/css/jeux-casse-tete2.css?v=2"><!-- ➕ Kakuro, 🌉 Les ponts entre les îles, 🔲 Grille binaire, ≶ Plus grand, plus petit, 🚗 Embouteillage -->
    <link rel="stylesheet" href="assets/css/jeux-casse-tete4a.css?v=2"><!-- ➰ La boucle, 🏝 Îles et mer, 🌑 Ombres -->
    <link rel="stylesheet" href="assets/css/jeux-casse-tete4b.css?v=2"><!-- ⛺ Tentes et arbres, ➗ Calcul en cages, ⭐ Étoiles cachées -->
    <link rel="stylesheet" href="assets/css/jeux-trad.css?v=3"><!-- 🎲 jeux traditionnels : le cadre commun, les téléphones, le tableau des points -->
    <link rel="stylesheet" href="assets/css/jeux-logique-petits.css?v=3"><!-- 💞 Relie les couples, 💎 Trois pareils en ligne, 🧮 sudoku tueur et irrégulier, 🧸 Pour les petits -->
    <link rel="stylesheet" href="assets/css/bunker.css?v=22">
    <link rel="stylesheet" href="assets/css/bunker-plusA.css?v=1">
    <link rel="stylesheet" href="assets/css/bunker-plusB.css?v=2">
    <link rel="stylesheet" href="assets/css/bunker-plusC.css?v=2">
    <link rel="stylesheet" href="assets/css/graphs.css?v=1">
    <link rel="stylesheet" href="assets/css/apparence.css?v=12">
    <link rel="stylesheet" href="assets/css/liens-style.css?v=2"><!-- 🔗 Style des liens : le cadre de réglage -->
    <link rel="stylesheet" href="assets/css/noms-dates.css?v=1"><!-- ✍️ 📅 Noms et dates : le cadre de réglage -->
    <link rel="stylesheet" href="assets/css/couleurs-distances.css?v=1"><!-- 🎨 couleurs des lignes de la liste Personnes, 📏 unité des distances -->
    <link rel="stylesheet" href="assets/css/icone-app.css?v=1"><!-- 🎨 Icône de l’app (app-icone-app.js) -->
    <link rel="stylesheet" href="assets/css/barres.css?v=8"><!-- ⚙ barres d’actions à la carte -->
    <link rel="stylesheet" href="assets/css/menus.css?v=2"><!-- ⚙ menus d’actions à la carte -->
    <link rel="stylesheet" href="assets/css/reorder-search.css?v=6"><!-- 🔍 chercher dans les listes à ranger -->
    <link rel="stylesheet" href="assets/css/aller-vers.css?v=2"><!-- 🔗 « Aller vers… » dans le ⋯ des listes -->
    <link rel="stylesheet" href="assets/css/aide-haut.css?v=5">
    <link rel="stylesheet" href="assets/css/carres.css?v=3"><!-- 🕰 ⌚ ⋯ les carrés de la barre du haut -->
    <link rel="stylesheet" href="assets/css/ecouter-podcasts.css?v=2"><!-- 🎧 le carré Écouter et Mes podcasts -->
    <link rel="stylesheet" href="assets/css/services-cle.css?v=2"><!-- 🔌 Services avec ma clé -->
    <link rel="stylesheet" href="assets/css/carre-pipette.css?v=3"><!-- 💧 le carré Pipette, ⭐ Mes couleurs dans la fenêtre des couleurs -->
    <link rel="stylesheet" href="assets/css/barre-infos.css?v=1"><!-- 🕘 les infos de la barre du haut : heure, date, nombres -->
    <link rel="stylesheet" href="assets/css/glyphes.css?v=2"><!-- Ω Caractères spéciaux, le panneau commun (app-glyphes.js) -->
    <link rel="stylesheet" href="assets/css/carres-suite.css?v=2"><!-- 💾 🔎 👶 … 🙈 🌙 💬 № 🗑 📛 les carrés de la suite (maquette carres-plus) -->
    <link rel="stylesheet" href="assets/css/archives.css?v=2"><!-- 🗜 Compresser / 📂 Ouvrir une archive -->
    <link rel="stylesheet" href="assets/css/colis.css?v=4"><!-- 📦 Colis (app-colis.js) -->
    <link rel="stylesheet" href="assets/css/petits-outils.css?v=4"><!-- 🧰 Petits outils, 🎞 Faiseur de GIF, 😂 Mèmes, 🔤 Outils texte -->
    <link rel="stylesheet" href="assets/css/outils-b.css?v=2"><link rel="stylesheet" href="assets/css/ranger-mail.css?v=2"><!-- 📧 Ranger un mail reçu --><link rel="stylesheet" href="assets/css/infos-fichier.css?v=2"><!-- ℹ️ Infos du fichier --><!-- 🧰 Petits outils, lot B : 👁 Regarder, ▦ QR, 📷 Lire, 🔢 Numéros, 🎨 Palette, ⏳ Compte à rebours, 🎙 Transcrire -->
    <link rel="stylesheet" href="assets/css/notes-rapides.css?v=3"><!-- 📝 Notes rapides (panneau flottant) -->
    <link rel="stylesheet" href="assets/css/liens-outils2.css?v=3"><!-- 🔗 Liens entre outils, 2e lot -->
    <link rel="stylesheet" href="assets/css/liens-outils.css?v=1"><!-- 🔗 Liens entre outils (↗, bandeaux, « C’est peut-être … ? ») -->
    <link rel="stylesheet" href="assets/css/relecture-lieu.css?v=3"><!-- 🔎 Relecture d’une fiche, 📍 Fiche d’un lieu -->
    <link rel="stylesheet" href="assets/css/manques-lieux.css?v=1"><!-- 🪆 Lieux emboîtés, 📤 Nimègue v3 -->
    <link rel="stylesheet" href="assets/css/sections.css?v=9">
    <link rel="stylesheet" href="assets/css/transcribe.css?v=33">
    <link rel="stylesheet" href="assets/css/atelier-idees.css?v=7">
    <link rel="stylesheet" href="assets/css/atelier-plus2.css?v=4">
    <link rel="stylesheet" href="assets/css/atelier-registre.css?v=1"><!-- 📚 un registre entier : statistiques, carte des lieux, répertoire des notaires -->
    <link rel="stylesheet" href="assets/css/atelier-plus3.css?v=5">
    <link rel="stylesheet" href="assets/css/atelier-pages-noms.css?v=2">
    <link rel="stylesheet" href="assets/css/enquete-photo.css?v=15">
    <link rel="stylesheet" href="assets/css/annonce.css?v=3"><!-- 📣 Préparer une annonce -->
    <link rel="stylesheet" href="assets/css/enquete-photo-video.css?v=3">
    <link rel="stylesheet" href="assets/css/enquete-photo-galeries.css?v=14">
    <link rel="stylesheet" href="assets/css/enquete-photo-voir.css?v=5">
    <link rel="stylesheet" href="assets/css/enquete-photo-plaques.css?v=4">
    <link rel="stylesheet" href="assets/css/enquete-photo-guides2.css?v=3">
    <link rel="stylesheet" href="assets/css/enquete-photo-plus8.css?v=1">
    <link rel="stylesheet" href="assets/css/enquete-photo-plus9.css?v=1">
    <link rel="stylesheet" href="assets/css/albums.css?v=5">
    <link rel="stylesheet" href="assets/css/liseuse.css?v=7">
    <link rel="stylesheet" href="assets/css/import-dossier.css?v=3">
    <link rel="stylesheet" href="assets/css/photomaps.css?v=11">
    <link rel="stylesheet" href="assets/css/shortcuts.css?v=5">
    <link rel="stylesheet" href="assets/css/meteo.css?v=6">
    <link rel="stylesheet" href="assets/css/services-cle2.css?v=4"><!-- 🔑 services avec ma clé, série 2 -->
    <link rel="stylesheet" href="assets/css/histoire.css?v=2">
    <link rel="stylesheet" href="assets/css/terroir.css?v=2">
    <link rel="stylesheet" href="assets/css/terre-mots.css?v=4">
    <link rel="stylesheet" href="assets/css/veille-synchro.css?v=5">
    <link rel="stylesheet" href="assets/css/pistes-branches-celebres.css?v=2">
    <link rel="stylesheet" href="assets/css/connexions.css?v=16">
    <link rel="stylesheet" href="assets/css/paniers.css?v=8"><!-- 🧺 l’onglet Paniers -->
    <link rel="stylesheet" href="assets/css/assistant-ia.css?v=6">
    <link rel="stylesheet" href="assets/css/ia-en-ligne.css?v=2"><!-- 🤖 IA en ligne avec ta propre clé -->
    <link rel="stylesheet" href="assets/css/comptes-famille.css?v=3">
    <link rel="stylesheet" href="assets/css/rapports.css?v=4">
    <link rel="stylesheet" href="assets/css/lot8-monde-village.css?v=1">
    <link rel="stylesheet" href="assets/css/lot10-voir-village.css?v=2">
    <link rel="stylesheet" href="assets/css/telech-a.css?v=3">
    <link rel="stylesheet" href="assets/css/lot9-sons-enfance.css?v=2">
    <link rel="stylesheet" href="assets/css/especes-animales.css?v=4"><!-- 🐾 Espèces animales et 🌱 plantes (heritage-especes-animales.js) -->
    <link rel="stylesheet" href="assets/css/lot8-soldats-noms.css?v=1">
    <link rel="stylesheet" href="assets/css/lot9-monde-coutumes.css?v=1">
    <link rel="stylesheet" href="assets/css/lot10-regles-actes.css?v=2">
    <link rel="stylesheet" href="assets/css/lot-o-arbre.css?v=3">
    <link rel="stylesheet" href="assets/css/lot10-terre-gens.css?v=1">
    <link rel="stylesheet" href="assets/css/commune-reseau.css?v=2">
    <link rel="stylesheet" href="assets/css/lot10-objets-traces.css?v=2">
    <link rel="stylesheet" href="assets/css/telech-d.css?v=3">
    <link rel="stylesheet" href="assets/css/telech-c.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-b.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-e.css?v=2">
    <link rel="stylesheet" href="assets/css/telech-f.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-h.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-g.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-i.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-m.css?v=1">
    <link rel="stylesheet" href="assets/css/lot-n2.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-k.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-l.css?v=1">
    <link rel="stylesheet" href="assets/css/telech-j.css?v=1">
    <link rel="stylesheet" href="assets/css/donnees-ouvertes-plus.css?v=3">
    <link rel="stylesheet" href="assets/css/noms-lieux-monde.css?v=1">
    <link rel="stylesheet" href="assets/css/epoque-travail.css?v=1">
    <link rel="stylesheet" href="assets/css/lot8-ciel-metier.css?v=1">
    <link rel="stylesheet" href="assets/css/pays-memoire.css?v=2">
    <link rel="stylesheet" href="assets/css/brevets-annuaires.css?v=2">
    <link rel="stylesheet" href="assets/css/droit-pouvoir.css?v=1">
    <link rel="stylesheet" href="assets/css/tout-sur.css?v=6">
    <link rel="stylesheet" href="assets/css/boussole-rues.css?v=2">
    <link rel="stylesheet" href="assets/css/gedcom-rapport.css?v=2">
    <link rel="stylesheet" href="assets/css/export-diagnostic.css?v=1">
    <link rel="stylesheet" href="assets/css/commune-culture.css?v=4">
    <link rel="stylesheet" href="assets/css/chateaux-territoires.css?v=3">
    <link rel="stylesheet" href="assets/css/fiche-edifice.css?v=5">
    <link rel="stylesheet" href="assets/css/histoire-autour.css?v=1">
    <link rel="stylesheet" href="assets/css/listes-donnees.css?v=7">
    <link rel="stylesheet" href="assets/css/listes-themes.css?v=10">
    <link rel="stylesheet" href="assets/css/donnees-maj.css?v=4">
    <link rel="stylesheet" href="assets/css/donnees-recap.css?v=4"><!-- 📊 Récap des données -->
    <link rel="stylesheet" href="assets/css/donnees-onglet.css?v=1"><!-- 📊 l’onglet Données : sa colonne de gauche -->
    <link rel="stylesheet" href="assets/css/diagrammes-onglet.css?v=6"><!-- 📈 l’onglet Diagrammes : la colonne, les vignettes, l’éditeur dans la page -->
    <link rel="stylesheet" href="assets/css/diagrammes-dossiers.css?v=1"><!-- 📁 dossiers et sous-dossiers des diagrammes (maquette docs/design/diagrammes-dossiers.html) -->
    <link rel="stylesheet" href="assets/css/donnees-plus.css?v=10"><!-- 📊 Données, en plus -->
    <link rel="stylesheet" href="assets/css/guerres-temps.css?v=3"><!-- ▶ Dans le temps -->
    <link rel="stylesheet" href="assets/css/listes-personnes.css?v=3">
    <link rel="stylesheet" href="assets/css/metiers-rivieres.css?v=3">
    <link rel="stylesheet" href="assets/css/lieux-patrimoine.css?v=2">
    <link rel="stylesheet" href="assets/css/commune-plus.css?v=2">
    <link rel="stylesheet" href="assets/css/terre-quotidien.css?v=2">
    <link rel="stylesheet" href="assets/css/carto-territoires.css?v=4">
    <link rel="stylesheet" href="assets/css/monographie-plus.css?v=2">
    <link rel="stylesheet" href="assets/css/adn-livres.css?v=1">
    <link rel="stylesheet" href="assets/css/ciel-heure.css?v=1">
    <link rel="stylesheet" href="assets/css/bases-officielles.css?v=2">
    <link rel="stylesheet" href="assets/css/prenoms-pays.css?v=2">
    <link rel="stylesheet" href="assets/css/insee-donnees.css?v=2">
    <link rel="stylesheet" href="assets/css/place-photos.css?v=3">
    <link rel="stylesheet" href="assets/css/journee.css?v=2">
    <link rel="stylesheet" href="assets/css/suivi.css?v=12">
    <link rel="stylesheet" href="assets/css/suivi-plus2.css?v=5">
    <link rel="stylesheet" href="assets/css/suivi-soins.css?v=3">
    <link rel="stylesheet" href="assets/css/suivi-nature.css?v=4">
    <link rel="stylesheet" href="assets/css/suivi-plus3.css?v=4">
    <link rel="stylesheet" href="assets/css/photo-courriers.css?v=4">
    <link rel="stylesheet" href="assets/css/sante.css?v=1">
    <link rel="stylesheet" href="assets/css/cousinade.css?v=3">
    <link rel="stylesheet" href="assets/css/outils-v4b.css?v=2"><!-- 🧰 outils v4b : organisation de la cousinade, Atelier (commentaires, relecture, registre) -->
    <link rel="stylesheet" href="assets/css/successoral.css?v=12">
    <link rel="stylesheet" href="assets/css/successoral-plus2.css?v=3">
    <link rel="stylesheet" href="assets/css/successoral-plus3.css?v=2"><!-- 🧰 Successions : boîte à outils d’un dossier -->
    <link rel="stylesheet" href="assets/css/successoral-plus4.css?v=2"><!-- 🧮 Successions : quatorze ajouts, bloc partagé « Dossier de succession » -->
    <link rel="stylesheet" href="assets/css/successoral-plus6.css?v=2"><!-- 🧭 Successions : six aides (autres héritiers ?, usufruit, langues, modèles, délais moyens, exemple) -->
    <link rel="stylesheet" href="assets/css/successoral-plus7.css?v=2"><!-- 🧷 Successions : vingt ajouts (onglet Compléments, carnet d’adresses, RGPD…) -->
    <link rel="stylesheet" href="assets/css/successoral-plus8.css?v=2"><!-- ⏳ 🪪 🚦 ⚱️ 🕶 Successions : cinq outils de plus -->
    <link rel="stylesheet" href="assets/css/successoral-plus9.css?v=2"><!-- 📜 🇪🇺 🔎 🗂 … Successions, la suite (22 idées) -->
    <link rel="stylesheet" href="assets/css/complements.css?v=4">
    <link rel="stylesheet" href="assets/css/verrou.css?v=4">
    <link rel="stylesheet" href="assets/css/visibilite.css?v=3">
    <link rel="stylesheet" href="assets/css/etiquettes-partout.css?v=2">
    <link rel="stylesheet" href="assets/css/convertir.css?v=4"><!-- 🔄 Convertir, compresser, Convertisseur -->
    <link rel="stylesheet" href="assets/css/reseau-local.css?v=5">
    <link rel="stylesheet" href="assets/css/harmo-noms.css?v=1"><!-- 🧱 📅 📤 🗑 harmonisation des noms (maquette harmonisation-32) -->
    <link rel="stylesheet" href="assets/css/indicateurs.css?v=4">
    <link rel="stylesheet" href="assets/css/mode-simple.css?v=9">
    <link rel="stylesheet" href="assets/css/formats.css?v=3">
    <link rel="stylesheet" href="assets/css/tableur.css?v=10">
    <link rel="stylesheet" href="assets/css/socface.css?v=4">
    <link rel="stylesheet" href="assets/css/archives-en-ligne.css?v=3">
    <link rel="stylesheet" href="assets/css/semaine.css?v=5">
    <link rel="stylesheet" href="assets/css/ou-chercher.css?v=5">
    <link rel="stylesheet" href="assets/css/ou-chercher-monde.css?v=4">
    <link rel="stylesheet" href="assets/css/archives-dispo.css?v=4">
    <link rel="stylesheet" href="assets/css/recherche-fr.css?v=3">
    <link rel="stylesheet" href="assets/css/preuve.css?v=5">
    <link rel="stylesheet" href="assets/css/calculette.css?v=4">
    <link rel="stylesheet" href="assets/css/lecture-autrefois.css?v=4">
    <link rel="stylesheet" href="assets/css/prenoms-france.css?v=4">
    <link rel="stylesheet" href="assets/css/visite.css?v=1">
    <link rel="stylesheet" href="assets/css/je-veux.css?v=4"><!-- 🧭 Je veux… -->
    <link rel="stylesheet" href="assets/css/cadastre.css?v=5">
    <link rel="stylesheet" href="assets/css/successions.css?v=5">
    <link rel="stylesheet" href="assets/css/plus-famille.css?v=6">
    <link rel="stylesheet" href="assets/css/cartes-outils.css?v=3">
    <link rel="stylesheet" href="assets/css/carte-ajouts.css?v=5"><!-- 🗺 Carte : les ajouts (heritage-carte-ajouts.js) -->
    <link rel="stylesheet" href="assets/css/carte-options-plus.css?v=5"><!-- 🗺 Carte → Options : sections repliables, options de plus, « ＋ Créer une option » -->
    <link rel="stylesheet" href="assets/css/graphiques-onglets.css?v=1"><!-- 📊 les trois onglets de Graphiques (app-graphiques-onglets.js) -->
    <link rel="stylesheet" href="assets/css/tout-chercher.css?v=8"><!-- 🔎 Recherche › Tout chercher (app-tout-chercher.js) ; « Poser une question » sur toute la largeur -->
    <link rel="stylesheet" href="assets/css/tout-chercher-mon.css?v=2"><!-- 🔎 Tout chercher : « 🧩 Mes critères » (app-tout-chercher-mon.js) -->
    <link rel="stylesheet" href="assets/css/carte-libre.css?v=12">
    <link rel="stylesheet" href="assets/css/carte-libre-outils.css?v=6">
    <link rel="stylesheet" href="assets/css/carte-libre-export.css?v=5">
    <link rel="stylesheet" href="assets/css/carte-libre-sig.css?v=5">
    <link rel="stylesheet" href="assets/css/carte-libre-qgis2.css?v=2">
    <link rel="stylesheet" href="assets/css/carte-libre-qgis3.css?v=3">
    <link rel="stylesheet" href="assets/css/carte-styles-sorties.css?v=4"><!-- 🎨 Carte à dessiner : styles avancés, pages, atlas, projets QGIS, projections (heritage-carte-styles*.js, heritage-carte-sorties*.js) -->
    <link rel="stylesheet" href="assets/css/carte-donnees-dessin.css?v=2">
    <link rel="stylesheet" href="assets/css/carte-calculs.css?v=4"><!-- 🖌 Carte à dessiner : calculs, modeleur, 3D, terrain (heritage-carte-calculs*.js, heritage-carte-temps3d*.js) -->
    <link rel="stylesheet" href="assets/css/cartes-separees.css?v=4"><!-- 🗂 Cartes séparées : onglets, tableur, toutes les données (heritage-cartes-separees-ui.js) -->
    <link rel="stylesheet" href="assets/css/lieux-precision.css?v=2">
    <link rel="stylesheet" href="assets/css/cartes-perso.css?v=1">
    <link rel="stylesheet" href="assets/css/cartes-nouvelles.css?v=5">
    <link rel="stylesheet" href="assets/css/communes-monde.css?v=4"><!-- 🏘 communes du monde sur la Carte hors ligne (heritage-communes-monde.js) -->
    <link rel="stylesheet" href="assets/css/metros.css?v=9"><!-- 🚇 métros, trams et gares du monde (heritage-metros.js) -->
    <link rel="stylesheet" href="assets/css/traitement-texte.css?v=11">
    <link rel="stylesheet" href="assets/css/site-web.css?v=24">
    <link rel="stylesheet" href="assets/css/site-web-avb.css?v=2">
    <link rel="stylesheet" href="assets/css/editeurs.css?v=7">
    <link rel="stylesheet" href="assets/css/versions.css?v=4">
    <link rel="stylesheet" href="assets/css/premier.css?v=4">
    <link rel="stylesheet" href="assets/css/apparence-traits.css?v=102" id="lc-frame-css" media="not all">
    <link rel="stylesheet" href="assets/css/designs-gen.css?v=158" id="lc-designs-gen" media="not all">
    <link rel="stylesheet" href="assets/css/designs.css?v=17">
    <link rel="stylesheet" href="assets/css/a-trier.css?v=2">
    <link rel="stylesheet" href="assets/css/colonne-espacement.css?v=3">
    <link rel="stylesheet" href="assets/css/fiche-village-organiser.css?v=4">
    <link rel="stylesheet" href="assets/css/village-blocs-menu.css?v=1"><!-- 🖌 ⋯ de chaque bloc de la fiche d’un village -->
    <link rel="stylesheet" href="assets/css/idees36-c.css?v=5"><!-- 💡 idées par onglet, lot c (heritage-idees36-c*.js) -->
    <link rel="stylesheet" href="assets/css/idees36-b.css?v=4"><!-- 💡 36 idées, lot b (heritage-idees36-b*.js) -->
    <link rel="stylesheet" href="assets/css/idees36-a.css?v=2"><!-- 💡 36 idées, lot a (heritage-idees36-a*.js) -->
    <link rel="stylesheet" href="assets/css/widgets-nouveaux.css?v=2"><!-- 🧩 dix nouveaux widgets du tableau de bord (heritage-widgets-nouveaux.js) -->
    <link rel="stylesheet" href="assets/css/widgets-nouveaux2.css?v=1"><!-- 🧩 douze widgets de plus (heritage-widgets-nouveaux2.js) -->
    <link rel="stylesheet" href="assets/css/villes-carte.css?v=4"><!-- 🏙 la fenêtre « Villes affichées » (heritage-villes-carte.js) -->
    <link rel="stylesheet" href="assets/css/zone-carte.css?v=3"><!-- 🌍 la fenêtre « Choisir la zone » (heritage-zone-carte.js) -->
    <link rel="stylesheet" href="assets/css/cartes-comparer.css?v=3"><!-- ⊞ Comparer : la planche de cartes (heritage-cartes-comparer.js) -->
    <link rel="stylesheet" href="assets/css/battue-carte.css?v=3"><!-- 🗺 Battue « Sur la carte » (heritage-battue-carte.js) -->
    <link rel="stylesheet" href="assets/css/reglages-ouverture.css?v=3"><!-- 🌗 thème qui suit l’ordinateur, 🚪 écran d’ouverture -->
    <link rel="stylesheet" href="assets/css/look-nav.css?v=7"><!-- ✨ Réglages › Look et Navigation : pastilles, texte sélectionné, barres de défilement, interrupteurs, icônes par endroit (app-look-nav.js) -->
    <link rel="stylesheet" href="assets/css/widgets-choisir.css?v=4"><!-- ＋ Choisir un widget, 📏 hauteur d’un widget (heritage-widget-picker.js) -->
    <link rel="stylesheet" href="assets/css/manques-garder.css?v=4"><!-- 🕊 Transmettre, 💾 clé USB, 🗓 entre deux dates, 🧠 par le sens -->
    <link rel="stylesheet" href="assets/css/fiche-widgets.css?v=1"><!-- 🧩 le bloc « Widgets » des fiches et des enquêtes (heritage-fiche-widgets.js) -->
    <link rel="stylesheet" href="assets/css/lecteurs-ecran.css?v=6"><!-- ♿ lecteurs d’écran et clavier : « Aller au contenu », texte caché, contrastes -->
    <link rel="stylesheet" href="assets/css/grandes-idees-a.css?v=3"><!-- 💡 Grandes idées 1-7 : Préparer l’après, plan 3-2-1, objets de valeur -->
    <link rel="stylesheet" href="assets/css/vie-famille.css?v=2"><!-- 🏡 Vie de famille (grandes idées 8-15) : fêtes, deuil, grossesse, toise, semences, classe, chiffres, audio-guide -->
    <link rel="stylesheet" href="assets/css/dossiers-personnes.css?v=2"><!-- 📁 Dossiers de personnes (onglet Personnes) -->
    <link rel="stylesheet" href="assets/css/ranger-trouve.css?v=2"><!-- 📚 Ranger ce qu’on a trouvé : la barre des trois parties -->
    <link rel="stylesheet" href="assets/css/document-lu.css?v=8"><!-- 📄 Un document -->
    <link rel="stylesheet" href="assets/css/registre-entier.css?v=5"><!-- 📚 Tout un registre -->
    <link rel="stylesheet" href="assets/css/trouvailles.css?v=5"><!-- 🧩 Des trouvailles -->
    <link rel="stylesheet" href="assets/css/regarde-la.css?v=11"><!-- 📚 Regarde là, lire une cote -->
    <link rel="stylesheet" href="assets/css/archives-parlent.css?v=1">
    <link rel="stylesheet" href="assets/css/carnets-secours.css?v=2"><!-- 🔒 Carnets confidentiels : mot de passe de secours, feuille à imprimer -->
    <link rel="stylesheet" href="assets/css/carnets-vie.css?v=3"><!-- 📒 Carnets de la vie (les 25 carnets du quotidien : maison, véhicules, cave… mon journal) -->
    <link rel="stylesheet" href="assets/css/inattendues-2a.css?v=2"><!-- 💡 idées inattendues 2, lot a (vidéothèque, liseuse, wiki, roman, messages, mbox, signets, réveil, écran de veille) -->
    <link rel="stylesheet" href="assets/css/ma-musique.css?v=6"><!-- 🎵 Ma musique (lecteur, habillages Vinyle, Cassette, Poste TSF ; mini-lecteur) -->
    <script<?= csp_nonce_attr() ?>>/* 🎨 Designs au choix (app-designs.js) : le style choisi est posé avant le premier dessin, sans clignotement */
    (function(){try{var c=JSON.parse(localStorage.getItem('lcnda-designs-ui-v2')||'null');if(!c||typeof c!=='object'||!c.a)return;var r=document.documentElement,k;
    for(k in c.a)if(/^data-lc-[a-z]+$/.test(k)&&/^[a-z0-9-]{1,20}$/.test(String(c.a[k])))r.setAttribute(k,c.a[k]);
    for(k in c.v||{})if(/^--lc-[a-z0-9-]+$/.test(k)&&/^[#a-z0-9.%() ,-]{1,40}$/i.test(String(c.v[k])))r.style.setProperty(k,c.v[k]);
    var g=document.getElementById('lc-designs-gen');if(g)g.media='all';if(c.a['data-lc-lines']){var s=document.getElementById('lc-frame-css');if(s)s.media='all';}}catch(e){}})();</script>
    <script src="assets/js/app-signes.js?v=3"></script><!-- 🔣 les signes rares sous Linux (sans defer : avant le premier dessin) -->
    <script src="assets/js/app-liens-style-core.js?v=3"></script><!-- 🔗 Style des liens : la feuille posée avant le premier dessin (sans defer) -->
</head>
<body<?= function_exists('kiosk_state') && !empty(kiosk_state()['on']) ? ' class="is-kiosk"' : '' ?>>
<a class="lc-skip-link" href="#workspace" data-skip-link>Aller au contenu</a>
<div class="app-shell<?= $ready ? '' : ' is-not-ready' ?>" id="app">
    <header class="topbar">
        <a class="brand" href="#dashboard" aria-label="Accueil de la généalogie">
            <span id="brand-firstname">MA</span><strong id="brand-lastname">FAMILLE</strong><small>GÉNÉALOGIE</small>
        </a>
        <nav class="main-nav" aria-label="Navigation principale">
            <button class="nav-item is-active" data-module="dashboard"><span>01</span>Tableau de bord</button>
            <button class="nav-item" data-module="personnes"><span>02</span>Personnes</button>
            <button class="nav-item" data-module="animaux"><span>02</span>🐾 Animaux</button>
            <button class="nav-item" data-module="suivi"><span>02</span>🐾 Suivi des animaux</button>
            <button class="nav-item" data-module="documents"><span>02</span>📄 Documents</button>
            <button class="nav-item" data-module="catalogue"><span>02</span>🎨 Catalogue raisonné</button>
            <button class="nav-item" data-module="successoral"><span>02</span>⚖️ Recherche d’héritiers</button>
            <button class="nav-item" data-module="graphiques"><span>03</span>Graphiques</button>
            <button class="nav-item" data-module="diagrammes"><span>03</span>📈 Diagrammes</button>
            <button class="nav-item" data-module="carte"><span>04</span>Carte</button>
            <button class="nav-item" data-module="listes"><span>05</span>Listes</button>
            <button class="nav-item" data-module="donnees"><span>05</span>📊 Données</button>
            <button class="nav-item" data-module="recueils"><span>05</span>📚 Recueils</button>
            <button class="nav-item" data-module="villages"><span>05</span>🏘️ Fiche d’un village</button>
            <button class="nav-item" data-module="depouillements"><span>05</span>📑 Dépouillements</button>
            <button class="nav-item" data-module="agenda"><span>05</span>🗓 Mon agenda</button>
            <button class="nav-item" data-module="calendrier"><span>05</span>📜 Calendrier de la famille</button>
            <button class="nav-item" data-module="chronologie"><span>06</span>Chronologie</button>
            <button class="nav-item" data-module="recherche"><span>07</span>Recherche</button>
            <button class="nav-item" data-module="enquetes"><span>08</span>Enquêtes</button>
            <button class="nav-item" data-module="fiches"><span>08</span>📒 Fiches</button>
            <button class="nav-item" data-module="paniers"><span>08</span>🧺 Paniers</button>
            <button class="nav-item" data-module="adn"><span>08</span>🧬 ADN</button>
            <button class="nav-item" data-module="comparaison"><span>09</span>Comparaison</button>
            <button class="nav-item" data-module="jeu"><span>09</span>🎲 Jeux</button>
            <button class="nav-item" data-module="tresors"><span>09</span>✨ Trésors</button>
            <button class="nav-item" data-module="musique"><span>09</span>🎵 Ma musique</button>
            <button class="nav-item" data-module="maintenance"><span>10</span>Réglages</button>
        </nav>
        <div class="topbar-meta">
            <button type="button" class="screen-tool" id="side-panel-open" title="Diviser l’écran en deux — ou ⇧ + Entrée dans la recherche rapide" aria-label="Diviser l’écran en deux"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" stroke-width="2"/></svg></button>
            <button type="button" class="screen-tool" id="new-window-open" title="Ouvrir cet écran dans une nouvelle fenêtre" aria-label="Ouvrir dans une nouvelle fenêtre"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="7" width="14" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 4h10v10" fill="none" stroke="currentColor" stroke-width="2"/><line x1="20" y1="4" x2="12" y2="12" stroke="currentColor" stroke-width="2"/></svg></button>
            <button type="button" class="screen-tool" id="kiosk-toggle" title="Mode consultation : la famille peut tout parcourir sans rien modifier" aria-label="Mode consultation"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></button>
            <button type="button" class="screen-tool ms-entry" id="mode-simple-open" hidden title="Mode grand-parent : montrer l’arbre à quelqu’un qui n’est pas à l’aise avec l’ordinateur (gros boutons, rien à modifier)" aria-label="Mode grand-parent"><span aria-hidden="true">🧓</span><span class="ms-entry-t">Mode grand-parent</span></button>
            <button type="button" class="screen-tool" id="report-problem-open" data-report-problem title="Signaler un bug : décris ce qui ne marche pas, un rapport technique sans ta généalogie est préparé" aria-label="Signaler un bug"><span aria-hidden="true">🐞</span></button>
            <button type="button" class="screen-tool succ-bell-btn" id="succ-bell-open" hidden title="Échéances du jour" aria-label="Échéances du jour" aria-haspopup="dialog" aria-expanded="false"><span aria-hidden="true">🔔</span><span class="succ-bell-n" data-succ-bell-n hidden></span></button>
            <button type="button" class="screen-tool succ-filter-btn" id="succ-filter-open" hidden title="Dossiers de succession : ne montrer qu’un ou plusieurs dossiers" aria-label="Dossiers de succession" aria-haspopup="true"><span aria-hidden="true">⚖️</span><span data-succ-flabel hidden></span></button>
            <button type="button" class="screen-tool genealogy-switch" id="genealogy-switch" title="Mes généalogies : changer, en créer une autre" aria-label="Mes généalogies"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M5 16.5V14h14v2.5M12 11.5V14"/></svg><span data-gen-name hidden></span></button>
            <span class="status-dot"></span>
            <span id="database-status">Base locale</span>
            <span id="lc-infos" class="lc-infos" hidden></span><!-- 🕘 le bloc d’infos réglable (app-barre-infos.js) : caché tant que rien n’est réglé -->
        </div>
    </header>

    <aside class="sidebar" id="sidebar">
        <div class="sidebar-top">
            <div>
                <span class="eyebrow" id="sidebar-index">01 — EXPLORER</span>
                <h1 id="sidebar-title">Personnes</h1>
            </div>
            <button class="icon-button sidebar-toggle" id="sidebar-toggle" aria-label="Replier la liste" title="Replier la liste">←</button>
        </div>
        <div id="sidebar-content" class="sidebar-content">
            <div class="loading-block">Chargement de la base…</div>
        </div>
        <div class="sidebar-footer" id="sidebar-footer"></div>
    </aside>

    <main class="workspace" id="workspace" tabindex="-1">
        <?php if (!$ready): ?>
            <section class="empty-state install-screen" id="install-screen">
                <label class="install-lang" data-i18n-off>🌐 <span data-lc-lang-slot aria-label="Langue · Language"></span></label>
                <span class="eyebrow">INSTALLATION</span>
                <h2>La base généalogique doit être importée.</h2>
                <p>Choisis comment démarrer : importer un fichier existant, ou créer une première personne pour partir d'une base vide.</p>

                <div class="install-options">
                    <div class="install-card">
                        <h3>Importer un fichier</h3>
                        <p class="muted">GEDCOM (.ged, aussi d’Ancestry, MyHeritage, Geneanet), Gramps (.gramps ou paquet .gpkg avec les photos), Hérédis (.hmw ou .heredis), MacFamilyTree (.mftpkg), base LCNDA (.db) ou sauvegarde complète LCNDA (.zip, base + médias). Les fichiers JSON et CSV sont analysés mais pas encore importés.</p>
                        <form id="install-import-form" class="import-form" data-k-import>
                            <label>Fichier
                                <input type="file" name="file" accept=".ged,.gedcom,.gramps,.gpkg,.heredis,.mftpkg,.rmtree,.rmgc,.ftm,.zip,.gdz,.gw,.json,.xml,.gno,.csv,.db,.sqlite">
                            </label>
                            <button class="button" type="submit">⤒ Importer</button>
                        </form>
                        <div id="install-import-result"></div>
                    </div>

                    <div class="install-card">
                        <h3>Créer une première personne</h3>
                        <p class="muted">Initialise une base vide avec une première fiche, à compléter ensuite.</p>
                        <form id="install-person-form" class="import-form">
                            <label>Prénom <input type="text" name="first_name" autocomplete="off"></label>
                            <label>Nom <input type="text" name="last_name" autocomplete="off"></label>
                            <button class="button secondary" type="submit">Créer et ouvrir la base</button>
                        </form>
                        <div id="install-person-result"></div>
                    </div>
                </div>
            </section>
        <?php else: ?>
            <section class="loading-screen">
                <div class="ui-spinner" role="status"><span class="ui-spin" aria-hidden="true"></span><span>Ouverture de la généalogie…</span></div><!-- C7 : même dessin que UI.spinner() -->
            </section>
        <?php endif; ?>
    </main>

    <button class="sidebar-reopen" id="sidebar-reopen" aria-label="Afficher la liste">Liste →</button>
</div>

<div class="toast-region" id="toast-region" aria-live="polite"></div>

<dialog class="modal" id="person-dialog">
    <form method="dialog" id="person-form">
        <div class="modal-head"><div><span class="eyebrow">IDENTITÉ</span><h2 id="person-dialog-title">Modifier la personne</h2></div><button class="icon-button" value="cancel" aria-label="Fermer">×</button></div>
        <input type="hidden" name="id">
        <div class="person-kind-choice" data-kind-choice hidden><label><input type="radio" name="kind" value="human" checked> 👤 Une personne</label><label><input type="radio" name="kind" value="animal"> 🐾 Un animal</label><small class="muted">Un animal a une fiche comme une personne (arbre, événements, photos, sources), avec en plus ses caractéristiques d’animal (espèce, race, puce, pedigree…).</small></div>
        <div class="form-grid">
            <label>Prénom<input name="first_name" autocomplete="off"></label>
            <label>Autres prénoms<input name="middle_name" autocomplete="off"></label>
            <label>Nom inscrit<input name="last_name" autocomplete="off"></label>
            <label style="display:none" aria-hidden="true">Groupe patronymique<select name="surname_group_id"></select></label>
            <label>Préfixe<input name="prefix"></label>
            <label>Suffixe<input name="suffix"></label>
            <label>Genre<select name="gender"><option value="unknown">Non renseigné</option><option value="male">Masculin</option><option value="female">Féminin</option><option value="nonbinary">Autre / non binaire</option></select></label>
            <label>Statut<select name="living_status"><option value="unknown">À vérifier</option><option value="living">Vivante</option><option value="deceased">Décédée</option></select></label>
            <label>Mode vérification<select name="verify_status"><option value="normal">Normal</option><option value="verify">À vérifier</option></select></label>
            <label>Métier / activité<input name="occupation"></label>
            <label>Taille<input name="height_text" placeholder="1,72 m, grande, inconnue…"></label>
            <label>Nationalité<input name="nationality"></label>
            <label>Couleur des yeux<input name="eye_color"></label>
            <label>Couleur de peau<input name="skin_color"></label>
            <label>Origine / mention ethnique<input name="ethnicity"></label>
            <label>Mort Pour La France<select name="mort_pour_la_france"><option value="unknown">Inconnu</option><option value="yes">Oui</option><option value="no">Non</option><option value="na">Non applicable</option></select></label>
            <label class="span-2">Description physique<textarea name="physical_description" rows="3"></textarea></label>
            <label class="span-2">N° de référence<input name="reference_number"></label>
            <label class="span-2">Groupe patronymique <small style="font-weight:normal;color:var(--muted)">(choisir un existant ou taper un nouveau nom pour le créer)</small><div class="place-input-wrap" style="position:relative"><input name="new_surname_group" autocomplete="off" placeholder="ex : Dupont" id="new-surname-group-input"><div class="place-suggestions" id="surname-group-suggestions" hidden></div></div></label>
            <input type="hidden" name="heritage_flags" value="1">
            <div class="span-2 person-heritage-flags">
                <span class="person-heritage-flags-title">Blocs à afficher sur la fiche</span>
                <label class="checkbox-line"><input type="checkbox" name="outside_genealogy" value="1"> Hors de ma généalogie <small style="font-weight:normal;color:var(--muted)">(individu utile pour une enquête, mais pas dans ma lignée directe)</small></label>
                <label class="checkbox-line" id="person-artist-line"><input type="checkbox" name="is_artist" value="1" id="person-is-artist"> Artiste <small style="font-weight:normal;color:var(--muted)">(photographe, peintre, écrivain, cinéaste, sculpteur, dramaturge, poète, vidéaste, plasticien, danseur, acteur…)</small>
                    <span id="person-artist-discipline-wrap" style="display:none;margin-left:.6rem">
                        <select name="artist_discipline" id="person-artist-discipline" style="font-size:.85em">
                            <option value="">— Discipline —</option>
                            <option value="photographe">Photographe</option>
                            <option value="peintre">Peintre</option>
                            <option value="ecrivain">Écrivain</option>
                            <option value="cineaste">Cinéaste</option>
                            <option value="sculpteur">Sculpteur</option>
                            <option value="dramaturge">Dramaturge</option>
                            <option value="poete">Poète</option>
                            <option value="videaste">Vidéaste</option>
                            <option value="plasticien">Plasticien</option>
                            <option value="danseur">Danseur</option>
                            <option value="acteur">Acteur</option>
                            <option value="musicien">Musicien</option>
                            <option value="chanteur">Chanteur, chanteuse</option>
                            <option value="compositeur">Compositeur</option>
                            <option value="chef">Chef d’orchestre</option>
                            <option value="groupe">Groupe de musique</option>
                        </select>
                    </span>
                </label>
                <div id="person-artist-display-wrap" style="display:none">
                    <label style="display:inline-flex;align-items:center;gap:.5rem;font-size:.88em">Afficher les événements artistiques dans :
                        <select name="artist_events_display" id="person-artist-events-display" style="font-size:.9em">
                            <option value="events">Le bloc Événements</option>
                            <option value="block">Un bloc Œuvres à part</option>
                            <option value="both">Les deux</option>
                        </select>
                    </label>
                </div>
                <div id="person-military-toggle-wrap" style="display:none">
                    <label class="checkbox-line" id="person-military-toggle-label">
                        <input type="checkbox" name="show_military_block" value="1" id="person-show-military">
                        🎖 Afficher le bloc militaire
                        <small style="font-weight:normal;color:var(--muted)">(informations du registre matricule)</small>
                    </label>
                    <p id="person-military-disabled-hint" style="display:none;margin:.3rem 0 0 1.6rem;font-size:.8em;color:#c00">Activez le bloc militaire dans Réglages → Ordre et visibilité des blocs avant de pouvoir cocher cette option.</p>
                </div>
                <label class="checkbox-line"><input type="checkbox" name="show_voyage_block" value="1"> 🚢 Départs / émigration <small style="font-weight:normal;color:var(--muted)">(voyage, port, navire, destination, liste de passagers, naturalisation, papiers d’émigration, trajet sur la carte)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_placement_block" value="1"> 👶 Enfant placé <small style="font-weight:normal;color:var(--muted)">(mis en nourrice, abandonné, recueilli par l’hospice : lieu, durée, carte)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_heraldry_block" value="1"> 🛡️ Noblesse / blason <small style="font-weight:normal;color:var(--muted)">(armoiries portées : image, blasonnement, devise, titre)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_poilu_block" value="1"> 🎖️ Poilu 14-18 <small style="font-weight:normal;color:var(--muted)">(régiments, blessures, journaux de marche et opérations)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_resistance_block" value="1"> ✊ Résistant <small style="font-weight:normal;color:var(--muted)">(réseau, nom de guerre, arrestation, caches, parcours jour par jour sur la carte, compagnons)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_voter_block" value="1"> 🗳️ Cartes d’électeur <small style="font-weight:normal;color:var(--muted)">(cartes avec photos, commune, bureau de vote, numéros, et toutes les dates où la personne a voté)</small></label>
                <label class="checkbox-line"><input type="checkbox" name="show_language_block" value="1"> 🗣️ Langues <small style="font-weight:normal;color:var(--muted)">(langues parlées par la personne et sa descendance ; s’affiche aussi tout seul quand une langue est connue)</small></label>
            </div>
            <div class="span-2" id="person-identity-empty-wrap"></div>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal" id="military-dialog">
    <form method="dialog" id="military-form">
        <div class="modal-head"><div><span class="eyebrow">MILITAIRE</span><h2 id="military-dialog-title">Informations militaires</h2></div><button class="icon-button" value="cancel" aria-label="Fermer">×</button></div>
        <input type="hidden" name="person_id">

        <div class="form-section-label" style="margin:0 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Documents</div>
        <div class="form-grid">
            <div class="span-2" id="military-media-list"></div>
            <div class="span-2"><button type="button" class="button small secondary" id="military-manage-media-btn">＋ Ajouter ou relier un média</button></div>
        </div>

        <div class="form-section-label" style="margin:0 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Matricule &amp; Recrutement</div>
        <div class="form-grid">
            <label>N° matricule de recrutement<input name="matricule" placeholder="950"></label>
            <label>Classe de mobilisation<input name="classe_mobilisation" placeholder="1896"></label>
            <label class="span-2">Bureau de recrutement<input name="bureau_recrutement" placeholder="Tours, Paris…"></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Décision du Conseil de Révision</div>
        <div class="form-grid">
            <label class="span-2">Décision et motifs<textarea name="decision_conseil" rows="2" placeholder="Propre au service armé…"></textarea></label>
            <label class="span-2">Compris dans la … partie de la liste<input name="compris_liste" placeholder="1ère partie, 1ère portion…"></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Signalement physique</div>
        <div class="form-grid">
            <label>Cheveux<input name="cheveux" placeholder="châtain, brun…"></label>
            <label>Sourcils<input name="sourcils" placeholder="châtain clair…"></label>
            <label>Yeux<input name="yeux" placeholder="bleus, marron…"></label>
            <label>Front<input name="front" placeholder="ordinaire, large…"></label>
            <label>Nez<input name="nez" placeholder="pointu, ordinaire…"></label>
            <label>Bouche<input name="bouche" placeholder="moyenne, grande…"></label>
            <label>Menton<input name="menton" placeholder="rond, carré…"></label>
            <label>Visage<input name="visage" placeholder="ovale, rond…"></label>
            <label>Taille<input name="taille" placeholder="1 m 72 cm"></label>
            <label class="span-2">Marques particulières<input name="marques_particulieres" placeholder="cicatrice au front gauche…"></label>
            <label>Degré d'instruction générale<input name="degre_instruction_gen" placeholder="3, sait lire…"></label>
            <label>Degré d'instruction militaire<input name="degre_instruction_mil" placeholder="exercé, non exercé…"></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Corps d'affectation</div>
        <div class="form-grid">
            <label class="span-2">Dans l'armée active<input name="corps_armee_active" placeholder="90e Rgt d'Inf., 2e Rgt d'Art. de Marine…"></label>
            <label class="span-2">Dans la disponibilité / réserve de l'armée active<input name="corps_disponibilite" placeholder="2e d'Art. de Marine…"></label>
            <label class="span-2">Dans l'armée territoriale et sa réserve<input name="corps_territoriale" placeholder="Groupe 6e du 3e Rgt d'Art. à pied…"></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Époques de passage</div>
        <div class="form-grid">
            <label>Entrée dans l'armée active<input name="date_entree_active" data-ui-date placeholder="15 novembre 1897…"></label>
            <label>Passé dans la disponibilité<input name="date_disponibilite" data-ui-date placeholder="1er oct. 1900…"></label>
            <label>Passé dans la réserve active<input name="date_reserve" data-ui-date placeholder="1er oct. 1910…"></label>
            <label>Passé dans l'armée territoriale<input name="date_territoriale" data-ui-date placeholder="1er oct. 1916…"></label>
            <label>Passé dans la réserve territoriale<input name="date_reserve_territ" data-ui-date placeholder="1er oct. 1920…"></label>
            <label>Libération du service militaire<input name="date_liberation" data-ui-date placeholder=""></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Détail des services et mutations diverses</div>
        <div class="form-grid">
            <label class="span-2">Campagnes, blessures, décorations, actions d'éclat…<textarea name="services_mutations" rows="5" placeholder="Arrivé au corps le 15 novembre 1897… Blessé le 9 septembre 1914, amputation…"></textarea></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Localités successives habitées</div>
        <div class="form-grid">
            <label class="span-2"><textarea name="localites_successives" rows="3" placeholder="25 oct. 1913 — Villaines s/ Seine — Fontainebleau…"></textarea></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Condamnations judiciaires</div>
        <div class="form-grid">
            <label class="span-2"><textarea name="condamnations" rows="2" placeholder="Condamné par jugement… du tribunal correctionnel de Tours…"></textarea></label>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Notes complémentaires</div>
        <div class="form-grid">
            <label class="span-2"><textarea name="notes_militaires" rows="3" placeholder="Remarques libres sur le dossier militaire…"></textarea></label>
        </div>

        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal" id="grave-dialog">
    <form method="dialog" id="grave-form">
        <div class="modal-head"><div><span class="eyebrow">CIMETIÈRE</span><h2 id="grave-dialog-title">Sépulture</h2></div><button class="icon-button" value="cancel" aria-label="Fermer">×</button></div>
        <input type="hidden" name="grave_id">
        <input type="hidden" name="person_id">
        <input type="hidden" name="precise_lat">
        <input type="hidden" name="precise_lon">

        <div class="form-section-label" style="margin:0 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Localisation</div>
        <div class="form-grid">
            <label class="span-2">Cimetière<input name="cemetery_name" placeholder="Cimetière de…"></label>
            <div class="pk-host span-2"><span>Ville</span><div data-place-picker><div class="pk" data-picker="place" data-pk-opts='{"name":"place_id","kind":"place","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="place_id" value=""></div></div><input type="hidden" name="place_name"><input type="hidden" name="country"></div>
            <label class="span-2">Adresse<input name="address" placeholder="Adresse du cimetière"></label>
            <label class="span-2">Emplacement / plan (division, carré, rangée, numéro…)<input name="plan_ref" placeholder="Division 4, carré B, rangée 3, tombe 12…"></label>
        </div>
        <div class="form-grid" id="grave-precise-block"></div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">État d'entretien</div>
        <div class="form-grid">
            <label>État<select name="condition_state">
                <option value="inconnu">Inconnu</option>
                <option value="bon">Bon état</option>
                <option value="moyen">État moyen</option>
                <option value="mauvais">Mauvais état</option>
                <option value="a_restaurer">À restaurer</option>
                <option value="disparu">Disparue</option>
            </select></label>
            <label class="span-2 checkbox-line"><input type="checkbox" name="grave_exists" value="1" checked> La sépulture existe encore aujourd'hui</label>
            <p class="form-help span-2">Si la tombe n'existe plus (reprise de concession, destruction…), décoche cette case : la sépulture reste consultable dans l'historique, et tu peux toujours y rattacher plusieurs personnes.</p>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Photos datées</div>
        <div class="form-grid">
            <div class="span-2" id="grave-media-list"></div>
            <div class="span-2"><button type="button" class="button small secondary" id="grave-manage-media-btn" disabled>＋ Ajouter ou relier une photo</button></div>
        </div>

        <div class="form-section-label" style="margin:1rem 0 .5rem;font-size:.75em;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Notes</div>
        <div class="form-grid">
            <label class="span-2"><textarea name="notes" rows="3" placeholder="Remarques libres sur la sépulture…"></textarea></label>
        </div>

        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="grave-person-dialog">
    <form method="dialog" id="grave-person-form">
        <div class="modal-head"><div><span class="eyebrow">CIMETIÈRE</span><h2>Ajouter une personne à la sépulture</h2></div><button class="icon-button" value="cancel" aria-label="Fermer">×</button></div>
        <input type="hidden" name="grave_id">
        <p class="form-help">Choisis une personne de l'arbre (tombe familiale accueillant plusieurs personnes).</p>
        <div class="form-grid">
            <div class="pk-host span-2"><span>Personne</span><div class="pk" data-picker="person" id="grave-person-search" data-pk-opts='{"name":"selected_person_id","kind":"person","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="selected_person_id" value=""></div></div>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Ajouter</button></div>
    </form>
</dialog>

<dialog class="modal" id="event-dialog">
    <form method="dialog" id="event-form">
        <div class="modal-head"><div><span class="eyebrow">ÉVÉNEMENT</span><h2 id="event-dialog-title">Ajouter un événement</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id">
        <input type="hidden" name="person_id">
        <input type="hidden" name="precise_lat">
        <input type="hidden" name="precise_lon">
        <input type="hidden" name="work_fields">
        <div class="form-grid">
            <label class="span-2" id="event-scope-field" hidden>Portée<select name="event_scope">
                <option value="person">Cette personne</option>
                <option value="family">Le couple / une union</option>
            </select></label>
            <label class="span-2" id="event-family-field" hidden>Union concernée<select name="family_id"></select></label>
            <label class="span-2">Type<select name="event_type_id"></select></label>
            <div class="span-2 event-work-fields" id="event-work-fields" hidden></div>
            <label>Prénom relevé<input name="first_name" autocomplete="off" placeholder="Prénom tel qu’il est dans l’acte"></label>
            <label>Nom relevé<input name="last_name" autocomplete="off" placeholder="Nom tel qu’il est dans l’acte"></label>
            <label>Date telle qu’elle est connue
                <div class="date-text-wrap">
                    <input name="date_text" placeholder="vers 1784, 7 mai 1925, 08/12/1960…" autocomplete="off" data-ui-date="nocal" data-i18n-off>
                    <button type="button" class="icon-button date-picker-toggle" title="Choisir une date dans le calendrier" aria-label="Ouvrir le calendrier">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                    </button>
                    <input type="date" class="date-picker-hidden" aria-hidden="true" tabindex="-1">
                </div>
            </label>
            <label class="checkbox-line date-uncertain-line" title="La date est douteuse : lecture difficile, sources qui se contredisent, âge recalculé…"><input type="checkbox" name="date_uncertain" value="1"> Date incertaine</label>
            <label class="event-time-field">Heure de l’événement<input name="event_time" data-ui-time autocomplete="off" placeholder="à 3 heures du matin, 14 h 30…"><small class="meteo-time-hint" data-meteo-time-hint hidden></small></label>
            <label>Calendrier de cette date<select name="date_calendar">
                <option value="gregorian">Grégorien</option>
                <option value="julian">Julien</option>
                <option value="republican">Républicain</option>
                <option value="islamic">Musulman</option>
                <option value="hebrew">Juif</option>
            </select></label>
            <label>Équivalence automatique<input name="date_converted" readonly placeholder="Calculée si la date est reconnue"></label>
            <label>Date alternative / équivalence<input name="date_alternative" placeholder="Note manuelle, autre lecture…"></label>
            <label>Titre ou précision<input name="title"></label>
            <div class="pk-host span-2"><span>Lieu</span><div data-place-picker><div class="pk" data-picker="place" data-pk-opts='{"name":"place_id","kind":"place","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="place_id" value=""></div></div><input type="hidden" name="place_name"><input type="hidden" name="country" value="France"></div>
            <label>Adresse<input name="address" placeholder="ex. 12 rue de l'Église" autocomplete="off"></label>
            <label>Informations complémentaires<input name="extra_info" placeholder="précisions sur le lieu, l'adresse…" autocomplete="off"></label>
            <div class="span-2 former-place-toggle-wrap">
                <button type="button" class="former-place-toggle" id="former-place-toggle" aria-expanded="false">
                    ＋ Ancien nom ou ancien pays du lieu
                </button>
            </div>
            <div class="span-2 former-place-fields" id="former-place-fields" hidden>
                <div class="form-grid former-place-grid">
                    <label>Ancien nom du lieu<input name="former_place_name" placeholder="ex. Königsberg, Presbourg…" autocomplete="off"></label>
                    <label>Ancien pays<input name="former_country" placeholder="ex. Prusse, Empire austro-hongrois…"></label>
                </div>
            </div>
            <label class="span-2">Description<textarea name="description" rows="4"></textarea></label>
        </div>
        <div class="dialog-labels-block"><span class="section-label">Documents</span><div id="event-media-block"><div id="event-media-list"></div><button type="button" class="button small secondary" id="event-manage-media-btn">＋ Ajouter ou relier un média</button></div></div>
        <div class="dialog-labels-block" id="event-sponsors-section" hidden><span class="section-label">Parrain/Marraine</span><div id="event-sponsors-block"><div id="event-sponsors-list"></div><button type="button" class="button small secondary" id="add-sponsor-btn">＋ Ajouter un parrain / une marraine</button></div></div>
        <div class="dialog-labels-block"><span class="section-label">Témoins</span><div id="event-witnesses-block"><div id="event-witnesses-list"></div><button type="button" class="button small secondary" id="add-witness-btn">＋ Ajouter un témoin</button></div></div>
        <div class="event-signatures form-grid" title="Pour le diagramme « Savoir signer » : qui a signé l’acte (ou « ne sait pas signer »)"><label>✍️ La personne (ou l’époux) a signé<select name="signed1"><option value="">On ne sait pas</option><option value="1">Oui</option><option value="0">Non (ne sait pas signer)</option></select></label><label>✍️ L’épouse a signé (mariage)<select name="signed2"><option value="">On ne sait pas</option><option value="1">Oui</option><option value="0">Non (ne sait pas signer)</option></select></label></div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="event-label-picker"></div></div>
        <div class="dialog-labels-block event-confidence-block"><span class="section-label">Fiabilité du fait</span><div class="event-confidence-grid"><label>Niveau de confiance<select name="fact_confidence"><option value="unknown">Non évalué</option><option value="certain">Certain</option><option value="deduced">Déduit</option><option value="estimated">Estimé</option><option value="doubt">Doute</option></select></label><label>Origine / raisonnement<div class="place-input-wrap event-confidence-origin-wrap"><input name="confidence_origin" id="event-confidence-origin" placeholder="Ex. âge indiqué au mariage de son frère…" autocomplete="off"><div id="event-confidence-person-suggestions" class="place-suggestions" hidden></div></div><small class="form-help">Commence un prénom ou un nom à la fin de la phrase pour le compléter.</small></label><div class="span-2 event-confidence-media-field pk-host"><span>Média de preuve <small>(facultatif)</small></span><div class="pk" data-picker="media" id="event-confidence-media" data-pk-opts='{"name":"confidence_media_id","kind":"media","multiple":false,"placeholder":"Acte, photo, document… (titre ou nom du fichier)","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="confidence_media_id" value=""></div><small class="form-help">Le lien déjà présent sur une autre fiche est conservé.</small></div></div></div>
        <div class="modal-actions"><button type="button" class="button secondary" id="open-event-type">Nouveau type</button><span class="spacer"></span><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="event-submit">Ajouter</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="media-dialog">
    <form method="dialog" id="media-form" enctype="multipart/form-data">
        <div class="modal-head"><div><span class="eyebrow">DOCUMENTS</span><h2 id="media-dialog-title">Ajouter des médias</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="person_id">
        <input type="hidden" name="investigation_id">
        <input type="hidden" name="battue_item_id">
        <div class="form-grid one-column">
            <label>Relier à<select name="event_id"><option value="">La fiche entière</option></select></label>
            <label id="media-census-label">Ou à un recensement<select name="census_id"><option value="">Aucun recensement</option></select></label>
            <label id="media-create-event-toggle" class="checkbox-line"><input type="checkbox" name="create_event" value="1"> Créer un événement pour ce média</label>
            <div id="media-create-event-fields" class="nested-fields" hidden>
                <label>Type d’événement<select name="create_event_type_id"></select></label>
                <label>Date<input name="create_event_date" placeholder="7 mai 1925" data-ui-date></label>
                <label>Titre<input name="create_event_title" placeholder="Acte trouvé, mention marginale…"></label>
                <label>Lieu<input name="create_event_place" placeholder="Saint-Martin-des-Champs"></label>
                <label>Pays<input name="create_event_country" value="France"></label>
                <label>Description<textarea name="create_event_description" rows="3"></textarea></label>
            </div>
            <div id="media-correspondence-fields" class="nested-fields" hidden>
                <label>Type de correspondance<select name="correspondence_type">
                    <option value="lettre">Lettre</option>
                    <option value="carte_postale">Carte postale</option>
                    <option value="telegramme">Télégramme</option>
                    <option value="carte_voeux">Carte de vœux</option>
                    <option value="faire_part">Faire-part</option>
                    <option value="autre">Autre correspondance</option>
                </select></label>
                <label>Style personnalisé<input name="correspondence_type_custom" placeholder="ex. carte familiale, billet, invitation…"></label>
                <div class="correspondent-picker">
                    <span class="section-label-small">Destinataire(s) / expéditeur(s)</span>
                    <div class="map-route-person-chips correspondent-chips" id="media-correspondent-chips"></div>
                    <input type="text" id="media-correspondent-search" placeholder="Tape un nom pour retrouver une personne de l’arbre…" autocomplete="off">
                    <div class="relation-results correspondent-suggestions" id="media-correspondent-suggestions" hidden></div>
                    <input type="hidden" id="media-correspondent-value" name="correspondent_names" value="[]">
                </div>
                <label>Répond à<select name="correspondence_reply_to_media_id"><option value="">Aucune autre correspondance</option></select></label>
            </div>
            <label>Date du document
                <div class="date-text-wrap">
                    <input name="date_text" placeholder="vers 1917, 7 mai 1916, 08/12/1917…" autocomplete="off" data-ui-date="nocal" data-i18n-off>
                    <button type="button" class="icon-button date-picker-toggle" title="Choisir une date dans le calendrier" aria-label="Ouvrir le calendrier">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                    </button>
                    <input type="date" class="date-picker-hidden" aria-hidden="true" tabindex="-1">
                </div>
            </label>
            <label>Calendrier de cette date<select name="date_calendar">
                <option value="gregorian">Grégorien</option>
                <option value="julian">Julien</option>
                <option value="republican">Républicain</option>
            </select></label>
            <label>Titre commun<input name="title" placeholder="Acte de naissance, portrait…"></label>
            <label class="checkbox-line"><input type="checkbox" name="is_person_photo" value="1"> Photo de la personne</label>
            <label>Nature du média<select name="media_subject_type">
                <option value="">Document / média standard</option>
                <option value="grave_photo">Photo de tombe</option>
                <option value="war_memorial_photo">Photo de monument aux morts</option>
                <option value="voter_card">Carte d’électeur</option>
                <option value="id_card">Carte d’identité</option>
                <option value="driving_permit">Permis de conduire</option>
            </select></label>
            <label class="checkbox-line"><input type="checkbox" name="group_upload" value="1"> Regrouper les fichiers de cet upload dans un même média à faces multiples</label>
            <label class="checkbox-line" id="media-postcard-pair-label"><input type="checkbox" name="postcard_pair" value="1"> Carte postale recto/verso (2 images : recto puis verso)</label>
            <label>Référence / cote du document<input name="document_reference" placeholder="AD75, 5Mi…, registre 3E…"></label>
            <label>Nom du registre ou livre<input name="document_title" placeholder="Paris, Table décennale 1881-1891"></label>
            <label>Lien web<input name="document_url" type="url" placeholder="https://archives…"></label>
            <label>Page(s) ou vue(s)<input name="document_pages" placeholder="vue 12, pages 42-43"></label>
            <div class="media-upload-section">
                <span class="section-label-small">Fichiers à importer</span>
                <div class="media-upload-buttons">
                    <button type="button" class="button secondary media-pick-files-btn" id="media-pick-files-btn">
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="margin-right:.35em;vertical-align:-.15em"><path fill="none" stroke="currentColor" stroke-width="2" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline fill="none" stroke="currentColor" stroke-width="2" points="14 2 14 8 20 8"/></svg>
                        Fichiers…
                    </button>
                    <button type="button" class="button secondary media-pick-folder-btn" id="media-pick-folder-btn">
                        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="margin-right:.35em;vertical-align:-.15em"><path fill="none" stroke="currentColor" stroke-width="2" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>
                        Dossier…
                    </button>
                </div>
                <input id="media-files-input" name="files[]" type="file" accept="image/*,application/pdf,audio/*,video/*,.aif,.aiff,.aifc" multiple style="display:none">
                <input id="media-folder-input" type="file" accept="image/*,application/pdf,audio/*,video/*,.aif,.aiff,.aifc" multiple webkitdirectory style="display:none">
                <small class="media-drop-hint">📁 ou <b>glisse les fichiers ici</b>, ou colle-les (⌘V)</small>
                <div id="media-files-preview" class="media-files-preview" hidden></div>
            </div>
            <div id="media-investigation-fields" hidden><label>Dossier de l’enquête<select name="investigation_folder_id"></select></label><label>Piste(s) concernée(s)<select name="investigation_item_ids[]" multiple size="6"></select></label><label>Classement<select name="investigation_verdict"><option value="interesting">Intéressant</option><option value="rejected">Rejeté</option></select></label><label>Pourquoi ?<textarea name="investigation_reason" rows="4" placeholder="Intéressant car la date indiquée est 1856…"></textarea></label></div>
        </div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="media-label-picker"></div></div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">⤒ Importer</button></div>
    </form>
</dialog>

<dialog class="modal" id="online-sheet-dialog">
    <form method="dialog" id="online-sheet-form">
        <div class="modal-head"><div><span class="eyebrow">IDENTITÉ</span><h2 id="online-sheet-dialog-title">Ajouter une fiche en ligne</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id">
        <input type="hidden" name="person_id">
        <div class="form-grid">
            <label>Nom de la fiche<input name="label" required placeholder="Geneanet — Jean Dupont, Filae…"></label>
            <label>Site / source<input name="site" placeholder="Geneanet, Filae, FamilySearch…"></label>
            <label class="span-2">Lien web<input name="url" type="url" placeholder="https://…"></label>
            <label class="span-2">Note<textarea name="notes" rows="3"></textarea></label>
        </div>
        <div class="dialog-labels-block online-sheet-search-block" id="online-sheet-search" hidden></div>
        <div class="dialog-labels-block">
            <span class="section-label">Vérification champ par champ</span>
            <p class="muted">Pour chaque information de cette fiche, indique si elle est exacte, inexacte, incomplète, approximative ou inconnue par rapport à ta fiche. Ajoute un commentaire si besoin (ex : « date de mariage inexacte : c’est 1892 et non 1898 »).</p>
            <div id="online-sheet-checks-list"></div>
            <button type="button" class="button small secondary" id="online-sheet-add-field">＋ Ajouter un champ</button>
        </div>
        <div class="dialog-labels-block">
            <span class="section-label">Capture d’écran de l’arbre</span>
            <input type="hidden" name="screenshot_media_id">
            <div id="online-sheet-shot" class="online-sheet-shot"></div>
            <p class="online-sheet-shot-actions"><label class="button small secondary">Choisir une image<input type="file" accept="image/*" id="online-sheet-shot-file" hidden></label> <span class="muted">… ou colle une capture (⌘V / Ctrl+V) dans cette fenêtre. Elle est aussi rangée dans les médias de la fiche.</span></p>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="online-sheet-submit">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="note-dialog">
    <form method="dialog" id="note-form">
        <div class="modal-head"><div><span class="eyebrow">RECHERCHE</span><h2 id="note-dialog-title">Ajouter une note</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id">
        <input type="hidden" name="person_id">
        <div class="form-grid one-column"><label>Titre<input name="title"></label><label>Note<textarea name="body" rows="8" required></textarea></label></div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="note-label-picker"></div></div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="note-submit">Ajouter</button></div>
    </form>
</dialog>

<dialog class="modal" id="source-dialog">
    <form method="dialog" id="source-form">
        <div class="modal-head"><div><span class="eyebrow">SOURCE</span><h2 id="source-dialog-title">Ajouter une source</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id">
        <input type="hidden" name="link_id">
        <input type="hidden" name="person_id">
        <div class="form-grid">
            <label>Type de source<select name="source_type"><option value="internet">Source Internet</option><option value="book">Livre / registre papier</option><option value="archive">Archive sans média</option><option value="testimony">Témoignage</option><option value="other">Autre source</option></select></label>
            <label>Relier à<select name="entity_type"><option value="person">Toute la fiche</option><option value="event">Un événement précis</option></select></label>
            <label class="span-2" id="source-event-label">Événement<select name="event_id"></select></label>
            <label class="span-2">Titre de la source<input name="title" required placeholder="Fiche Geneanet, Paris Table décennale 1881-1891, livre familial…"></label>
            <label class="span-2">Lien web, si disponible<input name="url" type="url" placeholder="https://…"></label>
            <label>Site, archive ou éditeur<input name="website" placeholder="Geneanet, Archives départementales, éditeur…"></label>
            <label>Auteur, contributeur ou déposant<input name="author"></label>
            <label>Date de consultation / publication<input name="accessed_at" placeholder="2026-06-23, 1881-1891…"></label>
            <label>Page ou référence<input name="page"></label>
            <label class="span-2">Informations relevées<textarea name="text" rows="5" placeholder="Résumé ou copie des informations utiles…"></textarea></label>
            <label class="span-2">Note personnelle<textarea name="note" rows="3"></textarea></label>
        </div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="source-label-picker"></div></div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="source-submit">Ajouter la source</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="event-type-dialog">
    <form method="dialog" id="event-type-form">
        <div class="modal-head"><div><span class="eyebrow">PERSONNALISATION</span><h2>Nouveau type</h2></div><button class="icon-button" value="cancel">×</button></div>
        <div class="form-grid one-column">
            <label>Nom du type<input name="label" required placeholder="Jugement de naissance"></label>
            <label>Portée<select name="scope"><option value="person">Personne</option><option value="family">Famille</option></select></label>
            <label>Couleur<input name="color" type="color" value="#0066cc"></label>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Créer le type</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="relation-dialog">
    <form method="dialog" id="relation-form">
        <div class="modal-head"><div><span class="eyebrow">LIEN FAMILIAL</span><h2 id="relation-dialog-title">Ajouter une relation</h2></div><button class="icon-button" value="cancel" aria-label="Fermer">×</button></div>
        <input type="hidden" name="person_id">
        <input type="hidden" name="relation_type">
        <div class="form-grid one-column">
            <label>Utiliser<select name="entry_mode"><option value="existing">Une personne existante</option><option value="new">Créer une nouvelle personne</option><option value="none">Aucun</option><option value="none_suspected">Aucun suspecté</option></select></label>
            <div id="relation-existing-fields">
                <div class="pk-host"><span>Personne</span><div class="pk" data-picker="person" id="relation-search" data-pk-opts='{"name":"related_id","kind":"person","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="related_id" value=""></div></div>
            </div>
            <div id="relation-new-fields" hidden>
                <div class="relation-new-grid"><label>Prénom<input name="new_first_name"></label><label>Nom<input name="new_last_name"></label></div>
                <label>Genre<select name="new_gender"><option value="unknown">Non renseigné</option><option value="male">Masculin</option><option value="female">Féminin</option><option value="nonbinary">Autre / non binaire</option></select></label>
                <label>Statut<select name="new_living_status"><option value="unknown">À vérifier</option><option value="living">Vivante</option><option value="deceased">Décédée</option></select></label>
            </div>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Ajouter la relation</button></div>
    </form>
</dialog>

<dialog class="modal" id="investigation-dialog">
    <form method="dialog" id="investigation-form"><div class="modal-head"><div><span class="eyebrow">ENQUÊTE GÉNÉALOGIQUE</span><h2 id="investigation-dialog-title">Nouvelle enquête</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="id"><input type="hidden" name="person_id"><input type="hidden" name="additional_persons" id="investigation-extra-persons"><div class="form-grid"><label class="span-2">Ce que je cherche<input name="title" required placeholder="Retrouver l’acte de mariage…"></label><label class="span-2">Question précise<textarea name="question" rows="3"></textarea></label><label class="span-2">Ce que je sais déjà<textarea name="known_facts" rows="4"></textarea></label><label class="span-2">Documents déjà disponibles<textarea name="documents" rows="4"></textarea></label><label>État<select name="status"><option value="open">En cours</option><option value="paused">En pause</option><option value="closed">Terminée</option></select></label></div><div class="investigation-extra-persons-section"><div class="investigation-extra-persons-header"><span>Personnes de l’enquête</span><small>L’enquête est rangée dans la fiche de la personne principale. Ajoute les autres (ex. : les deux mariés d’un acte) en principales ou en secondaires.</small></div><div id="investigation-people"></div></div><div class="investigation-extra-persons-section"><div class="investigation-extra-persons-header"><span>Battues liées</span><small>Associe une ou plusieurs battues à cette enquête.</small></div><div class="pk" data-picker="battue" id="investigation-battue-search" data-pk-opts='{"name":"linked_battues","kind":"battue","multiple":true,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="linked_battues" value=""></div></div><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div></form>
</dialog>
<dialog class="modal" id="battue-dialog">
    <form method="dialog" id="battue-form">
        <div class="modal-head"><div><span class="eyebrow">BATTUE</span><h2 id="battue-dialog-title">Nouvelle battue</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id">
        <input type="hidden" name="start_insee_code">
        <input type="hidden" name="linked_persons" id="battue-linked-persons">
        <div class="form-grid">
            <label>Titre<input id="battue-title" name="title" required placeholder="Naissance de Jean Dupont"></label>
            <label><span data-help="Une battue fouille un lieu ou un registre, niveau après niveau, pour tout ce qui touche à la cible : une personne, un couple, un nom de famille, un événement…" data-help-faq="battue">Type de recherche</span><select name="target_type"></select></label>
            <label class="span-2">Ce que l'on cherche<input name="target_text" placeholder="Nom, personne, couple, événement…"></label>
            <div class="pk-host span-2"><span>Commune de départ <small>(commune française)</small></span><div class="pk" data-picker="place" id="battue-commune-search" data-pk-opts='{"name":"battue_commune_pick","kind":"place","multiple":false,"placeholder":"Commune française…","allowFree":false,"allowCreate":false,"roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="battue_commune_pick" value=""></div></div>
            <label><span data-help="Niveau 0 : la cible seule. Niveau 1 : ses parents, enfants et conjoints. Niveau 2 : leurs proches à eux… Plus le nombre est grand, plus la liste à vérifier est longue." data-help-faq="battue">Niveaux à générer</span><select name="max_level"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option><option value="7">7</option><option value="8">8</option><option value="9">9</option><option value="10">10</option></select></label>
            <label>État<select name="status"><option value="open">En cours</option><option value="paused">En pause</option><option value="closed">Terminée</option></select></label>
            <label class="span-2">Notes<textarea name="notes" rows="3"></textarea></label>
        </div>
        <div class="investigation-extra-persons-section">
            <div class="investigation-extra-persons-header"><span>Personnes liées à la battue</span><small>La battue apparaîtra dans la fiche de chaque personne liée.</small></div>
            <div id="battue-person-search"></div>
        </div>
        <div class="investigation-extra-persons-section">
            <div class="investigation-extra-persons-header"><span>Enquêtes liées</span><small>Associe une ou plusieurs enquêtes à cette battue.</small></div>
            <div class="pk" data-picker="investigation" id="battue-investigation-search" data-pk-opts='{"name":"linked_investigations","kind":"investigation","multiple":true,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="linked_investigations" value=""></div>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="battue-submit">Créer la battue</button></div>
    </form>
</dialog>
<dialog class="modal small-modal" id="investigation-item-dialog">
    <form method="dialog" id="investigation-item-form"><div class="modal-head"><div><span class="eyebrow" id="investigation-item-eyebrow">PISTE EXPLORÉE</span><h2 id="investigation-item-dialog-title">Ajouter une piste ou une source</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="investigation_id"><input type="hidden" name="archive_digest_id"><div class="form-grid one-column"><label>Nature<select name="kind"><option value="lead">Piste</option><option value="link">Lien consulté</option><option value="source">Source</option><option value="document">Document</option><option value="note">Note</option></select></label><label>Intitulé<input name="title" required></label><label>Adresse Internet<input name="url" type="url" placeholder="https://…"></label><label>Conclusion<textarea name="notes" rows="5"></textarea></label><label>Résultat<select name="status"><option value="explored">Explorée</option><option value="promising">Prometteuse</option><option value="to_explore_priority">À explorer (prioritaire)</option><option value="to_explore">À explorer (pas prioritaire)</option><option value="closed">Fermée / écartée</option></select></label><div class="reminder-fields"><label>Rappel<select name="reminder_mode"><option value="none">Aucun rappel</option><option value="on">À faire à cette date</option><option value="before">À faire avant cette date</option><option value="after">À faire après cette date</option></select></label><label>Date du rappel<input name="reminder_due_at" type="date"></label><button type="button" class="button small secondary" id="download-investigation-reminder">Télécharger calendrier</button></div><label>Suivi des registres dépouillés <small>(facultatif)</small><input name="archive_digest_search" autocomplete="off" placeholder="Ex : recensement 1921, Vulaines-sur-Seine…"><div class="relation-results" data-investigation-archive-digest-results></div><small data-investigation-archive-digest-selected></small></label><div class="pk-host"><span>Personnes liées</span><div class="pk" data-picker="person" id="investigation-item-person-search" data-pk-opts='{"name":"linked_person_ids","kind":"person","multiple":true,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="linked_person_ids" value=""></div></div></div><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="investigation-item-submit">Ajouter</button></div></form>
</dialog>
<dialog class="modal small-modal" id="investigation-media-dialog">
    <form method="dialog" id="investigation-media-form"><div class="modal-head"><div><span class="eyebrow">MÉDIA D’ENQUÊTE</span><h2>Relier des médias existants</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="investigation_id"><div class="form-grid one-column"><div class="pk-host"><span>Personne</span><div class="pk" data-picker="person" id="inv-media-person-search" data-pk-opts='{"name":"inv_media_person_id","kind":"person","multiple":false,"placeholder":"","allowFree":false,"allowCreate":false,"roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="inv_media_person_id" value=""></div><input type="hidden" name="inv_media_person_name"></div><div id="inv-media-preview-wrap" style="display:none;margin:.4rem 0"><div id="inv-media-preview" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:flex-start"></div></div><label>Média(s)<select name="media_ids[]" multiple size="8" required></select><small>Maintiens ⌘ pour choisir plusieurs médias. Choisis d’abord une personne pour voir ses médias.</small></label><label>Dossier de l’enquête<select name="folder_id" id="investigation-media-folder"></select></label><label>Piste(s) concernée(s)<select name="item_ids[]" multiple size="6"></select><small>Facultatif : un média peut concerner plusieurs pistes.</small></label><label>Classement<select name="verdict"><option value="interesting">Intéressant</option><option value="rejected">Rejeté</option></select></label><label>Pourquoi ?<textarea name="reason" rows="5" required placeholder="Intéressant car la date indiquée est 1856…"></textarea></label></div><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Relier</button></div></form>
</dialog>
<dialog class="modal small-modal" id="investigation-item-event-dialog">
    <form method="dialog" id="investigation-item-event-form"><div class="modal-head"><div><span class="eyebrow">ÉVÉNEMENT D’ENQUÊTE</span><h2>Relier un événement</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="investigation_id"><input type="hidden" name="item_id"><div class="form-grid one-column"><div class="pk-host"><span>Personne</span><div class="pk" data-picker="person" id="investigation-item-event-person-search" data-pk-opts='{"name":"person_id","kind":"person","multiple":false,"placeholder":"","allowFree":false,"allowCreate":false,"roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="person_id" value=""></div></div><label>Événement<select name="event_id" id="investigation-item-event-select" size="8" required></select><small>Choisis d’abord une personne pour voir ses événements.</small></label></div><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="investigation-item-event-submit">Relier</button></div></form>
</dialog>

<dialog class="modal small-modal" id="view-dialog">
    <form method="dialog" id="view-form">
        <div class="modal-head"><div><span class="eyebrow">VUE ENREGISTRÉE</span><h2 id="view-dialog-title">Conserver cette vue</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="module"><input type="hidden" name="config"><input type="hidden" name="view_id">
        <label>Nom de la vue<input name="name" required placeholder="Branche Dupont — 4 générations"></label>
        <div id="view-dialog-colors"></div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="view-label-picker"></div></div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal" id="stats-colors-dialog">
    <form method="dialog" id="stats-colors-form">
        <div class="modal-head"><div><span class="eyebrow">COULEURS</span><h2>Couleurs des statistiques</h2></div><button class="icon-button" value="cancel" type="button">×</button></div>

        <span class="eyebrow">STATISTIQUES</span>
        <strong style="font-size:.95em;display:block;margin:.3rem 0 .4rem">Palette des barres et des colonnes</strong>
        <div class="sc-info" style="display:flex;align-items:center;gap:10px;background:var(--blue-soft);padding:.65rem .9rem;margin-block:.25rem 1.25rem">
            <span style="font-size:1.2em">🎨</span>
            <p style="margin:0;font-size:.83em;color:var(--muted);line-height:1.45"><span id="stats-colors-count">100</span> couleurs utilisées <strong>en séquence</strong> pour colorer les barres et colonnes. Le cycle recommence au-delà de la dernière ; ajoute-en si tu as plus d’éléments.</p>
        </div>
        <div style="display:flex;gap:8px;margin:-.5rem 0 .9rem"><button type="button" class="button small secondary" data-stats-more>＋ 10 couleurs</button><button type="button" class="button small secondary" data-stats-less>− 10 couleurs</button></div>

        <div id="stats-colors-swatches" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:8px 12px;margin-bottom:1.5rem">
        </div>

        <hr style="border:none;border-top:1px solid var(--line-color);margin:1.5rem 0 1.25rem">

        <div style="margin-bottom:1.5rem" class="tc-link">
            <span class="eyebrow">ARBRES</span>
            <strong style="font-size:.95em;display:block;margin:.3rem 0 .4rem">Cases des arbres</strong>
            <p style="margin:0 0 .6rem;font-size:.83em;color:var(--muted);line-height:1.45">Les cases des arbres (forme, couleurs, contenu, liens, fiches sans source) se règlent à un seul endroit.</p>
            <button type="button" class="button small secondary" data-open-tree-design>↗ Ouvrir Créer mon design d’arbre</button>
        </div>

        <div style="margin-bottom:1.5rem">
            <span class="eyebrow">ARBRES</span>
            <strong style="font-size:.95em;display:block;margin:.3rem 0 .4rem">Couleurs par sexe</strong>
            <p style="margin:0 0 1rem;font-size:.83em;color:var(--muted);line-height:1.45">La couleur de chaque sexe sert aux portraits ronds (listes, menu de choix). Le fond et le texte servent à l’éventail, aux liens de parenté et au fond des cases des arbres : le design d’arbre les suit quand tu les changes ici. Rien de tout ça ne touche les Statistiques.</p>
            <div style="display:grid;gap:10px">
                <div style="display:grid;grid-template-columns:minmax(64px,120px) repeat(3,minmax(0,1fr));gap:10px;align-items:center">
                    <strong style="font-size:.85em"></strong>
                    <span style="font-size:.78em;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Couleur</span>
                    <span style="font-size:.78em;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Fond</span>
                    <span style="font-size:.78em;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Texte</span>
                </div>
                <div style="display:grid;grid-template-columns:minmax(64px,120px) repeat(3,minmax(0,1fr));gap:10px;align-items:center">
                    <strong style="font-size:.85em">Hommes</strong>
                    <input type="color" name="gender_male_color" value="#3c78d8" aria-label="Couleur des hommes" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                    <input type="color" name="gender_male_bg" value="#ffffff" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                    <input type="color" name="gender_male_text" value="#000000" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                </div>
                <div style="display:grid;grid-template-columns:minmax(64px,120px) repeat(3,minmax(0,1fr));gap:10px;align-items:center">
                    <strong style="font-size:.85em">Femmes</strong>
                    <input type="color" name="gender_female_color" value="#d9488f" aria-label="Couleur des femmes" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                    <input type="color" name="gender_female_bg" value="#ffffff" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                    <input type="color" name="gender_female_text" value="#000000" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                </div>
                <div style="display:grid;grid-template-columns:minmax(64px,120px) repeat(3,minmax(0,1fr));gap:10px;align-items:center">
                    <strong style="font-size:.85em">Sexe inconnu</strong>
                    <span style="font-size:.8em;color:var(--muted)">gris</span>
                    <input type="color" name="gender_unknown_bg" value="#ffffff" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                    <input type="color" name="gender_unknown_text" value="#000000" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
                </div>
            </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--line-color);margin:1.5rem 0 1.25rem">

        <div style="margin-bottom:1.5rem">
            <span class="eyebrow">IDENTITÉ</span>
            <strong style="font-size:.95em;display:block;margin:.3rem 0 .4rem">Informations affichées dans la section Identité</strong>
            <p style="margin:0 0 1rem;font-size:.83em;color:var(--muted);line-height:1.45">Choisis ce qui s’affiche dans la section Identité de la fiche personne. Ces options ne s’appliquent pas à l’arbre généalogique.</p>
            <div style="display:flex;flex-direction:column;gap:6px;padding:0 2px">
                <label style="display:flex;align-items:center;gap:10px;font-size:.88em;cursor:pointer;padding:8px 12px;border:1.5px solid var(--line-color,#d0d0d0);background:var(--card-bg,#fff);transition:border-color .15s,background .15s">
                    <input type="checkbox" name="identity_show_mort_pour_la_france" style="width:15px;height:15px;flex-shrink:0">
                    <span>🎖 &nbsp;Mort Pour La France <em style="color:var(--muted);font-size:.9em">— défaut : affiché</em></span>
                </label>
                <label style="display:flex;align-items:center;gap:10px;font-size:.88em;cursor:pointer;padding:8px 12px;border:1.5px solid var(--line-color,#d0d0d0);background:var(--card-bg,#fff);transition:border-color .15s,background .15s">
                    <span style="flex:1">≈ &nbsp;Variantes de prénom nom</span>
                    <select name="identity_name_variants_display" style="font-size:.88em;padding:4px 6px;">
                        <option value="if_filled">Afficher seulement si renseigné</option>
                        <option value="always">Afficher</option>
                        <option value="never">Masquer</option>
                    </select>
                </label>
            </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--line-color);margin:0 0 1.25rem">

        <div><div id="stats-colors-presets-list"></div></div>

        <div class="modal-actions">
            <button type="button" class="button secondary" id="stats-colors-reset">↺ Remettre comme au départ</button>
            <button value="cancel" class="button secondary" type="button">Annuler</button>
            <button type="submit" value="default" class="button">Enregistrer</button>
        </div>
    </form>
</dialog>

<dialog class="modal small-modal" id="battue-level-colors-dialog">
    <form method="dialog" id="battue-level-colors-form">
        <div class="modal-head"><div><span class="eyebrow">BATTUE</span><h2>Couleurs des niveaux</h2></div><button class="icon-button" value="cancel" type="button">×</button></div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;margin:0 0 1.25rem">
            <?php for($i=0;$i<=10;$i++): ?>
            <label style="display:flex;align-items:center;gap:8px;font-size:.9em">
                <span style="width:72px;color:var(--muted);font-weight:800">Niveau <?= $i ?></span>
                <input type="color" name="battue_level_<?= $i ?>" value="#0066cc" style="width:100%;height:34px;padding:1px 2px;border:2px solid var(--line-color);border-radius:4px;cursor:pointer">
            </label>
            <?php endfor; ?>
        </div>
        <div><div id="battue-level-colors-presets-list"></div></div>
        <div class="modal-actions">
            <button type="button" class="button secondary" id="battue-level-colors-reset">↺ Remettre comme au départ</button>
            <button value="cancel" class="button secondary" type="button">Annuler</button>
            <button type="submit" value="default" class="button">Enregistrer</button>
        </div>
    </form>
</dialog>

<dialog class="modal small-modal" id="hypothesis-dialog">
    <form method="dialog" id="hypothesis-form"><div class="modal-head"><div><span class="eyebrow">HYPOTHÈSE</span><h2 id="hypothesis-dialog-title">Nouvelle hypothèse</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="id"><input type="hidden" name="person_id"><label>Titre<input name="title" required placeholder="Même personne que…"></label><label>Élément lié<select name="event_id"></select></label><label>Type<select name="type"><option value="identity">Identité / doublon</option><option value="relationship">Relation familiale</option><option value="date">Date</option><option value="place">Lieu</option><option value="other">Autre</option></select></label><label>Fiche liée, si besoin<input name="related_person_id" inputmode="numeric" placeholder="ID personne"></label><label>Confiance<select name="confidence"><option value="medium">Moyenne</option><option value="low">Faible</option><option value="high">Forte</option></select></label><label>État<select name="status"><option value="open">Ouverte</option><option value="confirmed">Confirmée</option><option value="rejected">Rejetée</option></select></label><label>Argument<textarea name="statement" rows="5" placeholder="Pourquoi cette hypothèse existe, ce qui manque pour la confirmer…"></textarea></label><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div></form>
</dialog>

<dialog class="modal small-modal" id="evidence-dialog">
    <form method="dialog" id="evidence-form"><div class="modal-head"><div><span class="eyebrow">PREUVE</span><h2 id="evidence-dialog-title">Nouvelle preuve</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="id"><input type="hidden" name="person_id"><label>Titre<input name="title" required placeholder="Acte de naissance original"></label><label>Sujet<input name="subject" placeholder="Naissance, parents, lieu…"></label><label>Événement lié<select name="event_id"></select></label><label>Source liée<select name="source_id"></select></label><label>Niveau<select name="quality"><option value="unsourced">Non sourcé</option><option value="indirect">Source indirecte</option><option value="original">Acte original</option><option value="concordant">Sources concordantes</option><option value="contradiction">Contradiction</option></select></label><label>Confiance<select name="confidence"><option value="medium">Moyenne</option><option value="low">Faible</option><option value="high">Forte</option></select></label><label>Note<textarea name="note" rows="5"></textarea></label><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div></form>
</dialog>

<dialog class="modal" id="census-dialog">
    <form method="dialog" id="census-form">
        <div class="modal-head"><div><span class="eyebrow">RECENSEMENT</span><h2 id="census-dialog-title">Recensement</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id"><input type="hidden" name="person_id"><input type="hidden" name="year"><input type="hidden" name="is_special" value="0"><input type="hidden" name="precise_lat"><input type="hidden" name="precise_lon">
        <div class="form-grid">
            <label>État<select name="status"><option value="todo">À chercher</option><option value="found">Trouvé</option><option value="not_found">Non trouvé</option><option value="not_born">Pas encore né</option><option value="not_in_france">Pas encore en France</option><option value="dead">Déjà décédé</option></select></label>
            <label>Date précise ou cote<input name="date_text" placeholder="Recensement de 1856, vue 12…"></label>
            <div class="pk-host span-2"><span>Lieu</span><div data-place-picker><div class="pk" data-picker="place" data-pk-opts='{"name":"place_id","kind":"place","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="place_id" value=""></div></div><input type="hidden" name="place_name"><input type="hidden" name="country" value="France"></div>
            <label class="span-2">Adresse<input name="address" placeholder="Rue, hameau, maison…"></label>
            <div class="span-2 event-precise-block" id="census-precise-block"></div>
            <label>Prénom relevé<input name="census_first_name" autocomplete="off" placeholder="Prénom dans le recensement"></label>
            <label>Nom relevé<input name="display_name" placeholder="Nom dans le recensement"></label>
            <label>Âge / année de naissance<input name="age_text" placeholder="42 ans, né en 1814…"></label>
            <label>Ville de naissance<input name="birth_place" placeholder="Ville indiquée dans le recensement"></label>
            <label>Profession<input name="occupation"></label>
            <label>Employeur / entreprise<input name="employer" placeholder="Patron, ferme, atelier, entreprise…"></label>
            <label>Position dans le ménage<input name="household_position" placeholder="chef, épouse, fils…"></label>
            <label>Situation personnelle<input name="personal_status" placeholder="marié, veuve…"></label>
            <label>Nationalité<input name="nationality"></label>
            <label class="span-2">Rubriques supplémentaires<textarea name="extra_info" rows="3"></textarea></label>
            <label class="span-2">Notes de recherche<textarea name="notes" rows="4"></textarea></label>
            <div class="span-2"><button type="button" class="button small secondary" id="census-manage-media-btn">＋ Ajouter ou relier un média</button></div>
        </div>
        <div class="dialog-labels-block" id="census-dialog-household-block"><span class="section-label">Membres du foyer</span><div class="census-household" id="census-dialog-household"></div><button type="button" class="button small secondary" id="census-dialog-add-member">＋ Membre du foyer</button></div>
        <div class="dialog-labels-block"><span class="section-label">Étiquettes</span><div id="census-label-picker"></div></div>
        <div class="census-field-hint" id="census-field-hint"></div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="census-member-dialog">
    <form method="dialog" id="census-member-form">
        <div class="modal-head"><div><span class="eyebrow">FOYER</span><h2 id="census-member-dialog-title">Ajouter un membre</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id"><input type="hidden" name="census_id"><input type="hidden" name="return_person_id">
        <div class="form-grid one-column">
            <div class="pk-host"><span>Fiche existante, si connue</span><div class="pk" data-picker="person" id="census-member-search" data-pk-opts='{"name":"person_id","kind":"person","multiple":false,"placeholder":"","allowFree":false,"allowCreate":"auto","roles":null,"animals":1,"label":""}' data-pk-value="[]"><input type="hidden" name="person_id" value=""></div></div>
            <label>Prénom relevé<input name="member_first_name" autocomplete="off" placeholder="Prénom dans le recensement"></label>
            <label>Nom relevé<input name="display_name" placeholder="Nom dans le recensement"></label>
            <label>Âge / naissance<input name="age_text"></label>
            <label>Ville de naissance<input name="birth_place"></label>
            <label>Profession<input name="occupation"></label>
            <label>Employeur / entreprise<input name="employer"></label>
            <label>Position dans le ménage<input name="household_position"></label>
            <label>Situation personnelle<input name="personal_status"></label>
            <label>Nationalité<input name="nationality"></label>
            <label>Autres informations<textarea name="extra_info" rows="3"></textarea></label>
        </div>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button" id="census-member-submit">Ajouter</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="census-media-dialog">
    <form method="dialog" id="census-media-form" enctype="multipart/form-data">
        <div class="modal-head"><div><span class="eyebrow">RECENSEMENT</span><h2>Gérer les médias</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="census_id"><input type="hidden" name="person_id">
        <label>Médias déjà présents sur cette fiche<select name="media_ids[]" multiple size="7"></select></label>
        <p class="form-help" id="census-media-existing-help">Maintiens ⌘ pour sélectionner plusieurs images ou documents déjà associés à cette personne.</p>
        <hr class="form-separator">
        <p class="form-help">Ou importe directement une nouvelle image / un PDF : il sera ajouté aux médias de la fiche et rattaché à ce recensement.</p>
        <label>Titre commun<input name="title" placeholder="Recensement 1906, acte, photographie…"></label>
        <label>Référence / cote du document<input name="document_reference" placeholder="AD75, 5Mi…, registre 3E…"></label>
        <label>Nom du registre ou livre<input name="document_title" placeholder="Paris, Table décennale 1881-1891"></label>
        <label>Lien web<input name="document_url" placeholder="https://archives…"></label>
        <label>Page(s) ou vue(s)<input name="document_pages" placeholder="vue 12, pages 42-43"></label>
        <label>Images ou PDF<input type="file" name="files[]" multiple accept="image/*,.pdf,application/pdf"></label>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer les médias</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="entity-media-dialog">
    <form method="dialog" id="entity-media-form" enctype="multipart/form-data">
        <div class="modal-head"><div><span class="eyebrow" id="entity-media-eyebrow">DOCUMENTS</span><h2 id="entity-media-title">Gérer les médias</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="entity_type"><input type="hidden" name="entity_id"><input type="hidden" name="person_id">
        <label>Médias déjà présents sur cette fiche<select name="media_ids[]" multiple size="7"></select></label>
        <p class="form-help" id="entity-media-existing-help">Maintiens ⌘ pour sélectionner plusieurs images ou documents déjà associés à cette personne.</p>
        <hr class="form-separator">
        <p class="form-help">Ou importe directement une nouvelle image / un PDF.</p>
        <label>Titre commun<input name="title" placeholder="Acte, photographie…"></label>
        <label>Référence / cote du document<input name="document_reference" placeholder="AD75, 5Mi…, registre 3E…"></label>
        <label>Nom du registre ou livre<input name="document_title" placeholder="Paris, Table décennale 1881-1891"></label>
        <label>Lien web<input name="document_url" placeholder="https://archives…"></label>
        <label>Page(s) ou vue(s)<input name="document_pages" placeholder="vue 12, pages 42-43"></label>
        <label>Images ou PDF<input type="file" name="files[]" multiple accept="image/*,.pdf,application/pdf"></label>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer les médias</button></div>
    </form>
</dialog>
<dialog class="modal small-modal" id="research-note-dialog">
    <form method="dialog" id="research-note-form"><div class="modal-head"><div><span class="eyebrow">JOURNAL</span><h2 id="research-note-dialog-title">Nouvelle entrée</h2></div><button class="icon-button" value="cancel">×</button></div><input type="hidden" name="id"><input type="hidden" name="person_id"><label>Titre<input name="title" required placeholder="Recherche sur les registres de…"></label><label>Ce que j’ai fait<textarea name="body" rows="4"></textarea></label><label>Résultat<textarea name="result" rows="3"></textarea></label><label>Prochaine étape<textarea name="next_step" rows="3"></textarea></label><div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div></form>
</dialog>

<dialog class="modal small-modal" id="battue-alias-dialog">
    <form method="dialog" id="battue-alias-form">
        <div class="modal-head"><div><span class="eyebrow">BATTUE</span><h2 id="battue-alias-title">Commune liée</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id"><input type="hidden" name="battue_id"><input type="hidden" name="insee_code">
        <label>Nom de l'ancienne commune ou subdivision<input name="name" required autocomplete="off" placeholder="Ex : Paris 11, ancienne paroisse…"></label>
        <label>Note<textarea name="note" rows="3" placeholder="Fusion, rattachement, nom historique…"></textarea></label>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="modal small-modal" id="battue-search-dialog">
    <form method="dialog" id="battue-search-form">
        <div class="modal-head"><div><span class="eyebrow">BATTUE</span><h2 id="battue-search-title">Annotation de recherche</h2></div><button class="icon-button" value="cancel">×</button></div>
        <input type="hidden" name="id"><input type="hidden" name="battue_id"><input type="hidden" name="insee_code">
        <label>Commune / subdivision<select name="alias_id"></select></label>
        <label>Type de recherche<select name="record_type"></select></label>
        <label>Période<input name="period" placeholder="1803-1812, 1901…"></label>
        <label>Registre<input name="register" placeholder="Tables décennales, registre NMD…"></label>
        <label>Titre court<input name="title" placeholder="Table décennale, acte à vérifier…"></label>
        <label>Statut<select name="status"></select></label>
        <input type="hidden" name="archive_digest_id">
        <label>Suivi des registres dépouillés <small>(facultatif)</small><input name="archive_digest_search" autocomplete="off" placeholder="Ex : recensement 1921, Vulaines-sur-Seine…"><div class="relation-results" data-battue-archive-digest-results></div><small data-battue-archive-digest-selected></small></label>
        <label>Lien web<input name="url" placeholder="https://archives…"></label>
        <label>Note<textarea name="note" rows="4" placeholder="Ce qui a été vu, homonyme, doute, page à reprendre…"></textarea></label>
        <div class="modal-actions"><button value="cancel" class="button secondary">Annuler</button><button type="submit" value="default" class="button">Enregistrer</button></div>
    </form>
</dialog>

<dialog class="lightbox" id="lightbox">
    <button class="lightbox-close" aria-label="Fermer">×</button>
    <button class="lightbox-arrow lightbox-prev" id="lightbox-prev" aria-label="Image précédente">←</button>
    <button class="lightbox-arrow lightbox-next" id="lightbox-next" aria-label="Image suivante">→</button>
    <div class="lightbox-layout">
        <figure><img id="lightbox-image" alt=""><iframe id="lightbox-pdf" title="Document PDF"></iframe><video id="lightbox-video" controls hidden></video><audio id="lightbox-audio" controls hidden></audio><div id="lightbox-postcard-stack" hidden></div><div id="lightbox-tag-canvas" aria-hidden="true"></div></figure>
        <aside class="lightbox-details">
            <span class="eyebrow" id="lightbox-counter"></span>
            <h2 id="lightbox-caption"></h2>
            <div class="lightbox-attachment-block"><span class="lightbox-attachment-label">RATTACHÉ À</span><div id="lightbox-attachment-list"></div><button type="button" class="button small secondary" id="lightbox-add-link">🔗 Relier à un autre élément</button></div>
            <label class="ui-toggle lightbox-checkbox"><input id="lightbox-person-photo" type="checkbox"><i></i>Photo de la personne</label>
            <label for="lightbox-title">Intitulé du média</label>
            <input id="lightbox-title" class="lightbox-input" placeholder="Acte de mariage, portrait…">
            <label for="lightbox-date">Date du média</label>
            <div class="date-text-wrap">
                <input id="lightbox-date" name="date_text" class="lightbox-input" placeholder="vers 1900, 7 mai 1925…" data-ui-date="nocal" data-i18n-off>
                <button type="button" class="icon-button date-picker-toggle" id="lightbox-date-toggle" title="Choisir une date dans le calendrier" aria-label="Ouvrir le calendrier">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                </button>
                <input type="date" id="lightbox-date-picker" class="date-picker-hidden" aria-hidden="true" tabindex="-1">
            </div>
            <label for="lightbox-date-calendar">Calendrier de cette date</label>
            <select id="lightbox-date-calendar" class="lightbox-input">
                <option value="gregorian">Grégorien</option>
                <option value="julian">Julien</option>
                <option value="republican">Républicain</option>
            </select>
            <div class="lightbox-correspondence-fields">
                <label for="lightbox-correspondence-type">Type de correspondance</label>
                <select id="lightbox-correspondence-type" class="lightbox-input">
                    <option value="">Aucune (pas une correspondance)</option>
                    <option value="lettre">Lettre</option>
                    <option value="carte_postale">Carte postale</option>
                    <option value="telegramme">Télégramme</option>
                    <option value="carte_voeux">Carte de vœux</option>
                    <option value="faire_part">Faire-part</option>
                    <option value="autre">Autre correspondance</option>
                </select>
                <label>Destinataire(s) / expéditeur(s)</label>
                <div class="correspondent-picker">
                    <div class="map-route-person-chips correspondent-chips" id="lightbox-correspondent-chips"></div>
                    <input type="text" id="lightbox-correspondent-search" class="lightbox-input" placeholder="Tape un nom pour retrouver une personne de l’arbre…" autocomplete="off">
                    <div class="relation-results correspondent-suggestions" id="lightbox-correspondent-suggestions" hidden></div>
                    <input type="hidden" id="lightbox-correspondent-value" value="[]">
                </div>
                <label for="lightbox-correspondence-reply">Répond à</label>
                <select id="lightbox-correspondence-reply" class="lightbox-input"><option value="">Aucune autre correspondance</option></select>
            </div>
            <label for="lightbox-media-subject-type">Nature du média</label>
            <select id="lightbox-media-subject-type" class="lightbox-input">
                <option value="">Document / média standard</option>
                <option value="grave_photo">Photo de tombe</option>
                <option value="war_memorial_photo">Photo de monument aux morts</option>
                <option value="voter_card">Carte d’électeur</option>
                <option value="id_card">Carte d’identité</option>
                <option value="driving_permit">Permis de conduire</option>
            </select>
            <label for="lightbox-doc-reference">Référence / cote du document</label>
            <input id="lightbox-doc-reference" class="lightbox-input" placeholder="AD75, 5Mi…, registre 3E…">
            <label for="lightbox-doc-title">Registre ou livre</label>
            <input id="lightbox-doc-title" class="lightbox-input" placeholder="Paris, Table décennale 1881-1891">
            <label for="lightbox-doc-url">Lien web</label>
            <input id="lightbox-doc-url" class="lightbox-input" placeholder="https://archives…">
            <label for="lightbox-doc-pages">Page(s) ou vue(s)</label>
            <input id="lightbox-doc-pages" class="lightbox-input" placeholder="vue 12, pages 42-43">
            <label for="lightbox-description">Note sur le média</label>
            <textarea id="lightbox-description" rows="4" placeholder="Contexte, qualité de lecture, source du fichier…"></textarea>
            <label for="lightbox-transcription">Transcription du document</label>
            <div class="lightbox-ocr-row">
                <select id="ocr-language" class="lightbox-input compact" title="Langue ciblée pour l'OCR tapuscrit">
                    <option value="fra">OCR français</option>
                    <option value="eng">OCR anglais</option>
                    <option value="spa">OCR espagnol</option>
                    <option value="deu">OCR allemand</option>
                    <option value="ita">OCR italien</option>
                    <option value="nld">OCR néerlandais</option>
                    <option value="por">OCR portugais</option>
                    <option value="pol">OCR polonais</option>
                    <option value="dan">OCR danois</option>
                    <option value="nor">OCR norvégien</option>
                    <option value="swe">OCR suédois</option>
                    <option value="fin">OCR finlandais</option>
                    <option value="ces">OCR tchèque</option>
                    <option value="hun">OCR hongrois</option>
                    <option value="slk">OCR slovaque</option>
                    <option value="est">OCR estonien</option>
                    <option value="lav">OCR letton</option>
                    <option value="lit">OCR lituanien</option>
                    <option value="gle">OCR irlandais</option>
                    <option value="hrv">OCR croate</option>
                    <option value="ell">OCR grec</option>
                    <option value="yid">OCR yiddish</option>
                </select>
                <button type="button" class="button small secondary" id="ocr-transcription" title="Reconnaissance de texte automatique — fonctionne bien sur du texte tapuscrit. Le texte détecté est ajouté à la fin, sans rien effacer.">🔎 OCR (texte tapuscrit)</button>
                <span class="htr-controls" id="htr-controls">
                    <select id="htr-model" class="lightbox-input compact" title="Langue et modèle d’écriture manuscrite à utiliser" aria-label="Langue / modèle d’écriture manuscrite">
                        <option value="fr-actes">Français · manuscrit généalogique</option>
                        <option value="en-handwritten">Anglais · handwritten</option>
                        <option value="latin-medieval">Latin / médiéval · ancien</option>
                        <option value="spanish-historical">Espagnol · historique</option>
                        <option value="german-19">Allemand · registres XIXe</option>
                        <option value="italian-medieval">Italien · médiéval / ancien</option>
                        <option value="dutch-experimental">Néerlandais · expérimental</option>
                        <option value="portuguese-16-19">Portugais · XVIe-XIXe</option>
                        <option value="polish-experimental">Polonais · expérimental</option>
                        <option value="russian-cyrillic">Russe / cyrillique · ancien</option>
                        <option value="danish-old-norse">Danois · nordique ancien</option>
                        <option value="swedish-old-norse">Suédois · nordique ancien</option>
                        <option value="finnish-experimental">Finlandais · expérimental</option>
                        <option value="norwegian-old-norse">Norvégien · nordique ancien</option>
                        <option value="serbian-cyrillic-old">Serbe · cyrillique ancien</option>
                        <option value="croatian-experimental">Croate · expérimental</option>
                        <option value="czech-bohemia-19">Tchèque · Bohême XIXe</option>
                        <option value="hungarian-experimental">Hongrois · expérimental</option>
                        <option value="slovak-experimental">Slovaque · expérimental</option>
                        <option value="estonian-experimental">Estonien · expérimental</option>
                        <option value="latvian-experimental">Letton · expérimental</option>
                        <option value="lithuanian-experimental">Lituanien · expérimental</option>
                        <option value="irish-experimental">Irlandais · expérimental</option>
                        <option value="greek-historical">Grec · modèle à installer</option>
                        <option value="romanian-experimental">Roumain · expérimental</option>
                        <option value="ukrainian-cyrillic-old">Ukrainien · cyrillique ancien</option>
                        <option value="yiddish-hebrew-script">Yiddish · alphabet hébreu à installer</option>
                    </select>
                    <button type="button" class="button small secondary" id="handwriting-transcription" title="Reconnaissance manuscrite locale via Kraken si un modèle est installé. Le texte détecté est ajouté à la fin, sans rien effacer.">✍ HTR manuscrit</button>
                    <button type="button" class="button small secondary" id="act-transcriber-open" title="Ouvrir l’atelier de transcription : l’image à gauche, le texte à droite, zones reliées, repérage des noms et des dates">📜 Atelier</button>
                </span>
                <span class="lightbox-ocr-status" id="ocr-transcription-status" hidden></span>
            </div>
            <textarea id="lightbox-transcription" rows="14" placeholder="Saisir ici ce qui est écrit sur l’acte ou la photographie…"></textarea>
            <div class="dialog-labels-block lightbox-labels-block"><span class="section-label">Étiquettes</span><div id="lightbox-label-picker"></div></div>
            <div class="lightbox-tags-block" id="lightbox-tags-block" hidden>
                <span class="section-label">Personnes identifiées</span>
                <label class="ui-toggle lightbox-checkbox" id="lightbox-tags-visible-line"><input id="lightbox-tags-visible-toggle" type="checkbox" checked><i></i>Afficher les zones sur la photo</label>
                <div id="lightbox-tags-list"></div>
                <button type="button" class="button small secondary" id="lightbox-tag-toggle">＋ Identifier quelqu'un</button>
                <p class="lightbox-tag-hint" id="lightbox-tag-hint" hidden>🖱️ Clique et fais glisser sur la photo pour délimiter la zone où apparaît la personne, puis remplis le formulaire.</p>
                <div id="lightbox-tag-form" hidden></div>
            </div>
            <div class="lightbox-tags-block" id="lightbox-signatures-block" hidden>
                <span class="section-label">Signatures identifiées</span>
                <label class="ui-toggle lightbox-checkbox" id="lightbox-signatures-visible-line"><input id="lightbox-signatures-visible-toggle" type="checkbox" checked><i></i>Afficher les zones sur la photo</label>
                <div id="lightbox-signatures-list"></div>
                <button type="button" class="button small secondary" id="lightbox-signature-toggle">＋ Identifier une signature</button>
                <p class="lightbox-tag-hint" id="lightbox-signature-hint" hidden>Trace la zone de la signature, puis choisis la personne à laquelle elle appartient.</p>
                <div id="lightbox-signature-form" hidden></div>
            </div>
            <div class="lightbox-actions"><button class="button secondary" id="compare-media" title="Poser une autre photo ou un autre document à côté : fondu, rideau, yeux alignés, ressemblance">🔍 Comparer avec…</button><button class="button secondary" id="similar-media" hidden title="Retrouver dans la base les photos qui lui ressemblent : la même, retouchée, recadrée, zoomée ou dans un autre format">🔍 Chercher une image semblable</button><button class="button secondary" id="rotate-media-left">Rotation gauche</button><button class="button secondary" id="rotate-media-right">Rotation droite</button><button class="button secondary" id="retouch-media" hidden>🎚️ Retoucher</button><button class="button secondary" id="assemble-media" hidden title="Assembler cette photo avec d’autres (redimensionner, faire tourner, transparence)">🧩 Assembler</button><button class="button secondary" id="edit-av-media" hidden title="Couper, améliorer le son, assembler… L’original est toujours gardé.">✂️ Modifier</button><button class="button secondary" id="assist-transcription">Structurer</button><button class="button" id="save-transcription">Enregistrer la transcription</button><button class="button secondary" id="save-media-meta">Enregistrer le média</button><button class="button secondary" id="set-portrait">Utiliser comme portrait</button><button class="button danger" id="delete-media">Supprimer ce média</button></div>
            <p class="keyboard-help">Touches ← et → pour changer de document. Molette sur l’image : zoomer.</p>
        </aside>
    </div>
</dialog>

<script<?= csp_nonce_attr() ?>>window.LCNDA_FIRST_HASH=location.hash;</script>
<script src="assets/js/app-journal.js?v=3"></script>
<?= i18n_page_script(csp_nonce()) ?>
<script src="assets/js/app-i18n.js?v=338"></script>
<script<?= csp_nonce_attr() ?>>window.LCNDA_GENEALOGY = <?= json_encode(GENEALOGY_ID === '' ? 'main' : GENEALOGY_ID) ?>;window.GENEALOGY_READY = <?= $ready ? 'true' : 'false' ?>;window.INSTALL_CSRF = <?= json_encode($installCsrf) ?>;window.LCNDA_GLOCK = <?= json_encode(['on' => glock_info()['locked'], 'minutes' => glock_info()['minutes']]) ?>;window.LCNDA_GUEST = <?= json_encode(lan_device() ? ['name' => lan_device()['name']] : null, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;window.LCNDA_SETTINGS = <?= json_encode($ready ? app_settings_for_page() : null, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;window.LCNDA_GRAPHS = <?php require_once __DIR__ . '/lib/graphs.php'; echo json_encode($ready ? graphs_for_page() : null, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE); ?>;</script>
<script src="assets/js/app-mots-systeme.js?v=1" defer></script><!-- 🗣 les menus de l’app de bureau dans la langue choisie -->
<script src="assets/js/app-fond-degrade.js?v=2" defer></script><!-- 🌈 le moteur commun des dégradés (fond des pages, design des arbres) et l’éditeur « Dégradé derrière le motif » -->
<script src="assets/js/app-fond.js?v=20" defer></script>
<script src="assets/js/app-accord.js?v=1" defer></script>
<script src="assets/js/app-noms-dates.js?v=3" defer></script><!-- ✍️ 📅 Noms et dates : l’écriture des noms et des dates dans toute l’app (avant app.js) -->
<script src="assets/js/app-distances.js?v=1" defer></script><!-- 📏 Unité des distances : km, miles ou les deux, le formateur commun LCNDA_DIST (avant app.js) -->
<script<?= csp_nonce_attr() ?>>window.LCNDA_RFR_DATA = <?= json_encode(json_decode((string) @file_get_contents(__DIR__ . '/assets/data/recherche-fr.json'), true) ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;</script>
<script src="assets/js/app-recherche-fr.js?v=2" defer></script>
<script<?= csp_nonce_attr() ?>>window.LCNDA_MEDIA_LIMITS = <?= json_encode($ready ? media_limits_for_page() : null) ?>;</script>
<script src="assets/js/app-fiche-lazy.js?v=24" defer></script><!-- ⏱ la fiche se charge à mesure qu’on la lit -->
<script src="assets/js/app.js?v=870" defer></script>
<script src="assets/js/app-media-limits.js?v=4" defer></script>
<script src="assets/js/app-heic.js?v=1" defer></script>
<script src="assets/js/app-originaux.js?v=1" defer></script>
<script src="assets/js/app-page-images.js?v=2" defer></script>
<script src="assets/js/app-export-diagnostic.js?v=1" defer></script><!-- ⤓ un export dit toujours s’il a marché ; la fenêtre et la relecture du fichier sont chargées au premier besoin -->
<script src="assets/js/app-verrou.js?v=18" defer></script>
<script src="assets/js/app-visibilite.js?v=4" defer></script><!-- 🔒 Visibilité… : confidentiel partout, 🙈 images masquées (lib/visibilite.php) -->
<script src="assets/js/app-etiquettes-partout.js?v=8" defer></script><!-- 🏷 « Étiquettes… » sur tout, comme le panier (lib/etiquettes_partout.php) -->
<script src="assets/js/app-reseau-local.js?v=7" defer></script>
<script src="assets/js/app-partager.js?v=3" defer></script><!-- 📤 Partager : les 6 façons, expliquées, et un bouton vers chacune (Réglages) -->
<script src="assets/js/app-colis.js?v=8" defer></script><!-- 📦 Colis : envoyer recueils, photos, vidéos, textes, paniers… avec les vrais fichiers, en une ou plusieurs parts .lcnda-colis (lib/colis.php) -->
<script src="assets/js/app-colis-types.js?v=1" defer></script><!-- 📦 Colis : tableaux, classeurs, fichiers d’outils (registre ext.colis) -->
<script src="assets/js/app-corbeille.js?v=1" defer></script><!-- 🗑 Corbeille commune : 30 jours, filtre par sorte, ↶ Remettre (lib/corbeille.php) -->
<script src="assets/js/app-ce-jour-la.js?v=1" defer></script><!-- 📅 Ce jour-là : une icône, « Voir aussi » entre les versions -->
<script src="assets/js/app-indicateurs.js?v=2" defer></script>
<script src="assets/js/app-picker.js?v=40" defer></script>
<script src="assets/js/app-lieux-doublons.js?v=3" defer></script>
<script src="assets/js/app-media-picker.js?v=9" defer></script>
<script src="assets/js/app-piece-archives.js?v=10" defer></script>
<script src="assets/js/app-a-la-demande.js?v=91" defer></script><!-- ⏳ les jeux (puzzle, labyrinthe, cartes, plateau… ≈ 0,8 Mo) : chargés la première fois qu’on ouvre le Jeu (la liste et les ?v= sont dans ce fichier) -->
<script src="assets/js/app-jeu.js?v=56" defer></script>
<script src="assets/js/app-chronologie.js?v=24" defer></script>
<script src="assets/js/app-comparaison.js?v=19" defer></script>
<script src="assets/js/app-carte-couleurs.js?v=8" defer></script><!-- 🎨 couleurs et formes des sortes sur toutes les cartes (Réglages → Cartes et fonds de carte) -->
<script src="assets/js/app-carte.js?v=43" defer></script>
<script src="assets/js/app-tableau-de-bord.js?v=43" defer></script>
<script src="assets/js/app-enquetes.js?v=50" defer></script>
<script src="assets/js/heritage-battue-carte.js?v=4" defer></script><!-- 🗺 Battue « Sur la carte » : fond IGN, niveaux en km ou en marche, où chercher en premier, paroisses, noms, avancement rejoué, autres battues -->
<script src="assets/js/app-enquetes-six.js?v=6" defer></script><!-- 🕵️ Enquêtes : 📷 Enquête photo et 📌 Pistes (grille 3 × 2) -->
<script src="assets/js/app-podcasts.js?v=6" defer></script><!-- 🎧 Mes podcasts : importer, ranger en dossiers ; bloc d’enquête (chargé avant la page à la carte) ; lib/podcasts.php -->
<script src="assets/js/heritage-services-cle.js?v=5" defer></script><!-- 🔌 Services avec ma clé : réglages, ntfy, une fois par jour ; lib/services_cle.php (clés : 🔑 Mes clés) -->
<script src="assets/js/heritage-services-cle-b.js?v=4" defer></script><!-- 🔌 Services avec ma clé : GeoNames, Mapillary, eScriptorium, LibreTranslate, Zotero, SMTP dans l’app -->
<script src="assets/js/heritage-enquete-blocs2.js?v=3" defer></script><!-- 🧱 15 blocs de plus pour une enquête : chargé avant la page à la carte -->
<script src="assets/js/heritage-fiche-widgets.js?v=2" defer></script><!-- 🧩 le bloc « Widgets » des fiches et des enquêtes : chargé avant la page à la carte des enquêtes -->
<script src="assets/js/heritage-blocs-communs.js?v=12" defer></script><!-- 🧱 bibliothèque commune des blocs riches (enquête et fiches) : tableau, frise, galerie, liens, fiche à champs, compteur, questions-réponses, bloc composé (chargé avant la page à la carte) -->
<script src="assets/js/heritage-blocs-communs2.js?v=5" defer></script><!-- 🧱 suite : carte, recherche enregistrée, extrait d’acte, grille des sources, kanban, échéancier, courriers, temps passé, petit arbre, arbre des hypothèses, lien vers une enquête, note vocale, croquis -->
<script src="assets/js/heritage-blocs-communs3.js?v=6" defer></script><!-- 🧱 lot 3 : candidats côte à côte, paroisses voisines, dépouillement d’un registre, correspondances ADN, contexte époque et lieu, revue de presse, calcul de dates, grille de la preuve, prochaine étape, version à partager, fichiers joints, fil de discussion, bloc privé, mots-clés -->
<script src="assets/js/heritage-blocs-communs4.js?v=8" defer></script><!-- 🧱 lot 4 : parcours d’une vie, histoire d’une adresse, plan cadastral, témoignage oral, photo à dater, mots illisibles, bibliographie, où chercher, carte mentale, sommaire, confiance par fait, ce qui a changé, calendrier -->
<script src="assets/js/heritage-blocs-communs5.js?v=6" defer></script><!-- 🧱 lot 5 : temps qu’il faisait, ciel ce jour-là, le lieu à l’époque, monnaies et mesures, carte ancienne superposée, foyer à une date, au même moment, liste Sosa, inventaire de biens, glossaire, avant / après, visite guidée, quiz, vote de la famille, à retenir, lecture à voix haute -->
<script src="assets/js/heritage-blocs-communs6.js?v=5" defer></script><!-- 🧱 lot 6 : métier en détail, coût de la vie, prénoms à la mode, population du village, voyager à l’époque, savoir signer, langue du lieu, ce jour-là, images du lieu, ce qui manque, onglets, en savoir plus, espace, saut de page, bandeau -->
<script src="assets/js/heritage-blocs-communs7.js?v=4" defer></script><!-- 🧱 lot 7 (modèles d’enquête) : démarches officielles, sources par série, personnes impliquées, ce que l’outil ne fera jamais, fiche matricule, rôle d’équipage, état de services, médailles, pension, signatures comparées, vie de travail, recensements successifs ; 🔒 texte verrouillé, 🤝 contenu prêt -->
<script src="assets/js/heritage-blocs-enquetes-2.js?v=6" defer></script><!-- 🧱 blocs d’enquête, 2e série : plan de recherche, recensement à dépouiller, table décennale, registres matricules, actes notariés, demandes en ligne, chronologie des indices, calcul de l’âge, bloc de la fiche d’une personne ; partage enquête ↔ fiches -->
<script src="assets/js/heritage-blocs-enquetes-2b.js?v=4" defer></script><!-- 🧱 suite : grille des écritures, parrains et témoins, arbre des noms, distances, rapport de preuve, pistes écartées, résumé en une phrase, passer le relais, envoyer vers une fiche -->
<script src="assets/js/heritage-blocs-enquetes-3.js?v=4" defer></script><!-- 🧱 blocs d’enquête, 3e série : fil d’Ariane, cotes vues, même nom au même endroit, budget et temps passé, journal de recherche, ce qui ferait changer d’avis -->
<script src="assets/js/heritage-blocs-modeles-3.js?v=2" defer></script><!-- 🧩 pièces des modèles de blocs, 3e série : photo numérotée, âges et durées calculés ; champs 🤖 des Personnes : âges et écarts, total des nombres -->
<script src="assets/js/heritage-blocs-fiches-3.js?v=2" defer></script><!-- 📒 blocs des fiches, 3e série : mot d’époque, la vie d’un jour, chanson ou poème, source à lire, questions pour aller plus loin, remerciements et crédits -->
<script src="assets/js/heritage-fiches-plus.js?v=3" defer></script><!-- 📒 10 blocs de plus : recette, objet de famille, lettre, chiffres clés, arbre, chronologie mondiale, carte, notes, le saviez-vous, audio/vidéo (lib/fiches_plus.php) -->
<script src="assets/js/heritage-blocs-succ.js?v=4" defer></script><!-- ⚖️ bloc partagé « Dossier de succession » (enquêtes et fiches) -->
<script src="assets/js/heritage-blocs-fisc.js?v=4" defer></script><!-- 🧾 « La mort vue par le fisc » : la table des décès, les pistes fermées et ouvertes, l’origine de la faute, les pièces numérotées (lib/fisc_deces.php) -->
<script src="assets/js/heritage-fiches-plus2.js?v=3" defer></script><!-- 📒 🖨 mise en page à l’impression, 📕 page de garde, 8 modèles, Réglages « Fiches : impression » -->
<script src="assets/js/heritage-mes-blocs.js?v=1" defer></script><!-- ⭐ « Mes blocs » dans les enquêtes et les fiches : un bloc fait dans l’Éditeur de blocs, qui suit sa définition (chargé avant la page à la carte) -->
<script src="assets/js/heritage-enquete-perso.js?v=35" defer></script><!-- 🧩 page d’une enquête à la carte : blocs, cadres à soi, documents, cotes, états et champs des pistes, frise / carte / tableau, modèles -->
<script src="assets/js/heritage-enquete-modeles.js?v=2" defer></script><!-- 🗂 modèles d’enquête : 362 modèles (données à la demande), choix, gestionnaire, éditeur, 🧭 retrouver ses origines, 🔐 enquêtes confidentielles -->
<script src="assets/js/heritage-cotes.js?v=5" defer></script><!-- 🏷 cotes d’archives : fiche d’une cote (reconnue partout), menu 🧺 📎, liste « 🏷 Cotes » (lib/cotes.php) -->

<script src="assets/js/app-chrono-recherche.js?v=2" defer></script>
<script src="assets/js/app-pomodoro.js?v=1" defer></script><!-- 🍅 UN seul Pomodoro : le carré ⏱ Minuteur et le widget ⏳ de l’Atelier montrent le même (genealogie-pomodoro) -->
<script src="assets/js/app-harmony.js?v=12" defer></script>
<script src="assets/js/app-fonts.js?v=9" defer></script><!-- 🔤 la liste commune des polices (toutes, en familles, + mes polices, ordinateur) et le sélecteur commun -->
<script src="assets/js/app-ui.js?v=87" defer></script>
<script src="assets/js/app-menus.js?v=4" defer></script><!-- ⚙ menus d’actions à la carte : « ⚙ Réorganiser ce menu… » au bout de tout ⋯ et clic droit -->
<script src="assets/js/heritage-cadres.js?v=18" defer></script><!-- 🖌 cadres : trait, couleur, coins des blocs, widgets et sections -->
<script src="assets/js/heritage-cadres-traits.js?v=6" defer></script><!-- ✏️ Mes traits : dessiner un trait de cadre à soi -->
<script src="assets/js/heritage-cadres-pages.js?v=26" defer></script><!-- 🖼 Cadres… de chaque page, onglet et carte -->
<script src="assets/js/app-tableur-engine.js?v=16" defer></script>
<script src="assets/js/app-archives-engine.js?v=4" defer></script><!-- 🗜 archives : ZIP (par LCNDA_SHEET), 7z, TAR (gz, xz, zst…), ISO… créer et ouvrir ; bibliothèques à la demande (assets/vendor/zipjs, libarchive, 7z-wasm, zstd, lz4js) -->
<script src="assets/js/app-tableur-fonctions-v1a.js?v=1" defer></script>
<script src="assets/js/app-aide-lecture.js?v=8" defer></script>
<!-- aide-langues : une langue = un fichier (assets/js/aide-langues/README-format.md) -->
<script src="assets/js/aide-langues/la.js?v=1" defer></script>
<script src="assets/js/aide-langues/grc.js?v=1" defer></script>
<script src="assets/js/aide-langues/de.js?v=1" defer></script>
<script src="assets/js/aide-langues/it.js?v=1" defer></script>
<script src="assets/js/aide-langues/es.js?v=1" defer></script>
<script src="assets/js/aide-langues/pl.js?v=1" defer></script>
<script src="assets/js/aide-langues/nl.js?v=1" defer></script>
<script src="assets/js/aide-langues/oc.js?v=1" defer></script>
<script src="assets/js/aide-langues/br.js?v=1" defer></script>
<script src="assets/js/aide-langues/eu.js?v=1" defer></script>
<script src="assets/js/aide-langues/cs.js?v=1" defer></script>
<script src="assets/js/aide-langues/sk.js?v=1" defer></script>
<script src="assets/js/aide-langues/hu.js?v=1" defer></script>
<script src="assets/js/aide-langues/sv.js?v=1" defer></script>
<script src="assets/js/aide-langues/da.js?v=1" defer></script>
<script src="assets/js/aide-langues/no.js?v=1" defer></script>
<script src="assets/js/aide-langues/ro.js?v=1" defer></script>
<script src="assets/js/aide-langues/hr.js?v=1" defer></script>
<script src="assets/js/aide-langues/sl.js?v=1" defer></script>
<script src="assets/js/aide-langues/lt.js?v=1" defer></script>
<script src="assets/js/aide-langues/pt.js?v=1" defer></script>
<script src="assets/js/aide-langues/ca.js?v=1" defer></script>
<script src="assets/js/aide-langues/en.js?v=1" defer></script>
<script src="assets/js/aide-langues/ru.js?v=2" defer></script>
<script src="assets/js/aide-langues/uk.js?v=1" defer></script>
<script src="assets/js/aide-langues/he.js?v=1" defer></script>
<script src="assets/js/aide-langues/yi.js?v=1" defer></script>
<script src="assets/js/aide-langues/hy.js?v=1" defer></script>
<script src="assets/js/aide-langues/ar.js?v=1" defer></script>
<!-- aide-langues : fin -->
<script src="assets/js/app-autrefois-engine.js?v=3" defer></script>
<script src="assets/js/app-montants-core.js?v=2" defer></script>
<script src="assets/js/app-calculette-engine.js?v=5" defer></script>
<script src="assets/js/app-texte-engine.js?v=2" defer></script>
<script src="assets/js/app-texte-formats.js?v=6" defer></script>
<script src="assets/js/app-fiche-exports.js?v=9" defer></script><!-- ⤓ la fiche d’une personne dans tous les formats -->
<script src="assets/js/app-import-dossier.js?v=3" defer></script><!-- 📁 Documents : importer un dossier avec ses sous-dossiers -->
<script src="assets/js/app-lot-engine.js?v=8" defer></script>
<script src="assets/js/app-convertir-formats.js?v=2" defer></script><!-- 🔄 Convertir : le catalogue des formats (✓/✗), les réglages simples et avancés, les petits encodeurs (APNG, WebP animé, WAV 24 bits, DPI) -->
<script src="assets/js/app-lot-v4a.js?v=2" defer></script>
<script src="assets/js/app-photos-meta.js?v=3" defer></script>
<script src="assets/js/app-saisies.js?v=4" defer></script>
<script src="assets/js/app-icones.js?v=9" defer></script>
<script src="assets/js/app-reglages-recherche.js?v=4" defer></script>
<script src="assets/js/app-forms.js?v=4" defer></script>
<script src="assets/js/app-mots.js?v=3" defer></script>
<script src="assets/js/app-portraits.js?v=6" defer></script>
<script src="assets/js/app-colonne.js?v=16" defer></script>
<script src="assets/js/app-tips.js?v=5" defer></script>
<script src="assets/js/app-actions.js?v=24" defer></script>
<script src="assets/js/app-editeurs.js?v=7" defer></script>
<script src="assets/js/app-versions.js?v=7" defer></script>
<script src="assets/js/app-formats.js?v=2" defer></script>
<script src="assets/js/app-pages.js?v=27" defer></script>
<script src="assets/js/app-barres.js?v=11" defer></script><!-- ⚙ barres d’actions à la carte : « ⚙ Réorganiser cette barre… », une ligne, le reste dans ⋯ -->
<script src="assets/js/app-aller-vers.js?v=2" defer></script><!-- 🔗 « Aller vers… » dans le ⋯ des listes : tes raccourcis vers les autres outils et listes -->
<script src="assets/js/app-access.js?v=27" defer></script>
<script src="assets/js/app-lecteurs-ecran.js?v=5" defer></script><!-- ♿ lecteurs d’écran et clavier : « Aller au contenu », fenêtres (nom, focus rendu), messages (⌘/Ctrl + ⌥/Alt + M), noms lus des boutons-signes, cartes, dessins, arbres -->
<script src="assets/js/app-mode-simple.js?v=22" defer></script>
<script src="assets/js/app-sidegroups.js?v=21" defer></script>
<script src="assets/js/app-reordonner.js?v=4" defer></script>
<script src="assets/js/app-ouverture.js?v=2" defer></script><!-- 🚪 Écran d’ouverture (Réglages → Menus, colonne et listes → Ouverture) -->
<script src="assets/js/app-listes.js?v=98" defer></script>
<script src="assets/js/app-couleurs-lignes.js?v=1" defer></script><!-- 🎨 Listes → Personnes : ⋯ → « Colorer les lignes… » ; la colonne de gauche suit (lib/couleurs_lignes.php) -->
<script src="assets/js/app-icone-app.js?v=1" defer></script><!-- 🎨 Icône de l’app : ses trois couleurs (Dock, barre des tâches, onglet ; electron/app-icon.js) -->
<script src="assets/js/app-listes-donnees.js?v=34" defer></script>
<script src="assets/js/app-carte-fiche.js?v=3" defer></script><!-- 🗺 la fiche d'un point de carte (bulle, 📌 panneau, feuille en bas), sans quitter la carte -->
<script src="assets/js/app-listes-themes.js?v=13" defer></script><!-- 🗂 Listes → Données par thème (20 thèmes), recherche sur toutes les listes ; Réglages → 🧰 Listes de données -->
<script src="assets/js/app-listes-reunies.js?v=11" defer></script><!-- 🔀 listes réunies (🌋 Séismes réunis) : plusieurs sources, sans doublons -->
<script src="assets/js/app-listes-famille.js?v=3" defer></script><!-- 👪 « Dans la famille » : calculé ici (GET ld_famille) -->
<script src="assets/js/app-listes-reunies-plus.js?v=2" defer></script><!-- 🔀 Éruptions, Crues, Batailles, Monuments, Soldats réunis ; 🔎 chercher dans les valeurs ; 👪 cercles de la famille sur la carte -->
<script src="assets/js/app-listes-choix.js?v=8" defer></script><!-- ☑ plusieurs lignes d’un coup : cases, Tout cocher, barre du bas (📎 · 🧺 · ⤓) -->
<script src="assets/js/app-listes-maj.js?v=11" defer></script>
<script src="assets/js/app-donnees-accueil.js?v=14" defer></script><!-- 📊 Récap des données et la question en français : Listes → 🧰 Données et l’onglet 📊 Données (un seul écran) -->
<script src="assets/js/app-donnees-onglet.js?v=4" defer></script><!-- 📊 l’onglet Données : on y reste (thèmes, listes réunies, listes), sa colonne de gauche, ranger / masquer les thèmes -->
<script src="assets/js/app-donnees-plus.js?v=22" defer></script><!-- 📊 Données, en plus : ⚙ Organiser le récap, Réglages → 📊 Données, ⭐ 🕘 🆕 💾 📊 👤 🕳 📝 ➕ ⚠️ 🔎 📶 -->
<script src="assets/js/app-donnees-plus-outils.js?v=14" defer></script><!-- ⚖️ 🗺 🕳 📖 📜 📄 🎞 🔗 💽 🕰 -->
<script src="assets/js/app-autour-lieu.js?v=4" defer></script><!-- 🗺 Tout autour d’un lieu : données, ma famille ou les deux ; carte | tableau | dans le temps | comparer, 🖨 fiche (📊 Données et 🔍 Recherche) -->
<script src="assets/js/app-listes-personnes.js?v=5" defer></script>
<script src="assets/js/app-listes-perso-core.js?v=2" defer></script>
<script src="assets/js/app-listes-perso.js?v=8" defer></script>
<script src="assets/js/app-maintenance.js?v=105" defer></script>
<script src="assets/js/app-recherche.js?v=59" defer></script>
<script src="assets/js/app-recherche-outils.js?v=8" defer></script>
<script src="assets/js/app-tout-chercher-barre.js?v=5" defer></script><!-- 🔎 Tout chercher : la barre en couleur, ses fautes, ses propositions (la liste standard du menu de choix) -->
<script src="assets/js/app-tout-chercher-criteres.js?v=9" defer></script><!-- 🔎 Tout chercher : le volet « ＋ Ajouter un critère » (onglets, cartes, ⋯ Réorganiser) -->
<script src="assets/js/app-tout-chercher-mon.js?v=4" defer></script><!-- 🔎 Tout chercher : « ＋ Créer mon critère », 🧩 Mes critères, mon:… (lib/tout_chercher_mon.php) -->
<script src="assets/js/app-tout-chercher-aide.js?v=5" defer></script><!-- 🔎 Tout chercher : « ? Comment chercher » (familles, sous-familles, fonctions ; sa case de recherche) -->
<script src="assets/js/app-tout-chercher-vues.js?v=7" defer></script><!-- 🔎 Tout chercher : Liste groupée, Frise, Compter, ⚖ Comparer, 🔔 alertes, essais quand rien n'est trouvé -->
<script src="assets/js/app-tout-chercher.js?v=15" defer></script><!-- 🔎 Recherche › Tout chercher (lib/tout_chercher.php) -->
<script src="assets/js/app-recherche-kit.js?v=5" defer></script><!-- 🔎 🗺 Carte · 🧺 📎 sur les résultats de recherche -->
<script src="assets/js/app-arbre-design-formes.js?v=9" defer></script><!-- 🎨 design des arbres ++ : catalogues, dessins, « Mes … », panneaux « Créer le mien » (LCNDA_EXT.treeDesignShapes), avant app-arbre-design.js -->
<script src="assets/js/app-arbre-design.js?v=15" defer></script><!-- 🎨 Créer mon design d’arbre : moteur et éditeur (LCNDA_EXT.treeDesign) -->
<script src="assets/js/app-arbre-calques.js?v=3" defer></script><!-- 🎨 calques des vrais arbres de Graphiques : liens en SVG, bande des générations (LCNDA_EXT.treeLayers) -->
<script src="assets/js/app-graphiques.js?v=49" defer></script>
<script src="assets/js/app-graphiques-onglets.js?v=3" defer></script><!-- 📊 Graphiques | 📈 Diagrammes | Enregistrées dans la colonne ; « Aussi en diagramme / en graphique » -->
<script src="assets/js/app-side-folders.js?v=7" defer></script>
<script src="assets/js/sea-route.js?v=1" defer></script>
<script src="assets/js/heritage.js?v=72" defer></script>
<script src="assets/js/heritage-mini-carte.js?v=9" defer></script>
<script src="assets/js/app-selection.js?v=6" defer></script>
<script src="assets/js/app-sources-liste.js?v=16" defer></script>
<script src="assets/js/app-sources-partagees.js?v=2" defer></script><!-- 📎 sources partagées : « Réutiliser une source », « citée N fois », « ↪ Utiliser aussi pour… » (lib/sources_partagees.php) -->
<script src="assets/js/app-sources-partagees-cd.js?v=1" defer></script><!-- 🏠 recensement, foyer partagé ; 👥 événements partagés (lib/recensements_foyer.php, lib/evenements_partages.php) -->
<script src="assets/js/app-saisie-acte.js?v=3" defer></script><!-- 🧾 « Saisir depuis l’acte » (grille de l’acte, un ↶ Annuler), 🖼 image de l’acte, ↪ recensement du foyer, 👥 Partager avec… (lib/saisie_acte.php) -->
<script src="assets/js/heritage-tools.js?v=28" defer></script>
<script src="assets/js/heritage-sauvegarde.js?v=9" defer></script>
<script src="assets/js/heritage-alphabets-data.js?v=2" defer></script>
<script src="assets/js/heritage-alphabets.js?v=5" defer></script>
<script src="assets/js/app-glyphes.js?v=4" defer></script><!-- Ω Caractères spéciaux : une seule liste pour le carré du haut, le Studio et le traitement de texte (maquette caracteres-speciaux) -->
<script src="assets/js/heritage-calendar-more.js?v=9" defer></script>
<script src="assets/js/heritage-lecture-autrefois.js?v=15" defer></script>
<script src="assets/js/heritage-links.js?v=37" defer></script>
<script src="assets/js/heritage-champs-registre.js?v=6" defer></script><!-- 🧩 registre des sortes de champs des blocs (LCNDA_FIELDS) : palette en catégories, ⚙ Ranger, réglages communs (défaut, largeur, affichage conditionnel) -->
<script src="assets/js/heritage-more.js?v=621" defer></script>
<script src="assets/js/heritage-champs-dates.js?v=4" defer></script><!-- 🧩 champs 📅 dates, durées, nombres : période, heure, siècle, autre calendrier, montant et mesure anciens, étoiles, curseur, compteur, formule -->
<script src="assets/js/heritage-champs-choix.js?v=2" defer></script><!-- 🧩 champs 📋 choix : oui/non/je ne sais pas, choix multiples, étiquettes, certitude, couleur, langue -->
<script src="assets/js/heritage-champs-liens.js?v=1" defer></script><!-- 🧩 champs 👤 personnes et liens : plusieurs personnes avec rôle, relation, événement de la fiche, source + page, cote d’archives, lien vers un élément de l’app -->
<script src="assets/js/heritage-champs-lieux.js?v=1" defer></script><!-- 🧩 champs 📍 lieux : adresse sur la carte, coordonnées GPS (petite carte), lieu + date, trajet A → B et distance -->
<script src="assets/js/heritage-champs-textes.js?v=1" defer></script><!-- 🧩 champs 📝 textes : texte mis en forme (assaini), tâches, tableau, extrait d’acte, titre de section, aide fixe, note privée 🔒 -->
<script src="assets/js/heritage-champs-medias.js?v=3" defer></script>
<script src="assets/js/heritage-champs-plus-d.js?v=4" defer></script><!-- 🧩 champs communs (D) : 🔁 groupe de champs répétable, 🕓 dates de saisie et de modification (verrou, couleur selon la valeur, format attendu : registre) --><!-- 🧩 champs 🖼️ médias : média de l’app, image annotée, voix au micro, dessin ou signature, fichier (upload.php) -->
<script src="assets/js/heritage-champs-toutfaits.js?v=2" defer></script><!-- 📦 champs « tout faits » (groupes déjà garnis, Mes tout faits) et 🔗 champs liés à une donnée de l’app (lot G) -->
<script src="assets/js/heritage-champs-plus-b.js?v=3" defer></script><!-- 🧩 champs (B) : 👫 couple, 🧬 parenté calculée (degré, chemin), 📇 contact d’aujourd’hui 🔒, 🏛 lieu ancien et rattachements, ✏️ zone sur la carte, ▦ parcelle cadastrale -->
<script src="assets/js/heritage-champs-plus-a.js?v=1" defer></script><!-- 🧩 champs (A) : 🎂 âge à une date + naissance déduite, 🧬 cM ADN, 🧍 signalement, 🔢 Sosa / d’Aboville, ⏰ échéance (rappels), ⚖️ qualité de la preuve, 🛠️ métier, 🎖️ titre / qualité, 🩺 cause de décès, 🗺 pays à une date, 📋 liste de l’app -->
<script src="assets/js/heritage-champs-plus-c.js?v=6" defer></script><!-- 🧩 champs (C) : 🌐 traduction côte à côte, 📃 transcription ligne à ligne, 📖 mot ancien expliqué, ⚖️ hypothèses pour / contre, ▦ code QR, ◧ avant / après ; réglages en plus : voix + transcription minutée, PDF à une page, diaporama -->
<script src="assets/js/heritage-champs-plus-e.js?v=3" defer></script><!-- 🧩 champs (E) : réglages en plus — jour de la semaine et saison d’une date, âge réel et espérance de vie, unité et « sur 20 », certitude expliquée, choix en cascade et priorité, Insee / altitude / distance / carte ancienne d’un lieu, ancien nom de rue, trajet en étapes, liens à jour, « saisi par / relu par », fratrie, âge des parents, variantes du nom, signatures ; ⇅ classement par préférence -->
<script src="assets/js/heritage-champs-plus-f.js?v=6" defer></script><!-- 🧩 champs (F) : 🌳 arbre de décision, 🧾 texte à trous (résumé du bloc), 👗 photo datée par la mode, 🏠 plan de maison, ⚖️ partage d’héritage, 🛡 blason, 🧬 segments ADN et haplogroupe 🔒, 🌍 sources à consulter, 📶 avancement, 📆 ce jour-là ; réglages : photo de groupe, comparer deux écritures, tableau à cocher et sommes, mini-arbre, historique / commentaire / masqué à l’impression / IA / OCR de chaque champ -->
<script src="assets/js/heritage-champs-plus-h.js?v=6" defer></script><!-- 🧩 champs (H) : 🎵 air ou chanson notée (ABC, partition, écoute) ; calculs 🏛 communicabilité, 🔁 implexe, 🧬 consanguinité, 👶 d’où vient son prénom, 📷 photos par âge ; codes phonétiques des variantes du nom ; 🔄 recto / verso ; ❝ citation selon un modèle ; 📦 mention marginale, reconnaissance, tutelle, inscription maritime, carrière -->
<script src="assets/js/heritage-greffes.js?v=1" defer></script><!-- les greffes des archives : « D’où vient la faute ? » des actes, la mention marginale -->
<script src="assets/js/heritage-champs-plus-i.js?v=4" defer></script><!-- 🧩 champs (I) : calculs 🧩 complétude de l’ascendance, 🌱 descendants par génération, 🕯 enfants laissés, 💔 veuvages, 📅 la famille cette année-là, 🏠 le foyer ; 🎉 date d’une fête, 🔔 heures anciennes, 🔢 chiffres romains, ✂ extrait d’un son ou d’une vidéo, 🌳 quartiers ; 📦 nourrice, captivité, accident du travail, mandat local, coupure de presse, testament -->
<script src="assets/js/heritage-blocs-personne-plus.js?v=7" defer></script><!-- 🧩 15 blocs de la fiche en plus (adresses, lieux, frise avec le contexte, loisirs, recettes, apparence, papiers, biens, écrits, parrainages, fonctions, justice, à vérifier, chiffres, dates) -->
<script src="assets/js/heritage-modeles-blocs.js?v=3" defer></script><!-- 🧩 les modèles de l’Éditeur de blocs (Personnes, Enquêtes, Fiches) -->
<script src="assets/js/heritage-organiser-nouveau.js?v=1" defer></script>
<script src="assets/js/app-reorder-search.js?v=7" defer></script><!-- 🔍 chercher dans les listes à ranger (8 éléments ou plus) -->
<script src="assets/js/heritage-controle.js?v=21" defer></script>
<script src="assets/js/heritage-commune-histoire.js?v=2" defer></script>
<script src="assets/js/heritage-records.js?v=21" defer></script>
<script src="assets/js/heritage-research.js?v=57" defer></script>
<script src="assets/js/app-research-plus-core.js?v=1" defer></script><!-- 📚 Atelier de recherche, la suite : styles ISO 690 / Chicago / APA, bibliographie collée, doublons, rétroplanning… (le calcul seul) -->
<script src="assets/js/heritage-research-plus.js?v=4" defer></script><!-- 📚 Atelier de recherche, la suite : 🧰 Outils, PDF, sources, relecteur, Zotero (lib/atelier_plus.php) -->
<script src="assets/js/heritage-av.js?v=25" defer></script>
<script src="assets/js/heritage-recueil-table.js?v=14" defer></script>
<script src="assets/js/heritage-recueil-sens.js?v=4" defer></script>
<script src="assets/js/heritage-recueil-plus.js?v=3" defer></script>
<script src="assets/js/heritage-recueil-verif.js?v=1" defer></script>
<script src="assets/js/heritage-recueil-iiif.js?v=2" defer></script>
<script src="assets/js/heritage-recueil-etat.js?v=11" defer></script>
<script src="assets/js/heritage-recueil-sommaire.js?v=6" defer></script>
<script src="assets/js/heritage-recueil-index.js?v=2" defer></script>
<script src="assets/js/heritage-recueil-fiche.js?v=5" defer></script>
<script src="assets/js/heritage-recueil-fonds.js?v=9" defer></script>
<script src="assets/js/heritage-recueil-dossiers.js?v=2" defer></script><!-- 📁 ranger les recueils : dossiers, service et série -->
<script src="assets/js/heritage-recueil-depouillement.js?v=5" defer></script><!-- 📚↔📑 un recueil relié à ses dépouillements, page par page -->
<script src="assets/js/heritage-recueil-depouillement2.js?v=4" defer></script><!-- 📚↔📑 la suite : colis, loupe, ⌨, vérifications, fiches d'un foyer, citations, rues, CSV -->
<script src="assets/js/heritage-recueils.js?v=54" defer></script>
<script src="assets/js/heritage-recueil-onglets.js?v=2" defer></script><!-- 🗂 un recueil : Organiser les onglets, onglets à moi -->
<script src="assets/js/heritage-depouillements.js?v=44" defer></script>
<script src="assets/js/heritage-decennales.js?v=10" defer></script>
<script src="assets/js/heritage-addrmap.js?v=19" defer></script>
<script src="assets/js/heritage-audio-engine.js?v=7" defer></script>
<script src="assets/js/heritage-audio-fx-plus.js?v=6" defer></script>
<script src="assets/js/app-outils-v3a-engine.js?v=1" defer></script><!-- 🧰 outils v3a : calculs communs du montage et du Studio d’animation -->
<script src="assets/js/app-relief-engine.js?v=1" defer></script><!-- 🌄 photo animée en relief (2,5D), commune au montage et au Studio -->
<script src="assets/js/heritage-studio-av.js?v=99" defer></script>
<script src="assets/js/heritage-montage-plus.js?v=9" defer></script>
<script src="assets/js/heritage-montage-v3a.js?v=3" defer></script><!-- ✂️ montage v3a : arrêt sur image, envers, rampes, LUT, masques, générique, relief, couleurs, aperçus légers -->
<script src="assets/js/app-montage-pro-engine.js?v=2" defer></script><!-- 🎬 montage plus pro : les calculs (courbes, calques de réglage, masques, mosaïques, vitesse, égaliseur, silences, plans, ↶ sans limite, restauration) -->
<script src="assets/js/heritage-montage-pro.js?v=3" defer></script><!-- 🎬 montage plus pro : l’écran (couleurs, avant / après, grilles, mixage, marqueurs, J K L, séquences, chutier, bandeaux nom, visages) -->
<script src="assets/js/heritage-montage-pro-edit.js?v=2" defer></script><!-- 🎬 montage plus pro : retirer les silences, monter par le texte, changements de plan, restauration des films de famille -->
<script src="assets/js/heritage-montage-pro-export.js?v=1" defer></script><!-- 🎬 montage plus pro : export rapide (WebCodecs + mp4-muxer / webm-muxer, MIT, à la demande), image PNG, suite d’images ZIP -->
<script src="assets/js/heritage-audio-quick.js?v=9" defer></script>
<script src="assets/js/heritage-audio-studio.js?v=15" defer></script>
<script src="assets/js/heritage-audio-multi.js?v=7" defer></script>
<script src="assets/js/heritage-calendars.js?v=30" defer></script>
<script src="assets/js/heritage-horloges.js?v=16" defer></script>
<script src="assets/js/heritage-assemble.js?v=12" defer></script>
<script src="assets/js/heritage-columns.js?v=13" defer></script>
<script src="assets/js/heritage-atelier-widgets.js?v=19" defer></script>

<script src="assets/js/heritage-atelier-donnees.js?v=9" defer></script><!-- 📊 Données téléchargées : widget du projet, widget du tableau de bord, élément de l’Atelier -->
<script src="assets/js/heritage-voters.js?v=14" defer></script>
<script src="assets/js/heritage-widgets.js?v=69" defer></script>
<script src="assets/js/heritage-shortcuts.js?v=26" defer></script>
<script src="assets/js/heritage-tabs.js?v=24" defer></script>
<script src="assets/js/heritage-widget-picker.js?v=2" defer></script><!-- ＋ Choisir un widget : une seule fenêtre pour ajouter un widget, partout -->
<script src="assets/js/app-onglets-plus.js?v=24" defer></script>
<script src="assets/js/app-menu-cache.js?v=1" defer></script><!-- 👁 Affichage de la barre de menu : toujours visible, se cache toute seule (comme le dock d’un Mac), se cache quand on fait défiler -->
<script src="assets/js/app-onglets-listes.js?v=1" defer></script><!-- 📚 🏘️ 📑 🗓 📜 onglets du haut, cachés au départ : le même écran que Listes (Recueils, Fiche d’un village, Dépouillements, Mon agenda, Calendrier de la famille) -->
<script src="assets/js/heritage-suggestions.js?v=7" defer></script>
<script src="assets/js/heritage-employers.js?v=15" defer></script>
<script src="assets/js/heritage-book.js?v=17" defer></script>
<script src="assets/js/heritage-layout-facts.js?v=5" defer></script>
<script src="assets/js/heritage-qr.js?v=2" defer></script>
<script src="assets/js/heritage-layout-v1b.js?v=6" defer></script>
<script src="assets/js/heritage-layout.js?v=87" defer></script>
<script src="assets/js/heritage-layout-pdfa.js?v=3" defer></script>
<script src="assets/js/heritage-layout-livret.js?v=4" defer></script>
<script src="assets/js/heritage-edittools.js?v=35" defer></script>
<script src="assets/js/heritage-rapports-v4a.js?v=1" defer></script>
<script src="assets/js/heritage-rapports.js?v=9" defer></script>
<script src="assets/js/heritage-editorkeys.js?v=30" defer></script>
<script src="assets/js/heritage-livrets.js?v=27" defer></script>

<script src="assets/js/heritage-pets.js?v=46" defer></script>
<script src="assets/js/heritage-especes-animales.js?v=7" defer></script><!-- 🐾 Espèces animales et 🌱 plantes : catalogue, fiche d’une espèce (Wikidata, Commons, GBIF), pack « photos et aires de répartition », bouton « 🐾 L’espèce » des animaux, plantes de la famille -->
<script src="assets/js/heritage-board-shapes.js?v=3" defer></script>
<script src="assets/js/heritage-board-kit.js?v=35" defer></script>
<script src="assets/js/heritage-board-shapelib.js?v=5" defer></script>
<script src="assets/js/shape-picker.js?v=1" defer></script><!-- 📚 le sélecteur de formes commun (avatar, traits de cadre, fonds) -->
<script src="assets/js/ui-objets.js?v=3" defer></script>
<script src="assets/js/ui-onglets-organiser.js?v=2" defer></script><!-- 🗂 Organiser les onglets : la fenêtre commune (Successions, recueil) -->
<script src="assets/js/ui-page-blocs.js?v=10" defer></script><!-- ⚙︎ Disposition des blocs d’une page : ordre, largeur, montrer, ⋯ et 🖼 cadre de chaque bloc -->
<script src="assets/js/heritage-boards.js?v=83" defer></script>
<script src="assets/js/heritage-boards-v4a.js?v=7" defer></script>
<script src="assets/js/heritage-boards-plus-a.js?v=3" defer></script><!-- ➕ tableaux, la suite A : gestes au doigt, stylet, barre de téléphone, PDF en pages, affiche, SVG, vivants masqués, recherche, filtres, séance, rejeu, focus, mise en page -->
<script src="assets/js/heritage-boards-plus-b.js?v=8" defer></script><!-- 🧵 tableaux, la suite B : fil qui calcule, points communs, modèles, vue présentateur, verser dans l’enquête, fiche qui a changé -->
<script src="assets/js/heritage-boards-fonds.js?v=1" defer></script><!-- 🧩 le fond d’un tableau : la grille commune des fonds (app-fond.js), Mes fonds, une image à moi, l’export avec ou sans le fond -->
<script src="assets/js/app-fond-partout.js?v=2" defer></script><!-- 🧩 les fonds partout : la grille commune (app-fond.js) dans la liseuse, la présentation, le design des arbres, la mise en page, Mon site web, le design des trésors -->
<script src="assets/js/heritage-board-tx.js?v=3" defer></script>
<script src="assets/js/heritage-dnd.js?v=24" defer></script>
<script src="assets/js/heritage-retouch-rotation.js?v=2" defer></script>
<script src="assets/js/heritage-studio.js?v=152" defer></script>
<script src="assets/js/heritage-retouch-plus.js?v=2" defer></script>
<script src="assets/js/heritage-retouch-fluidite.js?v=4" defer></script>
<script src="assets/js/heritage-retouch-gomme.js?v=3" defer></script>
<script src="assets/js/heritage-retouch-bord.js?v=2" defer></script>
<script src="assets/js/app-retouch-outils-engine.js?v=1" defer></script><!-- 🧰 Retouche v3b : calculs (yeux rouges, densité, couches, histogramme, objectif, fréquences, photos sur la vitre, HDR ; aussi pour Node) -->
<script src="assets/js/heritage-retouch-outils.js?v=2" defer></script><!-- 🧰 Retouche v3b : Image → Plus d’outils -->
<script src="assets/js/heritage-psd.js?v=3" defer></script>
<script src="assets/js/app-visages-engine.js?v=1" defer></script><!-- 🙈 visages, aidé : calculs communs (sur l’ordinateur, aucune reconnaissance) -->
<script src="assets/js/app-retouche-pro-engine.js?v=2" defer></script><!-- ✨ Retouche plus pro : les calculs (plage de couleurs, tracés, pot, déformation, LUT, N&B, blanc, désembuer, peau, profil sRGB, OpenRaster, impression) -->
<script src="assets/js/heritage-retouche-pro.js?v=5" defer></script><!-- ✨ Retouche plus pro : les 17 outils (docs/design/retouche-pro.html) -->
<script src="assets/js/heritage-tresors.js?v=25" defer></script>
<script src="assets/js/heritage-tresors-design.js?v=6" defer></script>
<script src="assets/js/heritage-tresors-t1-reglages.js?v=4" defer></script><!-- ✨ Trésors : ⚙️ Réglages de ce trésor (famille montrée, qui, sujets délicats, dates, noms, enfants, langue, figer, partage, réglages tout prêts) -->
<script src="assets/js/heritage-tresors-t3.js?v=3" defer></script><!-- ✨ Trésors : 📐 mise en page, 📤 Envoyer vers…, ⤓ Télécharger… dans le ⋯ de chaque trésor (détection du contenu) -->
<script src="assets/js/heritage-bunker-moteur.js?v=21" defer></script>
<script src="assets/js/heritage-bunker.js?v=32" defer></script>
<script src="assets/js/heritage-bunker-plusA-moteur.js?v=1" defer></script>
<script src="assets/js/heritage-bunker-plusA.js?v=2" defer></script>
<script src="assets/js/heritage-bunker-plusB-moteur.js?v=1" defer></script>
<script src="assets/js/heritage-bunker-plusB.js?v=2" defer></script>
<script src="assets/js/heritage-bunker-plusC-moteur.js?v=1" defer></script>
<script src="assets/js/heritage-bunker-plusC.js?v=2" defer></script>
<script src="assets/js/heritage-tresors-memoire.js?v=18" defer></script>
<script src="assets/js/heritage-tresors-decouvrir.js?v=12" defer></script>
<script src="assets/js/heritage-tresors-jeux.js?v=16" defer></script>
<script src="assets/js/heritage-tresors-creer.js?v=6" defer></script>
<script src="assets/js/heritage-tresors-creer2.js?v=2" defer></script>
<script src="assets/js/heritage-tresors-lieux.js?v=9" defer></script>
<script src="assets/js/heritage-tresors-outils.js?v=6" defer></script>
<script src="assets/js/heritage-tresors-ciel.js?v=10" defer></script>
<script src="assets/js/heritage-tresors-merveilles.js?v=11" defer></script>
<script src="assets/js/heritage-tresors-histoires.js?v=8" defer></script>
<script src="assets/js/heritage-tresors-ateliers.js?v=16" defer></script>
<script src="assets/js/heritage-tresors-papiers.js?v=18" defer></script>
<script src="assets/js/heritage-tresors-voyages.js?v=5" defer></script>
<script src="assets/js/heritage-tresors-widgets.js?v=9" defer></script>
<script src="assets/js/heritage-tresors-listes.js?v=9" defer></script>
<script src="assets/js/heritage-tresors-epoque.js?v=6" defer></script>
<script src="assets/js/heritage-tresors-jeux2.js?v=7" defer></script>
<script src="assets/js/heritage-tresors-lot21.js?v=11" defer></script><!-- ✨ Trésors lot 21 : créer, jouer (aides communes ext.L21) -->
<script src="assets/js/heritage-tresors-lot21b.js?v=5" defer></script><!-- ✨ Trésors lot 21 : découvrir, garder (toise, dessins, boîte à secrets…) -->
<script src="assets/js/heritage-tresors-lot21c.js?v=6" defer></script><!-- ✨ Trésors lot 21 bis : arbres plantés, avant/après, 3D, podcast… -->
<script src="assets/js/heritage-tresors-lot21ter.js?v=4" defer></script><!-- ✨ Trésors lot 21 ter : créer (boules, cartes de vœux, BD, vitrail…) ; aides communes ext.L21t -->
<script src="assets/js/heritage-tresors-lot21ter-b.js?v=5" defer></script><!-- ✨ Trésors lot 21 ter : jouer (vrai ou faux, différences, blind test…) + widgets 🕰️ horloge, 💡 le saviez-vous -->
<script src="assets/js/heritage-tresors-lot21ter-c.js?v=6" defer></script><!-- ✨ Trésors lot 21 ter : découvrir (jour de naissance, prénoms, pays…) -->
<script src="assets/js/heritage-tresors-lot21ter-d.js?v=4" defer></script><!-- ✨ Trésors lot 21 ter : garder (mots d'enfants, annuaire, visites…) -->
<script src="assets/js/heritage-tresors-lot21quater.js?v=3" defer></script><!-- ✨ Trésors lot 21 quater : papier et déco (papier cadeau, billet de jeu, calendrier perpétuel…) ; aides communes ext.L21q -->
<script src="assets/js/heritage-tresors-lot21quater-b.js?v=7" defer></script><!-- ✨ Trésors lot 21 quater : jeux sur papier (rébus, sudoku, cherche-et-trouve, petit bac…) -->
<script src="assets/js/heritage-tresors-lot21quater-c.js?v=1" defer></script><!-- ✨ Trésors lot 21 quater : jouer ensemble, écrire (qui a dit ça, Kim, cartes à comparer, haïkus…) -->
<script src="assets/js/heritage-tresors-lot21quater-d.js?v=3" defer></script><!-- ✨ Trésors lot 21 quater : ateliers et cousinade (aimants, mandala, juste prix, corvées…) -->
<script src="assets/js/heritage-tresors-lot22.js?v=4" defer></script><!-- ✨ Trésors lot 22 : escape game, marque-page, surnoms, homonymes, gâteau-arbre ; aides communes ext.L22 (lib/tresors_lot22.php) -->
<script src="assets/js/heritage-tresors-lot22b.js?v=5" defer></script><!-- ✨ Trésors lot 22 : lettres retrouvées, atlas des écoles, carnet de bal, livre d’or, « Qui habitait là ? », rues à notre nom, remèdes -->
<script src="assets/js/heritage-tresors-lot23.js?v=6" defer></script><!-- ✨ Trésors lot 23 : memory des portraits, chanson des prénoms, une année dans la vie, plan de table, motif tissu, « Nous venons de… », métiers en cartes ; aides communes ext.L23 (lib/tresors_lot23.php) -->
<script src="assets/js/heritage-tresors-lot23b.js?v=12" defer></script><!-- ✨ Trésors lot 23 : 18 trésors existants améliorés (jours de souvenir, grille à l’écran, blason inventé, capsule 10 ans…) -->
<script src="assets/js/heritage-tresors-lot24.js?v=2" defer></script><!-- ✨ Trésors lot 24 : lettre « tes ancêtres », nuage des prénoms, mini-arbre, accordéon, arbre en briques ; aides communes ext.L24 -->
<script src="assets/js/heritage-tresors-lot24b.js?v=5" defer></script><!-- ✨ Trésors lot 24 : carte à gratter, fond d’écran-arbre, « Mes 4 grands-parents », ancêtre du jour à table ; + promenade GPX, menu de noces, musique de jeunesse, météo des mariages, cartes « plus vieux », cachettes -->
<script src="assets/js/heritage-tresors-lot25.js?v=4" defer></script><!-- ✨ Trésors lot 25 : pendu, charades, anagrammes, « Devine le lien », roue à table, quiz des gentilés ; aides communes ext.L25 (lib/tresors_lot25.php) -->
<script src="assets/js/heritage-tresors-lot25b.js?v=3" defer></script><!-- ✨ Trésors lot 25 : villages sur la carte (km d’écart), bataille navale des villages, puzzle des départements -->
<script src="assets/js/heritage-tresors-lot25c.js?v=4" defer></script><!-- ✨ Trésors lot 25 : labyrinthe de l’arbre, relie les points, pions-portraits, taquin, dés à raconter, cocotte, magie des âges -->
<script src="assets/js/heritage-tresors-lot25d.js?v=3" defer></script><!-- ✨ Trésors lot 25 : monogramme et sceau, lettrine, calligramme, fanions, fil tendu, pyrogravure, pochoir mural, panneau de village, carte de visite -->
<script src="assets/js/heritage-tresors-lot26.js?v=2" defer></script><!-- ✨ Trésors lot 26 : théâtre de papier, tableau périodique, constellation, carte au trésor, frise à marcher, cahier d’écriture, cartes de conversation ; aides communes ext.L26 -->
<script src="assets/js/heritage-tresors-lot26b.js?v=5" defer></script><!-- ✨ Trésors lot 26 : « À combien de vies de… », vies croisées, distance de l’amour, jours de marche, boussole des origines, année de travail, potager d’autrefois, dictée, calcul à l’ancienne -->
<script src="assets/js/heritage-tresors-lot26c.js?v=6" defer></script><!-- ✨ Trésors lot 26 : parrains et marraines, animaux, langues, musée, carnet des cousins, arbre d’une recette (lib/tresors_lot26.php) ; + « À qui je transmets », l’ancêtre moyen, la mélodie de la lignée -->
<script src="assets/js/heritage-tresors-lot27.js?v=1" defer></script><!-- ✨ Trésors lot 27 : marque-places, sous-verres, cadre photo géant, arbre vivant, carte murale à punaises, marionnettes à doigts, boîtes gigognes ; aides communes ext.L27 (lib/tresors_lot27.php) -->
<script src="assets/js/heritage-tresors-lot27b.js?v=2" defer></script><!-- ✨ Trésors lot 27 : livre à rabats, carnet d’explorateur, diorama, globe en fuseaux, bandeau de tasse, planche d’autocollants -->
<script src="assets/js/heritage-tresors-lot27c.js?v=3" defer></script><!-- ✨ Trésors lot 27 (2e moitié) : étiquettes à code QR des objets, CV de l’ancêtre, interview imaginaire, la famille en une minute, affiche « Avez-vous connu… ? », lettre à un cousin retrouvé ; aides ext.L27b (lib/tresors_lot27b.php) -->
<script src="assets/js/heritage-tresors-lot27d.js?v=4" defer></script><!-- ✨ Trésors lot 27 (2e moitié) : chaîne des savoir-faire, carnet de visite au cimetière, antécédents de santé, « Qui était là ? », objets mystère, relais des générations -->
<script src="assets/js/heritage-tresors-lot28a.js?v=4" defer></script><!-- ✨ Trésors lot 28 (A, aînés et accessibilité) : cartes de souvenirs pour les aînés, livret en gros caractères, histoires du soir à écouter, imagier des tout-petits, « Qui parle ? », carnet des anniversaires de mariage ; aides ext.L28a -->
<script src="assets/js/heritage-tresors-lot28b.js?v=1" defer></script><!-- ✨ Trésors lot 28 (B, raconter) : lettres croisées, journal télévisé d’époque, inventaire après décès illustré, photo de famille imaginaire, la vie en 3 émojis, livre des « premières » ; aides ext.L28b (lib/tresors_lot28b.php) -->
<script src="assets/js/heritage-tresors-lot28c.js?v=5" defer></script><!-- ✨ Trésors lot 28 (C, jeux) : l’apprenti archiviste, le message chiffré, la course des générations, le sondage de la famille, le passeport de la cousinade, le parrainage de recherche ; aides ext.L28c -->
<script src="assets/js/heritage-tresors-lot28d.js?v=5" defer></script><!-- ✨ Trésors lot 28 (D, objets à fabriquer) : éventail de la famille, bande de boîte à musique, photo façon ancienne, almanach de l’année, jeu de cartes de la famille, « D’où vient ton prénom ? » ; aides ext.L28d -->
<script src="assets/js/heritage-tresors-lot29h.js?v=3" defer></script><!-- ✨ Trésors lot 29 (H, biens, fêtes, enfants) : dots et contrats de mariage, testaments, bibliothèque de la famille, maisons natales à photographier, village d’origine en chiffres, livre « 80 ans de vie », discours de fête, quiz sur la personne fêtée, l’intrus d’époque, métiers pour l’école ; aides ext.L29h (lib/tresors_lot29h.php) -->
<script src="assets/js/heritage-tresors-lot29e.js?v=5" defer></script><!-- ✨ Trésors lot 29 (E, comprendre leur vie) : sa place dans la société, le rayon de sa vie, sa grande famille à chaque âge, ce qu’il a traversé, veuvage et remariage, les orphelins, les nourrices, l’apprentissage, en service, les mariages entre cousins ; aides ext.L29e (lib/tresors_lot29e.php) -->
<script src="assets/js/heritage-tresors-lot29f.js?v=5" defer></script><!-- ✨ Trésors lot 29 (F, recherche) : les racines les plus profondes, le carnet de visite aux archives, le message prêt pour l’entraide, le défi des 5 générations, le mur des énigmes, « Avez-vous ce document ? », le livre des actes ; aides ext.L29f (lib/tresors_lot29f.php) -->
<script src="assets/js/heritage-tresors-lot29g.js?v=3" defer></script><!-- ✨ Trésors lot 29 (G, noms et lignées) : livre des noms, mes origines en parts, les femmes de la lignée, le nombre de tes cousins, l’affiche de notre lien, les prénoms d’usage, la carte d’identité d’une branche, le berceau du nom, les ressemblances ; aides ext.L29g (lib/tresors_lot29g.php) -->
<script src="assets/js/heritage-tresors-lot30.js?v=2" defer></script><!-- ✨ Trésors lot 30 (9 idées de plus) : tombola de la cousinade, soirée enquête d’époque, pronostics de naissance, karaoké, bande photomaton, bande-annonce, lettre de valeurs, carte à tampons des visites ; le 🍾 millésime est dans les étiquettes (lot 21) ; ext.L30 (lib/tresors_lot30.php) -->
<script src="assets/js/heritage-tresors-lot31.js?v=5" defer></script><!-- ✨ Trésors lot 31 (33 de plus, 1/4 : aides ext.L31 et 🎪 cousinade) : olympiades, remise des prix, chamboule-tout, passe-tête, spectacle des enfants, veillée des rôles cachés, ni oui ni non, memory des voix, pochette de disque -->
<script src="assets/js/heritage-tresors-lot31b.js?v=2" defer></script><!-- ✨ Trésors lot 31 (2/4 : 🧸 pour les petits) : affiche de naissance, livre en tissu, tapis du village, avions et bateaux, pantin, bulletin rigolo, coloriage magique -->
<script src="assets/js/heritage-tresors-lot31c.js?v=1" defer></script><!-- ✨ Trésors lot 31 (3/4 : 🔨 à fabriquer) : boule à neige, arbre en pâte à sel, galets aux prénoms, arbre à photos, nichoir de naissance, carte à planter -->
<script src="assets/js/heritage-tresors-lot31d.js?v=3" defer></script><!-- ✨ Trésors lot 31 (4/4 : 💗 les liens) : 100 raisons, à faire avec les grands-parents, contrat pour rire, charte, cartes de fête, liste de souhaits, défi photo, dire bonjour, siècles vécus -->
<script src="assets/js/heritage-tresors-lot32.js?v=4" defer></script><!-- ✨ Trésors lot 32 (1/2, 🧰 outils) : classer les papiers, numériser les albums, « si je ne suis plus là », carnet du généalogiste, budget de la cousinade (docs/design/tresors-plus-12-listes.html) -->
<script src="assets/js/heritage-tresors-lot32b.js?v=4" defer></script><!-- ✨ Trésors lot 32 (2/2) : frise à remettre dans l’ordre, mots interdits, téléphone des générations, tirage du conscrit, livret de cérémonie, photophores (lanterne), voyage aux sources -->
<script src="assets/js/app-inattendues-2b.js?v=3" defer></script><!-- 💡 Idées inattendues 2 (lot b, 11 à 20) : les 10 pages des Trésors ; le reste se charge à la demande (LCNDA_LAZY « inattendues2b ») -->
<script src="assets/js/app-inattendues3-core.js?v=1" defer></script><!-- 💡 Idées inattendues 3 : calculs sans écran (netteté d’une photo, date et lieu EXIF, rue maison par maison, défi, médailles, concours, adresse du réseau de la maison) -->
<script src="assets/js/app-inattendues3.js?v=5" defer></script><!-- 💡 Idées inattendues 3 : les 8 pages des Trésors, 4 cartes du tableau de bord, 🖥️ Sauvegarde vers un autre ordinateur ; le reste à la demande (LCNDA_LAZY « inattendues3 ») -->
<script src="assets/js/heritage-tresors-listes-liens.js?v=5" defer></script><!-- ✨ Trésors ↔ 📋 Listes (lot 32) : bandeaux dans les deux sens, « Mettre dans la liste ? », deux versions, liste 🪦 Sépultures (lib/tresors_listes.php) -->
<script src="assets/js/heritage-tresors-mes.js?v=8" defer></script><!-- 🪄 Créer son trésor : moteur (morceaux, {mots}, widget, bloc de fiche, onglet) -->
<script src="assets/js/heritage-tresors-mes-atelier.js?v=9" defer></script><!-- 🪄 Créer son trésor : « Par quoi commencer ? », atelier, Mes trésors, partager -->
<script src="assets/js/heritage-tresors-t4-formats.js?v=1" defer></script><!-- ⤓ Télécharger · 📋 Copier : le menu commun, beaucoup de formats (ext.downloadMenu, ext.downloadAs) -->
<script src="assets/js/heritage-tresors-t4-envoyer.js?v=2" defer></script><!-- 📤 Envoyer vers… : 12 destinations de plus (panier, fiche, enquête, tableau de bord, Livre, carte, diagramme, agenda, jeu, son, mes trésors, médias) -->
<script src="assets/js/heritage-tresors-t2.js?v=5" defer></script><!-- ✨ Trésors : 🖼 portraits (forme, sépia, silhouette), 🎨 styles tout prêts, 🖨 impression (papier, marges, en-tête, numéros, page de garde) -->
<script src="assets/js/heritage-tresors-t2-accueil.js?v=4" defer></script><!-- ✨ Trésors : l’accueil (📌 épingler, 📑 en onglet, tri, affichage, 🎁 trésor du jour) -->
<script src="assets/js/heritage-tresors-etiquettes.js?v=2" defer></script><!-- ✨ Trésors : 🏷 Mes étiquettes sur les cartes (texte, couleur, taille, place, police, trait) -->
<script src="assets/js/heritage-tresors-t2-livret.js?v=1" defer></script><!-- ✨ Trésors : 📚 livret de plusieurs trésors (sommaire, 🖨, 📐 atelier de mise en page) -->
<script src="assets/js/heritage-retouch-simple.js?v=18" defer></script>
<script src="assets/js/heritage-fiches.js?v=59" defer></script>

<script src="assets/js/heritage-genealogies.js?v=8" defer></script>
<script src="assets/js/heritage-periodicals.js?v=24" defer></script>
<script src="assets/js/app-refaire-core.js?v=1" defer></script><!-- 🎨 Refaire le dessin : le moteur des retouches gardées dans un diagramme (l’écran : heritage-diagram-refaire.js, à la demande) -->
<script src="assets/js/heritage-diagrams-render.js?v=24" defer></script>
<script src="assets/js/heritage-diagrams.js?v=84" defer></script>
<script src="assets/js/app-diagrammes-onglet.js?v=16" defer></script><!-- 📈 l’onglet Diagrammes : tout s’ouvre dedans (galerie, éditeur, dossiers, ⭐, 🗑 corbeille) -->
<script src="assets/js/heritage-diagram-options.js?v=16" defer></script>
<script src="assets/js/heritage-diagram-source.js?v=4" defer></script><!-- 🎯 Qui, les années, ce qui est compté : seulement dans « Partir des données » ; ＋ plusieurs données par type -->
<script src="assets/js/heritage-diagram-genea.js?v=20" defer></script>
<script src="assets/js/heritage-vector.js?v=53" defer></script>
<script src="assets/js/heritage-vector-plus.js?v=4" defer></script>
<script src="assets/js/heritage-vector-v1b.js?v=4" defer></script>
<script src="assets/js/heritage-vector-map.js?v=27" defer></script>
<script src="assets/js/heritage-vector-tree.js?v=21" defer></script>
<script src="assets/js/heritage-vector-cards.js?v=19" defer></script>
<script src="assets/js/heritage-vector-seal.js?v=19" defer></script>
<script src="assets/js/heritage-research-gaps.js?v=22" defer></script>
<script src="assets/js/app-lecture-auto.js?v=4" defer></script>
<script src="assets/js/app-socface-core.js?v=4" defer></script>
<script src="assets/js/heritage-socface.js?v=14" defer></script>
<script src="assets/js/app-sources-ouvertes-core.js?v=3" defer></script>
<script src="assets/js/heritage-sources-ouvertes.js?v=8" defer></script>
<script src="assets/js/app-sources-ouvertes-2-core.js?v=2" defer></script>
<script src="assets/js/heritage-sources-ouvertes-2.js?v=3" defer></script>
<script src="assets/js/app-sources-ouvertes-3-core.js?v=4" defer></script>
<script src="assets/js/heritage-sources-ouvertes-3.js?v=5" defer></script>
<script src="assets/js/app-sources-ouvertes-4-core.js?v=3" defer></script>
<script src="assets/js/heritage-sources-ouvertes-4.js?v=8" defer></script>
<script src="assets/js/app-sources-ouvertes-5-core.js?v=5" defer></script>
<script src="assets/js/heritage-sources-ouvertes-5.js?v=8" defer></script>
<script src="assets/js/app-sources-ouvertes-6-core.js?v=3" defer></script>
<script src="assets/js/heritage-sources-ouvertes-6.js?v=6" defer></script>
<script src="assets/js/app-sources-ouvertes-7-core.js?v=5" defer></script>
<script src="assets/js/heritage-sources-ouvertes-7.js?v=5" defer></script>
<script src="assets/js/app-sources-ouvertes-8-core.js?v=2" defer></script>
<script src="assets/js/app-archives-en-ligne-core.js?v=3" defer></script>
<script src="assets/js/heritage-archives-en-ligne.js?v=7" defer></script>
<script src="assets/js/heritage-journal.js?v=13" defer></script>
<script src="assets/js/heritage-semaine.js?v=12" defer></script>
<script src="assets/js/app-ou-chercher-core.js?v=8" defer></script>
<script src="assets/js/app-ou-chercher-sortes.js?v=2" defer></script>
<script src="assets/js/heritage-ou-chercher.js?v=15" defer></script>
<script src="assets/js/app-ou-chercher-monde.js?v=2" defer></script>
<script src="assets/js/app-ou-chercher-openarch.js?v=1" defer></script>
<script src="assets/js/heritage-ou-chercher-plus.js?v=6" defer></script>
<script src="assets/js/app-liens-archives-core.js?v=3" defer></script>
<script src="assets/js/heritage-liens-archives.js?v=5" defer></script>
<script src="assets/js/heritage-services-cle2.js?v=4" defer></script><!-- 🔑 Services avec ma clé, série 2 : Paperless, Immich, LanguageTool, transcription, fonds en ligne, NOAA, trajets (lib/services_cle2.php) -->
<script src="assets/js/heritage-services-cle2-outils.js?v=3" defer></script><!-- 🔑 série 2 : branchements (correcteur, transcrire, météo, mode, cousinade) -->
<script src="assets/js/heritage-preuve.js?v=10" defer></script>
<script src="assets/js/heritage-biographie.js?v=9" defer></script>
<script src="assets/js/app-manques-saisie.js?v=1" defer></script><!-- 🔤 correcteur d’orthographe (Réglages → Accessibilité), ✍️ phrases du récit et 🌐 langue de la biographie -->
<script src="assets/js/heritage-journee.js?v=1" defer></script>
<script src="assets/js/heritage-monde.js?v=8" defer></script>
<script src="assets/js/app-lune-core.js?v=3" defer></script>
<script src="assets/js/heritage-lune.js?v=4" defer></script>
<script src="assets/js/heritage-eclipses-liste.js?v=4" defer></script>
<script src="assets/js/heritage-mouvements.js?v=1" defer></script>
<script src="assets/js/heritage-metiers-anciens.js?v=5" defer></script>
<script src="assets/js/heritage-archive-services.js?v=8" defer></script>
<script src="assets/js/heritage-series-archives.js?v=3" defer></script>
<script src="assets/js/heritage-citations.js?v=4" defer></script>
<script src="assets/js/heritage-hypotheses.js?v=6" defer></script>
<script src="assets/js/heritage-faces.js?v=12" defer></script>
<script src="assets/js/heritage-photo-compare.js?v=9" defer></script>
<script src="assets/js/app-meta-ecrire.js?v=1" defer></script><!-- 🏷 écrire EXIF / XMP / IPTC dans une photo (aussi pour Node) -->
<script src="assets/js/heritage-meta-ecrire.js?v=3" defer></script><!-- 🏷 Écrire dans le fichier (visionneuse), 🕐 décaler la date (Lot) -->
<script src="assets/js/app-infos-fichier-lire.js?v=3" defer></script><!-- ℹ️ lire toutes les infos cachées d’une image (exifr à la demande : assets/vendor/exifr) -->
<script src="assets/js/app-infos-fichier.js?v=3" defer></script><!-- ℹ️ Infos du fichier : volet sous l’image, 🔎 Tout voir, ⋯, clic droit, Réglages → Visionneuse d’images -->
<script src="assets/js/heritage-caviardage.js?v=2" defer></script><!-- ⬛ Caviardage avant de partager (Retouche, Lot, PDF, Envoyer vers) -->
<script src="assets/js/heritage-pdf-editor.js?v=6" defer></script><!-- 📄 Éditeur de PDF (pdf.js et pdf-lib chargés à la demande : assets/vendor) -->
<script src="assets/js/app-image-prints.js?v=1" defer></script>
<script src="assets/js/heritage-images-similaires.js?v=2" defer></script>
<script src="assets/js/heritage-lightbox-layout.js?v=6" defer></script>
<script src="assets/js/heritage-diagram-kinds.js?v=18" defer></script>
<script src="assets/js/heritage-diagram-ensembles.js?v=1" defer></script><!-- ⭐ Favoris, mes ensembles, onglets de la galerie des diagrammes -->
<script src="assets/js/heritage-graphs.js?v=10" defer></script>
<script src="assets/js/heritage-diagram-chiffres.js?v=9" defer></script>
<script src="assets/js/heritage-diagram-cartes.js?v=44" defer></script>
<script src="assets/js/heritage-diagram-more.js?v=15" defer></script>
<script src="assets/js/heritage-diagram-famille.js?v=14" defer></script>
<script src="assets/js/heritage-diagram-vie.js?v=8" defer></script>
<script src="assets/js/heritage-diagram-adn-chiffres.js?v=14" defer></script>
<script src="assets/js/heritage-diagram-cartes2.js?v=17" defer></script>
<script src="assets/js/heritage-prenoms-france.js?v=6" defer></script>
<script src="assets/js/heritage-prenoms-pays.js?v=6" defer></script>
<script src="assets/js/heritage-insee-donnees.js?v=3" defer></script>
<script src="assets/js/heritage-diagram-cartes-plus.js?v=7" defer></script>
<script src="assets/js/heritage-diagram-cartes-plus2.js?v=8" defer></script><!-- 🗺️ vague 2 : métiers, lignées, aire de vie, parrains, crises -->
<script src="assets/js/heritage-diagram-cartes-plus3.js?v=18" defer></script><!-- 🗺️ vague 3 : avant / après, petites cartes, pics, pour 1 000 habitants, deux chiffres, grille -->
<script src="assets/js/heritage-diagram-cartes-plus4.js?v=5" defer></script><!-- 🗺️ vague 4 : mariages, temps de trajet, frontières de l’époque, certitude, flux regroupés, carte animée -->
<script src="assets/js/heritage-diagram-cartes-plus5.js?v=6" defer></script><!-- 🗺️ vague 5 : prénoms, longévité, sépultures, soldats, vies d’une famille, quartiers, signatures, typographie, communes disparues, saisons, lignes de crête -->
<script src="assets/js/heritage-diagram-cartes-plus6.js?v=4" defer></script><!-- 🗺️ vague 6 : anamorphoses (formes étirées, réduites sur place, temps de trajet) -->
<script src="assets/js/heritage-diagram-cartes-plus7.js?v=12" defer></script><!-- 🗺️ vague 7 : semis de points, courbes de niveau, surface lissée, petits graphiques, trois chiffres, zones d’influence, plus présent qu’attendu -->
<script src="assets/js/heritage-diagram-cartes-plus8.js?v=3" defer></script><!-- 🗺️ vague 8 : précision des lieux, variantes d’un nom, archives disponibles, documents et photos, carte en 3D, flux animés -->
<script src="assets/js/heritage-profil-altitude.js?v=2" defer></script><!-- 📈 profil d’altitude commun (parcours GPS, 📈 Profil du relief de la Carte à dessiner) -->
<script src="assets/js/heritage-diagram-cartes-plus9.js?v=11" defer></script><!-- 🗺️ vague 9 : carte aux drapeaux, parcours GPS -->
<script src="assets/js/heritage-diagram-habillage.js?v=3" defer></script><!-- 🎀 habillage des cartes : loupe, « les 5 plus… », phrase-chiffre, affiche -->
<script src="assets/js/heritage-diagram-loin-de.js?v=5" defer></script><!-- 🗺 « Loin de… » : la distance au plus proche -->
<script src="assets/js/heritage-diagram-cartes-plus10.js?v=5" defer></script><!-- 🗺️ vague 10 : cartes complexes (où chercher, centre de gravité, bassin, temps de trajet, père/mère, zones à part, vue, ADN, animation) -->
<script src="assets/js/heritage-diagram-cartes-plus11.js?v=5" defer></script><!-- 🗺️ vague 11 : lignes de partage, chiffre et confiance, glissements (outils communs : cartes-plus10) -->
<script src="assets/js/heritage-diagram-cartes-plus12.js?v=3" defer></script><!-- 🗺️ vague 12 : la frontière entre les deux côtés, le cercle de la moitié, où vit l’humanité (GHS-POP, CC BY 4.0) -->
<script src="assets/js/heritage-diagram-plus-proche.js?v=6" defer></script><!-- 🗺 « Le plus proche de… » : la zone de chaque point (Voronoï), la part de la famille dans chacune -->
<script src="assets/js/heritage-diagram-voyage.js?v=7" defer></script><!-- 🧭 Carte de voyage : trajets, escales, symboles, encart, mers, cartouche (façon carte ancienne) -->
<script src="assets/js/heritage-diagram-fleuves.js?v=6" defer></script><!-- 🌊 Fleuves et bassins : rivières colorées par bassin, la famille par bassin, les métiers de l’eau (et un calque de Carte libre) -->
<script src="assets/js/heritage-diagram-graphique.js?v=21" defer></script>
<script src="assets/js/heritage-diagram-nouveaux.js?v=12" defer></script>
<script src="assets/js/heritage-diagram-manquants.js?v=10" defer></script>
<script src="assets/js/heritage-diagram-assistant.js?v=6" defer></script>
<script src="assets/js/heritage-diagram-lot-c.js?v=4" defer></script>
<script src="assets/js/app-diagram-plus-core.js?v=3" defer></script>
<script src="assets/js/heritage-diagram-plus.js?v=9" defer></script>
<script src="assets/js/heritage-diagram-lot-b.js?v=4" defer></script>
<script src="assets/js/heritage-diagram-perso.js?v=23" defer></script>
<script src="assets/js/heritage-diagram-perso-rangement.js?v=7" defer></script><!-- ⚙️ Personnaliser : 🔍 chercher un réglage, ● sections changées et ↺, 📋 copier le style d’un autre diagramme, ✎ ranger la liste (ordre, ★, 👁, 🖼 allure de la liste) -->
<script src="assets/js/heritage-diagram-textes.js?v=3" defer></script><!-- 🔤 ⚙️ Personnaliser : textes autour du dessin (légende, groupes, note, source) -->
<script src="assets/js/heritage-diagram-donnees.js?v=9" defer></script><!-- 📊 Partir des données : une liste, une question (maquette docs/design/diagrammes-donnees.html) -->
<script src="assets/js/heritage-diagram-fond-carte.js?v=7" defer></script><!-- 🗺 le fond des cartes des diagrammes (⚙️ Personnaliser) : aucun, couleur, frontières, tuiles de l'app, opacité, filtre -->
<script src="assets/js/heritage-diagram-projections.js?v=5" defer></script><!-- 🧭 la projection des cartes des diagrammes (⚙️ Personnaliser) : 153 projections (dont ✨ Surprenantes), centre, rotation du globe, ⬆ Nord / ⬇ Sud en haut -->
<script src="assets/js/heritage-carte-outils.js?v=4" defer></script><!-- 🧰 les outils des cartes : déformations (Tissot), vraie taille, jour et nuit à une date, même latitude que mon village -->
<script src="assets/js/heritage-villes-carte.js?v=4" defer></script><!-- 🏙 Villes affichées… sur toutes les cartes (Carte de l’app, diagrammes, Carte libre, widget carte) : choisies, grandes villes, lieux de la famille ; listes enregistrées -->
<script src="assets/js/heritage-zone-carte.js?v=2" defer></script><!-- 🌍 Zone… sur toutes les cartes : zones toutes faites, recherche, ⭐ mes zones, autour de ma famille, tracer un cadre -->
<script src="assets/js/heritage-diagram-lot-a.js?v=4" defer></script>
<script src="assets/js/heritage-diagram-nouveaux3.js?v=6" defer></script><!-- 📊 plan avec données, barres radiales superposées, soleil hiérarchique -->
<script src="assets/js/heritage-diagram-nouveaux2.js?v=2" defer></script><!-- 📊 impasses, sources par génération, progression, grappes ADN, cM partagés, flux de la succession, arbre de dévolution, infographie d'une vie -->
<script src="assets/js/heritage-diagram-nouveaux1.js?v=7" defer></script><!-- 📊 éventail de descendance, génogramme, consanguinité couple par couple, taille des familles, tresse des lignées, famille et Histoire, horizon, comparer deux familles -->
<script src="assets/js/heritage-diagram-nouveaux4.js?v=4" defer></script><!-- 📊 barres d’erreur, barres OHLC, graphique Kagi, point et figure -->
<script src="assets/js/heritage-diagram-logigramme.js?v=6" defer></script><!-- 🔀 arbre de décision / logigramme, clé, couloirs, métro, arête de poisson, cycle, états, possibilités, mur d’enquête, 2×2, frise qui se divise, chemin critique -->
<script src="assets/js/heritage-diagram-lot17.js?v=4" defer></script><!-- 📊 lot 17 : course de barres, bulles qui bougent, vie en semaines, rivière de vie, Marey, arbre décoratif, cercle des cousins, tableau des parentés, frise à deux étages, noms qui se ressemblent, jour × mois -->
<script src="assets/js/heritage-diagram-lot17b.js?v=6" defer></script><!-- 📊 lot 17 bis : Pareto, Lorenz, UpSet, cube espace-temps, rose des départs, code-barres, conscrits, lignée directe, contradictions, mur des visages, matrice de nuages, pouvoir d’achat ; éventail par métier, carte en étoile, nuage en forme, berceau en cercles -->
<script src="assets/js/heritage-diagram-lot17c.js?v=2" defer></script><!-- 📊 lot 17 ter (1) : le nom va-t-il s’éteindre, jour de la semaine × mois, durée d’une génération, strates, tournée de visites, « à ton âge », part d’ADN théorique, famille recomposée -->
<script src="assets/js/heritage-diagram-lot17d.js?v=3" defer></script><!-- 📊 lot 17 ter (2) : carrière en escalier, maisonnée au recensement, terres de la famille, dots comparées, constellation des ancêtres, météo des naissances, cernes d’une vie, vies alignées par âge -->
<script src="assets/js/heritage-tournee-animee.js?v=4" defer></script><!-- 🚗 « ▶ Rejouer la tournée » : diagramme « Tournée animée » et Carte → 🧭 Outils (docs/design/tournee-animee.html) -->
<script src="assets/js/heritage-diagram-nouveaux5.js?v=5" defer></script><!-- 📊 douze de plus : arbre papillon, arbre en H, ancêtres face aux guerres, face à la moyenne, âges arrondis, filiations particulières, histoire d’une maison, voisins, parcours militaire, écoles et diplômes, départs à l’étranger, tableau périodique -->
<script src="assets/js/heritage-diagram-inattendues3.js?v=1" defer></script><!-- 🏘️ Toute une rue, maison par maison (recensements ; idées inattendues 3) -->
<script src="assets/js/heritage-diagram-pousses.js?v=5" defer></script><!-- 🌱 dix-huit de plus : rose des vents, climatogramme, bandes du climat, spirale des températures, soleil sur l’année, calendrier des lunes, carte façon Minard, fils de vies, courbe annotée, réseau en ruche, liens en faisceaux, Euler à la bonne taille, carte de chaleur triée, courbes de densité, incertitude en dégradé, tableau à mini-courbes, mosaïque de Voronoï, étoiles de comparaison -->
<script src="assets/js/heritage-diagram-plus40a.js?v=5" defer></script><!-- ➕ quarante de plus (1re moitié) : graphique de contrôle, droite de tendance, matrice de corrélation, carte des ressemblances (ACP), forêt, nuage de pluie, décomposition, alvéoles, courbe en cloche, cible, fleurs, arbre de Pythagore, courbe en cercle, chaleur en rond, horloge de 24 h, pyramide à étages, tableau périodique, barres en 3D, lignes d’égale valeur, champ de flèches -->
<script src="assets/js/heritage-diagram-plus40b.js?v=5" defer></script><!-- ➕ quarante de plus (2e moitié) : carte en camemberts, le monde vu de mon village, globe qui tourne, carte origine-destination en grille, mini-frises sur la carte, histomap, époques emboîtées, mots dans le temps, mot en contexte, jeu de l’oie d’une vie, données en bande dessinée, diagramme de séquence, schéma de données, moyeu et rayons, matrice de risques, tapis de famille, mélodie des données, calligramme, affiche typographique -->
<script src="assets/js/heritage-diagram-code.js?v=5" defer></script><!-- 📈 Diagramme en code (Mermaid, Vega-Lite, Graphviz : le moteur de Mon site web) et l’onglet « </> Code » de tous les diagrammes -->
<script src="assets/js/heritage-diagram-plus25.js?v=5" defer></script><!-- ➕ vingt-cinq de plus : délais des actes, prénoms redonnés, côté des parrains, mères décédées après une naissance, noms « dit », signatures alignées, chaîne de propriété, qualité des fiches, arbre des sources, poids des indices, cités ensemble, posent ensemble, correspondances en arcs, qui faire tester en ADN, terminaisons des lieux, deux lieux à la même échelle, carte-ruban, tableau synchronoptique, dispersion connectée, Circos, réseau en matrice, mur de briques, arbre en pixels, récit animé, deux diagrammes à curseur -->
<script src="assets/js/heritage-diagram-plus7.js?v=4" defer></script><!-- 📊 les 7 diagrammes manquants : éventail du chromosome X, nuage cM × segments, tableau des testeurs, naissances selon l’âge de la mère, rang de naissance des ancêtres, garçons et filles trouvés, entonnoir -->
<script src="assets/js/heritage-diagram-lot18a.js?v=4" defer></script><!-- 📊 lot 18 a : calendrier cosmique, joies et peines, perte des parents, rang de naissance, destins d’une génération, noms d’une femme, institutions d’une vie, échelle des qualités, portrait-robot de la lignée, fil improbable (lib/diagram_lot18a.php) -->
<script src="assets/js/heritage-diagram-lot18b.js?v=4" defer></script><!-- 📊 lot 18 b : combien de prénoms, langues des actes, planche de Galton, loi de Benford, compteur kilométrique, exode rural, cousins et distance, âge élastique, casquettes, temps de recherche -->
<script src="assets/js/heritage-diagram-lot18c.js?v=5" defer></script><!-- 📊 lot 18 c : bibliothèque des sources, toile de tout, rue des ancêtres, tournesol, visages de données, banquet des ancêtres, palette des photos, échelle d’accord, arbre radial, matrice de bulles (lib/diagram_lot18c.php) -->
<script src="assets/js/heritage-diagram-tableau.js?v=5" defer></script><!-- 📊 maquette « diagrammes-tableau » : cercle en alvéoles, classement strié, forme et chute, spirale au jour / à l’heure, 🧩 affiche de données (lib/diagram_tableau.php) -->
<script src="assets/js/heritage-diagram-couches.js?v=6" defer></script><!-- 🗂 carte en couches (superposer plusieurs cartes), ▦ motifs au lieu des couleurs -->
<script src="assets/js/heritage-diagram-perso-plus.js?v=5" defer></script><!-- ⚙️ Personnaliser + : couleurs par nom, hachures, mise en avant, nombres, légende, signature, effets, nord et échelle, langue, accessibilité -->
<script src="assets/js/heritage-cartes-separees.js?v=3" defer></script><!-- 🗂 Cartes séparées : le socle (lignes rangées à part, classeur, réglages communs) de la Carte à dessiner ; ses écrans à la demande (LCNDA_LAZY « cartesSeparees ») -->
<script src="assets/js/heritage-carte-libre.js?v=19" defer></script><!-- 🖌 Carte à dessiner : calques, styles tout faits, textes et annotations (type des Diagrammes, Outils de modification, « Dessiner cette carte ») -->
<script src="assets/js/heritage-artist.js?v=21" defer></script>
<script src="assets/js/heritage-artist-fields.js?v=17" defer></script>
<script src="assets/js/heritage-artist-panel.js?v=18" defer></script>
<script src="assets/js/heritage-artist-music.js?v=14" defer></script>
<script src="assets/js/heritage-artist-art.js?v=13" defer></script>
<script src="assets/js/heritage-artist-books.js?v=12" defer></script>
<script src="assets/js/heritage-artist-film.js?v=12" defer></script>
<script src="assets/js/heritage-sciences.js?v=9" defer></script>
<script src="assets/js/heritage-sciences-explore.js?v=5" defer></script>
<script src="assets/js/heritage-sciences-profile.js?v=9" defer></script>
<script src="assets/js/heritage-artist-page.js?v=20" defer></script>
<script src="assets/js/heritage-artist-list.js?v=19" defer></script>
<script src="assets/js/heritage-artist-import.js?v=18" defer></script>
<script src="assets/js/heritage-artist-catalogue.js?v=18" defer></script>
<script src="assets/js/heritage-scene.js?v=13" defer></script>
<script src="assets/js/heritage-scene-list.js?v=7" defer></script>
<script src="assets/js/heritage-scene-actor.js?v=8" defer></script>
<script src="assets/js/heritage-scene-series.js?v=9" defer></script>
<script src="assets/js/heritage-oeuvres.js?v=8" defer></script>
<script src="assets/js/heritage-oeuvres-fiches.js?v=9" defer></script>
<script src="assets/js/heritage-oeuvres-types.js?v=3" defer></script>
<script src="assets/js/heritage-oeuvres-wizard.js?v=9" defer></script>
<script src="assets/js/heritage-oeuvres-metiers.js?v=7" defer></script>
<script src="assets/js/heritage-profils.js?v=18" defer></script>
<script src="assets/js/heritage-profils-politique.js?v=5" defer></script>
<script src="assets/js/heritage-profils-sport.js?v=6" defer></script>
<script src="assets/js/heritage-profils-liste.js?v=13" defer></script>
<script src="assets/js/heritage-profils-choix.js?v=3" defer></script>
<script src="assets/js/heritage-blocs.js?v=11" defer></script>
<script src="assets/js/heritage-blocs-press.js?v=5" defer></script>
<script src="assets/js/heritage-blocs-awards.js?v=7" defer></script>
<script src="assets/js/heritage-sante.js?v=5" defer></script>
<script src="assets/js/app-cousinade-core.js?v=2" defer></script>
<script src="assets/js/heritage-cousinade.js?v=11" defer></script>
<script src="assets/js/heritage-cousinade-v4b.js?v=7" defer></script><!-- 🗂 cousinade v4b : budget, programme, tâches, sondage de date, covoiturage et hébergement, carte des invités, souvenirs, livret -->
<script src="assets/js/heritage-successoral-core.js?v=10" defer></script>
<script src="assets/js/heritage-successoral-outils-core.js?v=2" defer></script>
<script src="assets/js/heritage-successoral-plus2-core.js?v=6" defer></script>
<script src="assets/js/heritage-successoral-plus3-core.js?v=2" defer></script>
<script src="assets/js/heritage-successoral-plus4-core.js?v=3" defer></script>
<script src="assets/js/heritage-successoral-plus6-core.js?v=1" defer></script>
<script src="assets/js/heritage-successoral-plus7-core.js?v=5" defer></script>
<script src="assets/js/heritage-successoral-plus8-core.js?v=5" defer></script>
<script src="assets/js/heritage-successoral-plus9-core.js?v=2" defer></script>
<script src="assets/js/heritage-successoral.js?v=32" defer></script>
<script src="assets/js/heritage-successoral-dossiers.js?v=23" defer></script>
<script src="assets/js/heritage-successoral-outils.js?v=7" defer></script>
<script src="assets/js/heritage-successoral-plus2.js?v=13" defer></script>
<script src="assets/js/heritage-successoral-plus2b.js?v=9" defer></script>
<script src="assets/js/heritage-successoral-plus3.js?v=3" defer></script><!-- 🧰 Successions : dix outils de plus (boîte à outils d’un dossier) -->
<script src="assets/js/heritage-successoral-droit-core.js?v=3" defer></script>
<script src="assets/js/heritage-successoral-droit.js?v=11" defer></script>
<script src="assets/js/heritage-successoral-plus4.js?v=3" defer></script><!-- 🧮 Successions : quatorze ajouts (onglet Succession, rentabilité, rapport annuel, modèles) -->
<script src="assets/js/heritage-successoral-plus6.js?v=2" defer></script><!-- 🧭 Successions : six aides (onglet Aides, délais moyens, dossier d’exemple) -->
<script src="assets/js/heritage-successoral-plus7.js?v=5" defer></script><!-- 🧷 Successions : vingt ajouts (onglet Compléments, carnet d’adresses, coût par organisme, partenaires, RGPD) -->
<script src="assets/js/heritage-successoral-audit.js?v=3" defer></script>
<script src="assets/js/heritage-successoral-plus8.js?v=5" defer></script><!-- ⏳ 🪪 🚦 ⚱️ 🕶 Successions : pièces trop anciennes, contrôle d’identité, prêt pour le notaire, décès le même jour, copie anonymisée -->
<script src="assets/js/heritage-successoral-plus9.js?v=4" defer></script><!-- 📜 🇪🇺 🔎 🗂 📥 🧾 ⏳ 🕰 🙊 🧪 🔔 📈 🔁 🧩 🕵️ ⚠️ 🏠 📞 🕯 👪 🗓 🌳 Successions, la suite -->
<script src="assets/js/heritage-successoral-onglets.js?v=3" defer></script><!-- 🗂 Successions : Organiser les onglets, onglets à moi -->
<script src="assets/js/heritage-complements-core.js?v=7" defer></script>
<script src="assets/js/heritage-complements.js?v=7" defer></script>
<script src="assets/js/heritage-complements-2.js?v=9" defer></script>
<script src="assets/js/heritage-blocs-school.js?v=7" defer></script>
<script src="assets/js/heritage-creations.js?v=5" defer></script>
<script src="assets/js/app-correspondances-core.js?v=2" defer></script>
<script src="assets/js/heritage-onglets-documents.js?v=54" defer></script>
<script src="assets/js/heritage-liseuse.js?v=7" defer></script>
<script src="assets/js/app-albums-core.js?v=1" defer></script>
<script src="assets/js/heritage-albums.js?v=3" defer></script>
<script src="assets/js/heritage-onglets-catalogue.js?v=11" defer></script>
<script src="assets/js/heritage-catalogue-plus.js?v=3" defer></script>
<script src="assets/js/heritage-catalogue-plus-b.js?v=6" defer></script>
<script src="assets/js/heritage-transcribe-view.js?v=15" defer></script>
<script src="assets/js/heritage-transcribe-acte-core.js?v=9" defer></script>
<script src="assets/js/heritage-transcribe-acte.js?v=31" defer></script>
<script src="assets/js/heritage-transcribe-trouve.js?v=12" defer></script>
<script src="assets/js/heritage-transcribe-relecture.js?v=7" defer></script>
<script src="assets/js/heritage-transcribe-gabarit.js?v=10" defer></script>
<script src="assets/js/heritage-transcribe-aligne.js?v=3" defer></script>
<script src="assets/js/heritage-liens.js?v=5" defer></script>
<script src="assets/js/heritage-recueil-docs.js?v=6" defer></script>
<script src="assets/js/heritage-pages.js?v=5" defer></script>
<script src="assets/js/heritage-transcribe-pages.js?v=1" defer></script>
<script src="assets/js/heritage-transcribe-blocs.js?v=1" defer></script>
<script src="assets/js/heritage-transcribe-compare.js?v=9" defer></script>
<script src="assets/js/heritage-transcribe-xml.js?v=1" defer></script>
<script src="assets/js/heritage-transcribe-contexte.js?v=12" defer></script>
<script src="assets/js/heritage-transcribe.js?v=117" defer></script>
<script src="assets/js/heritage-transcribe-v4b.js?v=7" defer></script><!-- 📜 Atelier v4b : import ALTO / PAGE, lignes déplacées d’un coup, commentaires, relecture à plusieurs, registre entier -->
<script src="assets/js/heritage-photomaps-time.js?v=3" defer></script>
<script src="assets/js/heritage-photomaps.js?v=22" defer></script>
<script src="assets/js/heritage-transcribe-list.js?v=10" defer></script>
<script src="assets/js/heritage-atelier-regle.js?v=2" defer></script>
<script src="assets/js/heritage-atelier-suivant.js?v=4" defer></script>
<script src="assets/js/heritage-atelier-iiif.js?v=5" defer></script>
<script src="assets/js/heritage-atelier-recherche.js?v=4" defer></script>
<script src="assets/js/heritage-atelier-couches.js?v=1" defer></script>
<script src="assets/js/heritage-atelier-entrainer.js?v=2" defer></script>
<script src="assets/js/heritage-atelier-aides.js?v=4" defer></script>
<script src="assets/js/heritage-atelier-plus2-data.js?v=1" defer></script>
<script src="assets/js/heritage-atelier-plus2.js?v=10" defer></script><!-- 📜 Atelier, outils en plus (2) : mots d’autrefois, latin, lettres du scribe, voix, résumé, seconde lecture, relevé, objectif (lib/atelier_plus2.php) -->
<script src="assets/js/heritage-atelier-registre.js?v=5" defer></script><!-- 📚 un registre entier : 📈 statistiques et pics, 🗺 carte des lieux, 📒 répertoire des notaires (lib/atelier_registre.php) -->
<script src="assets/js/heritage-atelier-plus3-data.js?v=3" defer></script>
<script src="assets/js/heritage-atelier-plus3.js?v=8" defer></script><!-- 📜 Atelier, outils en plus (3) : plan, personnes et croquis, rayé / ajout / marge, mots douteux, dictée, relevé comparé, actes jumeaux (lib/atelier_plus3.php) -->
<script src="assets/js/heritage-atelier-pages-noms-data.js?v=2" defer></script>
<script src="assets/js/heritage-atelier-pages-noms.js?v=1" defer></script><!-- 📑 Répartir en pages, 👥 renommer / fusionner / séparer / ignorer les personnes repérées (lib/atelier_pages_noms_data.php) -->
<script src="assets/js/heritage-slideshow.js?v=37" defer></script>
<script src="assets/js/heritage-keynote.js?v=44" defer></script>
<script src="assets/js/heritage-keynote-v5a.js?v=7" defer></script><!-- 🎤 présentation v5a : liens, répétition, table lumineuse, commentaires, rechercher, voix off, sous-titres, QR, page HTML, quiz -->
<script src="assets/js/heritage-tableur.js?v=21" defer></script>
<script src="assets/js/heritage-tableur-cibles.js?v=7" defer></script>
<script src="assets/js/heritage-tableur-base.js?v=4" defer></script>
<script src="assets/js/heritage-tableur-plus.js?v=4" defer></script>
<script src="assets/js/heritage-tableur-outils.js?v=6" defer></script>
<script src="assets/js/heritage-tableur-v1a.js?v=5" defer></script>
<script src="assets/js/heritage-calculette.js?v=13" defer></script>
<script src="assets/js/heritage-traitement-texte.js?v=15" defer></script>
<script src="assets/js/heritage-traitement-texte-cmd.js?v=6" defer></script>
<script src="assets/js/heritage-traitement-texte-outils.js?v=13" defer></script>
<script src="assets/js/heritage-traitement-texte-fichiers.js?v=15" defer></script>
<script src="assets/js/heritage-traitement-texte-fusion.js?v=5" defer></script>
<script src="assets/js/heritage-traitement-texte-relecture.js?v=2" defer></script>
<script src="assets/js/heritage-traitement-texte-onglets.js?v=5" defer></script>
<script src="assets/js/heritage-traitement-texte-v1a.js?v=2" defer></script>
<script src="assets/js/heritage-site-web-code.js?v=11" defer></script>
<script src="assets/js/heritage-site-web-compat.js?v=3" defer></script>
<script src="assets/js/heritage-site-web-html-ref.js?v=1" defer></script>
<script src="assets/js/heritage-site-web-cssjs-ref.js?v=1" defer></script>
<script src="assets/js/heritage-site-web-html-attrs.js?v=1" defer></script>
<script src="assets/js/heritage-site-web-blocs.js?v=16" defer></script>
<script src="assets/js/heritage-site-web-diagramme.js?v=5" defer></script><!-- 📈 Diagramme en code : Mermaid, Vega-Lite, Graphviz (bibliothèques chargées à la demande, dans une page isolée) -->
<script src="assets/js/heritage-site-web.js?v=49" defer></script>
<script src="assets/js/heritage-site-web-avance.js?v=7" defer></script><!-- ✨ site avancé (1re moitié) : grille, blocs avancés, thèmes, clair/sombre, modèles de pages, fil d’Ariane, arbre et frise interactifs, actes, PDF, mur, branches, visionneuse, images légères, verrou des pages -->
<script src="assets/js/heritage-site-web-v5a.js?v=4" defer></script><!-- 🌳 site familial complet : pages de personnes, recherche, sitemap, verrou, mentions, langues, actualités, QR -->
<script src="assets/js/heritage-site-web-avb.js?v=5" defer></script><!-- 🚀 diffusion et qualité : liens, moteurs, langues, hors ligne, visiteurs, auteurs, présentation + télécommande, livre, domaine, ♿ ; 📤 WebDAV/SFTP, journal (lib/website_avance_b.php) -->
<script src="assets/js/heritage-desk-widgets.js?v=11" defer></script>
<script src="assets/js/app-signaler.js?v=2" defer></script>
<script src="assets/js/app-mises-a-jour.js?v=3" defer></script>
<script src="assets/js/heritage-lot.js?v=14" defer></script>
<script src="assets/js/app-outils-scan-engine.js?v=1" defer></script><!-- 📠 🔦 📏 calculs du Scanner, du Révélateur et de la Mesure (aussi pour Node) -->
<script src="assets/js/heritage-outils-scan.js?v=6" defer></script><!-- 📠 Scanner de documents, 🔦 Révélateur d’acte, 📏 Mesurer sur une image (Outils de modification) -->
<script src="assets/js/heritage-house-vides.js?v=1" defer></script>
<script src="assets/js/heritage-house-plus.js?v=6" defer></script>
<script src="assets/js/heritage-cadastre.js?v=6" defer></script>
<script src="assets/js/heritage-cadastre-relier.js?v=1" defer></script><!-- 👤 relier une parcelle à une personne : bulle de la Carte, fiche -->
<script src="assets/js/heritage-cadastre-bloc.js?v=2" defer></script><!-- 🗺 le bloc des parcelles : cartes et couleurs -->
<script src="assets/js/heritage-cadastre-bloc-reglages.js?v=2" defer></script>
<script src="assets/js/heritage-successions.js?v=8" defer></script>
<script src="assets/js/app-cartes-outils-core.js?v=2" defer></script>
<script src="assets/js/heritage-cartes-outils.js?v=9" defer></script>
<script src="assets/js/app-cartes-perso-core.js?v=3" defer></script><!-- 🗺 Mes cartes : calculs (aussi pour Node) -->
<script src="assets/js/heritage-cartes-perso.js?v=7" defer></script><!-- 🗺 Mes cartes (Carte) -->
<script src="assets/js/heritage-lieux-a-placer.js?v=4" defer></script><!-- 📍 Lieux à placer (Carte, tableau de bord, Listes → Lieux) -->
<script src="assets/js/app-metiers-carte-core.js?v=2" defer></script><!-- 🧬 🗺 noyau commun (aussi pour Node) -->
<script src="assets/js/heritage-metiers-arbre.js?v=4" defer></script><!-- 🧬 Arbre des métiers (Graphiques) -->
<script src="assets/js/heritage-carte-vie.js?v=4" defer></script><!-- 🗺 Carte de la vie d’une personne -->
<script src="assets/js/heritage-cartes-plus.js?v=7" defer></script>
<script src="assets/js/heritage-cartes-comparer.js?v=2" defer></script><!-- ⊞ Comparer : la planche de cartes qui bougent ensemble (toutes les cartes de l’app) -->
<script src="assets/js/heritage-carte-ajouts.js?v=6" defer></script><!-- 🗺 Carte : flux, zones, petites cartes, qualité des lieux, 🌐 calques, rayon, lasso, nom, ADN, voyage, GPX / KML -->
<script src="assets/js/heritage-carte-affichages.js?v=1" defer></script><!-- 🗺 Carte → Affichage O–X (cercles, alvéoles, personnes, lignes de vie, couleurs par nom / branche / génération / siècle, contours, anneaux) et Options (Sosa, ancêtres, noms, âge, fiabilité, frontières, 1789, échelle, petite carte, impression) -->
<script src="assets/js/heritage-carte-options-plus.js?v=4" defer></script><!-- 🗺 Carte → Options : Filtrer · Lire · Fond · Pratique (20 de plus) et « ＋ Créer une option » -->
<script src="assets/js/heritage-fonds-carte.js?v=2" defer></script>
<script src="assets/js/heritage-fonds-libres.js?v=13" defer></script>
<script src="assets/js/heritage-house-dxf.js?v=3" defer></script>
<script src="assets/js/heritage-house.js?v=57" defer></script>
<script src="assets/js/heritage-house3d.js?v=22" defer></script>
<script src="assets/js/heritage-house-lib.js?v=19" defer></script>
<script src="assets/js/heritage-house-more.js?v=3" defer></script>
<script src="assets/js/heritage-house-pics.js?v=2" defer></script>
<script src="assets/js/heritage-house-metiers.js?v=1" defer></script>
<script src="assets/js/heritage-house-cultes.js?v=1" defer></script>
<script src="assets/js/heritage-house-equip.js?v=1" defer></script>
<script src="assets/js/heritage-house-objets.js?v=2" defer></script>
<script src="assets/js/heritage-house-v5b.js?v=3" defer></script><!-- 🧰 maison v5b : façades, export GLB et OBJ, terrain, mètre 3D, meubles d’après un inventaire, pièces d’après un recensement, QR -->
<script src="assets/js/heritage-frontieres.js?v=4" defer></script>
<script src="assets/js/heritage-anim-fx.js?v=3" defer></script><!-- 🎞 ◆ images clés, effets, pistes son du Studio d’animation -->
<script src="assets/js/heritage-anim-render.js?v=17" defer></script>
<script src="assets/js/heritage-anim-cartes.js?v=1" defer></script><!-- 🎞 trois cartes animées : traînées lumineuses, la famille s’installe, de la carte à la barre (scènes du Studio) -->
<script src="assets/js/heritage-diagram-cartes-anim.js?v=3" defer></script><!-- 🎞 les mêmes, en diagrammes (▶ Aperçu, 🎞 Animer) : après heritage-anim-cartes.js -->
<script src="assets/js/heritage-anim-export.js?v=9" defer></script>
<script src="assets/js/heritage-anim-studio.js?v=28" defer></script>
<script src="assets/js/heritage-anim-v3a.js?v=3" defer></script><!-- 🎞 Studio v3a : passages, relief, particules, texte sur tracé, fond vert, globe, bandeaux nom -->
<script src="assets/js/heritage-anim-scenes12.js?v=4" defer></script><!-- 🎞 Studio : douze scènes (éventail, vies, points, flux, nom, calendrier, acte, lettre, zoom, deux familles, chiffres, bandeau) -->
<script src="assets/js/heritage-anim-scenes16.js?v=2" defer></script><!-- 🎞 Studio : 32 scènes de plus (voyage, cortège, village, ciel de naissance, remonter le temps, preuve, album, photo de groupe, carte postale, voix, prix, ADN, arbre 3D, générique, film muet, sommaire…) : après heritage-anim-studio.js -->
<script src="assets/js/heritage-envoyer.js?v=6" defer></script>
<script src="assets/js/app-convertir.js?v=9" defer></script><!-- 🔄 Convertir, compresser : la fenêtre commune, le menu d’un fichier (Ouvrir · Transformer), l’outil Convertisseur (TIFF : UTIF.js, HEIC : libheif-js à la demande ; MP4 : FFmpeg détecté, jamais livré) -->
<script src="assets/js/heritage-collage.js?v=5" defer></script><!-- 🖼 Collage et planche de photos (Outils de modification) -->
<script src="assets/js/heritage-ecriture.js?v=7" defer></script><!-- ✍️ La police d’écriture d’un ancêtre (Mes écritures) -->
<script src="assets/js/heritage-gif-simple.js?v=7" defer></script><!-- 🎞 GIF simple du Montage -->
<script src="assets/js/heritage-dna.js?v=34" defer></script>
<script src="assets/js/heritage-press-ads.js?v=15" defer></script>
<script src="assets/js/museum-viewer.js?v=15" defer></script>
<script src="assets/js/heritage-museum.js?v=29" defer></script>
<script src="assets/js/heritage-questions.js?v=8" defer></script>
<script src="assets/js/heritage-photo-ask.js?v=4" defer></script>
<script src="assets/js/heritage-courriers-actes.js?v=7" defer></script>
<script src="assets/js/heritage-archives-dispo.js?v=4" defer></script>
<script src="assets/js/heritage-recherche-fr.js?v=1" defer></script>
<script src="assets/js/heritage-questions-plus.js?v=2" defer></script>
<script src="assets/js/heritage-postcards.js?v=6" defer></script>
<script src="assets/js/heritage-place-photos.js?v=5" defer></script>
<script src="assets/js/heritage-dates-feter.js?v=7" defer></script>
<script src="assets/js/heritage-widgets-nouveaux.js?v=7" defer></script><!-- 🧩 dix nouveaux widgets du tableau de bord : records, nom du jour, ancêtres près d’ici, souvenir, journal, cousinade, budget, colis, compte à rebours, livre (lib/widgets_nouveaux.php) -->
<script src="assets/js/heritage-widgets-nouveaux2.js?v=5" defer></script><!-- 🧩 douze widgets de plus : village du jour, signature, lettre, maison, édifice, métier, œuvre, cousin du jour, ce jour-là dans l’histoire, ce mois-ci autrefois, sépultures à visiter, à lire à voir (lib/widgets_nouveaux2.php) -->
<script src="assets/js/heritage-widgets-nouveaux3.js?v=5" defer></script><!-- 🧩 nouveaux widgets (2ᵉ moitié des 24) : enquêtes, transcription, courriers, visite aux archives, portraits, lieux à photographier, variantes, panier, question aux proches, actes, fiches bientôt montrables, partages (lib/widgets_nouveaux3.php) -->
<script src="assets/js/heritage-meteo.js?v=30" defer></script>
<script src="assets/js/heritage-elections.js?v=6" defer></script>
<script src="assets/js/heritage-gov.js?v=5" defer></script>
<script src="assets/js/heritage-bases-officielles.js?v=8" defer></script>
<script src="assets/js/heritage-ciel-heure.js?v=2" defer></script>
<script src="assets/js/heritage-adn-livres.js?v=5" defer></script>
<script src="assets/js/heritage-histoire.js?v=7" defer></script>
<script src="assets/js/heritage-monde-contexte.js?v=3" defer></script>
<script src="assets/js/heritage-prix-europe.js?v=3" defer></script>
<script src="assets/js/heritage-terre-quotidien.js?v=9" defer></script>
<script src="assets/js/heritage-commune-plus.js?v=7" defer></script>
<script src="assets/js/heritage-lieux-patrimoine.js?v=6" defer></script>
<script src="assets/js/heritage-metiers-rivieres.js?v=10" defer></script>
<script src="assets/js/heritage-histoire-autour.js?v=12" defer></script>
<script src="assets/js/heritage-guerres-temps.js?v=3" defer></script><!-- ▶ Dans le temps : les batailles sur la carte, année après année, autour de nos lieux -->
<script src="assets/js/heritage-commune-culture.js?v=7" defer></script>
<script src="assets/js/heritage-boussole-rues.js?v=6" defer></script>
<script src="assets/js/heritage-carte-libre-sources.js?v=3" defer></script><!-- 🗺 Carte libre : sources (arrondissements PLM, rues OpenStreetMap, vieux plans, lieux de la famille à l’adresse) ; s’enregistre auprès de heritage-carte-libre.js -->
<script src="assets/js/heritage-carte-libre-export.js?v=5" defer></script><!-- 🖌 Carte à dessiner : « 📤 Envoyer vers… », page HTML autonome, liée / figée, vivants masqués à l’export (vague 2) -->
<script src="assets/js/heritage-carte-libre-planche.js?v=4" defer></script><!-- 🖌 Carte à dessiner : planche de villes côte à côte et atlas une page par ville (vague 2) -->
<script src="assets/js/heritage-carte-libre-outils.js?v=17" defer></script><!-- 🖌 Carte à dessiner : outils (zone à X km, réunir, découper, temps), « ＋ Ajouter des données » (généalogie, listes de l’app, fichiers GeoJSON / Shapefile / GPX / KML / CSV…), 📅 calendriers (vague 2) -->
<script src="assets/js/heritage-carte-libre-sig.js?v=8" defer></script><!-- 🖌 Carte à dessiner, vague 3 « façon QGIS » : questions (sans eval), géométrie (mesures, comptes par zone, le plus proche, Voronoï, enveloppes), relief, exports GeoJSON / KML / GPX / CSV / GeoPackage, style par règles, zoom, grille -->
<script src="assets/js/heritage-carte-libre-sig-ui.js?v=12" defer></script><!-- 🖌 Carte à dessiner, vague 3 : les fenêtres et les modes (dessin, règle, calage, table, analyses, relief, cadastre, rideau, vues, export des données, groupes) -->
<script src="assets/js/heritage-carte-libre-qgis2.js?v=3" defer></script><!-- 🖌 Carte à dessiner, vague « façon QGIS 2 » : les calculs (tampon, jointure par lieu, systèmes de coordonnées NTF / UTM, calage souple, chemin à pied, ce qu’on voyait, tracer une couleur, suites rejouables, profil, distances) -->
<script src="assets/js/heritage-carte-libre-qgis2-ui.js?v=10" defer></script><!-- 🖌 Carte à dessiner, vague « façon QGIS 2 » : les fenêtres et les modes -->
<script src="assets/js/lieux-carte-libre.js?v=3" defer></script><!-- 🔎 Carte à dessiner : lire les noms d’une vieille carte calée (OCR local) + zones des lieux imprécis -->
<script src="assets/js/heritage-diagram-calques.js?v=6" defer></script><!-- 🗂 Diagrammes de carte : Calques (masquer, verrouiller, ordre, police), plus de réglages (frontières, mer, vignettes, papier ancien, parties cachées), « ✏ Dessin vectoriel » lié -->
<script src="assets/js/heritage-diagram-perso-plus2.js?v=3" defer></script><!-- ⚙️ Personnaliser ++ : dégradés, pictogrammes, espacement, règle de couleur, max / min / dernier, étiquettes sans chevauchement, deux polices, axes, couleurs d’une image, versions -->
<script src="assets/js/heritage-diagram-perso-plus3.js?v=7" defer></script><!-- ⚙️ Personnaliser +++ : portraits, drapeaux et blasons, catégories rangées / renommées / cachées, imprimeur, daltonisme, projection, barres qui poussent, diagrammes liés, républicain, crises, repère national, formes des points, titre tout seul, clic droit, fond, frontières lissées, monnaies et mesures, avant / après -->
<script src="assets/js/heritage-diagram-description.js?v=5" defer></script><!-- ♿ la phrase qui décrit chaque diagramme (title, desc, exports, sous le diagramme) -->
<script src="assets/js/heritage-diagram-theme-survol.js?v=7" defer></script><!-- 🌗 clair ou sombre, 🎨 style par sorte, 🖱 chiffres au survol, 🌐 page web (maquette docs/design/diagrammes-theme-survol-web.html) -->
<script src="assets/js/heritage-diagram-tard.js?v=2" defer></script><!-- 📊 diagrammes faits de morceaux, dessinés à la demande : la déclaration au démarrage, le dessin (LCNDA_LAZY) la première fois qu’on le montre -->
<script src="assets/js/heritage-diagram-haut.js?v=2" defer></script><!-- 🛰 diagrammes « vus d’en haut » : lumière, saison, prise de vue, format, « une autre version » (⚙️ Personnaliser) ; le dessin arrive avec les groupes haut-a … haut-f -->
<script src="assets/js/heritage-diagram-haut-a-def.js?v=1" defer></script><!-- 🛰 vus d’en haut a : ma famille est un pays, la nuit d’aujourd’hui, le pays en relief ; la nuit sous toutes les cartes, le ventilateur à pales -->
<script src="assets/js/heritage-diagram-haut-b-def.js?v=1" defer></script><!-- 🛰 vus d’en haut b : la famille s’allume, la France de nuit à l’époque, la Terre à l’heure de sa naissance, la météo de la famille -->
<script src="assets/js/heritage-diagram-haut-c-def.js?v=2" defer></script><!-- 🛰 vus d’en haut c : le village détouré, les terres de la famille, de l’espace à la maison, le village en noir et blanc, l’arbre des villages -->
<script src="assets/js/heritage-diagram-haut-d-def.js?v=1" defer></script><!-- 🛰 vus d’en haut d : ville, champs, archipel, forêt, cercles d’irrigation -->
<script src="assets/js/heritage-diagram-haut-e-def.js?v=1" defer></script><!-- 🛰 vus d’en haut e : jardin, delta, labyrinthe, ronds dans l’eau, cercle dans les blés, Lune -->
<script src="assets/js/heritage-diagram-haut-f-def.js?v=1" defer></script><!-- 🛰 vus d’en haut f : pas dans la neige, place, port des départs, champ que l’on partage, échangeur, fouilles -->
<script src="assets/js/heritage-diagram-etonnants-a-def.js?v=1" defer></script><!-- 📊 étonnants a : iceberg, mobile, engrenages, bol réparé à l’or, vitrine aux papillons, trousseau -->
<script src="assets/js/heritage-diagram-etonnants-b-def.js?v=1" defer></script><!-- 📊 étonnants b : bocaux, disque, château de cartes, balance, bougies… -->
<script src="assets/js/heritage-diagram-etonnants-c-def.js?v=1" defer></script><!-- 📊 étonnants c : ticket de caisse, étiquette de composition, tableau des départs, carnet de notes, cartes perforées, notice de montage -->
<script src="assets/js/heritage-diagram-etonnants-d-def.js?v=1" defer></script><!-- 📊 étonnants d : timbres, cordes à nœuds, matières, portrait en lettres, frise brodée -->
<script src="assets/js/heritage-diagram-etonnants-e-def.js?v=1" defer></script><!-- 📊 étonnants e : feu d’artifice, système solaire, hélice, cœur, lignes de la main, empreinte, radiographie -->
<script src="assets/js/heritage-diagram-etonnants-f-def.js?v=1" defer></script><!-- 📊 étonnants f : ligne d’horizon, plongée, immeuble, dominos, pont, train de la fratrie -->
<script src="assets/js/heritage-diagram-cartes-mots-a-def.js?v=2" defer></script><!-- 🗺 cartes à mots 1 à 6 : un mot par zone, la France vue par Mamie, la carte qui s’écrit toute seule, comment on dit chez nous, les records, mot contre mot -->
<script src="assets/js/heritage-diagram-cartes-mots-b-def.js?v=3" defer></script><!-- 🗺 cartes à mots 7 à 14 : mots tassés dans la forme, lettres étirées, phrase sur la route, images par zone, bonjour de…, bulles, carte à trous, ma commune -->
<script src="assets/js/heritage-diagram-pastilles-def.js?v=1" defer></script><!-- 🔵 carte à pastilles : des ronds rangés dans chaque zone -->
<script src="assets/js/app-course-core.js?v=1" defer></script><!-- 🎢 vidéos d’évolution : les calculs d’une course (maquette docs/design/videos-evolution.html) -->
<script src="assets/js/heritage-diagram-course.js?v=1" defer></script><!-- 🎢 les six dessins qui bougent, les formes des barres -->
<script src="assets/js/heritage-diagram-course-donnees.js?v=1" defer></script><!-- 🎢 plusieurs données dans une course, 🎞 mettre en mouvement -->
<script src="assets/js/heritage-diagram-course-mouvement.js?v=3" defer></script><!-- 🎢 l’onglet Mouvement : rythme, numéro 1, année, bulles, placer à la souris -->
<script src="assets/js/heritage-diagram-course-sorties.js?v=3" defer></script><!-- 🎬 vidéo, GIF, images, fond transparent, 📤 vers tous les outils, 🖱 page à manipuler -->
<script src="assets/js/heritage-diagram-anime-construit.js?v=7" defer></script><!-- 🎬 diagrammes animés 11 à 20 : arbres, Lexis, spirales, cernes, briques, constellation, cascade, trains, cube, journée -->
<script src="assets/js/heritage-diagram-anime-temps.js?v=7" defer></script><!-- 📅 diagrammes animés 1 à 10 : classement, radar, rectangles, mots, assemblée, répartitions, accord, réseau, rose des mois, survie -->
<script src="assets/js/heritage-diagram-anime-tous.js?v=2" defer></script><!-- 🎬 diagrammes animés 21 et 22 : un diagramme devient un autre, l’entrée en scène de toutes les sortes -->
<script src="assets/js/heritage-diagram-recit.js?v=5" defer></script><!-- 📖 récit défilant avec des diagrammes (lecture commune avec la Carte-récit : ext.storyKit) -->
<script src="assets/js/heritage-droit-pouvoir.js?v=4" defer></script>
<script src="assets/js/heritage-brevets-annuaires.js?v=6" defer></script>
<script src="assets/js/heritage-pays-memoire.js?v=8" defer></script>
<script src="assets/js/heritage-lot8-ciel-metier.js?v=9" defer></script>
<script src="assets/js/heritage-epoque-travail.js?v=5" defer></script>
<script src="assets/js/heritage-lot9-monde-coutumes.js?v=5" defer></script>
<script src="assets/js/heritage-lot10-regles-actes.js?v=9" defer></script>
<script src="assets/js/app-lot-o-core.js?v=3" defer></script>
<script src="assets/js/app-lot-o-arbre.js?v=2" defer></script>
<script src="assets/js/heritage-manques-livres.js?v=3" defer></script>
<script src="assets/js/app-lot-o-vie.js?v=3" defer></script>
<script src="assets/js/app-lot-o-poste.js?v=3" defer></script>
<script src="assets/js/app-lot-o-packs.js?v=8" defer></script>
<script src="assets/js/heritage-lot10-terre-gens.js?v=7" defer></script>
<script src="assets/js/heritage-lot8-soldats-noms.js?v=6" defer></script>
<script src="assets/js/heritage-lot9-sons-enfance.js?v=10" defer></script>
<script src="assets/js/heritage-terroir.js?v=8" defer></script>
<script src="assets/js/heritage-terre-mots.js?v=8" defer></script>
<script src="assets/js/heritage-veille-deces.js?v=8" defer></script>
<script src="assets/js/heritage-arbres-en-ligne.js?v=5" defer></script>
<script src="assets/js/heritage-pistes-auto.js?v=7" defer></script>
<script src="assets/js/heritage-branches-isolees.js?v=4" defer></script>
<script src="assets/js/heritage-parents-celebres.js?v=3" defer></script>
<script src="assets/js/heritage-connexions.js?v=42" defer></script>
<script src="assets/js/app-paniers-core.js?v=5" defer></script>
<script src="assets/js/app-paniers.js?v=23" defer></script><!-- 🧺 l’onglet Paniers (caché au départ ; lib/paniers.php) -->
<script src="assets/js/app-paniers-liens-core.js?v=2" defer></script>
<script src="assets/js/app-paniers-liens.js?v=4" defer></script><!-- 🔗 un lien web / une vidéo dans un panier (maquette docs/design/paniers-videos-liens.html) -->
<script src="assets/js/app-inserer.js?v=11" defer></script><!-- 📎 Insérer une info à l’endroit du curseur, dans tout texte libre (« / », 📎, ⌥⌘K) -->
<script src="assets/js/heritage-connexions-besoins.js?v=8" defer></script>
<script src="assets/js/heritage-connexions-outils.js?v=7" defer></script><!-- 🧺 📎 dans les outils : « Ici : l’outil ouvert » (Mettre dans…, Prendre depuis…), 📎 · 📥 dans leur barre, la source à leur façon --><!-- 🧩 les besoins : pistes qui disent ce qui leur manque, « Cet acte répond à… », Ma semaine → Ce qui manque, carte (lib/connexions_besoins.php) -->
<script src="assets/js/ia-serveur.js?v=3" defer></script><!-- 🖥 serveur d’IA : Ollama, Unsloth ou compatible OpenAI (lib/ia_serveur.php) -->
<script src="assets/js/heritage-ia-en-ligne.js?v=8" defer></script><!-- 🤖 IA en ligne avec ta propre clé : éteinte au départ, un choix de plus là où l’IA de l’ordinateur sert (lib/ia_en_ligne.php) -->
<script src="assets/js/heritage-assistant-ia.js?v=10" defer></script>
<script src="assets/js/heritage-reseau.js?v=1" defer></script>
<script src="assets/js/heritage-tout-sur.js?v=41" defer></script>
<script src="assets/js/lieux-precision.js?v=1" defer></script><!-- 📍 Précision d’un lieu (zones d’incertitude) + 📍 Quel « Saint-Martin » ? (homonymes) -->
<script src="assets/js/app-fiche-lieu.js?v=2" defer></script><script src="assets/js/heritage-lieux-emboites.js?v=2" defer></script><!-- 🪆 Lieux emboîtés, avec des dates (partie de la fiche d’un lieu) --><!-- 📍 Fiche d’un lieu : nés, mariés, morts ici + frise (avant la monographie : sa partie vient juste après « Actes rattachés ») ; un nom de lieu se clique -->
<script src="assets/js/heritage-monographie-plus.js?v=9" defer></script>
<script src="assets/js/heritage-territoires.js?v=3" defer></script>
<script src="assets/js/heritage-carto-donnees.js?v=4" defer></script>
<script src="assets/js/heritage-chateaux-territoires.js?v=5" defer></script>
<script src="assets/js/heritage-lot8-monde-village.js?v=11" defer></script>
<script src="assets/js/heritage-lot10-voir-village.js?v=9" defer></script>
<script src="assets/js/heritage-telech-a.js?v=11" defer></script>
<script src="assets/js/heritage-lot10-objets-traces.js?v=8" defer></script>
<script src="assets/js/heritage-telech-d.js?v=7" defer></script>
<script src="assets/js/heritage-telech-d-traduire.js?v=7" defer></script>
<script src="assets/js/heritage-telech-c.js?v=6" defer></script>
<script src="assets/js/heritage-telech-b-village.js?v=3" defer></script>
<script src="assets/js/heritage-telech-e.js?v=10" defer></script>
<script src="assets/js/heritage-telech-f.js?v=10" defer></script>
<script src="assets/js/heritage-telech-h.js?v=5" defer></script>
<script src="assets/js/heritage-telech-g.js?v=7" defer></script>
<script src="assets/js/heritage-telech-i.js?v=5" defer></script>
<script src="assets/js/heritage-telech-m.js?v=7" defer></script>
<script src="assets/js/app-lot-n-archives.js?v=4" defer></script>
<script src="assets/js/app-lot-n2-chiffres.js?v=5" defer></script>
<script src="assets/js/app-grands-packs.js?v=20" defer></script><!-- 📦 grands packs des lots K, L, U (métros, trams et gares), V (galeries) et W (communes du monde), installés à la demande (lib/grands_packs.php) -->
<script src="assets/js/heritage-communes-monde.js?v=7" defer></script><!-- 🏘 communes des autres pays, téléchargées pays par pays (cartes des diagrammes, Mes grilles, Carte libre) -->
<script src="assets/js/heritage-metros.js?v=15" defer></script><!-- 🚇 métros, trams et gares du monde, téléchargés ville par ville et pays par pays (🧰 Données, fiche d’une station, plan de métro d’un vrai réseau, près de chez l’ancêtre) -->
<script src="assets/js/heritage-telech-k.js?v=9" defer></script>
<script src="assets/js/heritage-telech-l.js?v=6" defer></script><!-- 🌐 Les équivalents d’ailleurs (lot L) -->
<script src="assets/js/heritage-telech-j.js?v=3" defer></script>
<script src="assets/js/app-donnees-ouvertes-plus.js?v=3" defer></script><!-- 🧭 Données ouvertes en plus : entrées, bloc de la fiche, listes ; les écrans à la demande (LCNDA_LAZY « donneesOuvertesPlus ») -->
<script src="assets/js/noms-lieux-monde.js?v=6" defer></script><!-- 🔎 Noms de lieux d’autrefois, tous pays : « un nom → le lieu d’aujourd’hui » (vue de 🗺 Anciens noms de lieux, 📊 Récap, ⌘K) -->
<script src="assets/js/heritage-fiche-edifice.js?v=8" defer></script>
<script src="assets/js/app-suivi-core.js?v=4" defer></script>
<script src="assets/js/app-suivi-plus-core.js?v=1" defer></script>
<script src="assets/js/heritage-suivi.js?v=26" defer></script>
<script src="assets/js/heritage-suivi-audit.js?v=1" defer></script>
<script src="assets/js/heritage-suivi-fiche.js?v=13" defer></script>
<script src="assets/js/heritage-suivi-partage.js?v=3" defer></script>
<script src="assets/js/heritage-suivi-plus.js?v=5" defer></script>
<script src="assets/js/heritage-suivi-plus2.js?v=7" defer></script>
<script src="assets/js/heritage-suivi-soins.js?v=5" defer></script><!-- 🩺 🐣 🏡 📢 soins, reproduction, tous les jours, affiche « Animal perdu » (lib/suivi_soins.php) -->
<script src="assets/js/heritage-suivi-nature.js?v=7" defer></script><!-- 🌿 nichoirs, oiseaux du jardin, dates d’arrivée, Darwin Core, aquarium, registre, page souvenir, saisie rapide, widgets (lib/suivi_nature.php) -->
<script src="assets/js/app-suivi-plus3-core.js?v=1" defer></script>
<script src="assets/js/heritage-suivi-plus3.js?v=4" defer></script><!-- 🐾 Animaux, la suite : visite, symptômes, poids cible, litière, pharmacie, comportement, assurance, papiers, budget, professionnels, qui fait quoi, pension, entraînement, concours, dossier du petit, sa vie racontée, carte, une photo par an, dernière demeure (lib/suivi_plus3.php) -->
<script src="assets/js/heritage-partage.js?v=8" defer></script>
<script src="assets/js/heritage-echanges.js?v=10" defer></script>
<script src="assets/js/heritage-transmettre.js?v=8" defer></script><!-- 🕊 Transmettre ma généalogie, 💾 clé USB (lib/transmettre.php) -->
<script src="assets/js/heritage-journal-periode.js?v=4" defer></script><!-- 🗓 Ce qui a changé entre deux dates (lib/journal_periode.php) -->
<script src="assets/js/heritage-recherche-sens.js?v=1" defer></script><!-- 🧠 Chercher par le sens (lib/recherche_sens.php) -->
<script src="assets/js/plus-famille.js?v=3" defer></script>
<script src="assets/js/plus-famille-lettre.js?v=3" defer></script>
<script src="assets/js/plus-famille-relecture.js?v=4" defer></script>
<script src="assets/js/plus-famille-latin.js?v=3" defer></script>
<script src="assets/js/heritage-wikidata.js?v=2" defer></script>
<script src="assets/js/heritage-wikidata-autour.js?v=2" defer></script>
<script src="assets/js/app-imports-plus-core.js?v=4" defer></script><script src="assets/js/heritage-releves-nimegue.js?v=1" defer></script><!-- 📤 relevés → Nimègue v3 -->
<script src="assets/js/heritage-imports-plus.js?v=11" defer></script>
<script src="assets/js/heritage-gedcom-rapport.js?v=6" defer></script>
<script src="assets/js/heritage-photos-import.js?v=2" defer></script>
<script src="assets/js/app-apparence.js?v=49" defer></script>
<script src="assets/js/app-barre-infos.js?v=1" defer></script><!-- 🕘 les infos de la barre du haut : heure, date, nombres, plein écran (maquette barre-infos-heure) -->
<script src="assets/js/app-carres.js?v=9" defer></script><!-- 🕰 ⌚ ⋯ les carrés de la barre du haut (maquette topbar-heures-monde) -->
<script src="assets/js/app-carres-plus.js?v=12" defer></script><!-- 🌓 🔖 💾 … ☕ ◎ ⏰ 🎙 les autres carrés, cachés au départ -->
<script src="assets/js/app-carres-perso.js?v=4" defer></script><!-- ＋ Créer un carré · Mes carrés (partage fichier, code, QR) -->
<script src="assets/js/app-carres-suite.js?v=2" defer></script><!-- 💾 🔎 👶 🔤 ◔ 📎 📊 ⌨ ▤ 🎂 la suite des carrés (maquette carres-plus, lib/carres_suite.php) -->
<script src="assets/js/app-carres-suite2.js?v=6" defer></script><!-- ⏮ 📌 🙈 🌙 💬 № 🗑 📛 -->
<script src="assets/js/heritage-mes-cles.js?v=7" defer></script><!-- 🔑 Mes clés : le seul endroit des clés personnelles (chiffrées côté serveur, lib/mes_cles.php) -->
<script src="assets/js/heritage-vols-trains.js?v=7" defer></script><!-- ✈️ 🚆 Qui arrive quand ? : Cousinade, carré ✈️, widget, écran principal ext.volsTrains.open() (lib/vols_trains.php ; son CSS est dans le fichier) -->
<script src="assets/js/app-ecouter.js?v=2" defer></script><!-- 🎧 Écouter : un seul lecteur pour toute l’app (file, vitesse, arrêt, reprise) -->
<script src="assets/js/app-carre-pipette.js?v=2" defer></script><!-- 💧 Pipette : prendre une couleur, la copier, ⭐ Mes couleurs (maquette carre-pipette) -->
<script src="assets/js/app-petits-outils.js?v=2" defer></script><!-- 🧰 Petits outils : la page (recherche, ⭐ favoris), le registre ext.petitsOutils.add, le carré 🧰 -->
<script src="assets/js/app-petits-outils-gif.js?v=4" defer></script><!-- 🎞 Faiseur de GIF (encodeur commun ext.animExport.gif ; WebP animé, APNG, MP4/WebM) -->
<script src="assets/js/app-petits-outils-memes.js?v=2" defer></script><!-- 😂 Mèmes (police Anton, SIL OFL, assets/fonts/anton) -->
<script src="assets/js/app-petits-outils-texte.js?v=4" defer></script><!-- 🔤 Outils texte : comparer 2 à 8 textes (ext.txCompare), nettoyer, accents, majuscules, compter -->
<script src="assets/js/app-archives.js?v=6" defer></script><!-- 🗜 Compresser… (menu de l’app : fiche, panier, album, enquête, tableau, source, Documents) et 📂 Ouvrir une archive (ext.archives) -->
<script src="assets/js/app-outils-b.js?v=2" defer></script><!-- 🧰 Petits outils, lot B : le socle ext.outilsB, 🔢 Numéros de généalogie, 🎨 Palette d'une image, ⏳ Compte à rebours -->
<script src="assets/js/app-outils-b-qr.js?v=2" defer></script><!-- ▦ QR code (ext.qr jusqu'à la version 40) et 📷 Lire un QR / code-barres (jsQR à la demande : assets/vendor/jsqr) -->
<script src="assets/js/app-outils-b-regarder.js?v=4" defer></script><!-- 👁 Regarder un fichier sans l'importer -->
<script src="assets/js/app-ranger-mail-lire.js?v=1" defer></script><!-- 📧 lire un mail reçu (.eml, .msg avec assets/vendor/msgreader, texte collé) : aucune boîte mail -->
<script src="assets/js/app-ranger-mail.js?v=7" defer></script><!-- 📧 Ranger un mail reçu : glisser, coller, fichier ; le courrier suivi qui l'attendait ; tuto par messagerie -->
<script src="assets/js/app-outils-b-transcrire.js?v=4" defer></script><!-- 🎙 Transcrire un enregistrement (whisper.cpp WebAssembly à la demande : assets/vendor/whisper ; modèle téléchargé avec accord) -->
<script src="assets/js/app-look-nav.js?v=6" defer></script><!-- ✨ Réglages › Look et Navigation : les morceaux ajoutés, ✓ Les 25 changements, 🧾 Où est passé… (maquette docs/design/look-navigation-bilan.html) -->
<script src="assets/js/app-liens-style.js?v=6" defer></script><!-- 🔗 Style des liens (Réglages → Apparence) -->
<script src="assets/js/app-designs.js?v=39" defer></script>
<script src="assets/js/app-sections.js?v=36" defer></script>
<script src="assets/js/app-fiche-blocs-direct.js?v=7" defer></script><!-- 👁 « Ne plus afficher ce bloc… » dans le ⋯ d’un bloc, « ＋ Ajouter un bloc » en bas de la fiche -->
<script src="assets/js/village-blocs-menu.js?v=1" defer></script><!-- ⋯ 🖌 sur chaque bloc de la fiche d’un village : taille, ne plus afficher, panier (toutes les fiches ou celle-ci) -->

<script src="assets/js/app-premier.js?v=12" defer></script>
<script src="assets/js/app-visite.js?v=6" defer></script>
<script src="assets/js/app-je-veux.js?v=12" defer></script><!-- 🧭 Je veux… : ⌘K, Recherche, Listes, Réglages (le moteur et les écrans se chargent à la première ouverture : app-je-veux-moteur.js, app-je-veux-ui.js) -->
<script src="assets/js/app-aide-haut.js?v=4" defer></script><!-- ❓ le bouton « ? » en haut à droite : la FAQ et « Je veux faire » dans une seule case -->
<script src="assets/js/app-notes-rapides.js?v=3" defer></script><!-- 📝 Notes rapides : bouton en haut à droite, ⌥⌘N, panneau au-dessus de l’écran -->
<script src="assets/js/app-liens-outils.js?v=5" defer></script><!-- 🔗 Liens entre outils : note → Journal / rappel / piste, piste auto, budget, héritiers ↔ actes, Atelier ↔ enquête, hypothèse → preuve, modèles de listes, « C’est peut-être … ? » -->
<script src="assets/js/app-liens-outils2.js?v=7" defer></script><!-- 🔗 Liens entre outils, 2e lot : courrier ↔ demande d’archives, lacune → demande, preuve ↔ enquête, circuit ↔ visite / tombe, service d’archives, budget, notaire, cousin ADN, papiers ↔ recueil, carte ancienne ↔ lieu, fiche thématique ↔ fiche / lieu / enquête -->
<script src="assets/js/app-liens-outils4.js?v=2" defer></script><!-- 🔗 Liens entre outils, 4e lot : une étiquette en tuile du tableau de bord, un clic sur une personne d’un diagramme ouvre sa fiche -->
<script src="assets/js/app-relecture-fiche.js?v=5" defer></script><!-- 🔎 Relecture d’une fiche : prouvé, supposé, manque -->
<script src="assets/js/app-a-trier.js?v=5" defer></script>
<script src="assets/js/famille-commente.js?v=1" defer></script>
<script src="assets/js/heritage-comptes-famille.js?v=8" defer></script>
<script src="assets/js/app-htr-correction.js?v=4" defer></script>
<script src="assets/js/app-lignes-alignement.js?v=2" defer></script>
<script src="assets/js/app-enquete-photo-core.js?v=7" defer></script>
<script src="assets/js/heritage-enquete-photo-guides-data.js?v=3" defer></script>
<script src="assets/js/heritage-enquete-photo-guides.js?v=2" defer></script>
<script src="assets/js/heritage-enquete-photo-galeries.js?v=17" defer></script><!-- 🖼 galeries d'images des guides (drapeaux livrés, le reste en packs tv-* à la demande) -->
<script src="assets/js/heritage-enquete-photo-voir.js?v=3" defer></script><!-- 👁 Ce que je vois : critères d’après Wikidata (sorte, marque, pays, année…), couleurs, détails, ressemblance avec un morceau entouré (galeries et grilles des guides) -->
<script src="assets/js/heritage-enquete-photo-maisons.js?v=2" defer></script><!-- 🏡 maisons traditionnelles : « 📍 Où on la trouve » (fonds de carte livrés), près de chez mes ancêtres, maisons typiques d’un lieu -->
<script src="assets/js/heritage-enquete-photo-plaques-data.js?v=1" defer></script><!-- 🚘 plaques d’immatriculation du monde, coques et avions : les faits (formats, couleurs, années), chacun avec sa source ↗ -->
<script src="assets/js/heritage-enquete-photo-plaques.js?v=3" defer></script><!-- 🚘 Lire une plaque, ⚓ une coque, ✈ un avion : tout se calcule ici, jamais de recherche du propriétaire -->
<script src="assets/js/heritage-enquete-photo.js?v=17" defer></script>
<script src="assets/js/heritage-enquete-photo-onglets.js?v=2" defer></script><!-- 🔎 ⋯ ranger les onglets du panneau de droite : Affiché / Dans ⋯ / Masqué, gardé pour toutes les enquêtes photo -->
<script src="assets/js/app-epv-core.js?v=1" defer></script><!-- 📷 🎞 📰 🔎 le moteur local : placer un zoom, netteté, couleurs, bords, mots coupés, indices de date, liens ↗ (aussi dans epv-worker.js) -->
<script src="assets/js/heritage-enquete-photo-zooms.js?v=3" defer></script><!-- 📷 Vue d’ensemble et zooms (🪄 placer le zoom tout seul) -->
<script src="assets/js/heritage-enquete-photo-journal.js?v=2" defer></script><!-- 📰 Fragments de journal : découper, recoller, identifier et dater -->
<script src="assets/js/heritage-enquete-video.js?v=3" defer></script><!-- 🎞 Enquête vidéo -->
<script src="assets/js/app-enquete-outils-engine.js?v=1" defer></script><!-- 🔎 Enquête v3b : calculs (ELA, zones recopiées, histogramme, déconvolution, PDF, son ; aussi pour Node) -->
<script src="assets/js/heritage-enquete-son.js?v=3" defer></script><!-- 🎙 Enquête sur un enregistrement sonore -->
<script src="assets/js/heritage-deja-dans-app.js?v=4" defer></script><!-- 🔎 Déjà dans l’app ? (aucune reconnaissance de visages, aucune recherche en ligne) -->
<script src="assets/js/heritage-enquete-photo-aides.js?v=14" defer></script>
<script src="assets/js/heritage-enquete-photo-plus.js?v=3" defer></script>
<script src="assets/js/heritage-annonce.js?v=5" defer></script><!-- 📣 Préparer une annonce depuis toute enquête et l’enquête photo : texte, Markdown, BBCode, image carrée, affiche à languettes, vérification avant export, « Où l’ai-je publiée ? » ; rien n’est publié par l’app -->
<script src="assets/js/heritage-enquete-photo-suite.js?v=2" defer></script>
<script src="assets/js/heritage-enquete-photo-guides2-data.js?v=1" defer></script><!-- 🔎 19 guides de plus : les faits (coiffures, accessoires, jouets, mobilier urbain, devantures, races, robes, classes, bateaux, avions, machines, ponts, tombes, oblitérations, montagnes, Panoramax, instruments, journaux, murs peints), chacun avec sa source ↗ -->
<script src="assets/js/heritage-enquete-photo-guides2.js?v=2" defer></script><!-- 🔎 19 guides de plus : critères, croquis, ＋ Indice ; ponts et journaux livrés avec l’app ; rien ne part sur Internet -->
<script src="assets/js/heritage-enquete-photo-classement.js?v=3" defer></script>
<script src="assets/js/heritage-enquete-photo-plus8.js?v=2" defer></script><!-- 🔎 8 aides de plus : saison, heure (horloge), relief stéréo, panorama, négatif → positif, écritures de la famille, enquêter à plusieurs -->
<script src="assets/js/app-enquete-photo-core9.js?v=1" defer></script><!-- 🔎 20 aides de plus : les calculs (pièces, calendrier, formats, bords, codes du film, ordre, latitude…) -->
<script src="assets/js/heritage-enquete-photo-plus9.js?v=1" defer></script><!-- 🔎 20 aides de plus : pièces, calendrier, fils, à l’endroit, noce, animal, ordre, format, bord du film, bords, raviver, impossibilités, témoignage, latitude, vues aériennes, flash, crue ou neige, alliance, bébé, numéro de maison -->
<script src="assets/js/app-enquete-photo-core10b.js?v=1" defer></script><!-- 🔎 vague 10 b : les calculs (numéros du studio, reflet redressé, courbe des dates, état de l’original) -->
<script src="assets/js/heritage-enquete-photo-plus10b.js?v=2" defer></script><!-- 🔎 vague 10 b : 🔢 numéros du photographe, 🪞 reflets redressés, 📊 courbe des dates, 📦 une boîte entière, 🗃 état de l’original -->
<script src="assets/js/heritage-enquete-photo-outils.js?v=2" defer></script><!-- 🔎 v3b : 🕵 retouche (ELA), 📊 histogramme, 🔍 déflouter, 👤 visage à plusieurs âges, 📄 rapport PDF -->
<script src="assets/js/app-enquete-photo-core10.js?v=1" defer></script><!-- 🔎 6 aides de plus : les calculs (appareil, pose, alignements, arbre, nom flou, nom de lieu) -->
<script src="assets/js/heritage-enquete-photo-plus10.js?v=2" defer></script><!-- 🔎 6 aides de plus : quel appareil, la pose et l’appui-tête, où était le photographe, l’arbre qui a grandi, lire un nom flou, le nom du lieu a changé -->
<script src="assets/js/app-listes-galeries.js?v=10" defer></script><!-- 🚩 Drapeaux et les autres galeries, 📚 repères, 📜 mots anciens et latin, 👔 tenues : en listes de données (Listes et 📊 Données) -->
<script src="assets/js/heritage-enquete-photo-donnees.js?v=12" defer></script><!-- 🔎 Enquête photo : les galeries, guides et listes de données téléchargés branchés sur l'enquête (🖼 Mes images téléchargées, 🔍 Chercher dans mes données) -->
<script src="assets/js/heritage-outils-ecran.js?v=8" defer></script><!-- 🛠️ Outils de modification : familles d’onglets, ⭐ 🏷 🕘, 🔎 tous mes projets, ⧉ ⤓ ⤒ projets, 🎬 Faire une vidéo, 📖 Récit d’une vie, 🎧 Son en 3 modes, ↗ Carte ⇄ Cartes à dessiner -->
<script src="assets/js/heritage-carte-v2b.js?v=4" defer></script><!-- 🗺️ Carte : ➶ flux, ▣ carte de situation, 🏷 noms, ⤒ GeoJSON/GPX/KML, 📏 mesurer, ⛰ relief IGN, 🧩 plusieurs feuilles, 📐 atelier (V2b) -->
<script src="assets/js/heritage-carte-libre-v2b.js?v=4" defer></script><!-- 🖌 Cartes à dessiner : 🌐 WMS/XYZ, 🔗 tableau joint, ⊕ regroupement, ◔ camemberts, 📖 carte-récit (V2b) -->
<script src="assets/js/heritage-carte-libre-qgis3.js?v=6" defer></script><!-- 🖌 Carte à dessiner, vague « façon QGIS 3 » : opérations entre deux calques, pentes et orientation, ensoleillement et ombre, surface à partir de points chiffrés, choix de la projection (globe), emporter sur le téléphone (PDF géolocalisé, MBTiles), grille régulière -->
<script src="assets/js/heritage-carte-styles.js?v=2" defer></script><!-- 🎨 Carte à dessiner : classes Jenks, bivarié, densité, hachures, style d’après les données, noms à la main, effets, 2.5D, barres par lieu -->
<script src="assets/js/heritage-carte-sorties.js?v=3" defer></script><!-- 🗞 Carte à dessiner : pages, atlas, PDF vectoriel, projets QGIS, projections à soi : les entrées seulement, le reste vient à la demande (app-a-la-demande.js « carteSorties ») -->
<script src="assets/js/heritage-carte-donnees.js?v=3" defer></script><!-- 🖌 Carte à dessiner : 📂 formats en plus, 🌐 flux, 🧮 calculatrice, 🔎 SQL, 📝 formulaires, 🧬 relations, ✏️ dessin de précision, 🩺 vérifier, 🗺️ calage (le reste à la demande : groupe carteDonnees) -->
<script src="assets/js/heritage-carte-calculs.js?v=1" defer></script><!-- 🖌 Carte à dessiner : 🧮 calculs avancés, ⏱️ temps au jour près, 🏔️ 3D, 📍 terrain : les entrées seulement, le reste vient à la demande (app-a-la-demande.js) -->
<script src="assets/js/heritage-arbre-deco-v2b.js?v=3" defer></script><!-- 🌳 Arbre décoratif : ⏳ sablier, ⟲ implexe, 🎨 critères, ⚭ mariages, générations, ▦ QR, 🧩 feuilles (V2b) -->
<script src="assets/js/heritage-idees36-c.js?v=4" defer></script><!-- 💡 idées par onglet (lot c, 1/2) : 📝 feuille de garde d’un animal, 🐦 premières arrivées (Suivi), 🎯 visite commentée d’un document, 📅 dater une œuvre, 🔀 avant / après de deux diagrammes figés -->
<script src="assets/js/heritage-idees36-c2.js?v=6" defer></script><!-- 💡 idées par onglet (lot c, 2/2) : 🕰 le fond qui suit l’année, 🥾 mes sorties (Carte) ; 🏆 palmarès, 🎲 quel jeu ce soir ? (Jeux) -->
<script src="assets/js/heritage-tresors-idees36.js?v=1" defer></script><!-- ✨ Trésor 📚 Les livres de sa jeunesse (liens seulement) -->
<script src="assets/js/heritage-idees36-b.js?v=3" defer></script><!-- 💡 36 idées, lot b (1/3) : 🧊 relecture à froid, 🖨 feuille de terrain, 🃏 réviser, ⏳ frise des tableaux, 💤 pistes qui dorment, 🖼 panneau, 🧮 coût d’un panier (lib/idees36_b.php) -->
<script src="assets/js/heritage-battue-plus.js?v=5" defer></script><!-- 🔦 Battue : grille des années, registres perdus, tables décennales, « Trouvé ! », homonymes, déjà parcouru, temps passé, prévision, mode archives, partage par colis, annonce, visite aux archives (lib/battue_plus.php) -->
<script src="assets/js/heritage-idees36-b2.js?v=3" defer></script><!-- 💡 36 idées, lot b (2/3) : ⚖️ comparer deux listes, 🏖 tout décaler, ✍️ signature au fil de la vie, 💶 ce que coûte un ancêtre -->
<script src="assets/js/heritage-idees36-b3.js?v=3" defer></script><!-- 💡 36 idées, lot b (3/3) : 🗂 groupes d’étiquettes, 👵 profils à basculer, 📝 un mot pour l’autre ordinateur -->
<script src="assets/js/heritage-idees36-a.js?v=3" defer></script><!-- 💡 36 idées, lot a (1/2) : 📆 ce jour dans ta recherche, 🧊 fiches oubliées, 🚪 archives fermées bientôt, 🕳 années blanches, 📚 chapitres d’une vie, 🎲 contrôle au hasard (lib/idees36_a.php) -->
<script src="assets/js/heritage-idees36-a2.js?v=2" defer></script><!-- 💡 36 idées, lot a (2/2) : 👪 famille par ses prénoms, 🧷 le lien colle-t-il ?, 🌳 🏘 branches et villages côte à côte -->
<script src="assets/js/app-grandes-idees-a-core.js?v=1" defer></script><!-- 💡 Grandes idées 1-7 : calculs sans écran (mot de passe refusé, échéances, plan 3-2-1, feuilles à imprimer) -->
<script src="assets/js/heritage-grandes-idees-a.js?v=5" defer></script><!-- 💡 Grandes idées 1-7 : 🕊️ Préparer l’après (héritage numérique, volontés funéraires, directives anticipées, papiers à échéance, arnaques), 💾 plan 3-2-1 et empreintes des médias, 💍 objets de valeur (lib/grandes_idees_a.php) -->
<script src="assets/js/app-vie-famille-core.js?v=1" defer></script><!-- 🏡 Vie de famille (grandes idées 8-15) : calculs sans écran (réponses, budget, dates difficiles, semaines, toise, boutures, générations, audio-guide, arbre d’exemple) -->
<script src="assets/js/heritage-vie-famille.js?v=2" defer></script><!-- 🏡 🎉 Fêtes de famille, 🕯️ Carnet de deuil, 🤰 Journal de grossesse, 📏 La toise des enfants, 🌱 Semences et plantes transmises (lib/vie_famille.php) -->
<script src="assets/js/heritage-vie-famille-b.js?v=2" defer></script><!-- 🏡 🏫 Mode classe (mode élève sans réseau), 📊 La famille en chiffres par génération, 🎧 Audio-guide de l’arbre -->
<script src="assets/js/heritage-dossiers-personnes.js?v=3" defer></script><!-- 📁 Dossiers et sous-dossiers de personnes : colonne Personnes, « 📁 Ranger… », page d’un dossier -->
<script src="assets/js/app-document-lu-portes.js?v=2" defer></script><!-- 📄 Un document : « Lire ce document » (visionneuse, clic droit), la fiche, l’enquête, « Voir la page » d’une source -->
<script src="assets/js/app-ranger-trouve.js?v=5" defer></script><!-- 📚 Ranger ce qu’on a trouvé : l’entrée de Listes, ⌘K, 🧭 ; les trois parties sont chargées à la demande -->
<script src="assets/js/heritage-regarde-la.js?v=4" defer></script><!-- 📚 Regarde là : dans « Que manque-t-il ? », la fiche, le lieu ; la liste des inventaires est chargée à la demande -->
<script src="assets/js/app-archives-parlent.js?v=3" defer></script>
<script src="assets/js/app-carnets-vie.js?v=2" defer></script><!-- 📒 Carnets de la vie : l’entrée de Listes, ⌘K, 🧭, le widget ; le moteur et les 25 carnets sont chargés à la demande (app-a-la-demande.js, groupe « carnets » ; lib/carnets_vie.php) -->
<script src="assets/js/app-musique.js?v=3" defer></script><!-- 🎵 Ma musique : l’onglet, ⌘K, Je veux…, widgets, « 🎵 Sa musique » ; le lecteur et ses écrans à la demande (LCNDA_LAZY « musique ») -->
<script src="assets/js/app-inattendues-2a.js?v=4" defer></script><!-- 💡 idées inattendues 2 (lot a) : les entrées de Listes, ⌘K, Je veux…, 🔗 Signets de la fiche, thèmes du mur des voix, écran de veille et réveil ; les écrans à la demande (LCNDA_LAZY « inattendues2a ») -->
<script<?= csp_nonce_attr() ?>>
(function () {
    var toggle = document.getElementById('lightbox-tag-toggle');
    var hint   = document.getElementById('lightbox-tag-hint');
    if (!toggle || !hint) return;
    // Suit la classe "active" qu'app.js ajoute/retire sur le bouton
    new MutationObserver(function () {
        hint.hidden = !toggle.classList.contains('active');
    }).observe(toggle, { attributes: true, attributeFilter: ['class'] });
})();
</script>
</body>
</html>
