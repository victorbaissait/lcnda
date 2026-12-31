/* LCNDA — ⏳ Les gros modules rares, chargés à la demande (la première fois qu'on en a besoin), pas à l'ouverture de l'app.
 *
 *  window.LCNDA_LAZY = {load(groupe) → Promise<bool>, ready(groupe) → bool, files(groupe), groups()}
 *  Les fichiers d'un groupe sont ajoutés dans l'ordre (balises <script> insérées, async = false : exécutés dans cet ordre,
 *  comme s'ils étaient dans index.php). Un fichier déjà chargé ne l'est jamais deux fois ; un fichier qui n'a pas pu se charger
 *  est redemandé au prochain load().
 *
 *  Groupes :
 *   - jeux : 🧩 puzzle, 🌀 labyrinthe, 🕵️ Qui est-ce ?, 🃏 Memory, patiences, cartes, échecs, dames, dominos, yams… (≈ 0,8 Mo).
 *     Seul app-jeu.js (le Jeu : oie, serpents, petits chevaux) reste dans index.php : il appelle LCNDA_LAZY.load('jeux')
 *     en ouvrant le Jeu (« On prépare les jeux… »), puis redessine sa colonne. Personne d'autre ne s'en sert.
 *   - cartons2 : les niveaux de la partie 2 du 📦 Pousse-cartons (≈ 1 820), demandés par app-jeu-cartons2.js au premier passage en partie 2.
 *   - cartons3 : les niveaux de la partie 3 du 📦 Pousse-cartons (≈ 2 450), demandés par app-jeu-cartons3.js au premier passage en partie 3.
 *   - enqModeles : les 362 modèles d'enquête fournis (guerres, métiers, autres), demandés par heritage-enquete-modeles.js.
 *   - carnets : 📒 Carnets de la vie (calculs, les 25 carnets, le moteur, leurs vues), demandés par app-carnets-vie.js à la première ouverture.
 *   - rangerEnsemble, documentLu, registreEntier, trouvailles : 📚 Ranger ce qu'on a trouvé, ses quatre parties, demandées par app-ranger-trouve.js à leur première ouverture.
 *   - registreEntierExemple : le petit registre inventé de « 🧪 Essayer avec un exemple », demandé par heritage-registre-entier.js.
 *   - carnetsSecours : 🔒 le mot de passe de secours et la feuille des carnets confidentiels, demandé par app-carnets-vie.js.
 *   - regardeLa : 📚 Regarde là (les inventaires des archives, la lecture d'une cote), demandé par heritage-regarde-la.js quand un écran le montre.
 *   - archivesParlent : 🗃 Les archives qui parlent (le cœur, les lectures, l'écran), demandé par app-archives-parlent.js quand une lecture s'ouvre ou se montre.
 *   - archivesDessin : 📊 le dessin de leurs diagrammes (« 🎨 Refaire le dessin »), demandé par heritage-diagram-tard.js.
 *   - exportVerif, exportFenetre : 🔎 le diagnostic d'un export (relire et compter un fichier ; la fenêtre), demandés par app-export-diagnostic.js.
 *   - musique : 🎵 Ma musique (lecteur, bibliothèque, listes, radio de la famille), demandés par app-musique.js à la première ouverture.
 *   - inattendues2b : 💡 idées inattendues 2 (lot b), demandées par app-inattendues-2b.js à la première ouverture d'une de ses pages.
 *   - inattendues3 : 💡 idées inattendues 3, demandées par app-inattendues3.js à la première ouverture d'une de ses pages ou cartes.
 *   - inattendues2a : 💡 idées inattendues 2 (lot a), demandées par app-inattendues-2a.js à la première ouverture d'une de ses pages (ou au réveil, à l'écran de veille).
 *   - donneesOuvertesPlus : 🧭 Données ouvertes en plus (calcul et écrans), demandés par app-donnees-ouvertes-plus.js (fiche, village, listes, réglages).
 *   - etalonnage : 🎨 Étalonnage pro (forme d'onde, une seule couleur, étapes, LOG, couleurs passées, rendu film, LUT…), demandé par heritage-studio-av.js à l'ouverture d'un montage.
 *   - carteDonnees : 🖌 Carte à dessiner, fonctions 9 à 19 (formats, flux, calculatrice, SQL, formulaires, relations, dessin, vérification, calage) et leurs moteurs, demandés par heritage-carte-donnees.js.
 *   - carteSorties : 🗞 Carte à dessiner, pages, atlas, PDF vectoriel, projets et styles QGIS, codes EPSG, demandés par heritage-carte-sorties.js et heritage-carte-styles.js.
 *   - etonnants-a à etonnants-f : 📊 le dessin des 35 diagrammes étonnants, demandé par heritage-diagram-tard.js la première fois qu'on en montre un (sa déclaration, elle, est dans index.php : *-def.js).
 *   - refaire : 🎨 « Refaire le dessin » d'un diagramme, demandé par heritage-diagrams.js à l'ouverture de l'onglet.
 *   - carteCalculs, carteTemps, carte3d, carteTerrain : 🖌 Carte à dessiner, fonctions 26 à 35 (calculs, temps au jour près, 3D et globe, carte de terrain), demandés par heritage-carte-calculs.js.
 *
 *  ⚠️ Un fichier d'un groupe modifié : incrémenter son ?v= ICI (plus dans index.php).
 *  Essai : tests/test-chargement-perf.js (« modules à la demande »).
 */
(function () {
    'use strict';
    var GROUPS = {
        carteDonnees: [
            'app-carte-geometrie-core.js?v=1', 'app-carte-expressions-core.js?v=2', 'app-carte-formats-core.js?v=2', 'app-carte-raster-core.js?v=2',
            'heritage-carte-donnees-core.js?v=2', 'heritage-carte-donnees-ui.js?v=3', 'heritage-carte-dessin.js?v=3', 'heritage-carte-dessin-calage.js?v=1'
        ],
        jeux: [
            'app-puzzle.js?v=12', 'app-labyrinthe-core.js?v=1', 'app-labyrinthe.js?v=7',
            'app-jeu-famille-logique.js?v=6', 'app-jeu-famille.js?v=10', 'app-jeu-quiestce.js?v=2', 'app-jeu-memory.js?v=4', 'app-jeu-timeline.js?v=4',
            'app-jeu-quatre-moteur.js?v=1', 'app-jeu-morpion.js?v=5', 'app-jeu-naval.js?v=6', 'app-jeu-cables.js?v=8', 'app-jeu-patience-regles.js?v=7', 'app-jeu-patience.js?v=10',
            'app-jeu-plateau.js?v=8', 'app-jeu-echecs-moteur.js?v=1', 'app-jeu-echecs.js?v=6', 'app-jeu-dames-moteur.js?v=1', 'app-jeu-dames.js?v=4',
            'app-jeu-dominos-moteur.js?v=1', 'app-jeu-dominos.js?v=5', 'app-jeu-yams-moteur.js?v=2', 'app-jeu-yams.js?v=5',
            'app-jeu-plateau2.js?v=1', 'app-jeu-backgammon-moteur.js?v=1', 'app-jeu-backgammon.js?v=2', 'app-jeu-jacquet-moteur.js?v=1', 'app-jeu-awale-moteur.js?v=1', 'app-jeu-awale.js?v=1',
            'app-jeu-moulin-moteur.js?v=1', 'app-jeu-moulin.js?v=2', 'app-jeu-halma-moteur.js?v=1', 'app-jeu-halma.js?v=1', 'app-jeu-421-moteur.js?v=2', 'app-jeu-421.js?v=1', 'app-jeu-dixmille-moteur.js?v=1', 'app-jeu-dixmille.js?v=1',
            'app-jeu-2048-moteur.js?v=1', 'app-jeu-2048.js?v=1', 'app-jeu-demineur-moteur.js?v=1', 'app-jeu-demineur.js?v=2', 'app-jeu-mahjong-moteur.js?v=1', 'app-jeu-mahjong.js?v=3', 'app-jeu-trois-tuiles-moteur.js?v=2', 'app-jeu-trois-tuiles.js?v=4',
            'app-jeu-reversi-moteur.js?v=1', 'app-jeu-reversi.js?v=1', 'app-jeu-go-moteur.js?v=3', 'app-jeu-go.js?v=4',
            'app-jeu-mots-moteur.js?v=1', 'app-jeu-mots.js?v=2', 'app-jeu-mots2.js?v=1',
            'app-jeu-casse-tete-moteur.js?v=2', 'app-jeu-sudoku-variantes-moteur.js?v=2', 'app-jeu-casse-tete.js?v=4', 'app-jeu-casse-tete2.js?v=4',
            'app-jeu-casse-tete3-moteur.js?v=2', 'app-jeu-casse-tete3.js?v=3', 'app-jeu-casse-tete3b.js?v=3',
            'app-jeu-casse-tete4a-moteur.js?v=1', 'app-jeu-casse-tete4a.js?v=2',
            'app-jeu-casse-tete4b-moteur.js?v=1', 'app-jeu-casse-tete4b.js?v=2',
            'app-jeu-couples-moteur.js?v=1', 'app-jeu-couples.js?v=2', 'app-jeu-alignes-moteur.js?v=1', 'app-jeu-alignes.js?v=2', 'app-jeu-petits-moteur.js?v=1', 'app-jeu-petits.js?v=1',
            'app-jeu-defis-moteur.js?v=3', 'app-jeu-defis-niveaux.js?v=2', 'app-jeu-cartons2-moteur.js?v=1', 'app-jeu-cartons2.js?v=8', 'app-jeu-cartons3-moteur.js?v=1', 'app-jeu-cartons3.js?v=5', 'app-jeu-atelier-niveaux-moteur.js?v=3', 'app-jeu-atelier-niveaux-calcul.js?v=1', 'app-jeu-atelier-niveaux.js?v=4', 'app-jeu-defis.js?v=11', 'app-jeu-defis2.js?v=3',
            'app-jeu-famille2-moteur.js?v=2', 'app-jeu-famille2.js?v=1', 'app-jeu-famille2b.js?v=1',
            'app-jeu-famille3-moteur.js?v=2', 'app-jeu-famille3.js?v=1', 'app-jeu-famille3b.js?v=1', 'app-jeu-quiz-oeuvres.js?v=1',
            'app-jeu-plateau3-hex-moteur.js?v=1', 'app-jeu-plateau3-hex.js?v=1', 'app-jeu-plateau3-fanorona-moteur.js?v=1', 'app-jeu-plateau3-fanorona.js?v=1',
            'app-jeu-plateau3-barricades-moteur.js?v=1', 'app-jeu-plateau3-barricades.js?v=1', 'app-jeu-plateau3-nim-moteur.js?v=1', 'app-jeu-plateau3-nim.js?v=1',
            'app-jeu-plateau3-mots-moteur.js?v=1', 'app-jeu-plateau3-mots.js?v=2',
            'app-jeu-plateau4.js?v=1', 'app-jeu-plateau4-senet-moteur.js?v=1', 'app-jeu-plateau4-senet.js?v=1', 'app-jeu-plateau4-ur-moteur.js?v=1', 'app-jeu-plateau4-ur.js?v=1',
            'app-jeu-plateau4-tablut-moteur.js?v=1', 'app-jeu-plateau4-tablut.js?v=1', 'app-jeu-plateau4-xiangqi-moteur.js?v=1', 'app-jeu-plateau4-xiangqi.js?v=1',
            'app-jeu-plateau5-recherche.js?v=1', 'app-jeu-plateau5.js?v=1', 'app-jeu-plateau5-renard-moteur.js?v=1', 'app-jeu-plateau5-renard.js?v=1', 'app-jeu-plateau5-alquerque-moteur.js?v=1', 'app-jeu-plateau5-alquerque.js?v=1', 'app-jeu-plateau5-shogi-moteur.js?v=1', 'app-jeu-plateau5-shogi.js?v=2',
            'app-jeu-mots3-moteur.js?v=1', 'app-jeu-mots3.js?v=3',
            'app-jeu-des2-moteur.js?v=2', 'app-jeu-des2.js?v=2', 'app-jeu-reflexes-moteur.js?v=1', 'app-jeu-reflexes.js?v=4', 'app-jeu-des3-moteur.js?v=1', 'app-jeu-des3.js?v=1', 'app-jeu-rebus-moteur.js?v=1', 'app-jeu-rebus.js?v=2',
            'app-jeu-cartes-regles.js?v=3', 'app-jeu-cartes-regles2.js?v=1', 'app-jeu-cartes-regles3.js?v=1', 'app-jeu-cartes-regles4.js?v=2', 'app-jeu-cartes-regles5.js?v=1', 'app-jeu-cartes-regles6.js?v=1', 'app-jeu-cartes-regles6b.js?v=2', 'app-jeu-cartes-regles6c.js?v=2', 'app-jeu-cartes-regles7.js?v=2', 'app-jeu-cartes-regles7b.js?v=3', 'app-jeu-cartes.js?v=9', 'app-jeu-cartes2.js?v=5', 'app-jeu-cartes3.js?v=4', 'app-jeu-cartes4.js?v=3', 'app-jeu-cartes5.js?v=3', 'app-jeu-cartes6.js?v=4', 'app-jeu-cartes7.js?v=4',
            'app-jeu-cousinade-moteur.js?v=2', 'app-jeu-cousinade.js?v=2', 'app-jeu-cousinade-tricheur-moteur.js?v=1', 'app-jeu-cousinade-tricheur.js?v=3',
            'app-jeu-papiers-moteur.js?v=1', 'app-jeu-papiers.js?v=1',
            'app-jeu-mots-memoire-moteur.js?v=2', 'app-jeu-mots-memoire.js?v=3', 'app-jeu-mots-memoire2.js?v=1',
            // 🎲 jeux traditionnels : le cadre et les fiches ; chaque moteur, avec ses dessins, à la première partie (jeux-trad1, …)
            'app-jeu-trad-dessin.js?v=3', 'app-jeu-trad-points.js?v=2', 'app-jeu-trad.js?v=3', 'app-jeu-trad-telephones.js?v=2', 'app-jeu-trad1.js?v=3', 'app-jeu-trad2.js?v=1', 'app-jeu-trad3.js?v=1', 'app-jeu-trad4.js?v=1', 'app-jeu-trad5.js?v=1', 'app-jeu-trad6.js?v=2', 'app-jeu-trad7.js?v=1', 'app-jeu-trad8.js?v=1', 'app-jeu-trad9.js?v=1', 'app-jeu-trad10.js?v=1'
        ],
        'jeux-trad1': ['app-jeu-trad1-moteur.js?v=2'],
        'jeux-trad2': ['app-jeu-trad2-moteur.js?v=1'],
        'jeux-trad3': ['app-jeu-trad3-moteur.js?v=2'],
        'jeux-trad4': ['app-jeu-trad4-moteur.js?v=1'],
        'jeux-trad5': ['app-jeu-trad5-moteur.js?v=3'],
        'jeux-trad6': ['app-jeu-trad6-moteur.js?v=1'],
        'jeux-trad6b': ['app-jeu-trad6-moteur-b.js?v=2'],
        'jeux-trad7': ['app-jeu-trad7-moteur.js?v=1'],
        'jeux-trad8': ['app-jeu-trad8-moteur.js?v=1'],
        'jeux-trad9': ['app-jeu-trad9-moteur.js?v=1'],
        'jeux-trad10': ['app-jeu-trad10-moteur.js?v=1'],
        // 📦 les 1 820 niveaux de la partie 2 du Pousse-cartons : au premier passage en partie 2 (app-jeu-cartons2.js : ensure())
        cartons2: ['app-jeu-cartons2-niveaux.js?v=3'],
        // 📦 les 2 450 niveaux de la partie 3 du Pousse-cartons : au premier passage en partie 3 (app-jeu-cartons3.js : ensure())
        cartons3: ['app-jeu-cartons3-niveaux.js?v=4'],
        // 🗂 les 362 modèles d'enquête fournis (≈ 200 Ko), demandés par heritage-enquete-modeles.js à l'ouverture du choix d'un modèle
        enqModeles: ['enquete-modeles-data-guerres.js?v=1', 'enquete-modeles-data-metiers.js?v=2', 'enquete-modeles-data-autres.js?v=1'],
        // 📒 Carnets de la vie : le moteur, les 25 carnets et leurs vues, à la première ouverture (app-carnets-vie.js : ensure())
        carnets: ['app-carnets-vie-core.js?v=1', 'heritage-carnets-vie-defs.js?v=2', 'heritage-carnets-vie.js?v=2', 'heritage-carnets-vie-b.js?v=3'],
        // 📁 Dossiers de personnes : la page d'un dossier, le choix d'un dossier, l'ajout de gens cités (heritage-dossiers-personnes.js : page())
        dossiersPersonnes: ['heritage-dossiers-personnes-page.js?v=3'],
        // 📚 Ranger ce qu'on a trouvé : ses trois parties, chacune à sa première ouverture (app-ranger-trouve.js : ensure())
        documentLu: ['app-lire-pdf.js?v=1', 'app-document-lu-core.js?v=9', 'app-document-lu-qui.js?v=1', 'app-document-lu-version.js?v=1', 'app-document-lu-mise.js?v=1', 'app-document-lu-sens.js?v=3', 'app-document-lu-tableaux.js?v=2', 'app-registre-entier-core.js?v=5', 'app-photos-citees-core.js?v=2', 'heritage-document-lu.js?v=10', 'heritage-document-lu-b.js?v=11', 'heritage-document-lu-c.js?v=13', 'heritage-document-lu-d.js?v=2', 'heritage-document-lu-e.js?v=3', 'heritage-document-lu-f.js?v=3', 'heritage-document-lu-g.js?v=2', 'heritage-document-lu-h.js?v=2', 'heritage-document-lu-i.js?v=1', 'heritage-document-lu-photos.js?v=2'],
        documentLuExemple: ['app-document-lu-exemple.js?v=2'],
        rangerEnsemble: ['app-lire-pdf.js?v=1', 'app-registre-entier-core.js?v=5', 'heritage-ranger-ensemble.js?v=2'],
        registreEntier: ['app-lire-pdf.js?v=1', 'app-registre-entier-core.js?v=5', 'heritage-registre-entier.js?v=10', 'heritage-registre-entier-b.js?v=8'],
        registreEntierExemple: ['app-registre-entier-exemple.js?v=1'],
        // 📚 les noms d'un registre dans la page d'un recueil et d'un dépouillement (heritage-recueils.js, heritage-depouillements.js)
        registreAilleurs: ['heritage-registre-ailleurs.js?v=2'],
        trouvailles: ['app-trouvailles-core.js?v=8', 'heritage-trouvailles.js?v=7', 'heritage-trouvailles-b.js?v=3', 'heritage-trouvailles-c.js?v=2'],
        // 📚 Regarde là : les calculs sur les inventaires, la lecture d'une cote et la fenêtre de recherche (heritage-regarde-la.js : ensure())
        carnetsSecours: ['heritage-carnets-secours.js?v=2'],
        regardeLa: ['app-inventaires-core.js?v=3', 'app-cotes-core.js?v=2', 'heritage-regarde-la-ui.js?v=9', 'heritage-regarde-la-b.js?v=7'],
        archivesParlent: ['app-archives-parlent-core.js?v=1', 'app-archives-parlent-dessin.js?v=1', 'app-archives-feu.js?v=1', 'app-archives-fisc.js?v=2', 'app-archives-famille.js?v=2', 'app-archives-terre.js?v=1', 'heritage-archives-parlent.js?v=2', 'heritage-archives-parlent-b.js?v=1'],
        archivesDessin: ['app-archives-parlent-core.js?v=1', 'app-archives-parlent-dessin.js?v=1', 'heritage-diagram-archives.js?v=2'],
        // 🎵 Ma musique : le lecteur (Web Audio, fondu, égaliseur), la bibliothèque, les listes, la radio de la famille (app-musique.js : ensure())
        bureaux: ['app-bureaux-core.js?v=2', 'heritage-bureaux.js?v=1'], // 🏛 Quel bureau pour quelle commune ? (heritage-greffes.js : ensureBur())
        musique: ['app-musique-core.js?v=3', 'heritage-musique-lecteur.js?v=2', 'heritage-musique.js?v=3', 'heritage-musique-b.js?v=4'],
        // 💡 Idées inattendues 2 (lot b) : étiquettes QR, balade, jeu de piste, 360°, cousinade, arbre 3D, air fredonné, presse (app-inattendues-2b.js : ensure())
        inattendues2b: ['app-inattendues-2b-core.js?v=3', 'heritage-inattendues-2b-terrain.js?v=3', 'heritage-inattendues-2b-fete.js?v=2', 'heritage-inattendues-2b-plus.js?v=2'],
        // 💡 Idées inattendues 3 : urgence mémoire, ma vie, livre audio, guide matricule, mes chiffres, défi, médailles, concours, sauvegarde réseau (app-inattendues3.js : ensure())
        inattendues3: ['heritage-inattendues3.js?v=2', 'heritage-inattendues3-b.js?v=8'],
        // 💡 Idées inattendues 2 (lot a) : vidéothèque, liseuse, répondeur, wiki, roman, messages, mbox, signets, réveil, écran de veille (app-inattendues-2a.js : ensure())
        inattendues2a: ['app-inattendues-2a-core.js?v=2', 'heritage-inattendues-2a.js?v=3', 'heritage-inattendues-2a-b.js?v=3'],
        // 🎨 « Refaire le dessin » d'un diagramme, morceau par morceau : l'onglet de l'éditeur (heritage-diagrams.js : paint) ; son moteur, app-refaire-core.js, reste dans index.php (il dessine)
        refaire: ['heritage-diagram-refaire.js?v=1'],
        // 📊 Diagrammes étonnants : le dessin de chaque lot, la première fois qu'on en montre un (heritage-diagram-tard.js : ready())
        'etonnants-a': ['heritage-diagram-etonnants-a.js?v=1'],
        'etonnants-b': ['heritage-diagram-etonnants-b.js?v=1'],
        'etonnants-c': ['heritage-diagram-etonnants-c.js?v=2'],
        'etonnants-d': ['heritage-diagram-etonnants-d.js?v=1'],
        'etonnants-e': ['heritage-diagram-etonnants-e.js?v=1'],
        'etonnants-f': ['heritage-diagram-etonnants-f.js?v=1'],
        // 🗺 Cartes à mots : le moteur commun (placer, écrire sur une ligne, tasser) et les dessins de chaque lot
        'cartes-mots-a': ['app-cartes-mots-core.js?v=2', 'heritage-diagram-cartes-mots-a.js?v=2'],
        'cartes-mots-b': ['app-cartes-mots-core.js?v=2', 'heritage-diagram-cartes-mots-b.js?v=2'],
        'pastilles': ['app-pastilles-core.js?v=2', 'heritage-diagram-pastilles.js?v=2'], // 🔵 carte à pastilles
        // 🛰 diagrammes « vus d’en haut » : la boîte à dessin et le plan, puis un groupe par équipe ; app-vue-haut-terre.js = les images de la Terre (a, b, c)
        'haut-a': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'app-vue-haut-terre.js?v=1', 'heritage-diagram-haut-a.js?v=1'],
        'haut-b': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'app-vue-haut-terre.js?v=1', 'heritage-diagram-haut-b.js?v=1'],
        'haut-c': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'app-vue-haut-terre.js?v=1', 'heritage-diagram-haut-c.js?v=2'],
        'haut-d': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'heritage-diagram-haut-d.js?v=1'],
        'haut-e': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'heritage-diagram-haut-e.js?v=1'],
        'haut-f': ['app-vue-haut-dessin.js?v=1', 'app-vue-haut-plan.js?v=2', 'heritage-diagram-haut-f.js?v=1'],
        // 🎨 Étalonnage pro du montage vidéo : les calculs et l'écran, à la première ouverture d'un montage (heritage-studio-av.js : openVideo, recordMontage)
        etalonnage: ['app-etalonnage-engine.js?v=1', 'heritage-etalonnage-pro.js?v=3'],
        // 🧭 Données ouvertes en plus : le calcul et les écrans (app-donnees-ouvertes-plus.js : ensure())
        donneesOuvertesPlus: ['app-donnees-ouvertes-plus-core.js?v=4', 'heritage-donnees-ouvertes-plus.js?v=5'],
        // 🗂 Cartes séparées : onglets du classeur, tableur, toutes les données, réglages, imports, côte à côte (heritage-cartes-separees.js, à l'ouverture d'une Carte à dessiner)
        cartesSeparees: ['heritage-cartes-separees-ui.js?v=4'],
        // 🖌 Carte à dessiner : calculs (formes, statistiques, krigeage, relief, chemins, modeleur, petits programmes), au premier clic (heritage-carte-calculs.js : need())
        carteCalculs: ['app-carte-geometrie-core.js?v=1', 'app-carte-stats-core.js?v=1', 'app-carte-raster-core.js?v=2', 'app-carte-reseau-core.js?v=1', 'app-carte-expressions-core.js?v=2', 'heritage-carte-calculs-ui.js?v=2', 'heritage-carte-calculs-modele.js?v=2'],
        // 🗞 Carte à dessiner : page de plusieurs cartes, atlas, PDF vectoriel, projets et styles QGIS, codes EPSG (heritage-carte-sorties.js : need())
        carteSorties: ['app-carte-formats-core.js?v=2', 'heritage-carte-styles-qgis.js?v=2', 'heritage-carte-sorties-pdf.js?v=2', 'heritage-carte-sorties-proj.js?v=2', 'heritage-carte-sorties-qgis.js?v=4', 'heritage-carte-sorties-page.js?v=3'],
        // 🔎 le diagnostic d'un export : relire un fichier et le compter ; la fenêtre (app-export-diagnostic.js)
        exportVerif: ['app-export-verif.js?v=1'], exportFenetre: ['app-export-fenetre.js?v=1'],
        // ⏱️ le temps au jour près, 🏔️ la carte en 3D ou sur un globe, 📍 la carte de terrain
        carteTemps: ['heritage-carte-temps3d-jour.js?v=1'], carte3d: ['heritage-carte-temps3d-relief.js?v=1'], carteTerrain: ['heritage-carte-calculs-terrain.js?v=1']
    };
    var base = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : 'assets/js/'; })();
    var files = {}, groups = {};
    function addScript(src) {
        if (files[src]) return files[src];
        files[src] = new Promise(function (ok) {
            var s = document.createElement('script');
            s.src = base + src; s.async = false; s.dataset.lcndaLazy = '1';
            s.onload = function () { ok(true); };
            s.onerror = function () { delete files[src]; s.remove(); ok(false); };
            document.head.appendChild(s);
        });
        return files[src];
    }
    function load(name) {
        var list = GROUPS[name]; if (!list) return Promise.resolve(false);
        if (groups[name] && groups[name].done) return Promise.resolve(true);
        if (groups[name] && groups[name].p) return groups[name].p;
        var p = Promise.all(list.map(addScript)).then(function (r) {
            var ok = r.every(Boolean);
            groups[name] = ok ? { done: true, p: null } : null;
            try { document.dispatchEvent(new CustomEvent('lcnda:lazy-loaded', { detail: { name: name, ok: ok } })); } catch (_) { /* vieux navigateur */ }
            return ok;
        });
        groups[name] = { done: false, p: p };
        return p;
    }
    window.LCNDA_LAZY = {
        load: load,
        ready: function (name) { return !!(groups[name] && groups[name].done); },
        files: function (name) { return (GROUPS[name] || []).slice(); },
        groups: function () { return Object.keys(GROUPS); }
    };
})();
