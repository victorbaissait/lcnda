Vega 6.4.3 et Vega-Lite 6.5.0 (University of Washington Interactive Data Lab) — licence BSD-3-Clause
(LICENSE-vega, LICENSE-vega-lite ci-joints). Fichiers build/vega.min.js et build/vega-lite.min.js des paquets npm, tels quels.
Sert au bloc « 📈 Diagramme en code » de « 🌐 Mon site web » : chargé seulement quand on modifie un tel bloc, dans un cadre
isolé sans réseau ; les données par adresse (data.url) sont refusées. Le dessin est figé en SVG nettoyé.

vega-interpreter 2.3.3 (même auteur, BSD-3-Clause, LICENSE-vega-interpreter) : build/vega-interpreter.js du paquet npm, seulement
enveloppé pour un <script> classique (vega-interpreter.js). Vega dessine ainsi sans eval ni new Function : la fenêtre de l'app
les refuse (lib/csp.php).
