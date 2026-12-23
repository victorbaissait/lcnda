/* LCNDA — 🌍 Diagrammes vus d'en haut, lot A : la Terre, de jour et de nuit (maquette docs/design/diagrammes-vus-den-haut.html, cartes 1, 2 et 7).
 *
 * Le petit fichier (chargé au démarrage) : les noms, l'aide, les tableaux, les réglages et les exemples. Le dessin est dans heritage-diagram-haut-a.js
 * (groupe « haut-a » d'app-a-la-demande.js), demandé la première fois qu'on montre une de ces sortes :
 *   vhpays     Un pays d'autrefois, la nuit d'aujourd'hui : les lumières de la nuit découpées aux frontières d'une année
 *   vhfamille  Si ma famille était un pays : son contour, sa capitale, ses exclaves, son drapeau, sa carte d'identité
 *   vhrelief   Le pays en relief, posé sur la table : montagnes, vallées et tranche épaisse, comme une maquette
 * La carte 5 (« La nuit sous toutes tes cartes ») n'est pas une sorte : elle reste à faire, dans heritage-diagram-fond-carte.js.
 * Essai : tests/test-diagrammes-haut-a.js. Dessins : tests/lib/diagrammes-haut.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, V = ext.vuHaut, Tard = ext.diagramTard;
    if (!V || !Tard) return;
    const F = V.champs, C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra}), v = s => V.vals(s), un = (...l) => s => l.includes(v(s).terr);
    /** un petit bloc fait par le gros fichier (boutons, conseils) : vide tant qu'il n'est pas chargé */
    const bloc = (k, extra = {}) => C('t_' + k, '', 'html', {src: false, html: s => `<div data-vha-bloc="${k}">${ext.diagramHautA?.blocs?.[k]?.(s) || ''}</div>`, ...extra});

    /* ═════════ Le territoire : les mêmes choix pour toutes les cartes du lot (et pour la découpe des fonds de carte) ═════════ */
    const TERR = [['france', 'La France de l’année choisie'], ['auj', 'La France d’aujourd’hui'], ['famille', 'Le pays de ma famille : les départements de « Mes lieux »'], ['region', 'Une région'], ['dep', 'Un département'], ['com', 'Une commune'], ['prov', 'Une province de 1789'], ['gen', 'Une généralité de 1789'], ['dio', 'Un diocèse de 1789'], ['bai', 'Un bailliage de 1789'],
        ['europe', 'Un pays, un royaume, un duché d’Europe, de l’an 1 à 2019'], ['monde', 'Un pays du monde, aujourd’hui'], ['main', 'Une forme dessinée à la main']];
    const NOMME = ['region', 'dep', 'com', 'prov', 'gen', 'dio', 'bai', 'europe', 'monde'];
    const territoire = [F.choix('terr', 'Territoire', TERR), F.mot('nom', 'Son nom', {when: un(...NOMME)}), F.plage('an', 'Année', 1766, 2026, 1, 1811, {when: un('france')}), F.nombre('anE', 'Année, de 1 à 2019', {def: 1600, when: un('europe')}), F.oui('poser', 'Poser les points sur l’image', false, {when: un('main')}), bloc('terr', {when: un(...NOMME, 'main')})];
    const LIEUX = {key: 'rows', label: 'Mes lieux', cols: [C('lieu', 'Lieu', 'text', {ph: 'Ussel'}), C('n', 'Événements', 'number'), C('br', 'Branche'), C('de', 'Depuis', 'text', {ph: '1702'}), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]};
    const FORME = {key: 'forme', label: 'Ma forme, point par point', max: 400, cols: [C('lat', 'Latitude', 'number', {ph: '45.55'}), C('lon', 'Longitude', 'number', {ph: '2.31'})]};
    const lieu = (l, n, br, de, lat, lon) => ({lieu: l, n: String(n), br, de: String(de), lat: String(lat), lon: String(lon)});
    /** l'exemple de la forme à la main : les plateaux, de Limoges à Aurillac */
    const forme = () => [[45.95, 1.15], [46.02, 1.6], [45.86, 2.1], [45.72, 2.62], [45.35, 2.72], [44.98, 2.6], [44.86, 2.2], [45, 1.75], [45.12, 1.38], [45.5, 1.12]].map(([lat, lon]) => ({lat: String(lat), lon: String(lon)}));
    const lum1 = c => { const n = parseInt(String(c).slice(1), 16) || 0; return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; }, lum = s => v(s).lum === 'perso', L = s => v(s).lieux, aPlat = s => v(s).dessin !== 'photo', decoupe = s => aPlat(s) || v(s).reste !== 'lumieres';

    const defs = {
        vhpays: {
            icon: '🌃', label: 'Un pays d’autrefois, la nuit d’aujourd’hui', group: 'Lieux', multi: false, multiWhy: 'Un seul pays par image : pour en comparer deux, fais deux diagrammes et mets-les côte à côte dans une planche.', noLegend: false,
            help: 'Tu choisis une année et un territoire : l’app découpe les lumières de la nuit d’aujourd’hui aux frontières de l’époque. La France de 1766 à aujourd’hui, une province, un duché, un pays d’Europe de l’an 1 à 2019, un département, une commune, ou une forme dessinée à la main. Deux dessins : à plat, où chaque lumière est un petit carré, ou la vraie photo de nuit. Appuie sur ▶ : les frontières bougent, avec une phrase à chaque changement. ✓ on comprend d’un coup d’œil ce que couvrait un pays disparu · ✗ avant 1816, les frontières sont approchées, et c’est écrit dessous.',
            haut: {plat: true, sans: ['me', 'vv', 'hasard']},
            grids: [LIEUX, FORME],
            sample: () => ({o: {title: 'L’Empire de 1811, vu de nuit aujourd’hui', time: {from: 1789, to: 1816, step: 1}}, forme: forme(),
                rows: [lieu('Ussel', 38, 'Mazaud', 1640, 45.548, 2.309), lieu('Tulle', 14, 'Lacombe', 1702, 45.267, 1.772), lieu('Limoges', 9, 'Lacombe', 1761, 45.834, 1.262), lieu('Bordeaux', 6, 'Durand', 1788, 44.838, -.579), lieu('Paris', 22, 'Mazaud', 1806, 48.857, 2.352), lieu('Anvers', 2, 'Valombre', 1809, 51.221, 4.4), lieu('Rome', 1, 'Valombre', 1810, 41.893, 12.483), lieu('Hambourg', 1, 'Durand', 1812, 53.55, 9.993)]}),
            options: [F.choix('dessin', 'Le dessin', [['', 'À plat : le pays en noir, ses lumières en petits carrés'], ['photo', 'La vraie photo de nuit, vue de l’espace']]), ...territoire,
                F.choix('lum', 'Lumières', [['naturelle', 'Jaunes, comme des lampes'], ['glace', 'Blanches : très net imprimé'], ['braise', 'Orange, comme des braises'], ['perso', 'De la couleur que je veux']]), F.coul('lumC', 'Couleur des lumières', '#7dffb0', {when: lum}),
                F.choix('reste', 'Autour du pays', [['gris', 'Les pays voisins, en gris'], ['lumieres', 'Les voisins et leurs lumières (la photo : entière, dans son cadre)'], ['', 'Rien : le pays seul']]), F.plage('marge', 'Place autour du pays, en %', 2, 40, 1, 7), F.oui('date', 'Écrire le pays et son année', true), F.oui('lieux', 'Les lieux de ma famille', true),
                ...F.avances([
                    F.titre('l', 'Les lumières'), F.plage('force', 'Force', .4, 2.4, .05, 1), F.choix('faibles', 'Points faibles', [['', 'Gardés : on voit les villages'], ['peu', 'Un peu effacés'], ['non', 'Effacés : seulement les villes']]), F.plage('trame', 'Taille des carrés', .6, 2.4, .1, 1, {when: aPlat}), bloc('fine', {when: s => !aPlat(s)}),
                    F.titre('p', 'Le pays'), F.coul('ciel', 'Sa couleur', '#000000'), F.plage('trait', 'Le trait de la frontière', 0, 8, .5, 1.5), F.coul('traitC', 'Couleur de ce trait', '#ffffff', {when: s => v(s).trait > 0}), F.oui('pointille', 'La frontière en pointillé', false, {when: s => v(s).trait > 0}),
                    F.plage('halo', 'L’ombre décalée sous le pays', 0, 70, 1, 26, {when: decoupe}), F.coul('haloC', 'Couleur de cette ombre', '#1d4ed8', {when: s => decoupe(s) && v(s).halo > 0}), F.oui('iles', 'Garder les îles', true),
                    F.titre('m', 'Mes lieux', {when: L}), F.choix('marque', 'Forme', [['carre', 'Carré'], ['rond', 'Rond'], ['etoile', 'Étoile'], ['losange', 'Losange'], ['coeur', 'Cœur']], {when: L}), F.plage('taille', 'Taille', .4, 3, .05, 1, {when: L}), F.oui('parNb', 'Plus gros quand il s’y passe plus de choses', true, {when: L}),
                    F.oui('parBr', 'Une couleur par branche', false, {when: L}), F.coul('lieuC', 'Leur couleur', '#055dff', {when: s => L(s) && !v(s).parBr}), F.choix('noms', 'Leurs noms', [['', 'Écrits, s’il y a la place'], ['trois', 'Les trois plus grands'], ['non', 'Pas écrits']], {when: L}),
                    F.titre('a', 'Les années', {when: un('france', 'europe')}), bloc('annees', {when: un('france', 'europe')}), F.plage('arret', 'Arrêt sur les dates importantes, en années', 0, 10, 1, 2, {when: un('france', 'europe')}),
                    F.choix('phrase', 'La phrase de chaque changement', [['', 'Reste jusqu’au changement suivant'], ['moment', 'Le temps de l’arrêt'], ['non', 'Pas écrite']], {when: un('france', 'europe')}), F.choix('cadre', 'Quand les années défilent', [['', 'Le cadre ne bouge pas : on compare'], ['suit', 'Le cadre suit le pays']], {when: un('france', 'europe')})])],
            time: {range: s => ext.diagramHautA?.annees?.(s) || (v(s).terr === 'france' ? [1766, 2026] : []), at: (s, an) => ext.diagramHautA?.aLAnnee?.(s, an) || {...s, o: {...s.o, __year: an}}},
            apps: [['tree', '🌳 Les lieux de mes ancêtres'], ['all', '👥 Les lieux de toute ma base'], ['births', '👶 Les lieux de naissance de mes ancêtres']],
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', voisins: 'Les pays voisins', ombre: 'L’ombre du pays', pays: 'Le pays', photo: 'La photo de nuit', contour: 'La frontière', lumieres: 'Les lumières', lieu: 'Les lieux de ma famille', nom: 'Les noms des lieux', date: 'Le pays et son année', phrase: 'La phrase du changement'},
        },
    };
    /* ═════════ 2. Si ma famille était un pays ═════════ */
    const LIEUXF = {key: 'rows', label: 'Mes lieux', cols: [C('lieu', 'Lieu', 'text', {ph: 'Ussel'}), C('n', 'Événements', 'number'), C('p', 'Personnes (chacune une seule fois)', 'number'), C('br', 'Branche'), C('de', 'De', 'text', {ph: '1640'}), C('a', 'À', 'text', {ph: '1921'}), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]};
    const CARTE = {key: 'carte', label: 'La carte d’identité, ligne par ligne', max: 40, cols: [C('l', 'Ce qu’elle dit', 'select', {choices: [['libre', 'Ce que j’écris'], ['capitale', 'La capitale'], ['superficie', 'La superficie'], ['sommet', 'Le plus haut sommet'], ['population', 'La population'], ['exclave', 'Les exclaves']]}), C('voir', 'Montrée', 'select', {choices: [['', 'Oui'], ['non', 'Non']]}), C('nom', 'Son nom (vide : le nom habituel)'), C('txt', 'Son texte (vide : calculé)')]};
    const lf = (l, n, p, br, de, a, lat, lon) => ({lieu: l, n: String(n), p: String(p), br, de: String(de), a: String(a), lat: String(lat), lon: String(lon)}), lc = (l, nom, txt = '', voir = '') => ({l, voir, nom, txt});
    const drap = s => v(s).drap !== 'non';
    defs.vhfamille = {
        icon: '🗺', label: 'Si ma famille était un pays', group: 'Lieux', bleed: true, multi: false, multiWhy: 'Un seul pays par image : pour en comparer deux, fais deux diagrammes et mets-les côte à côte dans une planche.', noLegend: true,
        help: 'L’app réunit les communes, les cantons ou les départements où ta famille a vécu, et en fait un pays : son contour, sa capitale (le lieu le plus cité), ses exclaves, son drapeau. Avec sa carte d’identité : superficie, plus haut sommet, population, et les lignes que tu ajoutes (devise, hymne, plat national). ✓ une affiche que personne d’autre n’aura · ✗ le contour suit les limites d’aujourd’hui.',
        haut: {def: {h: 23, v: .2}, sans: ['lumiere', 'matiere', 'hasard'], ratio: .78, encre: s => (v(s).vue === 'nuit' ? '#ffffff' : '#1d1d1f')},
        grids: [LIEUXF, CARTE],
        sample: () => ({o: {title: 'Si ma famille était un pays', pays: 'MAZAUD', time: {from: 1640, to: 1921, step: 4}},
            rows: [lf('Ussel', 38, 21, 'Mazaud', 1640, 1921, 45.548, 2.309), lf('Limoges', 24, 16, 'Lacombe', 1702, 1911, 45.834, 1.262), lf('Guéret', 12, 9, 'Mazaud', 1731, 1889, 46.171, 1.872), lf('Aurillac', 17, 11, 'Durand', 1688, 1876, 44.926, 2.44), lf('Clermont-Ferrand', 14, 10, 'Mazaud', 1766, 1921, 45.778, 3.087), lf('Figeac', 11, 8, 'Durand', 1712, 1893, 44.608, 2.033), lf('Périgueux', 9, 7, 'Lacombe', 1789, 1904, 45.184, .721), lf('Rodez', 8, 6, 'Durand', 1754, 1862, 44.351, 2.573), lf('Angoulême', 7, 5, 'Valombre', 1801, 1898, 45.648, .156), lf('Tulle', 19, 12, 'Lacombe', 1665, 1914, 45.267, 1.772), lf('Paris', 16, 9, 'Mazaud', 1845, 1921, 48.857, 2.352)],
            carte: [lc('capitale', ''), lc('superficie', ''), lc('sommet', ''), lc('population', ''), lc('exclave', ''), lc('libre', 'Devise', 'à écrire'), lc('libre', 'Hymne', '', 'non'), lc('libre', 'Plat national', '', 'non')]}),
        options: [F.mot('pays', 'Nom du pays'), F.choix('maille', 'Le pays est fait de', [['dep', 'Départements : une forme simple, vue de loin'], ['canton', 'Cantons : plus près des villages'], ['com', 'Communes : un archipel, au plus juste']]), F.plage('min', 'Événements qu’il faut pour y entrer', 1, 50, 1, 1), F.mot('br', 'La branche (vide : toutes)'), bloc('branches'), F.nombre('eA', 'L’époque : à partir de'), F.nombre('eB', 'jusqu’à'),
            F.choix('vue', 'Vue', [['nuit', 'De nuit : ses lumières'], ['jour', 'De jour, du satellite'], ['relief', 'En relief : ses montagnes']]), F.oui('idc', 'La carte d’identité', true), bloc('famille'),
            ...F.avances([F.titre('p', 'Le pays'), F.oui('trous', 'Boucher les trous', true), F.choix('excl', 'Îles et exclaves', [['', 'Les proches à leur place, les autres dans un encart'], ['place', 'Toutes à leur vraie place'], ['non', 'Pas dessinées']]), bloc('fine'), F.titre('c', 'La capitale'), F.mot('cap', 'La capitale (vide : le lieu le plus cité)'), bloc('capitale'),
                F.titre('d', 'Le drapeau'), F.choix('drap', 'Modèle', [['h3', 'Trois bandes couchées'], ['v3', 'Trois bandes debout'], ['h2', 'Deux bandes couchées'], ['v2', 'Deux bandes debout'], ['diag', 'En diagonale'], ['tri', 'Un triangle et deux bandes'], ['quart', 'Quatre quartiers'], ['los', 'Un losange'], ['bord', 'Un bord tout autour'], ['rond', 'Un rond au milieu'], ['non', 'Pas de drapeau']]),
                F.coul('dr1', 'Première couleur', '#1f6b4f', {when: drap}), F.coul('dr2', 'Deuxième couleur', '#f4efe2', {when: drap}), F.coul('dr3', 'Troisième couleur', '#d9912b', {when: s => ['h3', 'v3', 'diag', 'tri', 'quart'].includes(v(s).drap)}), F.choix('embl', 'Au milieu', [['arbre', 'Un arbre'], ['etoile', 'Une étoile'], ['montagne', 'Une montagne'], ['riviere', 'Une rivière'], ['epi', 'Un épi de blé'], ['cle', 'Une clé'], ['initiale', 'L’initiale du pays'], ['rien', 'Rien']], {when: drap}), F.coul('emblC', 'Sa couleur', '#1f6b4f', {when: s => drap(s) && v(s).embl !== 'rien'}),
                F.oui('plante', 'Planté sur la capitale', true, {when: drap}), bloc('drapeau')])],
        time: {range: s => ext.diagramHautA?.annees?.(s) || [], at: (s, an) => ({...s, o: {...s.o, __year: Math.round(an)}})},
        apps: [['tree', '🌳 Le pays de mes ancêtres'], ['all', '👥 Le pays de toute ma base'], ['births', '👶 Là où sont nés mes ancêtres']],
        pieces: {fond: 'Le pays vu du ciel', reste: 'Autour du pays', halo: 'Le halo', contour: 'Le contour', lieu: 'Les lieux', nom: 'Les noms', encart: 'Les encarts des exclaves', mat: 'Le mât', drapeau: 'Les drapeaux', annee: 'L’année', carton: 'La carte d’identité', ligne: 'Les lignes de la carte d’identité', resume: 'De quoi il est fait'},
    };
    /* ═════════ 7. Le pays en relief, posé sur la table ═════════ */
    const LIEUXR = {...LIEUX, cols: LIEUX.cols.filter(c => !['br', 'de'].includes(c.k))}, lr = (l, n, lat, lon) => ({lieu: l, n: String(n), lat: String(lat), lon: String(lon)});
    const nomsS = s => ['', 'sommets'].includes(v(s).noms);
    defs.vhrelief = {
        icon: '🏔', label: 'Le pays en relief, posé sur la table', group: 'Lieux', bleed: true, multi: false, multiWhy: 'Une seule maquette par image : pour en comparer deux, fais deux diagrammes et mets-les côte à côte dans une planche.', noLegend: true,
        help: 'La France, une région, un département ou le pays de ta famille, avec ses montagnes, ses vallées et une épaisseur, comme une maquette posée sur la table. Vu du satellite, par altitude, d’une seule teinte ou en bois clair ; la tranche en bois, en pierre ou en papier empilé. Appuie sur ▶ : le relief pousse. ✓ très beau en grand sur un mur · ✗ le relief est accentué pour bien se voir.',
        haut: {def: {h: 11, az: 315, v: .3}, sans: ['matiere', 'hasard'], ratio: 1, encre: s => (V.light(s).nuit > .4 || (v(s).table && lum1(v(s).tableC) < 120) ? '#ffffff' : '#1d1d1f')},
        grids: [LIEUXR, FORME],
        sample: () => ({o: {title: 'Le pays MAZAUD, en relief', terr: 'famille'}, forme: forme(),
            rows: [lr('Ussel', 38, 45.548, 2.309), lr('Tulle', 19, 45.267, 1.772), lr('Mende', 6, 44.518, 3.5), lr('Rodez', 8, 44.351, 2.573), lr('Aurillac', 17, 44.926, 2.44), lr('Clermont-Ferrand', 14, 45.778, 3.087), lr('Guéret', 12, 46.171, 1.872), lr('Moulins', 5, 46.565, 3.333), lr('Le Puy-en-Velay', 7, 45.043, 3.885), lr('Cahors', 4, 44.448, 1.441), lr('Saint-Étienne', 9, 45.44, 4.386), lr('Privas', 3, 44.735, 4.599)]}),
        options: [...territoire, F.plage('haut', 'Hauteur du relief', 0, 3, .05, 1), F.choix('couleurs', 'Les couleurs', [['satellite', 'Satellite : comme une photo du ciel'], ['altitude', 'Par altitude : comme dans un atlas'], ['teinte', 'Une seule teinte : sobre, très net imprimé'], ['bois', 'Bois clair : une maquette d’architecte']]), F.coul('teinte', 'La teinte', '#8fae7d', {when: s => v(s).couleurs === 'teinte'}),
            F.choix('matiere', 'La tranche', [['bois', 'En bois'], ['pierre', 'En pierre'], ['papier', 'En papier empilé']], {when: s => v(s).ep > 0}), F.choix('noms', 'Les noms', [['', 'Les plus hauts sommets et mes lieux'], ['sommets', 'Les plus hauts sommets'], ['lieux', 'Mes lieux'], ['non', 'Aucun']]),
            ...F.avances([F.titre('r', 'Le relief'), F.oui('ombres', 'Les montagnes font de l’ombre', true), bloc('lumiere'), F.plage('nbS', 'Combien de sommets', 1, 30, 1, 5, {when: nomsS}), F.oui('lim', 'Les limites des départements', true, {when: s => !un('dep', 'com')(s)}), bloc('fine'),
                F.titre('t', 'La tranche et la table'), F.plage('ep', 'Épaisseur', 0, 80, 1, 26), F.oui('table', 'La table dessous', true), F.coul('tableC', 'Couleur de la table', '#e8decb', {when: s => v(s).table})])],
        animParams: [{key: 'avance', label: 'Le relief pousse', min: 0, max: 1, step: .01, default: 1}],
        apps: [['tree', '🌳 Les lieux de mes ancêtres'], ['all', '👥 Les lieux de toute ma base'], ['births', '👶 Là où sont nés mes ancêtres']],
        pieces: {fond: 'La table', ombre: 'L’ombre sur la table', tranche: 'La tranche', pays: 'Le pays', limites: 'Les limites des départements', lueur: 'La lumière du soir', brume: 'La brume', sommet: 'Les sommets', lieu: 'Les lieux', nom: 'Les noms'},
    };
    Tard.declare('haut-a', defs);
    // la fenêtre du diagramme : gardée à portée des boutons (les blocs, les clics sur l'image), même avant que le gros fichier soit là
    Object.keys(defs).forEach(k => { const K = ext.diagramRender.KINDS[k], a0 = K.afterDraw; K.afterDraw = (prev, api) => { if (prev) prev._vhaApi = api; a0?.(prev, api); ext.diagramHautA?.apres?.(prev, api); }; });
    ext.diagramHautADef = {TERR, NOMME, territoire, FORME, forme};
})();
