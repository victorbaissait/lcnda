<p align="center"><img src="electron/build/icon.png" width="128" alt="Icône LCNDA : deux parents reliés à leur enfant"></p>

# LCNDA — Le Carnet numérique des ancêtres

Une application de généalogie **locale, gratuite et open source** pour travailler son histoire familiale :
personnes, familles, événements, actes, photos, archives, enquêtes et cartes.

- **Vos données restent chez vous.** Tout est enregistré sur votre ordinateur, dans une base SQLite. Aucun compte,
  aucun serveur, aucun envoi.
- **Une vraie application de bureau** pour macOS, Windows et Linux, sans rien à installer à côté.
- **Des sauvegardes automatiques** avant chaque mise à jour de la structure de la base.

> Pensé et designé par **Victor Baissait**. Codé par **Codex (ChatGPT)** et **Claude**, sous la supervision de
> Victor Baissait.

## Télécharger

Les installateurs sont publiés dans la page **Releases** de ce dépôt :

| Système | Fichier | Minimum |
|---|---|---|
| macOS (Apple Silicon ou Intel) | `LCNDA-…-mac-arm64.dmg` / `…-mac-x64.dmg` | macOS 13 Ventura |
| Windows (PC x64, et Windows 11 ARM) | `LCNDA-…-windows-x64.exe` | Windows 10 |
| Windows, version portable (clé USB, sans installation) | `LCNDA-…-windows-x64-portable.exe` | Windows 10 |
| Linux (x64 ou ARM) | `LCNDA-…-linux-….AppImage` ou `.deb` | distribution récente |

Les versions actuelles ne sont pas encore signées. Au premier lancement, macOS refuse d'ouvrir l'app : fermer le message (sans
choisir la corbeille), puis *Réglages Système → Confidentialité et sécurité → Ouvrir quand même*. Windows affiche « Windows a
protégé votre ordinateur » : *Informations complémentaires → Exécuter quand même*.

**Version portable (Windows)** : un seul `.exe`, rien à installer. Posé sur une clé USB avec, à côté, un fichier
`portable.txt` (ou un dossier vide `LCNDA-donnees`), il range toutes les données (base, médias, réglages) dans
`LCNDA-donnees`, sur la clé. Sans ce fichier, ou si la clé est en lecture seule, les données vont dans le dossier habituel
de l'ordinateur et l'app le dit (Réglages → 🕊 Transmettre ma généalogie → « 💾 Préparer une clé USB »). Elle démarre un peu
plus lentement (elle se décompresse à chaque lancement) ; elle embarque le même PHP et le même composant Microsoft Visual C++
que l'installateur (proposé au lancement s'il manque, droits d'administrateur nécessaires). Mac et Linux : copier le `.app` ou
l'`.AppImage` sur la clé, avec le même `portable.txt`.

**PDF/A pour l'archivage** : dans la fenêtre « Imprimer » de l'app de bureau, « 🗄 PDF/A pour l'archivage » reprend le PDF
balisé de Chromium (`electron/pdfa.js`) pour viser PDF/A-2b : métadonnées XMP `pdfaid:part=2`/`conformance=B` identiques
au dictionnaire d'informations, OutputIntent sRGB (profil ICC fabriqué par l'app, sans fichier d'un tiers), `/ID`, ni
JavaScript ni action interdite ni fichier joint, annotations imprimables ; polices intégrées par Chromium (celles de l'app
sont sous licence SIL OFL). L'app vérifie ensuite le fichier elle-même (« vérifié par l'app, pas par un validateur
officiel ») ; `tests/test-pdfa.js` le fait aussi valider par veraPDF quand il est disponible (`LCNDA_VERAPDF_CP`).

## GEDCOM : échanger son arbre avec les autres logiciels

LCNDA lit et écrit le **GEDCOM 5.5.1** (le plus répandu) et le **GEDCOM 7.0** (le plus récent), en UTF-8.
*Réglages → Export → Export GEDCOM configurable* pour exporter ; *Importer un arbre* pour importer.

**Ce que l'export écrit** (5.5.1 et 7.0) :

- personnes (`INDI`) et familles (`FAM`), enfants avec adoption ou accueil (`PEDI`, `_FREL` / `_MREL`), personne de
  départ (Sosa 1, `_ROOT`) ;
- noms : prénoms et nom (`GIVN`, `SURN`, `NPFX`, `NSFX`), surnom (`NICK`), variantes et nom d'épouse (`NAME` + `TYPE`) ;
  sexe ; numéro de fiche (`REFN`) ; identifiant (`UID` en 7, `_UID` en 5.5.1) ; Wikidata et FamilySearch (`EXID` en 7) ;
  date de dernière modification (`CHAN`) ;
- tous les événements et faits : les types connus de la norme avec leur balise, les autres en `EVEN` + `TYPE` (le nom du
  type), métier, résidence, nationalité, description physique ; cause, adresse, autorité ;
- dates : exactes, approximatives (`ABT`, `EST`, `CAL`), avant / après, intervalles (`BET … AND`, `FROM … TO`),
  calendrier républicain (`@#DFRENCH R@` en 5.5.1, `FRENCH_R` en 7), julien (avec double année), heure (`TIME`, en 7),
  et la date en clair quand elle ne se convertit pas (`(texte)` ; en 7 : `PHRASE`) ;
- lieux découpés (commune, département, région, pays, lieu-dit) avec leurs coordonnées (`MAP` / `LATI` / `LONG`), leurs
  autres noms et leur description ;
- notes, sources (`SOUR`) avec dépôt d'archives (`REPO`) et cote (`CALN`), citations (`PAGE`, qualité `QUAY`) ;
- médias (`OBJE` / `FILE` avec `FORM`, photo principale), transcription des documents ; le paquet **GedZip** (.gdz,
  GEDCOM 7 + fichiers des médias) se fait depuis *⤓ Vers d'autres logiciels et sites* ;
- témoins, parrains, marraines d'un événement et relations entre personnes (`ASSO` + `RELA` en 5.5.1, `ROLE` + `PHRASE`
  en 7 ; une relation avec un nom sans fiche : `ASSO @VOID@` en 7, une note en 5.5.1) ;
- fiche confidentielle (`RESN`), étiquettes, animaux.

**Ce qui n'a pas d'équivalent dans la norme** est écrit dans des balises propres à LCNDA, commençant par `_` et déclarées
dans l'en-tête en GEDCOM 7 (`HEAD.SCHMA`) : `_LCNDA` (en JSON : statut vivant ou décédé, taille, yeux, « Mort pour la
France », date alternative et confiance d'un événement, nom ancien du lieu, code GeoNames, série d'archives, détail d'une
citation…), `_TITL`, `_CAL`, `_LABEL`, `_COLR`, `_KIND`, `_PET`, `_MIDN`, `_SIGN`, `_PRIM`, `_ALTN`, `_TYPE`, `_DATE`,
`_QUAL`, `_WWW`, `_ROOT`. Les autres logiciels les ignorent ; LCNDA les relit : un fichier exporté puis réimporté dans
LCNDA revient avec les mêmes données (seules les dates de modification sont celles du nouvel import). Les exports « Pour Geneanet » et « Pour Ancestry » n'en écrivent aucune.

**Vie privée** : un événement confidentiel n'est jamais exporté. « Inclure les personnes vivantes » décoché les laisse de
côté ; « Pour partager » (ou le mode confidentialité) remplace les vivants et les fiches confidentielles par « Personne
vivante » / « Fiche confidentielle » (sexe et liens familiaux seulement), ou les retire du fichier.

**L'import** lit les fichiers de presque tous les logiciels (Hérédis, Geneanet, Ancestry, MyHeritage, FamilySearch,
Gramps, RootsMagic, Legacy, Family Historian, Ancestris, webtrees…), en UTF-8, UTF-16, ANSEL, Windows, Mac ou MS-DOS,
même abîmés (lignes coupées, niveaux qui sautent, identifiants en double, boucles).

**Les rapports** (🔎) disent ce qui s'est passé, et se téléchargent en .txt :

- **avant ou après un export** (« 🔎 Vérifier avant d'exporter ») : le fichier est fabriqué, puis relu par l'import
  pour de faux (rien n'est écrit dans la base). Pour chaque sorte (personnes, familles, liens parent-enfant, événements,
  lieux, notes, sources, citations, dépôts, médias, autres noms, témoins et relations) : le nombre dans LCNDA, écrit,
  dans le fichier et relu, avec les écarts signalés ; la forme du fichier est contrôlée (UTF-8, niveaux, lignes de 255
  caractères au plus en 5.5.1). **« Ce qui est perdu »** liste, avec des nombres et des exemples, ce que la version
  choisie ne porte pas, ce que la confidentialité masque, ce que tes cases laissent de côté, et les outils de LCNDA qui
  ne vont pas dans un GEDCOM (relevés de recensement, enquêtes, journal de recherche, biographies…) ;
- **après un import** : le nombre de chaque sorte dans le fichier et repris, et **« Ce qui n'a pas été repris »** : les
  balises et enregistrements que LCNDA ne lit pas (par exemple `INDI › BIRT › AGE`, `RESI › ADDR › CITY`, un
  enregistrement `_PLAC`), avec leurs numéros de ligne et un exemple.

**Ce qui reste perdu**, et pourquoi : ce que la norme ne connaît pas et qu'aucun autre logiciel ne lirait (notes posées
sur un lieu ou une enquête, médias rattachés à rien, recensements, enquêtes, journal, cartes, ateliers… : garde pour eux
la sauvegarde complète) ; à l'import, l'âge noté sur un événement (`AGE`), l'adresse découpée (`ADR1`, `CITY`…), les
ordonnances LDS, les dates de modification (`CHAN`) et numéros internes d'autres logiciels.

## Licence

Le code de LCNDA est distribué sous licence **GNU Affero General Public License v3.0 ou ultérieure**
(AGPL-3.0-or-later). Texte complet : [LICENSE](LICENSE).

**En langage simple, vous pouvez :**
- utiliser LCNDA librement, pour vous, votre famille, une association ;
- étudier et modifier son code ;
- le redistribuer, modifié ou non.

**En échange :**
- toute version modifiée que vous distribuez doit rester sous la même licence, avec son code source ;
- si vous faites utiliser une version modifiée **par internet** (un site, un service en ligne), vous devez aussi
  donner accès à son code source à ses utilisateurs — c'est ce qu'ajoute l'AGPL à la GPL ;
- conservez les mentions de licence et les crédits des auteurs.

**Pourquoi l'AGPL ?** LCNDA est, au fond, une application web (PHP + une page). Sans la clause réseau de l'AGPL,
n'importe qui pourrait en faire un service en ligne payant et fermé sans partager ses améliorations. L'AGPL garantit
que LCNDA reste un bien commun.

LCNDA est fourni **sans aucune garantie** (articles 15 et 16 de la licence) : faites des sauvegardes.

## Composants tiers

Ces composants gardent leur propre licence :

| Composant | Rôle | Licence |
|---|---|---|
| [Electron](https://www.electronjs.org) | fenêtre de l'application (inclut Chromium et Node.js) | MIT (+ licences Chromium, fournies avec l'application) |
| [PHP](https://www.php.net) | moteur de l'application | PHP License 3.01 |
| [static-php-cli](https://github.com/crazywhalecc/static-php-cli) | fabrique le PHP embarqué pour macOS et Linux (recette : `scripts/php-embarque/`) | MIT (bibliothèques incluses sous leurs licences, livrées à côté dans `php/LICENCES`) |
| [SQLite](https://sqlite.org) | base de données | domaine public |
| [three.js](https://threejs.org) r162 | graphiques en 3D | MIT |
| [zip.js](https://github.com/gildas-lormeau/zip.js) 2.7.62 | 🗜 Compresser : ZIP avec mot de passe AES-256 et niveaux, lecture des ZIP chiffrés (`assets/vendor/zipjs`, chargé à la demande) | BSD-3-Clause |
| [libarchive.js](https://github.com/nika-begiashvili/libarchivejs) 2.0.2 ([libarchive](https://libarchive.org) en WebAssembly) | 🗜 Compresser : TAR (.bz2, .xz, .lz, .lzma, .Z), CPIO, AR, SHAR, ISO, WARC ; ouvrir RAR, CAB, LHA, DEB, RPM, XAR… (`assets/vendor/libarchive`, à la demande, une petite correction notée dans son README.txt) | MIT (libarchive : BSD-2-Clause) |
| [7z-wasm](https://github.com/use-strict/7z-wasm) 1.2.0 ([7-Zip](https://www.7-zip.org) 24.09 en WebAssembly, sans RAR) | 🗜 Compresser : 7z avec mot de passe, noms chiffrés, archives en parties ; ouvrir DMG, WIM, ARJ (`assets/vendor/7z-wasm`, à la demande) | LGPL-2.1 (recompilé sans le code RAR, qui n’est pas libre ; voir son README) |
| [msgreader](https://github.com/HiraokaHyperTools/msgreader) 1.29.0 | 📧 Ranger un mail reçu : lire un mail d’Outlook (.msg) (`assets/vendor/msgreader`, à la demande ; sans iconv-lite ni lecteur RTF) | Apache-2.0 |
| [pdf.js](https://github.com/mozilla/pdf.js) (pdfjs-dist 4.10.38) | 📄 Éditeur de PDF ; « 🌐 Mon site web » : les pages d’un PDF dessinées pour le bloc « Document PDF » (`assets/vendor/pdfjs`, à la demande) | Apache-2.0 |
| [exifr](https://github.com/MikeKovarik/exifr) 7.1.3 | ℹ️ Infos du fichier : lire toutes les infos cachées d’une image — EXIF, GPS, IPTC, XMP, ICC, JFIF, textes PNG, vignette — dans JPEG, PNG, TIFF, HEIC, AVIF (WebP et GIF découpés par l’app) (`assets/vendor/exifr`, à la demande) | MIT |
| [zstd-wasm](https://github.com/bokuweb/zstd-wasm) 0.0.27 et [fzstd](https://github.com/101arrowz/fzstd) 0.1.1 | 🗜 Compresser : .tar.zst / .zst (`assets/vendor/zstd`, à la demande) | MIT (Zstandard : BSD) |
| [lz4js](https://github.com/Benzinga/lz4js) 0.2.0 | 🗜 Compresser : .tar.lz4 / .lz4 (`assets/vendor/lz4js`, à la demande) | ISC |
| [CodeMirror](https://codemirror.net) 6 (view 6.44.3, state 6.7.6…, Lezer) | éditeur de code de « 🌐 Mon site web » (`assets/vendor/codemirror`, à la demande ; versions et commande de fabrication dans son README.txt) | MIT |
| [Mermaid](https://mermaid.js.org) 13.0.0 | bloc « 📈 Diagramme en code » : schémas écrits en texte (`assets/vendor/mermaid`, à la demande, figés en SVG) | MIT |
| [Vega](https://vega.github.io/vega/) 6.4.3, [Vega-Lite](https://vega.github.io/vega-lite/) 6.5.0 et vega-interpreter 2.3.3 | bloc « 📈 Diagramme en code » : graphiques de chiffres (`assets/vendor/vega`, à la demande, figés en SVG ; dessinés sans eval) | BSD-3-Clause |
| [Viz.js](https://github.com/mdaines/viz-js) 3.32.0 ([Graphviz](https://graphviz.org) en WebAssembly) | bloc « 📈 Diagramme en code » : langage DOT (`assets/vendor/viz`, à la demande, figé en SVG) | MIT (Graphviz : EPL-2.0 ; Expat : MIT) |
| [an-array-of-french-words](https://github.com/words/an-array-of-french-words) 2.0.0 (© 2016 Zeke Sikelianos, d'après la liste de mots de Letterpress) | dictionnaire général du français des corrections proposées : un mot juste n'est jamais remplacé (`assets/dico/fr-mots.txt.gz`, fabriqué par `scripts/build-dico-fr.js`, licence recopiée dans le fichier) | MIT |
| [bip39](https://www.npmjs.com/package/bip39) 3.1.0 (© 2014 Wei Lu et Daniel Cousens) | 🔒 Mot de passe de secours des carnets confidentiels : les mots de « 🎲 Propose-moi 5 mots », tirés au sort sur l’ordinateur (`assets/data/mots-secours.json`) | ISC |
| Dictionnaires [Hunspell](https://hunspell.github.io) livrés avec Electron (français : Dicollecte / Grammalecte ; anglais : SCOWL ; allemand : igerman98 ; espagnol : RLA-ES ; italien, néerlandais : OpenTaal ; polonais : sjp.pl ; portugais : Projecto Natura) | correcteur d'orthographe de l'app de bureau (`electron/dictionaries`, non modifiés) ; les mots de 3, 4 et 5 lettres des jeux « Échelle de mots » et « Acte déchiré » (`assets/js/app-jeu-trad6-moteur-b.js`, liste tirée de ces dictionnaires, sans noms propres) | une licence libre par langue (MPL 2.0, GPL, LGPL, BSD, SCOWL…) : [electron/dictionaries/LICENCE.txt](electron/dictionaries/LICENCE.txt) |
| [GeoNames](https://www.geonames.org) (FR.zip, cities1000) | communes, lieux-dits et villes du monde (`data/reference/`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Contours des communes (IGN Admin Express, via [france-geojson](https://github.com/gregoiredavid/france-geojson)) | battues, cartes (`data/reference/geo-fr`) | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| Communes de Belgique 2025 (IGN-NGI, via [ODWB](https://www.odwb.be/)) | battues (`data/reference/geo-be`) | Licence ouverte IGN-NGI (mention de la source) |
| Communes de Suisse et du Liechtenstein (swissBOUNDARIES3D, [swisstopo](https://www.swisstopo.admin.ch/)) | battues (`geo-ch`, `geo-li`) | Opendata BY (mention « © swisstopo ») |
| Communes du Luxembourg (cadastre, [data.public.lu](https://data.public.lu/)) | battues (`geo-lu`) | CC0 |
| Communes d'Allemagne (VG250, © [GeoBasis-DE / BKG](https://gdz.bkg.bund.de/)) | battues (`geo-de`) | [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) |
| Communes d'Italie (confini amministrativi, © [ISTAT](https://www.istat.it/)) | battues (`geo-it`) | CC BY 4.0 |
| Communes d'Autriche (© [Statistik Austria](https://data.statistik.gv.at/)) | battues (`geo-at`) | CC BY 4.0 |
| Communes d'Espagne (recintos municipales, © [IGN / CNIG](https://www.ign.es/)) | battues (`geo-es`) | CC BY 4.0 |
| Communes d'outre-mer (IGN Admin Express, via france-geojson) | battues (`geo-om`) | Licence Ouverte 2.0 |
| Communes de Tchéquie (RÚIAN, © [ČÚZK](https://cuzk.gov.cz/)) | battues (`geo-cz`) | CC BY 4.0 |
| Communes de Slovaquie (ZBGIS, © [ÚGKK SR](https://www.geoportal.sk/)) | battues (`geo-sk`) | CC BY 4.0 |
| Communes de Pologne (PRG, © [GUGiK](https://www.geoportal.gov.pl/)) | battues (`geo-pl`) | données libres, tout usage |
| Communes des Pays-Bas (Bestuurlijke Gebieden, © [Kadaster / PDOK](https://www.pdok.nl/)) | battues (`geo-nl`) | CC BY 4.0 |
| Communes de Slovénie (RPE, © [GURS](https://www.e-prostor.gov.si/)) | battues (`geo-si`) | CC BY 4.0 |
| Communes de Hongrie (MKH, © [Lechner Tudásközpont](https://lechnerkozpont.hu/)) | battues (`geo-hu`) | libre accès et usage |
| Municipalités du Québec (SDA, © [Gouvernement du Québec](https://www.donneesquebec.ca/)) | battues (`geo-qc`) | CC BY 4.0 |
| Comtés des États-Unis ([U.S. Census Bureau](https://www.census.gov/), Cartographic Boundary Files) | battues (`geo-us`) | domaine public |
| Paroisses d'Angleterre et du pays de Galles (© [ONS](https://geoportal.statistics.gov.uk/), contient des données OS © Crown copyright) et paroisses civiles d'Écosse (© [National Records of Scotland](https://www.nrscotland.gov.uk/)) | battues (`geo-gb`) | [Open Government Licence v3](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| Paroisses civiles d'Irlande (© [Tailte Éireann](https://tailte.ie/)) | battues (`geo-ie`) | CC BY 4.0 |
| Communes de Finlande (© [Statistics Finland](https://stat.fi/)) | battues (`geo-fi`) | CC BY 4.0 |
| Collectivités locales d'Australie (© [Australian Bureau of Statistics](https://www.abs.gov.au/)) | battues (`geo-au`) | CC BY 4.0 |
| Communes des autres pays : Portugal, Croatie, Bosnie-Herzégovine, micro-États, pays baltes et nordiques, Balkans, Roumanie, Bulgarie, Grèce, Turquie, Caucase, Ukraine, Biélorussie, Maghreb, Liban, Jordanie, reste du Canada, Mexique, Amérique centrale, Nouvelle-Zélande, Nouvelle-Calédonie, Polynésie, Wallis-et-Futuna (© les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), récupérées par `scripts/fetch-osm-boundaries.php`) | battues (`geo-<code du pays>`) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) : ces fichiers restent sous ODbL |
| Communes d'une partie de l'Afrique, de Taïwan, des Caraïbes et du Pacifique, et contours des petits territoires ([geoBoundaries](https://www.geoboundaries.org), d'après gouvernements, OCHA, Banque mondiale, GRID3… ; récupérées par `scripts/fetch-geoboundaries.php`) | battues (`geo-<code du pays>`) | licences ouvertes, indiquées dans la table `reference_info` de chaque fichier (domaine public, CC BY, CC BY IGO, ODbL ; CC BY-SA pour le Togo et Taïwan) |
| Inventaires d'archives [départementales](https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives) et [communales](https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-communales-sur-francearchives) sur FranceArchives (data.gouv.fr) | « 📚 Regarde là » : 59 449 inventaires cherchables, 87 départements (`assets/data/ri-inventaires.json.gz`) | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |

**Données réservées à un usage non commercial.** Quatre fonds livrés avec l'application ne peuvent pas servir à un usage
commercial. LCNDA est gratuite, donc c'est permis ici ; mais qui voudrait vendre l'application, ou une version modifiée,
devrait d'abord les retirer ou demander l'accord de leurs auteurs. Le texte complet est aussi dans l'app :
« 📜 Crédits et licences ».

| Données | Fichiers | Licence |
|---|---|---|
| Frontières des pays de 1816 à 2019 ([CShapes 2.0 et CShapes-Europe](https://icr.ethz.ch/data/cshapes/), ETH Zürich) | `assets/data/monde-frontieres.json.gz` | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr) |
| Parlers de France (Atlas sonore des langues régionales de France, CNRS, LISN, Université Paris-Saclay) | `assets/data/pm-parlers.json` | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr) |
| Températures par pays ([Berkeley Earth](https://berkeleyearth.org/data/)) | `assets/data/tq-climat.json` | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.fr) |
| Régions d'Europe, provinces de Belgique, cantons suisses (NUTS, © EuroGeographics pour les limites administratives, [Eurostat GISCO](https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units)) | `eu-nuts*`, `be-provinces`, `be-regions`, `ch-cantons` et `ch-regions` dans `assets/data/geo/` | conditions d'Eurostat : source à citer, usage non commercial pour certaines limites |

Les fonds de carte (OpenStreetMap, CARTO, OpenTopoMap, IGN, Esri…) sont chargés depuis internet, uniquement quand
vous affichez une carte, et restent soumis aux conditions de leurs fournisseurs.

La fiche d'une espèce animale (🧰 Données → « 🐾 Espèces animales ») est remplie à la demande depuis Wikidata (CC0),
Wikipédia (CC BY-SA 4.0), Wikimedia Commons (seulement CC0, domaine public, CC BY, CC BY-SA, avec auteur et licence) et GBIF
(classification CC BY 4.0, observations CC0 et CC BY 4.0 seulement) : voir [docs/especes-animales.md](docs/especes-animales.md).

La météo d’autrefois (paquets à télécharger, seulement si vous le demandez) vient de Météo-France (Licence Ouverte 2.0),
de l’IRM / KMI et de MétéoSuisse (CC BY 4.0), de MeteoLux (CC0), de GHCN-Daily (NOAA), de 20CRv3 (NOAA / DOE, CC BY 4.0) et
d’ERA5 (Copernicus, CC BY 4.0), lu en partie dans la copie libre du NCAR ([doi:10.5065/BH6N-5N20](https://doi.org/10.5065/BH6N-5N20)) ;
le détail et les mentions sont dans l’app, « À propos des données » de la météo.

L’alerte chaleur et gel des animaux demande les prévisions à [MET Norway](https://api.met.no/) (NLOD 2.0 et CC BY 4.0),
seulement quand vous cliquez : la position du lieu choisi, arrondie à environ 1 km, et rien d’autre.

## Pour les développeurs

Prérequis : [Node.js](https://nodejs.org) 22.12 ou plus récent.

```bash
npm install            # installe Electron et les outils de fabrication
npm run fetch:php      # télécharge et vérifie (sha256) le PHP embarqué de votre système
npm run test:php       # 21 vérifications : serveur, sécurité, relais multi-PHP
npm run test:migrations  # 8 vérifications : mises à jour de la base, sauvegardes
npm start              # lance l'application
npm run dist:mac-arm64 # fabrique l'installateur (voir aussi dist:mac, dist:win, dist:linux)
```

Organisation : `index.php`, `api.php`, `upload.php`, `router.php` et `lib/` (application PHP) ;
`assets/` (interface) ; `electron/` (fenêtre, pilotage de PHP, fabrication) ; `lib/migrations.php` (structure de la
base, numérotée) ; `tests/`.

**Données personnelles :** le dépôt ne contient et ne doit contenir aucune base, aucun média, aucune sauvegarde
(`.gitignore`). La fabrication des installateurs s'arrête d'elle-même si elle en trouve (garde-fou dans
`electron/build/hooks.js`).
