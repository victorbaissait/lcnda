/* LCNDA — 🔎 Enquête photo : les faits des 19 guides de plus (heritage-enquete-photo-guides2.js).
 *
 * Chaque fait : écrit avec nos mots, avec sa source ↗ (Wikipédia ; « w ») ; « from » = pas avant, « to » = pas après (une chose a souvent
 * servi longtemps après son apparition : « pas avant » est le plus sûr). cert: 'supposed' = « ⚠️ à confirmer » (la date est une tendance,
 * ou la source ne la dit pas assez nettement) ; l'indice est alors « Supposé ».
 * « c » : les valeurs des critères du guide (seulement ceux que ses faits ont vraiment ; un critère à une seule valeur ne paraît pas).
 * « svg » : un croquis fait ici (heritage-enquete-photo-guides2.js, SVGS) — formes simples, aucune marque, aucun logo, aucun emblème.
 * « fams » : les galeries d'images (heritage-enquete-photo-galeries.js) qui vont avec ; « tools » : les aides de l'app qui vont avec.
 * Rien ici ne va sur Internet. Noms inventés seulement dans les exemples (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 * window.LCNDA_EXT.guides2Data = {GUIDES, ORDER}
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const W = p => `https://fr.wikipedia.org/wiki/${p}`, WE = p => `https://en.wikipedia.org/wiki/${p}`;
    const S = 'supposed';
    const GUIDES = {
        /* 1 */ coiffures: {icon: '💇', title: 'Coiffures et barbes', kind: 'gens', cert: S, intro: 'Une coiffure suit la mode, mais lentement et pas partout en même temps : un indice « Supposé », à croiser avec les habits.',
            crit: [['qui', '👤', 'Qui la porte']], items: [
                {n: 'Cheveux ondulés au fer (ondulation Marcel)', t: 'Des vagues régulières faites au fer chaud, inventées par le coiffeur Marcel Grateau.', from: 1872, svg: 'wave', w: WE('Marcel_wave'), c: {qui: 'Femme'}},
                {n: 'Permanente', t: 'Des cheveux frisés pour des mois grâce à un produit et à la chaleur, mise au point par Karl Nessler.', from: 1906, w: WE('Permanent_wave'), c: {qui: 'Femme'}},
                {n: 'Cheveux courts au carré', t: 'La coupe courte des femmes se répand surtout dans les années 1920.', from: 1915, cert: S, svg: 'bob', w: WE('Bob_cut'), c: {qui: 'Femme'}},
                {n: 'Chignon haut et bouffant (en « ruche »)', t: 'Cheveux crêpés montés très haut, mode des années 1960.', from: 1960, w: WE('Beehive_(hairstyle)'), c: {qui: 'Femme'}},
                {n: 'Moustache en guidon', t: 'Moustache épaisse aux pointes relevées, très portée de la fin du XIXᵉ siècle à la Première Guerre mondiale.', to: 1930, cert: S, svg: 'moustache', w: W('Moustache'), c: {qui: 'Homme'}},
                {n: 'Cheveux longs chez les jeunes hommes', t: 'Mode venue de la fin des années 1960.', from: 1965, cert: S, w: WE('Long_hair'), c: {qui: 'Homme'}},
                {n: 'Favoris (barbe sur les joues seulement)', t: 'Les favoris ont été à la mode au XIXᵉ siècle ; seuls, ils ne donnent pas de date sûre.', cert: S, w: W('Favoris'), c: {qui: 'Homme'}}]},
        /* 2 */ accessoires: {icon: '🕶', title: 'Accessoires : lunettes, montres, cannes, ombrelles, chapeaux', kind: 'objet', intro: 'Un accessoire donne parfois un « pas avant » ; regarde les poignets, le nez, les mains et la tête.', fams: ['coiffes', 'household'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Chapeau melon', t: 'Chapeau de feutre rond et dur, fabriqué pour la première fois à Londres.', from: 1849, svg: 'melon', w: W('Chapeau_melon'), c: {sorte: 'Chapeau'}},
                {n: 'Canotier', t: 'Chapeau de paille plat à bord droit, porté l’été par les hommes et les femmes.', cert: S, w: WE('Boater'), c: {sorte: 'Chapeau'}},
                {n: 'Montre-bracelet portée par un homme', t: 'Les hommes l’adoptent surtout pendant et après la Première Guerre mondiale ; avant, ils portaient une montre de gousset.', from: 1910, cert: S, svg: 'watch', w: W('Montre-bracelet'), c: {sorte: 'Montre'}},
                {n: 'Montre de gousset et sa chaîne', t: 'La chaîne barre le gilet ; seule, elle ne donne pas de date.', w: W('Montre_de_poche'), c: {sorte: 'Montre'}},
                {n: 'Lunettes de soleil', t: 'Les lunettes teintées bon marché se répandent à partir de la fin des années 1920.', from: 1929, cert: S, w: WE('Sunglasses'), c: {sorte: 'Lunettes'}},
                {n: 'Pince-nez', t: 'Des verres sans branches, pincés sur le nez : surtout fin XIXᵉ et début XXᵉ siècle.', cert: S, w: W('Pince-nez'), c: {sorte: 'Lunettes'}},
                {n: 'Ombrelle', t: 'Petite ombrelle de dentelle ou de toile contre le soleil, surtout avant les années 1930.', to: 1935, cert: S, w: W('Ombrelle'), c: {sorte: 'Canne ou ombrelle'}},
                {n: 'Canne de promenade', t: 'Accessoire courant des hommes jusqu’au milieu du XXᵉ siècle ; seule, elle date mal.', cert: S, w: W('Canne'), c: {sorte: 'Canne ou ombrelle'}}]},
        /* 3 */ jouets: {icon: '🧸', title: 'Jouets et poussettes', kind: 'objet', intro: 'Les enfants posaient souvent avec leur jouet préféré : son invention donne un « pas avant ».',
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Ours en peluche', t: 'Né presque en même temps en Allemagne et aux États-Unis.', from: 1902, svg: 'teddy', w: W('Ours_en_peluche'), c: {sorte: 'Jouet'}},
                {n: 'Train électrique jouet', t: 'Les trains jouets sur rails se répandent à la fin du XIXᵉ siècle, électriques ensuite.', from: 1891, cert: S, w: W('Train_miniature'), c: {sorte: 'Jouet'}},
                {n: 'Cerceau en plastique (hula hoop)', t: 'Le grand cerceau de plastique qu’on fait tourner autour de la taille.', from: 1958, w: WE('Hula_hoop'), c: {sorte: 'Jouet'}},
                {n: 'Briques de plastique à tenons', t: 'Les petites briques qui s’emboîtent par des tenons ronds.', from: 1949, w: W('Lego'), c: {sorte: 'Jouet'}},
                {n: 'Cerceau et bâton', t: 'Jeu très ancien : seul, il ne date pas la photo.', w: W('Cerceau'), c: {sorte: 'Jouet'}},
                {n: 'Landau à grandes roues', t: 'Voiture d’enfant couchée, à capote ; la forme change peu pendant longtemps.', cert: S, svg: 'pram', w: W('Poussette'), c: {sorte: 'Poussette'}},
                {n: 'Poussette-canne pliante', t: 'Poussette légère qui se plie comme un parapluie.', from: 1965, cert: S, w: W('Poussette'), c: {sorte: 'Poussette'}},
                {n: 'Tricycle d’enfant', t: 'Le tricycle à pédales sur la roue avant existe depuis la fin du XIXᵉ siècle.', cert: S, w: W('Tricycle'), c: {sorte: 'Vélo d’enfant'}}]},
        /* 4 */ mobilier: {icon: '🏮', title: 'Mobilier urbain', kind: 'lieu', intro: 'Une colonne d’affiches, une fontaine, un réverbère, une pompe : chacun a sa date d’arrivée dans les rues.', fams: ['signs', 'buildings'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Colonne Morris (colonne d’affiches)', t: 'Colonne ronde à dôme pour les affiches de spectacles, d’abord à Paris.', from: 1868, svg: 'morris', w: W('Colonne_Morris'), c: {sorte: 'Affichage'}},
                {n: 'Fontaine Wallace', t: 'Petite fontaine d’eau potable en fonte verte, offerte à Paris par Richard Wallace.', from: 1872, w: W('Fontaine_Wallace'), c: {sorte: 'Fontaine ou pompe'}},
                {n: 'Réverbère à gaz', t: 'L’éclairage public au gaz arrive dans les villes au XIXᵉ siècle, avant l’électricité.', from: 1820, cert: S, svg: 'lamp', w: W('Éclairage_public'), c: {sorte: 'Éclairage'}},
                {n: 'Pompe à essence au bord du trottoir', t: 'Les premières pompes à essence apparaissent en France dans les années 1920, souvent devant un garage.', from: 1920, cert: S, w: W('Station-service'), c: {sorte: 'Fontaine ou pompe'}},
                {n: 'Feux tricolores', t: 'Les premiers feux de circulation de Paris datent des années 1920.', from: 1923, cert: S, w: W('Feu_de_circulation'), c: {sorte: 'Circulation'}},
                {n: 'Borne Michelin', t: 'Borne de béton aux lettres en relief, posée aux carrefours à partir de la fin des années 1910.', from: 1918, cert: S, w: W('Signalétique_Michelin'), c: {sorte: 'Circulation'}},
                {n: 'Vespasienne (urinoir public)', t: 'Édicule de rue installé dans les villes au XIXᵉ siècle, presque tous retirés ensuite.', from: 1834, cert: S, w: W('Vespasienne'), c: {sorte: 'Édicule'}},
                {n: 'Cabine téléphonique dans la rue', t: 'Les cabines de rue se multiplient au XXᵉ siècle puis disparaissent dans les années 2010.', cert: S, w: W('Cabine_téléphonique'), c: {sorte: 'Édicule'}}]},
        /* 5 */ devantures: {icon: '🏪', title: 'Devantures et commerces', kind: 'lieu', intro: 'Une enseigne, une vitrine, la façon de vendre : la boutique dit souvent l’époque, et son nom peut se chercher dans les annuaires.', fams: ['signs'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Enseigne lumineuse au néon', t: 'Les tubes au néon de Georges Claude sont montrés à Paris en 1910 ; les enseignes suivent.', from: 1910, svg: 'neon', w: W('Lampe_néon'), c: {sorte: 'Enseigne'}},
                {n: 'Devanture de bois peint aux lettres dorées', t: 'Façade de boutique en bois rapportée sur le mur, très courante au XIXᵉ siècle ; seule, elle date mal.', cert: S, svg: 'shopfront', w: W('Devanture'), c: {sorte: 'Vitrine'}},
                {n: 'Store en toile au-dessus de la vitrine', t: 'Protège la marchandise du soleil ; il existe depuis longtemps.', cert: S, w: W('Auvent'), c: {sorte: 'Vitrine'}},
                {n: '« Carotte » rouge du bureau de tabac', t: 'L’enseigne en losange allongé des bureaux de tabac français.', from: 1906, w: W('Carotte_des_débits_de_tabac'), c: {sorte: 'Enseigne'}},
                {n: 'Magasin en libre-service', t: 'Les clients se servent eux-mêmes avec un panier : apparu en France après la guerre.', from: 1948, w: W('Libre-service'), c: {sorte: 'Façon de vendre'}},
                {n: 'Supermarché', t: 'Grand magasin d’alimentation en libre-service avec caisses à la sortie ; le premier en France ouvre à la fin des années 1950.', from: 1957, cert: S, w: W('Supermarché'), c: {sorte: 'Façon de vendre'}}]},
        /* 6 */ animaux: {icon: '🐄', title: 'Animaux et races locales', kind: 'lieu', cert: S, intro: 'Une race locale vivait surtout dans sa région d’origine : un indice de lieu, « Supposé ». Cherche la race dans les données de l’app (🐄 Bêtes et cultures).', tools: ['races'],
            crit: [['espece', '🐾', 'Espèce'], ['region', '📍', 'Région']], items: [
                {n: 'Vache Salers', t: 'Robe rouge acajou, longues cornes en forme de lyre.', svg: 'cow', w: W('Salers_(race_bovine)'), c: {espece: 'Vache', region: 'Auvergne'}},
                {n: 'Vache normande', t: 'Robe tachetée de brun et de blanc, souvent des « lunettes » sombres autour des yeux.', w: W('Normande_(race_bovine)'), c: {espece: 'Vache', region: 'Normandie'}},
                {n: 'Vache limousine', t: 'Robe d’un roux clair uniforme (« froment »).', w: W('Limousine_(race_bovine)'), c: {espece: 'Vache', region: 'Limousin'}},
                {n: 'Vaches pie noire en grand nombre', t: 'Les troupeaux noir et blanc se répandent dans les fermes laitières surtout dans la seconde moitié du XXᵉ siècle.', from: 1950, w: W('Prim%27Holstein'), c: {espece: 'Vache', region: 'Partout'}},
                {n: 'Cheval percheron', t: 'Grand cheval de trait gris ou noir.', svg: 'horse', w: W('Percheron'), c: {espece: 'Cheval', region: 'Perche'}},
                {n: 'Cheval de Mérens', t: 'Petit cheval noir des Pyrénées ariégeoises.', w: W('Mérens_(cheval)'), c: {espece: 'Cheval', region: 'Pyrénées'}},
                {n: 'Baudet du Poitou', t: 'Grand âne aux longs poils emmêlés.', w: W('Baudet_du_Poitou'), c: {espece: 'Âne', region: 'Poitou'}}]},
        /* 7 */ robes: {icon: '👰', title: 'Robes de mariée, de communion et de deuil', kind: 'gens', cert: S, intro: 'Les habits des grands jours suivent la mode et la région : un indice « Supposé » de date et d’occasion.', fams: ['coiffes'],
            crit: [['occasion', '🎉', 'Occasion']], items: [
                {n: 'Mariée en robe blanche', t: 'Mise à la mode par le mariage de la reine Victoria ; à la campagne, elle ne s’impose souvent qu’au XXᵉ siècle.', from: 1840, svg: 'dress', w: W('Robe_de_mariée'), c: {occasion: 'Mariage'}},
                {n: 'Mariée en robe noire ou sombre', t: 'Longtemps la belle robe de la campagne, portée ensuite le dimanche.', to: 1930, w: W('Robe_de_mariée'), c: {occasion: 'Mariage'}},
                {n: 'Robe de mariée courte (au genou)', t: 'Mode des années 1920, puis des années 1960.', from: 1920, w: W('Robe_de_mariée'), c: {occasion: 'Mariage'}},
                {n: 'Couronne de fleurs d’oranger', t: 'Fleurs (souvent en cire ou en tissu) de la mariée au XIXᵉ et au début du XXᵉ siècle.', w: W('Fleur_d%27oranger'), c: {occasion: 'Mariage'}},
                {n: 'Communiants en aube blanche (garçons et filles pareils)', t: 'L’aube remplace peu à peu la robe des filles et le brassard des garçons, surtout après les années 1960.', from: 1960, w: W('Première_communion'), c: {occasion: 'Communion'}},
                {n: 'Brassard au bras du communiant', t: 'Un ruban noué au bras, sur le costume du garçon.', to: 1975, w: W('Première_communion'), c: {occasion: 'Communion'}},
                {n: 'Voile de crêpe noir et habits noirs', t: 'Le grand deuil des veuves ; les hommes portent un brassard ou un ruban noir.', w: W('Deuil'), c: {occasion: 'Deuil'}}]},
        /* 8 */ classe: {icon: '🏫', title: 'Photos de classe', kind: 'gens', intro: 'Une photo de classe se date souvent toute seule : l’ardoise tenue par un élève porte l’année et le nom de l’école. Sinon, la tenue et le matériel aident.', tools: ['classe'],
            crit: [['indice', '🔎', 'Ce qu’on voit']], items: [
                {n: 'Ardoise avec l’année écrite à la craie', t: 'Lis-la à la loupe : l’année scolaire (« 1912-1913 ») date la photo à un an près.', svg: 'slate', w: W('Photo_de_classe'), c: {indice: 'Un écrit'}},
                {n: 'Blouses des écoliers', t: 'La blouse (noire, grise ou à carreaux) se porte en classe jusque vers les années 1960-1970.', to: 1975, cert: S, w: W('Blouse'), c: {indice: 'La tenue'}},
                {n: 'Stylos à bille sur les pupitres', t: 'Le stylo à bille est permis à l’école en France en 1965 ; avant, la plume et l’encrier.', from: 1965, w: W('Stylo_à_bille'), c: {indice: 'Le matériel'}},
                {n: 'Pupitres à encrier', t: 'Le trou de l’encrier sur le pupitre dit l’époque de la plume.', to: 1970, cert: S, w: W('Encrier'), c: {indice: 'Le matériel'}},
                {n: 'Photo de classe en couleur', t: 'Les photos de classe en couleur se répandent à partir des années 1960-1970.', from: 1960, cert: S, w: W('Photographie_en_couleurs'), c: {indice: 'La photo'}},
                {n: 'Classe mixte', t: 'La mixité est généralisée dans les écoles publiques en 1975 ; les petites écoles de village étaient souvent mixtes bien avant.', cert: S, w: W('Mixité_(éducation)'), c: {indice: 'Les élèves'}}]},
        /* 9 */ bateaux: {icon: '⛵', title: 'Bateaux régionaux', kind: 'lieu', intro: 'Chaque côte et chaque rivière avait ses bateaux : leur forme dit souvent le port, ou la région. Les lettres peintes sur la coque disent le port d’attache (⚓ Lire une coque).', fams: ['vehicles'], tools: ['coque'],
            crit: [['region', '📍', 'Région'], ['sorte', '🗂', 'Sorte']], items: [
                {n: 'Pointu', t: 'Petite barque de pêche pointue aux deux bouts, à voile latine.', svg: 'pointu', w: W('Pointu'), c: {region: 'Méditerranée', sorte: 'Pêche'}},
                {n: 'Gabare', t: 'Bateau à fond plat qui transportait les marchandises sur les rivières.', w: W('Gabare'), c: {region: 'Rivières', sorte: 'Transport'}},
                {n: 'Péniche au gabarit Freycinet', t: 'Péniche de 38,5 m faite pour les écluses mises aux mêmes mesures par la loi Freycinet.', from: 1879, w: W('Gabarit_Freycinet'), c: {region: 'Rivières', sorte: 'Transport'}},
                {n: 'Thonier à voiles (dundee)', t: 'Voilier de pêche au thon aux longues perches (tangons) ; remplacé par les bateaux à moteur au milieu du XXᵉ siècle.', to: 1960, cert: S, w: W('Thonier'), c: {region: 'Atlantique', sorte: 'Pêche'}},
                {n: 'Sinagot', t: 'Bateau de pêche du golfe du Morbihan, à deux voiles au tiers.', w: W('Sinagot'), c: {region: 'Bretagne', sorte: 'Pêche'}},
                {n: 'Bisquine', t: 'Grand voilier de pêche de la baie du Mont-Saint-Michel (Granville, Cancale).', w: W('Bisquine'), c: {region: 'Manche', sorte: 'Pêche'}},
                {n: 'Chalutier à vapeur', t: 'Chalutier avec une cheminée ; la vapeur arrive dans la pêche à la fin du XIXᵉ siècle.', from: 1880, cert: S, w: W('Chalutier'), c: {region: 'Atlantique', sorte: 'Pêche'}}]},
        /* 10 */ avions: {icon: '✈', title: 'Avions, ballons et dirigeables', kind: 'objet', intro: 'Un appareil reconnu ne vole pas avant son premier vol : un « pas avant » sûr. Les lettres peintes dessus : ✈ Lire une immatriculation d’avion.', fams: ['vehicles'], tools: ['avion'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Un avion, quel qu’il soit', t: 'Premier vol motorisé des frères Wright (décembre 1903).', from: 1903, w: W('Wright_Flyer'), c: {sorte: 'Avion à hélice'}},
                {n: 'Monoplan Blériot XI', t: 'Le monoplan qui traverse la Manche en juillet 1909.', from: 1909, svg: 'monoplane', w: W('Blériot_XI'), c: {sorte: 'Avion à hélice'}},
                {n: 'Biplan', t: 'Deux ailes l’une au-dessus de l’autre : la forme la plus courante jusqu’aux années 1930.', from: 1906, svg: 'biplane', w: W('Biplan'), c: {sorte: 'Avion à hélice'}},
                {n: 'Douglas DC-3 (bimoteur de ligne)', t: 'Premier vol en décembre 1935.', from: 1935, w: W('Douglas_DC-3'), c: {sorte: 'Avion à hélice'}},
                {n: 'Caravelle (réacteurs à l’arrière)', t: 'Avion de ligne français ; premier vol en mai 1955.', from: 1955, svg: 'jet', w: W('Sud-Aviation_SE_210_Caravelle'), c: {sorte: 'Avion à réaction'}},
                {n: 'Concorde', t: 'Long nez pointu et ailes en delta ; premier vol en mars 1969.', from: 1969, w: W('Concorde_(avion)'), c: {sorte: 'Avion à réaction'}},
                {n: 'Boeing 747 (bosse sur le dessus)', t: 'Premier vol en février 1969.', from: 1969, w: W('Boeing_747'), c: {sorte: 'Avion à réaction'}},
                {n: 'Dirigeable rigide (zeppelin)', t: 'Premier vol du premier zeppelin en juillet 1900.', from: 1900, w: W('Zeppelin'), c: {sorte: 'Ballon ou dirigeable'}},
                {n: 'Montgolfière', t: 'Premier vol public à Annonay en juin 1783.', from: 1783, w: W('Montgolfière'), c: {sorte: 'Ballon ou dirigeable'}}]},
        /* 11 */ machines: {icon: '🚜', title: 'Machines agricoles', kind: 'objet', intro: 'Une machine reconnue donne un « pas avant » son invention ; dans les campagnes françaises, elle arrive souvent bien plus tard.', fams: ['tools', 'vehicles'],
            crit: [['sorte', '🗂', 'Sorte'], ['force', '⚙', 'Tirée par']], items: [
                {n: 'Moissonneuse-lieuse', t: 'Coupe les blés et lie les gerbes avec de la ficelle (noueur d’Appleby).', from: 1878, cert: S, w: W('Moissonneuse-lieuse'), c: {sorte: 'Récolte', force: 'Chevaux'}},
                {n: 'Batteuse et sa machine à vapeur', t: 'La batteuse, entraînée par une courroie, bat les gerbes dans la cour ; la vapeur, puis le moteur.', from: 1850, cert: S, svg: 'thresher', w: W('Batteuse'), c: {sorte: 'Battage', force: 'Vapeur'}},
                {n: 'Faucheuse à chevaux', t: 'Barre de coupe sur le côté, siège en fer au-dessus des roues.', from: 1850, cert: S, w: W('Faucheuse'), c: {sorte: 'Récolte', force: 'Chevaux'}},
                {n: 'Tracteur', t: 'Les tracteurs se fabriquent en série à la fin des années 1910 ; dans les fermes françaises, surtout après 1945.', from: 1917, cert: S, svg: 'tractor', w: W('Tracteur_agricole'), c: {sorte: 'Traction', force: 'Moteur'}},
                {n: 'Petit tracteur gris Ferguson TE20', t: 'Très répandu en France après la guerre.', from: 1946, w: WE('Ferguson_TE20'), c: {sorte: 'Traction', force: 'Moteur'}},
                {n: 'Moissonneuse-batteuse automotrice', t: 'Coupe et bat en un seul passage ; en France surtout à partir des années 1950.', from: 1938, cert: S, w: W('Moissonneuse-batteuse'), c: {sorte: 'Récolte', force: 'Moteur'}},
                {n: 'Grosses balles rondes de foin', t: 'La presse à balles rondes se répand dans les années 1970.', from: 1972, cert: S, w: WE('Baler'), c: {sorte: 'Récolte', force: 'Moteur'}}]},
        /* 12 */ ponts: {icon: '🌉', title: 'Ponts', kind: 'lieu', intro: 'Un pont a une date de construction : s’il est sur la photo, elle n’est pas d’avant. Les ponts datés de l’app (Wikidata) peuvent se chercher près du lieu supposé.', tools: ['ponts'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Pont suspendu à câbles', t: 'Les premiers ponts suspendus à câbles de fil de fer en France sont ceux des frères Seguin, dans les années 1820.', from: 1823, svg: 'suspension', w: W('Pont_suspendu'), c: {sorte: 'Câbles'}},
                {n: 'Pont de pierre en arches', t: 'La forme la plus ancienne ; seule, elle ne date pas. Cherche le pont dans la liste.', svg: 'arch', w: W('Pont_en_arc'), c: {sorte: 'Pierre'}},
                {n: 'Pont métallique en treillis', t: 'Poutres de fer croisées, souvent pour le chemin de fer, au XIXᵉ siècle.', from: 1840, cert: S, w: W('Pont_en_treillis'), c: {sorte: 'Métal'}},
                {n: 'Pont en béton armé', t: 'Le béton armé se répand dans les ponts à la fin du XIXᵉ siècle.', from: 1890, cert: S, w: W('Béton_armé'), c: {sorte: 'Béton'}},
                {n: 'Pont provisoire militaire (pont Bailey)', t: 'Pont de panneaux d’acier posé à la Libération pour remplacer un pont détruit.', from: 1944, w: W('Pont_Bailey'), c: {sorte: 'Métal'}},
                {n: 'Pont à haubans', t: 'Tablier tenu par des câbles tendus en éventail depuis des pylônes.', from: 1955, cert: S, w: W('Pont_à_haubans'), c: {sorte: 'Câbles'}}]},
        /* 13 */ tombes: {icon: '🪦', title: 'Tombes et cimetières', kind: 'lieu', intro: 'Une tombe photographiée porte souvent des dates : lis-les. Sa forme et ses ornements donnent aussi une époque.', fams: ['churches'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Mention « Mort pour la France »', t: 'Mention créée par une loi de juillet 1915, souvent gravée sur les tombes de soldats.', from: 1915, w: W('Mort_pour_la_France'), c: {sorte: 'Inscription'}},
                {n: 'Cimetière à l’écart des maisons', t: 'Un décret de 1804 veut les cimetières hors des villes et des bourgs ; beaucoup sont déplacés au XIXᵉ siècle.', from: 1804, cert: S, w: W('Cimetière'), c: {sorte: 'Cimetière'}},
                {n: 'Concession perpétuelle (tombe de famille)', t: 'Les concessions de longue durée sont réglées par une ordonnance de 1843.', from: 1843, cert: S, w: W('Concession_funéraire'), c: {sorte: 'Cimetière'}},
                {n: 'Médaillon avec la photo du défunt', t: 'Photo sur porcelaine ou émail fixée sur la tombe : fin XIXᵉ et XXᵉ siècle.', from: 1860, cert: S, svg: 'medallion', w: W('Plaque_funéraire'), c: {sorte: 'Ornement'}},
                {n: 'Couronnes de perles de verre', t: 'Couronnes funéraires en perles enfilées, fréquentes jusqu’au milieu du XXᵉ siècle.', to: 1960, cert: S, w: W('Couronne_mortuaire'), c: {sorte: 'Ornement'}},
                {n: 'Stèle de granit poli', t: 'Les tombes en granit poli foncé se répandent surtout à partir des années 1960-1970.', from: 1960, cert: S, svg: 'stele', w: W('Granite'), c: {sorte: 'Matériau'}}]},
        /* 14 */ obliterations: {icon: '📬', title: 'Oblitérations postales (au dos des cartes)', kind: 'dos', intro: 'Le cachet de la poste donne souvent la ville et le jour ; sa forme donne une époque même quand il est mal lu.', fams: ['stamps'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Losange de petits points avec un petit numéro (« petits chiffres »)', t: 'Le numéro du bureau de poste au milieu d’un losange de points.', from: 1852, to: 1863, svg: 'losange', w: W('Oblitération'), c: {sorte: 'Losange'}},
                {n: 'Losange avec un gros numéro (« gros chiffres »)', t: 'Même losange, numéros plus grands et plus nombreux.', from: 1863, to: 1876, w: W('Oblitération'), c: {sorte: 'Losange'}},
                {n: 'Cachet rond à date', t: 'Le nom de la ville et la date dans un cercle : lis le jour, le mois, l’année.', svg: 'round', w: W('Oblitération'), c: {sorte: 'Cachet rond'}},
                {n: 'Flamme : lignes ondulées ou texte à côté du cachet', t: 'Les oblitérations de machines, avec des lignes ou une flamme d’annonce, se répandent au XXᵉ siècle.', from: 1900, cert: S, svg: 'flamme', w: W('Flamme_postale'), c: {sorte: 'Machine'}},
                {n: 'Code postal à cinq chiffres dans le cachet', t: 'Le code postal à cinq chiffres arrive en France en 1972.', from: 1972, w: W('Code_postal_en_France'), c: {sorte: 'Cachet rond'}}]},
        /* 15 */ montagne: {icon: '⛰', title: 'Profil de montagne à l’horizon', kind: 'lieu', intro: 'La crête des montagnes est une signature : la même ligne ne se voit que depuis quelques endroits. Trace-la sur la photo (✎), puis compare avec une vue en relief dans un outil de cartes.', tools: ['horizon'],
            crit: [['sorte', '🗂', 'Ce qu’on voit']], items: [
                {n: 'Glacier qui descend plus bas qu’aujourd’hui', t: 'Les glaciers des Alpes et des Pyrénées reculent depuis le milieu du XIXᵉ siècle : un grand glacier est un indice de photo ancienne.', cert: S, svg: 'ridge', w: W('Recul_des_glaciers_depuis_1850'), c: {sorte: 'Glacier'}},
                {n: 'Téléphérique de l’Aiguille du Midi (Chamonix)', t: 'Premier tronçon en 1954, jusqu’au sommet en 1955.', from: 1954, w: W('Téléphérique_de_l%27Aiguille-du-Midi'), c: {sorte: 'Construction'}},
                {n: 'Observatoire du pic du Midi de Bigorre', t: 'Les bâtiments du sommet sont construits à la fin du XIXᵉ siècle.', from: 1878, cert: S, w: W('Observatoire_du_Pic_du_Midi'), c: {sorte: 'Construction'}},
                {n: 'Lac de barrage de Serre-Ponçon', t: 'Lac créé par le barrage, rempli vers 1960.', from: 1959, cert: S, w: W('Lac_de_Serre-Ponçon'), c: {sorte: 'Lac'}},
                {n: 'Lac de Tignes (village englouti)', t: 'Le barrage du Chevril noie l’ancien village de Tignes en 1952.', from: 1952, w: W('Barrage_de_Tignes'), c: {sorte: 'Lac'}}],
            note: 'Comparer avec le relief demande un modèle d’altitude (par exemple Copernicus). Sa licence n’a pas pu être relue : l’app ne télécharge rien et n’envoie rien ; tu peux ouvrir toi-même un outil de cartes en relief.',
            links: [[W('Modèle_numérique_de_terrain'), 'Modèle numérique de terrain'], [W('Programme_Copernicus'), 'Programme Copernicus']]},
        /* 16 */ aujourdhui: {icon: '📷', title: 'Ce lieu aujourd’hui (Panoramax)', kind: 'lieu', intro: 'Compare la photo avec une vue d’aujourd’hui prise depuis la rue : ce qui a changé donne des dates. Panoramax est une banque libre de photos de rues ; l’app ne l’interroge pas : tu ouvres toi-même son site.', tools: ['panoramax'],
            crit: [['sorte', '🗂', 'Ce qui a changé']], items: [
                {n: 'Bâtiment disparu aujourd’hui', t: 'Cherche sa date de démolition (🏗 Construction et démolition) : la photo est d’avant.', cert: S, w: W('Démolition'), c: {sorte: 'Bâtiment'}},
                {n: 'Petit rond-point moderne au carrefour', t: 'Les carrefours giratoires se multiplient en France après la règle de priorité aux voitures sur l’anneau (1984).', from: 1984, cert: S, svg: 'roundabout', w: W('Carrefour_giratoire'), c: {sorte: 'Rue'}},
                {n: 'Éoliennes à l’horizon', t: 'Les premiers parcs d’éoliennes de France datent du début des années 1990.', from: 1991, cert: S, svg: 'turbine', w: W('Énergie_éolienne_en_France'), c: {sorte: 'Paysage'}},
                {n: 'Rue en terre ou pavée, goudronnée aujourd’hui', t: 'Le goudron se répand sur les routes au XXᵉ siècle ; seul, ce n’est qu’un indice.', cert: S, w: W('Enrobé_bitumineux'), c: {sorte: 'Rue'}}],
            note: 'Panoramax : la licence des photos et les conditions de son service n’ont pas pu être relues. L’app ne fait donc qu’un lien : rien de ta photo ni de ton arbre n’est envoyé, et les coordonnées ne partent que si tu les recopies toi-même.',
            links: [[W('Panoramax'), 'Panoramax (Wikipédia)']]},
        /* 17 */ instruments: {icon: '🪗', title: 'Instruments de musique régionaux', kind: 'objet', intro: 'Un musicien de fête ou de noce porte souvent l’instrument de son pays : un indice de région, « Supposé ».',
            crit: [['region', '📍', 'Région'], ['sorte', '🗂', 'Sorte']], items: [
                {n: 'Biniou et bombarde', t: 'Le couple de sonneurs bretons : une petite cornemuse et un hautbois.', cert: S, w: W('Biniou'), c: {region: 'Bretagne', sorte: 'Vent'}},
                {n: 'Cabrette', t: 'Cornemuse à soufflet des Auvergnats, jouée aussi dans les bals de Paris.', cert: S, w: W('Cabrette'), c: {region: 'Auvergne', sorte: 'Vent'}},
                {n: 'Vielle à roue', t: 'Une roue frotte les cordes ; jouée en Berry, en Bourbonnais, en Auvergne…', cert: S, svg: 'vielle', w: W('Vielle_à_roue'), c: {region: 'Centre', sorte: 'Cordes'}},
                {n: 'Accordéon diatonique', t: 'Instrument breveté à Vienne en 1829, vite adopté dans les bals de campagne.', from: 1829, svg: 'accordion', w: W('Accordéon_diatonique'), c: {region: 'Partout', sorte: 'Soufflet'}},
                {n: 'Galoubet et tambourin', t: 'Une petite flûte d’une main et un long tambour : la musique de Provence.', cert: S, w: W('Galoubet'), c: {region: 'Provence', sorte: 'Vent'}},
                {n: 'Txistu', t: 'Flûte à trois trous du Pays basque, souvent jouée avec un tambour.', cert: S, w: W('Txistu'), c: {region: 'Pays basque', sorte: 'Vent'}},
                {n: 'Saxophone (fanfare, harmonie)', t: 'Inventé par Adolphe Sax et breveté en 1846.', from: 1846, w: W('Saxophone'), c: {region: 'Partout', sorte: 'Vent'}}]},
        /* 18 */ journal: {icon: '📰', title: 'Lire une date sur un journal ou une affiche', kind: 'texte', intro: 'Un journal tenu à la main, une affiche sur un mur, un prix : ils peuvent donner l’année, parfois le jour. Agrandis bien et recopie ce que tu lis.', tools: ['journaux', 'affiches'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Date imprimée en haut du journal', t: 'Elle date le journal ; la photo est du même jour ou un peu après.', svg: 'paper', w: W('Journal'), c: {sorte: 'Journal'}},
                {n: 'Affiche de mobilisation générale', t: 'Posée dans toutes les communes de France début août 1914.', from: 1914, w: W('Mobilisation_française_de_1914'), c: {sorte: 'Affiche'}},
                {n: 'Prix en « NF » (nouveaux francs)', t: 'Le nouveau franc remplace l’ancien en 1960 ; on écrit « NF » jusqu’en 1963 (parfois un peu plus longtemps).', from: 1960, to: 1963, cert: S, w: W('Franc_français'), c: {sorte: 'Prix'}},
                {n: 'Prix en euros', t: 'Les prix sont affichés en euros à partir de 1999 (avec les francs), seuls en 2002.', from: 1999, w: W('Euro'), c: {sorte: 'Prix'}},
                {n: 'Numéro de téléphone à 8 chiffres', t: 'En France, les numéros passent à 8 chiffres en octobre 1985 et à 10 chiffres en octobre 1996.', from: 1985, to: 1996, svg: 'phone', w: W('Plan_de_numérotation_en_France'), c: {sorte: 'Téléphone'}},
                {n: 'Numéro de téléphone à 10 chiffres (commence par 0)', t: 'Depuis octobre 1996 en France.', from: 1996, w: W('Plan_de_numérotation_en_France'), c: {sorte: 'Téléphone'}}]},
        /* 19 */ pubs: {icon: '🎨', title: 'Publicités peintes sur les murs', kind: 'texte', intro: 'De grandes réclames peintes sur les pignons vantaient un apéritif, un chocolat, des pneus ou un grand magasin. Recopie le texte : la marque ou le produit donne un « pas avant ».', fams: ['signs'], tools: ['affiches'],
            crit: [['sorte', '🗂', 'Sorte']], items: [
                {n: 'Réclame peinte sur un pignon', t: 'Les murs peints publicitaires sont surtout de la fin du XIXᵉ siècle aux années 1960.', from: 1880, cert: S, svg: 'wall', w: W('Publicité_murale'), c: {sorte: 'Mur peint'}},
                {n: 'Réclame peinte toute fraîche pour un alcool', t: 'La loi Évin (1991) limite fortement la publicité pour l’alcool : une réclame neuve d’alcool est sans doute plus ancienne.', to: 1991, cert: S, w: W('Loi_Évin'), c: {sorte: 'Mur peint'}},
                {n: 'Réclame effacée (« mur fantôme »)', t: 'Une vieille réclame à moitié effacée : le mur existait déjà avant ; la photo peut être bien plus récente.', cert: S, w: WE('Ghost_sign'), c: {sorte: 'Mur fantôme'}},
                {n: 'Plaque émaillée de réclame', t: 'Plaques de tôle émaillée fixées au mur ou sur une boutique, surtout de la fin du XIXᵉ siècle aux années 1950.', from: 1880, cert: S, w: W('Plaque_émaillée'), c: {sorte: 'Plaque émaillée'}},
                {n: 'Panneau d’affichage collé (grand format)', t: 'Affiches collées sur des panneaux de bois ou de métal le long des routes au XXᵉ siècle.', cert: S, w: W('Panneau_publicitaire'), c: {sorte: 'Affiche collée'}}]},
    };
    const ORDER = ['coiffures', 'accessoires', 'robes', 'classe', 'jouets', 'mobilier', 'devantures', 'pubs', 'journal', 'animaux', 'bateaux', 'avions', 'machines', 'instruments', 'ponts', 'tombes', 'obliterations', 'montagne', 'aujourdhui'];
    ext.guides2Data = {GUIDES, ORDER};
})();
