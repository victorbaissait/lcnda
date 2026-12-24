/* LCNDA — 🛰 Diagrammes « vus d'en haut », lot b : les lumières et le ciel (la déclaration ; le dessin est dans heritage-diagram-haut-b.js, chargé à la demande).
 * À plat (haut.plat) : des plans posés sur la page, dans l'allure de l'app.
 *   💡 vhlumieres — La famille s'allume : chaque lieu est une lumière, elle s'éteint quand la famille s'en va ;
 *   🌃 vhsiecles  — La France de nuit, à l'époque : des carrés de lumière, d'après les habitants de chaque commune, de 1801 à 2025 (Insee) ;
 *   🌍 vhglobe    — La Terre à l'heure de sa naissance : où il faisait jour, où il faisait nuit ;
 *   🌧 vhmeteo    — La météo de la famille : les naissances tombent en averses, et l'app écrit le bulletin.
 * À charger après heritage-diagram-haut.js. Essai : tests/test-diagrammes-haut-b.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, Tard = ext.diagramTard, V = ext.vuHaut;
    if (!Tard || !V || ext.diagramRender?.KINDS?.vhlumieres) return;
    const F = V.champs, T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra}), val = (s, k) => V.vals(s)[k], est = (k, ...l) => s => l.includes(val(s, k)), pas = (k, ...l) => s => !l.includes(val(s, k));
    const dit = (k, texte, extra) => ({k: 'd_' + k, label: '', type: 'html', src: false, html: () => `<p class="ui-hint">${esc(T(texte))}</p>`, ...extra});

    /* ═════════ L'exemple des deux cartes de la famille : une famille du Limousin qui part, inventée ═════════
     * [lieu, branche, première année, dernière année, combien d'évènements] ; les évènements sont posés entre les deux, toujours aux mêmes dates */
    const VIE = [['Ussel (Corrèze)', 'MAZAUD', 1640, 1911, 30], ['Tulle', 'MAZAUD', 1652, 1932, 16], ['Aubusson (Creuse)', 'LACOMBE', 1700, 1880, 12], ['Guéret', 'LACOMBE', 1690, 1850, 8], ['Aurillac', 'DURAND', 1660, 1870, 10], ['Périgueux', 'VALOMBRE', 1720, 1900, 9], ['Brive-la-Gaillarde', 'VALOMBRE', 1760, 1950, 11],
        ['Clermont-Ferrand', 'DURAND', 1790, 1950, 11], ['Limoges', 'LACOMBE', 1810, 1950, 12], ['Bordeaux', 'VALOMBRE', 1830, 1950, 14], ['Paris', 'MAZAUD', 1845, 1950, 34], ['Lyon', 'DURAND', 1860, 1950, 12], ['Toulouse', 'VALOMBRE', 1870, 1950, 8], ['Nantes', 'LACOMBE', 1885, 1940, 6], ['Marseille', 'DURAND', 1890, 1950, 8], ['Lille', 'MAZAUD', 1895, 1950, 5], ['Strasbourg', 'LACOMBE', 1919, 1950, 5]];
    const HAMEAUX = 'Meymac M,Eygurande D,Bort-les-Orgues D,Neuvic (Corrèze) M,Égletons M,Treignac L,Felletin L,La Courtine L,Giat D,Herment D,Bourg-Lastic D,Sornac M,Peyrelevade L,Bugeat M,Corrèze M,Uzerche V,Argentat-sur-Dordogne V,Mauriac (Cantal) D,Crocq L,Auzances L,Gentioux-Pigerolles L,Eymoutiers L,Bourganeuf L,Saint-Angel (Corrèze) M,Lapleau M,Marcillac-la-Croisille V,Tauves D,Riom-ès-Montagnes D,Seilhac V,Donzenac V'.split(',').map(x => [x.slice(0, -2), x.slice(-1)]);
    const BR = {M: 'MAZAUD', L: 'LACOMBE', D: 'DURAND', V: 'VALOMBRE'}, SUITE = ['naissance', 'naissance', 'mariage', 'décès', 'naissance', 'métier', 'décès', 'naissance', 'mariage', 'photo'];
    const SUITE_M = ['naissance', 'mariage', 'naissance', 'naissance', 'décès', 'naissance', 'métier', 'naissance', 'mariage', 'décès']; // la météo : plus de monde, surtout des berceaux
    function vies(meteo) {
        const rows = [], n1 = (i, j) => ((i * 37 + j * 61 + i * j * 7) % 97) / 97, S = meteo ? SUITE_M : SUITE;
        const pose = (lieu, br, a, b, n, i) => { const par = new Map(); for (let j = 0; j < n; j++) { const y = Math.round(a + (b - a) * (n < 2 ? 0 : clampe(j + (n1(i, j) - .5) * .9, 0, n - 1) / (n - 1))), q = S[(i + j) % (y < 1870 && !meteo ? 9 : 10)], k = `${y}|${q}`; par.set(k, (par.get(k) || 0) + (meteo && q === 'naissance' ? 1 + (i + j * 2) % 3 : 1)); } par.forEach((m, k) => { const [year, what] = k.split('|'); rows.push({place: lieu, year, what, n: String(m), ...(meteo ? {} : {branch: br})}); }); };
        VIE.forEach(([l, br, a, b, n], i) => pose(l, br, a, b, meteo ? Math.round(n * 1.7) : n, i)); HAMEAUX.forEach(([l, br], i) => { const a = 1650 + (i * 47) % 150, d = 40 + (i * 31) % 90; pose(l, BR[br], a, a + d, 2 + i % 3, i + 40); });
        return rows;
    }
    const clampe = (v, a, b) => Math.max(a, Math.min(b, v));
    /** ▶ les années du tableau */
    const annees = (spec, plus = []) => { const l = (Array.isArray(spec?.rows) ? spec.rows : []).map(r => Number(String(r?.year ?? '').match(/-?\d{3,4}/)?.[0])).filter(y => Number.isFinite(y) && y > 0 && y < 3000).concat(plus); return l.length ? [Math.min(...l), Math.max(...l)] : [NaN, NaN]; };
    const auFil = (spec, y) => { spec.o = {...(spec.o || {}), __year: y}; return spec; };
    const EVTS = {key: 'rows', label: 'Ce qui s’est passé, lieu par lieu', cols: [C('place', 'Lieu', 'text', {ph: 'Tulle, « Ussel (Corrèze) » ou « Ussel 45.55, 2.31 »'}), C('year', 'Année', 'number'), C('what', 'Quoi', 'text', {ph: 'naissance, mariage, décès, métier…'}), C('n', 'Combien', 'number')]};
    const CADRES = [['', 'Tous les lieux du tableau'], ['france', 'La France entière'], ['europe', 'L’Europe'], ['monde', 'Le monde']];
    const SOURCES = [['tree', '🌳 Mes ancêtres'], ['all', '👥 Toute la famille']];

    Tard.declare('haut-b', {
        /* ═════════ 💡 La famille s'allume ═════════ */
        vhlumieres: {
            icon: '💡', label: 'La famille s’allume (les lieux, la nuit)', group: 'Cartes', multi: false, multiWhy: 'Une seule nuit par dessin : toute la famille est sur la même carte.',
            haut: {plat: true, sans: ['me', 'vv', 'hasard']},
            help: 'Chaque lieu est une lumière, sur une carte de nuit. Plus il s’y passe de choses, plus elle est grande ; elle s’éteint quand la famille s’en va. ▶ fait passer les années : on voit la famille partir vers les villes. La vitesse, la boucle, « De » et « À » sont à côté de ▶. ✓ on voit la famille bouger · ✗ c’est un dessin, pas une photo : l’app l’écrit.',
            grids: [{...EVTS, cols: [...EVTS.cols, C('branch', 'Branche', 'text', {ph: 'MAZAUD'})]}, {key: 'dates', label: 'Textes à une date (pour le film)', cols: [C('year', 'Année', 'number'), C('text', 'Texte')]}],
            sample: () => ({o: {title: T('La famille s’allume'), an: '1893'}, rows: vies(false), dates: [[1650, 'Tout commence autour d’Ussel.'], [1762, 'Une branche descend vers Brive.'], [1845, 'Le premier part à Paris.'], [1886, 'Les villages s’éteignent, les villes brillent.'], [1919, 'Presque plus personne au pays.']].map(([year, x]) => ({year: String(year), text: T(x)}))}),
            options: [
                F.choix('quoi', 'Ce qui allume une lumière', [['', 'Tout ce qui s’y passe'], ['n', 'Les naissances'], ['m', 'Les mariages'], ['d', 'Les décès'], ['t', 'Les métiers'], ['p', 'Les photos'], ['liste', 'Ma liste (dans les réglages avancés)']]),
                F.choix('coul', 'Couleurs', [['', 'Une seule couleur'], ['branche', 'Une couleur par branche : on voit qui part où']]),
                F.plage('duree', 'Une lumière dure (en années)', 5, 120, 5, 40), F.plage('halo', 'Les anneaux autour des lumières', 0, 2, .1, 1),
                F.choix('fond', 'Le fond', [['', 'La carte, en noir'], ['terre', 'La Terre la nuit, vue de l’espace (NASA)'], ['relief', 'Le relief, à peine éclairé (NASA)'], ['uni', 'Une seule couleur, sans carte']]),
                F.nombre('an', 'Année de l’image (vide : toutes les années à la fois)', {ph: '1893'}),
                ...F.avances([
                    F.titre('allume', 'Ce qui allume', {when: est('quoi', 'liste')}), F.mot('liste', 'Ma liste (des mots, séparés par des virgules)', {ph: 'baptême, contrat, service militaire', when: est('quoi', 'liste')}),
                    F.titre('lumiere', 'Les lumières'), F.plage('force', 'Leur taille', .3, 2.5, .1, 1), F.choix('fin', 'Elle s’éteint', [['', 'En douceur'], ['coup', 'D’un coup'], ['braise', 'En braise : un petit rond orange reste longtemps']]), F.coul('lc', 'Couleur des lumières', '#f2c230', {when: est('coul', '')}), F.coul('fondc', 'Couleur de la nuit', '#000000', {when: pas('fond', 'terre', 'relief')}),
                    F.titre('noms', 'Les noms'), F.choix('noms', 'Écrire les noms', [['', 'Les plus grands'], ['tous', 'Tous, tant qu’il y a de la place'], ['survol', 'Seulement au survol']]), F.plage('nmax', 'Combien de noms', 2, 40, 1, 12, {when: est('noms', '')}),
                    F.titre('film', 'Le film'), dit('film', 'Vitesse, boucle, « De » et « À » : à côté de ▶, sous l’image.'), F.plage('reste', 'Un texte reste (en années)', 2, 40, 1, 15), F.plage('pause', 'Pause à chaque texte (en années du film)', 0, 20, 1, 5), dit('pause', 'Pendant la pause, l’image s’arrête sur l’année du texte ; ensuite elle rattrape son retard.'),
                    F.titre('cadre', 'Le cadre'), F.choix('cadre', 'Ce que l’on voit', CADRES), F.oui('limites', 'Les limites des départements', true, {when: pas('fond', 'uni')}), F.oui('grand', 'L’année en grand', true), F.oui('compte', 'Le nombre de lieux allumés', true),
                ]),
            ],
            time: {range: s => annees(s), at: auFil}, apps: SOURCES,
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', photo: 'L’image de la NASA', pays: 'Les pays autour', terre: 'Les pays de la famille', limites: 'Les limites des départements', halo: 'Les anneaux des lumières', lumiere: 'Les lumières', nom: 'Les noms', annee: 'L’année', compte: 'Le nombre de lieux allumés', texte: 'Le texte à cette date'},
        },

        /* ═════════ 🌃 La France de nuit, à l'époque ═════════ */
        vhsiecles: {
            icon: '🌃', label: 'La France de nuit, à l’époque', group: 'Cartes', noLegend: true, multi: false, multiWhy: 'Une seule France par dessin. Pour comparer deux années : « Avant / après ».',
            haut: {plat: true, sans: ['me', 'vv', 'hasard']},
            help: 'Une nuit imaginée à partir des vrais chiffres : des carrés de lumière, plus grands là où il y a plus d’habitants. De loin, un carré réunit les communes voisines ; de près, chaque commune a le sien. En 1876 toute la campagne brille ; aujourd’hui, ce sont les villes. Glisse l’année, ou appuie sur ▶. Avant 1876, l’app n’a que le chiffre du département : elle le répartit et écrit « estimé ». Entre deux recensements, elle calcule. ✓ de vrais chiffres, commune par commune · ✗ France seulement, et ce n’est pas une photo.',
            grids: [{key: 'rows', label: 'Mes villages (en jaune)', cols: [C('place', 'Commune', 'text', {ph: 'Tulle, « Ussel (Corrèze) » ou 19275'}), C('text', 'À écrire à la place du nom', 'text'), C('color', 'Couleur', 'color')]}],
            sample: () => ({o: {title: T('La France de nuit, à l’époque')}, rows: ['Ussel (Corrèze)', 'Tulle', 'Saint-Angel (Corrèze)', 'Limoges'].map(place => ({place, text: '', color: ''}))}),
            options: [
                F.plage('an', 'L’année', 1801, 2025, 1, 1876), F.choix('cadre', 'Le cadre', [['', 'La France'], ['region', 'Une région'], ['dep', 'Un département'], ['village', 'Autour d’un village']]), F.mot('zone', 'Laquelle, lequel ? (nom ou numéro)', {ph: 'Corrèze, 19, Nouvelle-Aquitaine, Ussel…', when: pas('cadre', '')}),
                F.choix('teinte', 'Couleur des lumières', [['', 'Selon l’époque : orange, puis jaune, puis blanc'], ['or', 'Jaune'], ['glace', 'Blanc'], ['braise', 'Orange'], ['moi', 'Ma couleur (dans les réglages avancés)']]),
                F.choix('ava', 'Avant / après', [['', 'Une seule année'], ['curseur', 'Un curseur : les deux nuits dans la même image'], ['cote', 'Deux images côte à côte'], ['fondu', 'Un fondu, d’une nuit à l’autre']]), F.plage('an2', 'L’année d’après', 1801, 2025, 1, 2025, {when: pas('ava', '')}),
                F.plage('coupe', 'Le curseur', 0, 100, 1, 50, {when: est('ava', 'curseur')}), F.plage('fondu', 'Le fondu', 0, 100, 5, 50, {when: est('ava', 'fondu')}),
                ...F.avances([
                    F.titre('lueur', 'Les carrés de lumière'), F.plage('taille', 'Taille, par habitant', .4, 2.5, .1, 1), F.plage('force', 'Force, par habitant (plus fort : les petits lieux s’allument aussi)', .3, 2.5, .1, 1), F.plage('campagne', 'La campagne, plus ou moins visible', 0, 2, .1, 1), F.coul('tc', 'Ma couleur', '#db2777', {when: est('teinte', 'moi')}), F.coul('nuit', 'Couleur de la nuit', '#000000'),
                    F.titre('cadre', 'Le cadre'), F.plage('rayon', 'Autour du village, à combien de kilomètres', 10, 200, 5, 45, {when: est('cadre', 'village')}), F.choix('limites', 'Les limites', [['', 'Par département'], ['region', 'Par région'], ['non', 'Aucune']]),
                    F.titre('villages', 'Mes villages'), F.coul('jaune', 'Leur couleur', '#f2c230'), F.oui('hab', 'Écrire leur nombre d’habitants cette année-là', true),
                    F.titre('image', 'Sur l’image'), F.oui('grand', 'L’année en grand', true), F.oui('compte', 'Le nombre de communes et d’habitants', true),
                ]),
            ],
            time: {range: s => { const v = V.vals(s), a = Math.min(v.an, 1876), b = v.ava ? Math.max(v.an, v.an2) : 2025; return v.ava && b > v.an ? [v.an, b] : [a, 2025]; }, at: auFil, continu: true}, apps: [['tree', '🌳 Les villages de mes ancêtres'], ['all', '👥 Les villages de toute la famille']],
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', pays: 'Autour', terre: 'La nuit', lueurs: 'Les lumières des communes', limites: 'Les limites', rideau: 'Le curseur', village: 'Mes villages', nom: 'Les noms de mes villages', annee: 'L’année', compte: 'Le nombre de communes', autour: 'Le village au milieu'},
        },

        /* ═════════ 🌍 La Terre à l'heure de sa naissance ═════════ */
        vhglobe: {
            icon: '🌍', label: 'La Terre à l’heure de sa naissance', group: 'Climat et ciel', noLegend: true, multi: false, multiWhy: 'Un instant, un globe.',
            haut: {plat: true, sans: ['me', 'vv', 'hasard']},
            help: 'Le globe tel que le Soleil l’éclairait à l’heure écrite dans l’acte : où il faisait jour, où il faisait nuit. Avant 1891, chaque village vivait à l’heure de son soleil : l’app en tient compte et écrit ce qu’elle a supposé. Zoom et rotation : « 🛰 Le plan vu d’en haut », dans ⚙️ Personnaliser. ✓ calculé sur ton ordinateur, sans Internet · ✗ il faut une heure dans l’acte ; sinon l’app prend midi et l’écrit.',
            grids: [{key: 'rows', label: 'Les naissances (ou un autre évènement) ; la première est celle du dessin', cols: [C('name', 'Personne'), C('what', 'Évènement', 'text', {ph: 'naissance, mariage, décès'}), C('date', 'Date', 'text', {ph: '14 juillet 1802'}), C('time', 'Heure de l’acte', 'text', {ph: '4 h du matin, 16:30, midi'}), C('place', 'Lieu', 'text', {ph: 'Tulle ou « Québec 46.81, -71.21 »'})]},
                {key: 'autres', label: 'Les autres, à cet instant : où sont-ils ?', cols: [C('name', 'Personne'), C('place', 'Lieu')]}],
            sample: () => ({o: {title: ''}, rows: [['Jeanne MAZAUD', 'naissance', '14 juillet 1802', '4 h du matin', 'Tulle'], ['Jeanne MAZAUD', 'mariage', '8 mai 1822', '11 h du matin', 'Ussel (Corrèze)'], ['Jeanne MAZAUD', 'décès', '2 février 1871', '11 h du soir', 'Paris'], ['Pierre LACOMBE', 'naissance', '14 juillet 1831', '11 h du soir', 'Aubusson (Creuse)']].map(([name, what, date, time, place]) => ({name, what, date, time, place})), autres: [['Antoine DURAND', 'Québec 46.81, -71.21'], ['Louise VALOMBRE', 'Saint-Denis (La Réunion) -20.88, 55.45']].map(([name, place]) => ({name, place}))}),
            options: [
                F.mot('qui', 'La personne (vide : la première ligne)', {ph: 'Jeanne MAZAUD'}), F.choix('quel', 'Son évènement', [['', 'Le premier de ses lignes'], ['n', 'Sa naissance'], ['m', 'Son mariage'], ['d', 'Son décès']]),
                F.choix('cadrage', 'Le cadrage', [['', 'Le globe à droite, les textes à côté'], ['milieu', 'Le globe entier au milieu'], ['pres', 'De tout près : le globe sort de l’image']]), F.choix('terre', 'La Terre', [['', 'À plat : le jour en clair, la nuit en noir'], ['photo', 'Les vraies images de l’espace (NASA)']]), F.choix('textes', 'Les textes', [['', 'Tout : le moment, la phrase, ce qui est supposé'], ['court', 'Le moment et la phrase'], ['moment', 'Le moment seulement']]),
                F.oui('etoiles', 'Les étoiles', true), F.oui('villes', 'Les lumières des villes d’aujourd’hui', false),
                ...F.avances([
                    F.titre('moment', 'Le moment'), F.choix('heure', 'Quelle heure', [['', 'L’heure de l’acte'], ['moi', 'Une heure choisie']]), F.plage('hc', 'L’heure choisie', 0, 23.75, .25, 12, {when: est('heure', 'moi')}), F.mot('phrase', 'Ta phrase (à la place de celle de l’app)', {ph: 'Jeanne naît, le coq chante.'}),
                    F.titre('globe', 'Le globe'), F.choix('face', 'Quel côté de la Terre', [['', 'Le lieu et le côté du jour'], ['lieu', 'Le lieu en plein milieu'], ['limite', 'La limite du jour et de la nuit'], ['jour', 'Le côté où il fait jour']]), F.plage('incl', 'Inclinaison (en degrés : + montre le sud, − montre le nord)', -60, 60, 5, 0), dit('globe', 'Zoom et rotation : « 🛰 Le plan vu d’en haut » → « 📷 Cadrage ».'),
                    F.plage('nuages', 'Nuages (imaginés)', 0, 1, .05, 0), F.plage('mag', 'Combien d’étoiles', 1, 5, .5, 4, {when: est('etoiles', true)}), F.plage('vforce', 'Force des lumières des villes', .2, 2.5, .1, 1, {when: est('villes', true)}), F.oui('trait', 'Un trait des textes jusqu’au lieu', true), F.coul('tc', 'Couleur du repère', '#f2c230'),
                    F.titre('reperes', 'Les repères'), F.choix('reperes', 'Les autres de la famille', [['', 'Tous'], ['instant', 'Où ils sont à cet instant'], ['jour', 'Ceux nés le même jour'], ['non', 'Personne d’autre']]),
                ]),
            ],
            animParams: [{key: 'avance', label: 'Le Soleil tourne jusqu’à cette heure', min: 0, max: 1, step: .01, default: 1}], apps: [['tree', '🌳 Ma personne de départ (vivante : son ancêtre le plus proche)'], ['heures', '🕰️ Toutes les naissances dont l’heure est écrite']],
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', panneau: 'Le panneau des textes', 'ciel-noir': 'Le ciel', etoiles: 'Les étoiles', globe: 'La Terre', nuit: 'La nuit', villes: 'Les villes d’aujourd’hui', nuages: 'Les nuages', trait: 'Le trait jusqu’au lieu', lieu: 'Le lieu', autre: 'Les autres de la famille', moment: 'Le moment', phrase: 'La phrase', ciel: 'Jour ou nuit', ailleurs: 'Jour ou nuit, chez les autres', memejour: 'Ceux nés le même jour'},
        },

        /* ═════════ 🌧 La météo de la famille ═════════ */
        vhmeteo: {
            icon: '🌧', label: 'La météo de la famille', group: 'Cartes', noLegend: true, multi: false, multiWhy: 'Un seul bulletin par carte : lance ▶ pour voir passer les années.',
            haut: {plat: true, sans: ['vv', 'ms']},
            help: 'Les naissances tombent en averses sur la carte, année après année, et l’app écrit le bulletin. À toi de dire ce que sont la pluie, le soleil et le vent. « 🔊 Lire le bulletin » le lit avec la voix de l’app. ✓ drôle à lire à voix haute, chaque année a son bulletin · ✗ c’est une image : il n’a pas plu ce jour-là (la vraie météo est déjà dans l’app).',
            grids: [EVTS, {key: 'bulletins', label: 'Mes bulletins (à la place de ceux de l’app)', cols: [C('year', 'Année', 'number'), C('text', 'Texte du bulletin')]}],
            sample: () => ({o: {title: T('La météo de la famille'), an: '1868'}, rows: vies(true), bulletins: [{year: '1914', text: T('Avis de tempête : les hommes sont partis, les berceaux attendent.')}]}),
            options: [
                F.choix('tombe', 'Ce qui tombe', [['n', 'Les naissances, en averses'], ['m', 'Les mariages, en pluie de noces'], ['d', 'Les décès, en ciel lourd'], ['t', 'Les métiers, en giboulées'], ['', 'Tout ce qui se passe']]),
                F.choix('couleurs', 'Couleurs', [['', 'Radar'], ['bleus', 'Bleus'], ['roses', 'Roses'], ['une', 'Une seule teinte (dans les réglages avancés)']]), F.choix('ton', 'Le bulletin météo', [['', 'Drôle'], ['serieux', 'Sérieux'], ['non', 'Sans bulletin']]),
                F.nombre('an', 'Année du bulletin (vide : la dernière)', {ph: '1868'}), F.plage('fen', 'Années comptées ensemble', 1, 30, 1, 10), F.oui('points', 'Gros carrés, comme un vrai radar', true), F.oui('decor', 'Anticyclone et dépression, pour le décor', true),
                ...F.avances([
                    F.titre('temps', 'Le temps qu’il fait'), dit('pluie', 'La pluie : c’est « Ce qui tombe », plus haut.'), F.choix('soleil', 'Le soleil', [['m', 'Les mariages'], ['n', 'Les naissances'], ['d', 'Les décès'], ['t', 'Les métiers'], ['sec', 'Les lieux où il ne se passe rien'], ['non', 'Pas de soleil']]),
                    F.choix('vent', 'Le vent : vers où va la famille', [['', 'Avec tout ce qui se passe'], ['n', 'Avec les naissances'], ['m', 'Avec les mariages'], ['d', 'Avec les décès'], ['non', 'Pas de vent']]),
                    F.titre('couleurs', 'Les couleurs'), F.coul('teinte', 'Ma teinte', '#7c3aed', {when: est('couleurs', 'une')}), F.plage('taille', 'Taille des averses', .4, 2.5, .1, 1), F.coul('terrec', 'Couleur de la terre', '#ffffff'), F.coul('merc', 'Couleur de la mer', '#dce8ff'),
                    F.titre('bulletin', 'Le bulletin météo'), dit('bulletin', 'Pour retoucher un texte : écris l’année et ton texte dans le tableau « Mes bulletins ». Pour l’écouter : « 🔊 Lire le bulletin », en haut, à côté de « ⤓ Exporter ».'), F.oui('bandeau', 'L’année et ce qui tombe, en grand', true),
                    F.titre('cadre', 'Le cadre'), F.choix('cadre', 'Ce que l’on voit', CADRES), F.oui('noms', 'Les noms des lieux', true),
                ]),
            ],
            time: {range: s => annees(s), at: auFil}, apps: SOURCES,
            pieces: {fond: 'Le plateau', tour: 'Le tour du plateau', mer: 'La mer', pays: 'Les pays autour', terre: 'Les pays de la famille', limites: 'Les limites des départements', averse: 'La pluie', isobare: 'Anticyclone et dépression', soleil: 'Le soleil', vent: 'Le vent', nom: 'Les noms des lieux', bandeau: 'L’année et ce qui tombe', bulletin: 'Le bulletin météo', echelle: 'L’échelle de la pluie'},
        },
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const W = (rx, kind, reason) => ({rx, kind, first: true, reason});
    ext.diagramAssistantWords = [
        W(/france.*(de nuit|la nuit)|nuit.*(1876|epoque|autrefois)|lueur.*commune|population.*(la nuit|lumiere)/, 'vhsiecles', 'des carrés de lumière là où vivent les gens, de 1801 à aujourd’hui'),
        W(/famille s.?allume|lumieres? (de la|de ma|par) (famille|branche|lieu)|lieux? .*(la nuit|lumiere|s.?allume|s.?eteint)|vue? d.?avion la nuit/, 'vhlumieres', 'chaque lieu est une lumière, elle s’éteint quand la famille s’en va'),
        W(/(terre|globe) .*(heure|instant|naissance)|jour (et|ou) (la )?nuit .*(terre|naissance)|soleil .*(heure|naissance)/, 'vhglobe', 'la Terre éclairée comme à l’heure de l’acte'),
        W(/meteo.*(famille|naissance|mariage)|averses?.*naissance|pluie de (noces|naissances|mariages)|bulletin meteo/, 'vhmeteo', 'les naissances tombent en averses, avec un bulletin'),
        ...(ext.diagramAssistantWords || [])];
})();
