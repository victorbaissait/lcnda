/* LCNDA — 🔵 Carte à pastilles : nom, aide, tableau, réglages et exemples (petit fichier, au démarrage).
 * Le dessin et « Partir des données » sont dans heritage-diagram-pastilles.js, chargé la première fois (ext.diagramTard, groupe pastilles) ;
 * le calcul est dans app-pastilles-core.js ; le serveur : lib/diagram_pastilles.php.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis, ext = root.LCNDA_EXT, TD = ext?.diagramTard, GC = ext?.diagramCartes; if (!TD || !GC?.mapOpts) return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const C = (k, label, type = 'text', x = {}) => ({k, label, type, ...x});
    const o = (s, k) => String(s?.o?.[k] ?? '');
    const adv = list => [C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false}), ...list.map(x => ({...x, when: s => !!s?.o?.adv && (!x.when || x.when(s))}))];
    const COULEURS = ['#d93636', '#2878c8', '#f2c230', '#198754', '#7c3aed', '#e87818', '#db2777', '#0f766e', '#7c4a24', '#4b5563'];
    const CARTE = GC.mapOpts().filter(x => !['idf', 'parentLines', 'parentW', 'parentC', 'context', 'sea', 'seaColor', 'height'].includes(x.k));

    const OPTIONS = [C('title', 'Titre'), ...CARTE,
        C('quelles', 'Quelles zones ?', 'select', {choices: [['', 'Toutes les zones de la carte'], ['autour', 'Autour d’un lieu'], ['choix', 'Celles que je choisis'], ['chiffres', 'Seulement celles qui ont un chiffre']]}),
        C('lieu', 'Le lieu (nom d’une zone, d’une commune, ou « latitude, longitude »)', 'text', {when: s => o(s, 'quelles') === 'autour'}),
        C('km', 'Jusqu’à combien de kilomètres', 'number', {min: 1, max: 20000, def: 50, when: s => o(s, 'quelles') === 'autour'}),
        C('zonesSel', 'Les zones choisies (noms ou codes, un point-virgule entre deux)', 'text', {when: s => o(s, 'quelles') === 'choix'}),
        C('choisir', 'Choisir en touchant la carte (toutes les zones se montrent ; décoche quand c’est fini)', 'check', {def: false, when: s => o(s, 'quelles') === 'choix'}),
        C('compte', 'Ce que montrent les ronds', 'select', {choices: [['', 'Des quantités : 1 rond = un nombre'], ['parts', 'Des parts : le même nombre de ronds partout']]}),
        C('unite', '1 rond = (vide : tout seul)', 'number', {min: 1, max: 1000000, ph: 'auto', when: s => o(s, 'compte') !== 'parts'}),
        C('part', 'Combien de ronds par zone', 'select', {choices: [['10', '10 ronds (1 rond = 10 %)'], ['20', '20 ronds (1 rond = 5 %)'], ['50', '50 ronds (1 rond = 2 %)'], ['100', '100 ronds (1 rond = 1 %)']], def: '20', when: s => o(s, 'compte') === 'parts'}),
        C('mot', 'Ce que compte un rond', 'select', {choices: [['', 'Des unités'], ['personnes', 'Des personnes'], ['voix', 'Des voix'], ['actes', 'Des actes'], ['maisons', 'Des maisons'], ['autre', 'Mon mot']]}),
        C('motLibre', 'Mon mot, au pluriel (ex. : sièges)', 'text', {when: s => o(s, 'mot') === 'autre'}),
        C('chiffres', 'Chiffres écrits à côté du nom', 'select', {choices: [['', 'Le total'], ['aucun', 'Rien'], ['part', 'La part de la première catégorie'], ['tous', 'Le total et la part de la première']]}),
        C('loupe', 'La loupe (pour les zones trop petites)', 'select', {choices: [['', 'Toute seule · ✓ les zones serrées se lisent · ✗ prend de la place'], ['non', 'Jamais · ✓ une seule carte · ✗ des traits plus longs'], ['moi', 'Sur les zones que je choisis · ✓ ton choix · ✗ à régler']]}),
        C('loupeZ', 'Les zones de la loupe (un point-virgule entre deux)', 'text', {when: s => o(s, 'loupe') === 'moi'}),
        C('choisirLoupe', 'Choisir en touchant la carte', 'check', {def: false, when: s => o(s, 'loupe') === 'moi'}),
        C('noms', 'Noms des zones', 'select', {choices: [['', 'Tous (quand ils tiennent)'], ['chiffres', 'Ceux qui ont un chiffre'], ['non', 'Aucun']]}),
        C('courts', 'Noms courts (le code ou les premières lettres)', 'check', {def: false, when: s => o(s, 'noms') !== 'non'}),
        C('vides', 'Catégories en ronds vides, « à trouver » (noms, un point-virgule entre deux)'),
        ...adv([
            C('rang', 'Rangement des ronds', 'select', {choices: [['', 'En paquet'], ['lignes', 'Une ligne par catégorie'], ['colonnes', 'En colonnes par catégorie'], ['triangle', 'En triangle'], ['rond', 'En rond'], ['demi', 'En demi-cercle'], ['ligne', 'Tous sur une seule ligne']]}),
            C('parRang', 'Ronds par rangée (vide : tout seul)', 'number', {min: 1, max: 30}),
            C('ordre', 'Ordre des catégories', 'select', {choices: [['', 'Comme dans le tableau'], ['nombre', 'La plus nombreuse d’abord, dans chaque zone']]}),
            C('ordreCats', 'Mon ordre (noms des catégories, un point-virgule entre deux)'),
            C('taille', 'Taille des ronds', 'range', {min: .6, max: 2, step: .05, def: 1}),
            C('jeton', 'Forme', 'select', {choices: [['', 'Rond'], ['carre', 'Carré'], ['losange', 'Losange'], ['anneau', 'Anneau'], ['hexa', 'Hexagone'], ['pion', 'Pion'], ['coeur', 'Cœur'], ['etoile', 'Étoile']]}),
            C('contour', 'Épaisseur des contours', 'range', {min: .8, max: 4, step: .1, def: 2.4}),
            C('initiales', 'Initiales de la catégorie dans les ronds', 'check', {def: false}),
            C('reste', 'Ce qui reste d’une unité', 'select', {choices: [['', 'Arrondi : que des ronds entiers'], ['entame', 'Un rond entamé · ✓ rien n’est perdu · ✗ moins facile à compter']], when: s => o(s, 'compte') !== 'parts'}),
            C('fond', 'Couleur de chaque zone', 'select', {choices: [['', 'La teinte de la catégorie en tête'], ['pale', 'Pâle, la même partout'], ['blanc', 'Aucune'], ['total', 'Plus foncée quand il y en a plus'], ['main', 'À la main']]}),
            C('couleursZ', 'Mes couleurs (« zone = #d93636 », un point-virgule entre deux)', 'text', {when: s => o(s, 'fond') === 'main'}),
            C('traitC', 'Traits entre les zones', 'color', {def: '#ffffff'}), C('sansOmbre', 'Sans l’ombre bleue', 'check', {def: false}), C('ombreC', 'Couleur de l’ombre', 'color', {def: '#055dff', when: s => !s?.o?.sansOmbre}),
            C('dispo', 'La liste sous la carte', 'select', {choices: [['', 'Toute seule, quand il y a trop de zones'], ['liste', 'Toujours'], ['carte', 'Jamais']]}),
            C('maxZones', 'Au-delà de combien de zones avec un chiffre on passe à la liste', 'number', {min: 5, max: 150, def: 150}),
        ])];

    /* ── les exemples : noms et nombres inventés ── */
    const fait = (title, cats, data, x = {}) => () => ({o: {title, map: 'fr', level: 'reg', ...x}, series: cats.map(([name, color]) => ({name, color})),
        rows: data.map(([label, ...v]) => ({label, ...Object.fromEntries(v.map((n, i) => ['s' + i, n]))}))});
    const election = fait('Une élection : la part de chaque liste (résultats inventés)', [['Liste du Moulin', '#2878c8'], ['Liste du Pont', '#e87818'], ['Liste de la Halle', '#198754'], ['Liste des Prés', '#f2c230']],
        [['Île-de-France', 2140, 1310, 980, 520], ['Centre-Val de Loire', 330, 410, 190, 160], ['Normandie', 510, 470, 260, 330], ['Hauts-de-France', 980, 620, 710, 390], ['Grand Est', 890, 930, 420, 510], ['Bretagne', 470, 390, 760, 180],
            ['Nouvelle-Aquitaine', 820, 1090, 560, 430], ['Occitanie', 760, 690, 520, 880], ['Auvergne-Rhône-Alpes', 1240, 880, 910, 640], ['Provence-Alpes-Côte d’Azur', 960, 570, 340, 910], ['Corse', 40, 30, 20, 60]], {compte: 'parts', part: '20', chiffres: 'part', mot: 'voix'});
    const siecles = fait('Nos actes, région par région', [['Avant 1700', '#7c4a24'], ['1700-1799', '#e87818'], ['1800-1899', '#2878c8'], ['Après 1900', '#198754']],
        [['Nouvelle-Aquitaine', 18, 64, 92, 21], ['Occitanie', 4, 22, 37, 9], ['Auvergne-Rhône-Alpes', 9, 31, 44, 12], ['Île-de-France', 0, 6, 25, 30], ['Bretagne', 2, 11, 8, 3]], {mot: 'actes'});
    const actes = fait('Nos actes : trouvés, à vérifier, à trouver', [['Acte trouvé', '#198754'], ['À vérifier', '#f2c230'], ['À trouver', '#ffffff']],
        [['19', 34, 8, 12], ['23', 15, 3, 9], ['87', 21, 6, 4], ['24', 7, 2, 11], ['46', 5, 1, 3]], {level: 'dep', quelles: 'chiffres', vides: 'À trouver', mot: 'actes'});
    const monde = fait('Ceux de la famille partis dans le monde', [['Avant 1850', '#0f766e'], ['De 1850 à 1899', '#e87818'], ['Depuis 1900', '#7c3aed']],
        [['Canada', 3, 2, 1], ['États-Unis', 1, 7, 4], ['Argentine', 0, 6, 2], ['Algérie', 2, 9, 3], ['Brésil', 0, 2, 0], ['Australie', 0, 1, 2]], {map: 'monde', level: 'pays', quelles: '', mot: 'personnes'});

    TD.declare('pastilles', {pastilles: {icon: '🔵', label: 'Carte à pastilles (des ronds rangés dans chaque zone)', group: 'Cartes',
        help: 'Chaque zone porte son paquet de ronds bien rangés, une couleur par catégorie : on peut les compter.',
        grids: [{key: 'rows', label: 'Les zones et leurs chiffres (une colonne par catégorie)', series: true, cols: [C('label', 'Zone (nom ou code : 35, Bretagne, Canada…)')]}],
        options: OPTIONS, sample: election, couleurs: COULEURS,
        presets: [{id: 'election', icon: '🗳', label: 'Carte à pastilles : une élection (parts)', sample: election}, {id: 'siecles', icon: '🔵', label: 'Carte à pastilles : nos actes par siècle', sample: siecles},
            {id: 'actes', icon: '🔵', label: 'Carte à pastilles : trouvé et à trouver', sample: actes}, {id: 'monde', icon: '🔵', label: 'Carte à pastilles : partis dans le monde', sample: monde}],
        pieces: {zone: 'Les zones', paquet: 'Les paquets de ronds', rond: 'Chaque rond', nom: 'Les noms et les chiffres', trait: 'Les traits', loupe: 'La loupe', liste: 'La liste sous la carte', note: 'La phrase et la source'},
        animParams: [{key: 'avance', label: 'Les ronds arrivent zone par zone', min: 0, max: 1, step: .01, default: 1}],
        describe: s => T('Carte à pastilles : {n}.', {n: root.LCNDA_APP?.plural ? root.LCNDA_APP.plural((s.rows || []).length, T('zone'), T('zones')) : (s.rows || []).length})}});
    const brancher = () => { const B = ext.animeConstruit?.BUILD; if (B && !B.pastilles) B.pastilles = 10; };
    brancher(); if (root.document && root.document.readyState !== 'complete') root.document.addEventListener?.('DOMContentLoaded', brancher);
})();
