# 🚘 Plaques d'immatriculation, coques et avions — sources et licences

« 🚘 Lire une plaque », « ⚓ Lire une coque » et « ✈ Lire une immatriculation d'avion » (Enquête photo) :
on tape ce qu'on lit, même en partie, et l'app propose pays, région, époque et couleurs, donc une fourchette de dates.

- Code : `assets/js/heritage-enquete-photo-plaques.js` (lecture, dessins SVG, écran) et `assets/js/heritage-enquete-photo-plaques-data.js` (les faits).
- Style : `assets/css/enquete-photo-plaques.css`. Textes : `assets/i18n/src/plaques.tsv`.
- Essai : `tests/test-plaques.js`.

## Ce que l'app ne fait jamais

- Elle ne cherche **jamais le propriétaire** d'un véhicule, d'un bateau ou d'un avion.
  - Aucun registre n'est consulté, aucun lien n'y mène, et rien n'est proposé pour le trouver.
  - Une plaque sert seulement à dater et à situer une photo.
- **Rien n'est envoyé à Internet.**
  - Tout se calcule sur l'ordinateur.
  - Ce qu'on lit devient un indice de l'enquête, gardé dans la base locale.
- **Mode consultation et invités du réseau** : on peut lire les plaques, mais aucun indice ne s'écrit et aucun pack ne s'installe.
- **Dessins** : seulement le format et les couleurs.
  - Pas de logo ni de marque.
  - Pas d'écusson régional, et la bande européenne est dessinée sans étoiles.
- **Exemples** : uniquement des noms inventés.

## Les faits livrés avec l'app (petit fichier embarqué)

| Quoi | Source (lien ↗ dans l'app) | Licence de la source | Ce qu'on en fait |
|---|---|---|---|
| Systèmes de plaques par pays et par époque : format, couleurs, dates, sortes de véhicules, plaques spéciales (W, WW, TT, CD, militaire, agricole, H, 07, O…) | Wikipédia : « Vehicle registration plates of … » (en) et « Plaque d'immatriculation française » (fr) | Texte CC BY-SA 4.0 (en : Wikipedia:Copyrights ; fr : Wikipédia:Citation et réutilisation du contenu) | Seulement des **faits** (années, formats, couleurs), écrits par nous, avec un lien ↗. Aucune phrase copiée. |
| Codes de 1901 et 1928 et départements (France) | idem | idem | idem |
| Dessins des États américains et des provinces canadiennes (fond, couleur des caractères, devise, place du nom) | Wikipédia (en) : « Vehicle registration plates of <État> » | CC BY-SA 4.0 | Faits seulement. Les devises sont citées telles qu'écrites sur les plaques (quelques mots). |
| Voitures de collection : FR (carte grise collection), US (Antique / YOM), UK (historic vehicle), DE (H, 07), IT, BE (O), NL (plaque bleue), CH | Wikipédia (articles par pays, « Antique vehicle registration ») | CC BY-SA 4.0 | Faits, avec un lien ↗. |
| Lettres des ports (bateaux de pêche) | fr : « Liste des quartiers d'immatriculation des navires en France », « Quartier maritime » ; en : « Port letter and number » | CC BY-SA 4.0 | Faits. Les ports du Royaume-Uni, des Pays-Bas et de la Belgique sont marqués « à confirmer ». Les listes de sites privés (licence inconnue) ne sont pas reprises. |
| Préfixes de nationalité des avions, actuels et anciens (1919-1929), cocardes | en : « List of aircraft registration prefixes », « Military aircraft insignia », « Roundel » ; fr : « Immatriculation des aéronefs » | CC BY-SA 4.0 | Faits. Les cocardes sont décrites avec des mots, jamais dessinées. |
| Panneau orange ADR, ovale international, numéro ENI | Wikipédia (fr / en) | CC BY-SA 4.0 | Faits. |

**Ce qui est marqué « ⚠️ à confirmer »** (`cert: 'supposed'`) : un fait que la source ne donne pas assez clairement. En voici la liste :

- **France** : le détail des plaques militaires.
- **Royaume-Uni** :
  - la série inversée de 1953 ;
  - les ports de pêche.
- **Belgique** : les dates des formats d'avant 2010.
- **Pays-Bas** :
  - le système de 1906 à 1951 ;
  - les ports de pêche.
- **Italie** : les dates des formats provinciaux (1927 et 1985) et l'ASI.
- **Allemagne** : l'année exacte de la plaque « H » (1997).
- **Suisse** : le statut vétéran.
- **Brésil** : les formats de 1969 et de 1990, et la plaque Mercosur.
- **Californie** : 1963-1969.
- **Pennsylvanie** : 1977-1999.
- **Avions** :
  - l'âge des séries françaises F-A, F-B, F-G et F-H ;
  - les débuts allemands en chiffres ;
  - le préfixe RA- ;
  - la RDA.
- **Cocarde américaine** : la date des barres latérales.

## Le pack téléchargeable `tv-plates` (📦 grands packs, lot V)

Il est fabriqué par `scripts/telech-v/build_galeries.py`, famille `plates`, et publié dans la version `telech-v-donnees` par le workflow « Galeries d'images (lot V) » (`.github/workflows/telech-v.yml`).

| Partie | Source | Licence |
|---|---|---|
| Photos de plaques (`rows`, `imgs`) | Wikimedia Commons, catégories « Category:License plates of <pays> » et leurs sous-catégories directes, lues par l'API officielle (`list=categorymembers`) | La licence de **chaque fichier** est lue (`imageinfo` + `extmetadata`), comme pour les autres galeries. Seuls restent le domaine public, CC0, CC BY et CC BY-SA, avec l'auteur et le lien vers la page du fichier. Les fichiers NC, ND et « fair use » sont refusés. |
| Codes de plaque des pays et des subdivisions (`codes` : `[code, nom, pays, de, à, QID, sorte]`) | Wikidata, propriété P395 (« licence plate code »), avec les dates de début (P580) et de fin (P582) de chaque déclaration | CC0 (Wikidata:Copyright, relue à chaque fabrication par `wm.licence_check`) |

La fabrication des codes se fait en trois temps, pour rester sous la limite de 60 s du service SPARQL :

1. **Le cœur** : environ 98 000 déclarations, en 20 s environ.
2. **Les « parents »** : un élément qui porte le même code que la division dont il fait partie n'est gardé qu'une fois.
3. **Les noms, le pays et les dates**, par paquets de 1 500 éléments.

Les requêtes passent par `scripts/telech-l/wm.py`, qui est poli :

- un nom d'outil descriptif (User-Agent) ;
- une pause entre deux appels ;
- le respect de Retry-After ;
- un cache.

Les vrais chiffres (photos gardées, taille du pack) ne seront connus qu'à la première fabrication. Comptés en décembre 2026, au moment d'écrire ce module :

| Ce qui est compté | Nombre |
|---|---|
| Déclarations P395 | 98 121 |
| Éléments qui les portent | 88 210 |
| Éléments gardés une fois les « parents » retirés (≈) | 32 400 |
| Catégorie « License plates of France » (Commons) | 78 fichiers et 17 sous-catégories |

**Essai hors ligne** : `TV_FIXTURE=<fichier.json>`.

- Aucun appel réseau n'est fait.
- Les images sont remplacées par des images « mock ».
- Le pack est marqué `mock` et `scripts/grands-packs.js` refuse de le publier.

## Dans l'app

- Le pack est lu par la galerie 🚘 « Plaques d'immatriculation » (`heritage-enquete-photo-galeries.js`, famille `plates`).
  - « 🚘 Lire une plaque » y prend `meta.codes`, sans aucun appel réseau : le fichier est déjà sur l'ordinateur.
- Sans le pack, la lecture marche avec les faits livrés.
  - Les codes de lieu des autres pays (Kreise, provinces, cantons) sont alors seulement « pas vérifiés ».
- **Liens** : guide 🚘 « Plaques d'immatriculation » et guide 🚲 « Véhicules » (bouton « 🚘 Lire une plaque »), questions « Les objets » et « Le texte », grille des aides.
