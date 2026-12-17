libheif-js 1.19.8 (https://github.com/catdad-experiments/libheif-js ; paquet npm « libheif-js@1.19.8 », fichier libheif/libheif.js),
construction en JavaScript de libheif (https://github.com/strukturag/libheif) et de son décodeur HEVC libde265, licence LGPL-3.0 (voir LICENSE).
Fichier non modifié (version JavaScript pure, sans .wasm), chargé seulement quand on ouvre ou convertit une photo HEIC / HEIF (photos d'iPhone) :
assets/js/app-convertir.js. Lecture seulement : l'application n'écrit pas de HEIC.
LGPL : la bibliothèque reste un fichier à part, non modifié ; on peut la remplacer par une autre version du même nom.
