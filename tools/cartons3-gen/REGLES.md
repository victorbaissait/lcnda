# Partie 3 du Pousse-cartons : les règles exactes (prototype, phase 1)

Outil de développement : l'application ne charge pas ce dossier. Le moteur prototype
`moteur3.js` applique exactement ces règles ; `test3.js` en vérifie une par une.
Tout est inventé par notre générateur (`gen3.js`) : aucun niveau, nom ou dessin n'est repris
d'une collection ou d'un jeu existant.

## 1. Le format d'un niveau

C'est le format de la partie 2 : deux couches de même taille, les lignes séparées par `|`.

**Le décor** (ce qui ne bouge pas) garde les signes de la partie 2 (`#` mur, espace sol,
`.` emplacement, `~` parquet ciré…), et en ajoute quatre :

| Signe | Case |
|---|---|
| `.` | étagère : c'est l'emplacement habituel ; avec des cartons datés, il suit la règle n° 1 |
| `H` `B` `G` `D` | tapis roulant vers le **H**aut, le **B**as, la **G**auche, la **D**roite |
| `+` | pivot d'un tourniquet (un pilier : on n'y entre pas) |
| `W` | zone inondable (fuite d'eau) |

**Les objets** (ce qui bouge) gardent `@` (archiviste) et `$` (carton), et ajoutent :

| Signe | Objet |
|---|---|
| `J` `K` `L` `M` `N` | cartons datés, du plus ancien (`J`) au plus récent (`N`) |
| `p` | petit carton (un dossier, qui peut fusionner) |
| `F` | carton fragile |
| `%` | bras de tourniquet (toujours à côté d'un pivot `+`) |
| `V` | gardien de nuit (sa position de départ) |
| `R` | reflet (le second archiviste en miroir) |

**Les champs** d'un niveau : `{id, ch, mech, t, o, sol, ans, eau, ronde}`.

- `ans` : les années des cartons datés, dans l'ordre `J, K, L…` (par exemple `[1765, 1809]`).
  Elles ne servent qu'à l'affichage : seul l'ordre compte.
- `eau` : le nombre de pas avant l'inondation (0 = pas de fuite).
- `ronde` : la ronde du gardien, en pas `u d l r` depuis sa case de départ. Elle revient
  toujours à son point de départ (par exemple `rrdllu`).

Une solution s'écrit comme dans la partie 2 (`udlr`, abrégée en `3r`). Il n'y a ni tirage
ni bascule dans la partie 3 : le reflet bouge tout seul.

## 2. L'ordre d'un pas

Chaque pas se joue toujours dans cet ordre, ce qui règle toutes les interactions :

1. **L'archiviste** fait son pas (marcher, pousser un carton, ou faire tourner un tourniquet).
   S'il ne peut pas, **rien ne se passe** : pas de reflet, pas de tapis, pas de gardien,
   le compteur de la fuite ne bouge pas.
2. **Le reflet** fait le pas en miroir (gauche ↔ droite). S'il est bloqué, il reste sur place
   (l'archiviste, lui, a bien bougé).
3. **Les tapis** avancent : d'abord les cartons, puis l'archiviste, puis le reflet.
4. **Le gardien** avance d'une case sur sa ronde.
5. **La fuite** : le compteur avance d'un pas ; s'il atteint `eau`, la zone est inondée.
6. On regarde si c'est gagné : **chaque étagère porte un carton** (pas un petit carton).

Une défaite (carton cassé, archiviste vu par le gardien, carton noyé) arrête la partie ;
le bouton ↶ Annuler défait le dernier pas, comme d'habitude.

## 3. Les huit mécanismes

### 1 📅 Classement chronologique (cartons `J`…`N`, étagères `.`)

- Chaque carton daté porte une année. **Règle choisie : l'ordre global.** Une étagère refuse un
  carton tant qu'un carton **plus ancien** n'est pas déjà sur une étagère (n'importe laquelle).
  Le carton refusé s'arrête devant, comme devant un mur.
- On ne peut pas non plus **retirer** un carton de son étagère si un carton **plus récent** est
  déjà rangé. Ainsi les cartons rangés sont toujours « les plus anciens » : la règle reste
  simple à lire sur l'écran.
- Pourquoi pas l'ordre le long d'une rangée d'étagères ? Il imposerait une étagère précise à
  chaque carton : c'est déjà le mécanisme des cartons cotés (A sur a) de la partie 2. L'ordre
  global est nouveau : il faut choisir **quand** ranger chaque carton, et garder les chemins
  libres pour les suivants.
- Un carton daté glisse sur le ciré, va sur un tapis, se noie dans l'eau, comme un carton.

### 2 🗂️ Fusion de dossiers (petits cartons `p`)

- On pousse un petit carton contre un autre petit carton : les deux **fusionnent** en un carton
  normal (`$`), sur la case de celui qui était **immobile**. L'archiviste avance d'une case.
- Un petit carton seul ne compte pas sur une étagère. Un petit carton poussé contre un carton
  normal (ou autre chose) est bloqué, comme d'habitude.
- Le choix : il y a souvent **un petit carton de trop**, ou plusieurs paires possibles ; il faut
  choisir lesquels réunir, et où (la fusion se fait sur la case de celui qu'on ne pousse pas).
- Variante gardée pour plus tard (mélanges avec la partie 2) : deux petits cartons côte à côte
  poussés ensemble deviennent un **grand carton** de la partie 2. Le prototype ne la fait pas.

### 3 🛤️ Tapis roulant (`H B G D`)

- Après chaque pas de l'archiviste, chaque carton posé sur un tapis avance **d'une case** dans
  le sens du tapis, si la case est libre (sinon il reste). Les cartons d'un même tapis avancent
  en file : celui de devant bouge d'abord, puis celui de derrière prend sa place. Une boucle
  pleine ne bouge pas.
- **L'archiviste posé sur un tapis est emporté aussi**, après les cartons, si la case devant
  est libre. Il peut toujours marcher sur un tapis, dans tous les sens (le tapis l'emporte
  ensuite d'une case). Le reflet est emporté de la même façon.
- Un carton emporté ne glisse pas sur le ciré (il avance d'une seule case), n'entre pas dans
  l'eau inondée, et suit la règle des étagères datées.
- Le temps : le tapis avance à **chaque** pas, toujours de la même façon. Il n'y a donc **rien
  à mémoriser** pour lui (pas de compteur) : la position des objets suffit.

### 4 🔄 Tourniquet (pivot `+`, bras `%`)

- Un pivot (pilier) porte 1, 2 ou 3 bras sur les cases voisines (haut, bas, gauche, droite).
- L'archiviste qui marche contre un bras, **de côté**, le pousse : tout le tourniquet fait un
  **quart de tour** autour du pivot (dans le sens de la poussée), et l'archiviste prend la place
  du bras. Pousser un bras dans son axe (vers le pivot ou à l'opposé) ne fait rien.
- Le quart de tour est refusé si un bras rencontre quelque chose : chaque bras balaie la case
  du coin (en diagonale du pivot) et arrive sur la case suivante ; ces cases doivent être
  libres (pas de mur, de carton, d'archiviste, de reflet ni de gardien).
- Les cartons ne poussent pas les bras ; un carton contre un bras est bloqué comme contre un mur.
- Le reflet peut aussi faire tourner un tourniquet.

### 5 🥚 Carton fragile (`F`, avec le parquet ciré `~` de la partie 2)

- Il se pousse comme un carton et glisse sur le ciré comme un carton.
- Il **casse** (défaite, ↶ Annuler) :
  - s'il s'arrête **sur le ciré contre un mur** (ou un pilier, ou l'eau inondée) : il a cogné ;
  - ou s'il avance de **plus de 3 cases** d'une seule poussée : il a glissé trop loin.
- Il ne casse pas s'il est arrêté en douceur : par un carton, par l'archiviste, par le reflet,
  ou en arrivant sur une case non cirée. Sur le sol ordinaire, il ne risque rien (pousser
  contre un mur est refusé, comme pour tout carton).
- Il faut donc **poser un butoir** (un autre carton) ou viser une case non cirée.

### 6 💧 Fuite d'eau (zone `W`, champ `eau`)

- Le compteur affiche les pas qui restent : « 💧 dans 12 pas ». Au pas numéro `eau`, la zone
  `W` est inondée.
- À cet instant, tout carton encore dans la zone est **noyé** : c'est perdu (↶ Annuler).
  Il faut donc en sortir les cartons avant.
- Une fois inondée, la zone reste de l'eau : **aucun carton n'y entre plus** (c'est un mur pour
  eux), mais l'archiviste (et le reflet) peuvent y marcher (il a des bottes).
- Les étagères ne sont jamais dans la zone.
- Le résolveur mémorise le **compteur** (de 0 à `eau`, il s'arrête à `eau`).

### 7 🔦 Le gardien de nuit (`V`, champ `ronde`)

- Le gardien fait sa ronde, toujours la même, d'une case **à chaque pas de l'archiviste** (après
  lui). Sa ronde est dessinée en pointillés, avec la case où il va ensuite.
- Il ne faut **jamais être sur sa case** : l'archiviste qui marche sur le gardien, ou le gardien
  qui arrive sur l'archiviste, c'est perdu. (Se croiser revient à l'un des deux.)
- Le gardien ne pousse rien : si un carton (ou un bras de tourniquet) est sur sa prochaine case,
  **il attend** sur place. Les cartons ne peuvent pas être poussés sur lui.
- Le résolveur mémorise le **rang du gardien sur sa ronde** (de 0 à longueur − 1). Comme le
  gardien peut attendre, c'est ce rang, et non « le numéro du pas modulo la longueur », qui
  décrit l'état.

### 8 🪞 Le reflet (`R`)

- Le reflet fait **le même pas que l'archiviste, en miroir** : ← devient →, → devient ←,
  ↑ et ↓ ne changent pas.
- Il pousse les cartons et fait tourner les tourniquets avec les mêmes règles. S'il est
  bloqué, il reste sur place ; l'archiviste, lui, avance quand même.
- L'archiviste et le reflet sont des obstacles l'un pour l'autre et pour les cartons.
- On gagne quand toutes les étagères sont pleines, que le carton ait été poussé par l'un ou
  par l'autre. Le gardien voit aussi le reflet.

## 4. Les mélanges (interactions)

| | 📅 daté | 🗂️ fusion | 🛤️ tapis | 🔄 tourniquet | 🥚 fragile | 💧 fuite | 🔦 gardien | 🪞 reflet |
|---|---|---|---|---|---|---|---|---|
| 📅 | | non (les petits cartons n'ont pas d'année) | l'étagère datée arrête aussi le tapis | oui | un carton daté peut être fragile (plus tard) | oui | oui | oui |
| 🛤️ | | le tapis ne fait pas fusionner | | le tapis bute sur un bras | le tapis ne casse rien | pas d'entrée dans l'eau | le gardien n'est pas emporté | le reflet est emporté |
| 🔦 | | | | le gardien attend devant un bras | | le gardien marche dans l'eau | | le gardien voit le reflet |

Règle générale : tout ce qui n'est pas dit se comporte comme un carton ou un mur de la partie 2.
Les mécanismes de la partie 2 (trappe, sens unique, clé…) ne sont pas mélangés dans le
prototype ; seul le parquet ciré sert, pour le carton fragile.

## 5. Ce que le résolveur mémorise

Un état = archiviste, reflet, cartons (case × 8 + sorte), bras des tourniquets (4 bits par
pivot), **rang du gardien**, **compteur de la fuite** (bloqué à `eau`).

- Sans tapis, gardien, fuite ni reflet, marcher ne change rien : le résolveur compte en
  **poussées** et remplace l'archiviste par la zone où il peut marcher (comme la partie 2).
- Avec l'un d'eux, chaque pas compte : le résolveur compte en **pas** (BFS sur les pas).
  L'espace des états est plus grand (× longueur de la ronde, × `eau`), d'où des salles un peu
  plus petites pour ces mécanismes.
- Cases mortes : le calcul de la partie 2 (ciré compris) sert, sauf avec les tapis (un tapis
  peut sortir un carton d'un coin). Les petits cartons comptent pour un demi-carton ;
  un carton (petit ou grand) posé sur une case morte ne compte plus du tout.

## 6. « Chaque mécanisme sert » : la preuve demandée à chaque niveau

| Mécanisme | Vérification par le résolveur |
|---|---|
| 📅 | avec des cartons sans année, la solution la plus courte a **moins** de poussées |
| 🗂️ | au moins une fusion, et un choix : un petit carton de trop, ou deux fusions |
| 🛤️ | tapis → sol : impossible, ou sa solution ne marche pas ici ; tapis → mur : impossible |
| 🔄 | bras figés (des murs) : impossible ; et au moins un quart de tour |
| 🥚 | avec des cartons ordinaires, une solution plus courte existe, et elle casserait le fragile |
| 💧 | `eau` est réglé au plus juste ; sans fuite, la solution la plus courte noierait un carton |
| 🔦 | sans gardien, la solution est **plus courte** (il faut l'attendre ou le contourner) |
| 🪞 | sans reflet, et avec un reflet immobile : impossible, ou une autre solution |
