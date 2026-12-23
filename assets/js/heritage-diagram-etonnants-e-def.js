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
            ...advd([pct('hauteur', 'Hauteur du dessin', 100, 60, 160), coul('window', 'Fenêtres du village', '#ffc861'), oui('counter', 'L’année et le nombre de naissances'), oui('stars', 'Les étoiles'), oui('reflet', 'Le reflet dans l’eau'), oui('crowd', 'Les gens sur la rive')])],
        time: timeBy('rows', 'year'), apps: [...ANC, ['all', '🌳 Toute la base, une couleur par nom'], ['place', '🌳 Toute la base, une couleur par lieu de naissance'], ['cent', '🌳 Toute la base, une couleur par siècle']],
        pieces: {fusee: 'Les fusées', nom: 'Les noms', annee: 'Les années', compteur: 'L’année et le nombre', village: 'Le village', foule: 'Les gens sur la rive', reflet: 'Les reflets', eau: 'L’eau', colline: 'Les collines', etoile: 'Les étoiles', fond: 'Le ciel', message: 'Le message'}};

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
        grids: [{key: 'rows', label: 'La famille (la première personne est au centre)', cols: [C('name', 'Nom'), C('sex', 'Homme ou femme', 'select', {choices: [['m', 'Homme'], ['f', 'Femme']]}), C('year', 'Naissance (année)'), C('fa', 'Son père (le même nom)'), C('mo', 'Sa mère (le même nom)'), C('spouse', 'Conjoints (séparés par ;)'), C('n', 'Événements', 'number'), C('kids', 'Enfants', 'number'), C('photo', 'Une photo ?', 'select', {choices: [['', 'Non'], ['1', 'Oui']]})]}],
        options: [C('center', 'La personne au centre (son nom)'), C('deg', 'Jusqu’au degré', 'range', {min: 1, max: 6, step: 1, def: 4}), C('tilt', 'Vu de côté (petit) ou d’en haut (grand)', 'range', {min: 6, max: 70, step: 1, def: 33, unit: '°'}), coul('c0', 'Côté père', '#4f9dff'), coul('c1', 'Côté mère', '#ff7fa8'), coul('c2', 'Frères et sœurs', '#ffc94d'), coul('c3', 'Descendants', '#5fd99a'), oui('moons', 'Une petite lune par enfant'), oui('rings', 'Un anneau s’il reste une photo'), QUI, ADV,
            ...advd([C('names', 'Les noms', 'select', {choices: [['', 'Le prénom, et le lien des plus proches'], ['tous', 'Le nom complet'], ['lien', 'Seulement le lien'], ['aucun', 'Aucun nom']]}), C('centerText', 'Texte écrit au centre'), C('mes', 'La taille suit (pour « Partir des données »)', 'select', {choices: [['', 'Les événements'], ['age', 'Les années vécues'], ['src', 'Les sources']]}), C('skin', 'Surface des planètes', 'select', {choices: [['', 'Bandes et cratères'], ['lisse', 'Lisse'], ['bandes', 'Des bandes'], ['crateres', 'Des cratères']]}), pct('size', 'Taille des planètes', 100, 50, 180), pct('sunsize', 'Taille du soleil', 100, 50, 180), pct('hauteur', 'Hauteur du dessin', 100, 60, 160),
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
            ...advd([C('sens', 'Position de l’hélice', 'select', {choices: [['', 'Penchée, vers le lointain'], ['couchee', 'Couchée'], ['debout', 'Debout (une colonne à imprimer)']]}), oui('dates', 'Les dates à côté des noms', false), oui('genlab', 'Le nom des générations'), oui('rings', 'Les alliances'), coul('ring', 'Couleur des alliances', '#ffc93c'), pct('size', 'Taille des billes', 100, 50, 160), pct('thick', 'Épaisseur des brins', 100, 40, 180), C('mist', 'Brume au loin', 'range', {min: 0, max: 95, step: 1, def: 62, unit: '%'}), oui('glow', 'Les lueurs du fond'), pct('hauteur', 'Hauteur du dessin', 100, 60, 160)])],
        animParams: [AVANCE('Tour de l’hélice')], apps: [...ANC, ['who', '🌳 Les ancêtres de la personne écrite dans « Qui ? »']],
        pieces: {pere: 'Les pères', mere: 'Les mères', manque: 'Les ancêtres à trouver', brinpere: 'Le brin des pères', brinmere: 'Le brin des mères', barreau: 'Les barreaux', alliance: 'Les alliances', nom: 'Les noms', generation: 'Les générations', compte: 'Le compte', lueur: 'Les lueurs', fond: 'Le fond', message: 'Le message'}};

    D.declare('etonnants-e', DEF);
    /* 💡 « Je veux représenter… » : les mots qui y mènent (sans accents) */
    const WORDS = [
        {rx: /feu d.?artifice|fusees?|bouquet final/, kind: 'etfeu', first: true, reason: 'Une fusée par naissance, à son année.'},
        {rx: /systeme solaire|planetes?|en orbite/, kind: 'etsolaire', first: true, reason: 'Une personne au centre, ses proches en orbite.'},
        {rx: /helice|spirale d.?adn|double helice/, kind: 'ethelice', first: true, reason: 'Les couples d’ancêtres en double hélice.'}
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
})();
