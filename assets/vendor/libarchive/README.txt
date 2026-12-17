libarchive.js 2.0.2 (https://github.com/nika-begiashvili/libarchivejs ; paquet npm « libarchive.js@2.0.2 », fichiers dist/libarchive.js,
dist/worker-bundle.js et dist/libarchive.wasm), licence MIT (voir LICENSE). libarchive.wasm est libarchive (https://libarchive.org,
licence BSD-2-Clause) compilé en WebAssembly, avec zlib (licence zlib), bzip2 (licence de type BSD), liblzma/xz (domaine public / 0BSD).
Sert à 🗜 Compresser (assets/js/app-archives-engine.js) : créer TAR (seul, .gz, .bz2, .xz, .lz, .lzma, .Z), CPIO, AR, SHAR, ISO, WARC ;
ouvrir TAR, CPIO, AR (.deb), ISO, CAB, LHA/LZH, RAR (lecture seule), RPM, WARC, XAR…
MODIFICATION (une seule, marquée « LCNDA » dans worker-bundle.js) : la mémoire réservée pour l'archive écrite était la taille des
fichiers + 128 octets, trop peu pour un TAR, un CPIO ou une ISO sans compression (en-têtes de 512 octets, blocs de 10 Ko, 32 Ko au début
d'une ISO) ; elle est maintenant 1,05 × la taille + 8 Ko par fichier + 1 Mo.
Remarque : dans cette version, l'écriture « sans compression » rend un fichier vide ; l'app écrit donc avec gzip et décompresse aussitôt
(DecompressionStream du navigateur) pour obtenir le TAR, le CPIO ou l'ISO tels quels. Les filtres zstd et lz4 ne sont pas compilés dans ce
libarchive.wasm : l'app les fait avec assets/vendor/zstd et assets/vendor/lz4js. XAR (besoin de libxml2) n'est pas disponible en écriture.
Constaté dans cette version (contournés dans app-archives-engine.js) : l'AR « GNU » s'arrête sur les noms longs → on écrit l'AR « BSD » ;
la lecture WARC rend le contenu du premier enregistrement pour les suivants → l'app lit le WARC elle-même (warcRead) ;
un .bz2 / .xz / .lzma d'un seul fichier (pas un TAR) n'est pas lu (pas de format « raw » à la lecture) → 7-Zip le lit.
