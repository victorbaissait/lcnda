proj4js 2.23.0 (https://github.com/proj4js/proj4js) — licence MIT (fichier LICENSE.md ci-joint, lu dans le paquet npm proj4-2.23.0).
Copié ici, sans modification : dist/proj4.js (passer des degrés à un système de coordonnées, et retour).
Il contient, tels que publiés dans ce même fichier : mgrs (Mike Adair, Richard Greenwood et autres, licence MIT) et wkt-parser (MIT).
Chargé seulement quand une carte prend une projection donnée par son code EPSG ou sa définition
(assets/js/heritage-carte-sorties.js), jamais au démarrage.
La liste des codes (assets/data/carte-epsg.json.gz) vient du jeu de données EPSG de l’IOGP, lu avec PROJ :
« EPSG Geodetic Parameter Dataset, © IOGP », https://epsg.org — conditions : https://epsg.org/terms-of-use.html
