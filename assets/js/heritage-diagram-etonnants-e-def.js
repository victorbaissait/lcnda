/* LCNDA — 📊 Diagrammes étonnants, lot e : la science et le spectacle (le petit fichier : noms, aides, tableaux, réglages, exemples).
 * Le dessin est dans heritage-diagram-etonnants-e.js, chargé la première fois qu'on en montre un (heritage-diagram-tard.js, groupe « etonnants-e »).
 * etfeu 🎆, etsolaire 🪐, ethelice 🧬, etcoeur 💓, etmain ✋, etempreinte 🫆, etradio 🩻. Essai : tests/test-diagrammes-etonnants-e.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const D = ext.diagramTard, L17 = ext.diagramLot17; if (!D || !L17) return;
    const {i18n, C, timeBy, rowsOf, yearOf} = L17.H;
    /* les réglages avancés : cachés tant que la case n'est pas cochée */
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const advd = list => list.map(o => ({...o, when: s => !!s.o?.adv && (!o.when || o.when(s))}));
    const pct = (k, label, def = 100, min = 50, max = 160) => C(k, label, 'range', {min, max, step: 5, def, unit: '%'});
    const oui = (k, label, def = true) => C(k, label, 'check', {def});
    const coul = (k, label, def) => C(k, label, 'color', {def});
    const obj = (cols, L) => L.split('\n').map(l => { const v = l.split('|'), r = {}; cols.forEach((c, i) => { r[c] = v[i] || ''; }); return r; });
    const ANC = [['tree', '🌳 Mes ancêtres'], ['fa', '🌳 Mes ancêtres du côté père'], ['mo', '🌳 Mes ancêtres du côté mère']];

    /* ═════════ 🎆 Le feu d'artifice des naissances ═════════ */
    const sampleFeu = () => ({o: {title: i18n('Les naissances de la famille')}, branches: obj(['name', 'color', 'shape'], 'MAZAUD|#ffb23e|boule\nLACOMBE|#4fc0ff|saule\nDURAND|#74f5a0|anneau\nVALOMBRE|#ff6a9c|palmier'),
        rows: obj(['name', 'year', 'age', 'branch'], 'Martin DURAND|1751|71|DURAND\nMarguerite DURAND|1771|74|DURAND\nPierre VALOMBRE|1770|62|VALOMBRE\nÉtienne DURAND|1784|67|DURAND\nCatherine LACOMBE|1788|85|LACOMBE\nLéonard MAZAUD|1798|73|MAZAUD\nJeanne VALOMBRE|1803|74|VALOMBRE\nJoseph DURAND|1824|64|DURAND\nAntoine LACOMBE|1825|65|LACOMBE\nJean MAZAUD|1826|69|MAZAUD\nPierre MAZAUD|1829|72|MAZAUD\nMarie VALOMBRE|1830|74|VALOMBRE\nMarguerite VALOMBRE|1831|74|VALOMBRE\nLéonard MAZAUD|1855|62|MAZAUD\nJean LACOMBE|1856|75|LACOMBE\nLouise MAZAUD|1861|83|MAZAUD\nMadeleine VALOMBRE|1861|69|VALOMBRE\nMarie MAZAUD|1864|3|MAZAUD\nClaire DURAND|1866|84|DURAND\nFrançois MAZAUD|1868|73|MAZAUD\nRosa DURAND|1875|76|DURAND\nJulien MAZAUD|1883|73|MAZAUD\nPaul LACOMBE|1885|76|LACOMBE\nMarguerite LACOMBE|1888|86|LACOMBE\nHenri LACOMBE|1892|23|LACOMBE\nGaston VALOMBRE|1893|73|VALOMBRE\nRose LACOMBE|1894|3|LACOMBE\nJeanne LACOMBE|1897|86|LACOMBE\nLucien DURAND|1913|77|DURAND\nSuzanne LACOMBE|1915|88|LACOMBE\nRobert VALOMBRE|1921|78|VALOMBRE')});
    const FORMES = [['boule', 'Une boule'], ['saule', 'Un saule qui retombe'], ['anneau', 'Un anneau'], ['palmier', 'Un palmier']];
    const DEF = {};
    DEF.etfeu = {icon: '🎆', label: 'Le feu d’artifice des naissances', group: 'Frises', legend: 'bottom', sample: sampleFeu, multi: false, multiWhy: 'Un seul ciel par dessin : pour plusieurs familles, donne une branche à chacune.',
        help: 'Une fusée par naissance, tirée à son année. Sa couleur et sa forme disent la branche, sa taille dit les années vécues : une longue vie remplit le ciel, une vie courte reste une petite étoile. Avec ▶, elles partent l’une après l’autre.',
        grids: [{key: 'rows', label: 'Les naissances (une fusée par ligne)', cols: [C('name', 'Nom'), C('year', 'Naissance (année)'), C('age', 'Années vécues', 'number'), C('branch', 'Branche')]},
            {key: 'branches', label: 'Les branches (couleur et forme)', cols: [C('name', 'Branche'), C('color', 'Couleur', 'color'), C('shape', 'Forme de ses fusées', 'select', {choices: [['', 'Choisie par le dessin'], ...FORMES]})]}],
        options: [C('at', 'Jusqu’en (année)', 'number'), C('form', 'Forme des fusées', 'select', {choices: [['', 'Une forme par branche'], ...FORMES]}), C('names', 'Les noms', 'select', {choices: [['', 'La plus longue vie de chaque branche'], ['tous', 'Tous ceux qui tiennent'], ['aucun', 'Aucun nom']]}), pct('size', 'Taille des fusées', 100, 40, 180), coul('sky', 'Couleur du ciel', '#0c1236'), ADV,
            ...advd([C('decor', 'Le paysage', 'select', {choices: [['', 'Un village au bord de l’eau'], ['montagne', 'Des montagnes et un lac'], ['mer', 'La mer, un phare et un voilier'], ['ciel', 'Seulement le ciel']]}), pct('hauteur', 'Hauteur du dessin', 100, 60, 160), {...coul('window', 'Fenêtres du village', '#ffc861'), when: s => !s.o?.decor}, oui('counter', 'L’année et le nombre de naissances'), oui('stars', 'Les étoiles'), {...oui('reflet', 'Le reflet dans l’eau'), when: s => s.o?.decor !== 'ciel'}, {...oui('crowd', 'Les gens sur la rive'), when: s => s.o?.decor !== 'ciel'}])],
        time: timeBy('rows', 'year'), apps: [...ANC, ['all', '🌳 Toute la base, une couleur par nom'], ['place', '🌳 Toute la base, une couleur par lieu de naissance'], ['cent', '🌳 Toute la base, une couleur par siècle'], ['sex', '🌳 Toute la base, une couleur pour les hommes, une pour les femmes']],
        pieces: {fusee: 'Les fusées', nom: 'Les noms', annee: 'Les années', compteur: 'L’année et le nombre', village: 'Le village', foule: 'Les gens sur la rive', reflet: 'Les reflets', eau: 'L’eau', colline: 'Les collines', montagne: 'Les montagnes', phare: 'Le phare', voilier: 'Le voilier', etoile: 'Les étoiles', fond: 'Le ciel', message: 'Le message'}};

    /* ═════════ 🪐 Le système solaire de la famille ═════════ */
    const sampleSolaire = () => ({o: {title: i18n('Le système solaire de la famille'), center: 'Louise MAZAUD'}, rows: obj(['name', 'sex', 'year', 'fa', 'mo', 'spouse', 'n', 'kids', 'photo'], `Louise MAZAUD|f|1861|Pierre MAZAUD|Anne DURAND|Jean LACOMBE|31||1
Pierre MAZAUD|m|1829|Léonard MAZAUD|Jeanne VALOMBRE||24|4|1
Anne DURAND|f|1828|Étienne DURAND|Catherine LACOMBE||19|4|1
Antoine MAZAUD|m|1857|Pierre MAZAUD|Anne DURAND||18|2|1
Marie MAZAUD|f|1864|Pierre MAZAUD|Anne DURAND||2||
François MAZAUD|m|1868|Pierre MAZAUD|Anne DURAND||22|1|1
Léonard MAZAUD|m|1798|Jean MAZAUD|Marguerite DURAND||15|3|
Jeanne VALOMBRE|f|1803|Pierre VALOMBRE|Toinette LACOMBE||13|3|
Étienne DURAND|m|1784|Martin DURAND|Françoise MAZAUD||12|2|
Catherine LACOMBE|f|1788|Blaise LACOMBE|Louise VALOMBRE||14|2|
Jean MAZAUD|m|1766||||9|1|
Marguerite DURAND|f|1771||||7|1|
Pierre VALOMBRE|m|1770||||8|1|
Toinette LACOMBE|f|1777||||6|1|
Martin DURAND|m|1751||||7|1|
Françoise MAZAUD|f|1758||||5|1|
Blaise LACOMBE|m|1755||||10|1|
Louise VALOMBRE|f|1762||||5|1|
Jean MAZAUD (1826)|m|1826|Léonard MAZAUD|Jeanne VALOMBRE||13|2|
Mariette MAZAUD|f|1833|Léonard MAZAUD|Jeanne VALOMBRE||6||
Joseph DURAND|m|1824|Étienne DURAND|Catherine LACOMBE||11|2|
Léon MAZAUD|m|1855|Jean MAZAUD (1826)|||11||
Rose MAZAUD|f|1859|Jean MAZAUD (1826)|||9||
Émile DURAND|m|1862|Joseph DURAND|||10||1
Claire DURAND|f|1866|Joseph DURAND|||8||
Paul LACOMBE|m|1885||Louise MAZAUD||21|2|1
Marguerite LACOMBE|f|1888||Louise MAZAUD||23|2|1
Henri LACOMBE|m|1892||Louise MAZAUD||14||1
Rose LACOMBE|f|1894||Louise MAZAUD||2||
Jeanne LACOMBE|f|1897||Louise MAZAUD||19|1|1
André LACOMBE|m|1912|Paul LACOMBE|||15||1
Suzanne LACOMBE|f|1915|Paul LACOMBE|||14||1
Lucien DURAND|m|1913||Marguerite LACOMBE||12||
Hélène DURAND|f|1919||Marguerite LACOMBE||17||1
Robert VALOMBRE|m|1921||Jeanne LACOMBE||13||
Julien MAZAUD|m|1883|Antoine MAZAUD|||10||
Berthe MAZAUD|f|1886|Antoine MAZAUD|||9||
Juan MAZAUD|m|1899|François MAZAUD|||8||`)});
    const AVANCE = (label, key = 'avance') => ({key, label, min: 0, max: 1, step: .01, default: 1});
    const QUI = C('who', 'Qui ? (son nom, pour « Partir des données »)');
    DEF.etsolaire = {icon: '🪐', label: 'Le système solaire de la famille', group: 'Généalogie', legend: 'bottom', sample: sampleSolaire, multi: false, multiWhy: 'Une seule personne au centre par dessin.',
        help: 'Une personne devient le soleil, son conjoint une étoile toute proche. Ses proches tournent autour : plus le lien est lointain, plus l’orbite est grande. La taille d’une planète suit le nombre d’événements de la fiche ; une petite lune par enfant, un anneau s’il reste une photo. Écris un autre nom au centre : tout le ciel se refait.',
        grids: [{key: 'rows', label: 'La famille (la première personne est au centre)', cols: [C('name', 'Nom'), C('sex', 'Homme ou femme', 'select', {choices: [['', 'Sexe inconnu'], ['m', 'Homme'], ['f', 'Femme']]}), C('year', 'Naissance (année)'), C('fa', 'Son père (le même nom)'), C('mo', 'Sa mère (le même nom)'), C('spouse', 'Conjoints (séparés par ;)'), C('n', 'Événements', 'number'), C('kids', 'Enfants', 'number'), C('photo', 'Une photo ?', 'select', {choices: [['', 'Non'], ['1', 'Oui']]})]}],
        options: [C('center', 'La personne au centre (son nom)'), C('deg', 'Jusqu’au degré', 'range', {min: 1, max: 6, step: 1, def: 4}), C('tilt', 'Vu de côté (petit) ou d’en haut (grand)', 'range', {min: 6, max: 70, step: 1, def: 33, unit: '°'}), ...[['c0', 'Côté père', '#4f9dff', ''], ['c1', 'Côté mère', '#ff7fa8', ''], ['c2', 'Frères et sœurs', '#ffc94d', ''], ['c3', 'Descendants', '#5fd99a', ''], ['h0', 'Les hommes', '#4f9dff', 'sexe'], ['h1', 'Les femmes', '#ff7fa8', 'sexe'], ['s0', 'Couleur 1', '#4f9dff', 'siecle'], ['s1', 'Couleur 2', '#ff7fa8', 'siecle'], ['s2', 'Couleur 3', '#ffc94d', 'siecle'], ['s3', 'Couleur 4', '#5fd99a', 'siecle']].map(([k, l, d, m]) => ({...coul(k, l, d), when: s => (s.o?.by || '') === m})), oui('moons', 'Une petite lune par enfant'), oui('rings', 'Un anneau s’il reste une photo'), QUI, ADV,
            ...advd([C('by', 'Les couleurs', 'select', {choices: [['', 'Une par côté de la famille'], ['siecle', 'Une par siècle de naissance'], ['sexe', 'Une pour les hommes, une pour les femmes']]}), C('names', 'Les noms', 'select', {choices: [['', 'Le prénom, et le lien des plus proches'], ['tous', 'Le nom complet'], ['lien', 'Seulement le lien'], ['aucun', 'Aucun nom']]}), C('centerText', 'Texte écrit au centre'), C('mes', 'La taille suit (pour « Partir des données »)', 'select', {choices: [['', 'Les événements'], ['age', 'Les années vécues'], ['src', 'Les sources']]}), C('skin', 'Surface des planètes', 'select', {choices: [['', 'Bandes et cratères'], ['lisse', 'Lisse'], ['bandes', 'Des bandes'], ['crateres', 'Des cratères']]}), pct('size', 'Taille des planètes', 100, 50, 180), pct('sunsize', 'Taille du soleil', 100, 50, 180), pct('hauteur', 'Hauteur du dessin', 100, 60, 160),
                coul('sky', 'Couleur de l’espace', '#0a0e24'), coul('sun', 'Couleur du soleil', '#ffb52e'), coul('orbit', 'Couleur des orbites', '#96b4ff'), oui('nebula', 'Les nébuleuses'), oui('stars', 'Les étoiles'), C('tours', 'Vitesse (nombre de tours)', 'range', {min: 1, max: 6, step: 1, def: 1}), C('sens', 'Sens', 'select', {choices: [['', 'Comme une montre'], ['inv', 'Dans l’autre sens']]})])],
        animParams: [AVANCE('Tour des planètes')], apps: [['root', '🌳 La personne de départ et ses proches'], ['who', '🌳 La personne écrite dans « Qui ? »']],
        pieces: {soleil: 'Le soleil', conjoint: 'Le conjoint', planete: 'Les planètes', nom: 'Les noms', orbite: 'Les orbites', compte: 'Le compte', nebuleuse: 'Les nébuleuses', etoile: 'Les étoiles', fond: 'L’espace', message: 'Le message'}};

    /* ═════════ 🧬 L'hélice des ancêtres ═════════ */
    const ABSENTS = [19, 22, 27, 33, 38, 39, 41, 44, 45, 50, 54, 55, 60], HOM = ['Jean', 'Pierre', 'Antoine', 'Léonard', 'Martin', 'Étienne', 'Blaise', 'François'], FEM = ['Marie', 'Anne', 'Jeanne', 'Catherine', 'Marguerite', 'Françoise', 'Toinette', 'Louise'], SURN = ['MAZAUD', 'DURAND', 'LACOMBE', 'VALOMBRE'];
    /** une ascendance inventée : 14 ancêtres datés, puis deux générations avec des absents */
    const ascendance = () => { const L = obj(['sosa', 'name', 'dates'], '2|Pierre MAZAUD|1829–1901\n3|Anne DURAND|1828–1899\n4|Léonard MAZAUD|1798–1871\n5|Jeanne VALOMBRE|1803–1877\n6|Étienne DURAND|1784–1851\n7|Catherine LACOMBE|1788–1873\n8|Jean MAZAUD|1766–1839\n9|Marguerite DURAND|1771–1845\n10|Pierre VALOMBRE|1770–1832\n11|Toinette LACOMBE|1777–1850\n12|Martin DURAND|1751–1822\n13|Françoise MAZAUD|1758–1829\n14|Blaise LACOMBE|1755–1831\n15|Louise VALOMBRE|1762–1809'), nom = new Map(L.map(r => [+r.sosa, r.name.split(' ')[1]]));
        for (let s = 16; s < 64; s++) { nom.set(s, s % 2 ? SURN[((s * 5) >> 1) % 4] : nom.get(s / 2)); if (!ABSENTS.includes(s)) L.push({sosa: String(s), name: `${(s % 2 ? FEM : HOM)[(s * 5 + (s >> 2)) % 8]} ${nom.get(s)}`, dates: ''}); } return L; };
    DEF.ethelice = {icon: '🧬', label: 'L’hélice des ancêtres', group: 'Généalogie', legend: 'bottom', sample: () => ({o: {title: i18n('L’hélice des ancêtres de Louise')}, rows: ascendance()}), multi: false, multiWhy: 'Une seule personne par hélice.',
        help: 'L’arbre s’enroule en double hélice : un brin pour les pères, un brin pour les mères, un barreau par couple avec son alliance. Les parents sont tout près, les plus anciens au loin. Un barreau cassé : il manque quelqu’un. C’est ton arbre, pas une analyse ADN.',
        grids: [{key: 'rows', label: 'Les ancêtres (2 = le père, 3 = la mère, 4 = le père du père…)', cols: [C('sosa', 'Numéro d’ancêtre (Sosa)', 'number'), C('name', 'Nom'), C('dates', 'Dates')]}],
        options: [C('rot', 'Tourner à la main', 'range', {min: 0, max: 360, step: 1, def: 34, unit: '°'}), C('gens', 'Générations', 'range', {min: 2, max: 6, step: 1, def: 5}), C('tors', 'Torsion', 'range', {min: 8, max: 60, step: 1, def: 33, unit: '°'}), coul('c0', 'Les pères', '#2f86ff'), coul('c1', 'Les mères', '#ff4f86'), coul('bg', 'Le fond', '#0a1030'), C('names', 'Les noms', 'select', {choices: [['', 'Les plus proches'], ['tous', 'Tous ceux qui tiennent'], ['aucun', 'Aucun nom']]}), QUI, ADV,
            ...advd([C('sens', 'Position de l’hélice', 'select', {choices: [['', 'Penchée, vers le lointain'], ['couchee', 'Couchée'], ['debout', 'Debout (une colonne à imprimer)']]}), C('by', 'Les couleurs', 'select', {choices: [['', 'Une pour les pères, une pour les mères'], ['gp', 'Une couleur par grand-parent']]}), ...[['g0', 'Grand-père paternel', '#2f86ff'], ['g1', 'Grand-mère paternelle', '#1fc8a6'], ['g2', 'Grand-père maternel', '#ff4f86'], ['g3', 'Grand-mère maternelle', '#ffb03a']].map(([k, l, d]) => ({...coul(k, l, d), when: s => s.o?.by === 'gp'})), oui('ini', 'Les initiales dans les billes', false), oui('dates', 'Les dates à côté des noms', false), oui('genlab', 'Le nom des générations'), oui('rings', 'Les alliances'), coul('ring', 'Couleur des alliances', '#ffc93c'), pct('size', 'Taille des billes', 100, 50, 160), pct('thick', 'Épaisseur des brins', 100, 40, 180), C('mist', 'Brume au loin', 'range', {min: 0, max: 95, step: 1, def: 62, unit: '%'}), oui('glow', 'Les lueurs du fond'), pct('hauteur', 'Hauteur du dessin', 100, 60, 160)])],
        animParams: [AVANCE('Tour de l’hélice')], apps: [...ANC, ['who', '🌳 Les ancêtres de la personne écrite dans « Qui ? »']],
        pieces: {pere: 'Les pères', mere: 'Les mères', manque: 'Les ancêtres à trouver', brinpere: 'Le brin des pères', brinmere: 'Le brin des mères', barreau: 'Les barreaux', alliance: 'Les alliances', nom: 'Les noms', generation: 'Les générations', compte: 'Le compte', lueur: 'Les lueurs', fond: 'Le fond', message: 'Le message'}};

    /* ═════════ 💓 Le cœur de la famille ═════════ */
    const sampleCoeur = () => ({o: {title: i18n('Le cœur de la famille')}, rows: obj(['name', 'birth', 'death', 'branch'], 'Martin DURAND|1751|1822|DURAND\nBlaise LACOMBE|1755|1831|LACOMBE\nFrançoise MAZAUD|1758|1829|DURAND\nLouise VALOMBRE|1762|1809|LACOMBE\nJean MAZAUD|1766|1839|MAZAUD\nPierre VALOMBRE|1770|1832|VALOMBRE\nMarguerite DURAND|1771|1845|MAZAUD\nToinette LACOMBE|1777|1850|VALOMBRE\nÉtienne DURAND|1784|1851|DURAND\nCatherine LACOMBE|1788|1873|LACOMBE\nLéonard MAZAUD|1798|1871|MAZAUD\nJeanne VALOMBRE|1803|1877|VALOMBRE\nJoseph DURAND|1824|1888|DURAND\nAntoine LACOMBE|1825|1890|LACOMBE\nJeannot MAZAUD|1826|1895|MAZAUD\nAnne DURAND|1828|1899|DURAND\nPierre MAZAUD|1829|1901|MAZAUD\nMarie VALOMBRE|1830|1904|VALOMBRE\nMarguerite VALOMBRE|1831|1905|VALOMBRE\nMariette MAZAUD|1833|1910|MAZAUD\nLéon MAZAUD|1855|1917|MAZAUD\nJean LACOMBE|1856|1931|LACOMBE\nAntoine MAZAUD|1857|1922|MAZAUD\nRose MAZAUD|1859|1938|MAZAUD\nLouise MAZAUD|1861|1944|MAZAUD\nMadeleine VALOMBRE|1861|1930|VALOMBRE\nÉmile DURAND|1862|1915|DURAND\nMarie MAZAUD|1864|1867|MAZAUD\nClaire DURAND|1866|1950|DURAND\nFrançois MAZAUD|1868|1941|MAZAUD\nRosa DURAND|1875|1951|DURAND\nJulien MAZAUD|1883|1956|MAZAUD\nLouis DURAND|1884|1952|DURAND\nPaul LACOMBE|1885|1961|LACOMBE\nHenri LACOMBE|1892|1915|LACOMBE\nRosette LACOMBE|1894|1897|LACOMBE')});
    DEF.etcoeur = {icon: '💓', label: 'Le cœur de la famille', group: 'Vie et mort', noLegend: true, sample: sampleCoeur, multi: false, multiWhy: 'Un seul pouls par dessin : coche « Un tracé par branche » pour en voir plusieurs.',
        help: 'La famille a un pouls. Une naissance fait monter le tracé, un décès le fait descendre, une période calme reste plate. À côté, le nombre de vivants, année par année. Sur un écran, ou à l’encre sur du papier quadrillé.',
        grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Nom'), C('birth', 'Naissance (année)'), C('death', 'Décès (année)'), C('branch', 'Branche')]}],
        options: [C('at', 'Année montrée', 'number'), C('span', 'Largeur de l’écran (années, vide = tout)', 'number', {min: 10}), pct('amp', 'Hauteur des battements', 100, 40, 160), C('support', 'Apparence', 'select', {choices: [['', 'Un écran'], ['papier', 'Du papier quadrillé']]}), coul('color', 'Couleur du tracé', ''), ADV,
            ...advd([C('beat', 'Forme des battements', 'select', {choices: [['', 'Pointus'], ['doux', 'Arrondis']]}), oui('split', 'Un tracé par branche', false), pct('thick', 'Épaisseur du tracé', 100, 50, 250), C('phrase', 'Phrase sous le tracé'), C('upName', 'Mot pour ce qui monte'), C('downName', 'Mot pour ce qui descend'), oui('counter', 'Les chiffres'), oui('years', 'Les années'), oui('calm', 'Le plus long calme'), oui('ticks', 'Un petit trait par personne (son nom au survol)', false), oui('grid', 'Le quadrillage'), coul('gridc', 'Couleur du quadrillage', ''),
                {...coul('box', 'Couleur de l’appareil', '#c3cbd1'), when: s => s.o?.support !== 'papier'}, {...oui('glare', 'Le reflet de la vitre'), when: s => s.o?.support !== 'papier'}, {...coul('paper', 'Couleur du papier', '#fff7f2'), when: s => s.o?.support === 'papier'}, pct('hauteur', 'Hauteur du dessin', 100, 60, 160)])],
        time: {range: s => { const y = rowsOf(s, 'rows', 6000).flatMap(r => [yearOf(r.birth), yearOf(r.death)]).filter(v => v !== null); return y.length ? [Math.floor(Math.min(...y)), Math.ceil(Math.max(...y))] : [NaN, NaN]; }, at: (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; }},
        apps: [...ANC, ['all', '🌳 Toute la base'], ['who', '🌳 Les ancêtres de la personne écrite dans « Qui ? »']],
        pieces: {trace: 'Les tracés', point: 'Les points de lumière', chiffre: 'Les chiffres', annee: 'Les années', calme: 'Le plus long calme', phrase: 'La phrase', branche: 'Les branches', naissance: 'Les traits des naissances', deces: 'Les traits des décès', grille: 'Le quadrillage', ecran: 'L’écran ou le papier', cadran: 'Le fond des chiffres', reflet: 'Le reflet', appareil: 'L’appareil', bouton: 'Les boutons', lampe: 'La lampe', trous: 'Les trous du papier', fond: 'Le fond', message: 'Le message'}};
    DEF.etcoeur.options.splice(5, 0, QUI, C('place', 'Un seul lieu (pour « Partir des données »)'));

    /* ═════════ ✋ Les lignes de la main ═════════ */
    const sampleMain = () => ({o: {title: i18n('Une vie dans la main'), name: 'Louise MAZAUD', birth: '1861', death: '1944'}, rows: [...obj(['line', 'year', 'text'], 'mariage|1884|Jean LACOMBE\nenfant|1885|Paul\nenfant|1888|Marguerite\nenfant|1892|Henri\nenfant|1894|Rose\nenfant|1897|Jeanne\nvoyage|1861|Naves\nvoyage|1879|Tulle\nvoyage|1884|Naves\nvie|1884|\nvie|1914|'), ...[['1879', 'Servante à Tulle'], ['1884', 'cultivatrice'], ['1909', 'épicière']].map(([year, t]) => ({line: 'metier', year, text: i18n(t)}))]});
    DEF.etmain = {icon: '✋', label: 'Les lignes de la main', group: 'Vie et mort', noLegend: true, sample: sampleMain, multi: false, multiWhy: 'Une main par personne.',
        help: 'Une paume, et une vie écrite dedans. La ligne de vie porte les dates : plus la vie est longue, plus elle descend. La ligne de cœur porte les mariages et les enfants, la ligne de tête les métiers, les petites lignes du bord les lieux. Rien n’est deviné : tout vient de la fiche.',
        grids: [{key: 'rows', label: 'Ce que portent les lignes', cols: [C('line', 'Ligne', 'select', {choices: [['vie', 'Ligne de vie : une date'], ['mariage', 'Ligne de cœur : un mariage (avec qui)'], ['enfant', 'Ligne de cœur : un enfant'], ['metier', 'Ligne de tête : un métier'], ['voyage', 'Ligne de voyage : un lieu']]}), C('year', 'Année'), C('text', 'Ce qui est écrit')]}],
        options: [C('name', 'Nom de la personne'), C('birth', 'Naissance (année)', 'number'), C('death', 'Décès (année)', 'number'), C('side', 'Main', 'select', {choices: [['', 'La gauche'], ['droite', 'La droite']]}), coul('skin', 'Couleur de la main', ''), coul('bg', 'Couleur du fond', '#17303a'), coul('ink', 'Couleur de l’encre', '#ffd98a'), C('thick', 'Épaisseur des lignes', 'range', {min: 3, max: 12, step: 1, def: 6}), oui('dates', 'Les dates sur la ligne de vie'), QUI, ADV,
            ...advd([C('surf', 'Matière du fond', 'select', {choices: [['', 'Uni'], ['papier', 'Du papier ancien'], ['bois', 'Des planches de bois']]}), C('shape', 'Forme de la main', 'select', {choices: [['', 'Main ordinaire'], ['fine', 'Main fine'], ['large', 'Main large'], ['enfant', 'Une main d’enfant']]}), C('matter', 'Matière', 'select', {choices: [['', 'La peau'], ['platre', 'Du plâtre'], ['bronze', 'Du bronze'], ['trait', 'Un dessin au trait']]}), C('light', 'Lumière : de la gauche vers la droite', 'range', {min: 0, max: 180, step: 1, def: 52, unit: '°'}), coul('ink_vie', 'Encre de la ligne de vie', ''), coul('ink_coeur', 'Encre de la ligne de cœur', ''), coul('ink_tete', 'Encre de la ligne de tête', ''), coul('ink_voyage', 'Encre des lignes de voyage', ''), C('texts', 'Les phrases autour', 'select', {choices: [['', 'Les montrer'], ['aucun', 'Les cacher toutes']]}), oui('no_coeur', 'Cacher la phrase de la ligne de cœur', false), oui('no_tete', 'Cacher la phrase de la ligne de tête', false), oui('no_voyage', 'Cacher la phrase des lignes de voyage', false), oui('no_vie', 'Cacher la phrase de la ligne de vie', false)])],
        animParams: [AVANCE('La vie s’écrit')], apps: [['best', '🌳 Mon ancêtre le mieux connu'], ['long', '🌳 Mon ancêtre qui a vécu le plus longtemps'], ['who', '🌳 La personne écrite dans « Qui ? »']],
        pieces: {main: 'La paume et les doigts', ligne: 'Les lignes', date: 'Les années sur la ligne de vie', mariage: 'Les mariages', enfant: 'Les enfants', metier: 'Les métiers', voyage: 'Les lieux', legende: 'Les phrases', fil: 'Les fils vers les phrases', nom: 'Le nom', pli: 'Les plis de la main', ombre: 'L’ombre', bandeau: 'Le bandeau du bas', fond: 'Le fond', message: 'Le message'}};

    /* ═════════ 🫆 L'empreinte de la famille ═════════ */
    DEF.etempreinte = {icon: '🫆', label: 'L’empreinte de la famille', group: 'Art et son', legend: 'bottom', sample: () => ({o: {title: i18n('L’empreinte de la famille'), name: 'MAZAUD'}, rows: ascendance().map(({sosa, name}) => ({sosa, name}))}), multi: false, multiWhy: 'Une empreinte par arbre.',
        help: 'Un dessin d’empreinte digitale calculé d’après l’arbre. Tu es au centre. Chaque ancêtre connu fait naître une crête ; une couronne par génération, le père à gauche, la mère à droite ; un ancêtre inconnu laisse un blanc. Le même arbre donne toujours la même empreinte, un ancêtre de plus la change.',
        grids: [{key: 'rows', label: 'Les ancêtres (2 = le père, 3 = la mère, 4 = le père du père…)', cols: [C('sosa', 'Numéro d’ancêtre (Sosa)', 'number'), C('name', 'Nom')]}],
        options: [C('name', 'Nom de la famille'), C('gens', 'Générations', 'range', {min: 3, max: 6, step: 1, def: 5}), C('motif', 'Motif', 'select', {choices: [['', 'Un tourbillon'], ['boucle', 'Une boucle'], ['arche', 'Une arche'], ['arbre', 'Choisi d’après l’arbre']]}), coul('ink', 'Couleur de l’encre', '#16244f'), coul('paper', 'Couleur du papier (ou de la cire, du verre)', '#f5eedd'), oui('bygp', 'Une couleur par grand-parent', false), oui('gen', 'Montrer les générations', false), QUI, ADV,
            ...advd([C('support', 'Fond', 'select', {choices: [['', 'Du papier'], ['cire', 'Un cachet de cire'], ['verre', 'Une plaque de verre'], ['rien', 'Rien (pour un tampon)']]}), oui('text', 'Le nom, le numéro et le compte'), C('fine', 'Finesse des crêtes', 'range', {min: 60, max: 150, step: 5, def: 100, unit: '%'}), pct('press', 'Épaisseur de l’encre', 100, 50, 150), ...[['g0', 'Grand-père paternel', '#1f5fbf'], ['g1', 'Grand-mère paternelle', '#1c8a5a'], ['g2', 'Grand-père maternel', '#c0392b'], ['g3', 'Grand-mère maternelle', '#b9770e']].map(([k, l, d]) => ({...coul(k, l, d), when: s => !!s.o?.bygp}))])],
        animParams: [AVANCE('Les crêtes poussent')], apps: [...ANC, ['who', '🌳 Les ancêtres de la personne écrite dans « Qui ? »']],
        pieces: {crete: 'Les crêtes (une zone par ancêtre)', texte: 'Les textes', generation: 'Les générations', cire: 'La cire', verre: 'Les reflets du verre', fond: 'Le papier', message: 'Le message'}};

    /* ═════════ 🩻 La radiographie de l'arbre ═════════ */
    const SOURCES = [5, 6, 5, 4, 3, 4, 4, 2, 3, 1, 2, 1, 3, 2, 1, 0, 1, 2, 0, 1, 2, 1, 0, 1, 2, 2, 0, 1, 1, 0];
    DEF.etradio = {icon: '🩻', label: 'La radiographie de l’arbre', group: 'Ma recherche', noLegend: true, sample: () => ({o: {title: i18n('La radiographie de l’arbre'), name: 'Louise MAZAUD'}, rows: ascendance().filter(r => +r.sosa < 32).map(({sosa, name}) => ({sosa, name, src: String(SOURCES[sosa - 2])})), breaks: [{sosa: '4', text: i18n('né à Naves (baptême) ou à Uzerche (mariage)'), fixed: 'oui'}, {sosa: '7', text: i18n('née en 1788 (baptême) ou en 1791 (mariage)'), fixed: ''}, {sosa: '15', text: i18n('morte en 1809 (sépulture) ou en 1819 (partage)'), fixed: ''}]}), multi: false, multiWhy: 'Une radiographie par arbre.',
        help: 'L’arbre passé aux rayons X : un os par ancêtre. Plus un os est blanc, plus l’ancêtre a de sources. Une fracture montre un endroit où deux sources se contredisent ; réparée, elle porte une plaque et des vis. Un os en pointillés : un ancêtre à trouver.',
        grids: [{key: 'rows', label: 'Les ancêtres (2 = le père, 3 = la mère, 4 = le père du père…)', cols: [C('sosa', 'Numéro d’ancêtre (Sosa)', 'number'), C('name', 'Nom'), C('src', 'Nombre de sources', 'number')]}, {key: 'breaks', label: 'Les fractures : deux sources qui se contredisent', cols: [C('sosa', 'Numéro d’ancêtre (Sosa)', 'number'), C('text', 'Les deux versions'), C('fixed', 'Réparée ?', 'select', {choices: [['', 'Non, à chercher'], ['oui', 'Oui, j’ai tranché']]})]}],
        options: [C('name', 'La personne du tronc'), C('contrast', 'Contraste', 'range', {min: 50, max: 180, step: 5, def: 105, unit: '%'}), C('light', 'Lumière du panneau', 'range', {min: 40, max: 200, step: 5, def: 100, unit: '%'}), coul('film', 'Couleur du film', '#0a2348'), oui('names', 'Les noms'), oui('neg', 'En négatif (os foncés sur film clair)', false), QUI, ADV,
            ...advd([C('gens', 'Générations', 'range', {min: 2, max: 6, step: 1, def: 4}), C('mes', 'La blancheur suit (pour « Partir des données »)', 'select', {choices: [['', 'Le nombre de sources'], ['champs', 'Ce que l’on sait de chacun']]}), oui('tous', 'Écrire tous les noms qui tiennent', false), oui('nums', 'Numéroter les fractures'), oui('both', 'Écrire les deux versions sous le film'), coul('bone', 'Couleur des os', '#eaf5ff'), coul('brk', 'Couleur des fractures', '#ff8a5c'), coul('fix', 'Couleur des plaques', '#6ff0c0'), oui('leaves', 'L’ombre du feuillage'), oui('frame', 'Le cadre et ses pinces'), oui('grain', 'Le grain du film'), pct('hauteur', 'Hauteur du dessin', 100, 70, 150)])],
        animParams: [AVANCE('Passage aux rayons X')], apps: [...ANC, ['who', '🌳 Les ancêtres de la personne écrite dans « Qui ? »']],
        pieces: {os: 'Les os (un par ancêtre)', manque: 'Les ancêtres à trouver', fracture: 'Les fractures', constat: 'Les phrases des fractures', reste: 'Les autres fractures', colonne: 'La colonne', nom: 'Les noms', cote: 'Côté père, côté mère', ombre: 'L’ombre du feuillage', vivant: 'L’arbre vivant', rayon: 'Le passage des rayons X', cadre: 'Le cadre et ses pinces', halo: 'La lueur du cadre', film: 'Le film', fond: 'Le panneau lumineux', message: 'Le message'}};

    D.declare('etonnants-e', DEF);
    /* ▶ : ce qui avance sans années (« avance ») se joue aussi dans la barre de lecture ; sa durée, en secondes */
    root.addEventListener?.('DOMContentLoaded', () => { const B = ext.animeConstruit?.BUILD; if (B) Object.assign(B, {etsolaire: 24, ethelice: 16, etmain: 14, etempreinte: 10, etradio: 10}); });
    /* 💡 « Je veux représenter… » : les mots qui y mènent (sans accents) */
    const WORDS = [
        {rx: /feu d.?artifice|fusees?|bouquet final/, kind: 'etfeu', first: true, reason: 'Une fusée par naissance, à son année.'},
        {rx: /systeme solaire|planetes?|en orbite/, kind: 'etsolaire', first: true, reason: 'Une personne au centre, ses proches en orbite.'},
        {rx: /helice|spirale d.?adn|double helice/, kind: 'ethelice', first: true, reason: 'Les couples d’ancêtres en double hélice.'},
        {rx: /battements?|pouls|electrocardiogramme|coeur de la famille/, kind: 'etcoeur', first: true, reason: 'Les naissances et les décès, comme les battements d’un cœur.'},
        {rx: /lignes? de (la |ma )?main|paume|lignes? de vie/, kind: 'etmain', first: true, reason: 'Une vie écrite dans les lignes d’une main.'},
        {rx: /empreinte (de la famille|digitale)|empreintes? digitales?/, kind: 'etempreinte', first: true, reason: 'Une empreinte calculée d’après tes ancêtres.'},
        {rx: /radiographie|rayons x|squelette|fractures?/, kind: 'etradio', first: true, reason: 'Les points fragiles de l’arbre, vus aux rayons X.'}
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
})();
