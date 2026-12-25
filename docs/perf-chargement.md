# ⏱ Chargement de l'app : mesures et allègements (2026-11-26)

Mesure : `node scripts/mesure-chargement.js [--runs 2] [--root <copie de l'app d'avant>] [--no-nav] [--profile f.cpuprofile] [--profile-nav dossier] [--init instrumentation.js]`
— base d'exemple (`scripts/exemple-base.php`), `php -S` à 4 PHP comme `serve.sh`, Internet coupé (proxy inexistant ; pas `page.route`, qui
désactiverait le cache du navigateur), Chromium (Playwright), 1440 × 900. « Avant » = la même mesure sur `git archive dac0af5`.
Test de garde : `node tests/test-chargement-perf.js`.

⚠️ L'ordinateur de mesure était très chargé (charge moyenne 25 à 30 sur 4 cœurs, d'autres agents et tests tournaient) : les durées « au mur »
varient du simple au double d'un essai à l'autre. Les mesures avant / après ont été **alternées** (A, B, A, B) dans les mêmes conditions ;
les chiffres de travail (longues tâches, temps JavaScript, appels, octets, mémoire) sont plus fiables que les durées.

## Ce qu'on a trouvé

- **530 scripts (30,6 Mo) et 157 feuilles de style (3,8 Mo)** à chaque ouverture, **jamais gardés par le navigateur** : `php -S` ne
  donne ni `ETag` ni `Last-Modified`, donc chaque ouverture retéléchargeait 55 Mo (1 130 requêtes) et recompilait tout le JavaScript.
  (L'app de bureau empaquetée les gardait déjà : `electron/php-server.js`, `cacheAssets`.)
- L'évaluation des scripts eux-mêmes est raisonnable : ≈ 1 s de code « au premier niveau » pour les 530 fichiers.
- Le vrai poids venait **après** le premier écran : ≈ 20 à 35 s de longues tâches pendant les 30 à 60 s suivantes :
  - **160 MutationObserver**, dont ≈ 110 sur toute la page, chacun relisant toute la page (`querySelectorAll`) à chaque petite
    modification : **≈ 82 000 appels, 6 à 12 s** de processeur à l'ouverture (heritage-diagrams 1,5 s, `addLongSButtons` 1 s, monde-contexte,
    recueils, santé, journal…), et une cascade (un observateur qui décore réveille tous les autres) ;
  - le widget **🔎 « Ce qui le concerne »** du tableau de bord interrogeait toutes les données installées (éclipses, données téléchargées…)
    et **renotait toutes les suggestions à chaque réponse** (N², ≈ 2 s ; plus ≈ 2 s d'éclipses et 200 Mo de données lues) — même quand il
    est hors de l'écran ;
  - `linkMentions` (« @[Nom|id] ») relisait tous les textes de la page à chaque changement (0,8 s) ; poignées ⠿ (0,5 s) ;
    Designs (`needsWork` : toute la page à chaque image, 0,4 s) ; `toLocaleString('fr-FR')` à chaque `{n}` des textes (0,3 s) ;
  - en naviguant : la colonne des Listes et l'en-tête des pages (`orderedListTypes` pour chaque carte, `UI.pagePlace` toutes les 150 ms)
    — 2 à 10 s par fiche de village, Listes → Données, Réglages (une partie a été corrigée en parallèle par l'audit des listes).
- Les appels en ligne (CORINE `telech_a_clc`, ≈ 6,5 s, les sources en ligne de « Ce qui le concerne ») partaient même pour une partie de
  la fiche qu'on ne regarde pas, et tenaient un PHP sur 4.

## Ce qui a changé

| Changement | Fichier |
|---|---|
| Les observateurs **de toute la page** (document, `<html>`, `<body>` + subtree) : le 1er appel d'une image passe tout de suite, les suivants de la même image sont regroupés juste avant le dessin (rAF ; 100 ms si la fenêtre est cachée). Rien ne se voit (avant la peinture) ; `disconnect` / `takeRecords` respectés ; les observateurs d'un élément précis inchangés. Plus `LCNDA_PERF.whenSeen(el, fn)` (quand l'élément arrive près de l'écran, puis au calme) et `LCNDA_PERF.idle`. | `assets/js/app-observateurs.js` (1er script d'index.php) |
| `.js` / `.css` servis avec `ETag`, `Last-Modified`, `Cache-Control: no-cache` et **304** : le navigateur garde fichiers et code compilé, et revérifie à chaque ouverture (un fichier changé sans nouveau `?v=` est quand même repris). | `router.php` (`router_serve_static`) |
| 🔎 widget : rempli quand on le voit ; chaque résultat noté une fois (WeakMap) ; redessin au plus une fois par image. Bloc de la fiche : redessin par image (ses sources en ligne partent toujours après 2,5 s : tests/test-tout-sur.js l'attend, et le badge 🔎 de l'en-tête en dépend). | `heritage-tout-sur.js` |
| « Le village tel qu'il était » (CORINE, en ligne) : demandé quand la partie arrive à l'écran ; rien si on est parti. | `heritage-telech-a.js` |
| Mentions : seulement ce qui vient d'apparaître ou de changer. | `heritage-links.js` |
| Poignées ⠿ : cherchées dans `#workspace` et les fenêtres ouvertes, sans celles déjà prêtes ; un bouton déjà examiné n'est plus relu (WeakSet, rien d'écrit dans la page). | `heritage-dnd.js` |
| Designs : la page n'est relue (décorations à enlever) que si elle a été décorée ; l'aperçu de la page pris au calme. | `app-designs.js` |
| Diagrammes posés dans une page, « ſ » des transcriptions : seulement quand des éléments arrivent (au plus toutes les 60 ms). | `heritage-diagrams.js`, `app.js` |
| `{n}` des textes : un seul `Intl.NumberFormat` (même écriture). La traduction de la page garde un observateur immédiat (`lcndaImmediate`) : aucun texte français entre deux tâches. | `app-i18n.js` |
| K2 « ✓ Enregistré » : `genealogie-organiser-vus` (les « Nouveau » déjà vus, écrits au premier dessin) ne compte pas comme un réglage changé (sinon un « Réglage changé » de trop pouvait apparaître avant celui de l'utilisateur). | `app-pages.js` |
| L'endroit de la page (« Listes · … ») gardé 1 s (et recalculé dès que l'ordre / les groupes changent). | `app-pages.js` |

## Avant / après

**Ordinateur au calme** (charge 1 à 5, une mesure chacune, ouverture du tableau de bord puis 2 réouvertures) :

| | avant (froid / chaud 1 / chaud 2) | après |
|---|---|---|
| première peinture | 0,99 / 0,41 / 0,74 s | 0,83 / 0,45 / 0,35 s |
| utilisable (jeton + écran) | 2,6 / 2,2 / 3,5 s | 2,8 / 2,5 / 2,4 s |
| **calme** (plus de longue tâche > 200 ms ni de requête) | **19,2 / 20,5 / 20,2 s** | **4,1 / 3,2 / 3,1 s** |
| longues tâches (> 50 ms) : nombre / total | 85 – 100 / 8,3 – 10,2 s | 2 – 4 / 0,7 – 1,3 s |
| temps JavaScript (CDP ScriptDuration) | 9,6 / 8,0 / 6,9 s | 3,0 / 0,9 / 1,2 s |
| temps des tâches (CDP TaskDuration) | 23,3 / 20,8 / 19,8 s | 9,5 / 3,5 / 3,5 s |
| requêtes / octets | 1 156 / 55 Mo à chaque fois | 875 / 34,7 Mo, puis 839 / **1,3 Mo** (304) |
| mémoire JavaScript | 264 – 314 Mo | 28 – 36 Mo |

Dans l'app ouverte, au calme (affiché → calme ; longues tâches : nombre / total / la plus longue) :

| | avant | après |
|---|---|---|
| fiche personne | 0,8 → 31,0 s ; 80 / 25,0 s / 3,8 s | 1,1 → 29,6 s ; 83 / 11,6 s / 1,6 s |
| fiche village | 6,0 → 18,3 s ; 33 / 9,6 s / 3,8 s | 1,1 → 3,6 s ; 4 / 1,1 s / 0,9 s |
| Listes → 🧰 Données (Récap) | 5,0 → 9,9 s ; 7 / 9,0 s / 4,3 s | 0,4 → 0,4 s ; 1 / 0,1 s |
| Carte | 0,3 → 0,3 s ; 2 / 0,1 s | 1,0 → 1,4 s ; 7 / 0,6 s / 0,1 s |
| Réglages | 0,2 → 14,6 s ; 11 / 5,0 s / 4,3 s | 0,2 → 2,2 s ; 5 / 0,7 s / 0,3 s |
| retour au tableau de bord | 5,6 → 29,8 s ; 14 / 5,4 s / 4,4 s | 1,1 → 11,1 s ; 3 / 0,4 s / 0,2 s |

(La fiche personne reste longue à se calmer : son bloc 🔎 « Ce qui le concerne » calcule vraiment — éclipses visibles de ses lieux de vie,
données téléchargées — par petits morceaux, sans longue tâche de plus de 1,6 s. La Carte, plus lente ici, varie d'un essai à l'autre.)

**Ordinateur très chargé** (charge 25 à 30), deux paires alternées A/B (fourchettes) :

| | avant | après |
|---|---|---|
| première peinture (froid) | 1,9 – 8,9 s | 1,0 – 1,9 s |
| utilisable (jeton + écran), froid | 4,3 – 13,9 s | 5,7 – 7,3 s |
| utilisable, 2e / 3e ouverture | 1,8 – 9,0 s | 1,4 – 5,1 s |
| **calme** (plus de longue tâche > 200 ms ni de requête) | **56 – 61 s** | **7,5 – 13,4 s** |
| longues tâches (> 50 ms) : nombre / total | 195 – 228 / **30 – 36 s** | 11 – 32 / **1,6 – 7,1 s** |
| temps JavaScript (CDP ScriptDuration) | 18,6 – 23,4 s | 1,7 – 4,0 s |
| temps des tâches (CDP TaskDuration) | 49 – 55 s | 6,6 – 14,2 s |
| appels des observateurs | ≈ 82 000 (6 – 12 s) | 2 500 – 7 400 (0,3 – 0,6 s) |
| requêtes / octets, froid | 1 011 – 1 142 / 44 – 55 Mo | 864 – 873 / 34,7 Mo |
| requêtes / octets, 2e ouverture | 1 017 – 1 134 / 45 – 55 Mo | 839 – 869 / **1,3 – 2,6 Mo** (304) |
| mémoire JavaScript | 145 – 300 Mo | 28 – 40 Mo |

Dans l'app ouverte, ordinateur chargé (une mesure chacune) :

| | avant : affiché / longues tâches / la plus longue | après |
|---|---|---|
| fiche personne | 1,2 s / 28,9 s / 4,8 s | 1,7 s / 14,5 s / 1,0 s |
| fiche village | 16,8 s / 23,6 s / 5,7 s | 1,5 s / 10,5 s / 1,8 s |
| Listes → 🧰 Données (Récap) | 17,2 s / 28,5 s / 13,7 s | 0,7 s / 5,8 s / 4,7 s |
| Carte | 1,2 s / 4,2 s / 0,7 s | 2,1 s / 2,0 s / 0,4 s |
| Réglages | 0,3 s / 42,8 s / 14,4 s | 0,5 s / 2,4 s / 1,4 s |
| retour au tableau de bord | 11,6 s / 18,4 s / 8,4 s | 5,7 s / 10,2 s / 0,9 s |

(Les listes et la colonne ont aussi profité, en même temps, des corrections de l'audit des listes : `labelsMemo`, `savedOrder` avec des
ensembles, l'index des thèmes.)

## Pas fait (et pourquoi)

- **Charger les modules à la demande / paquets concaténés** : le code au premier niveau des 530 fichiers ne coûte que ≈ 1 s ; la compilation
  est maintenant gardée par le navigateur dès la 2e ouverture (304 + cache du code). Les registres (`dataLists`, `personBlocks`,
  `villageSections`, ~110 observateurs de page…) sont remplis par les fichiers eux-mêmes : les charger plus tard changerait ce qu'on voit.
  Concaténer ferait qu'une erreur dans un fichier arrête les suivants. Gain restant estimé : 1 à 3 s à la toute première ouverture.
- **gzip** : tout passe par 127.0.0.1 (serve.sh, relais d'Electron, porte du wifi) : compresser coûterait du processeur sans rien gagner.
- `Cache-Control: immutable` pour `?v=` hors Electron : risqué tant qu'un fichier peut changer sans changer de numéro ; l'app de bureau
  empaquetée le fait déjà (son cache est vidé à chaque version).
- À regarder ensuite : un élément de la fiche personne qui modifie la page ≈ 20 fois par seconde au repos (les observateurs tournent sans
  arrêt) ; `heritage-monde-contexte.js` (scan de page) ; le catalogue des éclipses (0,8 s d'un seul tenant) ; `menuHiddenKeys` /
  `listShown` relus pour chacune des 600 listes.

## Risques

- Les observateurs de page reçoivent parfois leurs changements une image plus tard (jamais après le dessin). Un code qui modifie la page
  puis lit **dans la même tâche** une décoration posée par un autre module ne la verrait pas encore — c'était déjà le cas avec les
  observateurs du navigateur (ils passent après la tâche).
- Le widget « Ce qui le concerne » et la partie CORINE d'un village ne se remplissent qu'à l'écran : une capture de page entière sans
  défilement les montre en attente.

## 2ᵉ passe (2026-11-26, soir)

Avant = l'état validé après la 1ʳᵉ passe (`git archive` de HEAD avant ces changements) ; même méthode, une mesure alternée A/B,
ordinateur peu chargé (charge 2 à 4). Mesures ajoutées : Données (onglet), Recherche, Enquêtes, Atelier, Graphiques, le widget 📊 Données
téléchargées (deux widgets « éclipses » : liste et graphique, posés dans la page).

| Changement | Fichier |
|---|---|
| 🔎 bloc de la fiche : les calculs lourds (« éclipses qu'il a pu voir », « éclipses vues de ce lieu ») attendent que le bloc arrive à l'écran ; le reste part tout de suite ; les sources en ligne partent 2,5 s après TOUTES les données de l'app (comme avant : elles attendent donc aussi l'écran quand il y a des éclipses). Le rapport « ⤢ Tout voir » : redessiné au plus une fois par image (600 réponses), puis à la fin. | `heritage-tout-sur.js` |
| 🌘 « vu d'ici » gardé par lieu + années + filtres + langue (8 lieux, en mémoire et dans **sessionStorage** — jamais dans les réglages ni la base, ≤ 1,5 Mo). | `heritage-eclipses-liste.js` |
| Ce qui modifiait la fiche **≈ 12 fois par seconde au repos** : `applyFree` (sites payants de « Chercher sur le web ») réécrivait `hidden` et le compteur à chaque passage, ce qui réveillait son propre observateur (80 ms) : une boucle. N'écrit plus que ce qui change. | `heritage-sources-ouvertes-6.js` |
| Pays à l'époque : la page n'est relue que quand un hôte `[data-mc-host]` arrive. | `heritage-monde-contexte.js` |
| Poignées ⠿ : seulement quand une poignée arrive. | `heritage-dnd.js` |
| `menuHiddenKeys()` gardé tant que rien n'est écrit dans localStorage (compteur d'écritures sur `setItem` / `removeItem` / `clear` et l'évènement `storage` d'un autre onglet) ; une copie à chaque fois. | `app.js` |
| Listes réunies : pas de calcul de distance exact quand l'écart en latitude dépasse déjà le rayon ; « séparées » vérifiées seulement s'il y en a (4,5 s → 1,1 s pour la plus grosse). | `app-listes-reunies.js` |

| | avant : affiché → calme ; longues tâches (nombre / total / la plus longue) | après |
|---|---|---|
| ouverture (froid) | utilisable 2,6 s, calme 4,0 s ; 4 / 1,4 s | utilisable 2,6 s, calme 3,6 s ; 2 / 0,5 s |
| **fiche personne** | 1,2 → 29,9 s ; 90 / **12,8 s** / 2,0 s | 0,9 → 23,0 s ; 51 / **7,9 s** / 0,8 s |
| fiche village | 1,0 → 4,3 s ; 5 / 1,3 s / 1,0 s | 1,2 → 7,5 s ; 6 / 3,1 s / 2,7 s ¹ |
| Listes → 🧰 Données (Récap) | 0,3 → 3,9 s ; 3 / 3,5 s / 3,2 s ¹ | 0,2 → 2,0 s ; 2 / 0,4 s / 0,3 s |
| Données (onglet) | 0,3 s ; 1 / 0,1 s | 0,1 s ; 1 / 0,1 s |
| Carte | 0,7 → 1,9 s ; 5 / 0,4 s | 0,2 → 1,3 s ; 1 / 0,05 s |
| Réglages | 0,6 → 1,7 s ; 2 / 0,4 s | 0,4 → 2,0 s ; 2 / 0,3 s |
| Recherche | 0,2 s ; 1 / 0,06 s | 0,1 s ; 1 / 0,06 s |
| Enquêtes | 0,2 s ; 0 | 0,1 s ; 0 |
| Atelier | 0,3 s ; 1 / 0,09 s | 0,15 s ; 0 |
| Graphiques (diagrammes) | 0,3 s ; 0 | 0,1 s ; 0 |
| retour au tableau de bord | 1,1 → 3,8 s ; 5 / 0,5 s | 1,5 → 4,4 s ; 4 / 0,5 s |
| 📊 widget Données (×2) | 0,4 → 10,9 s ; 2 / 0,3 s | 0,4 → 1,5 s ; 1 / 0,2 s |

¹ La grosse liste réunie (séismes, crues… de plusieurs sources) se construit une fois, à la première page qui en a besoin : avant, c'était
Listes → Données (3,2 s d'un bloc) ; après, la fiche village (1,1 s de calcul, 2,7 s de tâche sur cet essai). Profil : `merge` 4,5 s → 1,1 s.
Sur la fiche personne, 25 s après l'ouverture, 5 s observées : avant ≈ 780 changements de la page (la boucle `applyFree` toutes les 80 ms,
et les boutons redécorés après chaque redessin du bloc 🔎), après ≈ 90 (le bloc qui reçoit ses dernières réponses en ligne).

Reste à voir : la fiche personne se calme encore lentement (≈ 20 s) — ce sont les sources **en ligne** de « Ce qui le concerne »
(délai de 25 s chacune sans Internet) ; la construction des listes réunies pourrait se faire au calme (`requestIdleCallback`).

## 3ᵉ passe (2026-12-02)

Avant = `git archive 2bc6abc` (l'app juste avant ces changements ; le travail des autres en cours ce jour-là y est aussi) ; même méthode
(`scripts/mesure-chargement.js`, Internet coupé), mesures alternées A/B, ordinateur partagé avec d'autres essais (charge variable).

| Changement | Fichier |
|---|---|
| 🌐 « Ce qui le concerne », bloc de la fiche : les sources **en ligne** partent seulement quand le bloc est à l'écran (jamais s'il n'est pas vu), 0,8 s après les données de l'app, ou tout de suite avec « ▸ plus » ; le bloc n'attend chacune que **4 s** (avant : 25 s). Une réponse qui arrive plus tard n'est pas perdue : elle remplace le raté dans le bloc. | `heritage-tout-sur.js` |
| 📴 Un raté en ligne (trop long, erreur réseau, « pas de connexion ») est gardé **15 min** dans `sessionStorage` (`lcnda-tout-sur-hors-ligne`, jamais dans les réglages ni la base) : pas redemandé. 3 ratés de suite sans une réponse (ou `navigator.onLine === false`) = pas de réseau : plus aucune source en ligne jusqu'à une réponse. Le bloc le dit : « 📴 N sources en ligne n'ont pas répondu (pas de réseau ?) ↻ Réessayer ». « ▸ plus », « ↻ Réessayer » et « ↻ Relancer » (rapport) passent outre. | `heritage-tout-sur.js` |
| ⤢ Tout voir : deux files — les données de l'app (4 à la fois) et les sources en ligne (2 à la fois, 10 s au plus) ; « N données regardées, M ont trouvé » seulement une fois tout dessiné. | `heritage-tout-sur.js` |
| 🔀 Listes réunies : la réunion (≈ 1 s pour la plus grosse) commence **au calme** (`requestIdleCallback`, 1 s d'attente au plus) puis se fait par morceaux de 12 ms (jamais de longue tâche) dès 400 lignes ; `merge()` reste d'une traite pour les essais. (Un premier essai « seulement dans les moments calmes » étirait la réunion sur 20 s quand la page est occupée : abandonné.) | `app-listes-reunies.js` |
| 🌘 Catalogue des éclipses (≈ 15 000, 0,8 s d'un seul tenant) : fait par morceaux de 30 ms (`catalogueSoon`) pour « vu d'ici », « éclipses qu'il a pu voir », la liste ; `catalogue()` (d'une traite) reste pour les autres. | `heritage-eclipses-liste.js` |
| `listShown` des ≈ 600 listes de données : `byKey` passait par `all()` + recherche à chaque liste (600 × 600) ; maintenant un index gardé tant que le registre ne change pas. | `app-listes-donnees.js` |
| ⏳ **Jeux chargés à la demande** : 24 fichiers (puzzle, labyrinthe, Qui est-ce ?, Memory, patiences, cartes, échecs, dames, dominos, yams… ≈ 0,8 Mo) ne sont plus dans `index.php`. Une petite amorce, `app-a-la-demande.js` (`LCNDA_LAZY.load('jeux')`), les ajoute dans le même ordre la première fois qu'on ouvre le Jeu (« On prépare les jeux… »), puis la colonne est redessinée. Seul `app-jeu.js` s'en sert (vérifié : aucun autre fichier ne lit `LCNDA_PUZZLE`, `LCNDA_LABY`, `LCNDA_JEUX_FAMILLE`…). Les `?v=` de ces fichiers sont maintenant dans l'amorce. | `app-a-la-demande.js`, `app-jeu.js`, `index.php` |
| 🌊 `mr_rivers` (rivières, stations, hautes eaux ; jusqu'à 4 lieux × 3 services en ligne, 15 s chacun) : **6 s d'Internet au plus** pour toute la réponse, chaque appel limité au temps qui reste ; après, seulement ce qui est déjà gardé (même vieux), la réponse dit « en partie hors ligne ». Un PHP sur 4 n'est plus tenu 1 à 3 min. | `lib/metiers_rivieres.php` |

### Avant / après

**Ouverture** (froid / chaud 1 / chaud 2 ; deux mesures de chaque, alternées ; l'ordinateur était partagé et a même redémarré entre deux : à prendre comme des fourchettes) :

| | avant | après |
|---|---|---|
| scripts chargés à l'ouverture | 603 | **580** (− 24 fichiers de jeux, + l'amorce) |
| octets, froid | 38,7 Mo | 38,1 Mo |
| utilisable (jeton + écran), froid | 3,2 – 4,7 s | 2,8 – 3,4 s |
| calme, froid | 5,7 – 9,0 s | 4,1 – 9,7 s |
| temps JavaScript, froid | 2,5 – 3,2 s | 2,7 – 2,8 s |

(Le gain des jeux est petit — ≈ 0,8 Mo à analyser et compiler la toute première fois, rien ensuite grâce au cache du navigateur — et noyé dans
le bruit de cet ordinateur.)

**Dans l'app ouverte** (affiché → calme ; longues tâches : nombre / total) :

| | avant (2 mesures) | après (2 mesures) |
|---|---|---|
| fiche personne (bloc 🔎 pas amené à l'écran) | 0,3 → 7,7 s ; 14 / 1,8 s · 0,4 → 9,6 s ; 23 / 2,8 s | 0,3 → 7,0 s ; 16 / 1,8 s · 0,3 → 5,9 s ; 11 / 1,3 s |
| fiche village | 1,0 → 4,6 s ; 12 / 0,9 s · 0,8 → 5,4 s ; 22 / 2,6 s | 0,8 → 3,7 s ; 11 / 1,0 s · 0,8 → 3,7 s ; 12 / 0,9 s |
| Listes → Données (Récap) | 0,2 → 4,1 s · 0,5 → 4,0 s | 0,2 → 4,4 s · 0,2 → 4,3 s |
| Réglages | 0,4 → 1,3 s · 0,3 → 0,8 s | 0,3 → 1,1 s · 0,5 → 1,3 s |

**Le bloc 🔎 « Ce qui le concerne » amené à l'écran**, Internet coupé (script de mesure à part : fiche ouverte, bloc mis à l'écran, jusqu'à ce que
le bloc ait fini, sources en ligne comprises) :

| | avant | après |
|---|---|---|
| 1re ouverture : bloc fini | 17,8 s ; 50 longues tâches / 5,0 s | **13,2 s** ; 41 / 3,3 s |
| sans le voir (pas défilé jusqu'à lui) | ses sources en ligne partaient quand même (si pas d'éclipses à calculer) | **aucune** requête en ligne |
| une source en ligne qui ne répond pas | attendue 25 s, redemandée à chaque fiche | 4 s, puis plus demandée pendant 15 min |

**Essais** : `test-tout-sur` échouait (« toutes les vraies sources » au-delà de 120 s : ≈ 130 s, des `l10v_*`, `wikidata_*`, `mr_*`,
`ta_paysage` tenaient les 4 places 25 s chacune, et derrière eux « mode consultation ») → le rapport va au bout en ≈ 60 s.

### Pas fait (et pourquoi)

- **Studio photo / Montage / Studio son** (`heritage-studio.js` 0,65 Mo, `heritage-studio-av.js` 0,35 Mo, `heritage-audio-studio.js` 0,12 Mo) :
  ≈ 55 points d'entrée posés au chargement (`ext.openRetouch`, `idPhoto`, `newMontage`, `openAudioStudio`, onglets de Réglages, blocs de fiche,
  `afterPerson`, « Envoyer vers… »), que d'autres fichiers testent tout de suite (`if (ext.openRetouch)`) pour montrer ou non un bouton.
  Il faudrait une amorce qui recopie chacun : trop risqué pour un gain d'environ 0,1 à 0,3 s de compilation à la toute première ouverture.
- **Présentation** (`heritage-slideshow.js`, 0,1 Mo) : elle remplit `afterPerson`, `lifeStory`, `storyOptions`, `editToolsExtra` (partie de la fiche).
- **Tableur** (≈ 0,57 Mo) : `LCNDA_SHEET`, `openSheetEditor`, `openRowsInSheet`, `sheetLink`… servent à une vingtaine de fichiers
  (Listes, Recherche, Chronologie, Paniers, Comparaison, tableau de bord, exports) qui décident à l'affichage s'ils montrent « Ouvrir dans le tableur ».
- **Studio d'animation** (`heritage-anim-studio.js`, 90 Ko) : petit ; `animRender` / `animExport` servent aussi aux cartes animées des diagrammes
  (fichiers modifiés en ce moment par un autre travail). Gain trop faible pour le risque.
- **Atelier** (≈ 0,4 Mo en 20 fichiers) : ses fichiers remplissent les registres de l'Atelier, des widgets et des blocs de projet au chargement.
- Les jeux ne sont pas préchargés au calme : à la demande seulement (≈ 0,3 à 0,6 s la première fois qu'on ouvre le Jeu, sur cet ordinateur).

### 🌟 Wikidata « étendu » (jusqu'à 100 Mo) : pas simple

Le pack de base (15 Mo, 148 616 personnes) est un **dossier** de 855 petits fichiers (`people/`, `events/`, `days/` + index) que le
navigateur lit directement (`heritage-wikidata-autour.js`, `assets/data/wikidata/…?v=1`). Les grands packs (`lib/grands_packs.php`,
versions GitHub `telech-k/l/v-donnees`) sont **un seul fichier** `t[klv]-….json.gz` servi à `assets/data/<pack>.json.gz`. Il faudrait :
1. un format « plusieurs fichiers dans un » (ou tar) et une étape qui le défait à l'installation (`gp_dl_finish`) ;
2. que le routeur serve `assets/data/wikidata/*` depuis le pack installé quand il existe (et l'index étendu à la place du livré),
   avec un autre `?v=` (l'app de bureau garde les fichiers versionnés : sinon les anciens morceaux resteraient) ;
3. `build-wikidata.py` : des seuils de sitelinks plus bas en option (`SL_FRANCO`/`SL_OTHER` sont fixes, 4 et 12) et un dossier de sortie ;
   à 100 Mo, ≈ 1 million de personnes : bien plus de questions au service de Wikidata (le pack de base prend déjà 2 à 4 h) → un workflow
   en plusieurs passes avec cache (comme `telech-k.yml`), au-delà des 6 h d'une tâche GitHub.
Rien n'a donc été préparé ; c'est un petit chantier (installeur + routeur + fabricant + workflow), pas une entrée de plus.

## 4ᵉ passe (2026-12-10) : défiler dans une fiche, changer d'onglet

Mesures : base `tests/prendre-depuis-seed.js` (`big`, 320 fiches, 87 blocs sur la fiche n° 1), ordinateur partagé (charge 13 à 17) :
les durées varient du simple au triple d'un essai à l'autre. Essais : `tests/test-fiche-defilement.js`, `tests/test-onglets-reactivite.js`.

**Fiche, « en remontant, le haut reste vide »** : aucun `content-visibility` sur la fiche ; c'est `app-fiche-lazy.js` (blocs mis en attente,
rendus quand ils arrivent). Un bloc rendu n'était jamais retiré, mais : (1) la place gardée d'un bloc en attente était plafonnée à 640 px
(la page grandissait de 12 000 à 17 400 px en descendant, et la correction de défilement sautait) ; (2) un bloc revenait à 300 px de
l'écran, avec ses décorations (≈ 100 `afterPerson` + la centaine d'observateurs de page) dans la même tâche, **pendant** le défilement :
des tâches de 200 à 450 ms où le navigateur défile sans pouvoir peindre — le fond quadrillé à la place des blocs déjà là.

| Changement | Fichier |
|---|---|
| Un bloc en attente garde sa vraie hauteur (plus de plafond de 640 px) et montre son titre + un squelette gris. | `app-fiche-lazy.js`, `app.css` |
| Les blocs reviennent par une file : un à la fois, le plus proche d'abord, une image chacun, avec ses décorations ; pendant qu'on défile, rien (sauf un bloc à l'écran depuis 400 ms) ; une fois qu'on a défilé, une hauteur d'écran d'avance. À l'ouverture, toujours 300 px (autant de demandes qu'avant). | `app-fiche-lazy.js` |

**Onglets, « le bleu passe en retard »** : `.nav-item { transition: .18s ease }` faisait glisser fond, couleur, bord et ombre (l'ancien
onglet à moitié bleu, le nouveau pâle) ; et la classe `is-active`, posée tout de suite, n'était peinte qu'après le dessin de la colonne et
de l'écran (même tâche).

| Changement | Fichier |
|---|---|
| Seul le soulèvement au survol (`transform`) reste animé. | `app.css` |
| `setModuleReal` laisse peindre une image (`paintNow`, ≤ 60 ms) après l'onglet bleu et « Préparation de la vue… », avant la colonne et l'écran. | `app.js` |
| Tableau de bord et fiche déjà vus (< 2 min, aucune donnée modifiée : `lcnda:data-changed`) : l'écran de la dernière fois est remis, inerte, le temps du vrai dessin qui le remplace. Les observateurs de page l'ignorent ; ses widgets / blocs hors écran ne sont pas mis en page (`content-visibility`). | `app.js`, `app-observateurs.js`, `app.css` |

## 5ᵉ passe (2026-12-10, soir) : « encore un peu lent » (fiche) et onglets sous 100 ms

Mesures : même base `big`, trace CDP (`cc`, `viz`, `devtools.timeline.frame`, `benchmark` : `PipelineReporter`) en défilant 14 × 900 px,
tout en bas d'un coup, puis 30 × 900 px vers le haut ; charge 12 à 21. Chromium « headless shell » peint en logiciel : le nombre
d'images « à trous » (`has_missing_content` / `checkerboarded_needs_raster`) y est bruité ; ce sont les longues tâches qui comptent.

**Pourquoi le haut restait vide en remontant** : pendant le défilement, le fil principal était pris (94 longues tâches, 10,6 s, jusqu'à
0,8 s), donc le compositeur montrait le fond quadrillé de `.workspace` là où les blocs n'étaient pas encore peints. Les coupables :

| Cause | Ce qui a changé | Fichier |
|---|---|---|
| Chaque bloc revenu rejouait les `afterPerson` ; certains (en-tête `applyHeader`, décor du héros `decorateHero`) se relancent par `setTimeout(…, 0)` **hors** du filtre « seulement les blocs qui arrivent » et refaisaient tout le haut de la fiche : 242 changements de `.person-hero-actions` par défilement, chacun réveillant la centaine d'observateurs de page. | Pendant les `afterPerson`, les `setTimeout` courts (≤ 50 ms) partent avec le même filtre (seuls les blocs qui arrivent sont visibles) : 0 changement du haut. | `app-fiche-lazy.js` |
| `veil()` lisait la taille de chaque bloc après en avoir caché un autre : ~80 mises en page forcées à l'ouverture. | Toutes les tailles lues d'abord, puis tout caché : tâche d'ouverture 496 → 322 ms. | `app-fiche-lazy.js` |
| La barre d'onglets écoutait **tous** les défilements de la page (capture). | Seulement celui du document. | `app.js` (`navOverflowHint`) |
| Fiche ouverte : la liste de gauche, puis la fiche, puis service militaire et sépulture, l'un après l'autre. | En parallèle. | `app.js` (`loadPeopleAndPerson`, `selectPerson`) |

Avant → après (sonde de trace) : longues tâches 94 / 10,6 s / max 806 ms → 21 à 40 / 2,2 à 3,6 s / max ≈ 270 ms ; images à trous 6 / 918
→ ≈ 20 / 556 à 640 (bruit du rendu logiciel). `tests/test-fiche-defilement.js` : max 407 à 564 ms selon la charge (borne 600 ms).
Identité de la fiche : 0,63 à 0,68 s à charge 8 ; 1,5 à 2,6 s à charge 12 à 20 (même code : c'est la machine).

**Onglets** : l'onglet bleu attendait encore 100 à 400 ms en quittant le tableau de bord. Ce n'était pas du JavaScript (≈ 50 ms au
profil) : le clic remplaçait l'écran (« Préparation de la vue… »), et la première image devait recalculer le style et repeindre tout le
tableau de bord qui partait, plus réveiller la centaine d'observateurs de page.

| Changement | Fichier |
|---|---|
| Pendant le clic, rien d'autre ne change dans la page que l'onglet : l'ancien écran est retiré de l'affichage par une feuille de style adoptée (`display: none`, aucun attribut, donc aucun observateur réveillé) ; après la 1re image : titres de la colonne, écran rangé, écran de la dernière fois ou « Préparation de la vue… ». | `app.js` (`setModuleReal`, `wsLeaving`) |
| L'écran rangé (`[data-ws-snap]`) : les observateurs de page ignorent aussi son départ et le retrait de sa boîte. Un écran n'est rangé que s'il est bien celui de l'onglet quitté (`data-ws-mod`). | `app-observateurs.js`, `app.js` |
| Bouton enfoncé sur « Personnes » : la fiche (et militaire, sépulture) est déjà demandée ; le clic reprend la même demande en route. | `app.js` |

Onglet bleu peint (a) / premier contenu utile (b), en ms, `tabs.js` (1er passage, puis retours) :

| Onglet | Avant a/b | Après a/b | Retour avant | Retour après |
|---|---|---|---|---|
| Tableau de bord | 235/1024 | 52/1419 | 354/2107, 360/1652 | 47/282, 56/274 |
| Personnes | 296/1060 | 33/528 | 327/990, 405/1137 | 93/491, 108/240 |
| Graphiques | 312/178 | 34/180 | 335/215, 265/190 | 44/163, 23/86 |
| Carte | 308/308 | 20/594 | 527/431, 419/314 | 121/594, 18/293 |
| Listes | 419/138 | 84/169 | 385/74, 360/61 | 40/130, 47/142 |
| Documents | 384/147 | 21/294 | 431/161, 393/132 | 30/150, 43/139 |
| Recherche | 306/69 | 34/114 | | |
| Enquêtes | 223/151 | 15/84 | | |
| Fiches | 259/161 | 24/119 | | |
| Diagrammes | 284/65 | 24/76 | | |
| Données | 503/91 | 19/112 | | |
| Maintenance | 719/720 | 58/519 | | |
| Chronologie | 402/107 | 86/176 | | |
| Paniers | 458/778 | 17/159 | | |
| Comparaison | 952/174 | 51/90 | | |
| Trésors | 580/217 | 28/197 | | |
| Catalogue | 319/218 | 26/119 | | |
| ADN | 403/223 | 30/124 | | |

Pas atteint : premier contenu du tableau de bord (1,0 à 2 s : ses widgets se calculent) et de la fiche (≈ 0,5 s : identité) ; retour
< 100 ms seulement pour les onglets légers. Garder en vie le DOM de **chaque** onglet n'est pas sûr sans les revoir un par un : leurs
dessins relisent `#workspace .graph-layout`, `.page`, `.ui-listbar`, `.chrono-page`… et les mêmes `id` existeraient deux fois.

**Fiche, défilement très rapide : tout le panneau vide (fond quadrillé seul) jusqu'à l'arrêt.** Dans le DOM, chaque bloc en attente a
bien son cadre, son titre et son squelette (vérifié à chaque image pendant un défilement de 2 500 px par coup de molette). Le vide vient
de ce que le navigateur n'a pas encore **peint** : défiler loin de ce qui est déjà dessiné demande au fil principal de repeindre, et il
ne le peut pas pendant une longue tâche. Deux causes de notre côté :

| Cause | Ce qui a changé | Fichier |
|---|---|---|
| `app.js` écoutait la molette sur **document** avec `{passive: false}` (faire défiler de côté la barre des onglets) : chaque coup de molette, n'importe où, attendait le fil principal avant de défiler. | Écouté sur la barre du haut (`.topbar`) seulement. | `app.js` |
| En défilant sans s'arrêter, un bloc revenu rejouait aussitôt les `afterPerson` (en-tête, portrait, lectures… 50 à 250 ms) : le fil principal pris pendant qu'on défile. | En défilant, un bloc à l'écran revient tout de suite (poser son contenu : quelques ms, sans attendre 400 ms comme avant) ; ses décorations attendent l'arrêt (120 ms sans défilement), 3 blocs par tâche. `showAll()` et l'impression les font tout de suite. | `app-fiche-lazy.js` (`afterLater`, `flushAfter`) |

Mesure de ce qui est **vraiment peint** (images du compositeur, `Page.startScreencast`, bande ≥ 160 px sans aucun contraste) : dans
Chromium « headless shell », 12 à 20 % des images d'un défilement à 2 500 px par image sont vides **quoi que fasse la page** — y compris
fiche entièrement rendue et fil principal inactif, sans quadrillage, sans ombres, `will-change: scroll-position`, `content-visibility:
auto` (pire : 26 images) — et avec l'ancien écouteur (16 à 17) comme avec le nouveau (14 à 21). C'est le rendu logiciel qui ne suit pas
(tuiles pas encore rastérisées) : pas utilisable comme borne de test. `tests/test-fiche-defilement.js` vérifie donc, à chaque image, que
le DOM couvre toute la hauteur visible de cadres de blocs (plus grand trou : 40 px, borne 160), qu'aucune longue tâche ne passe pendant
ce défilement (0), et qu'aucun écouteur de molette / toucher non passif de l'application n'est au-dessus de la fiche.

**Ouvrir une fiche (2026-12-10, nuit).** Profil d'un clic dans la liste (≈ 270 ms de fil principal) : la lecture (≈ 50 ms au serveur)
puis le dessin ; dans le dessin, la première mise en page de la fiche (≈ 40 à 80 ms, `veil` lit les places) domine. Changements :

| Changement | Fichier |
|---|---|
| Fiches gardées : les 12 dernières lues (fiche + militaire + sépulture, en texte). Rouvrir l'une d'elles la dessine tout de suite, puis la relit et ne la redessine que si elle a changé (une autre fenêtre ; position de défilement gardée ; jamais sous une saisie en cours). Toute écriture (`writeCount`) les rend caduques ; rouvrir la fiche affichée (après une modification) la relit toujours. | `app.js` (`PERSON_CACHE`, `personBundle`, `personCacheFetch`, `selectPerson`) |
| Demandée d'avance : une ligne de la liste ou un nom cliquable (`data-open-person`, `data-h-person`) survolé 80 ms à la souris, ou bouton enfoncé ; l'onglet « Personnes » passe par le même chemin. | `app.js` (`personPrefetch`) |
| Index `grave_persons(person_id)` et `person_online_sheets(person_id, updated_at)` (EXPLAIN : toute la table parcourue), posés par `fiche_indexes_ensure` à la première lecture d'une fiche, sur toute base. | `lib/migrations.php`, `api.php` |

Clic → identité peinte, en ms, médiane de 8 lignes de la liste / 6 noms cliquables, base `big`, même moment, ancien code servi depuis
HEAD : sans survol 192 → 137 / 216 → 164 ; survol 150 ms puis clic 163 → 132 / 174 → 131 ; fiche rouverte (gardée) ≈ 140 à 175
(avant : comme une première ouverture). Premier écran complet (plus aucune lecture en route) : 650 à 1 150 ms, avant comme après (ce
sont les lectures des blocs). Tests : `test-fiche-defilement.js` (médiane < 450 ms après survol, < 300 ms pour une fiche gardée, fiche
changée ailleurs redessinée).

## 6ᵉ passe (2026-12-23) : les pages de Réglages, et la mémoire qui ne se vidait pas

**La fuite.** Chaque page de Réglages ouverte restait en mémoire jusqu'à la fermeture de l'app : ≈ 78 000 éléments de plus par page (25 660 au
départ, 415 913 après cinq pages). Cause : un morceau de page qui écoute la fenêtre ou le document (`lcnda:shapes`, `lcnda:colors`, `resize`,
`paste`…). L'écoute garde tout ce que sa fonction connaît, donc la page entière ; se retirer « au prochain signal » ne suffit pas quand ce
signal ne vient presque jamais.

| Règle | Où |
|---|---|
| Une écoute posée sur `window` ou `document` **depuis un morceau de page ou une fenêtre** passe par `LCNDA_PERF.tantQue(el, cible, 'resize', fn, options)` : la cible ne tient l'élément que par une référence faible (WeakRef), `fn` n'est appelée que tant qu'il est dans la page, l'écoute s'en va avec lui. Renvoie de quoi arrêter. | `assets/js/app-observateurs.js` |
| Appliquée à une vingtaine d'endroits (colonne, couleurs, musique, pipette, suivi, retouche, mise en page, tableaux, transcription, liens, pages, connexions, enquête photo, cartes en diagramme…). Un `Set` ou une `Map` d'un module se vide des éléments quittés avant d'en ajouter un. | les modules |
| Dans un essai, `waitForSelector` et `page.$` rendent une poignée qui garde aussi la page : `locator(…).waitFor()` quand on mesure la mémoire. | `tests/test-memoire-pages.js` |

**L'ouverture.** Trois lenteurs retirées : la recherche dans les listes à ranger relisait tous les textes à chaque petit changement ; deux
observateurs de `#workspace` repassaient toute la page à chaque changement (une fois par image maintenant) ; la mise en page était refaite pour
chaque case de nombre (toutes les visibilités sont lues d'un coup). Temps de calcul, page par page : Thème 8,5 → 3,1 s ; Menus 7,7 → 3,4 s ;
Cartes et fonds de carte 9,9 → 4,1 s (machine d'essai chargée ; les rapports comptent, pas les secondes).

Essai : `tests/test-memoire-pages.js` (six pages de Réglages, l'éditeur de diagrammes, le dessin vectoriel et la retouche ouverts et refermés :
rien ne reste).

## 7ᵉ passe (2026-12-25) : les règles de style qui pesaient sur tous les écrans

Le nombre de feuilles a doublé depuis la 0.11.0 ; un clic dans les Réglages passait surtout du temps à **recalculer les styles**. En pesant
les règles une par une (éteindre une règle, redessiner la même page, comparer), une douzaine coûtait presque tout. Elles disent la même chose
qu'avant, écrites autrement : 29 124 éléments comparés au clair à 1440 px et 26 214 au sombre à 390 px, aucun ne change.

| Ce qui pèse | Comment l'écrire |
|---|---|
| `::highlight(nom) {…}` tout seul s'applique à **tous** les éléments de la page, même quand rien n'est surligné. | `:where(:root[data-marks]) ::highlight(nom)` ; le code qui pose ou retire un surlignage tient l'attribut à jour : `document.documentElement.toggleAttribute('data-marks', CSS.highlights.size > 0)`. |
| Une règle qui finit par une longue liste `:not(…)` et ne regarde le parent qu'en dernier est essayée sur chaque élément. | Le parent d'abord : `:where(PARENT > *):where(:not(…))`. |
| `:is(.a, .b) *` ou `:is(.a, .b) X` : le navigateur ne peut pas écarter l'élément d'après ses ancêtres. | `.a X, .b X`. |

Ce qui ne sert à rien (essayé, mesuré deux fois) : réécrire une par une les longues listes `:is(.a, .b, .c…)` de classes. Et ne jamais poser
une **classe** sur `<html>` ou `<body>` dans un geste fréquent : des règles qui lisent l'attribut `class` font alors tout recalculer.

Mesures (machine d'essai, la même page, anciennes et nouvelles règles en alternance) : styles de toute la page 183 → 140 ms ; un clic dans
« Sections et blocs » : 891 → 551 ms de styles.
