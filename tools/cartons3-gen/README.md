# Générateur des niveaux de la partie 3 (« Les réserves en mouvement »)

Outil de développement : l'application ne charge jamais ce dossier, et Electron ne l'empaquette pas (le filtre
`extraResources` de `package.json` ne prend que `lib/`, `assets/`, `config/`… ). Il fabrique
`assets/js/app-jeu-cartons3-niveaux.js` et sert de preuve que les niveaux sont originaux.

Les règles exactes sont dans `REGLES.md` (à lire en premier).

**Rien n'est copié.** Chaque niveau est tiré au hasard puis vérifié par le résolveur (`moteur3.js`) :

1. `gen3.js` tire une salle au hasard, pose les cases et objets du ou des mécanismes, les cartons et les étagères ; le
   résolveur cherche une solution ; de petites mutations montent la difficulté ; on ne garde le niveau que si **chaque
   mécanisme sert** (`needsMech` : sans lui, impossible ou une autre solution). Une ligne par niveau dans
   `out/<mécanismes>-<graine>.jsonl`, écrite **au fur et à mesure**.
2. `select3.js` choisit les 2 450 niveaux, écarte les doublons (rotations et miroirs compris, avec les parties 1 et 2 et entre
   eux), rejoue chaque solution avec le moteur de l'app (`assets/js/app-jeu-cartons3-moteur.js`) et celui du générateur, range
   chaque chapitre du plus facile au plus dur et écrit le fichier des niveaux (et `report.json`, le bilan).

## Le plan : 2 450 niveaux en 17 chapitres (1 780 dans la première version)

| Ch. | Contenu | Niveaux | Tâches |
|---|---|---|---|
| 1 à 8 | un mécanisme chacun (daté, fusion, tapis, tourniquet, fragile, fuite, gardien, reflet) | 150 | graines 101 à 104 (4 tranches de difficulté) |
| 9 à 14 | gardien + reflet, tourniquet + reflet, daté + fuite, daté + tapis, fusion + gardien, fusion + tourniquet | 150 (60 avant) | graines 201 à 203, puis 501 et 502 (`LONG`) |
| 15 | grands mélanges I : 2 mécanismes (18 paires, hors chapitres 9 à 14) | 150 (100 avant) | graines 301, 503 (`LONG`) |
| 16 | grands mélanges II : 3 mécanismes (20 triplets) | 150 (100 avant) | graines 302, 503 (`LONG`) |
| 17 | le dernier inventaire : les plus durs des mélanges | 50 (20 avant) | graines 401 (`HARD`), 601 (`LONG HARD`) + les plus durs des autres |

Paires jamais tirées (règles incompatibles) : daté + fusion, daté + fragile, fusion + fragile, fusion + fuite.
Tapis + gardien et fragile + fuite ne viennent que dans les chapitres 15 à 17.

Les graines 9xx (`jobs-reglage.txt`) sont les essais du réglage de la fusion et du tourniquet ; leurs niveaux sont valables et
servent aussi de candidats. Les graines 11 à 48 viennent de la phase 1 (prototype) : candidates elles aussi.

## Reprendre après un arrêt (redémarrage du conteneur…)

Tout ce qui est généré est dans `out/` (une ligne JSON par niveau, écrite dès qu'il est trouvé) : rien n'est perdu.

```sh
cd tools/cartons3-gen
cat logs/*.log | grep -c FIN                  # combien de tâches sont finies
for f in out/*-[1-4]0?.jsonl; do echo "$f $(wc -l < $f)"; done   # où en est chaque tâche
nohup ./run-tout.sh > /dev/null 2>&1 &        # relance TOUT : 4 processus au plus, deux chaînes de 2
```

`run-tout.sh` lance `jobs-p3a.txt` puis `jobs-p3c1.txt` d'un côté, `jobs-p3b.txt` puis `jobs-p3c2.txt` de l'autre, 2 processus
chacun. Une tâche relancée **complète** son fichier : `gen3.js` relit les lignes déjà écrites (une ligne coupée à la fin est
retirée), ne cherche que ce qui manque, et change la graine du hasard pour ne pas retomber sur les mêmes tirages. Une tâche
déjà complète s'arrête tout de suite. Une tâche peut aussi s'arrêter sur sa limite de temps (dernier argument, en minutes) :
la relancer lui redonne ce temps.

Une fois les tâches finies (ou assez de candidats) :

```sh
node tools/cartons3-gen/select3.js --dry      # le bilan sans rien écrire (chapitres incomplets signalés « … »)
node tools/cartons3-gen/select3.js            # écrit assets/js/app-jeu-cartons3-niveaux.js et report.json
node tests/test-jeux-cartons3.js              # vérifie tout (NO_BROWSER=1 : sans le navigateur)
```

Si un chapitre manque de candidats, ajouter une ligne dans un fichier de tâches avec une **nouvelle graine** (par exemple
`fusion 105 20 1.2 2.0 240`) et lancer ce fichier avec `./run3.sh <fichier> 2` (en gardant 4 processus au plus en tout).
Changer `select3.js` ou relancer la génération change les niveaux : les records « p3:<id> » des joueurs viseraient alors
d'autres salles. Une fois la partie 3 publiée, n'ajouter des niveaux qu'**à la fin** des chapitres.

## Les fichiers

- `moteur3.js` : le moteur et le résolveur du générateur (les mêmes règles que le moteur de l'app ; `test3.js` les vérifie).
- `gen3.js` : le générateur. `node gen3.js <mécanismes> <graine> <nombre> <xmin> <xmax> [minutes]` ; `C3_HARD=1` : montée
  deux fois plus longue. x va de 0 (facile) à 2 (très dur).
- `run3.sh <fichier> [parallèle]` : les tâches d'un fichier ; `run-tout.sh` : toute la production.
- `select3.js` : le choix et l'écriture ; `report.json` : nombre, difficulté minimum, maximum et moyenne par chapitre.
- `bilan.js` : le bilan des candidats par mécanisme ; `voir.js out/<fichier> [n]` : dessiner des niveaux trouvés.
- `logs/` : les journaux des tâches (une ligne par niveau, `FIN` à la fin).

## Réglages de la phase 2

- **Fusion** : jusqu'à 4 étagères, et quand c'est dur (x > 0,9) seulement 1 ou 2 cartons normaux, donc plus de dossiers
  (de 4 à 7). Un objet tiré sur une case morte est reposé sur une case vivante (`liveOnly`), et la recherche initiale a plus de
  temps (60 000 états, 3 s) : sans cela presque toutes les salles dures étaient impossibles ou trop longues à vérifier.
  Le résolveur ne compte plus un dossier posé sur une case morte (élagage exact : il ne rejoindra jamais une étagère).
- **Tourniquet** : 2 pivots dès x > 0,8, un carton de plus et une salle un peu plus grande quand c'est dur, plus de temps de
  recherche.
- **Fragile** : les deux règles (cogner un mur sur le ciré, ou plus de 3 cases d'un coup). **Gardien** : il attend devant un
  carton ou un bras ; la preuve exige toujours qu'il gêne vraiment (sans lui, la solution est plus courte).
  **Tapis** : il emporte aussi l'archiviste et le reflet.

## Réglage de la phase 3

- **Reflet** et **fuite** seuls plafonnaient plus bas que les autres (vers 70–90 contre 100–130). Pour x > 1,5 et un seul
  mécanisme : le reflet peut avoir 4 cartons, et la recherche a plus de temps (120 000 états, 6 s). Les tâches `HARD reflet 105`
  et `HARD fuite 105` sont en tête de `jobs-p3c2.txt`.
  Résultat : pas mieux (reflet 67–77, fuite 61–67 sur 6 essais chacun) ; les deux tâches ont été arrêtées. Le reflet et la fuite
  seuls restent un peu en dessous (vers 80 et 90 au plus, contre 100–130 pour les autres).

## Réglage de la phase 4 : montée longue (fuite et reflet)

- `C3_LONG=1` (avec x > 1,5 et un seul mécanisme, reflet ou fuite) : salles serrées (7 à 9 × 7 à 8, comme les gardiens les plus
  durs), 3 cartons (4 parfois pour le reflet), pour la fuite 2 ou 3 cartons dans la zone et aucun pas de marge, et surtout une
  montée bien plus longue (400 mutations, `C3_CLIMB` pour changer) avec 3 s par essai.
- Tâches : `C3_LONG=1 ./run3.sh jobs-long.txt 4` (graines 106, 107, 108). Résultat en un peu plus d'une heure : le reflet monte
  jusqu'à 136,5 et la fuite jusqu'à 101 (contre 80,5 et 89,6 avant). Seuls les chapitres 6 et 8 ont changé à la nouvelle sélection.

## Agrandissement (phase 5) : 2 450 niveaux, sans changer les records

- `base-p3.json` garde les 1 780 niveaux de la première version publiée. `select3.js` les reprend **tels quels, avec leur
  identifiant** (les records « p3:<id> » visent donc toujours le même niveau) : les chapitres 1 à 8 ne changent pas du tout ; les
  chapitres 9 à 17 reçoivent des niveaux neufs, rangés parmi les anciens par difficulté, avec les identifiants suivants
  (p3-c09-061…, p3-c15-101…, p3-c17-021…), numérotés dans l'ordre de difficulté. Dans le fichier des niveaux, l'extra `n<nombre>`
  donne l'identifiant quand il diffère du rang. Le test vérifie l'empreinte de ces 1 780 niveaux.
- Tâches : `./run3.sh jobs-p5.txt 4`. Le préfixe `LONG` (C3_LONG=1) donne aux mélanges une montée longue (250 mutations, salles
  serrées) au-dessus de x = 1, comme pour la fuite et le reflet seuls.
- Fin du chapitre 16 (après un redémarrage du conteneur) : `./run3.sh jobs-p5d.txt 4` (graine 504 et `tourniquet+gardien+reflet 503`),
  arrêté dès 150/150 au chapitre 16 ; les autres triplets (tapis+fragile+gardien…) ne sortent presque jamais.

## Agrandissement (phase 6) : 300 niveaux par chapitre, Grands mélanges III et IV

- `base-p3-2450.json` garde les 2 450 niveaux publiés avant ; `select3.js` les reprend **tels quels, avec leur identifiant**
  (les records « p3:<id> » visent toujours le même niveau) et ajoute des niveaux neufs dans chaque chapitre, rangés parmi eux par
  difficulté (identifiants suivants : p3-c01-151…, p3-c09-151…). Dans les chapitres 1 à 8, les 3 premiers d'avant (ceux qui font
  découvrir le mécanisme) restent en tête.
- Deux chapitres de plus, montrés juste après les Grands mélanges II : 18 « Grands mélanges III » et 19 « Grands mélanges IV »,
  plusieurs mécanismes à la fois, tous utiles (III : trois ou quatre, du plus facile au moyen ; IV : quatre, les plus durs). 17 « Le dernier inventaire » reste le
  dernier montré. Seul l'ordre d'affichage change (`CHAPTERS` dans l'ordre 1…16, 18, 19, 17) ; les numéros d'affichage suivent cet
  ordre, après ceux de la partie 2 (`NUM_BASE` = 560 + le nombre de niveaux de la partie 2).
- `graft3.js <m1+m2+m3+m4> <graine> <combien> <xmin> <xmax> [minutes]` : part d'un niveau déjà trouvé (C3_FROM=1 ; `out/`, ou
  publié) qui a une partie des mécanismes, ajoute les autres un par un (gardien, reflet, dates, fuite, tapis, tourniquet,
  fragile), monte la difficulté (`C3_GCLIMB=<pas>`), puis vérifie avec `needsMech` que chacun des quatre sert. Préfixe `GRAFT`
  dans `run3.sh`. Cinq mécanismes : essayés (graines 841 et 891), rien en 15 à 20 minutes ; on s'en tient à quatre.
- Tâches : `jobs-300a.txt` (chapitres 1 à 14), `jobs-300b.txt` (15, 16 et 17), `C3_GCLIMB=6 ./run3.sh jobs-graft3.txt 2` et
  `jobs-graft3b.txt` (III), `C3_GCLIMB=25 ./run3.sh jobs-graft4.txt 1` (IV).
- `../cartons2-gen/file-douce.sh <tâches> [N]` : une file qui ne lance jamais plus de N générateurs à la fois (nice 19), pour
  laisser la machine aux autres ; lignes `p3|`, `p3l|`, `p3lh|`, `p3g|<pas>|` (voir le script).
- État au 23 décembre (sélection finale, 5 492 niveaux) : 300 dans chaque chapitre sauf 17 « Le dernier inventaire » : 92
  (les 50 d'avant + 42 neufs, sur tous les fichiers de `out/`, au-dessus du seuil ≈ 74). 300 dans le 17 n'est pas à portée
  avec ce générateur sans baisser le seuil de difficulté.
