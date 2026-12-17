@fugood/node-whisper-wasm 1.1.3 (whisper.cpp compilé en WebAssembly ; https://github.com/mybigday/whisper.node,
d'après https://github.com/ggml-org/whisper.cpp) — licence MIT (fichier LICENSE ci-joint ; le paquet npm la déclare dans
package.json, « license »: « MIT », auteurs « ggml / whisper.cpp contributors », Hans Chen, Jhen).
Copiés ici, sans modification, depuis le paquet npm node-whisper-wasm-1.1.3.tgz : index.js, worker.js,
wasm/whisper-node.js et wasm/whisper-node.wasm (la version « un seul fil » : elle marche sans en-têtes COOP/COEP ;
la version à plusieurs fils, whisper-node.threads.*, n'est pas livrée).
Chargés seulement quand on lance « 🎙 Transcrire un enregistrement » des 🧰 Petits outils (assets/js/app-outils-b-transcrire.js),
jamais au démarrage. Le modèle (fichier ggml de Whisper, licence MIT, https://huggingface.co/ggerganov/whisper.cpp)
n'est PAS livré : il est téléchargé une seule fois après un clic qui montre sa taille et sa source, ou choisi sur
l'ordinateur, puis gardé sur cet ordinateur (Cache du navigateur « lcnda-whisper-ici »).
