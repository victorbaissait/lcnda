CodeMirror 6 (Marijn Haverbeke et contributeurs) — licence MIT pour chaque paquet (fichiers LICENSE-* ci-joints,
copiés depuis chaque paquet npm). Sert à l'éditeur de code de « 🌐 Mon site web » (assets/js/heritage-site-web-cm.js),
chargé seulement quand l'éditeur de code s'ouvre ; si ce fichier ne se charge pas, l'ancien éditeur reste.

Paquets réunis dans codemirror.min.js (window.LCNDA_CM) :
  @codemirror/state 6.7.6, @codemirror/view 6.44.3, @codemirror/commands 6.11.2, @codemirror/language 6.13.1,
  @codemirror/autocomplete 6.20.4, @codemirror/search 6.7.3, @codemirror/lint 6.9.8, @codemirror/lang-html 6.4.12,
  @codemirror/lang-css 6.3.1, @codemirror/lang-javascript 6.2.5, @codemirror/lang-markdown 6.5.3,
  @lezer/common 1.5.7, @lezer/lr 1.4.14, @lezer/highlight 1.2.5, @lezer/html 1.3.14, @lezer/css 1.3.9,
  @lezer/javascript 1.5.8, @lezer/markdown 1.8.3, crelt 1.0.7, style-mod 4.1.5, w3c-keyname 2.2.8,
  @marijn/find-cluster-break 1.0.4 — tous MIT.

Comment le refaire (Node 22) : dans un dossier vide, mettre entry.js (ci-joint) dans src/, puis
  npm install esbuild@0.24.2 @codemirror/state@6.7.6 @codemirror/view@6.44.3 @codemirror/commands@6.11.2 \
    @codemirror/language@6.13.1 @codemirror/autocomplete@6.20.4 @codemirror/search@6.7.3 @codemirror/lint@6.9.8 \
    @codemirror/lang-html@6.4.12 @codemirror/lang-css@6.3.1 @codemirror/lang-javascript@6.2.5 @codemirror/lang-markdown@6.5.3
  npx esbuild src/entry.js --bundle --minify --format=iife --legal-comments=none --target=es2020 --outfile=out/codemirror.min.js

Non repris : le plugin Emmet de CodeMirror (l'Emmet de l'application est gardé, touche Tab) et
@replit/codemirror-minimap (aucun fichier de licence dans le paquet ni dans son dépôt) : la mini-carte est faite maison.
