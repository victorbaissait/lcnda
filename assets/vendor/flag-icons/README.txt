flag-icons 7.6.0 (Panayiotis Lipiridis et contributeurs) — licence MIT (fichier LICENSE ci-joint, lu dans le paquet npm flag-icons-7.6.0.tgz).
Source : https://github.com/lipis/flag-icons — paquet npm « flag-icons ».
Copiés ici : les drapeaux d'aujourd'hui au format 4x3 (flags/4x3/*.svg, sans « xx » = inconnu) et countries.json réduit à
[code, nom anglais, continent, iso] (les noms français viennent du navigateur : Intl.DisplayNames).
Utilisés par la galerie « 🚩 Drapeaux » de l'Enquête photo (assets/js/heritage-enquete-photo-galeries.js), sans Internet.

adopted.json : pour chaque code pays, l'année de début de la version actuelle du dessin du drapeau, d'après Wikidata
(CC0, https://www.wikidata.org/wiki/Wikidata:Copyright) : déclaration « drapeau » (P41) sans date de fin, qualificatif
« date de début » (P580), rang préféré d'abord. Un changement de nuance compte comme une nouvelle version (ex. France 2020).

versions.json : toutes les versions connues du drapeau de chaque pays d'aujourd'hui, d'après Wikidata (CC0,
https://www.wikidata.org/wiki/Wikidata:Copyright), lu le 28 novembre 2026 en une seule requête au service de requêtes
(https://query.wikidata.org/sparql, nom d'outil descriptif) : pour chaque élément qui a un code ISO 3166-1 alpha-2 (P297),
chaque déclaration « drapeau » (P41) avec ses qualificatifs « date de début » (P580) et « date de fin » (P582) et son rang.
Forme : {code: {"q": élément Wikidata, "v": [[début, fin, fichier Commons, rang, (légende)]…]}}, de la plus ancienne à la plus
récente ; années seulement (null = inconnue ; fin null = toujours en usage) ; rang « p » préféré, « n » normal, « d » déprécié ;
la légende (qualificatif P2096, français ou anglais) seulement quand Wikidata en donne une (« ce qui a changé » n'est jamais inventé).
253 pays, 660 versions ; 106 pays ont plusieurs versions (513 versions). Un changement de nuance compte comme une nouvelle version
(ex. France 2020). Les images de ces versions ne sont PAS ici : seulement le nom du fichier Wikimedia Commons ; l'app les montre quand
le pack tv-flags les contient (même nom de fichier), sinon un lien « ↗ Voir sur Wikimedia Commons ».
