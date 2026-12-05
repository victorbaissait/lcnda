/* LCNDA — 🔎 Enquête photo : 🚘 les plaques d'immatriculation du monde (actuelles et anciennes), les coques de bateaux et les
 * immatriculations d'avions — LES FAITS SEULEMENT (la logique et l'écran : heritage-enquete-photo-plaques.js).
 *
 * Tout est écrit ici par nous, à partir de faits (formats, couleurs, années), chacun avec son lien ↗ (article de Wikipédia lu en
 * décembre 2026 : seulement des faits repris, aucun texte copié — Wikipédia est sous CC BY-SA 4.0, on ne fait que lier).
 * Les codes de lieu en plus (Kreise allemands, provinces, cantons…) viennent du pack téléchargeable tv-plates (Wikidata P395, CC0 ;
 * scripts/telech-v/build_galeries.py, famille « plates ») : ici, seulement les départements français et les anciens codes de 1901 et 1928.
 * Jamais rien sur les propriétaires : une plaque sert à dater et à situer une photo, rien d'autre.
 * Exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *
 * Les formats (« s ») : des groupes séparés par des espaces —
 *   D1-4 : 1 à 4 chiffres ; L2 : 2 lettres ; A1-3 : lettres ou chiffres ; =WW : exactement « WW » ; C:<table> : un code de lieu
 *   (table livrée ici : fr-dep, fr-1928, fr-1901, de-1906, uk-mem ; sinon les codes du pack pour ce pays : C:de, C:it, C:es…) ;
 *   R:<motif> : un motif à part ; un « ? » à la fin : groupe facultatif.
 * Les couleurs : des clés de COLORS (fond « bg », caractères « fg »).
 * window.LCNDA_EXT.plaquesData = {COLORS, KINDS, TABLES, SYSTEMS, DESIGNS, COLLECTION, COLLECTION_CLUES, SPECIAL, BOATS, BOAT_PORTS, AIR, AIR_OLD, AIR_MIL, YEAR_LETTERS, SRC}
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const W = p => `https://fr.wikipedia.org/wiki/${encodeURI(p.replace(/ /g, '_'))}`;
    const WE = p => `https://en.wikipedia.org/wiki/${encodeURI(p.replace(/ /g, '_'))}`;
    const VRP = c => WE(`Vehicle registration plates of ${c}`);

    /* ═════ les couleurs (fond, caractères) et les sortes de véhicules ═════ */
    const COLORS = {blanc: ['blanc', '#f4f4ef'], noir: ['noir', '#161616'], jaune: ['jaune', '#f2c200'], orange: ['orange', '#e8770e'], rouge: ['rouge', '#c0261f'],
        bleu: ['bleu', '#1d4aa0'], bleuclair: ['bleu clair', '#8ec3ea'], vert: ['vert', '#1f6b35'], argent: ['argenté', '#c8ccd2'], gris: ['gris', '#8b9097'],
        marron: ['marron', '#6b4a2c'], bordeaux: ['bordeaux', '#731c2c'], creme: ['crème', '#efe3bf'], violet: ['violet', '#5b3c88']};
    const KINDS = {voiture: 'Voiture', moto: 'Moto', cyclo: 'Cyclomoteur', camion: 'Camion et utilitaire', remorque: 'Remorque', bus: 'Autobus et autocar', taxi: 'Taxi',
        tracteur: 'Tracteur et engin agricole', collection: 'Véhicule de collection', garage: 'Garage et essai (W)', temporaire: 'Temporaire ou transit',
        diplomatique: 'Diplomatique', militaire: 'Militaire', administration: 'Administration et police'};

    /* ═════ les tables de codes livrées (les autres : pack tv-plates, Wikidata P395) ═════ */
    // départements (plaques de 1950 à 2009, et bande de droite depuis 2009) : [nom, pas avant, pas après] ; plusieurs lignes quand le nom a changé
    const DEP = {'01': 'Ain', '02': 'Aisne', '03': 'Allier', '05': 'Hautes-Alpes', '06': 'Alpes-Maritimes', '07': 'Ardèche', '08': 'Ardennes', '09': 'Ariège',
        10: 'Aube', 11: 'Aude', 12: 'Aveyron', 13: 'Bouches-du-Rhône', 14: 'Calvados', 15: 'Cantal', 16: 'Charente', 17: 'Charente-Maritime', 18: 'Cher', 19: 'Corrèze',
        21: 'Côte-d’Or', 23: 'Creuse', 24: 'Dordogne', 25: 'Doubs', 26: 'Drôme', 27: 'Eure', 28: 'Eure-et-Loir', 29: 'Finistère', 30: 'Gard',
        31: 'Haute-Garonne', 32: 'Gers', 33: 'Gironde', 34: 'Hérault', 35: 'Ille-et-Vilaine', 36: 'Indre', 37: 'Indre-et-Loire', 38: 'Isère', 39: 'Jura', 40: 'Landes', 41: 'Loir-et-Cher',
        42: 'Loire', 43: 'Haute-Loire', 45: 'Loiret', 46: 'Lot', 47: 'Lot-et-Garonne', 48: 'Lozère', 49: 'Maine-et-Loire', 50: 'Manche', 51: 'Marne', 52: 'Haute-Marne',
        53: 'Mayenne', 54: 'Meurthe-et-Moselle', 55: 'Meuse', 56: 'Morbihan', 57: 'Moselle', 58: 'Nièvre', 59: 'Nord', 60: 'Oise', 61: 'Orne', 62: 'Pas-de-Calais', 63: 'Puy-de-Dôme',
        65: 'Hautes-Pyrénées', 66: 'Pyrénées-Orientales', 67: 'Bas-Rhin', 68: 'Haut-Rhin', 69: 'Rhône', 70: 'Haute-Saône', 71: 'Saône-et-Loire', 72: 'Sarthe',
        73: 'Savoie', 74: 'Haute-Savoie', 77: 'Seine-et-Marne', 79: 'Deux-Sèvres', 80: 'Somme', 81: 'Tarn', 82: 'Tarn-et-Garonne',
        83: 'Var', 84: 'Vaucluse', 85: 'Vendée', 86: 'Vienne', 87: 'Haute-Vienne', 88: 'Vosges', 89: 'Yonne', 90: 'Territoire de Belfort'};
    const FR_DEP = {};
    Object.entries(DEP).forEach(([k, n]) => { FR_DEP[String(k).padStart(2, '0')] = [[n, null, null]]; });
    Object.assign(FR_DEP, {
        '04': [['Basses-Alpes', null, 1970], ['Alpes-de-Haute-Provence', 1970, null]],
        20: [['Corse', null, 1976]], '2A': [['Corse-du-Sud', 1976, null]], '2B': [['Haute-Corse', 1976, null]],
        22: [['Côtes-du-Nord', null, 1990], ['Côtes-d’Armor', 1990, null]],
        44: [['Loire-Inférieure', null, 1957], ['Loire-Atlantique', 1957, null]],
        64: [['Basses-Pyrénées', null, 1969], ['Pyrénées-Atlantiques', 1969, null]],
        75: [['Seine (Paris et sa proche banlieue)', null, 1968], ['Paris', 1968, null]],
        76: [['Seine-Inférieure', null, 1955], ['Seine-Maritime', 1955, null]],
        78: [['Seine-et-Oise', null, 1968], ['Yvelines', 1968, null]],
        91: [['Essonne', 1968, null]], 92: [['Hauts-de-Seine', 1968, null]], 93: [['Seine-Saint-Denis', 1968, null]], 94: [['Val-de-Marne', 1968, null]], 95: [['Val-d’Oise', 1968, null]],
        971: [['Guadeloupe', null, null]], 972: [['Martinique', null, null]], 973: [['Guyane', null, null]], 974: [['La Réunion', null, null]], 976: [['Mayotte', null, null]]});
    // 1928-1950 : deux lettres par département (des plages : « AB » à « AE » = Ain) — d'après le tableau de l'article ↗
    const FR_1928 = [['AB', 'AE', 'Ain'], ['AF', 'AM', 'Aisne'], ['AN', 'AQ', 'Allier'], ['AR', 'AR', 'Basses-Alpes'], ['AS', 'AS', 'Hautes-Alpes'], ['AT', 'AU', 'Ardèche'], ['AV', 'AY', 'Ardennes'],
        ['AZ', 'AZ', 'Ariège'], ['BA', 'BM', 'Alpes-Maritimes'], ['BN', 'BS', 'Aube'], ['BT', 'BV', 'Aude'], ['BX', 'BY', 'Aveyron'], ['BZ', 'BZ', 'Territoire de Belfort'], ['CA', 'CR', 'Bouches-du-Rhône'],
        ['CT', 'CY', 'Calvados'], ['CZ', 'CZ', 'Cantal'], ['DB', 'DF', 'Charente'], ['DG', 'DM', 'Charente-Inférieure'], ['DN', 'DQ', 'Cher'], ['DR', 'DS', 'Corrèze'], ['DT', 'DT', 'Corse'],
        ['DU', 'DZ', 'Côte-d’Or'], ['EA', 'EC', 'Côtes-du-Nord'], ['ED', 'EF', 'Creuse'], ['EG', 'EI', 'Dordogne'], ['EK', 'ER', 'Doubs'], ['ES', 'EZ', 'Eure'], ['FA', 'FD', 'Drôme'],
        ['FE', 'FH', 'Eure-et-Loir'], ['FJ', 'FM', 'Finistère'], ['FN', 'FR', 'Gard'], ['FS', 'FX', 'Haute-Garonne'], ['FY', 'FZ', 'Gers'], ['GA', 'GN', 'Gironde'], ['GP', 'GU', 'Hérault'],
        ['GV', 'GZ', 'Ille-et-Vilaine'], ['HA', 'HC', 'Indre'], ['HD', 'HJ', 'Indre-et-Loire'], ['HK', 'HQ', 'Isère'], ['HR', 'HT', 'Jura'], ['HU', 'HV', 'Landes'], ['HX', 'HZ', 'Loir-et-Cher'],
        ['JA', 'JF', 'Loire'], ['JG', 'JG', 'Haute-Loire'], ['JH', 'JN', 'Loire-Inférieure'], ['JP', 'JS', 'Loiret'], ['JT', 'JU', 'Lot'], ['JV', 'JY', 'Lot-et-Garonne'], ['JZ', 'JZ', 'Lozère'],
        ['KA', 'KE', 'Maine-et-Loire'], ['KF', 'KH', 'Manche'], ['KJ', 'KP', 'Marne'], ['KQ', 'KR', 'Haute-Marne'], ['KS', 'KT', 'Mayenne'], ['KU', 'KZ', 'Meurthe-et-Moselle'], ['LA', 'LD', 'Meuse'],
        ['LE', 'LG', 'Morbihan'], ['LH', 'LN', 'Moselle'], ['LP', 'LQ', 'Nièvre'], ['LS', 'LZ', 'Oise'], ['MB', 'MV', 'Nord'], ['MX', 'MZ', 'Orne'], ['NA', 'NG', 'Pas-de-Calais'], ['NH', 'NK', 'Puy-de-Dôme'],
        ['NM', 'NR', 'Basses-Pyrénées'], ['NS', 'NS', 'Hautes-Pyrénées'], ['NT', 'NU', 'Pyrénées-Orientales'], ['NV', 'NZ', 'Bas-Rhin'], ['PB', 'PD', 'Haut-Rhin'], ['PF', 'PZ', 'Rhône'],
        ['QA', 'QC', 'Haute-Saône'], ['QD', 'QH', 'Saône-et-Loire'], ['QJ', 'QM', 'Sarthe'], ['QN', 'QP', 'Savoie'], ['QR', 'QT', 'Haute-Savoie'], ['QU', 'QZ', 'Seine-et-Marne'], ['RB', 'VZ', 'Seine'],
        ['XA', 'XK', 'Seine-Inférieure'], ['XL', 'XN', 'Deux-Sèvres'], ['XP', 'XU', 'Somme'], ['XV', 'XZ', 'Tarn'], ['YA', 'YR', 'Seine-et-Oise'], ['YS', 'YT', 'Tarn-et-Garonne'], ['YU', 'YZ', 'Var'],
        ['ZA', 'ZD', 'Vaucluse'], ['ZE', 'ZG', 'Vendée'], ['ZH', 'ZK', 'Vienne'], ['ZL', 'ZP', 'Haute-Vienne'], ['ZQ', 'ZT', 'Vosges'], ['ZU', 'ZY', 'Yonne']];
    // 1901-1928 : une lettre par arrondissement minéralogique (tableaux de 1901 et d'après 1919 de l'article ↗)
    const FR_1901 = {A: [['Alès (Alais)', 1901, 1928]], B: [['Bordeaux', 1901, 1928]], C: [['Chalon-sur-Saône', 1901, 1919], ['Lyon', 1919, 1928]], D: [['Douai', 1901, 1928]],
        E: [['Paris', 1901, 1928]], G: [['Paris', 1901, 1928]], I: [['Paris', 1901, 1928]], U: [['Paris', 1901, 1928]], X: [['Paris', 1901, 1928]], F: [['Clermont-Ferrand', 1901, 1928]],
        H: [['Chambéry', 1901, 1919], ['Lyon', 1919, 1928]], L: [['Le Mans', 1901, 1919], ['Nantes', 1919, 1928]], M: [['Marseille', 1901, 1928]], V: [['Marseille', 1904, 1921]],
        N: [['Nancy', 1901, 1928]], O: [['Nancy', 1904, 1920]], P: [['Poitiers', 1901, 1919], ['Bordeaux', 1919, 1928]], K: [['Poitiers', 1904, 1919], ['Bordeaux', 1919, 1928]],
        R: [['Arras', 1901, 1928]], S: [['Saint-Étienne', 1901, 1928]], T: [['Toulouse', 1901, 1928]], Y: [['Rouen', 1901, 1928]], Z: [['Rouen', 1901, 1928]], J: [['Strasbourg', 1922, 1928]]};
    // Allemagne 1906-1945 : le préfixe de l'État (l'article ↗ ne cite que ceux-là ; les autres viennent du pack quand Wikidata les a)
    const DE_1906 = {I: [['Prusse', 1906, 1945]], II: [['Bavière', 1906, 1945]], III: [['Wurtemberg', 1906, 1945]], HH: [['Hambourg', 1906, 1945]]};
    // Royaume-Uni depuis 2001 : la première lettre dit la région d'enregistrement (« memory tag »)
    const UK_MEM = {A: 'Anglia', B: 'Birmingham', C: 'Cymru (Wales)', D: 'Deeside', E: 'Essex', F: 'Forest and Fens', G: 'Garden of England',
        H: 'Hampshire, Dorset', K: 'Milton Keynes, Luton', L: 'London', M: 'Manchester, Merseyside', N: 'North of England', O: 'Oxford', P: 'Preston, Carlisle', R: 'Reading',
        S: 'Scotland', V: 'Severn Valley', W: 'West of England', Y: 'Yorkshire'};
    const TABLES = {
        'fr-dep': {cc: 'fr', re: /^(\d{2}|2[AB]|97[1-6])$/, get: c => FR_DEP[c] || null, label: 'département'},
        'fr-1928': {cc: 'fr', re: /^[A-Z]{2}$/, get: c => { const r = FR_1928.find(([a, b]) => c >= a && c <= b); return r ? [[r[2], 1928, 1950]] : null; }, label: 'département'},
        'fr-1901': {cc: 'fr', re: /^[A-Z]$/, get: c => FR_1901[c] || null, label: 'arrondissement minéralogique'},
        'de-1906': {cc: 'de', re: /^(I|II|III|HH)$/, get: c => DE_1906[c] || null, label: 'État'},
        'uk-mem': {cc: 'gb', re: /^[A-Z]{2}$/, get: c => (UK_MEM[c[0]] ? [[UK_MEM[c[0]], 2001, null]] : null), label: 'région d’enregistrement'},
    };

    /* ═════ les systèmes, pays par pays (« sorte de véhicule » : kinds) ═════
     * {id, cc, n, from, to, kinds, s (format), ex (exemple, inventé), bg, fg, rear (fond arrière s'il diffère), band ('eu' : bande bleue à gauche ;
     *  'eu+dep' : et le département à droite), two (deux lignes), t (ce qu'on y voit), w (la source ↗), cert ('supposed' : à confirmer)} */
    const FRP = W('Plaque d\'immatriculation française'), FRE = VRP('France');
    const SYSTEMS = [
        // 🇫🇷 France
        {id: 'fr-1901', cc: 'fr', n: 'Numéro + lettre de l’arrondissement minéralogique', from: 1901, to: 1928, kinds: ['voiture', 'moto', 'camion'], s: 'D1-4 C:fr-1901 D0-1?', ex: '456 M', bg: 'noir', fg: 'blanc',
            t: 'Un numéro puis une lettre de la région (après 1905, parfois suivie d’un chiffre : « 634 T3 »).', w: FRE},
        {id: 'fr-1901w', cc: 'fr', n: 'Plaque d’essai « W » (véhicules à vendre)', from: 1909, to: 1928, kinds: ['garage'], s: 'D1-4 =W', ex: '123 W', bg: 'noir', fg: 'blanc', w: FRE},
        {id: 'fr-1928', cc: 'fr', n: 'Numéro + deux lettres du département', from: 1928, to: 1950, kinds: ['voiture', 'moto', 'camion'], s: 'D1-4 C:fr-1928 D0-1?', ex: '3178 ZA1', bg: 'noir', fg: 'blanc',
            t: 'Chaque département avait un ou plusieurs groupes de deux lettres (« RB » à « VZ » pour la Seine).', w: FRE},
        {id: 'fr-1928tt', cc: 'fr', n: 'Transit temporaire « TT »', from: 1933, to: 1950, kinds: ['temporaire'], s: 'D1-4 =TT', ex: '123 TT', bg: 'noir', fg: 'blanc', w: FRE},
        {id: 'fr-fni', cc: 'fr', n: 'Numéro, lettres et département « 1234 AB 75 »', from: 1950, to: 2009, kinds: ['voiture', 'moto', 'camion', 'remorque', 'bus', 'taxi'], s: 'D1-4 L1-3 C:fr-dep', ex: '1234 AB 75',
            bg: 'noir', fg: 'argent', alt: [{bg: 'blanc', fg: 'noir', from: 1963, t: 'avant (réfléchissante)'}, {bg: 'jaune', fg: 'noir', from: 1963, t: 'arrière (réfléchissante)'}],
            t: 'D’abord noire à caractères blancs ou argentés ; réfléchissante (blanche devant, jaune derrière) permise dès 1963, obligatoire sur les voitures neuves en 1993. Encore vue après 2009 sur les voitures qui n’ont pas changé de département.', w: FRE},
        {id: 'fr-fniww', cc: 'fr', n: 'Plaque provisoire « WW »', from: 1950, to: 2009, kinds: ['temporaire', 'garage'], s: 'D1-4 =WW L0-1? C:fr-dep', ex: '123 WW 75', bg: 'blanc', fg: 'noir', w: FRE},
        {id: 'fr-fnitt', cc: 'fr', n: 'Plaque rouge « TT » (achat en franchise de taxes)', from: 1950, to: 2009, kinds: ['temporaire'], s: 'D1-5 R:^T[A-Z]{0,2}$ C:fr-dep', ex: '1234 TAB 75', bg: 'rouge', fg: 'blanc',
            t: 'Fond rouge, caractères blancs : voiture en transit (achetée hors taxes), avec une date de fin de validité.', w: FRE},
        {id: 'fr-cd', cc: 'fr', n: 'Plaque diplomatique « CD », « CMD », « C », « K »', from: null, to: null, kinds: ['diplomatique'], s: 'D1-3 R:^(CD|CMD|C|K)$ D1-4', ex: '168 CD 66', bg: 'vert', fg: 'orange',
            t: 'Fond vert, caractères orange ou blancs ; le premier nombre dit l’ambassade ou l’organisation. Entre 1936 et 1950 : jaune foncé à caractères blancs.', w: FRE},
        {id: 'fr-mil', cc: 'fr', n: 'Plaque militaire (drapeau tricolore + chiffres)', from: null, to: null, kinds: ['militaire'], s: 'D1 D1-2 D4', ex: '6 89 4123', bg: 'noir', fg: 'blanc', flag: 'fr',
            t: 'Un drapeau tricolore puis des chiffres : le premier dit l’armée (2 gendarmerie, 6 armée de terre, 7 armée de l’air ou marine).', w: FRE, cert: 'supposed'},
        {id: 'fr-agri', cc: 'fr', n: 'Plaque d’exploitation agricole', from: null, to: null, kinds: ['tracteur', 'remorque'], s: 'D1-5 C:fr-dep', ex: '12345 19', bg: 'blanc', fg: 'noir',
            t: 'Blanche ou jaune à caractères noirs : un numéro de l’exploitation puis le département.', w: FRE},
        {id: 'fr-siv', cc: 'fr', n: 'Système SIV « AB-123-CD »', from: 2009, to: null, kinds: ['voiture', 'moto', 'camion', 'remorque', 'bus', 'taxi', 'tracteur'], s: 'L2 D3 L2', ex: 'AB-123-CD', sep: '-', bg: 'blanc', fg: 'noir', band: 'eu+dep',
            t: 'Le numéro suit le véhicule toute sa vie ; le département à droite est choisi par le propriétaire (il ne dit pas forcément où la photo a été prise).', w: FRE},
        {id: 'fr-sivww', cc: 'fr', n: 'Provisoire « WW-123-AB »', from: 2009, to: null, kinds: ['temporaire'], s: '=WW D3 L2', ex: 'WW-123-AB', sep: '-', bg: 'blanc', fg: 'noir', band: 'eu', w: FRE},
        {id: 'fr-sivw', cc: 'fr', n: 'Garage « W-123-AB »', from: 2009, to: null, kinds: ['garage'], s: '=W D3 L2', ex: 'W-123-AB', sep: '-', bg: 'blanc', fg: 'noir', band: 'eu', w: FRE},
        {id: 'fr-cyclo', cc: 'fr', n: 'Cyclomoteur « AB-12-C »', from: 2004, to: null, kinds: ['cyclo'], s: 'L2 D2 L1', ex: 'AB-12-C', sep: '-', bg: 'blanc', fg: 'noir', two: true, w: FRE},
        {id: 'fr-coll', cc: 'fr', n: 'Plaque noire de collection', from: 2009, to: null, kinds: ['collection'], s: 'L2 D3 L2', ex: 'AB-123-CD', sep: '-', bg: 'noir', fg: 'argent', coll: true,
            t: 'Permise aux voitures immatriculées « collection » (carte grise de collection) : elle ne date PAS la photo.', w: FRE},
        // 🇩🇪 Allemagne
        {id: 'de-1906', cc: 'de', n: 'Préfixe de l’État (chiffre romain ou lettres) + numéro', from: 1906, to: 1945, kinds: ['voiture', 'moto', 'camion'], s: 'C:de-1906 L0-1? D1-5', ex: 'IA 1234', bg: 'blanc', fg: 'noir',
            t: 'I = Prusse, II = Bavière, III = Wurtemberg, HH = Hambourg ; les grands États ajoutaient la lettre de la province.', w: VRP('Germany')},
        {id: 'de-zones', cc: 'de', n: 'Zones d’occupation (A, B, F, S + lettre)', from: 1945, to: 1956, kinds: ['voiture', 'moto', 'camion'], s: 'R:^[ABFS][A-Z]$ D1-5', ex: 'FB 12-345', bg: 'blanc', fg: 'noir',
            t: 'Première lettre : zone américaine (A), britannique (B), française (F) ou soviétique (S).', w: VRP('Germany')},
        {id: 'de-1956', cc: 'de', n: 'Code du district (Kreis) + lettres + chiffres', from: 1956, to: null, kinds: ['voiture', 'moto', 'camion', 'remorque', 'bus', 'taxi'], s: 'C:de L1-2 D1-4', ex: 'M AB 1234', bg: 'blanc', fg: 'noir', band: 'eu', bandFrom: 1994,
            t: 'Le code de 1 à 3 lettres dit le district. Police d’avant 1994 (DIN) ; police anti-falsification (FE) depuis 1994, obligatoire en 2000, avec la bande bleue « D ».', w: VRP('Germany')},
        {id: 'de-h', cc: 'de', n: 'Plaque « H » (véhicule historique)', from: 1997, to: null, kinds: ['collection'], s: 'C:de L1-2 D1-4 =H', ex: 'K AA 100H', bg: 'blanc', fg: 'noir', band: 'eu', coll: true,
            t: 'Un « H » à la fin : voiture ancienne (30 ans au moins) gardée en état d’origine. Elle ne date pas la photo.', w: VRP('Germany'), cert: 'supposed'},
        {id: 'de-07', cc: 'de', n: 'Plaque rouge « 07 » (collectionneur)', from: null, to: null, kinds: ['collection'], s: 'C:de =07 D1-4', ex: 'M 07123', bg: 'blanc', fg: 'rouge', coll: true,
            t: 'Caractères rouges, numéro qui commence par 07 : un collectionneur, pour plusieurs véhicules anciens (20 ans d’âge avant avril 2007, 30 ans depuis).', w: VRP('Germany')},
        {id: 'de-06', cc: 'de', n: 'Plaque rouge « 06 » (garage)', from: null, to: null, kinds: ['garage'], s: 'C:de =06 D1-4', ex: 'M 06123', bg: 'blanc', fg: 'rouge', w: VRP('Germany')},
        {id: 'de-gruen', cc: 'de', n: 'Caractères verts (véhicule exonéré : tracteur, remorque agricole)', from: null, to: null, kinds: ['tracteur', 'remorque'], s: 'C:de L1-2 D1-4', ex: 'M AB 123', bg: 'blanc', fg: 'vert', w: VRP('Germany')},
        {id: 'de-ddr', cc: 'dd', n: 'Allemagne de l’Est (RDA) : lettre du district + chiffres', from: 1953, to: 1990, kinds: ['voiture', 'moto', 'camion'], s: 'L1-2 D2 D2', ex: 'IA 12-34', bg: 'blanc', fg: 'noir',
            t: 'La première lettre dit le district (Bezirk).', w: VRP('the German Democratic Republic')},
        // 🇬🇧 Royaume-Uni (la lettre d'âge donne l'année de la première immatriculation : YEAR_LETTERS)
        {id: 'uk-1903', cc: 'gb', n: 'Code du comté (1 ou 2 lettres) + numéro', from: 1903, to: 1932, kinds: ['voiture', 'moto', 'camion'], s: 'L1-2 D1-4', ex: 'AB 1234', bg: 'noir', fg: 'argent', w: VRP('the United Kingdom')},
        {id: 'uk-1932', cc: 'gb', n: 'Trois lettres + numéro', from: 1932, to: 1963, kinds: ['voiture', 'moto', 'camion'], s: 'L3 D1-3', ex: 'ABC 123', bg: 'noir', fg: 'argent', w: VRP('the United Kingdom')},
        {id: 'uk-1953', cc: 'gb', n: 'Numéro + lettres (série inversée)', from: 1953, to: 1963, kinds: ['voiture', 'moto', 'camion'], s: 'D1-4 L1-3', ex: '1234 AB', bg: 'noir', fg: 'argent', w: VRP('the United Kingdom'), cert: 'supposed'},
        {id: 'uk-1963', cc: 'gb', n: 'Lettre d’âge à la fin (« ABC 123D »)', from: 1963, to: 1983, kinds: ['voiture', 'moto', 'camion'], s: 'L3 D1-3 R:^[A-HJ-NPR-TV-Y]$', ex: 'ABC 123D', age: 'suffix', bg: 'noir', fg: 'argent',
            alt: [{bg: 'blanc', fg: 'noir', from: 1968, t: 'avant (réfléchissante, obligatoire en 1973)'}, {bg: 'jaune', fg: 'noir', from: 1968, t: 'arrière'}],
            t: 'La dernière lettre dit l’année de la première immatriculation de la voiture.', w: VRP('the United Kingdom')},
        {id: 'uk-1983', cc: 'gb', n: 'Lettre d’âge au début (« A123 BCD »)', from: 1983, to: 2001, kinds: ['voiture', 'moto', 'camion'], s: 'R:^[A-HJ-NPR-TV-Y]$ D1-3 L3', ex: 'A123 BCD', age: 'prefix', bg: 'blanc', fg: 'noir', rear: 'jaune',
            t: 'La première lettre dit l’année de la première immatriculation.', w: VRP('the United Kingdom')},
        {id: 'uk-2001', cc: 'gb', n: 'Système actuel « AB51 CDE »', from: 2001, to: null, kinds: ['voiture', 'moto', 'camion', 'bus', 'taxi'], s: 'C:uk-mem D2 L3', ex: 'AB51 CDE', age: 'digits', bg: 'blanc', fg: 'noir', rear: 'jaune',
            t: 'Les deux lettres disent la région ; les deux chiffres le semestre (51 = septembre 2001, 02 = mars 2002, 52 = septembre 2002…).', w: VRP('the United Kingdom')},
        {id: 'uk-hist', cc: 'gb', n: 'Plaque noire et argent (véhicule historique)', from: null, to: null, kinds: ['collection'], s: 'L1-3 D1-4 L0-1?', ex: 'ABC 123', bg: 'noir', fg: 'argent', coll: true,
            t: 'Permise sur les véhicules de la classe « historique » (depuis 2021 : construits avant 1980). Elle ne date pas la photo.', w: VRP('the United Kingdom')},
        // 🇧🇪 Belgique (caractères rouges sur fond blanc)
        {id: 'be-1973', cc: 'be', n: 'Trois lettres + trois chiffres (rouge sur blanc)', from: null, to: 2008, kinds: ['voiture', 'moto', 'camion'], s: 'L3 D3', ex: 'ABC-123', sep: '-', bg: 'blanc', fg: 'rouge', w: VRP('Belgium'), cert: 'supposed'},
        {id: 'be-2008', cc: 'be', n: 'Trois chiffres + trois lettres', from: 2008, to: 2010, kinds: ['voiture', 'moto', 'camion'], s: 'D3 L3', ex: '123-ABC', sep: '-', bg: 'blanc', fg: 'rouge', band: 'eu', w: VRP('Belgium'), cert: 'supposed'},
        {id: 'be-2010', cc: 'be', n: 'Format européen « 1-ABC-123 »', from: 2010, to: null, kinds: ['voiture', 'moto', 'camion'], s: 'D1 L3 D3', ex: '1-ABC-123', sep: '-', bg: 'blanc', fg: 'rouge', band: 'eu',
            t: 'Depuis novembre 2010 : plaque de taille européenne, toujours rouge sur blanc.', w: VRP('Belgium')},
        {id: 'be-o', cc: 'be', n: 'Plaque « O » (ancêtre de plus de 25 ans)', from: null, to: null, kinds: ['collection'], s: '=O A2-6', ex: 'O-ABC12', sep: '-', bg: 'blanc', fg: 'rouge', coll: true,
            t: 'Commence par O : véhicule ancêtre (« oldtimer ») de plus de 25 ans. Elle ne date pas la photo.', w: VRP('Belgium')},
        // 🇳🇱 Pays-Bas
        {id: 'nl-1906', cc: 'nl', n: 'Code de la province + numéro', from: 1906, to: 1951, kinds: ['voiture', 'moto', 'camion'], s: 'L1-2 D1-5', ex: 'G-12345', sep: '-', bg: 'noir', fg: 'blanc', w: VRP('the Netherlands'), cert: 'supposed'},
        {id: 'nl-1951', cc: 'nl', n: 'Groupes de 2 (« AB-12-34 »)', from: 1951, to: null, kinds: ['voiture', 'moto', 'camion', 'remorque'], s: 'A2 A2 A2', ex: 'AB-12-34', sep: '-', bg: 'jaune', fg: 'noir',
            alt: [{bg: 'bleu', fg: 'blanc', to: 1978, t: 'bleue (véhicules d’avant 1978)'}], t: 'Jaune depuis 1978 ; bleu foncé avant, encore permise sur les véhicules d’avant 1978. Taxis : bleu clair.', w: VRP('the Netherlands')},
        {id: 'nl-taxi', cc: 'nl', n: 'Taxi (plaque bleu clair)', from: null, to: null, kinds: ['taxi'], s: 'A2 A2 A2', ex: 'AB-12-34', sep: '-', bg: 'bleuclair', fg: 'noir', w: VRP('the Netherlands')},
        // 🇮🇹 Italie
        {id: 'it-1927', cc: 'it', n: 'Province + numéro (fond noir)', from: 1927, to: 1985, kinds: ['voiture', 'moto', 'camion'], s: 'C:it A1-6', ex: 'MI 123456', bg: 'noir', fg: 'blanc', w: VRP('Italy'), cert: 'supposed'},
        {id: 'it-1985', cc: 'it', n: 'Province + numéro (fond blanc)', from: 1985, to: 1994, kinds: ['voiture', 'moto', 'camion'], s: 'C:it A1-6', ex: 'MI 1A2345', bg: 'blanc', fg: 'noir', w: VRP('Italy'), cert: 'supposed'},
        {id: 'it-1994', cc: 'it', n: 'Système national « AB 123 CD »', from: 1994, to: null, kinds: ['voiture', 'camion'], s: 'L2 D3 L2', ex: 'AB 123 CD', bg: 'blanc', fg: 'noir', band: 'eu', bandFrom: 1999,
            t: 'Depuis le 28 février 1994, le même partout ; bande bleue « I » depuis 1999.', w: VRP('Italy')},
        // 🇪🇸 Espagne
        {id: 'es-1900', cc: 'es', n: 'Province + numéro', from: 1900, to: 1971, kinds: ['voiture', 'moto', 'camion'], s: 'C:es D1-6', ex: 'M-123456', sep: '-', bg: 'noir', fg: 'blanc', w: VRP('Spain')},
        {id: 'es-1971', cc: 'es', n: 'Province + 4 chiffres + lettres', from: 1971, to: 2000, kinds: ['voiture', 'moto', 'camion'], s: 'C:es D4 L1-2', ex: 'M-1234-AB', sep: '-', bg: 'blanc', fg: 'noir', w: VRP('Spain')},
        {id: 'es-2000', cc: 'es', n: 'Système national « 1234 BCD »', from: 2000, to: null, kinds: ['voiture', 'moto', 'camion'], s: 'D4 L3', ex: '1234 BCD', bg: 'blanc', fg: 'noir', band: 'eu', w: VRP('Spain')},
        // 🇨🇭 Suisse
        {id: 'ch', cc: 'ch', n: 'Canton + numéro', from: null, to: null, kinds: ['voiture', 'moto', 'camion'], s: 'C:ch D1-6', ex: 'VD 123456', bg: 'blanc', fg: 'noir', flag: 'ch',
            t: 'Les deux lettres du canton, puis un numéro ; écusson suisse et écusson du canton sur la plaque arrière.', w: VRP('Switzerland')},
        // 🇺🇸 États-Unis (la plaque change d'un État à l'autre : voir les dessins, DESIGNS)
        {id: 'us', cc: 'us', n: 'États-Unis : plaque de l’État (lettres et chiffres)', from: null, to: null, kinds: ['voiture', 'camion', 'moto', 'remorque'], s: 'A1-4 A1-4', ex: 'ABC 1234', bg: 'blanc', fg: 'bleu', us: true,
            t: 'Chaque État a ses dessins : le fond, la couleur des caractères, la devise et la place du nom de l’État disent l’État et l’époque. Taille unique de 6 × 12 pouces depuis les plaques de 1957.', w: WE('Vehicle license plates of the United States')},
        // 🇧🇷 Brésil
        {id: 'br-1969', cc: 'br', n: 'Deux lettres + 4 chiffres, nom de la ville sur la plaque', from: 1969, to: 1990, kinds: ['voiture'], s: 'L2 D4', ex: 'AB-1234', sep: '-', bg: 'jaune', fg: 'noir', w: VRP('Brazil'), cert: 'supposed'},
        {id: 'br-1990', cc: 'br', n: 'Trois lettres + 4 chiffres, État et ville en haut', from: 1990, to: 2018, kinds: ['voiture'], s: 'L3 D4', ex: 'ABC-1234', sep: '-', bg: 'gris', fg: 'noir', w: VRP('Brazil'), cert: 'supposed'},
        {id: 'br-2018', cc: 'br', n: 'Plaque Mercosur « ABC1D23 »', from: 2018, to: null, kinds: ['voiture'], s: 'R:^[A-Z]{3}\\d[A-Z]\\d{2}$', ex: 'ABC1D23', bg: 'blanc', fg: 'noir', w: VRP('Brazil'), cert: 'supposed'},
    ];

    /* ═════ les dessins d'une région à une époque (États-Unis, provinces du Canada, États d'Australie…) ═════
     * {id, cc, st (le nom écrit sur la plaque), from, to, bg, fg, slogan (tel qu'écrit), pos ('haut' | 'bas' : où est le nom),
     *  img ('montagne' | 'soleil' | 'peche' | 'forme' (plaque découpée à la forme de l'État) | 'pomme-de-terre' | 'phare' | 'homard' | 'drapeau-etat' | '' ),
     *  ex (exemple de numéro), t, w}  — d'après les tableaux des articles ↗ (une ligne par dessin) */
    const DESIGNS = [
        {id: 'nh-1971', cc: 'us', st: 'New Hampshire', from: 1971, to: 1986, bg: 'vert', fg: 'blanc', slogan: 'LIVE FREE OR DIE', sloganPos: 'haut', pos: 'bas', ex: 'AB 123',
            t: 'Première devise « Live Free or Die » en 1971 ; fonds vert et blanc qui alternent jusqu’en 1978, puis caractères verts sur blanc réfléchissant.', w: VRP('New Hampshire')},
        {id: 'nh-1987', cc: 'us', st: 'New Hampshire', from: 1987, to: 1998, bg: 'blanc', fg: 'vert', slogan: 'LIVE FREE OR DIE', sloganPos: 'bas', pos: 'haut', img: 'montagne', ex: 'ABC-123', w: VRP('New Hampshire')},
        {id: 'nh-1999', cc: 'us', st: 'New Hampshire', from: 1999, to: null, bg: 'blanc', fg: 'vert', slogan: 'LIVE FREE OR DIE', sloganPos: 'haut', pos: 'bas', img: 'montagne', ex: '1234567', w: VRP('New Hampshire')},
        {id: 'il-1954', cc: 'us', st: 'Illinois', from: 1954, to: 1978, bg: 'couleur de l’année', fg: '', slogan: 'LAND OF LINCOLN', pos: 'haut', ex: '1234 567', yearly: true,
            t: 'Une couleur par année, avec l’année sur la plaque (« 19 ILLINOIS 54 ») ; devise « Land of Lincoln » depuis 1954.', w: VRP('Illinois')},
        {id: 'il-1983', cc: 'us', st: 'Illinois', from: 1983, to: 2001, bg: 'blanc', fg: 'bleu', slogan: 'Land of Lincoln', sloganPos: 'bas', pos: 'haut', ex: 'ABC 123',
 w: VRP('Illinois')},
        {id: 'il-2001', cc: 'us', st: 'Illinois', from: 2001, to: 2017, bg: 'blanc', fg: 'rouge', slogan: 'Land of Lincoln', sloganPos: 'bas', pos: 'haut', img: 'portrait', ex: '123 4567',
            t: 'Fond qui passe du blanc au bleu, grand portrait d’Abraham Lincoln au milieu.', w: VRP('Illinois')},
        {id: 'me-1936', cc: 'us', st: 'Maine', from: 1936, to: 1986, bg: 'couleur de l’année', fg: '', slogan: 'VACATIONLAND', sloganPos: 'bas', pos: 'haut', ex: '123-456', yearly: true,
 w: VRP('Maine')},
        {id: 'me-1987', cc: 'us', st: 'Maine', from: 1987, to: 1999, bg: 'blanc', fg: 'bleu', slogan: 'Vacationland', sloganPos: 'bas', pos: 'haut', img: 'homard', ex: '1234 AB',
            t: 'Un homard rouge derrière le numéro.', w: VRP('Maine')},
        {id: 'me-1999', cc: 'us', st: 'Maine', from: 1999, to: 2023, bg: 'blanc', fg: 'noir', slogan: 'Vacationland', sloganPos: 'bas', pos: 'haut', img: 'oiseau', ex: '1234 AB',
 w: VRP('Maine')},
        {id: 'wi-1940', cc: 'us', st: 'Wisconsin', from: 1940, to: 1985, bg: 'couleur de l’année', fg: '', slogan: 'AMERICA’S DAIRYLAND', pos: 'bas', ex: 'A 12-345', yearly: true,
 w: VRP('Wisconsin')},
        {id: 'wi-1986', cc: 'us', st: 'Wisconsin', from: 1986, to: 2000, bg: 'blanc', fg: 'rouge', slogan: 'America’s Dairyland', sloganPos: 'bas', pos: 'haut', img: 'ferme', ex: 'ABC-123',
 w: VRP('Wisconsin')},
        {id: 'id-1957', cc: 'us', st: 'Idaho', from: 1957, to: 1990, bg: 'couleur de l’année', fg: '', slogan: 'FAMOUS POTATOES', sloganPos: 'bas', pos: 'haut', ex: '1A 12345', yearly: true,
 w: VRP('Idaho')},
        {id: 'nj-1959', cc: 'us', st: 'New Jersey', from: 1959, to: 1978, bg: 'creme', fg: 'noir', slogan: 'GARDEN STATE', sloganPos: 'bas', pos: 'haut', ex: 'ABC-123',
 w: VRP('New Jersey')},
        {id: 'nj-1979', cc: 'us', st: 'New Jersey', from: 1979, to: 1992, bg: 'bleu', fg: 'creme', slogan: 'GARDEN STATE', sloganPos: 'bas', pos: 'haut', ex: '123-ABC',
 w: VRP('New Jersey')},
        {id: 'nj-1992', cc: 'us', st: 'New Jersey', from: 1992, to: null, bg: 'jaune', fg: 'noir', slogan: 'Garden State', sloganPos: 'bas', pos: 'haut', ex: 'ABC1234',
 w: VRP('New Jersey')},
        {id: 'fl-1949', cc: 'us', st: 'Florida', from: 1949, to: 1977, bg: 'couleur de l’année', fg: '', slogan: 'SUNSHINE STATE', pos: 'haut', ex: '1D 12345', yearly: true,
 w: VRP('Florida')},
        {id: 'tx-1957', cc: 'us', st: 'Texas', from: 1957, to: 1975, bg: 'couleur de l’année', fg: '', slogan: '', pos: 'haut', ex: 'AB-1234', yearly: true,
 w: VRP('Texas')},
        {id: 'tx-1976', cc: 'us', st: 'Texas', from: 1976, to: 1991, bg: 'blanc', fg: 'noir', slogan: '', pos: 'haut', img: 'forme-sep', ex: '123-ABC',
 w: VRP('Texas')},
        {id: 'tx-1992', cc: 'us', st: 'Texas', from: 1992, to: 2012, bg: 'blanc', fg: 'bleu', slogan: 'The Lone Star State', sloganPos: 'bas', pos: 'haut', ex: 'ABC-12D', w: VRP('Texas')},
        {id: 'ca-1956', cc: 'us', st: 'California', from: 1956, to: 1962, bg: 'jaune', fg: 'noir', slogan: '', pos: 'haut', ex: 'ABC 123', w: VRP('California')},
        {id: 'ca-1963', cc: 'us', st: 'California', from: 1963, to: 1969, bg: 'noir', fg: 'jaune', slogan: '', pos: 'haut', ex: 'ABC 123', w: VRP('California'), cert: 'supposed'},
        {id: 'ca-1987', cc: 'us', st: 'California', from: 1987, to: null, bg: 'blanc', fg: 'bleu', slogan: '', pos: 'haut', ex: '1ABC234', w: VRP('California')},
        {id: 'co-1960', cc: 'us', st: 'Colorado', from: 1960, to: 1976, bg: 'blanc', fg: 'vert', slogan: '', pos: 'bas', img: 'montagne', ex: 'AB-1234', w: VRP('Colorado')},
        {id: 'co-1977', cc: 'us', st: 'Colorado', from: 1977, to: 1999, bg: 'vert', fg: 'blanc', slogan: '', pos: 'bas', img: 'montagne', ex: 'AB-1234', w: VRP('Colorado')},
        {id: 'mn-1950', cc: 'us', st: 'Minnesota', from: 1950, to: 1976, bg: 'couleur de l’année', fg: '', slogan: '10,000 LAKES', sloganPos: 'haut', pos: 'bas', ex: '123-456', yearly: true, w: VRP('Minnesota')},
        {id: 'mn-1977', cc: 'us', st: 'Minnesota', from: 1977, to: null, bg: 'blanc', fg: 'bleu', slogan: '10,000 LAKES', sloganPos: 'bas', pos: 'haut', ex: 'ABC 123', w: VRP('Minnesota')},
        {id: 'pa-1958', cc: 'us', st: 'Pennsylvania', from: 1958, to: 1976, bg: 'bleu', fg: 'jaune', slogan: '', pos: 'haut', img: 'clef-de-voute', ex: '123-456', w: VRP('Pennsylvania')},
        {id: 'pa-1977', cc: 'us', st: 'Pennsylvania', from: 1977, to: 1999, bg: 'jaune', fg: 'bleu', slogan: 'Keystone State', sloganPos: 'bas', pos: 'haut', ex: 'ABC-123', w: VRP('Pennsylvania'), cert: 'supposed'},
        {id: 'pa-2004', cc: 'us', st: 'Pennsylvania', from: 2004, to: 2017, bg: 'blanc', fg: 'bleu', slogan: 'visitPA.com', sloganPos: 'bas', pos: 'haut', ex: 'ABC-1234', w: VRP('Pennsylvania')},
        {id: 'ny-1951', cc: 'us', st: 'New York', from: 1951, to: 1966, bg: 'couleur de l’année', fg: '', slogan: 'THE EMPIRE STATE', sloganPos: 'bas', pos: 'bas', ex: 'AB-1234', yearly: true,
 w: VRP('New York')},
        {id: 'ny-1973', cc: 'us', st: 'New York', from: 1973, to: 1986, bg: 'orange', fg: 'bleu', slogan: '', pos: 'haut', ex: '123-ABC', w: VRP('New York')},
        {id: 'ny-1986', cc: 'us', st: 'New York', from: 1986, to: 2000, bg: 'blanc', fg: 'bleu', slogan: '', pos: 'haut', img: 'statue', ex: 'ABC 123', w: VRP('New York')},
        {id: 'ny-2010', cc: 'us', st: 'New York', from: 2010, to: 2020, bg: 'jaune', fg: 'bleu', slogan: 'EMPIRE STATE', sloganPos: 'bas', pos: 'haut', ex: 'ABC-1234', w: VRP('New York')},
        {id: 'ga-1950', cc: 'us', st: 'Georgia', from: 1950, to: 1975, bg: 'couleur de l’année', fg: '', slogan: 'PEACH STATE', sloganPos: 'bas', pos: 'haut', ex: '1·12345', yearly: true, w: VRP('Georgia (U.S. state)')},
        {id: 'nc-1982', cc: 'us', st: 'North Carolina', from: 1982, to: null, bg: 'blanc', fg: 'rouge', slogan: 'First in Flight', sloganPos: 'haut', pos: 'bas', ex: 'ABC-1234', w: VRP('North Carolina')},
        {id: 'tn-1936', cc: 'us', st: 'Tennessee', from: 1936, to: 1956, bg: 'couleur de l’année', fg: '', slogan: '', pos: 'bas', img: 'forme', ex: '1-12345', yearly: true,
            t: 'Plaque découpée à peu près à la forme du Tennessee (de 1936 aux plaques de 1956).', w: VRP('Tennessee')},
        {id: 'oh-1985', cc: 'us', st: 'Ohio', from: 1985, to: 1990, bg: 'blanc', fg: 'vert', slogan: '', pos: 'haut', img: 'forme-sep', ex: '123·ABC', w: VRP('Ohio')},
        // 🇨🇦 Canada
        {id: 'qc-1978', cc: 'ca', st: 'Québec', from: 1978, to: null, bg: 'blanc', fg: 'bleu', slogan: 'Je me souviens', sloganPos: 'bas', pos: 'haut', ex: 'ABC 123',
            t: 'Devise « Je me souviens » depuis 1978 ; avant (sauf 1967) : « La Belle Province ».', w: VRP('Quebec')},
        {id: 'qc-belle', cc: 'ca', st: 'Québec', from: null, to: 1977, bg: '', fg: '', slogan: 'La Belle Province', sloganPos: 'bas', pos: 'haut', ex: '1A-1234', w: VRP('Quebec')},
        {id: 'on-1973', cc: 'ca', st: 'Ontario', from: 1973, to: 1981, bg: 'blanc', fg: 'bleu', slogan: 'Keep it Beautiful', sloganPos: 'bas', pos: 'haut', ex: 'ABC 123', w: VRP('Ontario')},
        {id: 'on-1982', cc: 'ca', st: 'Ontario', from: 1982, to: null, bg: 'blanc', fg: 'bleu', slogan: 'Yours to Discover', sloganPos: 'bas', pos: 'haut', ex: 'ABCD 123', w: VRP('Ontario')},
    ];

    /* ═════ voitures de collection : une vieille plaque ne date PAS forcément la photo ═════ */
    const COLLECTION = [
        {cc: 'fr', n: 'Carte grise « collection »', t: 'Véhicule de plus de 30 ans : plaque noire à caractères blancs ou argentés permise, aussi avec un numéro récent.', w: FRE},
        {cc: 'us', n: 'Plaques « Antique », « Historic », « Classic » et « YOM »', t: 'Beaucoup d’États permettent de mettre sur une voiture ancienne une vraie plaque de l’année de sa fabrication (« Year of Manufacture »).', w: WE('Antique vehicle registration')},
        {cc: 'gb', n: 'Classe « historic vehicle »', t: 'Plaque noire et argent permise pour les véhicules construits avant 1980 ; le numéro d’origine peut rester (même avec une lettre d’âge ancienne).', w: VRP('the United Kingdom')},
        {cc: 'de', n: 'Plaque « H » et plaque rouge « 07 »', t: 'H à la fin : véhicule historique ; 07 en rouge : un collectionneur.', w: VRP('Germany')},
        {cc: 'it', n: 'Véhicules d’intérêt historique (certificat ASI)', t: 'Une voiture ancienne peut garder ses plaques noires d’origine.', w: VRP('Italy'), cert: 'supposed'},
        {cc: 'be', n: 'Plaque « O » (oldtimer)', t: 'Plus de 25 ans ; la plaque commence par O.', w: VRP('Belgium')},
        {cc: 'nl', n: 'Plaque bleue d’avant 1978', t: 'Les véhicules d’avant 1978 peuvent garder (ou reprendre) la plaque bleu foncé à caractères blancs.', w: VRP('the Netherlands')},
        {cc: 'ch', n: 'Véhicule « vétéran »', t: 'Pas de plaque spéciale : le statut est noté dans le permis de circulation.', w: VRP('Switzerland'), cert: 'supposed'},
    ];
    const COLLECTION_CLUES = {
        recent: ['Plaque de rallye ou de club sur la voiture', 'Plaque « H », « O », « 07 » ou « YOM »', 'Vignette ou autocollant récent sur le pare-brise', 'Voitures modernes autour',
            'Mobilier urbain ou panneaux récents', 'Exposition, concours d’élégance, défilé de vieilles voitures', 'Habits d’aujourd’hui', 'Photo numérique ou couleurs modernes'],
        old: ['Les autres voitures sont de la même époque', 'Habits de l’époque de la plaque', 'Tirage ou support ancien (carte postale datée, tirage papier)', 'Rue ou magasins tels qu’ils étaient', 'Plaque usée comme la voiture']};

    /* ═════ d'autres indices sur un véhicule (motos, camions, remorques, taxis…) ═════ */
    const SPECIAL = [
        {k: 'moto', n: 'Plaque de moto sur deux lignes', t: 'Plus petite, presque carrée : une moto ou un petit engin. Elle suit le système du pays.', w: VRP('Germany')},
        {k: 'moto', n: 'Plaque avant sur le garde-boue', t: 'Une plaque à l’avant, posée sur le garde-boue : surtout sur les motos anciennes.', w: FRE, cert: 'supposed'},
        {k: 'camion', n: 'Panneau orange (matières dangereuses)', t: 'Un rectangle orange, parfois avec deux numéros (le danger et le numéro ONU) : camion-citerne ou transport de matières dangereuses (accord ADR).', w: W('Accord relatif au transport international des marchandises dangereuses par route')},
        {k: 'remorque', n: 'Remorque qui reprend le numéro de la voiture', t: 'Une petite remorque porte souvent la plaque de la voiture qui la tire : le même numéro deux fois sur la photo.', w: VRP('the United Kingdom'), cert: 'supposed'},
        {k: 'camion', n: 'Mot « TRUCK », « COMMERCIAL » ou « TRAILER » sur la plaque', t: 'Aux États-Unis : camion, véhicule utilitaire ou remorque.', w: WE('Vehicle license plates of the United States')},
        {k: 'taxi', n: 'Plaque bleu clair', t: 'Aux Pays-Bas : un taxi.', w: VRP('the Netherlands')},
        {k: 'tracteur', n: 'Caractères verts sur blanc', t: 'En Allemagne : véhicule exonéré (tracteur, remorque agricole, ambulance).', w: VRP('Germany')},
        {k: 'voiture', n: 'Ovale blanc avec une ou plusieurs lettres', t: 'Le code international du pays (F, D, CH, GB…) : la voiture vient de ce pays, la photo peut avoir été prise ailleurs.', w: WE('International vehicle registration code')},
        {k: 'voiture', n: 'Bande bleue à gauche avec les étoiles', t: 'Bande européenne : pas avant les années 1990 (selon les pays : obligatoire en Allemagne en 2000, en Italie en 1999).', w: WE('International vehicle registration code'), cert: 'supposed'},
    ];
    // Royaume-Uni : l'année de la lettre d'âge (première immatriculation de la voiture : la photo n'est pas d'avant)
    const YEAR_LETTERS = {
        suffix: {A: 1963, B: 1964, C: 1965, D: 1966, E: 1967, F: 1967, G: 1968, H: 1969, J: 1970, K: 1971, L: 1972, M: 1973, N: 1974, P: 1975, R: 1976, S: 1977, T: 1978, V: 1979, W: 1980, X: 1981, Y: 1982},
        prefix: {A: 1983, B: 1984, C: 1985, D: 1986, E: 1987, F: 1988, G: 1989, H: 1990, J: 1991, K: 1992, L: 1993, M: 1994, N: 1995, P: 1996, R: 1997, S: 1998, T: 1999, V: 1999, W: 2000, X: 2000, Y: 2001}};

    /* ═════ ⚓ les bateaux : lettres du port peintes sur la coque ═════ */
    const QM = W('Quartier maritime'), QML = W('Liste des quartiers d\'immatriculation des navires en France'), PLN = WE('Port letter and number');
    // France : les quartiers d'immatriculation (les anciens quartiers maritimes, supprimés le 1er janvier 2010 : les lettres restent)
    const FRQ = {AC: 'Arcachon', AD: 'Audierne', AJ: 'Ajaccio', AY: 'Auray', BA: 'Bayonne', BI: 'Bastia', BL: 'Boulogne-sur-Mer', BR: 'Brest', BX: 'Bordeaux', BY: 'Saint-Barthélemy',
        CC: 'Concarneau', CH: 'Cherbourg', CM: 'Camaret-sur-Mer', CN: 'Caen', CY: 'Cayenne', DP: 'Dieppe', DK: 'Dunkerque', DZ: 'Douarnenez', FC: 'Fécamp', FF: 'Fort-de-France',
        GV: 'Le Guilvinec', IO: 'Île d’Oléron', LH: 'Le Havre', LO: 'Lorient', LR: 'La Rochelle', LS: 'Les Sables-d’Olonne', MA: 'Marseille', MN: 'Marennes', MT: 'Martigues', MX: 'Morlaix',
        NA: 'Nantes', NI: 'Nice', NO: 'Noirmoutier', PL: 'Paimpol', PP: 'Pointe-à-Pitre', PV: 'Port-Vendres', RO: 'Rouen', RU: 'La Réunion', SB: 'Saint-Brieuc', SM: 'Saint-Malo',
        SN: 'Saint-Nazaire', SP: 'Saint-Pierre-et-Miquelon', ST: 'Sète', TL: 'Toulon', VA: 'Vannes', YE: 'Île d’Yeu'};
    const BOAT_PORTS = [
        ...Object.entries(FRQ).map(([code, n]) => ({code, n, cc: 'fr', w: QML})),
        // Royaume-Uni, Pays-Bas, Belgique, Danemark : quelques ports de pêche connus (le système « port letter and number » ↗ ; à confirmer un par un)
        ...[['PZ', 'Penzance'], ['BF', 'Banff'], ['FR', 'Fraserburgh'], ['PD', 'Peterhead'], ['LT', 'Lowestoft'], ['GY', 'Grimsby'], ['H', 'Hull'], ['BM', 'Brixham'], ['FY', 'Fowey'], ['SS', 'St Ives']]
            .map(([code, n]) => ({code, n, cc: 'gb', w: PLN, cert: 'supposed'})),
        ...[['UK', 'Urk'], ['SCH', 'Scheveningen'], ['KW', 'Katwijk'], ['IJM', 'IJmuiden'], ['TX', 'Texel']].map(([code, n]) => ({code, n, cc: 'nl', w: PLN, cert: 'supposed'})),
        ...[['O', 'Ostende'], ['Z', 'Zeebrugge'], ['N', 'Nieuport']].map(([code, n]) => ({code, n, cc: 'be', w: PLN, cert: 'supposed'})),
        {code: 'HG', n: 'Hjørring', cc: 'dk', w: PLN}];
    const BOATS = [
        {id: 'peche', n: 'Bateau de pêche : lettres du port + numéro', s: 'L1-3 D1-6', ex: 'CC 123456', t: 'Peintes en grand sur l’avant de la coque : les lettres disent le port d’attache — souvent le lieu de la photo, ou pas loin.', w: PLN},
        {id: 'plaisance', n: 'Bateau de plaisance (France) : quartier + numéro', s: 'L2 A1-7', ex: 'LR A12345', t: 'Les mêmes lettres que les bateaux de pêche, souvent plus petites.', w: QM},
        {id: 'poupe', n: 'Nom et port d’attache peints à l’arrière (poupe)', t: 'Le nom du bateau et, dessous, son port d’attache : note les deux comme un texte lu.', w: WE('Home port')},
        {id: 'pavillon', n: 'Pavillon à l’arrière', t: 'Le drapeau du pays où le bateau est immatriculé : compare-le dans la galerie des drapeaux.', w: WE('Home port')},
        {id: 'eni', n: 'Péniche : numéro ENI (8 chiffres)', s: 'D8', ex: '01234567', t: 'Numéro européen unique des bateaux de navigation intérieure ; les deux ou trois premiers chiffres disent le pays du premier enregistrement.', w: W('Numéro ENI')},
    ];

    /* ═════ ✈ les avions : préfixe de nationalité ═════ */
    const AIRL = WE('List of aircraft registration prefixes'), AIRF = W('Immatriculation des aéronefs');
    // {p (préfixe tel qu'écrit), cc, fmt, from, to, t, w} ; eras : des séries de lettres datées
    const AIR = [
        {p: 'F-', cc: 'fr', fmt: 'F-ABCD', from: 1919, t: 'Quatre lettres après « F- » ; F-O… : avion basé hors de la métropole ; F-AY… : avion historique ; F-C… : planeur.', w: AIRL,
            eras: [{re: /^F-A/, n: 'Série F-A… : surtout l’entre-deux-guerres (F-AY… : avions anciens réimmatriculés)', from: 1919, to: null, cert: 'supposed'}, {re: /^F-B/, n: 'Série F-B… : après 1945', from: 1945, cert: 'supposed'},
                {re: /^F-[GH]/, n: 'Séries F-G… et F-H… : les plus récentes', from: null, cert: 'supposed'}, {re: /^F-O/, n: 'F-O… : avion basé hors de la métropole (outre-mer, et avant les indépendances : colonies)', from: null}]},
        {p: 'FC-', cc: 'fr', fmt: 'FC-ABC', from: 1940, to: 1944, t: 'France libre.', w: AIRL},
        {p: 'D-', cc: 'de', fmt: 'D-ABCD', from: 1919, t: 'Allemagne : d’abord des chiffres (« D-1234 »), puis quatre lettres ; la deuxième lettre dit la masse de l’avion.', w: AIRL,
            eras: [{re: /^D-\d/, n: 'D- suivi de chiffres : premières immatriculations allemandes', from: 1919, to: 1934, cert: 'supposed'}]},
        {p: 'DM-', cc: 'dd', fmt: 'DM-ABC', from: 1956, to: 1990, w: AIRL, cert: 'supposed'},
        {p: 'G-', cc: 'gb', fmt: 'G-ABCD', from: 1919, t: 'Royaume-Uni : G-E… jusqu’en 1928, puis G-A…, G-B….', w: AIRL, eras: [{re: /^G-E[A-Z]{3}$/, n: 'Série G-EAAA : 1919-1928', from: 1919, to: 1928}]},
        {p: 'N', cc: 'us', fmt: 'N12345', from: 1927, t: 'États-Unis ; avant 1948, souvent NC (commercial), NR (restreint), NX (expérimental) ou NL (limité).', w: AIRL,
            eras: [{re: /^N[CRXL]\d/, n: 'NC, NR, NX, NL : avant 1948', from: null, to: 1948}]},
        {p: 'I-', cc: 'it', fmt: 'I-ABCD', from: 1919, w: AIRL}, {p: 'EC-', cc: 'es', fmt: 'EC-ABC', from: 1929, w: AIRL},
        {p: 'M-', cc: 'es', fmt: 'M-ABCD', from: 1919, to: 1933, w: AIRL}, {p: 'OO-', cc: 'be', fmt: 'OO-ABC', from: 1929, w: AIRL},
        {p: 'O-B', cc: 'be', fmt: 'O-BABC', from: 1919, to: 1929, w: AIRL}, {p: 'HB-', cc: 'ch', fmt: 'HB-ABC', from: 1936, w: AIRL},
        {p: 'CH-', cc: 'ch', fmt: 'CH-123', from: 1929, to: 1936, w: AIRL}, {p: 'PH-', cc: 'nl', fmt: 'PH-ABC', from: 1929, w: AIRL},
        {p: 'H-N', cc: 'nl', fmt: 'H-NABC', from: 1922, to: 1929, w: AIRL}, {p: 'LX-', cc: 'lu', fmt: 'LX-ABC', from: 1939, w: AIRL},
        {p: 'OE-', cc: 'at', fmt: 'OE-ABC', from: null, w: AIRL}, {p: 'SE-', cc: 'se', fmt: 'SE-ABC', w: AIRL}, {p: 'LN-', cc: 'no', fmt: 'LN-ABC', w: AIRL},
        {p: 'OY-', cc: 'dk', fmt: 'OY-ABC', w: AIRL}, {p: 'OH-', cc: 'fi', fmt: 'OH-ABC', from: 1931, w: AIRL}, {p: 'SP-', cc: 'pl', fmt: 'SP-ABC', w: AIRL},
        {p: 'OK-', cc: 'cz', fmt: 'OK-ABC', from: 1929, w: AIRL}, {p: 'SX-', cc: 'gr', fmt: 'SX-ABC', w: AIRL},
        {p: 'EI-', cc: 'ie', fmt: 'EI-ABC', w: AIRL}, {p: 'CS-', cc: 'pt', fmt: 'CS-ABC', w: AIRL}, {p: 'CF-', cc: 'ca', fmt: 'CF-ABC', from: 1929, to: 1974, w: AIRL},
        {p: 'C-', cc: 'ca', fmt: 'C-FABC', from: 1974, w: AIRL}, {p: 'VH-', cc: 'au', fmt: 'VH-ABC', from: 1929, w: AIRL},
        {p: 'JA', cc: 'jp', fmt: 'JA1234', from: null, w: AIRL}, {p: 'CCCP-', cc: 'su', fmt: 'CCCP-12345', from: 1929, to: 1993, w: AIRL},
        {p: 'RA-', cc: 'ru', fmt: 'RA-12345', from: 1993, w: AIRL, cert: 'supposed'}, {p: '4X-', cc: 'il', fmt: '4X-ABC', from: 1948, w: AIRL},
        {p: 'VQ-P', cc: 'ps', fmt: 'VQ-PAB', from: 1930, to: 1948, w: AIRL},
        {p: 'CN-', cc: 'ma', fmt: 'CN-ABC', from: 1952, w: AIRL}, {p: 'F-D', cc: 'ma', fmt: 'F-DABC', from: 1929, to: 1952, w: AIRL},
        {p: '7T-', cc: 'dz', fmt: '7T-VAB', w: AIRL}, {p: 'TS-', cc: 'tn', fmt: 'TS-ABC', w: AIRL}, {p: '3A-M', cc: 'mc', fmt: '3A-MAB', w: AIRL},
        {p: 'PP-', cc: 'br', fmt: 'PP-ABC', w: AIRL}, {p: 'PT-', cc: 'br', fmt: 'PT-ABC', w: AIRL}, {p: 'LV-', cc: 'ar', fmt: 'LV-ABC', w: AIRL}, {p: 'XA-', cc: 'mx', fmt: 'XA-ABC', w: AIRL},
        {p: 'ZK-', cc: 'nz', fmt: 'ZK-ABC', w: AIRL}, {p: 'ZS-', cc: 'za', fmt: 'ZS-ABC', w: AIRL}, {p: 'TC-', cc: 'tr', fmt: 'TC-ABC', w: AIRL},
    ];
    // les préfixes d'avant 1929 (adoptés par la Commission internationale de navigation aérienne, 1919-1924) : un avion ainsi marqué est d'avant 1929
    const AIR_OLD = [['K-S', 'fi'], ['L-B', 'cz'], ['T-D', 'dk'], ['S-A', 'se'], ['C-P', 'pt'], ['P-P', 'pl'], ['P-B', 'br'], ['S-X', 'gr'], ['L-U', 'lu'], ['M-M', 'mc'], ['C-U', 'uy'], ['R-A', 'ar'], ['G-AU', 'au'], ['G-C', 'ca']]
        .map(([p, cc]) => ({p, cc, from: 1919, to: 1929, t: 'Ancien préfixe (avant 1929).', w: AIRL}));
    // les marques militaires (cocardes) : seulement des faits, rien n'est dessiné
    const AIR_MIL = [
        {cc: 'fr', n: 'Cocarde bleu-blanc-rouge (le bleu au centre)', t: 'Avions militaires français.', w: WE('Military aircraft insignia')},
        {cc: 'gb', n: 'Cocarde rouge au centre, blanc puis bleu', t: 'Avions militaires britanniques (Royal Air Force).', w: WE('Roundel')},
        {cc: 'us', n: 'Étoile blanche dans un rond bleu', t: 'Avions militaires américains ; des barres blanches de chaque côté depuis 1943.', w: WE('Military aircraft insignia'), cert: 'supposed'},
        {cc: 'de', n: 'Croix noire bordée de blanc', t: 'Avions militaires allemands (forme différente selon l’époque).', w: WE('Military aircraft insignia')},
        {cc: '', n: 'Ballon ou dirigeable avec des lettres', t: 'Les ballons et les dirigeables portent aussi une immatriculation de leur pays (préfixe + lettres).', w: WE('Balloon (aeronautics)')},
    ];

    /* ═════ l'ovale blanc du pays (code international, Convention de 1949 et d'avant) ; le pack tv-plates en ajoute (Wikidata P395 des pays) ═════
     * [code, pays (code ISO, ou un code ancien : dd, su, cs, yu), pas avant, pas après] */
    const IVR = WE('International vehicle registration code');
    const OVALS = [['F', 'fr'], ['D', 'de'], ['DDR', 'dd', 1974, 1990], ['DD', 'dd', null, 1974], ['CH', 'ch'], ['B', 'be'], ['NL', 'nl'], ['L', 'lu'], ['I', 'it'], ['E', 'es'], ['P', 'pt'], ['GB', 'gb'], ['IRL', 'ie'],
        ['A', 'at'], ['DK', 'dk'], ['S', 'se'], ['N', 'no'], ['SF', 'fi', null, 2018], ['FIN', 'fi', 2018, null], ['IS', 'is'], ['PL', 'pl'], ['CS', 'cs', null, 1993], ['CZ', 'cz', 1993, null], ['SK', 'sk', 1993, null],
        ['H', 'hu'], ['GR', 'gr'], ['TR', 'tr'], ['SU', 'su', null, 1992], ['RUS', 'ru', 1992, null], ['YU', 'yu', null, 2003], ['MC', 'mc'], ['AND', 'ad'], ['RSM', 'sm'], ['V', 'va'], ['FL', 'li'],
        ['USA', 'us'], ['CDN', 'ca'], ['MEX', 'mx'], ['BR', 'br'], ['RA', 'ar'], ['AUS', 'au'], ['NZ', 'nz'], ['ZA', 'za'], ['MA', 'ma'], ['DZ', 'dz'], ['TN', 'tn'], ['RL', 'lb'], ['J', 'jp']]
        .map(([code, cc, from = null, to = null]) => ({code, cc, from, to, w: IVR}));
    // les pays qui n'existent plus (les autres noms : traduits par le navigateur)
    const OLD_CC = {dd: 'Allemagne de l’Est (RDA)', su: 'Union soviétique', cs: 'Tchécoslovaquie', yu: 'Yougoslavie', ps: 'Palestine sous mandat britannique'};

    /* ═════ les sources (pour la page « Sources » et docs/telechargements-plaques.md) ═════ */
    const SRC = [
        ['Wikipédia (articles « Vehicle registration plates of … », « Plaque d’immatriculation française », « Quartier maritime », « List of aircraft registration prefixes ») : faits repris, liens ↗ ; texte CC BY-SA 4.0, jamais copié', 'https://fr.wikipedia.org/wiki/Wikip%C3%A9dia:Citation_et_r%C3%A9utilisation_du_contenu_de_Wikip%C3%A9dia'],
        ['Wikidata (P395 « plaque d’immatriculation » : codes des pays et des subdivisions, dates) : CC0, dans le pack tv-plates', 'https://www.wikidata.org/wiki/Wikidata:Copyright'],
        ['Wikimedia Commons (photos de plaques, « License plates of … ») : licence lue image par image, seulement domaine public, CC0, CC BY, CC BY-SA, dans le pack tv-plates', 'https://commons.wikimedia.org/wiki/Commons:Licensing'],
    ];

    ext.plaquesData = {COLORS, KINDS, TABLES, SYSTEMS, DESIGNS, COLLECTION, COLLECTION_CLUES, SPECIAL, BOATS, BOAT_PORTS, AIR, AIR_OLD, AIR_MIL, YEAR_LETTERS, SRC, FR_DEP, FR_1928, FR_1901, OVALS, OLD_CC};
})();
