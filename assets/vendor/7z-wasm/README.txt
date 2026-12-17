7-Zip 24.09 d'Igor Pavlov compilé en WebAssembly, SANS le code RAR (fichiers 7zz.es6.js et 7zz.wasm).
Licence : GNU LGPL 2.1 (License.txt, texte complet dans copying.txt) ; quelques fichiers BSD ou domaine public (voir License.txt).
Le code « unRAR » (CPP/7zip/Compress/Rar*, Archive/Rar*, Crypto/Rar*) n'est PAS inclus : sa licence n'est pas libre
(interdiction de s'en servir pour refaire un compresseur RAR). Les RAR reçus s'ouvrent avec libarchive (BSD), voir ../libarchive.

Comment ces fichiers ont été fabriqués (on peut le refaire à l'identique) :
- source officielle : https://github.com/ip7z/7zip, étiquette 24.09 (même code que https://www.7-zip.org/a/7z2409-src.7z) ;
- recette de https://github.com/use-strict/7z-wasm (paquet npm 7z-wasm 1.2.0) : correctif 7zz-emcc.patch (ci-joint),
  Emscripten (emsdk 4.0.10, « latest »), dossier CPP/7zip/Bundles/Alone2 ;
- avec en plus DISABLE_RAR=1 (option prévue par 7-Zip dans Format7zF/Arc_gcc.mak) :
    ST_MODE=1 DISABLE_RAR=1 LDFLAGS_EMCC="-O2 -lnodefs.js -lworkerfs.js -s EXPORTED_RUNTIME_METHODS=['FS','NODEFS','WORKERFS','callMain']
      -s ALLOW_MEMORY_GROWTH=1 -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=SevenZip --post-js post.js --pre-js pre.js"
    emmake make -j -f makefile.emcc
  puis _o/7zz.js → 7zz.es6.js et _o/7zz.wasm → 7zz.wasm.
Sert à 🗜 Compresser (assets/js/app-archives-engine.js) : créer un 7z (avec mot de passe AES-256, noms chiffrés), ouvrir un 7z
(avec mot de passe), et ouvrir DMG, WIM, ARJ, VHD… Chargé seulement à la demande (≈ 1,5 Mo).
