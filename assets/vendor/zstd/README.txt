Zstandard (.zst) pour 🗜 Compresser (assets/js/app-archives-engine.js), chargés seulement pour un .tar.zst / .zst :
- zstd.js + zstd.wasm : @bokuweb/zstd-wasm 0.0.27 (https://github.com/bokuweb/zstd-wasm ; paquet npm « @bokuweb/zstd-wasm@0.0.27 »,
  fichiers dist/esm/zstd.js et dist/esm/zstd.wasm, non modifiés), licence MIT (LICENSE) ; Zstandard lui-même : BSD. Sert à COMPRESSER.
- fzstd.min.js : fzstd 0.1.1 (https://github.com/101arrowz/fzstd ; paquet npm « fzstd@0.1.1 », fichier umd/index.js, non modifié),
  licence MIT (LICENSE-fzstd). Sert à DÉCOMPRESSER (en JavaScript pur, sans connaître la taille à l'avance).
