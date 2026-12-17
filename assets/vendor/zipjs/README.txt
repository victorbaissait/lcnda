zip.js 2.7.62 (https://github.com/gildas-lormeau/zip.js ; paquet npm « @zip.js/zip.js@2.7.62 », fichier dist/zip-full.min.js, non modifié),
licence BSD-3-Clause (voir LICENSE). ZIP avec mot de passe (AES-256), niveaux de compression, lecture des ZIP chiffrés.
Chargé seulement à la demande par assets/js/app-archives-engine.js (🗜 Compresser), utilisé sans « web workers » (useWebWorkers: false).
Le ZIP simple de l'app reste fait par le fabricant commun (assets/js/app-tableur-engine.js : makeZip, zipStore, unzip), qui passe ici
seulement pour un mot de passe ou un niveau de compression.
