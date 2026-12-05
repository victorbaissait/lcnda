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
- Fabrication : `scripts/metros-monde/villes.json` (le catalogue : 69 villes, 19 pays), `scripts/metros-monde/sources.sh`
  (extrait OpenStreetMap + osmium), `scripts/metros-monde/wikidata.js` (Wikidata + Commons), `scripts/metros-monde/build.js`
  (le pack, le sommaire, l'index), `.github/workflows/metros-monde.yml`.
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
  « Source : OpenStreetMap… ; Wikidata » en bas du dessin. Tout reste modifiable.
- La fiche d'une personne (🌍 Le monde autour) : « 🚇 Pendant sa vie, près de <lieu> : la gare de … (ouverte en 1857, à 0,4 km) »,
  et « Tout voir (N) ». Seulement ce qui était **déjà ouvert** pendant sa vie (date connue, sinon l'ouverture de sa ligne) et pas
  fermé avant sa naissance ; rayons : 2 km (métro, tram), 5 km (halte), 8 km (gare), 10 km (réseau de tram d'une ville).
- Pas encore fait : la partie « 👁 Ce que je vois » (photo-guide Métro / gares).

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

- Les chemins des extraits Geofabrik du catalogue (download.geofabrik.de injoignable d'ici) : un chemin faux fait seulement
  rater ce pack (« pack raté » dans le journal), les autres continuent.
- La forme des réponses de l'API de Commons (limite de requêtes atteinte pendant l'essai) : écrite d'après sa documentation.
- La taille réelle des packs : l'index livré dit 0 (« pas encore fabriqué ») jusqu'à la première fabrication.
