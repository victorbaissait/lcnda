# Téléchargements — 🚇 Métros, trams et gares du monde (lot U)

Fait le 2026-12-05. Un téléchargement **à la demande** : un pack par **ville** (métro, tram, trolleybus, funiculaire) et un
pack par **pays** (gares et haltes, ouvertes ou fermées, et les réseaux de tram d'autrefois). Rien n'est livré avec l'app
sauf un petit index (noms, poids, nombres).

## Fichiers

- Côté app : `assets/js/heritage-metros.js` (index, installation, retrait, lecture des packs, listes 🧰, fiche d'une station,
  « 🚇 Un vrai réseau… » du plan de métro, « près de chez l'ancêtre »), `assets/css/metros.css`,
  `assets/js/app-grands-packs.js` (nom « 🚇 Métro et tram · ville » / « Gares · pays », motif des packs `t[kluvw]-…`).
- Côté serveur : `lib/grands_packs.php`, `lib/grands_packs_route.php` (lot `u` → version GitHub `telech-u-metros`, packs
  `tu-metro_<pays>_<ville>` et `tu-gares_<pays>`). Rien de nouveau dans `api.php`, aucune table, aucun réglage `genealogie-*`.
- Index (petit, livré) : `assets/data/geo/metros-monde.json` (villes, pays, poids « ≈ X Mo », nombre de stations, de lignes).
  Lu seulement quand on ouvre une liste, la fenêtre des réseaux ou le plan de métro.
- Fabrication : `scripts/metros-monde/villes.json` (le catalogue : toutes les villes du monde qui ont un métro ou un tram en
  service, 19 pays, et le poids des extraits Geofabrik utilisés), `scripts/metros-monde/decouvrir-villes.js` (la liste des villes
  refaite depuis Wikidata, et le plus petit extrait Geofabrik qui contient le cercle de chaque ville), `scripts/metros-monde/sources.sh`
  (extrait OpenStreetMap + osmium ; « decoupe » : toutes les villes d'un extrait en une lecture), `scripts/metros-monde/wikidata.js`
  (Wikidata + Commons), `scripts/metros-monde/build.js` (le pack, le sommaire, l'index), `scripts/metros-monde/plan.js` (les lots de
  l'atelier, « déjà à jour ? », la réunion des sommaires), `scripts/metros-monde/lot.sh` (un lot), `.github/workflows/metros-monde.yml`.

## La liste des villes (decouvrir-villes.js)

- Wikidata (CC0), service officiel de requêtes, 3 à 6 requêtes en tout plus une petite requête « autour de » par réseau sans ville :
  les réseaux dont la nature (P31) est métro (Q5503 rapid transit, Q207842, Q25615850, Q113455515, Q115755619) ou tram (Q12162186
  réseau de tramway, Q844054 tram-train, Q2393012, Q11480750, Q30749148, Q1268865 métro léger, Q2140646 Stadtbahn, Q1425942 prémétro).
- Seulement ceux **en service** : pas de date de fin (P576, P3999, P730) ; état (P5817) « en service », « en service partiel »,
  « en reconstruction », « fermé pour un temps », ou pas d'état ; pas encore ouverts (P1619 dans le futur) laissés. Les réseaux fermés
  (plus d'un millier de trams d'autrefois) ne font pas de ville : ils restent dans les packs pays (« tramways d'autrefois »).
- La ville d'un réseau : son lieu P131 dont le nom est dans celui du réseau, sinon le plus peuplé ; une région (État, province,
  comté…) ne compte pas : alors la ville la plus peuplée à moins de 20 km de la position du réseau (P625), ou celle qui porte le nom du
  réseau dans le même pays. Une ville à moins de la moitié du rayon d'une plus grande (même pays) s'y ajoute. Une position du réseau
  qui n'est que celle de sa région recopiée (à moins d'1 km du point de son lieu P131 : le tram d'Aarhus porte le point du
  Jutland-Central, près de Silkeborg) n'est pas prise : le réseau est repris par le centre de ses stations (ci-dessous).
- Les réseaux encore sans ville sont repris, en quelques requêtes groupées : le centre de leurs stations (P16, P361, P1192, P81, ou
  les stations de leurs lignes) → la ville la plus peuplée à moins de 20 km, et le cercle va deux fois plus loin que ce centre (le
  tram de Tenerife : Santa Cruz et La Laguna) ; sinon la chaîne P131 vers le haut (un quartier → sa ville) ; sinon les lieux servis
  (P931) ou le lieu (P276) ; sinon la ville qui porte le nom du réseau, dans son pays (P17). Un réseau sans état (P5817) ouvert avant
  1950 est pris pour un réseau d'autrefois. Ceux qui restent sont nommés, avec la raison, à la fin du rapport. Le service Wikidata se
  limite parfois à une requête par minute (réponse 429) : le script attend alors une minute entre deux requêtes.
- Rayon : selon la population (6 à 30 km ; 10 km au moins avec un métro). Noms : français, et dans les 7 autres langues de l'app
  seulement s'ils diffèrent (`ns`). Continent (`k`) par pays (Russie et Turquie selon la longitude). `m` : métro et/ou tram.
- Stable : les villes déjà au catalogue gardent leur nom court (`p`), leur nom et leur centre ; une ville que Wikidata ne donne plus
  reste. Un nouveau nom court : 2 à 8 lettres a-z, unique.
- Extrait : l'index des extraits de Geofabrik (index-v1.json, avec leurs contours) ; le plus petit qui contient tout le cercle, sans
  jamais prendre plus de 4 fois le poids du plus petit qui contient le centre (sinon un extrait d'un continent entier pour une ville
  frontalière) : le cercle peut alors être un peu coupé à la frontière. Si Geofabrik refuse la connexion, la copie de cet index livrée
  dans le paquet Python pyrosm (PyPI) ; sinon les villes connues gardent leur extrait et les nouvelles attendent.

## L'atelier en lots

`quoi` = `decouvrir` (la liste refaite, enregistrée dans la branche), `nouvelles` (les villes sans pack, ou au pack d'une version de fabrication plus ancienne), `villes`, `pays`, `tout`, ou
une liste ; `decouvrir,nouvelles` enchaîne les deux. Option `forcer` : refaire même ce qui est à jour.
1. « plan » : les packs demandés groupés par extrait Geofabrik, répartis en lots de moins de ≈ 4 h prévues (200 s par ville,
   900 s par pays, le téléchargement et la lecture de chaque extrait selon son poids) ; refus si la version dépasse 1000 fichiers.
2. « lots » : une matrice, 4 lots à la fois au plus ; un extrait est téléchargé une fois par lot, filtré une fois (osmium
   tags-filter) puis découpé pour toutes ses villes en une lecture (osmium extract -c) et effacé ; un pack déjà déposé, fait de la
   même date OpenStreetMap (state.txt de Geofabrik, puis l'en-tête de l'extrait) et de la même version de fabrication (PACK_V de
   build.js), n'est pas refait ; une ville ratée est reprise une fois ; plus rien n'est commencé après 4 h 50.
3. « publier » : un seul travail dépose les packs de tous les lots, puis le sommaire réuni (jamais deux travaux qui écrivent le
   sommaire), et enregistre l'index (et la liste des villes après `decouvrir`) dans la branche : la liste de la branche telle
   qu'elle est à la fin (des villes ont pu y être ajoutées pendant le lancement), avec les extraits suivis et les villes nouvelles
   du lancement (`plan.js villes`), puis l'index refait sur cette liste.
- Traductions : `assets/i18n/src/metros.tsv` (8 langues).
- Essai : `tests/test-metros.js`, avec un réseau inventé (`tests/fixtures/metros/valombre-essai.osm`, Wikidata d'essai
  `wikidata-essai.json`, catalogue d'essai) passé par les vrais scripts (osmium compris).

## Lancer la fabrication (avec l'accord de l'utilisateur seulement)

Onglet « Actions » → « Métros, trams et gares du monde » → « Run workflow », champ **quoi** :
`villes` (toutes les villes), `pays` (tous les pays), `tout`, ou une liste : `paris,lyon,FR` (villes par leur nom court du
catalogue, pays par leur code). Un envoi qui touche seulement le fichier de l'atelier le fait connaître à GitHub sans rien
fabriquer. Le sommaire en ligne garde les packs déjà faits ; l'index est enregistré dans la branche à la fin.

## Ce qui part sur Internet

- Rien au démarrage, rien tant qu'on ne clique pas sur « ⤓ Télécharger le métro et le tram de <ville> (≈ X Mo) » ou
  « ⤓ Télécharger les gares de <pays> (≈ X Mo) ».
- Au clic : seul le nom du pack est demandé à la version GitHub du dépôt de LCNDA. Le pack est vérifié (taille, sha256,
  gzip lisible avec la clé `rows`), rangé dans `SHARED_DATA_DIR/grands-packs`, puis lu **sans Internet**, images comprises
  (vignettes gardées dans le pack). 🗑 le retire (avec ↶ Annuler).
- Mode consultation, invités du réseau local : pas de bouton, « Mode consultation : rien ne se télécharge. » ; les packs déjà
  installés restent lisibles.
- « Près de chez l'ancêtre » est calculé sur l'ordinateur (lieux de naissance et de décès, années) : rien ne part.

## Ce que l'on obtient

- Listes → 🧰 Données (thème 🚂 Routes, trains et bateaux), avec le moteur commun (critères, 📅 période, 📍 autour de…, 🗺, ⤓) :
  - « 🚇 Stations de métro, arrêts de tram et gares » : ville ou pays, sorte, lignes, ouverture, fermeture, ouverte ou fermée ;
  - « 🚇 Lignes de métro, de tram et de train » : une ligne par ligne (sa couleur), arrêts dans l'ordre ;
  - « 🚋 Tramways d'autrefois » : réseaux de tram (Wikidata) et voies disparues (OpenStreetMap), avec leurs années.
  Pas encore installé : « 📦 Installer » ouvre la fenêtre des villes et des pays. Installé : une barre « Installés : … ⤓ ».
- La fiche d'une station : sorte, ville, ouverture (ou celle de sa ligne, dite comme telle), fermeture, lignes et leurs
  couleurs, sorties de métro, photo avec son auteur et sa licence, sources ↗ (OpenStreetMap, Wikidata, Commons).
- Diagrammes, « 🚇 Plan de métro » : onglet « Partir des données » → « 🚇 Un vrai réseau (métro, tram) d'une ville téléchargée… » :
  on choisit la ville et les lignes ; les arrêts à leur vraie place (ou en plan simplifié), l'année d'ouverture sous chacun ;
  « Source : OpenStreetMap… ; Wikidata » en bas du dessin. Tout reste modifiable. **Toutes les branches** de chaque ligne
  (comme le 🗺 Plan du réseau) : la plus longue sous le nom de la ligne, chaque autre branche à partir de sa fourche sous
  « <numéro> → <terminus> » (même couleur, dans la légende), jamais un tronçon deux fois. « 🚧 Lignes et stations futures »
  (décoché au départ, « (en pointillé) ») montre les lignes en travaux / en projet, cochées : « 🚧 <ligne> (<année prévue>) »
  en pointillé (le pointillé suit l'épaisseur du trait), leurs stations seulement futures en rond creux avec « 🚧 en travaux ·
  ouverture prévue en … » au survol (colonne Note). Le dessin du plan de métro est dans `heritage-diagram-logigramme.js` (pas
  touché) : `heritage-metros.js` ajoute le pointillé à ce qu'il rend (`futDash`, marque « 🚧 » au début du nom de la ligne, ou de la
  note de l'arrêt). Les diagrammes déjà enregistrés se dessinent comme avant.
- La fiche d'une personne (🌍 Le monde autour) : « 🚇 Pendant sa vie, près de <lieu> : la gare de … (ouverte en 1857, à 0,4 km) »,
  et « Tout voir (N) ». Seulement ce qui était **déjà ouvert** pendant sa vie (date connue, sinon l'ouverture de sa ligne) et pas
  fermé avant sa naissance ; rayons : 2 km (métro, tram), 5 km (halte), 8 km (gare), 10 km (réseau de tram d'une ville).
- Pas encore fait : la partie « 👁 Ce que je vois » (photo-guide Métro / gares).

### Version de fabrication 2 (PACK_V 2, décembre 2026) — les packs déjà en ligne sont à refaire

- **Branches** : une ligne garde toutes ses variantes utiles (la plus longue, puis chaque route du route_master qui dessert un arrêt
  pas encore vu ; l'autre sens et les services partiels n'ajoutent rien) : `br` = les arrêts de chaque branche dans l'ordre
  (`stops` reste la plus longue, comme avant), `geo` = les voies de toutes les branches, chaque voie une seule fois (le tronc commun
  n'est pas dessiné deux fois). Avant : une seule route par ligne (la 13 de Paris sans Les Courtilles, la 7 sans Villejuif).
- **Arrêts remis en ordre** : un arrêt revu plus loin dans la relation (T1 de Paris : Noisy-le-Sec au début ET à la fin, d'où un trait
  de 14 km Asnières → Noisy-le-Sec) est gardé là où il fait le moins de détour ; le retour au premier arrêt seulement pour une vraie
  boucle (`roundtrip=yes` → `loop: true`). La visionneuse fait la même chose pour les vieux packs, et coupe un trait plus long que
  6 × la médiane de la ligne (au moins 3 km).
- **Trains de banlieue** (mode `train`, « Trains de banlieue / RER » dans le plan) : `route=train` de service `commuter` / `suburban`,
  ou d'un réseau connu (RER, Transilien, S-Bahn, S-tog, Cercanías, Rodalies, Overground, Elizabeth, Thameslink, Suburbane…),
  jamais `high_speed` / `long_distance` / `night` ; au moins 3 arrêts dans le carré de la ville ; tracé coupé au carré (+ 5 %).
  Couleur (`colour`) et numéro (`ref`) de la ligne. Leurs gares sont gardées (elles ont une ligne).
- **Lignes et stations futures** (`fut: {lines, rows}`, à part pour que les versions d'avant de l'app ne les montrent pas comme
  ouvertes) : routes `state=construction|proposed`, `construction:route=…`, `proposed:route=…` ; stations
  `construction:railway=station…`, `proposed:railway=…`, `railway=construction|proposed` + `construction=station…` ; Wikidata
  P5817 (en travaux Q12377751, en projet Q811683 / Q30108381) ou une ouverture P1619 à venir ; `state` = construction | proposed,
  `opened` = l'année prévue. Dans le plan : « 🚧 Lignes et stations futures » (caché au départ), en pointillé (tirets longs,
  courts ou points ; opacité réglable), stations creuses, l'année prévue au survol, groupe « En projet / en travaux » ; dans les
  listes : état « En travaux » / « En projet ». Jamais dans « près de chez l'ancêtre ».
- Poids : le tracé des trains de banlieue et leurs gares (et leurs images) en plus ; à mesurer à la première fabrication (Paris :
  5,9 Mo en PACK_V 1).

### Version de fabrication 3 (PACK_V 3, décembre 2026) — les packs de ville sont à refaire

- **Lignes futures faites seulement de voies** (`trackLines` de build.js) : le Grand Paris Express (lignes 15 à 18) n'a presque pas de
  relation `route` dans OpenStreetMap, seulement des voies `railway=construction` + `construction=subway|light_rail|tram|monorail`
  (ou `railway=proposed` + `proposed=…`, ou `construction:railway=…` / `proposed:railway=…` sans `railway`), souvent avec `name`,
  `ref`, `line`, `operator`. Avant : seules les stations futures étaient dans le pack (`fut.rows`), aucune ligne (`fut.lines` vide à
  Paris). Maintenant :
  - les voies réunies par nom (« Ligne 15 Sud », « Ligne 15 Est » : deux lignes), sinon par numéro (`ref`, `line` court, ou le numéro
    lu dans le nom) ; une voie sans nom ni numéro rejoint la ligne qu'elle touche (même nœud, même famille : métro / tram / train),
    sinon elle est laissée ; un groupe seulement numéroté rejoint le groupe nommé du même numéro ;
  - `construction=rail` seulement pour un train de banlieue (RER, Transilien, S-Bahn… dans `network` / `name` / `operator`) : jamais
    une LGV ni une voie de service (`service=*` : embranchement, atelier, voie de garage) ;
  - coupées au carré de la ville ; au moins 1 km dedans (sinon : raccordement, atelier…) ; les stations futures (`fut.rows`, y
    compris celles que seul Wikidata connaît) à moins de 300 m de la voie, d'une sorte qui va avec (pas un arrêt de tram sur une
    voie de métro), rangées le long de la voie ; au moins deux stations, ou 2 km de voie ;
  - `state` : construction ou proposed (le plus long l'emporte) ; `opened` : `opening_date` / `construction:end_date` des voies, sinon
    Wikidata (`wikidata=` de la voie → la date d'ouverture P1619 de la ligne), sinon la plus proche des années prévues de ses stations ;
    `colour` : celle des voies, sinon celle d'une ligne de même numéro ; `id` « w<la plus petite voie> », `osm` « way/… », `src: 'voies'` ;
  - une ligne future déjà connue par sa relation (même nom, ou au moins deux stations en commun) n'est **pas refaite** : elle prend
    seulement le tracé des voies s'il lui manquait.
  Les stations rattachées prennent la ligne (`lines`), et une station future rangée « gare » seulement sur des lignes de métro
  futures devient « métro ». La visionneuse n'a rien de nouveau à apprendre : ce sont des `fut.lines` comme les autres (🗺 Plan du
  réseau : cachées au départ, en pointillé, l'année au survol) ; une ligne future sans deux stations connues est dessinée par sa voie.
- `sources.sh` garde aussi les voies `construction:railway=` / `proposed:railway=subway|light_rail|tram|monorail|rail`
  (`railway=construction|proposed` l'était déjà).
- Les packs PACK_V 1 et 2 restent lisibles tels quels (sans ces lignes). `plan.js` : un pack fait d'une autre version n'est pas « à
  jour » (refait par `villes`, `tout` ou une liste) ; **« nouvelles » prend maintenant aussi les villes dont le pack déposé est d'une
  version plus ancienne** (`pv` < PACK_V, ou sans `pv`), en plus de celles sans pack.
- Pas vérifié sur un vrai extrait : l'essai est fait sur des voies inventées (`tests/fixtures/metros/fourches-essai.osm` : la 16
  « Mazaud – Lacombe – Durand – Valombre » en travaux, la 18 en projet avec son année par Wikidata, la voie « Ligne 15 Sud » d'une
  relation déjà là, et un raccordement court, une voie sans nom, une LGV, une ligne hors de la ville, tous laissés). Le vrai pack de
  Paris (PACK_V 2) n'a pas les voies : il faut la prochaine fabrication pour voir les lignes 15 à 18 (pas d'Overpass : seulement les
  extraits officiels).

### Les cartes des grandes listes (🧰 Données, 🗺 Carte)

Au-delà de 1 500 lignes, la carte ne place plus « les 1 500 premières » (dans l'ordre de la liste, souvent toutes au même bout du
monde) : un échantillon **réparti** sur toute la carte (une grille, chaque case à son tour), puis, dès qu'on zoome, les points de
**ce qu'on voit** arrivent tout seuls (jusqu'à 3 000, répartis s'il y en a plus ; une liste du serveur : les plus proches du centre).
Dézoomé ou « ⤢ Tout voir » : de nouveau toute la recherche. Même échantillon réparti pour la carte d'un widget de l'atelier et pour
« 🧰 Données de l'app » de la carte à dessiner.

## Sources et licences (lues)

| Source | Licence lue | Utilisée |
|---|---|---|
| OpenStreetMap (extraits Geofabrik) | ODbL 1.0, « © les contributeurs d'OpenStreetMap ». La page https://www.openstreetmap.org/copyright n'était **pas joignable** depuis la machine de construction (déc. 2026, refus du proxy) ; texte ODbL 1.0 lu dans `LICENCE.txt` de trainline-eu/stations ; licence déjà relevée pour les communes (LICENCES.txt, point 9). | oui |
| Wikidata, service de requêtes officiel | « All structured data … is released into the public domain under Creative Commons Zero » (Wikidata:Licensing, lue) | oui |
| Wikimedia Commons, API officielle | licence par image (Commons:Licensing lue : CC BY, CC BY-SA, CC0, domaine public « OK » ; NC, ND « Not OK ») ; le script ne garde que les licences libres et recopie auteur + licence | oui (vignettes 160 px) |
| Citylines | README : données « ouvertes », sans licence nommée (code MIT) ; conditions injoignables | lien seulement |
| Mobility Database (GTFS) | README : catalogue CC0 ; « Individual transit feeds are subject to the terms & conditions of their own respective data provider » | lien seulement |
| trainline-eu/stations | README + LICENCE.txt : ODbL ; construit en partie depuis OpenStreetMap | lien seulement (doublon d'OSM) |

Classes Wikidata : gare Q55488, halte Q55678, ancienne gare Q4663385, station de métro Q928830, de RER / S-Bahn Q1793804,
souterraine Q22808403, station de tramway Q2175765 ; réseaux : tramway Q12162186, tramway à chevaux Q832003. (Q5639, cité dans la
demande pour « tram systems », est en fait « trolleybus » : pas pris.) Propriétés : P625, P1619, P3999, P571, P576, P18, P81,
P131, P11693 (nœud OpenStreetMap), P17.

## Ce qui n'a pas pu être vérifié ici

- Les chemins des extraits Geofabrik du catalogue (download.geofabrik.de injoignable d'ici) : choisis avec la copie de l'index de
  Geofabrik du paquet pyrosm (contours et poids du 2026-11-20) ; un chemin faux fait seulement rater ce pack (« raté » dans le
  résumé du lot), les autres continuent ; « decouvrir » les refait avec l'index du jour.
- La forme des réponses de l'API de Commons (limite de requêtes atteinte pendant l'essai) : écrite d'après sa documentation.
- La taille réelle des packs : l'index livré dit 0 (« pas encore fabriqué ») jusqu'à la première fabrication.
