d3-geo et ses projections — copiés ici sans modification depuis les paquets npm (fichiers dist/*.min.js), tous sous licence ISC
(fichiers LICENSE-* ci-joints, lus dans chaque paquet) :
  internmap 2.0.3 (Mike Bostock)                       internmap.min.js
  d3-array 3.2.4 (Mike Bostock)                        d3-array.min.js
  d3-geo 3.1.1 (Mike Bostock ; contient du code adapté de GeographicLib, Charles Karney, licence MIT, voir LICENSE-d3-geo)   d3-geo.min.js
  d3-geo-projection 4.0.0 (Mike Bostock, Ricky Reusser)  d3-geo-projection.min.js
  d3-geo-polygon 1.12.1 (Mike Bostock, Philippe Rivière) d3-geo-polygon.min.js
Sources : https://github.com/mbostock/internmap, https://github.com/d3/d3-array, https://github.com/d3/d3-geo,
https://github.com/d3/d3-geo-projection, https://github.com/d3/d3-geo-polygon.
Chargés seulement quand une projection « ✨ Surprenantes » est choisie (Diagrammes → Cartes, Carte libre → 🌍 Choix de la projection),
jamais au démarrage : assets/js/heritage-diagram-cartes.js (loadD3Proj) puis assets/js/heritage-projections-surprenantes.js.
Aucun eval ni new Function (politique de sécurité de la page).
