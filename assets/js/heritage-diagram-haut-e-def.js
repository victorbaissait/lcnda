/* LCNDA — 🛰 Diagrammes vus d'en haut, lot e : jardins, eaux et ciel (le petit fichier : noms, aides, tableaux, réglages, exemples).
 * Le dessin est dans heritage-diagram-haut-e.js, chargé la première fois qu'on en montre un (heritage-diagram-tard.js, groupe « haut-e »).
 * vhjardin 🌷 Le jardin à la française · vhdelta 🏞 Le delta du fleuve · vhlabyrinthe 🌿 Le labyrinthe des recherches · vhronds 💧 Les ronds dans l'eau ·
 * vhlune 🌕 La Lune de la famille · et 🌾 Le cercle dans les blés, un habillage de « Éventail d'ascendance » (fan, o.look = 'bles').
 * Essai : tests/test-diagrammes-haut-e.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const Tard = ext.diagramTard, V = ext.vuHaut, L17 = ext.diagramLot17, KINDS = ext.diagramRender?.KINDS; if (!Tard || !V || !L17 || !KINDS || KINDS.vhjardin) return;
    const {i18n: T, C, rowsOf, yearOf, num} = L17.H, {choix, plage, oui, coul, mot, nombre, titre, avances} = V.champs, LOT = 'haut-e';
    /** un petit tableau écrit en lignes : « a|b|c » */
    const lignes = (cols, texte) => texte.split('\n').map(l => { const v = l.split('|'), r = {}; cols.forEach((c, i) => { r[c] = v[i] || ''; }); return r; });
    const AVANCE = label => [{key: 'avance', label, min: 0, max: 1, step: .01, default: 1}];
    const est = (k, v = '') => s => String(s?.o?.[k] ?? '') === v;
    const RIEN_A_AJOUTER = 'Une seule famille par dessin : pour en montrer une autre, fais un deuxième diagramme.';

    /* ═════════ 🌷 Le jardin à la française ═════════ */
    const jardin = () => ({o: {title: T('Le jardin de la famille MAZAUD')}, rows: lignes(['sosa', 'name', 'year', 'occ', 'color'], `2|Pierre MAZAUD|1893|menuisier
3|Jeanne DURAND|1897|couturière
4|Jean MAZAUD|1862|maçon
5|Marie LACOMBE|1868|
6|Léonard DURAND|1865|meunier
7|Anne VALOMBRE|1871|couturière
8|Antoine MAZAUD|1831|maçon
9|Rose DURAND|1837|
11|Louise VALOMBRE|1842|servante
12|Martial DURAND|1829|meunier
13|Julie LACOMBE|1836|
14|Paul VALOMBRE|1838|laboureur
15|Zoé MAZAUD|1844|
16|Guy MAZAUD|1799|maçon
17|Ève LACOMBE|1804|
18|Luc DURAND|1801|laboureur
22|Élie VALOMBRE|1808|laboureur
23|Ida MAZAUD|1811|
24|Jean DURAND|1797|meunier
25|Lise LACOMBE|1802|
26|Noël LACOMBE|1806|laboureur
28|Rémi VALOMBRE|1804|laboureur
29|Agnès DURAND|1809|
31|Aimée LACOMBE|1817|`)});
    const tout = est('decor');
    const J = {
        icon: '🌷', label: 'Le jardin à la française', group: 'Généalogie', legend: 'bottom', sample: jardin, multi: false, multiWhy: RIEN_A_AJOUTER,
        haut: {plat: true, sans: ['hasard']},
        help: 'Un massif par ancêtre, une rangée par génération, une couleur de fleurs par grand-parent. Un ancêtre inconnu laisse un carré hachuré. Ta maison est en bas : ton père à gauche, ta mère à droite. ✓ la symétrie du jardin est celle de l’arbre : on comprend tout de suite · ✗ au-delà de 5 générations, les massifs deviennent trop petits pour un nom.',
        grids: [{key: 'rows', label: 'Les ancêtres (un massif par ligne)', cols: [C('sosa', 'N° Sosa (2 = père, 3 = mère…)', 'number'), C('name', 'Nom'), C('year', 'Naissance (année)'), C('occ', 'Métier'), C('color', 'Couleur des fleurs (facultatif)', 'color')]}],
        options: [plage('gens', 'Générations', 2, 7, 1, 4), choix('fleurs', 'Les fleurs', [['', 'Une couleur par grand-parent : on suit chaque branche'], ['siecle', 'Une couleur par siècle de naissance'], ['metier', 'Une couleur par métier']]),
            choix('noms', 'Les noms', [['', 'Le nom entier s’il tient, sinon le prénom'], ['prenom', 'Seulement le prénom : plus aéré'], ['annee', 'Le nom et l’année de naissance'], ['aucun', 'Aucun nom']]),
            choix('decor', 'Le décor', [['', 'Un grand jardin : bassin, statues, canal, arbres'], ['simple', 'Simple : la maison et les massifs'], ['nu', 'Rien que les massifs']]),
            ...avances([titre('massifs', 'Les massifs'), choix('massif', 'Leur forme', [['', 'Carrés'], ['rond', 'Ronds'], ['losange', 'En losange']]), plage('buis', 'Épaisseur des buis', 0, 220, 10, 100, {unit: '%'}), plage('bordure', 'Largeur des bordures de fleurs', 0, 220, 10, 100, {unit: '%'}), plage('allee', 'Largeur des allées', 40, 200, 10, 100, {unit: '%'}),
                titre('fleurs', 'Les fleurs, par grand-parent', {when: est('fleurs')}), coul('c1', 'Père du père', '#d93636', {when: est('fleurs')}), coul('c2', 'Mère du père', '#f2c230', {when: est('fleurs')}), coul('c3', 'Père de la mère', '#2878c8', {when: est('fleurs')}), coul('c4', 'Mère de la mère', '#7c3aed', {when: est('fleurs')}),
                titre('inconnu', 'Un ancêtre inconnu'), choix('inconnu', 'Son carré', [['', 'Hachuré'], ['herbe', 'À points'], ['gravier', 'Quadrillé']]), oui('point', 'Un point d’interrogation dessus', true),
                titre('decor', 'Le décor', {when: tout}), oui('bassin', 'Le bassin', true, {when: tout}), oui('statues', 'Les statues', true, {when: tout}), oui('canal', 'Le canal', true, {when: tout}), oui('bosquets', 'Les arbres sur les côtés', true, {when: tout}), oui('maison', 'La maison de famille', true, {when: s => s.o?.decor !== 'nu'}), mot('chez', 'Écrit sur la maison', {def: 'Ta maison', when: s => s.o?.decor !== 'nu' && s.o?.maison !== false})])],
        apps: [['tree', '🌳 Mes ancêtres'], ['fa', '🌳 Les ancêtres de mon père'], ['mo', '🌳 Les ancêtres de ma mère']], animParams: AVANCE('Le jardin se plante, rangée après rangée'),
        pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', massif: 'Les massifs', nom: 'Les noms', manque: 'Les points d’interrogation', boules: 'Les buis en boule', canal: 'Le canal', bassin: 'Le bassin', statues: 'Les statues', bosquet: 'Les bosquets', maison: 'La maison', chez: 'Le mot sur la maison', message: 'Le message'},
    };

    /* ═════════ 🏞 Le delta du fleuve ═════════ */
    const delta = () => ({o: {title: T('Les descendants de Jean et Marie')}, rows: lignes(['name', 'parent', 'year', 'death', 'n', 'place', 'fin'], `Jean MAZAUD et Marie LACOMBE||1742|1809||Ussel|
Pierre MAZAUD|Jean MAZAUD et Marie LACOMBE|1766|1831||Ussel|
Anne MAZAUD|Jean MAZAUD et Marie LACOMBE|1769|1840||Meymac|
Toinette MAZAUD|Jean MAZAUD et Marie LACOMBE|1771|1798|||
Léonard MAZAUD|Jean MAZAUD et Marie LACOMBE|1774|1851||Tulle|
Louise MAZAUD|Jean MAZAUD et Marie LACOMBE|1779|1856||Treignac|
Martial MAZAUD|Pierre MAZAUD|1794|1861|3||
Julie MAZAUD|Pierre MAZAUD|1797|1822|||
Antoine MAZAUD|Pierre MAZAUD|1801|1874|2|Égletons|
Rose DURAND|Anne MAZAUD|1799|1866|||
Joseph DURAND|Anne MAZAUD|1804|1871|2||
Blaise DURAND|Anne MAZAUD|1808|1809|||
François MAZAUD|Léonard MAZAUD|1802|1880|4|Tulle|
Marguerite MAZAUD|Léonard MAZAUD|1806|1883|1||
Jacques MAZAUD|Léonard MAZAUD|1811|1868|||
Étienne VALOMBRE|Louise MAZAUD|1805|1879|1||
Catherine VALOMBRE|Louise MAZAUD|1809|1838|||
Élie MAZAUD|Martial MAZAUD|1824|1899|3||
Zélie MAZAUD|Martial MAZAUD|1829|1903|||
Louis MAZAUD|Antoine MAZAUD|1831|1907|5||
Mariette MAZAUD|Antoine MAZAUD|1836|1861|||
Jules DURAND|Joseph DURAND|1835|1911|2||
Clémence DURAND|Joseph DURAND|1839|1917|3||
Émile MAZAUD|François MAZAUD|1833|1904|4||
Honorine MAZAUD|François MAZAUD|1838|1921|3||
Baptiste MAZAUD|François MAZAUD|1842|1870|||
Lucien LACOMBE|Marguerite MAZAUD|1837|1910|4||
Eugénie LACOMBE|Marguerite MAZAUD|1841|1866|||
Henri VALOMBRE|Étienne VALOMBRE|1836|1909|3||
Noémie VALOMBRE|Étienne VALOMBRE|1843|1922|2||
Achille MAZAUD|Élie MAZAUD|1856|1931|4||mer
Berthe MAZAUD|Élie MAZAUD|1861|1940|2||mer
Gaston MAZAUD|Louis MAZAUD|1862|1939|5||mer
Irma MAZAUD|Louis MAZAUD|1867|1899|||
Léa DURAND|Clémence DURAND|1869|1951|4||mer
Paul DURAND|Jules DURAND|1866|1914|||
Raymond MAZAUD|Émile MAZAUD|1865|1938|3||mer
Sidonie MAZAUD|Émile MAZAUD|1871|1953|6||mer
Victor MAZAUD|Honorine MAZAUD|1872|1949|4||mer
Adèle LACOMBE|Lucien LACOMBE|1868|1944|3||mer
Fernand LACOMBE|Lucien LACOMBE|1874|1916|||
Marcel VALOMBRE|Henri VALOMBRE|1871|1947|4||mer
Yvonne VALOMBRE|Noémie VALOMBRE|1876|1958|3||mer
Lucie MAZAUD|Achille MAZAUD|1884|1962|2||mer
André MAZAUD|Gaston MAZAUD|1889|1971|2||mer
Simone MAZAUD|Sidonie MAZAUD|1901|1979|1||mer
Robert VALOMBRE|Marcel VALOMBRE|1903|1975|1||mer`)});
    /** les années du film : du couple de départ à la dernière date du tableau, plus une génération */
    const anneesDelta = spec => { const ys = rowsOf(spec).flatMap(r => [yearOf(r.year), yearOf(r.death)]).filter(v => v !== null && v > 0); if (ys.length < 2) return [NaN, NaN]; const a = Math.floor(Math.min(...ys)), b = Math.ceil(Math.max(...ys)); return [a, Math.max(b, Math.min(b + 28, new Date().getFullYear()))]; };
    const DL = {
        icon: '🏞', label: 'Le delta du fleuve', group: 'Généalogie', noLegend: true, sample: delta, multi: false, multiWhy: RIEN_A_AJOUTER,
        haut: {plat: true, sans: ['vv', 'hasard']},
        help: 'Un couple tout en haut, ses descendants jusqu’à la mer. Un canal est large quand la branche est nombreuse, et devient gris quand elle s’éteint. ✓ montre d’un coup d’œil les branches fortes et les branches éteintes · ✗ ce n’est pas une carte : la place des bras ne dit pas où vivaient les gens.',
        grids: [{key: 'rows', label: 'La descendance (un bras par ligne)', cols: [C('name', 'Nom'), C('parent', 'Enfant de (le même nom ; vide : le couple de départ)'), C('year', 'Naissance (année)'), C('death', 'Décès (année)'), C('n', 'Descendants en plus, qui ne sont pas dans le tableau', 'number'), C('place', 'Village'), C('fin', 'Sa branche', 'select', {choices: [['', 'Se lit dans le tableau'], ['mer', 'Continue aujourd’hui'], ['sec', 'S’est éteinte']]})]}],
        options: [mot('couple', 'Le couple de départ (son nom ; vide : celui du haut du tableau)'), plage('gens', 'Générations', 2, 8, 1, 5), choix('noms', 'Les noms', [['', 'Les enfants du couple, puis ceux qui tiennent'], ['enfants', 'Seulement les enfants du couple'], ['aucun', 'Aucun nom']]),
            choix('eteint', 'Une branche éteinte', [['', 'Un canal gris et un barrage : on voit où elle s’arrête'], ['etang', 'Un bassin gris, au bout du canal'], ['cache', 'Cachée : seulement ceux qui ont une suite']]), choix('villages', 'Les villages', [['', 'Écrits sous le nom'], ['aucun', 'Aucun village']]),
            ...avances([titre('eau', 'L’eau'), choix('largeur', 'La largeur d’un bras suit', [['', 'Le nombre de descendants'], ['enfants', 'Le nombre d’enfants'], ['egale', 'Rien : tous pareils']]), plage('epais', 'Largeur des bras', 40, 220, 10, 100, {unit: '%'}), choix('teinte', 'La couleur des canaux', [['', 'La même pour tous'], ['branches', 'Une par enfant du couple : on suit chaque branche']]), coul('eauc', 'Couleur de l’eau', '#055dff', {when: est('teinte')}), oui('rangs', 'Une ligne pointillée par génération', true),
                titre('textes', 'Les textes', {when: s => s.o?.noms !== 'aucun'}), oui('nb', 'Le nombre de descendants', true, {when: s => s.o?.noms !== 'aucun'}), oui('dite', 'Écrire quand une branche s’éteint', true, {when: s => s.o?.noms !== 'aucun' && s.o?.eteint !== 'cache'}), mot('mer', 'Écrit sur la mer', {def: 'Aujourd’hui, la mer'})])],
        apps: [['grand', '🌳 Le couple d’ancêtres qui a le plus de descendants'], ['vieux', '🌳 Mon couple d’ancêtres le plus ancien'], ['couple', '✍️ Le couple écrit dans « Le couple de départ »']],
        time: {range: anneesDelta, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
        pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', rang: 'Les lignes des générations', bras: 'Les canaux', sec: 'Les branches éteintes', mer: 'La mer', nom: 'Les noms', couple: 'Le couple de départ', annee: 'L’année', dit: 'Le mot sur la mer', message: 'Le message'},
    };

    /* ═════════ 🌿 Le labyrinthe des recherches ═════════ */
    const laby = () => ({o: {title: T('Mes ancêtres introuvables'), depart: T('Toi'), but: 'François MAZAUD, 1604'}, rows: lignes(['name', 'reason', 'year', 'found'], `Jean DURAND|${T('Registre brûlé')}|1743|
Marguerite LACOMBE|${T('Née où ?')}|1788|
Pierre LACOMBE|${T('Venu d’une autre province')}|1702|
Anne VALOMBRE|${T('Mère inconnue')}|1811|
Léonard VALOMBRE|${T('Enfant trouvé')}|1765|
Toinette DURAND|${T('Trois femmes du même nom')}|1690|
Martial MAZAUD|${T('Page illisible')}|1731|oui
Louise DURAND|${T('Mariage introuvable')}|1826|`)});
    const enLettre = est('forme', 'lettre');
    const LB = {
        icon: '🌿', label: 'Le labyrinthe des recherches', group: 'Ma recherche', noLegend: true, sample: laby, multi: false, multiWhy: 'Un seul labyrinthe par dessin : tes impasses à toi.',
        haut: {plat: true, sans: ['me']},
        help: 'Les mêmes données que « Tes impasses ». Le chemin bleu va de toi à ton ancêtre le plus ancien. Chaque impasse est un ancêtre bloqué, avec la raison. Trouve l’acte, écris « Oui » dans le tableau : le mur s’ouvre. ✓ donne envie de débloquer · ✗ le tracé des couloirs est inventé, seules les impasses sont vraies.',
        grids: [{key: 'rows', label: 'Les ancêtres bloqués (une impasse par ligne)', cols: [C('name', 'Ancêtre bloqué'), C('reason', 'Pourquoi'), C('year', 'Dernière date connue (année)'), C('found', 'Acte trouvé ?', 'select', {choices: [['', 'Pas encore'], ['oui', 'Oui : le mur s’ouvre']]})]}],
        options: [choix('forme', 'Forme du labyrinthe', [['', 'Carré'], ['rond', 'Rond'], ['lettre', 'En forme de lettre']]), mot('lettre', 'Quelle lettre ? (vide : celle du nom de ton ancêtre le plus ancien)', {when: enLettre}), plage('taille', 'Taille (couloirs dans la largeur)', 10, 36, 1, 22),
            choix('chemin', 'Le chemin', [['', 'Montré, en bleu'], ['cache', 'Caché : seulement les impasses'], ['doigt', 'À trouver au doigt, dans l’aperçu']]), choix('raisons', 'Écrit sur les impasses', [['', 'Le nom et la raison'], ['raison', 'Seulement la raison'], ['nom', 'Seulement le nom'], ['aucun', 'Rien : une croix rouge']]),
            mot('depart', 'À l’entrée', {def: 'Toi'}), mot('but', 'Au bout du chemin : ton ancêtre le plus ancien', {def: ''}),
            ...avances([titre('laby', 'Le labyrinthe'), choix('dur', 'Difficulté', [['', 'Moyenne'], ['facile', 'Facile : de longs couloirs, peu de détours'], ['dur', 'Difficile : beaucoup de petites impasses']]), choix('murs', 'Les murs', [['', 'Des haies vertes, cernées de noir'], ['noir', 'De simples traits noirs']]), coul('haie', 'Couleur des haies', '#198754', {when: est('murs')}), coul('kiosque', 'Couleur de l’ancêtre le plus ancien', '#f2c230'),
                titre('impasses', 'Les impasses', {when: s => s.o?.raisons !== 'aucun'}), oui('date', 'La dernière date connue', true, {when: s => s.o?.raisons !== 'aucun'}), plage('combien', 'Impasses montrées, au plus', 1, 30, 1, 12), coul('croix', 'Couleur des impasses', '#d93636'),
                titre('chemin', 'Le chemin', {when: est('chemin')}), coul('dore', 'Sa couleur', '#055dff', {when: est('chemin')}), oui('pas', 'Des pas sur le chemin', true, {when: est('chemin')})])],
        apps: [['all', '🧱 Tous mes ancêtres bloqués'], ['p', '🧱 Ceux du côté de mon père'], ['m', '🧱 Ceux du côté de ma mère']], animParams: AVANCE('Le chemin avance dans le labyrinthe'),
        pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', haies: 'Les haies', chemin: 'Le chemin', impasse: 'Les impasses', nom: 'Les noms et les raisons', but: 'Le bout du chemin', ancien: 'L’ancêtre le plus ancien', depart: 'L’entrée du labyrinthe', toi: 'Le mot à l’entrée', consigne: 'La consigne', message: 'Le message'},
    };

    /* ═════════ 💧 Les ronds dans l'eau ═════════ */
    const ronds = () => ({o: {title: T('Trois pierres dans l’étang'), fin: '1930'}, rows: lignes(['name', 'year'], 'MAZAUD|1722\nLACOMBE|1748\nDURAND|1766'), mariages: lignes(['who', 'a', 'b', 'year', 'cousins'], `${T('Jean et Marie')}|MAZAUD|LACOMBE|1821|
${T('Pierre et Anne')}|MAZAUD|DURAND|1848|
${T('Louis et Rose')}|LACOMBE|DURAND|1836|
${T('Léon et Julie')}|MAZAUD|LACOMBE|1874|oui`)});
    /** les années du film : un peu avant la première pierre, jusqu'à « Jusqu'en » ou à la dernière date */
    const anneesRonds = spec => { const a = rowsOf(spec).map(r => yearOf(r.year)).filter(v => v !== null), m = rowsOf(spec, 'mariages').map(r => yearOf(r.year)).filter(v => v !== null), fin = num(spec?.o?.fin); if (!a.length) return [NaN, NaN]; const de = Math.floor(Math.min(...a)) - 2, vers = Math.ceil(Math.max(...a, ...m)) + 28; return [de, Number.isFinite(fin) && fin > de + 1 && fin < 3000 ? Math.round(fin) : vers]; };
    const eau = est('matiere');
    const RO = {
        icon: '💧', label: 'Les ronds dans l’eau', group: 'Couples et familles', legend: 'bottom', sample: ronds, multi: false, multiWhy: 'Un seul étang par dessin : ajoute tes familles dans le même tableau.',
        haut: {plat: true, sans: ['pa', 'pac', 'ms']},
        help: 'Chaque famille est une pierre jetée dans l’étang ; un rond de plus à chaque génération. Là où les ronds de deux familles se touchent, il y a un mariage. La place des pierres est calculée avec les dates. Avec ▶, les ronds grandissent année par année. ✓ très beau en film · ✗ fait pour peu de familles à la fois.',
        grids: [{key: 'rows', label: 'Les familles (une pierre par ligne)', cols: [C('name', 'Famille'), C('year', 'La pierre tombe en (première année connue)'), C('color', 'Sa couleur', 'color')]}, {key: 'mariages', label: 'Les mariages', cols: [C('who', 'Les mariés'), C('a', 'Une famille (le même nom)'), C('b', 'L’autre famille (le même nom)'), C('year', 'Année du mariage'), C('cousins', 'Entre cousins ?', 'select', {choices: [['', 'Non'], ['oui', 'Oui']]})]}],
        options: [choix('matiere', 'La matière', [['', 'L’eau : bleue, des ronds aux couleurs des familles'], ['sable', 'Le sable ratissé : un jardin de pierres au trait, très calme'], ['neige', 'La neige : blanche, des sillons bleu pâle']]), plage('nb', 'Familles montrées, au plus', 1, 8, 1, 6), plage('vitesse', 'Vitesse des ronds', 50, 150, 5, 100, {unit: '%'}), plage('force', 'Force des ronds', 20, 180, 5, 100, {unit: '%'}),
            choix('noms', 'Les noms', [['', 'Les familles et les mariés'], ['familles', 'Seulement les familles'], ['aucun', 'Aucun nom']]),
            ...avances([titre('ronds', 'Les ronds'), choix('pas', 'Un rond', [['', 'Par génération'], ['dix', 'Tous les dix ans : beaucoup plus de ronds']]), plage('gen', 'Une génération dure', 20, 40, 1, 28, {unit: 'ans', when: est('pas')}), plage('portee', 'Distance : jusqu’où vont les ronds', 30, 250, 10, 100, {unit: '%'}), nombre('fin', 'Montrer jusqu’en (année)'),
                titre('rencontres', 'Les rencontres'), oui('deux', 'Les mariages entre deux familles', true), coul('cmar', 'Leur couleur (un rond)', '#f2c230', {when: s => s.o?.deux !== false}), oui('cousins', 'Les mariages entre cousins', true), coul('ccous', 'Leur couleur (un losange)', '#db2777', {when: s => s.o?.cousins !== false}), oui('dates', 'Écrire les années', true, {when: s => s.o?.noms !== 'aucun'}),
                titre('autour', 'Autour'), oui('berge', 'La rive et ses arbres, dans les coins', true), oui('son', 'Le bruit de l’eau, pendant le film de l’aperçu', false, {when: eau})])],
        apps: [['tree', '🌳 Les familles de mes ancêtres'], ['all', '🌳 Les familles les plus mariées entre elles, dans toute la base']],
        time: {range: anneesRonds, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
        pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', ronds: 'Les ronds', pierre: 'Les pierres', famille: 'Les noms des familles', mariage: 'Les mariages', maries: 'Les noms des mariés', berge: 'La rive', annee: 'L’année', message: 'Le message'},
    };

    /* ═════════ 🌕 La Lune de la famille ═════════ */
    const lune = () => ({o: {title: T('La Lune de la famille')}, rows: lignes(['name', 'age', 'kids', 'desc'], `Jean MAZAUD|88|7|61
Marie LACOMBE|84|7|61
Anne VALOMBRE|91|5|38
Pierre DURAND|82|9|44
Louise DURAND|79|4|27
Antoine LACOMBE|76|6|33
Rose MAZAUD|73|3|12
Léonard MAZAUD|71|8|52
Julie VALOMBRE|68|2|9
Martial DURAND|66|5|21
Catherine LACOMBE|64|6|30
Joseph MAZAUD|61|4|15
Marguerite DURAND|58|3|11
Paul VALOMBRE|55|2|6
Étienne LACOMBE|52|5|18
Jeanne MAZAUD|49|4|13
Blaise DURAND|45|1|2
Françoise VALOMBRE|41|3|8
Élie MAZAUD|37|2|4
Toinette LACOMBE|33|2|3
Luc DURAND|27|0|0
Zoé MAZAUD|19|0|0
Noël VALOMBRE|11|0|0
Ida LACOMBE|4|0|0`)});
    const datee = est('phase', 'date');
    const LU = {
        icon: '🌕', label: 'La Lune de la famille', group: 'Images', noLegend: true, sample: lune, multi: false, multiWhy: 'Une seule Lune par dessin.',
        haut: {plat: true, sans: ['pa', 'pac', 'ms', 'vv', 'vvc']},
        help: 'Sur la vraie Lune, les cratères portent des noms de personnes. Ici, ce sont les tiens : plus la vie fut longue, plus le cratère est grand. Les grandes taches bleues sont à leur vraie place ; les cratères sont inventés. ✓ une affiche étonnante pour une chambre d’enfant · ✗ c’est une affiche, pas un outil de travail.',
        grids: [{key: 'rows', label: 'Les personnes (un cratère par ligne)', cols: [C('name', 'Nom'), C('age', 'Années vécues', 'number'), C('kids', 'Enfants', 'number'), C('desc', 'Descendants', 'number')]}],
        options: [choix('qui', 'Qui a droit à un cratère', [['', 'Tout le monde'], ['60', 'Ceux qui ont vécu 60 ans ou plus'], ['80', 'Ceux qui ont vécu 80 ans ou plus'], ['dix', 'Les dix plus grands']]), choix('mesure', 'La taille d’un cratère suit', [['', 'Les années vécues'], ['enfants', 'Les enfants'], ['desc', 'Les descendants']]), plage('taille', 'Taille des cratères', 50, 160, 5, 100, {unit: '%'}),
            choix('phase', 'La Lune', [['', 'Presque pleine'], ['pleine', 'Pleine lune'], ['quartier', 'Au premier quartier'], ['croissant', 'En croissant'], ['date', 'Celle d’un jour choisi']]), mot('jour', 'Quel jour ? (20/07/1969)', {def: '20/07/1969', when: datee}), choix('noms', 'Les noms', [['', 'Les plus grands'], ['tous', 'Tous ceux qui tiennent'], ['aucun', 'Aucun nom']]),
            ...avances([titre('lune', 'La Lune'), choix('ciel', 'Le ciel', [['', 'Noir'], ['papier', 'Comme le papier du plateau']]), coul('teinte', 'Sa couleur', '#ffffff'), plage('cendre', 'Lumière sur le côté sombre', 0, 100, 5, 25, {unit: '%'}), choix('cote', 'Vue depuis', [['', 'La France : elle grossit à droite'], ['sud', 'L’hémisphère sud : à l’envers']]), oui('mers', 'Les grandes taches (les mers)', true), coul('merc', 'Leur couleur', '#cfe0ff', {when: s => s.o?.mers !== false}), plage('petits', 'Petits cratères sans nom', 0, 200, 10, 100, {unit: '%'}), oui('etoiles', 'Les étoiles', true),
                titre('noms', 'Les noms', {when: s => s.o?.noms !== 'aucun'}), oui('ancien', 'En lettres penchées, comme sur les vieilles cartes', false, {when: s => s.o?.noms !== 'aucun'}), oui('chiffre', 'Le chiffre sous le nom', false, {when: s => s.o?.noms !== 'aucun'}), coul('nomc', 'Leur couleur', '#080808', {when: s => s.o?.noms !== 'aucun'})])],
        apps: [['tree', '🌳 Mes ancêtres'], ['all', '🌳 Les plus longues vies de toute la base'], ['kids', '👶 Ceux qui ont eu le plus d’enfants']], animParams: AVANCE('La Lune se lève : de la nouvelle Lune à la tienne'),
        pieces: {fond: 'Le ciel', tour: 'Le tour du plateau', etoiles: 'Les étoiles', lune: 'La Lune', mers: 'Les mers', petits: 'Les petits cratères', cratere: 'Les cratères', ombre: 'La nuit sur la Lune', nom: 'Les noms', message: 'Le message'},
    };

    Tard.declare(LOT, {vhjardin: J, vhdelta: DL, vhlabyrinthe: LB, vhronds: RO, vhlune: LU});

    /* ═════════ 🌾 Le cercle dans les blés : un habillage de « Éventail d'ascendance » ═════════ */
    const enBles = s => s?.o?.look === 'bles', seul = list => list.map(o => ({...o, when: s => enBles(s) && (!o.when || o.when(s))}));
    // ce que le champ ne montre pas (la forme de l'éventail, ses couleurs) : caché quand cet habillage est choisi
    const SANS = new Set(['shape', 'scale', 'lowColor', 'highColor', 'min', 'max', 'unit', 'center', 'border', 'genLabels', 'height']);
    (KINDS.fan?.options || []).forEach(x => { if (!SANS.has(x.k)) return; const w = x.when; x.when = s => !enBles(s) && (!w || w(s)); });
    Tard.look(LOT, 'fan', {bles: {label: '🌾 Le cercle dans les blés, vu d’avion',
        haut: {plat: true, sans: ['pa', 'pac', 'me', 'vv', 'vvc']},
        options: seul([choix('bDessin', 'Le dessin', [['', 'Une roue'], ['eventail', 'Un éventail'], ['spirale', 'Une spirale'], ['blason', 'Un blason'], ['lettre', 'La première lettre du nom']]), mot('bLettre', 'Quelle lettre ? (vide : celle du nom de la personne n° 1)', {when: est('bDessin', 'lettre')}),
            choix('bCulture', 'Le champ', [['', 'Du blé'], ['mais', 'Du maïs'], ['neige', 'De la neige'], ['sable', 'Du sable'], ['pelouse', 'Une pelouse'], ['mien', 'Ma couleur']]), coul('bChampc', 'Couleur du champ', '#2878c8', {when: est('bCulture', 'mien')}),
            choix('bNoms', 'Les noms', [['', 'Couchés dans les blés'], ['cote', 'À côté, au bout d’un trait'], ['aucun', 'Aucun nom : un mystère']]), plage('bTaille', 'Taille du dessin', 40, 105, 5, 100, {unit: '%'}),
            ...avances([titre('bChamp', 'Le champ'), plage('bEpis', 'Hauteur des épis (leur ombre)', 0, 200, 10, 100, {unit: '%'}), plage('bMarche', 'Épis debout entre deux ancêtres', 30, 250, 10, 100, {unit: '%'}), oui('bTiges', 'Les tiges couchées, en traits fins', true), oui('bTraces', 'Les traces du tracteur', true), plage('bSens', 'Le sens des rangs', 0, 170, 5, 110, {unit: '°'}), oui('bSat', 'De petits ronds autour', true),
                titre('bCoul', 'Les couleurs'), choix('bCouleur', 'Les épis couchés', [['', 'Tous pareils : un mystère'], ['branches', 'Une couleur par grand-parent']]), coul('bNomc', 'Couleur des noms couchés', '#080808', {when: s => !s.o?.bNoms && s.o?.bCouleur !== 'branches'})])]),
        animParams: AVANCE('Les épis se couchent, du centre vers le bord'),
        pieces: {fond: 'Le champ', tour: 'Le tour du plateau', traces: 'Les traces du tracteur', couche: 'Les épis couchés', ombre: 'L’ombre des épis', satellite: 'Les petits ronds', nom: 'Les noms', trait: 'Les traits des noms', message: 'Le message'}}});
    // sa tuile dans la galerie : le même éventail, déjà habillé
    if (KINDS.fan) { const F = KINDS.fan; if (!Array.isArray(F.presets)) F.presets = [{id: 'base', icon: F.icon, label: F.label, sample: F.sample}]; if (!F.presets.some(x => x?.id === 'bles')) F.presets.push({id: 'bles', icon: '🌾', label: 'Le cercle dans les blés (ton éventail d’ancêtres, vu d’avion)', sample: () => { const s = F.sample(); return {...s, o: {...s.o, title: T('Le cercle dans les blés'), look: 'bles'}}; }}); }
    // « Réglages avancés » existait déjà pour un autre habillage : il sert aussi au nôtre
    (KINDS.fan?.options || []).forEach(x => { if (x.k !== 'adv' || !x.when) return; const w = x.when; x.when = s => enBles(s) || w(s); });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /jardin|massifs?\b|parterre|a la francaise/, kind: 'vhjardin', first: true, reason: 'Le jardin à la française : un massif par ancêtre, une rangée par génération.'},
        {rx: /delta|bras (du|d.un) fleuve|branches? (eteintes?|asseche\w*)|lit a sec/, kind: 'vhdelta', first: true, reason: 'Le delta du fleuve : les descendants d’un couple, jusqu’à la mer.'},
        {rx: /labyrinthe.{0,30}(recherche|ancetre|impasse)|(recherche|ancetre|impasse)\w*.{0,30}labyrinthe/, kind: 'vhlabyrinthe', first: true, reason: 'Le labyrinthe des recherches : chaque impasse est un ancêtre bloqué.'},
        {rx: /ronds? dans l.eau|pierres? (jetees?|dans l.(eau|etang))|jardin (zen|de pierres)|sable ratisse/, kind: 'vhronds', first: true, reason: 'Les ronds dans l’eau : une pierre par famille, un mariage là où les ronds se touchent.'},
        {rx: /cercles? dans les? (bles?|champs?)|agroglyphe|crop circle/, kind: 'fan', preset: 'bles', first: true, reason: 'Ton éventail d’ancêtres, couché dans un champ : un ancêtre inconnu reste debout, en épis.'},
        {rx: /crateres?|la lune de|sur la lune/, kind: 'vhlune', first: true, reason: 'La Lune de la famille : un cratère par personne, plus grand quand la vie fut longue.'},
    ];
    ext.diagramAssistantWords = [...WORDS, ...(ext.diagramAssistantWords || [])];
})();
