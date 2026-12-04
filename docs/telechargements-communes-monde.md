# Téléchargements — 🏘 Communes du monde (lot W)

Fait le 2026-12-03. Un téléchargement **à la demande, pays par pays**, des contours des communes des pays autres que
la France, la Belgique, la Suisse et le Luxembourg (ceux-là sont déjà dans l'app).

## Fichiers

- Côté app : `assets/js/heritage-communes-monde.js` (bouton, installation, retrait, raccord des lieux, sources de la
  Carte libre), `assets/js/heritage-diagram-cartes.js` (niveau « Communes (villes) » du pays choisi),
  `assets/js/heritage-diagram-cartes-plus3.js` (« Mes grilles » : les communes installées dans la liste des fonds),
  `assets/js/heritage-diagrams.js` (réglage de type `html`), `assets/js/app-grands-packs.js` (nom « 🏘 Communes · pays »).
- Côté serveur : `lib/grands_packs.php`, `lib/grands_packs_route.php`, `lib/offline_world_communes.php` (fond hors ligne) (lot `w` → version `telech-w-communes`, packs
  `tw-communes_<cc>`). Rien de nouveau dans `api.php` : le téléchargement passe par le système des grands packs.
- Index des pays (petit, livré) : `assets/data/geo/communes-monde.json` (nom, nombre de communes, taille, licence).
  Il n'est lu **qu'à la demande** (quand on choisit un pays ou ouvre une source qui en a besoin), jamais au démarrage.
- Fabrication : `scripts/communes-monde/pays.json` (la liste), `scripts/communes-monde/sources.sh` (téléchargement),
  `scripts/communes-monde/build.js` (pack TopoJSON simplifié, json.gz), `.github/workflows/communes-monde.yml`.
- Traductions : `assets/i18n/src/communes-monde.tsv` (8 langues).
- Essai : `tests/test-communes-monde.js`, avec un pack factice fabriqué par le vrai script
  (`tests/fixtures/communes-monde/de-essai.osm` → `tw-communes_de.json.gz` : Valombre, Mazaudheim).

## Ce qui part sur Internet

- Rien au démarrage. Rien tant qu'on ne clique pas sur « ⤓ Télécharger les communes de <pays> (≈ X Mo) ».
- Au clic : seul le nom du pack (ex. `tw-communes_de.json.gz`) est demandé à la version GitHub du dépôt. Aucun nom,
  aucun lieu, aucune donnée de l'arbre ne part.
- Le pack est vérifié (taille, sha256, gzip lisible avec la clé `rows`), rangé dans `SHARED_DATA_DIR/grands-packs`,
  puis lu **sans Internet**. 🗑 le retire (avec ↶ Annuler).
- Mode consultation / invités : le bouton est remplacé par « Mode consultation : rien ne se télécharge. »

## Ce que l'on obtient

- Cartes des diagrammes, « 🌍 Un autre pays… » : un niveau de plus, **Communes (villes)**, pour le pays installé.
- Carte libre : une source « Communes (pays installé) » ; tant que rien n'est installé, la source propose le bouton.
- « Mes grilles » : les communes installées comme fond.
- Raccord des événements : d'abord par les **coordonnées** (le point tombe dans la commune), puis par le **code** officiel
  quand il existe, puis par le **nom** (dans le pays choisi).

## 🗺 Carte hors ligne (et toutes les cartes qui en prennent les tuiles)

- Le fond « Hors ligne » est dessiné par le serveur (`lib/offline_map.php`). Les communes des pays installés y sont
  ajoutées par `lib/offline_world_communes.php`, **à partir du zoom 9** (comme les limites des communes de France), avec
  leur nom à partir du zoom 11. Toutes les cartes qui prennent ces tuiles en profitent : la Carte, les petites cartes des
  fiches (`heritage-mini-carte.js`), la Carte de la vie, Mes cartes, les fonds des diagrammes, etc.
- Pour rester rapide, chaque pack est découpé une fois (à la première tuile) en petits fichiers par case de 1° ou de 8°
  (`SHARED_DATA_DIR/cache/offline-world-communes/`). Une tuile ne lit que les cases qu'elle touche (quelques ms).
  Le découpage d'un pack de 0,9 Mo (Brésil) prend environ 0,6 s.
- L'adresse des tuiles porte `&w=<pays installés>` à partir du zoom 9 : après une installation, le navigateur ne garde
  pas l'ancienne tuile.
- Sur la Carte (fond « Hors ligne »), une petite boîte en haut à gauche montre :
  - la **source ↗ et la licence** de chaque pack visible ;
  - quand on regarde un pays non installé (zoom ≥ 5), la proposition « ⤓ Contours des communes de <pays> (≈ X Mo) » ;
    ✕ la fait disparaître pour ce pays ;
  - « 👪 Installer les pays de ma famille… » : la liste des pays où il y a des événements. Le pays est trouvé par les
    coordonnées du lieu (Natural Earth, livré), sinon par le pays écrit. **Rien n'est coché d'avance**, rien ne
    s'installe sans accord.
- Le pays sous le centre de la carte et les pays de la famille sont calculés **sur l'ordinateur**
  (`gp_owc_where`, `gp_owc_family`) : rien ne part sur Internet.
- En mode consultation, ni proposition ni bouton d'installation.

## Sources et licences (lues)

| Source | Licence | Lue où | Utilisée pour |
|---|---|---|---|
| OpenStreetMap, extraits Geofabrik (osmium garde `boundary=administrative` au niveau des communes, avec le code officiel lu dans les étiquettes) | ODbL 1.0, « © les contributeurs d'OpenStreetMap » | https://www.openstreetmap.org/copyright (page bloquée d'ici : texte connu et déjà cité par le lot A) ; https://download.geofabrik.de/ | DE, AT, IT, ES, PT, NL, PL, CZ, DK, SE, NO, FI, HU, MA |
| geoBoundaries gbOpen (dépôt wmgeolab/geoBoundaries) | Compilation CC BY 4.0 (fichier `LICENSE` du dépôt lu) ; **licence de chaque jeu relue dans ses métadonnées** : le script s'arrête si elle n'est pas dans la liste blanche (`OUVERTES` de `build.js`) | https://github.com/wmgeolab/geoBoundaries/blob/main/LICENSE ; https://www.geoboundaries.org/ | RO, GR, HR, BG, DZ, TN, CA, BR, AR, MX, AU, RU |

Licence de chaque jeu geoBoundaries (relue le 2026-12-03) : RO CC BY 4.0 (ANCPI) ; GR CC0 1.0 ; HR CC BY-SA 2.0
(OpenStreetMap ancien) ; BG domaine public ; DZ CC BY-SA 2.0 (OpenStreetMap ancien) ; TN ODbL 1.0 ; CA ODbL 1.0
(Statistique Canada) ; BR CC BY 3.0 IGO (IBGE, OCHA) ; AR CC BY 3.0 IGO (IGN, OCHA) ; MX CC BY 4.0 (Banque mondiale) ;
AU CC BY 4.0 (ABS) ; RU ODbL 1.0. La licence et la source de chaque pack sont écrites dans le pack, dans l'index et
dans le sommaire `telech-w-manifest.json`, et affichées sous la carte. Voir aussi `assets/data/geo/LICENCES.txt`, point 9.

## Lien seulement (pas de pack)

- Communes de l'UE et de l'AELE (LAU, Eurostat GISCO) : © EuroGeographics ; usage non commercial, pas de transfert à
  des tiers ; pages bloquées d'ici (403). Lien : https://ec.europa.eu/eurostat/web/gisco/geodata/statistical-units/local-administrative-units
- Royaume-Uni, Irlande : pas de découpage communal uniforme (paroisses civiles, townlands).
- Slovaquie, Slovénie : noms abîmés dans geoBoundaries (« Dobiina ») ; à refaire depuis OpenStreetMap.
- Tout jeu geoBoundaries à licence non ouverte (« Other - Direct Permission », « Other - Humanitarian »…).

## Taille des packs

De ≈ 0,02 Mo (Danemark, 98 communes) à ≈ 1,8 Mo (Allemagne, ≈ 10 800 Gemeinden) ; en général 0,05 à 1 Mo.
Les tailles des 12 pays geoBoundaries sont réelles (fabriqués ici) ; celles des 14 pays OpenStreetMap sont **estimées**
(`est: true`, ≈ 170 octets par commune) jusqu'au premier passage du workflow (Geofabrik n'est pas joignable d'ici).

## Lancer le workflow

GitHub → onglet **Actions** → **« Communes du monde »** → **Run workflow**, champ `pays` = `tout` (ou `DE,IT,ES`).
Aucun secret : seulement le jeton GitHub de l'atelier. Il dépose les packs dans la version `telech-w-communes`
(créée en pré-version si absente) et réenregistre `assets/data/geo/communes-monde.json` dans la branche.
Tant qu’il n’a pas tourné, un clic sur le bouton répond « 🏘 Communes · <pays> n’est pas encore en ligne. »

Fabriquer un pays à la main :
`bash scripts/communes-monde/sources.sh DE /tmp/src && NODE_PATH=<topojson> node scripts/communes-monde/build.js DE /tmp/src sortie`
(osmium-tool, jq, topojson-server 3.0.1, topojson-simplify 3.0.3, topojson-client 3.1.0).
