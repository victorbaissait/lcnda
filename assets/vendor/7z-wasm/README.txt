7z-wasm 1.2.0 (https://github.com/use-strict/7z-wasm ; paquet npm « 7z-wasm@1.2.0 », fichiers 7zz.es6.js et 7zz.wasm, non modifiés) :
7-Zip 24.09 d'Igor Pavlov compilé en WebAssembly. Licence GNU LGPL 2.1 + « restriction unRAR » (voir License.txt et unRarLicense.txt) :
le code de décompression RAR ne peut pas servir à recréer un compresseur RAR (l'app ne fabrique jamais de RAR).
Sert à 🗜 Compresser (assets/js/app-archives-engine.js) : créer un 7z (avec mot de passe AES-256, noms chiffrés), ouvrir un 7z (avec
mot de passe), et ouvrir en plus ce que libarchive ne lit pas : DMG, WIM, ARJ, VHD… Chargé seulement à la demande (≈ 1,7 Mo).
Source de 7-Zip (LGPL) : https://www.7-zip.org/download.html ; recettes de compilation : https://github.com/use-strict/7z-wasm
