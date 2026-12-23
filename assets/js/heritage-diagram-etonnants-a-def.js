/* LCNDA — 📊 Diagrammes étonnants, 1re partie : des objets (la déclaration ; le dessin est dans heritage-diagram-etonnants-a.js, chargé à la demande).
 *   🧊 eticeberg    — L’iceberg des ancêtres : hors de l’eau ceux que l’on connaît, sous l’eau ceux qui restent à trouver (surfaces justes) ;
 *   🎐 etmobile     — Le mobile suspendu : 1 à 16 pièces pesées, chaque barre penche vraiment du côté le plus lourd ;
 *   ⚙️ etengrenages — Les engrenages : une famille = une roue, une dent = une personne, un mariage = l’endroit où deux roues se touchent ;
 *   🥣 etbol        — Le bol réparé à l’or : un morceau par branche, une couture d’or par lien retrouvé ;
 *   🦋 etpapillons  — La vitrine aux papillons : un papillon par couple, une aile pour chacun ;
 *   🗝 ettrousseau  — Le trousseau des maisons : une clé par maison, une dent par année.
 * Chaque dessin est fait de morceaux nommés (ext.diagramTard.pc) : « 🎨 Refaire le dessin » les déplace, les recolore, les réécrit, les cache.
 * À charger après heritage-diagram-tard.js. Essai : tests/test-diagrammes-etonnants-a.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const Tard = ext.diagramTard, H = ext.diagramLot17?.H; if (!Tard || !H || ext.diagramRender?.KINDS?.eticeberg) return;
    const {i18n, C, rowsOf, yearOf, PALETTE_OPT} = H;
    const A = (k, label, type, extra = {}) => C(k, label, type, {...extra, adv: true}); // réglage avancé : après les simples
    const SIDES = {choices: [['', '—'], ['pere', 'Côté père'], ['mere', 'Côté mère']]};
    const AV = label => ({key: 'avance', label, min: 0, max: 1, step: .01, default: 1});
    const LOOP = (key, label, perSecond) => ({key, label, min: 0, max: 1, step: .01, default: 0, wrap: true, auto: {perSecond}});
    const pal = when => ({...PALETTE_OPT, when, adv: true});

    /* ═════════ Les exemples (familles inventées) ═════════ */
    const sampleIceberg = () => ({o: {title: i18n('La partie cachée de l’iceberg')}, rows: [2, 4, 8, 14, 22, 26, 19].map((n, i) => ({gen: String(i + 2), known: String(n), total: String(2 ** (i + 1)), side: '', name: ''}))});
    const sampleMobile = () => ({o: {title: i18n('Le mobile de mes grands-parents'), unit: i18n('ancêtres')}, rows: [['MAZAUD', 38, 'pere'], ['LACOMBE', 21, 'pere'], ['DURAND', 17, 'mere'], ['VALOMBRE', 9, 'mere']].map(([name, w, side]) => ({name, weight: String(w), side, color: ''}))});
    const sampleGears = () => ({o: {title: i18n('Quatre familles, trois mariages'), unit: i18n('personnes')}, rows: [['MAZAUD', 28], ['LACOMBE', 18], ['DURAND', 22], ['VALOMBRE', 14]].map(([name, n]) => ({name, n: String(n), color: ''})),
        links: [['MAZAUD', 'DURAND', 1851, 'Tulle'], ['MAZAUD', 'LACOMBE', 1874, 'Ussel'], ['DURAND', 'VALOMBRE', 1903, 'Figeac']].map(([a, b, y, place]) => ({a, b, year: String(y), place}))});
    const sampleBowl = () => ({o: {title: i18n('Neuf branches, recollées à l’or')}, rows: [['Tulle', '', 2009], ['Ussel', '', 2011], ['Brive', 'trouver', ''], ['Figeac', '', 2014], ['Cahors', '', 2016], ['Thiers', 'suppose', ''], ['Souillac', 'trouver', ''], ['Aurillac', '', 2019], ['Paris', '', 2022]].map(([name, state, y]) => ({name, state, year: String(y), color: ''}))});
    const sampleMoths = () => ({o: {title: i18n('Six couples, douze ailes'), plaque: i18n('Les couples de la famille')}, rows: [['MAZAUD', 71, 'LACOMBE', 58, 1748, 'Tulle', 7, 3, 'pere'], ['DURAND', 64, 'VALOMBRE', 79, 1776, 'Figeac', 5, 1, 'mere'], ['MAZAUD', 68, 'DURAND', 85, 1809, 'Ussel', 6, 2, 'pere'], ['LACOMBE', 49, 'VALOMBRE', 82, 1843, 'Cahors', 3, 0, 'mere'], ['MAZAUD', 71, 'VALOMBRE', 66, 1872, 'Tulle', 4, 0, 'pere'], ['DURAND', 28, 'LACOMBE', 77, 1908, 'Paris', 1, 0, 'mere']]
        .map(([a, la, b, lb, year, place, kids, dead, side]) => ({a, la: String(la), b, lb: String(lb), year: String(year), place, kids: String(kids), dead: String(dead), side}))});
    const sampleKeys = () => ({o: {title: i18n('Les maisons de Jeanne MAZAUD'), who: 'Jeanne MAZAUD'}, rows: [['Ussel, ferme du Puy', 1874, 1887, 1887, 'clover'], ['Tulle, chez ses patrons', 1887, 1897, 1891, ''], ['Tulle, rue des Portes', 1897, 1914, 1914, ''], ['Figeac, l’épicerie', 1914, 1940, 1931, ''], ['Paris, chez sa fille', 1940, 1951, 1951, '']].map(([place, a, b, s, bow]) => ({place: i18n(place), from: String(a), to: String(b), seen: String(s), bow, color: ''})),
        marks: [[1874, 'Naissance'], [1897, 'Mariage'], [1898, 'Naissance de Louis'], [1901, 'Naissance de Marie'], [1904, 'Naissance de Paul'], [1916, 'Veuve'], [1926, 'Premier petit-enfant'], [1951, 'Décès']].map(([y, w]) => ({year: String(y), what: i18n(w)}))});

    Tard.declare('etonnants-a', {
        eticeberg: {icon: '🧊', label: 'L’iceberg des ancêtres', group: 'Ma recherche', sample: sampleIceberg, noLegend: true,
            help: 'Hors de l’eau, les ancêtres que tu connais ; sous l’eau, ceux qui restent à trouver. Une couche par génération, et chaque ancêtre occupe la même surface en haut et en bas : le dessin ne triche pas. Au-delà de 10 générations, la partie cachée écrase tout : montre moins de générations.',
            grids: [{key: 'rows', label: 'Les générations', cols: [C('gen', 'Génération', 'number'), C('known', 'Connus', 'number'), C('total', 'En tout (vide = calculé)', 'number'), C('side', 'Côté', 'select', SIDES), C('name', 'Un autre nom (si tu veux)')]}],
            options: [C('gens', 'Générations montrées', 'range', {min: 2, max: 12, step: 1, def: 8}), C('ice', 'Couleur de la glace', 'color', {def: '#a9d8ef'}),
                C('sky', 'Heure du jour', 'select', {choices: [['', 'Plein jour'], ['aurore', 'Lever du soleil'], ['nuit', 'Nuit']]}),
                C('labels', 'Étiquettes', 'select', {choices: [['', 'Le nom et les nombres'], ['pct', 'Le nom et le pourcentage'], ['name', 'Le nom seulement'], ['none', 'Sans étiquette']]}),
                C('shape', 'Forme de la glace', 'select', {choices: [['', 'Pointue'], ['flat', 'Plate']]}), C('smooth', 'Glace lisse (sans facettes)', 'check'),
                A('two', 'Deux icebergs : côté père et côté mère', 'check'), A('tint', 'Une teinte par génération', 'check'), pal(s => !!s?.o?.tint), A('totals', 'Écrire les deux totaux', 'check', {def: true}),
                A('skyColor', 'Couleur du ciel', 'color', {def: '#74bfea'}), A('seaColor', 'Couleur de la mer', 'color', {def: '#0b5280'}), A('life', 'Poissons et bulles', 'check', {def: true}), A('hills', 'Montagnes au loin', 'check', {def: true}), A('mist', 'Brume', 'check')],
            animParams: [AV('Les ancêtres trouvés, des plus proches aux plus lointains'), LOOP('eau', 'L’eau qui bouge', .16)],
            pieces: {fond: 'Le ciel', astre: 'Le soleil ou la lune', montagnes: 'Les montagnes', mer: 'La mer', connu: 'Les couches hors de l’eau', cache: 'Les couches sous l’eau', vague: 'La ligne d’eau', etiquette: 'Les étiquettes', total: 'Les totaux', poissons: 'Les poissons', bulles: 'Les bulles', brume: 'La brume'},
            multi: false, multiWhy: 'Deux nombres par génération (connus, à trouver) : une autre donnée n’aurait pas sa place dans la glace. Pour comparer, coche « Deux icebergs ».',
            apps: [['tree', '🌳 Mes ancêtres (un nom suffit)'], ['dates', '📅 Mes ancêtres datés (une naissance ou un décès)'], ['acts', '📜 Mes ancêtres avec un acte (au moins une source)'], ['places', '📍 Mes ancêtres dont un lieu est connu'], ['sides', '👪 Deux icebergs : côté père et côté mère']]},

        etmobile: {icon: '🎐', label: 'Le mobile suspendu', group: 'Généalogie', sample: sampleMobile, noLegend: true,
            help: 'Tes grands-parents pendus à un fil. Chaque pièce pèse le nombre que tu choisis (ancêtres connus, actes trouvés, photos…), et chaque barre penche vraiment du côté le plus lourd. Le déséquilibre de tes recherches se voit tout de suite ; pour l’écart exact, lis les nombres. De 1 à 16 pièces : la moitié du tableau à gauche, l’autre à droite.',
            grids: [{key: 'rows', label: 'Les pièces du mobile', max: 16, cols: [C('name', 'Nom de la pièce'), C('weight', 'Poids (nombre)', 'number'), C('side', 'Côté', 'select', SIDES), C('color', 'Couleur', 'color')]}],
            options: [C('unit', 'Ce que pèsent les pièces (ancêtres, actes, photos…)'), C('shape', 'Forme des pièces', 'select', {choices: [['', 'Disques'], ['leaf', 'Feuilles d’arbre'], ['drop', 'Gouttes'], ['frame', 'Médaillons (pour un portrait)']]}),
                C('material', 'Matière', 'select', {choices: [['', 'Émail'], ['wood', 'Bois'], ['brass', 'Laiton']]}), C('colA', 'Couleur du côté père', 'color', {def: '#c5432c'}), C('colB', 'Couleur du côté mère', 'color', {def: '#256a86'}),
                C('colorBy', 'Couleurs', 'select', {choices: [['', 'Par côté'], ['leaf', 'Une par pièce']]}), pal(s => s?.o?.colorBy === 'leaf'),
                A('names', 'Écrire les noms', 'check', {def: true}), A('numbers', 'Écrire les nombres', 'check', {def: true}), A('totals', 'Écrire le total de chaque côté', 'check', {def: true}),
                A('thread', 'Longueur des fils', 'range', {min: .6, max: 1.8, step: .1, def: 1}), A('bar', 'Longueur des barres', 'range', {min: .7, max: 1.1, step: .05, def: 1}),
                A('light', 'Lumière', 'select', {choices: [['', 'Par la fenêtre'], ['none', 'Sans fenêtre'], ['night', 'La nuit']]}), A('shadow', 'Ombres sur le mur', 'check', {def: true}),
                A('wall', 'Couleur du mur', 'color', {def: '#e4d8c6'}), A('threadColor', 'Couleur des fils', 'color', {def: '#4b4540'}), A('barColor', 'Couleur des barres', 'color', {def: '#77777d'})],
            animParams: [AV('Le mobile trouve son équilibre'), LOOP('souffle', 'Un souffle d’air', .14)],
            pieces: {fond: 'Le mur', fenetre: 'La lumière de la fenêtre', crochet: 'Le crochet du plafond', ombre: 'Les ombres', fil: 'Les fils', barre: 'Les barres', piece: 'Les pièces du mobile', nombre: 'Les nombres', nom: 'Les noms', total: 'Les totaux'},
            multi: false, multiWhy: 'Un seul poids par pièce : c’est lui qui fait pencher le mobile. Pour un autre compte, fais un deuxième mobile.',
            apps: [['tree', '🌳 Les ancêtres connus de mes 4 grands-parents'], ['two', '🌳 Côté père, côté mère'], ['eight', '🌳 Les ancêtres connus de mes 8 arrière-grands-parents'], ['acts', '📜 Les actes trouvés (sources)'], ['places', '📍 Les villages différents'], ['years', '⏳ Les années de vie additionnées']]},

        etengrenages: {icon: '⚙️', label: 'Les engrenages des familles', group: 'Couples et familles', sample: sampleGears, noLegend: true,
            help: 'Une famille = une roue. Une dent = une personne. Un mariage = l’endroit où deux roues se touchent. Tout tourne dans le bon sens et à la bonne vitesse : une petite famille fait plus de tours qu’une grande. Si des familles se marient en rond, la machine se bloquerait : le mariage qui ferme le rond devient une courroie.',
            grids: [{key: 'rows', label: 'Les familles', max: 24, cols: [C('name', 'Famille'), C('n', 'Combien (dents)', 'number'), C('color', 'Couleur', 'color')]}, {key: 'links', label: 'Les mariages', cols: [C('a', 'Famille'), C('b', 'Mariée à'), C('year', 'Année'), C('place', 'Lieu')]}],
            options: [C('unit', 'Une dent, c’est… (personnes, enfants…)'), C('metal', 'Métal', 'select', {choices: [['', 'Métaux mélangés'], ['brass', 'Laiton'], ['steel', 'Acier'], ['copper', 'Cuivre']]}),
                C('back', 'Fond', 'select', {choices: [['', 'Platine d’horloge'], ['wood', 'Bois'], ['plan', 'Papier de plan']]}), C('plate', 'Couleur du fond', 'color', {def: '#27313a'}),
                C('plates', 'Plaques des mariages', 'select', {choices: [['', 'Année et lieu'], ['year', 'Année seulement'], ['none', 'Sans plaque']]}), C('speed', 'Vitesse', 'range', {min: .25, max: 4, step: .25, def: 1}),
                A('teeth', 'Forme des dents', 'select', {choices: [['', 'Fines'], ['square', 'Carrées']]}), A('solid', 'Roues pleines (sans rayons)', 'check'), A('counts', 'Écrire le nombre dans la roue', 'check', {def: true}),
                A('mark', 'Une dent repère, pour compter les tours', 'check', {def: true}), A('markColor', 'Couleur de la dent repère', 'color', {def: '#d3352b'}), A('reverse', 'Tourner dans l’autre sens', 'check')],
            animParams: [AV('Les roues, mariage après mariage'), {key: 'tour', label: 'Tours de la première roue', min: 0, max: 20, step: .004, default: 0, auto: {perSecond: .06}}],
            pieces: {fond: 'La platine', vis: 'Les vis', courroie: 'Les courroies', roue: 'Les roues', dent: 'Les dents repères', moyeu: 'Les centres (nom et nombre)', plaque: 'Les plaques des mariages'},
            multi: false, multiWhy: 'Un seul nombre par famille : ses dents, qui donnent la taille et la vitesse de la roue. Pour un autre compte, fais une deuxième machine.',
            apps: [['tree', '🌳 Les familles de mes ancêtres'], ['all', '🌳 Les plus grandes familles de ma base'], ['kids', '👶 Les familles de mes ancêtres : une dent par enfant']]},

        etbol: {icon: '🥣', label: 'Le bol réparé à l’or', group: 'Ma recherche', sample: sampleBowl, noLegend: true,
            help: 'Un bol cassé, recollé à l’or. Chaque morceau est une branche de la famille. Une couture d’or = deux branches retrouvées qui se rejoignent ; une fissure noire = l’une des deux est encore supposée ; un trou = une branche à trouver. La taille d’un morceau ne veut rien dire : elle vient de la cassure.',
            grids: [{key: 'rows', label: 'Les morceaux', max: 16, cols: [C('name', 'Branche, village…'), C('state', 'État', 'select', {choices: [['', 'Retrouvée'], ['suppose', 'Encore supposée'], ['trouver', 'À trouver']]}), C('year', 'Retrouvée en (année)'), C('color', 'Couleur', 'color')]}],
            options: [C('object', 'Objet', 'select', {choices: [['', 'Un bol'], ['plate', 'Une assiette'], ['vase', 'Un vase']]}), C('glaze', 'Couleur de l’émail', 'color', {def: '#2f6b73'}),
                C('seam', 'Coutures', 'select', {choices: [['', 'Or'], ['silver', 'Argent'], ['copper', 'Cuivre'], ['own', 'Ma couleur']]}), C('seamColor', 'Ma couleur des coutures', 'color', {def: '#dba32f', when: s => s?.o?.seam === 'own'}),
                C('seamW', 'Épaisseur des coutures', 'range', {min: 2, max: 14, step: 1, def: 8}), C('seed', 'Casser autrement', 'range', {min: 1, max: 40, step: 1, def: 3}),
                A('break', 'Cassure', 'select', {choices: [['', 'En morceaux'], ['star', 'En étoile']]}), A('names', 'Écrire les noms sur les morceaux', 'check', {def: true}), A('tint', 'Une teinte par branche', 'check'), pal(s => !!s?.o?.tint),
                A('table', 'Table', 'select', {choices: [['', 'Bois sombre'], ['cloth', 'Nappe claire'], ['slate', 'Ardoise'], ['none', 'Sans table']]}), A('light', 'La lumière vient', 'select', {choices: [['', 'De la gauche'], ['right', 'De la droite']]})],
            animParams: [AV('La réparation : les morceaux se rejoignent, puis l’or coule')],
            pieces: {fond: 'La table', ombre: 'L’ombre', pied: 'Le pied', dedans: 'Les morceaux vus à l’intérieur', joint: 'Les coutures vues à l’intérieur', morceau: 'Les morceaux', trou: 'Les trous (à trouver)', couture: 'Les coutures', fissure: 'Les fissures', bord: 'Le bord', reflet: 'Le reflet', nom: 'Les noms'},
            multi: false, multiWhy: 'Un morceau = une branche et son état (retrouvée, supposée, à trouver) : pas une série de chiffres à laquelle ajouter une donnée.',
            apps: [['eight', '🌳 Mes 8 arrière-grands-parents'], ['eight2', '📜 Mes 8 arrière-grands-parents : retrouvés s’ils ont deux sources'], ['sixteen', '🌳 Mes 16 trisaïeuls'], ['places', '📍 Les villages de mes ancêtres'], ['siblings', '👧 Les frères et sœurs d’un ancêtre']]},

        etpapillons: {icon: '🦋', label: 'La vitrine aux papillons', group: 'Couples et familles', sample: sampleMoths,
            help: 'Un papillon par couple, une aile pour chacun. Plus l’aile est grande, plus la vie a été longue. Une tache = un enfant ; une tache vide = un enfant mort jeune (avant 15 ans). Un âge inconnu laisse une aile en pointillé. Très beau imprimé, à encadrer.',
            grids: [{key: 'rows', label: 'Les couples', cols: [C('a', 'Aile gauche'), C('la', 'Ses années', 'number'), C('b', 'Aile droite'), C('lb', 'Ses années', 'number'), C('year', 'Mariage (année)'), C('place', 'Lieu'), C('kids', 'Enfants', 'number'), C('dead', 'Dont morts jeunes', 'number'), C('side', 'Côté', 'select', SIDES)]}],
            options: [C('plaque', 'Texte de la plaque'), C('colorBy', 'Couleur des ailes', 'select', {choices: [['', 'Une par siècle de mariage'], ['side', 'Une par côté (père, mère)'], ['one', 'La même pour tous'], ['each', 'Une par couple']]}),
                C('c1', '1re couleur (1700 et avant, ou côté père)', 'color', {def: '#c98a1f'}), C('c2', '2e couleur (1800, ou côté mère)', 'color', {def: '#2b74c4'}), C('c3', '3e couleur (1900 et après)', 'color', {def: '#c2412d'}),
                C('wings', 'Forme des ailes', 'select', {choices: [['', 'Variées'], ['round', 'Rondes'], ['tail', 'À queue'], ['cut', 'Découpées']]}), C('max', 'Papillons au plus', 'range', {min: 1, max: 40, step: 1, def: 12}), pal(s => s?.o?.colorBy === 'each'),
                A('size', 'La taille d’une aile, c’est', 'select', {choices: [['', 'La durée de la vie'], ['wed', 'L’âge au mariage'], ['years', 'Les années ensemble']]}), A('big', 'Taille des papillons', 'range', {min: .6, max: 1.3, step: .05, def: 1}), A('cols', 'Papillons par rangée (0 = tout seul)', 'range', {min: 0, max: 8, step: 1, def: 0}),
                A('labels', 'Étiquettes', 'select', {choices: [['', 'Imprimées'], ['hand', 'Manuscrites'], ['none', 'Sans étiquette']]}), A('numbers', 'Numéros de collection', 'check'),
                A('frame', 'Cadre', 'select', {choices: [['', 'Bois'], ['black', 'Noir'], ['gold', 'Doré'], ['none', 'Sans cadre (affiche)']]}), A('wood', 'Couleur du bois', 'color', {def: '#7a4a25', when: s => !s?.o?.frame}), A('paper', 'Couleur du papier', 'color', {def: '#f5eedd'}), A('glass', 'Reflet du verre', 'check', {def: true})],
            animParams: [AV('Les couples, dans l’ordre des mariages'), LOOP('ailes', 'Les ailes battent', .5)],
            pieces: {cadre: 'Le cadre', fond: 'Le papier', papillon: 'Les papillons', aile: 'Les ailes', taches: 'Les taches (les enfants)', corps: 'Les corps', etiquette: 'Les étiquettes', plaque: 'La plaque', verre: 'Le reflet du verre'},
            multi: false, multiWhy: 'Chaque papillon montre déjà quatre faits par couple (deux âges, les enfants, la date) : un de plus ne se lirait plus.',
            apps: [['tree', '🌳 Les couples de mes ancêtres'], ['fa', '👪 Les couples du côté de mon père'], ['mo', '👪 Les couples du côté de ma mère'], ['siblings', '👧 Les couples des frères et sœurs d’un ancêtre'], ['all', '🌳 Tous les couples de ma base'], ['wed', '💍 Mes ancêtres : l’âge au mariage'], ['years', '⏳ Mes ancêtres : les années ensemble']]},

        ettrousseau: {icon: '🗝', label: 'Le trousseau des maisons', group: 'Lieux', sample: sampleKeys, noLegend: true,
            help: 'L’anneau est une personne. Chaque clé est une maison où elle a vécu, et chaque dent une année passée là. Une dent longue marque une année importante : naissance, mariage, décès. Entre deux actes, les années sont « estimées » : leurs dents sont creuses. Au-delà de 7 maisons, il faut un deuxième anneau.',
            grids: [{key: 'rows', label: 'Les maisons', cols: [C('place', 'Maison (lieu)'), C('from', 'Arrivée (année)'), C('to', 'Départ (année)'), C('seen', 'Dernière preuve (année)'), C('bow', 'Forme de l’anneau', 'select', {choices: [['', 'Au choix du dessin'], ['round', 'Rond (en ville)'], ['clover', 'Trèfle (une ferme)'], ['cross', 'Quatre lobes'], ['double', 'Double'], ['oval', 'Trois ronds']]}), C('color', 'Couleur', 'color')]},
                {key: 'marks', label: 'Les années importantes', cols: [C('year', 'Année'), C('what', 'Quoi')]}],
            options: [C('who', 'Prénom et nom'), C('metal', 'Métal des clés', 'select', {choices: [['', 'Un métal par lieu'], ['iron', 'Fer'], ['brass', 'Laiton'], ['copper', 'Cuivre']]}), C('wood', 'Couleur du fond', 'color', {def: '#4a2f1d'}),
                C('back', 'Fond', 'select', {choices: [['', 'Table en bois'], ['leather', 'Cuir'], ['slate', 'Ardoise'], ['wall', 'Mur et son clou']]}), C('texts', 'Sur chaque clé', 'select', {choices: [['', 'Le lieu et les années'], ['place', 'Le lieu seulement'], ['years', 'Les années seulement'], ['none', 'Sans texte']]}),
                C('at', 'Année montrée (vide = toute la vie)', 'number'), A('flat', 'Clés plates (modernes)', 'check'), A('dur', 'Écrire le nombre d’années', 'check', {def: true}), A('long', 'Allonger les dents des années importantes', 'check', {def: true}), A('says', 'Écrire les années importantes', 'check'), A('medal', 'Médaillon avec son nom', 'check', {def: true})],
            time: {range: s => { const y = [...rowsOf(s).flatMap(r => [yearOf(r.from), yearOf(r.to)])].filter(v => v !== null); return y.length ? [Math.floor(Math.min(...y)), Math.ceil(Math.max(...y))] : [NaN, NaN]; }, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
            pieces: {fond: 'La table', clou: 'Le clou', ombre: 'Les ombres', anneau: 'L’anneau', medaillon: 'Le médaillon', cle: 'Les clés', dents: 'Les dents (les années)', nom: 'Les noms des maisons', duree: 'Les nombres d’années', annee: 'Les années importantes'},
            multi: false, multiWhy: 'La vie d’une seule personne, maison après maison. Pour en comparer deux, fais deux trousseaux.',
            apps: [['closest', '🌳 Mon ancêtre le plus proche'], ['longest', '🏠 L’ancêtre qui a le plus déménagé'], ['named', '🔎 La personne écrite dans « Prénom et nom » (ajoute son année s’il y a des homonymes)']]},
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /iceberg|partie (cachee|immergee)|ce qui (me )?reste a trouver|ancetres? (inconnus|manquants?|a trouver)/, kind: 'eticeberg', first: true, reason: 'Un iceberg : hors de l’eau ce que tu connais, sous l’eau ce qui reste à trouver.'},
        {rx: /mobile (suspendu|pendu|de mes|des)|equilibre (de mes recherches|entre (mes )?(branches|cotes))|quel cote est le plus/, kind: 'etmobile', first: true, reason: 'Un mobile suspendu, qui penche du côté le plus lourd.'},
        {rx: /engrenages?|roues? dentees?|rouages?|mecanisme d.horloge/, kind: 'etengrenages', first: true, reason: 'Des engrenages : une roue par famille, un mariage là où elles se touchent.'},
        {rx: /repare a l.or|\bbol\b|kintsugi|recolle|morceaux? casses?/, kind: 'etbol', first: true, reason: 'Un bol réparé à l’or : une couture par lien retrouvé.'},
        {rx: /vitrine|(couples?|mariages?).{0,20}papillons?|papillons?.{0,20}(couples?|mariages?)|collection d.insectes/, kind: 'etpapillons', first: true, reason: 'Une vitrine aux papillons : un papillon par couple.'},
        {rx: /trousseau|\bcles?\b|maisons? (ou|de sa vie|successives)|ou (il|elle) a (vecu|habite)|demenagements?/, kind: 'ettrousseau', reason: 'Un trousseau de clés : une clé par maison, une dent par année.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
})();
