# Générateur des niveaux de la partie 2 (« Salles spéciales »)

Outil de développement : l'application ne charge jamais ce dossier. Il fabrique le fichier
`assets/js/app-jeu-cartons2-niveaux.js` et sert de preuve que les niveaux sont originaux.

**Rien n'est copié.** Chaque niveau est tiré au hasard puis vérifié par le résolveur du jeu
(`assets/js/app-jeu-cartons2-moteur.js`) :

1. `gen.js` tire une salle au hasard (murs, piliers, séparations), pose les cases spéciales du
   chapitre, les cartons et les emplacements ; le résolveur cherche une solution ; de petites
   mutations au hasard montent la difficulté ; on ne garde le niveau que si chaque mécanisme sert
   vraiment (sans lui : impossible, ou une autre solution). Sortie : `out/chNN-<graine>.jsonl`.
2. `climb.js` reprend les plus durs des grands mélanges et pousse encore leur difficulté.
3. `select.js` choisit les niveaux (300 par chapitre 1 à 22 ; le chapitre 23 « Extrême » : autant qu'il y en a de plus durs
   que tout le chapitre 21),
   écarte les doublons (rotations et miroirs compris, avec la partie 1 et entre eux), rejoue chaque
   solution, et écrit le fichier des niveaux.

`base400.json` garde les 400 premiers niveaux tels quels (mêmes identifiants, mêmes records) ; `base1820.json` garde les 1 820
niveaux de la version d'avant (identifiant, salle, solution, numéro) : `select.js` les reprend **tels quels**.

```sh
./run.sh jobs-all.txt                       # gen.js en parallèle (4 à la fois), journaux dans logs/
node climb.js <graine> <part> <parts> <pas> <combien> <minutes>
node select.js                              # écrit assets/js/app-jeu-cartons2-niveaux.js
node tests/test-jeux-cartons2.js            # (depuis la racine) vérifie tout
```

Les graines rendent un tirage reproductible à machine égale ; avec une limite de temps, le
nombre de niveaux trouvés dépend de la vitesse de la machine.

## Agrandissement à 300 niveaux par chapitre (sans changer les records)

- `base1820.json` : les 1 820 niveaux publiés avant, tirés du fichier des niveaux. Ils gardent identifiant, salle, solution et
  numéro (560 à 2379). Les nouveaux prennent les identifiants suivants (`p2-c01-81` … `p2-c01-300`, `p2-c21-101` …,
  `p2-c23-021` …) et les numéros 2380 et plus (chapitre par chapitre, puis par identifiant). Chaque chapitre est rangé du plus
  facile au plus dur ; dans les chapitres 1 à 20, les 3 premiers d'avant (apprentissage) restent en tête.
- Grands mélanges : les bandes de difficulté que vérifie le test — 21 sous le plus dur du 21 d'avant, 22 à partir de
  0,9 × ce plus dur, 23 au-dessus ; 21 et 22 d'abord (300 chacun), 23 prend ce qui reste.
- `gen.js` reprend son fichier de sortie s'il existe (relancer une tâche continue là où elle s'était arrêtée).
- `run.sh <tâches> [parallèle]` : préfixe `HARD` pour C2_HARD=1.
- Tâches : `jobs-300.txt` (premier passage), `jobs-300c.txt` (milieu de l'échelle, chapitres 1 à 17), `jobs-300d.txt` (remplir
  vite les chapitres 4 à 20), `jobs-300e.txt` (grands mélanges durs, graines 1001…), et `climb.js` pour les plus durs
  (il ne reprend jamais un niveau déjà publié). Les graines 801 à 812 et 900 à 912 du chapitre 21 servent déjà aux 1 820.
- `node select.js --dry` : le bilan sans écrire le fichier.
- `file-douce.sh <tâches> [N]` : file qui ne lance jamais plus de N générateurs à la fois (nice 19) ; lignes `p2|`, `p2h|` (dur).
- État au 23 décembre (sélection finale, 6 348 niveaux) : 300 partout sauf 18 (273), 20 (173), 22 (180) et 23 (22). Pour le 23
  (difficulté ≥ 92) : `climb.js` 12 h → 0 niveau ≥ 92 (le plus dur : 86,1) ; mélanges durs (graines 1001 à 1005) → 2 sur 125,
  soit environ 1 par 4,5 h de calcul : 300 n'est pas à portée. Le 22 avance d'environ 6 niveaux par tâche dure de 90 minutes.
