/* LCNDA — 🔎 Enquête photo : les choix des questions guidées (données seulement ; la logique est dans heritage-enquete-photo-guides.js).
 * Chaque étape a une première rangée de choix (les groupes), puis les sous-choix du groupe ouvert. Un sous-choix devient un indice
 * « Supposé » avec, quand c'est sûr, un « pas avant / pas après » (from / to) et sa page source (w : article de Wikipédia en français).
 * Les sources des groupes : Wikipédia, Wikimedia Commons (cc), Wikidata (q), POP du ministère de la Culture (pop : [base, nom] → la recherche dans Mérimée, Mémoire ou Joconde).
 * Chaque adresse a été ouverte une à une avant d'être gardée ; chaque année se lit dans la page liée. Rien n'est téléchargé : ce ne sont que des liens.
 */
(function (root) {
    'use strict';
    const DATA = {
        support: {groups: [
            {k: 'unique', icon: '🪞', n: 'Plaque ancienne (pièce unique)', main: 'Daguerréotype', q: 'Q179744', cc: 'Daguerreotypes', items: [
                {n: 'Daguerréotype', t: 'Plaque de cuivre argentée, effet de miroir, souvent dans un écrin.', from: 1839, w: 'Daguerréotype'},
                {n: 'Ambrotype', t: 'Verre au collodion posé sur un fond noir : l’image paraît positive.', from: 1851, w: 'Ambrotype'},
                {n: 'Ferrotype (tintype)', t: 'Image sur une mince plaque de fer vernie noire.', from: 1856, w: 'Ferrotype'},
                {n: 'Autochrome (couleur sur verre)', t: 'Couleurs pointillées des frères Lumière.', from: 1907, w: 'Autochrome'}]},
            {k: 'carton', icon: '🗂', n: 'Tirage collé sur carton', main: 'Portrait carte-de-visite', q: 'Q1757923', cc: 'Cartes de visite', items: [
                {n: 'Carte de visite', t: 'Petit portrait sur un carton d’environ 6 × 10 cm.', from: 1854, w: 'Portrait carte-de-visite'},
                {n: 'Carte cabinet', t: 'Portrait sur un carton plus grand (environ 11 × 17 cm).', w: 'Format cabinet'},
                {n: 'Papier albuminé', t: 'Tirage brun-rouge un peu brillant, sur papier très fin.', from: 1850, w: 'Papier albuminé'},
                {n: 'Stéréoscopie (deux images côte à côte)', t: 'Deux vues presque pareilles, à regarder avec un stéréoscope.', w: 'Stéréoscopie'},
                {n: 'Carton à bords dorés'}, {n: 'Coins arrondis'}, {n: 'Nom ou logo du photographe imprimé'}]},
            {k: 'carte', icon: '✉️', n: 'Carte postale', main: 'Carte postale', q: 'Q192425', cc: 'Postcards', items: [
                {n: 'Carte postale photo (tirage véritable)', t: 'Une vraie photo tirée sur un papier au dos de carte postale.', w: 'Carte postale'},
                {n: 'Carte postale imprimée (phototypie)', t: 'Image imprimée à l’encre, très fine, sans trame visible.', w: 'Phototypie'},
                {n: 'Carte postale colorisée', t: 'Couleurs posées sur une image noir et blanc.', w: 'Colorisation photographique'}]},
            {k: 'papier', icon: '🖼', n: 'Tirage papier', main: 'Photographie argentique', q: 'Q355516', cc: 'Analog photography', items: [
                {n: 'Tirage noir et blanc', w: 'Photographie argentique'},
                {n: 'Bords dentelés'}, {n: 'Bordure blanche'},
                {n: 'Tirage couleur', w: 'Photographie couleur'},
                {n: 'Photo instantanée Polaroid', from: 1948, w: 'Appareil photographique instantané'},
                {n: 'Photomaton (bande de petites photos)', w: 'Photomaton'},
                {n: 'Tirage d’une photo numérique', w: 'Photographie numérique'}]},
            {k: 'film', icon: '🎞', n: 'Négatif ou diapositive', main: 'Diapositive', q: 'Q3026325', items: [
                {n: 'Négatif sur plaque de verre', t: 'Plaque au gélatino-bromure d’argent.', from: 1871, w: 'Procédé gélatino-argentique'},
                {n: 'Négatif souple (pellicule)', w: 'Pellicule photographique'},
                {n: 'Diapositive Kodachrome', from: 1935, w: 'Kodak Kodachrome'},
                {n: 'Diapositive Ektachrome', w: 'Kodak Ektachrome'},
                {n: 'Diapositive (autre)', w: 'Diapositive'}]},
            {k: 'imprime', icon: '📰', n: 'Image imprimée', main: 'Similigravure', q: 'Q3484142', items: [
                {n: 'Photo de presse tramée (points visibles)', t: 'Similigravure : l’image est faite de petits points.', w: 'Similigravure'},
                {n: 'Photogravure', w: 'Héliogravure'},
                {n: 'Page de journal ou de magazine'}, {n: 'Lettre ou document'}]}]},

        texte: {groups: [
            {k: 'rue', icon: '🪧', n: 'Dans la rue', main: 'Plaque de rue', q: 'Q1969455', cc: 'Street signs', items: [
                {n: 'Enseigne de commerce'},
                {n: 'Plaque de rue', w: 'Plaque de rue'},
                {n: 'Affiche', w: 'Affiche'},
                {n: 'Plaque émaillée publicitaire', w: 'Plaque émaillée'},
                {n: 'Panneau routier', w: 'Signalisation routière en France'},
                {n: 'Date gravée sur un bâtiment', t: 'Linteau, fronton : la date de construction.'},
                {n: 'Inscription gravée (monument, tombe)'}]},
            {k: 'vehicule', icon: '🚗', n: 'Sur un véhicule', main: 'Plaque d%27immatriculation française', q: 'Q1740406', cc: 'License plates of France', items: [
                {n: 'Plaque « AB-123-CD » (système actuel)', from: 2009, w: 'Plaque d%27immatriculation française'},
                {n: 'Plaque « 1234 AB 75 » (numéro de département)', from: 1950, w: 'Plaque d%27immatriculation française'},
                {n: 'Nom d’un bateau'}, {n: 'Nom d’une ligne de tramway ou de car'}]},
            {k: 'personne', icon: '👔', n: 'Sur les gens', main: 'Uniforme militaire', q: 'Q1196123', cc: 'Military uniforms', items: [
                {n: 'Numéro au col ou sur le képi', t: 'Souvent le numéro du régiment.'},
                {n: 'Nom sur une casquette ou un brassard'}, {n: 'Écusson, plaque de métier'}]},
            {k: 'image', icon: '🖋', n: 'Sur la photo ou au dos', main: 'Carte postale', q: 'Q192425', cc: 'Postcards', items: [
                {n: 'Légende imprimée (carte postale)', t: 'Le nom du lieu et souvent celui de l’éditeur.'},
                {n: 'Tampon du photographe'}, {n: 'Écriture à la main au dos'}, {n: 'Date écrite'}, {n: 'Numéro de série de l’éditeur'}]},
            {k: 'alphabet', icon: '🔤', n: 'Alphabet et écriture', main: 'Alphabet', q: 'Q9779', cc: 'Alphabets', items: [
                {n: 'Alphabet latin', w: 'Alphabet latin'},
                {n: 'Écriture gothique (Fraktur)', t: 'Lettres brisées, longtemps courantes en Allemagne.', w: 'Fraktur'},
                {n: 'Alphabet grec', w: 'Alphabet grec'},
                {n: 'Alphabet cyrillique', w: 'Alphabet cyrillique'},
                {n: 'Alphabet hébreu', w: 'Alphabet hébreu'},
                {n: 'Alphabet arabe', w: 'Alphabet arabe'}]},
            {k: 'langue', icon: '🗣', n: 'La langue', main: 'Langues régionales ou minoritaires en France', q: 'Q496250', cc: 'Languages of France', items: [
                {n: 'Texte en français', t: 'Mots fréquents : le, la, rue, place, hôtel, mairie.', lang: 'français'},
                {n: 'Texte en allemand', t: 'Mots fréquents : Strasse, Platz, Gasthaus, Bahnhof, Kirche.', lang: 'allemand', w: 'Allemand'},
                {n: 'Texte en italien', t: 'Mots fréquents : via, piazza, chiesa, albergo.', lang: 'italien', w: 'Italien'},
                {n: 'Texte en espagnol', t: 'Mots fréquents : calle, plaza, iglesia.', lang: 'espagnol', w: 'Espagnol'},
                {n: 'Texte en anglais', t: 'Mots fréquents : street, the, church, station.', lang: 'anglais', w: 'Anglais'},
                {n: 'Texte en néerlandais', t: 'Mots fréquents : straat, kerk, het.', lang: 'néerlandais', w: 'Néerlandais'},
                {n: 'Texte en latin', t: 'Mots fréquents : anno, domini, hic jacet.', lang: 'latin', w: 'Latin'},
                {n: 'Texte en breton', t: 'Mots fréquents : ti (maison), iliz (église), straed (rue).', lang: 'breton', w: 'Breton'},
                {n: 'Texte en basque', t: 'Mots fréquents : kalea (rue), etxea (maison), eliza (église).', lang: 'basque', w: 'Basque'},
                {n: 'Texte en occitan', t: 'Mots fréquents : carrièra (rue), glèisa (église), ostal (maison).', lang: 'occitan', w: 'Occitan'},
                {n: 'Texte en catalan', t: 'Mots fréquents : carrer (rue), plaça, església.', lang: 'catalan', w: 'Catalan'}]}]},

        lieu: {groups: [
            {k: 'milieu', icon: '🏞', n: 'Le paysage', main: 'Paysage', q: 'Q107425', cc: 'Landscape (environment)', items: [
                {n: 'En ville'}, {n: 'Dans un village'}, {n: 'À la campagne'},
                {n: 'Montagne', w: 'Montagne'}, {n: 'Bord de mer', w: 'Littoral'}, {n: 'Bord de rivière'}, {n: 'Forêt', w: 'Forêt'},
                {n: 'Vignes', w: 'Vigne'}, {n: 'Bocage (champs entourés de haies)', w: 'Bocage'}, {n: 'Champs ouverts', w: 'Openfield'},
                {n: 'Cultures en terrasses', w: 'Culture en terrasses'}, {n: 'Marais salants', w: 'Marais salant'}, {n: 'Alpage', w: 'Alpage'}]},
            {k: 'religieux', icon: '⛪', n: 'Église et chapelle', main: 'Clocher', q: 'Q3664270', cc: 'Bell chambers', pop: ['merimee', 'Mérimée'], items: [
                {n: 'Clocher pointu (flèche)', w: 'Flèche (architecture)'},
                {n: 'Clocher à bulbe', w: 'Clocher à bulbe'},
                {n: 'Clocher carré (tour)', w: 'Clocher'},
                {n: 'Clocher-mur (clocher-peigne)', w: 'Clocher-mur'},
                {n: 'Clocher tors (flèche tordue)', w: 'Liste de clochers tors'},
                {n: 'Chapelle', w: 'Chapelle'}, {n: 'Calvaire', w: 'Calvaire (monument)'}, {n: 'Croix de chemin', w: 'Croix de chemin'},
                {n: 'Abbaye ou couvent', w: 'Abbaye'}, {n: 'Temple protestant'}, {n: 'Synagogue', w: 'Synagogue'}]},
            {k: 'public', icon: '🏛', n: 'Bâtiment public', main: 'Mairie', q: 'Q25550691', cc: 'Town halls', pop: ['merimee', 'Mérimée'], items: [
                {n: 'Mairie', w: 'Mairie'}, {n: 'École', w: 'Enseignement primaire en France'}, {n: 'Gare', w: 'Gare ferroviaire'},
                {n: 'Bureau de poste', w: 'Bureau de poste'}, {n: 'Halle (marché couvert)', w: 'Halle (construction)'}, {n: 'Kiosque à musique', w: 'Kiosque à musique'},
                {n: 'Lavoir', w: 'Lavoir (bassin public)'}, {n: 'Fontaine', w: 'Fontaine (bassin)'},
                {n: 'Monument aux morts', t: 'La plupart ont été élevés après la guerre de 1914-1918.', from: 1919, w: 'Monument aux morts'},
                {n: 'Château d’eau', w: 'Château d%27eau'}]},
            {k: 'defense', icon: '🏰', n: 'Château, fort, phare', main: 'Château fort', q: 'Q23413', cc: 'Castles', pop: ['merimee', 'Mérimée'], items: [
                {n: 'Château fort', w: 'Château fort'}, {n: 'Château (demeure)', w: 'Château'}, {n: 'Fort ou citadelle', w: 'Fortification'},
                {n: 'Remparts', w: 'Rempart'}, {n: 'Phare', w: 'Phare'}, {n: 'Pont', w: 'Pont'}, {n: 'Viaduc', w: 'Viaduc'}]},
            {k: 'travail', icon: '🏭', n: 'Lieu de travail', main: 'Moulin', q: 'Q44494', cc: 'Mills', pop: ['merimee', 'Mérimée'], items: [
                {n: 'Usine (cheminée de brique)', w: 'Usine'}, {n: 'Moulin à eau', w: 'Moulin à eau'}, {n: 'Moulin à vent', w: 'Moulin à vent'},
                {n: 'Ferme', w: 'Ferme (agriculture)'}, {n: 'Mine (chevalement)', w: 'Chevalement'}, {n: 'Port', w: 'Port'},
                {n: 'Marché', w: 'Marché (lieu)'}, {n: 'Studio de photographe', w: 'Studio photographique'}]},
            {k: 'toits', icon: '🏘', n: 'Toits et murs (la région)', main: 'Toit', q: 'Q83180', cc: 'Roofs', items: [
                {n: 'Toit d’ardoise', w: 'Ardoise'}, {n: 'Tuiles canal (rondes)', w: 'Tuile canal'}, {n: 'Tuiles plates', w: 'Tuile'},
                {n: 'Lauzes (pierres plates)', w: 'Lauze (pierre)'}, {n: 'Toit de chaume', w: 'Toit de chaume'}, {n: 'Maison à colombages', w: 'Pan de bois'},
                {n: 'Murs de brique', w: 'Brique (matériau)'}, {n: 'Murs de pierre', w: 'Maçonnerie'}]},
            // 🏡 les sortes de maisons traditionnelles (les pages : le lien Wikipédia de chaque élément de Wikidata, relu en décembre 2026) ;
            //   la galerie « houses » (scripts/telech-v/build_galeries.py) montre leurs images et « 📍 Où on la trouve »
            {k: 'maisons', icon: '🏡', n: 'Les maisons', main: 'Architecture vernaculaire', q: 'Q930314', cc: 'Vernacular architecture', items: [
                {n: 'Mas (Provence, Languedoc)', t: 'Grande ferme basse en pierre, toit de tuiles canal.', w: 'Mas (construction)'},
                {n: 'Bastide (Provence)', t: 'Grande maison de campagne carrée, souvent avec des platanes.', w: 'Bastide (construction)'},
                {n: 'Mazet', t: 'Petite maison des champs, dans le Gard et l’Hérault.', w: 'Mazet'},
                {n: 'Borie (cabane de pierre sèche)', t: 'Cabane ronde en pierres posées sans mortier.', w: 'Borie'},
                {n: 'Longère (Bretagne, Normandie, Anjou)', t: 'Maison basse tout en longueur.', w: 'Longère'},
                {n: 'Chaumière (toit de chaume)', w: 'Chaumière'},
                {n: 'Maison à colombages (pan de bois)', t: 'Bois apparent sur les murs : Alsace, Normandie, Champagne…', w: 'Maison à colombages'},
                {n: 'Maison basque', t: 'Grande façade blanche, bois peint en rouge ou en vert.', w: 'Maison basque'},
                {n: 'Chalet (montagne)', w: 'Chalet'},
                {n: 'Ferme comtoise', t: 'Grand toit qui descend bas, cheminée « tuyé ».', w: 'Ferme comtoise'},
                {n: 'Corps de ferme', w: 'Ferme (construction)'},
                {n: 'Buron (Auvergne)', t: 'Petite maison d’estive où l’on faisait le fromage.', w: 'Buron'},
                {n: 'Maison rouge de Scandinavie (rouge de Falun)', t: 'Bois peint en rouge sombre, angles blancs.', w: 'Rouge de Falun'},
                {n: 'Rorbu (Norvège)', t: 'Cabane de pêcheur sur pilotis.', w: 'Rorbu'},
                {n: 'Maison de la Forêt-Noire', t: 'Très grand toit en croupe qui couvre tout.', w: 'Maison de la Forêt-Noire'},
                {n: 'Isba (Russie)', t: 'Maison en rondins de bois.', w: 'Isba'},
                {n: 'Trullo (Pouilles)', t: 'Petite maison ronde au toit conique en pierre.', w: 'Trullo'},
                {n: 'Hórreo (Galice, Asturies)', t: 'Grenier sur piliers, près de la maison.', w: 'Hórreo'},
                {n: 'Cabane en rondins', w: 'Cabane en rondins'},
                {n: 'Maison longue', w: 'Maison longue'}]}]},

        gens: {groups: [
            {k: 'occasion', icon: '🎉', n: 'L’occasion', main: 'Photographie', q: 'Q11633', cc: 'Photography', items: [
                {n: 'Mariage', w: 'Mariage'}, {n: 'Communion', w: 'Communion solennelle'}, {n: 'Baptême', w: 'Baptême'},
                {n: 'Conscrits', w: 'Conscrit'}, {n: 'Photo de classe', w: 'Photo de classe'}, {n: 'Deuil', w: 'Deuil'},
                {n: 'Fête ou défilé'}, {n: 'Au travail'}, {n: 'Sport', w: 'Sport'}, {n: 'Pèlerinage', w: 'Pèlerinage'}]},
            {k: 'femmes', icon: '👗', n: 'Habits de femme', main: 'Histoire de la mode en France', q: 'Q6672', cc: 'Fashion of France', pop: ['joconde', 'Joconde'], items: [
                {n: 'Crinoline (jupe très large)', w: 'Crinoline'},
                {n: 'Tournure (jupe gonflée derrière)', w: 'Tournure'},
                {n: 'Manches gigot (très bouffantes en haut)', w: 'Manche (vêtement)'},
                {n: 'Robe courte « garçonne »', w: 'Garçonne (mode)'},
                {n: 'Ligne « New Look » (taille fine, jupe ample)', from: 1947, w: 'New Look'},
                {n: 'Minijupe', w: 'Minijupe'},
                {n: 'Tablier', w: 'Tablier (vêtement)'}, {n: 'Châle', w: 'Châle'}]},
            {k: 'hommes', icon: '🎩', n: 'Habits d’homme', main: 'Chapeau', q: 'Q80151', cc: 'Hats', items: [
                {n: 'Haut-de-forme', w: 'Haut-de-forme'}, {n: 'Chapeau melon', w: 'Chapeau melon'}, {n: 'Canotier', w: 'Canotier'},
                {n: 'Casquette', w: 'Casquette'}, {n: 'Béret', w: 'Béret'}, {n: 'Blouse de paysan', w: 'Blouse'},
                {n: 'Faux col', w: 'Faux-col'}, {n: 'Nœud papillon', w: 'Nœud papillon'}, {n: 'Cravate', w: 'Cravate'}, {n: 'Moustache, barbe', w: 'Moustache'}]},
            {k: 'coiffes', icon: '👒', n: 'Coiffes régionales', main: 'Coiffe (coiffure féminine)', q: 'Q15978441', cc: 'Coifs', pop: ['memoire', 'Mémoire'], items: [
                {n: 'Coiffe bretonne', w: 'Costume breton'}, {n: 'Coiffe bigoudène (très haute)', w: 'Coiffe bigoudène'},
                {n: 'Grand nœud d’Alsace', w: 'Costume traditionnel en France'}, {n: 'Costume d’Arlésienne', w: 'Costume d%27Arles'},
                {n: 'Coiffe normande'}, {n: 'Coiffe d’Auvergne ou du Limousin'}]},
            {k: 'militaire', icon: '🎖', n: 'Uniforme militaire', main: 'Uniforme militaire', q: 'Q1196123', cc: 'Military uniforms', items: [
                {n: 'Pantalon rouge garance', t: 'Infanterie au début de la guerre de 1914.', to: 1915, w: 'Bleu horizon'},
                {n: 'Bleu horizon', from: 1915, w: 'Bleu horizon'},
                {n: 'Casque Adrian (casque à cimier)', from: 1915, w: 'Casque Adrian'},
                {n: 'Casque à pointe (allemand)', w: 'Casque à pointe'},
                {n: 'Casque allemand en acier (Stahlhelm)', from: 1916, w: 'Stahlhelm'},
                {n: 'Zouave (veste courte, chéchia)', w: 'Zouaves'},
                {n: 'Chasseur alpin (béret « tarte »)', w: 'Chasseurs alpins'},
                {n: 'Marin (bachi à pompon rouge)', w: 'Bachi'},
                {n: 'Aviateur', w: 'Armée de l%27air et de l%27espace (France)'},
                {n: 'Légionnaire (képi blanc)', w: 'Légion étrangère'},
                {n: 'Galons (le grade)', w: 'Grades de l%27Armée de terre française'}]},
            {k: 'decorations', icon: '🏅', n: 'Décorations', main: 'Liste des ordres, décorations et médailles de la France', q: 'Q2352391', cc: 'Orders, decorations and medals of France', items: [
                {n: 'Légion d’honneur', from: 1802, w: 'Ordre national de la Légion d%27honneur'},
                {n: 'Médaille militaire', from: 1852, w: 'Médaille militaire'},
                {n: 'Médaille de Sainte-Hélène', from: 1857, w: 'Médaille de Sainte-Hélène'},
                {n: 'Mérite agricole', from: 1883, w: 'Ordre du Mérite agricole'},
                {n: 'Médaille d’honneur du travail', from: 1886, w: 'Médaille d%27honneur du travail'},
                {n: 'Croix de guerre 1914-1918', from: 1915, w: 'Croix de guerre 1914-1918 (France)'},
                {n: 'Médaille commémorative 1914-1918', from: 1920, w: 'Médaille commémorative de la guerre 1914-1918'},
                {n: 'Médaille de la Famille', from: 1920, w: 'Médaille de l%27Enfance et des Familles'},
                {n: 'Croix du combattant', from: 1930, w: 'Croix du combattant'},
                {n: 'Croix de guerre 1939-1945', from: 1939, w: 'Croix de guerre 1939-1945 (France)'},
                {n: 'Ordre de la Libération', from: 1940, w: 'Ordre de la Libération'},
                {n: 'Médaille de la Résistance', from: 1943, w: 'Médaille de la Résistance française'},
                {n: 'Ordre national du Mérite', from: 1963, w: 'Ordre national du Mérite (France)'}]},
            {k: 'civils', icon: '📯', n: 'Uniforme civil, habit religieux', main: 'Uniforme', q: 'Q7434', cc: 'Uniforms', items: [
                {n: 'Garde champêtre', w: 'Garde champêtre'}, {n: 'Facteur', w: 'Facteur (courrier)'}, {n: 'Gendarme', w: 'Gendarmerie nationale (France)'},
                {n: 'Sapeur-pompier', w: 'Sapeurs-pompiers (France)'}, {n: 'Cheminot', w: 'Cheminot'}, {n: 'Douanier', w: 'Direction générale des Douanes et Droits indirects'},
                {n: 'Infirmière', w: 'Infirmier'}, {n: 'Prêtre en soutane', w: 'Soutane'}, {n: 'Religieuse à cornette', w: 'Cornette (coiffe)'}, {n: 'Moine', w: 'Moine'}]},
            {k: 'enfants', icon: '🧒', n: 'Enfants', main: 'Mode enfantine', q: 'Q2471487', cc: 'Children%27s clothing', items: [
                {n: 'Costume marin', w: 'Costume marin'}, {n: 'Blouse d’écolier', w: 'Blouse'}, {n: 'Petit garçon en robe'},
                {n: 'Brassard de communion', w: 'Communion solennelle'}, {n: 'Bébé en robe de baptême'}]},
            {k: 'deuil', icon: '🖤', n: 'Deuil', main: 'Deuil', q: 'Q750652', cc: 'Mourning', items: [
                {n: 'Brassard noir', w: 'Deuil'}, {n: 'Robe noire et voile', w: 'Deuil'}, {n: 'Crêpe au chapeau', w: 'Crêpe (tissu)'}]},
            {k: 'sport', icon: '⚽', n: 'Sport et loisirs', main: 'Sport', q: 'Q349', cc: 'Sports', items: [
                {n: 'Cycliste en course', w: 'Cyclisme sur route'}, {n: 'Équipe de football', w: 'Football'}, {n: 'Société de gymnastique', w: 'Gymnastique'},
                {n: 'Tenue de bain', w: 'Maillot de bain'}, {n: 'Fanfare, harmonie', w: 'Fanfare'}]}]},

        objets: {groups: [
            {k: 'transport', icon: '🚲', n: 'Transport', main: 'Histoire de l%27automobile', q: 'Q1129377', cc: 'History of automobiles', items: [
                {n: 'Grand-bi (grande roue devant)', w: 'Grand bi'},
                {n: 'Bicyclette (deux roues égales, chaîne)', w: 'Vélo'},
                {n: 'Charrette, carriole', w: 'Charrette'}, {n: 'Diligence', w: 'Diligence'},
                {n: 'Moto', w: 'Moto'}, {n: 'Tramway', w: 'Tramway'}, {n: 'Train à vapeur', w: 'Locomotive à vapeur'},
                {n: 'Autobus, autocar', w: 'Autobus'}, {n: 'Avion', from: 1903, w: 'Orville et Wilbur Wright'},
                {n: 'Dirigeable', w: 'Ballon dirigeable'}, {n: 'Bateau à vapeur', w: 'Bateau à vapeur'}, {n: 'Tracteur', w: 'Tracteur agricole'},
                {n: 'Camion', w: 'Camion'}, {n: 'Camionnette', w: 'Camionnette'}, {n: 'Side-car', w: 'Side-car'}, {n: 'Trolleybus', w: 'Trolleybus'},
                {n: 'Autorail', w: 'Autorail'}, {n: 'Locomotive Diesel', w: 'Locomotive Diesel'}, {n: 'Péniche', w: 'Péniche'},
                {n: 'Scooter Vespa', from: 1946, w: 'Vespa'}, {n: 'VéloSoleX', from: 1946, w: 'VéloSoleX'}]},
            {k: 'voitures', icon: '🚗', n: 'Voitures reconnues', main: 'Histoire de l%27automobile', q: 'Q1129377', cc: 'History of automobiles', items: [
                {n: 'Ford T', from: 1908, w: 'Ford T'}, {n: 'Citroën Traction Avant', from: 1934, w: 'Citroën Traction Avant'},
                {n: 'Renault 4CV', from: 1946, w: 'Renault 4CV'}, {n: 'Citroën 2CV', from: 1948, w: 'Citroën 2 CV'},
                {n: 'Citroën DS', from: 1955, w: 'Citroën DS'}, {n: 'Peugeot 404', from: 1960, w: 'Peugeot 404'},
                {n: 'Renault 4', from: 1961, w: 'Renault 4'}, {n: 'Renault 5', from: 1972, w: 'Renault 5 (1972)'},
                // années de production lues dans chaque page (décembre 2026) : la première année est le « pas avant »
                {n: 'Citroën Type A', from: 1919, w: 'Citroën Type A'}, {n: 'Peugeot 201', from: 1929, w: 'Peugeot 201'},
                {n: 'Renault Juvaquatre', from: 1937, w: 'Renault Juvaquatre'}, {n: 'Citroën Type H (fourgon)', from: 1947, w: 'Citroën Type H'},
                {n: 'Peugeot 203', from: 1948, w: 'Peugeot 203'}, {n: 'Simca Aronde', from: 1951, w: 'Simca Aronde'},
                {n: 'Panhard Dyna Z', from: 1953, w: 'Panhard Dyna Z'}, {n: 'Peugeot 403', from: 1955, w: 'Peugeot 403'},
                {n: 'Renault Dauphine', from: 1956, w: 'Renault Dauphine'}, {n: 'Fiat 500', from: 1957, w: 'Fiat 500 (1957)'},
                {n: 'Renault Estafette', from: 1959, w: 'Renault Estafette'}, {n: 'Simca 1000', from: 1961, w: 'Simca 1000'},
                {n: 'Citroën Ami 6', from: 1961, w: 'Citroën Ami 6'}, {n: 'Renault 8', from: 1962, w: 'Renault 8'},
                {n: 'Peugeot 204', from: 1965, w: 'Peugeot 204'}, {n: 'Renault 16', from: 1965, w: 'Renault 16'},
                {n: 'Peugeot 504', from: 1968, w: 'Peugeot 504'}, {n: 'Citroën Méhari', from: 1968, w: 'Citroën Méhari'},
                {n: 'Renault 12', from: 1969, w: 'Renault 12'}, {n: 'Citroën GS', from: 1970, w: 'Citroën GS et GSA'},
                {n: 'Citroën CX', from: 1974, w: 'Citroën CX'}, {n: 'Peugeot 205', from: 1983, w: 'Peugeot 205'}]},
            {k: 'technique', icon: '💡', n: 'Technique', main: 'Électrification', q: 'Q1076056', cc: 'Electrification', items: [
                {n: 'Poteaux et fils électriques', w: 'Électrification'}, {n: 'Poteaux télégraphiques', w: 'Télégraphie électrique'},
                {n: 'Téléphone', from: 1876, w: 'Téléphone'}, {n: 'Réverbère à gaz', w: 'Gaz d%27éclairage'}, {n: 'Lampadaire électrique', w: 'Éclairage public'},
                {n: 'Enseigne au néon', w: 'Enseigne lumineuse'}, {n: 'Poste de radio (TSF)', w: 'Récepteur radio'},
                {n: 'Antenne de télévision', w: 'Antenne radioélectrique'}, {n: 'Feu tricolore', w: 'Feu de circulation'}]},
            {k: 'outils', icon: '🛠', n: 'Outils et travail', main: 'Outil', q: 'Q39546', cc: 'Tools', items: [
                {n: 'Faux, faucille', w: 'Faux (outil)'}, {n: 'Fléau à battre', w: 'Fléau (agriculture)'}, {n: 'Charrue', w: 'Charrue'},
                {n: 'Batteuse', w: 'Batteuse'}, {n: 'Moissonneuse-lieuse', w: 'Moissonneuse-lieuse'}, {n: 'Enclume (forge)', w: 'Enclume (outil)'},
                {n: 'Machine à coudre', w: 'Machine à coudre'}, {n: 'Machine à écrire', w: 'Machine à écrire'}]},
            {k: 'maison', icon: '🛋', n: 'Dans la maison', main: 'Meuble', q: 'Q14745', cc: 'Furniture', items: [
                {n: 'Lampe à pétrole', w: 'Lampe à pétrole'}, {n: 'Poêle à bois ou à charbon', w: 'Poêle (chauffage)'}, {n: 'Cuisinière', w: 'Cuisinière (appareil)'},
                {n: 'Horloge comtoise', w: 'Horloge comtoise'}, {n: 'Réfrigérateur', w: 'Réfrigérateur'}, {n: 'Téléviseur', w: 'Téléviseur'},
                {n: 'Phonographe ou gramophone', w: 'Phonographe'}]},
            {k: 'pub', icon: '📣', n: 'Publicité et affiches', main: 'Publicité', q: 'Q37038', cc: 'Advertising', items: [
                {n: 'Bibendum Michelin', from: 1898, w: 'Bibendum'}, {n: 'Plaque émaillée', w: 'Plaque émaillée'},
                {n: 'Affiche illustrée (lithographie)', w: 'Affiche'}, {n: 'Colonne Morris', w: 'Colonne Morris'}, {n: 'Pompe à essence', w: 'Station-service'}]},
            {k: 'drapeaux', icon: '🚩', n: 'Drapeaux', main: 'Drapeau de la France', q: 'Q43192', cc: 'National flag of France', items: [
                {n: 'Drapeau tricolore', w: 'Drapeau de la France'}, {n: 'Drapeau étranger'}, {n: 'Bannière de société ou de paroisse'}]}]},

        date: {groups: [
            {k: 'poste', icon: '📮', n: 'Le courrier', main: 'Oblitération', q: 'Q7219623', cc: 'Cancels', items: [
                {n: 'Tampon de la poste (date lisible)', t: 'Une date sûre : la photo est d’avant.', w: 'Oblitération'},
                {n: 'Dos divisé (carte postale française)', from: 1904, w: 'Carte postale'},
                {n: 'Timbre « Semeuse »', from: 1903, w: 'Type Semeuse (timbre)'},
                {n: 'Timbre « Marianne de Gandon »', from: 1945, w: 'Marianne de Gandon'},
                {n: 'Code postal à 5 chiffres', from: 1972, w: 'Code postal en France'}]},
            {k: 'ecrit', icon: '✍', n: 'Ce qui est écrit', main: 'Histoire de la photographie', q: 'Q355472', items: [
                {n: 'Date écrite sur la photo ou au dos'}, {n: 'Âge écrit (« Paul, 6 ans »)'},
                {n: 'Prix en nouveaux francs', from: 1960, w: 'Franc français'},
                {n: 'Prix en euros', from: 1999, w: 'Euro'},
                {n: 'Numéro de téléphone à 10 chiffres', from: 1996, w: 'Plan de numérotation en France'}]},
            {k: 'saison', icon: '🍂', n: 'La saison', main: 'Saison', q: 'Q24384', cc: 'Seasons', items: [
                {n: 'Feuilles aux arbres'}, {n: 'Arbres nus'}, {n: 'Neige'}, {n: 'Gens en manteau'}, {n: 'Foins ou moissons'}, {n: 'Vendanges', w: 'Vendange'}]},
            {k: 'evenement', icon: '🗓', n: 'Un événement', main: 'Histoire de France', q: 'Q7778', cc: 'History of France', items: [
                {n: 'Tour Eiffel terminée', from: 1889, w: 'Tour Eiffel'},
                {n: 'Soldats en tenue de guerre 1914-1918', from: 1914, w: 'Première Guerre mondiale'},
                {n: 'Soldats en tenue de guerre 1939-1945', from: 1939, w: 'Seconde Guerre mondiale'},
                {n: 'Inondation, tempête'}, {n: 'Visite officielle, inauguration'}]},
            {k: 'indices', icon: '🧩', n: 'Les autres indices', main: 'Histoire de la photographie', q: 'Q355472', items: [
                {n: 'Par la mode des habits'}, {n: 'Par les objets et les voitures'}, {n: 'Par l’âge des personnes connues'},
                {n: 'Par le support de la photo'}, {n: 'Par un bâtiment construit ou démoli'}]}]},
    };
    /** 🔤 quelques mots sûrs pour deviner la langue d'un texte lu (ajoutés à ceux de heritage-enquete-photo-aides.js) */
    const LANG_WORDS = {breton: ['iliz', 'straed', 'porzh', 'degemer'], basque: ['kalea', 'etxea', 'eliza', 'herriko', 'etorri'],
        occitan: ['carrièra', 'glèisa', 'ostal', 'benvenguda'], catalan: ['carrer', 'església', 'benvinguts', 'avinguda']};
    /** l'adresse d'une page : Wikipédia (fr), Commons, Wikidata, POP */
    const URL = {
        w: t => `https://fr.wikipedia.org/wiki/${String(t).replace(/ /g, '_')}`,
        cc: c => `https://commons.wikimedia.org/wiki/Category:${String(c).replace(/ /g, '_')}`,
        q: q => `https://www.wikidata.org/wiki/${q}`,
        // la recherche d'une base de POP, sous la forme des liens de sa page d'accueil (les mots cherchés ne passent pas par l'adresse)
        pop: ([value, label]) => `https://pop.culture.gouv.fr/recherche?_data=${encodeURIComponent(JSON.stringify({base: {value, label}}))}`};
    const api = {DATA, URL, LANG_WORDS};
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) { root.LCNDA_EXT = root.LCNDA_EXT || {}; root.LCNDA_EXT.enquetePhotoGuidesData = api; }
})(typeof window !== 'undefined' ? window : null);
