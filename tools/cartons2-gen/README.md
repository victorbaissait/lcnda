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
3. `select.js` choisit les niveaux (80 par chapitre 1 à 20, 100 + 100 + 20 grands mélanges),
   écarte les doublons (rotations et miroirs compris, avec la partie 1 et entre eux), rejoue chaque
   solution, et écrit le fichier des niveaux.

`base400.json` garde les 400 premiers niveaux tels quels (mêmes identifiants, mêmes records).

```sh
./run.sh jobs-all.txt                       # gen.js en parallèle (4 à la fois), journaux dans logs/
node climb.js <graine> <part> <parts> <pas> <combien> <minutes>
node select.js                              # écrit assets/js/app-jeu-cartons2-niveaux.js
node tests/test-jeux-cartons2.js            # (depuis la racine) vérifie tout
```

Les graines rendent un tirage reproductible à machine égale ; avec une limite de temps, le
nombre de niveaux trouvés dépend de la vitesse de la machine.
