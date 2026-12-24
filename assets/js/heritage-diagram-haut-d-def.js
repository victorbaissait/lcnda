/* LCNDA — 🛰 Diagrammes « vus d'en haut », d : les paysages (la déclaration ; le dessin est dans heritage-diagram-haut-d.js, chargé à la demande).
 *   🏘 vhville        — La ville de la famille : un plan de ville à plat, une maison par ancêtre, une rue entre chaque génération, une fenêtre = un enfant (un document, un événement) ;
 *   🌾 vhchamps       — Des champs vus d'avion : la surface de chaque champ est exactement proportionnelle à son nombre ;
 *   🏝 vharchipel     — L'archipel des noms : une île par nom (surface = nombre), les variantes en îlots, les mariages en bateaux ;
 *   🌲 vhforet        — La forêt vue du ciel : un arbre par personne, sa largeur dit les années vécues, sa couleur le siècle ;
 *   🟢 pie@irrigation — Les cercles d'irrigation : un habillage du Camembert, un champ rond par village, par siècle ou par branche.
 * Chaque dessin est fait de morceaux nommés (ext.diagramTard.pc). À charger après heritage-diagram-haut.js. Essai : tests/test-diagrammes-haut-d.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, Tard = ext.diagramTard, V = ext.vuHaut, H = ext.diagramLot17?.H;
    if (!Tard || !V || !H || ext.diagramRender?.KINDS?.vhville) return;
    const F = V.champs, T = H.i18n, C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const si = (k, ...v) => s => v.includes(String(V.vals(s)[k])), oui = k => s => V.vals(s)[k] === true;
    const AV = label => [{key: 'avance', label, min: 0, max: 1, step: .01, default: 1}];
    const hasard = n => { let a = n; return () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; };

    /* ═════════ Les exemples (familles inventées, lieux du Limousin) ═════════ */
    const NOMS = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], ELLES = ['Jeanne', 'Marie', 'Anne', 'Catherine', 'Marguerite', 'Léonarde', 'Rose', 'Louise'], EUX = ['Jean', 'Pierre', 'Léonard', 'Antoine', 'Martial', 'François', 'Louis', 'Étienne'];
    const LIEUX = ['Tulle', 'Ussel', 'Meymac', 'Treignac', 'Uzerche', 'Bugeat'];
    const villeEx = () => {
        const f = hasard(20), trous = new Set([19, 23, 27]), rows = [];
        const absent = s => { for (let x = s; x > 1; x >>= 1) if (trous.has(x)) return true; return false; };
        for (let s = 2; s < 32; s++) { const g = Math.floor(Math.log2(s)), q = s < 4 ? (s === 2 ? 0 : 2) : (s >> (g - 2)) - 4, a = f(), b = f(), c = f(), d = f(), e = f(); if (absent(s)) continue;
            const nom = s % 2 && g > 2 ? NOMS[(q + 1 + Math.floor(b * 3)) % 4] : NOMS[q];
            rows.push({sosa: String(s), name: `${(s % 2 ? ELLES : EUX)[Math.floor(c * 8)]} ${nom}`, kids: String(1 + Math.floor(d * 11.5)), docs: String(Math.floor(2 + e * 16)), evs: String(3 + Math.floor(b * 12)), place: LIEUX[Math.floor((q * 1.5 + a * 2.2) % 6)], year: String(1932 - g * 29 + Math.floor(e * 14))}); }
        return {o: {title: T('La ville de la famille MAZAUD')}, rows};
    };
    const champsEx = () => ({o: {title: T('De quoi vivaient les ancêtres')}, rows: [['Laboureurs', 152, 'ble'], ['Journaliers', 84, 'prairie'], ['Tisserands', 52, 'labour'], ['Vignerons', 36, 'vigne'], ['Domestiques', 28, 'lavande'], ['Meuniers', 20, 'ble'], ['Sabotiers', 16, 'prairie'], ['Maçons', 12, 'labour']].map(([name, n, crop]) => ({name: T(name), n: String(n), crop, color: ''}))});
    const ilesEx = () => ({o: {title: T('L’archipel des noms')}, rows: [['MAZAUD', 142], ['LACOMBE', 98], ['DURAND', 77], ['VALOMBRE', 41], ['MAZEAUD', 22, 'MAZAUD'], ['LACOMBE dit Petit', 16, 'LACOMBE'], ['DURANT', 12, 'DURAND'], ['MASAUD', 9, 'MAZAUD'], ['VALOMBRA', 7, 'VALOMBRE']].map(([name, n, of = '']) => ({name, n: String(n), of, color: ''})),
        links: [['MAZAUD', 'LACOMBE', 6, '', 1752], ['MAZAUD', 'LACOMBE', 5, '', 1840], ['LACOMBE', 'DURAND', 7, '', 1788], ['MAZAUD', 'DURAND', 9, '', 1811], ['MAZAUD', 'MAZEAUD', 3, '', 1720], ['DURAND', 'VALOMBRE', 4, '', 1866], ['VALOMBRE', 'LACOMBE', 2, 'trajet', 1874]].map(([a, b, n, kind, y]) => ({a, b, n: String(n), kind, year: String(y)}))});
    const foretEx = () => {
        const f = hasard(77), rows = [], met = ['laboureur', 'tisserand', 'maçon', 'sabotier', 'meunier', '', '', ''];
        for (let i = 0; i < 230; i++) { const q = Math.floor(f() * 4), elle = f() < .5, by = 1610 + Math.floor((i + f()) / 230 * 290), jeune = f() < .22, age = jeune ? Math.floor(f() * 12) : 24 + Math.floor((f() + f()) * 34), nom = NOMS[q];
            rows.push({name: `${(elle ? ELLES : EUX)[Math.floor(f() * 8)]} ${nom}`, born: String(by), died: String(by + age), group: nom, job: age > 15 ? met[Math.floor(f() * 8)] : '', kids: String(age > 20 ? Math.floor(f() * 9) : 0), way: '', n: ''}); }
        ['Léonard', 'Jean', 'Pierre', 'Martial', 'Antoine', 'Louis', 'Étienne', 'Jean'].forEach((p, i) => rows.push({name: `${p} MAZAUD`, born: String(1628 + i * 33), died: String(1628 + i * 33 + [61, 74, 48, 69, 80, 55, 72, 66][i]), group: 'MAZAUD', job: i % 3 ? 'laboureur' : 'tisserand', kids: String(3 + i % 5), way: String(i + 1), n: ''}));
        rows.push({name: 'Jeanne LACOMBE', born: '1741', died: '1838', group: 'LACOMBE', job: 'couturière', kids: '7', way: '', n: ''});
        return {o: {title: T('La forêt de la famille')}, rows, glades: [['LACOMBE', 14], ['DURAND', 6]].map(([name, n]) => ({name, n: String(n)}))};
    };
    /** douze villages, cinq métiers : « Ussel : Laboureurs » dans la colonne du nom */
    const rondsEx = () => {
        const M = ['Laboureurs', 'Journaliers', 'Artisans', 'Domestiques', 'Autres'].map(x => T(x)), rows = [];
        [['Ussel', 142, 46, 22, 14, 12, 6], ['Meymac', 98, 30, 38, 10, 16, 6], ['Tulle', 120, 12, 18, 48, 14, 8], ['Treignac', 54, 58, 20, 8, 10, 4], ['Uzerche', 76, 34, 14, 34, 10, 8], ['Bugeat', 61, 62, 8, 12, 14, 4], ['Turenne', 38, 40, 30, 10, 10, 10], ['Bort', 88, 24, 46, 12, 12, 6], ['Lubersac', 47, 36, 16, 30, 8, 10], ['Eygurande', 69, 28, 24, 24, 18, 6], ['Corrèze', 33, 50, 10, 20, 14, 6], ['Limoges', 104, 10, 16, 42, 22, 10]]
            .forEach(([v, n, ...p]) => { const c = p.map(x => Math.floor(x * n / 100)); let r = n - c.reduce((a, b) => a + b, 0); p.map((x, i) => [x * n / 100 - c[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (r-- > 0) c[i]++; }); c.forEach((k, i) => rows.push({label: T('{a} : {b}', {a: v, b: M[i]}), s0: String(k), color: ''})); });
        return {o: {title: T('Les métiers, village par village'), look: 'irrigation', legend: 'bottom'}, series: [{name: T('Actes')}], rows};
    };

    /* ═════════ Les quatre paysages ═════════ */
    Tard.declare('haut-d', {
        vhville: {icon: '🏘', label: 'La ville de la famille', group: 'Généalogie', sample: villeEx, legend: 'bottom', haut: {plat: true},
            help: 'Ton arbre devient un plan de ville : un quartier par grand-parent, une maison par ancêtre, une rue entre chaque génération, une fenêtre pour chaque enfant (ou chaque document, chaque événement). Les deux parents de quelqu’un partagent le même pâté de maisons, juste derrière sa maison. Un ancêtre inconnu laisse un terrain hachuré. ✓ Les trous de l’arbre se voient tout de suite · ✗ Au-delà de 7 générations, les maisons deviennent minuscules. Le papier, les traits et les motifs sont dans « 🛰 Le plan vu d’en haut ».',
            grids: [{key: 'rows', label: 'Les ancêtres (sans numéro Sosa : un quartier par nom de famille ; le numéro 1 donne son nom à la place)', cols: [C('sosa', 'Numéro Sosa', 'number'), C('name', 'Nom'), C('kids', 'Enfants', 'number'), C('docs', 'Documents', 'number'), C('evs', 'Événements', 'number'), C('place', 'Lieu'), C('year', 'Année de naissance', 'number')]}],
            options: [F.plage('gens', 'Nombre de générations', 2, 9, 1, 5), F.choix('fen', 'Une fenêtre, c’est…', [['kids', 'Un enfant'], ['docs', 'Un document'], ['evs', 'Un événement']]), F.choix('plan', 'Plan de la ville', [['', 'En damier : des rues droites'], ['ronde', 'Ronde : une rue en cercle par génération']]),
                F.choix('noms', 'Les noms écrits', [['', 'Les personnes, les quartiers et les rues'], ['quart', 'Les quartiers et les rues'], ['sans', 'Aucun']]), F.choix('teintes', 'Couleurs des quartiers', [['', 'Rouge, jaune, bleu et violet'], ['braise', 'Du jaune au rouge'], ['froid', 'Blanc, bleu, vert et gris'], ['perso', 'Mes couleurs']]),
                ...[['#d93636', 'Couleur du 1er quartier'], ['#f2c230', 'Couleur du 2e quartier'], ['#2878c8', 'Couleur du 3e quartier'], ['#7c3aed', 'Couleur du 4e quartier']].map(([c, l], i) => F.coul('tc' + (i + 1), l, c, {when: si('teintes', 'perso')})),
                ...F.avances([F.choix('quart', 'Un quartier, c’est…', [['', 'Un grand-parent'], ['lieu', 'Un lieu'], ['epoque', 'Une époque (un siècle)']]), F.choix('fcoul', 'Couleur des maisons', [['', 'Celle du quartier'], ['epoque', 'Selon le siècle de la personne'], ['blanc', 'Toutes blanches']]), F.choix('jour', 'Les fenêtres', [['', 'Blanches'], ['or', 'Jaunes, comme allumées']]),
                    F.choix('riviere', 'La rivière', [['', 'Au milieu de la ville'], ['bord', 'Au bord de la ville'], ['sans', 'Pas de rivière']]), F.choix('batis', 'Sur la place', [['', 'L’église et la mairie'], ['eglise', 'L’église'], ['mairie', 'La mairie'], ['rien', 'Rien']]), F.plage('rue', 'Largeur des rues', 3, 16, 1, 8), F.oui('rues', 'Les noms des rues', true), F.oui('parc', 'Des parcs', true), F.oui('lamp', 'Des lampadaires', true), F.oui('voit', 'Des voitures', true)])],
            animParams: AV('La ville se construit, génération après génération'),
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', riviere: 'La rivière', pont: 'Les ponts', ilot: 'Les îlots', terrain: 'Les terrains hachurés (ancêtres inconnus)', manque: 'Les points d’interrogation', maison: 'Les maisons', place: 'La place de la ville', eglise: 'L’église', mairie: 'La mairie', parc: 'Les parcs', rue: 'Les noms des rues', lampe: 'Les lampadaires', voiture: 'Les voitures', quartier: 'Les noms des quartiers', nom: 'Les noms des personnes', message: 'Le message'},
            multi: false, multiWhy: 'Une ville montre un seul arbre : deux arbres dans les mêmes rues ne se liraient plus. Pour comparer, fais deux villes.',
            apps: [['arbre', '🌳 Mes ancêtres et leurs enfants'], ['docs', '📜 Mes ancêtres et leurs documents'], ['evs', '📅 Mes ancêtres et leurs événements'], ['lieux', '📍 Mes ancêtres, un quartier par lieu'], ['siecles', '⏳ Mes ancêtres, un quartier par siècle']]},

        vhchamps: {icon: '🌾', label: 'Des champs vus d’avion', group: 'Parts', sample: champsEx, legend: 'bottom', haut: {plat: true, sans: ['me']},
            help: 'Des parts, quelles qu’elles soient (métiers, villages, causes de décès), deviennent des champs vus d’avion : la surface suit le chiffre, la culture suit la catégorie. ✓ Un camembert que l’on a envie d’encadrer · ✗ Moins précis qu’un tableau : le chiffre reste écrit. Le papier, les traits et les plantes sont dans « 🛰 Le plan vu d’en haut ».',
            grids: [{key: 'rows', label: 'Les parts', cols: [C('name', 'Nom de la part'), C('n', 'Nombre', 'number'), C('crop', 'Culture', 'select', {choices: [['', 'Choisie par l’app'], ['ble', 'Blé'], ['prairie', 'Prairie'], ['labour', 'Labour'], ['vigne', 'Vigne'], ['lavande', 'Lavande']]}), C('color', 'Couleur', 'color')]}],
            options: [F.choix('textes', 'Ce qui est écrit', [['', 'Le nom et la part en %'], ['n', 'Le nom et le nombre'], ['tout', 'Le nom, le nombre et la part'], ['nom', 'Le nom seul'], ['sans', 'Rien']]), F.choix('saison', 'La saison', [['', 'Été : les champs pleins de couleur'], ['printemps', 'Printemps : les rangs sortent de terre'], ['automne', 'Automne : le blé est coupé, la vigne rouge'], ['hiver', 'Hiver : tout est blanc, sauf les rangs']]), F.oui('haies', 'Des haies', true), F.oui('chemins', 'Des chemins', true), F.plage('fermes', 'Nombre de fermes', 0, 6, 1, 3), F.choix('cultc', 'Couleurs des cultures', [['', 'Celles de la saison'], ['perso', 'Mes couleurs']]),
                ...[['c_ble', 'Le blé', '#f2c230'], ['c_prairie', 'La prairie', '#cfe9dc'], ['c_labour', 'Le labour', '#e87818'], ['c_vigne', 'La vigne', '#198754'], ['c_lavande', 'La lavande', '#7c3aed']].map(([k, l, c]) => F.coul(k, l, c, {when: si('cultc', 'perso')})),
                ...F.avances([F.choix('decoupe', 'Découpage', [['', 'Irrégulier, comme à la campagne'], ['carres', 'En carrés, bien droits'], ['long', 'En longueur, des bandes côte à côte']]), F.choix('sillons', 'Sens des sillons', [['', 'Dans la longueur du champ'], ['travers', 'En travers du champ'], ['meme', 'Le même partout'], ['bords', 'En suivant les bords']]),
                    F.oui('parcelles', 'Partager les grands champs en parcelles', true), F.oui('tracteur', 'Un tracteur au travail', true)])],
            animParams: AV('Les champs se cultivent, l’un après l’autre'),
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', chemin: 'Les chemins', champ: 'Les champs', haie: 'Les haies', ferme: 'Les fermes', tracteur: 'Le tracteur', nom: 'Les noms et les nombres', message: 'Le message'},
            multi: false, multiWhy: 'Un seul total partagé en champs : pour en comparer plusieurs, prends « Les cercles d’irrigation » (habillage du Camembert).',
            apps: [['metiers', '⚒ Les métiers de ma base'], ['ancetres', '🌳 Les métiers de mes ancêtres'], ['lieux', '📍 Les villages de naissance'], ['noms', '🔤 Les noms de famille'], ['siecles', '⏳ Les naissances, siècle par siècle'], ['branches', '👪 Mes ancêtres connus, par grand-parent']]},

        vharchipel: {icon: '🏝', label: 'L’archipel des noms', group: 'Liens', sample: ilesEx, noLegend: true, haut: {plat: true},
            help: 'Une île par nom de famille (ou par métier, par village, par branche) : sa surface suit le nombre de personnes. Les variantes d’un nom forment des îlots tout près, les bateaux sont les mariages entre familles. ✓ Fait parler tout le monde autour de la table · ✗ La place des îles est choisie par l’app, pas par la géographie. Le papier, les traits, les vagues et les plantes sont dans « 🛰 Le plan vu d’en haut ».',
            grids: [{key: 'rows', label: 'Les îles', cols: [C('name', 'Nom de l’île'), C('n', 'Personnes', 'number'), C('of', 'Variante de (le nom d’une autre île)'), C('color', 'Couleur', 'color')]},
                {key: 'links', label: 'Les bateaux', cols: [C('a', 'D’une île'), C('b', 'À une autre'), C('n', 'Combien', 'number'), C('kind', 'Quoi', 'select', {choices: [['', 'Des mariages'], ['trajet', 'Des trajets']]}), C('year', 'Année', 'number')]}],
            options: [F.choix('cotes', 'Forme des côtes', [['', 'À grands côtés droits'], ['lisses', 'Presque rondes'], ['criques', 'Très découpées, avec des criques']]), F.plage('fonds', 'Hauts-fonds autour des îles', 0, 2, .1, 1), F.coul('mer', 'Couleur de la mer', '#dce8ff'), F.choix('bateaux', 'Les bateaux', [['', 'Les mariages'], ['trajets', 'Les trajets'], ['deux', 'Les mariages et les trajets'], ['sans', 'Aucun']]), F.choix('textes', 'Ce qui est écrit', [['', 'Le nom et le nombre'], ['liens', 'Le nom, le nombre et les liens'], ['nom', 'Le nom seul'], ['sans', 'Rien']]),
                ...F.avances([F.plage('taille', 'Taille des îles', .5, 1.3, .05, 1), F.plage('montagne', 'Relief (des courbes de niveau)', 0, 1, .05, .6), F.plage('plage', 'Largeur des plages', 0, 12, 1, 5), F.plage('bois', 'Arbres sur les îles', 0, 1, .05, .5), F.oui('ports', 'Des ports', true), F.choix('variantes', 'Les variantes d’un nom', [['', 'En îlots, tout près'], ['groupe', 'Ajoutées à la grande île'], ['cache', 'Cachées']]), F.plage('seuil', 'Un bateau à partir de combien', 1, 20, 1, 1)])],
            animParams: AV('Les bateaux font la traversée'),
            time: {range: s => { const o = V.vals(s), y = o.bateaux === 'sans' ? [] : H.rowsOf(s, 'links').filter(r => o.bateaux === 'deux' || (r.kind === 'trajet') === (o.bateaux === 'trajets')).map(r => H.yearOf(r.year)).filter(Number.isFinite); return y.length > 1 && Math.max(...y) > Math.min(...y) ? [Math.min(...y), Math.max(...y)] : [NaN, NaN]; }, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
            pieces: {fond: 'La mer', tour: 'Le tour du plateau', vagues: 'Les vagues', fonds: 'Les hauts-fonds', ile: 'Les îles', bois: 'Les arbres', port: 'Les ports', route: 'Les routes des bateaux', bateau: 'Les bateaux', nom: 'Les noms des îles', lien: 'Les nombres des bateaux', annee: 'L’année', message: 'Le message'},
            multi: false, multiWhy: 'Chaque île a déjà deux données : sa surface (les personnes) et ses bateaux (les mariages ou les trajets). Une de plus ne se lirait plus.',
            apps: [['noms', '🔤 Les noms de famille et leurs mariages'], ['anc', '🌳 Les noms de mes ancêtres'], ['metiers', '⚒ Les métiers (mariages d’un métier à l’autre)'], ['lieux', '📍 Les villages (trajets de la naissance au décès)'], ['branches', '👪 Mes quatre branches']]},

        vhforet: {icon: '🌲', label: 'La forêt vue du ciel', group: 'Vie et mort', sample: foretEx, legend: 'bottom', haut: {plat: true, sans: ['me']},
            help: 'Un arbre par personne : plus elle a vécu, plus il est large ; sa couleur dit son siècle. Un chemin relie une lignée, un métier ou un nom ; une clairière marque des ancêtres à trouver. ✓ Toute la famille dans une seule image · ✗ Au-delà de 1 500 personnes, l’app regroupe par branche. Le papier, les traits et les plantes sont dans « 🛰 Le plan vu d’en haut ».',
            grids: [{key: 'rows', label: 'Les arbres', cols: [C('name', 'Nom'), C('born', 'Naissance', 'number'), C('died', 'Décès', 'number'), C('group', 'Branche ou famille'), C('job', 'Métier'), C('kids', 'Enfants', 'number'), C('way', 'Rang sur le chemin (1, 2, 3…)', 'number'), C('n', 'Combien de personnes (vide : une)', 'number')]},
                {key: 'glades', label: 'Les clairières (des ancêtres à trouver)', cols: [C('name', 'Branche'), C('n', 'Combien à trouver', 'number')]}],
            options: [F.choix('taille', 'La largeur d’un arbre dit…', [['', 'Les années vécues'], ['enfants', 'Le nombre d’enfants'], ['egale', 'Rien : tous pareils']]), F.choix('coul', 'La couleur d’un arbre dit…', [['', 'Le siècle'], ['branche', 'La branche ou la famille'], ['metier', 'Le métier'], ['saison', 'Rien : les couleurs de la saison']]), F.choix('saison', 'La saison', [['', 'Été : le pré vert'], ['printemps', 'Printemps : des fleurs'], ['automne', 'Automne : des feuilles mortes'], ['hiver', 'Hiver : la neige']]), F.choix('chemin', 'Le chemin relie…', [['', 'Une lignée (la colonne « Rang »)'], ['metier', 'Un métier'], ['nom', 'Un nom de famille'], ['sans', 'Personne : pas de chemin']]), F.mot('suivi', 'Lequel ? (vide : le plus courant)', {when: si('chemin', 'metier', 'nom')}),
                F.oui('clair', 'Les clairières', true), F.choix('noms', 'Les noms à écrire', [['', 'Les plus longues vies'], ['chemin', 'Ceux du chemin'], ['deux', 'Les plus longues vies et ceux du chemin'], ['sans', 'Aucun']]), F.plage('nb', 'Nombre de noms', 1, 24, 1, 3, {when: s => V.vals(s).noms !== 'sans'}),
                ...F.avances([F.choix('essence', 'Les arbres', [['', 'Des feuillus'], ['sapin', 'Des sapins'], ['mixte', 'Les deux : une branche sur deux en sapins']]), F.choix('place', 'Leur place', [['', 'Les siècles, de gauche à droite'], ['bosquets', 'Un bosquet par branche'], ['hasard', 'Mélangés']]), F.plage('serre', 'Forêt serrée', .3, 1, .05, .8), F.oui('souches', 'Une souche par ancêtre à trouver', true, {when: oui('clair')}), F.plage('large', 'Largeur du chemin', 4, 24, 1, 12, {when: s => V.vals(s).chemin !== 'sans'})])],
            animParams: AV('La forêt pousse'),
            time: {range: s => { const y = H.rowsOf(s).flatMap(r => [H.yearOf(r.born), H.yearOf(r.died)]).filter(Number.isFinite); return y.length > 1 && Math.max(...y) > Math.min(...y) ? [Math.min(...y), Math.max(...y)] : [NaN, NaN]; }, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
            pieces: {fond: 'Le sol de la forêt', tour: 'Le tour du plateau', jonche: 'Les fleurs et les feuilles mortes', clairiere: 'Les clairières', chemin: 'Le chemin', arbre: 'Les arbres', bosquet: 'Les bosquets', nom: 'Les noms', annee: 'L’année', message: 'Le message'},
            multi: false, multiWhy: 'Un arbre dit déjà deux choses, sa largeur et sa couleur : choisis lesquelles dans les réglages.',
            apps: [['anc', '🌳 Mes ancêtres, avec ma lignée'], ['tous', '👥 Toute ma base'], ['noms', '🔤 Un bosquet par nom de famille'], ['lieux', '📍 Un bosquet par village'], ['metiers', '⚒ Un bosquet par métier'], ['siecles', '⏳ Un bosquet par siècle']]},
    });

    /* ═════════ 🟢 Les cercles d'irrigation : un habillage du Camembert ═════════ */
    const PIE = ext.diagramRender?.KINDS?.pie, ici = s => s?.o?.look === 'irrigation';
    if (PIE) {
        Tard.look('haut-d', 'pie', {irrigation: {label: '🟢 Les cercles d’irrigation (un champ rond par village)', haut: {plat: true, sans: ['me', 'vv']},
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', piste: 'Les pistes', ombre: 'Le bord des champs ronds', part: 'Les parts', sillon: 'Les sillons en rond', sec: 'La terre encore sèche', bras: 'Les bras d’arrosage', nom: 'Les noms et les totaux', mot: 'Les noms sur les parts', message: 'Le message'},
            options: [F.choix('irparts', 'Les parts', [['', 'En cultures, avec leurs sillons'], ['couleurs', 'En couleurs unies']]), F.choix('irtaille', 'Taille des ronds', [['', 'Selon le total'], ['egale', 'Tous pareils']]), F.choix('ircult', 'Cultures', [['', 'Vert, jaune, orange, bleu'], ['fleurs', 'Violet, jaune, bleu, rouge'], ['moisson', 'Bleus et gris']]), F.choix('irtextes', 'Sous chaque rond', [['', 'Le nom et le total'], ['nom', 'Le nom seul'], ['sans', 'Rien']]), F.choix('irsol', 'Le sol', [['', 'Blanc'], ['desert', 'Désert : des points'], ['prairie', 'Plaine : un fond vert'], ['neige', 'Neige : un fond bleu pâle']]), F.choix('irleg', 'Légende', [['', 'En bas'], ['parts', 'Écrite sur les parts'], ['sans', 'Aucune']]),
                ...F.avances([F.plage('irmax', 'Combien de ronds au plus', 1, 40, 1, 24), F.choix('irsens', 'Sens des parts', [['', 'Comme une montre'], ['anti', 'Dans l’autre sens']]), F.plage('irtour', 'Départ de la première part', 0, 350, 10, 0), F.plage('irtrou', 'Trou au centre', 0, 70, 5, 0), F.oui('irbras', 'Le bras d’arrosage', true), F.oui('irpistes', 'Des pistes entre les ronds', true)])].map(o => ({...o, when: s => ici(s) && (!o.when || o.when(s))})),
            animParams: AV('L’eau fait le tour de chaque champ')}});
        // un modèle prêt, avec sa tuile : douze villages, cinq métiers (le camembert de tous les jours garde la sienne, en premier)
        PIE.presets = [...(PIE.presets || [{id: 'base', icon: PIE.icon, label: PIE.label, sample: PIE.sample}]), {id: 'vh-irrigation', icon: '🟢', label: 'Les cercles d’irrigation (un camembert par village)', group: 'Parts', sample: rondsEx}];
        // dans l'onglet des données, seulement avec cet habillage : un rond par village, par siècle ou par branche, pris dans la base
        const avant = PIE.dataPane;
        PIE.dataPane = (pane, api) => { try { avant?.(pane, api); } catch (e) { console.error(e); } if (ici(api.spec())) panneau(pane, api); };
    }
    /** combien de ronds : ce qui est écrit avant « : » dans la colonne du nom, sinon une colonne de chiffres = un rond */
    function ronds(s) { const l = new Set(H.rowsOf(s, 'rows', 600).map(r => (/^(.+?)\s*:\s+\S/.exec(H.str(r.label)) || [])[1] || '').filter(Boolean)); return Math.max(1, l.size || (Array.isArray(s?.series) ? s.series.length : 1)); }
    const SOURCES = [['villages', '📍 Les métiers, village par village'], ['siecles', '⏳ Les métiers, siècle par siècle'], ['branches', '👪 Les métiers, branche par branche']];
    function panneau(pane, api) {
        if (typeof document === 'undefined' || pane.querySelector('[data-vhd-ronds]')) return; const el = document.createElement('div'); el.dataset.vhdRonds = '1'; const e = H.esc;
        el.innerHTML = `<h4>🟢 ${e(T('Les cercles d’irrigation'))}</h4><p class="muted">${e(T('Un rond par nom écrit avant les deux-points : « Ussel : Laboureurs », « Ussel : Artisans »… Tu peux aussi les prendre dans ta base (jamais un vivant, jamais une fiche confidentielle).'))}</p><p><select data-vhd-src aria-label="${e(T('Un rond par…'))}">${SOURCES.map(([k, l]) => `<option value="${k}">${e(T(l))}</option>`).join('')}</select> <button type="button" class="button small" data-vhd-go>${e(T('Prendre ces données'))}</button></p>`;
        el.querySelector('[data-vhd-go]').addEventListener('click', async ev => { const b = ev.currentTarget; b.disabled = true;
            try { if (!await Tard.ready(api.spec()) || !ext.vuHautD) throw new Error(T('Le dessin n’a pas pu se charger : rien n’est perdu, réessaie.')); const n = await ext.vuHautD.ronds(JSON.parse(JSON.stringify(api.spec())), el.querySelector('[data-vhd-src]').value), s = api.spec(); Object.assign(s, {rows: n.rows, series: n.series, o: n.o}); delete s.live; api.changed(); (api.repaint || (() => {}))(); root.LCNDA_APP?.toast?.(T('Données prises dans ton arbre : tout reste modifiable.')); }
            catch (err) { root.LCNDA_APP?.toast?.(err.message, 'error'); } finally { b.disabled = false; } });
        pane.append(el);
    }
    ext.vuHautDef = {...(ext.vuHautDef || {}), rondsEx, SOURCES};

    /* ═════════ 💬 « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /ville (de|vue|la nuit|de nuit)\b.*|quartiers? .*(famille|ancetres?|grands? parents?|ville)|fenetres? (allumees?|eclairees?)|(arbre|ancetres?|famille) .*(comme|en) (une )?ville/, kind: 'vhville', reason: 'Ton arbre devient un plan de ville : une maison par ancêtre, un quartier par grand-parent, un terrain hachuré pour chaque inconnu.'},
        {rx: /\bchamps? (vus?|de ble|cultives?|d avion|laboures?)|\b(parcelles?|labours?|campagne) .*(vue?s?|parts?|avion)|parts? .*(champs|parcelles)/, kind: 'vhchamps', first: true, reason: 'Des parts en champs vus d’avion : la surface suit le nombre.'},
        {rx: /\barchipel\b|\bilots?\b|\b(des|les|une|en|comme des) iles?\b(?! de)/, kind: 'vharchipel', first: true, reason: 'Une île par nom, sa taille suit le nombre de personnes, les bateaux sont les mariages.'},
        {rx: /\bforet\b|\bbosquets?\b|\bclairieres?\b|un arbre par (personne|ancetre)/, kind: 'vhforet', first: true, reason: 'Un arbre par personne : plus elle a vécu, plus il est large.'},
        {rx: /\birrigation\b|\birrigues?\b|(champs?|cercles?) (ronds?|de culture)|(un|des|douze|plusieurs) camemberts? (par|pour chaque) (village|lieu|commune|siecle|branche)/, kind: 'pie', preset: 'vh-irrigation', first: true, reason: 'Un champ rond par village, comparés d’un seul regard : le Camembert, habillage « Les cercles d’irrigation ».'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
})();
