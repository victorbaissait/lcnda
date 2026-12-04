# 🐾🌱 Espèces animales et plantes — sources et licences

Lu et vérifié le 4 décembre 2026. La fiche d'une espèce (🧰 Données → 🌾 Champs, bêtes et plantes → « 🐾 Espèces animales », ou le
bouton « 🐾 L'espèce » de la fiche d'un animal) est remplie **en ligne, à la demande**, puis gardée sur l'ordinateur
(`<données>/cache/especes-animales/` : une fiche par espèce, les vignettes dans `img/`). Livrés avec l'app : les noms seulement (le
petit catalogue et le catalogue du monde, ci-dessous).

## Fichiers

| Rôle | Fichier |
|---|---|
| Serveur (recherche, fiche, carte, vignettes, espèce d'un animal) | `lib/especes_animales.php` (routes `esp_*` dans `api.php`) |
| Écran (fenêtre, fiche, bouton des animaux, carte « lien » des Données) | `assets/js/heritage-especes-animales.js` |
| Style | `assets/css/especes-animales.css` |
| Textes traduits | `assets/i18n/src/especes-animales.tsv` |
| Essai (sans Internet : réponses écrites dans le format des API) | `tests/test-especes-animales.js` |
| 📚 Catalogue livré (181 animaux dont 49 races, 199 plantes dont 22 variétés ; Wikidata, CC0) | `lib/especes-catalogue.json`, refait par `scripts/especes/catalogue.py` (`--check` : relire sans écrire) |
| 📦 Pack facultatif « photos et aires de répartition » (lecture, dépliage, vignettes `esp_pimg`) | `lib/especes_pack.php` |
| 🌱 Plantes de la famille (table `plant_links`, `esp_plants_ensure`) | `lib/especes_plantes.php` |
| Fabrication du pack (GitHub Actions, à la main) | `scripts/especes/build_pack.py`, `.github/workflows/especes-packs.yml` |
| Textes traduits (plantes, catalogue, pack) | `assets/i18n/src/especes-plantes.tsv` |
| Essai plantes + catalogue + pack (petit pack factice écrit par l'essai) | `tests/test-especes-plantes.js` |
| 🌍 Catalogue du monde (Wikidata, CC0) : fichier, lecture, fabrication, essai | `assets/data/especes-monde.json.gz`, `lib/especes_monde.php`, `scripts/especes/catalogue-monde.py`, `.github/workflows/especes-catalogue.yml`, `tests/test-especes-monde.js` |

L'espèce choisie pour un animal est rangée dans sa fiche (`pets.data_json` : `taxon_qid`, `taxon_label` — `lib/pets.php`). Les
plantes reliées vont dans la table `plant_links` (id, qid, label, la, person_id, place_id, house_id, garden, since, note), créée à
la demande par `esp_plants_ensure` : pas de migration numérotée. Aucun nouveau réglage `genealogie-*`.

## Catalogue, plantes, pack

- **Catalogue** : la fenêtre (🐾 ou 🌱) montre d'abord le catalogue livré, par catégorie (puces), sans Internet ; une recherche tapée
  cherche dans le catalogue puis (si permis) sur Wikidata. Chaque entrée : numéro Wikidata, nom français, nom latin, catégorie.
- **Plantes** : « 🌱 Relier cette plante… » (fiche d'une plante), « Relier une plante » (⋯ de la fiche d'une personne), bloc
  « 🌱 Plantes » de la fiche (caché s'il est vide), onglet « Plantes de la famille ». Une plante se relie à une personne, un lieu, une
  maison de famille et/ou un jardin (texte libre). Enregistrer / retirer : toast « ↶ Annuler » (pas de confirmation).
- **Sans le pack** : fiche courte (nom, nom latin, catégorie) et liens ↗ (Wikidata, Wikipédia, GBIF, iNaturalist, UICN, Commons) ;
  en ligne, la fiche complète comme avant.
- **Avec le pack** (`tv-especes_animaux`, `tv-especes_plantes` : 📦 grands packs, lot V, version GitHub `telech-v-donnees`) : une
  photo et la carte de répartition (vignettes 320 px WebP) avec auteur, licence ↗ et page Commons ↗, et les observations GBIF
  (regroupées par degré) sans rien demander. Le pack est déplié dans `<données>/cache/especes-animales/pack-<sorte>/` ; une image
  dont le nom ou le contenu (octets de tête) n'est pas une vraie WebP/PNG/JPEG n'est pas rangée.
- **Mode consultation** : rien ne part, rien ne s'écrit ; pas de « Relier » ni d'« Installer » ; ce qui est installé reste visible.

## 🌍 Le catalogue des espèces du monde

En plus du petit catalogue écrit à la main (inchangé : mêmes numéros, mêmes catégories), l'app livre un **catalogue du monde**
(`assets/data/especes-monde.json.gz`, 2,3 Mo) : 62 820 entrées (fabriqué le 4 décembre 2026 : 3 338 mammifères, 9 800 oiseaux, 7 658 reptiles, 6 232 amphibiens, 4 149 poissons, 4 577 insectes, 2 674 araignées et acariens, 848 mollusques, 291 crustacés, 683 autres invertébrés, 3 424 races domestiques de 136 pays ; 1 724 arbres, 789 plantes cultivées, 11 518 plantes à fleurs, 221 fougères, 83 mousses, 4 811 variétés et cépages) — faune sauvage de tous les continents (mammifères, oiseaux,
reptiles, amphibiens, poissons, insectes, araignées, crustacés, mollusques, autres invertébrés), **races domestiques de tous les pays**
(chiens, chats, chevaux, ânes, bovins, moutons, chèvres, porcs, poules, canards, oies, dindons, pigeons, lapins… avec l'espèce et le
**pays d'origine**), plantes (arbres et conifères, plantes cultivées et utiles, plantes à fleurs, fougères, mousses), variétés et cépages.
Pour chacune : numéro Wikidata, nom français, noms en anglais, espagnol, allemand, italien, portugais, polonais et néerlandais, nom
scientifique, groupe, titre de l'article de Wikipédia en français. Ne sont gardées que les entrées qui ont un article dans Wikipédia
en français ou au moins un nom français (autre que le nom scientifique) ; les espèces sauvages : les plus connues de chaque groupe
(9 articles ou plus dans les Wikipédias pour le fichier livré). Source : **[Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing), CC0 1.0** (service de
requêtes officiel `query.wikidata.org`, User-Agent descriptif, une requête à la fois, pauses) — rappelé dans la fenêtre avec un lien ↗.

- **Lu sans Internet, jamais au démarrage** : à la première recherche, `lib/especes_monde.php` déplie le fichier (une espèce par ligne)
  dans une petite base SQLite du cache (`<données>/cache/especes-animales/monde.sqlite`, refaite quand le fichier change).
- **Dans la fenêtre** (🐾 et 🌱) : les résultats viennent **en tapant** (sans accents ; nom français, scientifique, autres langues,
  autres noms) ; « Chercher » (Entrée) demande en plus Wikidata en ligne, comme avant. Deux listes : **groupe** et **pays d'origine**
  (races et variétés). Chaque ligne dit son groupe, l'espèce d'une race et son pays (drapeau). La fiche courte (hors ligne) a un lien
  direct vers l'article de Wikipédia.
- **Le pack complet** `tv-especes_monde` (📦 grands packs, version `telech-v-donnees`, ≈ 3,5 Mo, estimé : pas encore fabriqué) : toutes les espèces trouvées
  (espèces sauvages de 6 articles ou plus au lieu de 9 : davantage d’insectes, de poissons, de plantes) ; installé (Réglages → 🗂 Données), il remplace le cœur livré.
- **Refaire** : `python3 -I scripts/especes/catalogue-monde.py --core assets/data/especes-monde.json.gz --full <pack>` ou, sur GitHub,
  Actions → « **Espèces du monde : catalogue** » (`.github/workflows/especes-catalogue.yml`) : le cœur est enregistré dans la branche
  lancée (avec `assets/data/manifest.json`), le pack complet déposé dans `telech-v-donnees`. Essai : `tests/test-especes-monde.js`.

## Fabriquer le pack (GitHub Actions)

Onglet **Actions** → « **Espèces : photos et aires de répartition** » → **Run workflow**. Entrées : `packs` = `les deux` (défaut),
`animaux` ou `plantes` ; `catalogue` = `non` (défaut) ou `oui` (revérifier d'abord le catalogue sur Wikidata — non enregistré dans la
branche). Le pack est publié dans `telech-v-donnees` (sommaire `telech-v-manifest.json` mis à jour par `scripts/grands-packs.js v`).
User-Agent descriptif avec l'adresse du dépôt (`TL_UA_CONTACT`), une requête à la fois, pauses, `Retry-After` respecté
(`scripts/telech-l/wm.py`). Tailles annoncées dans l'app (≈ 4,5 Mo chacun) : estimations tant que le pack n'a pas été fabriqué.

Licences du pack : Wikidata CC0 (relue à chaque fabrication) ; Commons **par fichier**, seulement CC0, domaine public, CC BY, CC BY-SA
(code `License` **et** nom court sans NC/ND) avec auteur, licence et page ; GBIF : observations des jeux **CC0 1.0 et CC BY 4.0**
seulement (demandé et relu sur chaque observation). **Liens seulement** : cartes de la Liste rouge UICN (conditions non ouvertes),
cartes de densité GBIF (`v2/map` : licences mêlées, dont CC BY-NC), iNaturalist.

## Ce qui part sur Internet

Seulement le **nom tapé** (recherche) ou le **numéro de l'espèce** (Wikidata `Q…`, GBIF) : jamais une personne, un animal de la base,
un lieu de la famille. User-Agent : `LCNDA-genealogie/1.0 (application de bureau ; …)`, API officielles seulement, pas de
contournement. En **mode consultation** et pour un **appareil invité** du réseau local (`kiosk_state()`), **rien ne part** : seules
les fiches déjà gardées s'affichent, avec un message qui le dit. Hors ligne : la fiche gardée (même ancienne), sinon un message honnête.
Une fiche incomplète (site très demandé, vignettes pas venues) est redemandée le lendemain ; sinon elle est gardée 90 jours
(« ↻ Mettre à jour » pour la recharger).

## Sources, licences lues, ce qu'on en fait

| Source | Ce qu'on prend | Licence (lue) | Comment on respecte |
|---|---|---|---|
| [Wikidata](https://www.wikidata.org/) — API `wbsearchentities`, `wbgetentities` | noms (français, latin P225, autres noms P1843 et alias), rang, description courte, taille P2043/P2048/P2050, masse P2067, longévité P2250/P4214, statut UICN P141 (et n° P627), domestication (P31/P279 « mammifère domestique »…), usages P366, n° GBIF P846, n° iNaturalist P3151, images P18, carte de répartition P181 | **CC0 1.0** — [Wikidata:Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) : « All structured data (…) is released into the public domain under Creative Commons Zero » | lien ↗ vers l'élément sur la fiche. Le statut UICN est celui **donné par Wikidata** (lien ↗ vers la Liste rouge, sans rien lui demander) |
| [Wikipédia en français](https://fr.wikipedia.org/) — API `TextExtracts` | les premières phrases de l'article | **CC BY-SA 4.0** (texte de Wikipédia) | titre de l'article + lien ↗ + licence ↗ sous le texte, texte non modifié |
| [Wikimedia Commons](https://commons.wikimedia.org/) — API `query` (`imageinfo` + `extmetadata`, recherche `haswbstatement:P180=…`) | photos de l'espèce, carte de répartition | **par fichier**. Lu : [Commons:Reusing content outside Wikimedia](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) — certaines licences exigent l'auteur, le nom de la licence (et son lien), le partage à l'identique ; domaine public : attribution recommandée | **seulement** `cc0`, `pd`, `cc-by-*`, `cc-by-sa-*` (code `License` de chaque fichier) ; NC, ND, GFDL seule, licence vide ou inconnue → écartée (et comptée : « N image(s) écartée(s) »). Toujours : auteur, licence (lien ↗), page du fichier ↗. Vignette 480 px gardée sans retouche |
| [GBIF](https://www.gbif.org/) — API `species/{clé}`, `species/match` | classification (règne → genre) | **GBIF Backbone Taxonomy : CC BY 4.0** (lu par l'API `dataset/d7dddbf4-…` : `license` = CC BY 4.0, citation « GBIF Secretariat. GBIF Backbone Taxonomy. https://doi.org/10.15468/39omei ») | « GBIF Backbone Taxonomy ↗ (CC BY 4.0) » sous la classification, chaque rang lié ↗ |
| GBIF — API `occurrence/search` | carte des observations (jusqu'à 300 observations regroupées par degré), pays | **par jeu de données** (CC0 1.0, CC BY 4.0 ou CC BY-NC 4.0, champ `license` de chaque observation) | demandé avec `license=CC0_1_0&license=CC_BY_4_0` **et** relu sur chaque observation (une CC BY-NC est écartée). Sous la carte : nombre montré / total, licences, nombre de jeux de données, « GBIF.org (date), recherche d'observations ↗ » (le lien refait la même recherche filtrée). Points dessinés sur le fond de carte de l'app (pas les tuiles GBIF) |
| [iNaturalist](https://www.inaturalist.org/) | — | — | **seulement un lien ↗** vers la page de l'espèce : rien n'est demandé à son API |

Pas pu lire : les conditions de [www.gbif.org/terms](https://www.gbif.org/terms) répondent 403 aux programmes (pas contourné) ; on
s'en tient aux licences données par l'API pour chaque jeu de données et chaque observation (CC0 et CC BY seulement), et à la
citation que l'API fournit. `api.inaturalist.org` était refusé par le réseau de l'environnement de fabrication : de toute façon,
seul un lien est fait.
