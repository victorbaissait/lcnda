/* LCNDA — 🛰 Diagrammes vus d'en haut, lot f : la famille vue de haut (le petit fichier : noms, aides, tableaux, réglages, exemples).
 * Le dessin est dans heritage-diagram-haut-f.js, chargé la première fois qu'on en montre un (heritage-diagram-tard.js, groupe « haut-f »).
 * vhneige 👣 Les pas dans la neige · vhplace 👥 Toute la famille sur la place · vhport ⚓ Le port des départs · vhpartage 🌾 Le champ que l'on partage ·
 * vhfouilles ⛏ Les fouilles · et 🛣 L'échangeur, un habillage de « Flux (Sankey) » (sankey, o.look = 'echangeur').
 * Essai : tests/test-diagrammes-haut-f.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const Tard = ext.diagramTard, V = ext.vuHaut, L17 = ext.diagramLot17, KINDS = ext.diagramRender?.KINDS; if (!Tard || !V || !L17 || !KINDS || KINDS.vhneige) return;
    const {i18n: T, C, rowsOf, yearOf, num} = L17.H, {choix, plage, oui, coul, mot, nombre, titre, avances} = V.champs, LOT = 'haut-f';
    /** un petit tableau écrit en lignes : « a|b|c » */
    const lignes = (cols, texte) => texte.split('\n').map(l => { const v = l.split('|'), r = {}; cols.forEach((c, i) => { r[c] = v[i] || ''; }); return r; });
    /** le réglage k vaut-il l'une de ces valeurs ? (la valeur de départ compte) */
    const si = (k, ...v) => s => v.includes(String(V.vals(s)[k]));
    const AVANCE = (label, extra = {}) => ({key: 'avance', label, min: 0, max: 1, step: .01, default: 1, ...extra});
    const passe = (s, y) => { s.o = {...(s.o || {}), __year: y}; return s; };
    const bornes = l => { const y = l.filter(Number.isFinite), a = Math.min(...y), b = Math.max(...y); return y.length > 1 && b > a ? [a, b] : [NaN, NaN]; };

    /* ═════════ 👣 Les pas dans la neige ═════════ */
    const SOULIERS = [['souliers', 'Des souliers'], ['sabots', 'Des sabots'], ['nus', 'Pieds nus'], ['pattes', 'Les pattes d’un chien']];
    const pas = () => ({o: {title: T('Pierre et Jeanne, 1788 à 1846')}, rows: lignes(['name', 'born', 'died', 'parent', 'spouse', 'wed', 'fin', 'sexe'], `Pierre MAZAUD|1760|1831||Jeanne LACOMBE|1795||h
Jeanne LACOMBE|1766|1846|||||f
Marie MAZAUD|1797|1800|Pierre MAZAUD||||f
Jean MAZAUD|1799|1824|Pierre MAZAUD|||part|h
Anne MAZAUD|1802|1861|Pierre MAZAUD|Louis DURAND|1827||f
Léonard MAZAUD|1806|1828|Pierre MAZAUD||||h
Louis DURAND|1796|1859|||||h
Rose DURAND|1829||Anne MAZAUD||||f
Paul DURAND|1833||Anne MAZAUD||||h`), marks: lignes(['year', 'kind', 'who', 'text'], `1795|mariage|Pierre MAZAUD|Mariés en 1795
1800|autre|Marie MAZAUD|Marie, 3 ans
1824|depart|Jean MAZAUD|Jean part à Paris, 1824
1827|mariage|Anne MAZAUD|Anne et Louis, 1827
1828|guerre|Léonard MAZAUD|Léonard, soldat, mort en 1828
1831|autre|Pierre MAZAUD|Pierre meurt, elle continue seule`)});
    const NEIGE = {
        icon: '👣', label: 'Les pas dans la neige', group: 'Couples et familles', noLegend: true, bleed: true, sample: pas, multi: false, multiWhy: 'Une famille à la fois : ajoute une personne dans le tableau, ou fais un deuxième diagramme.',
        haut: {def: {h: 9.5, az: 315, s: 'hiver', sol: 'neige', g: .3, af: .3}, sols: ['neige', 'sable', 'terre'], sans: ['eau', 'ec'], ratio: 1.53, encre: s => (V.light(s).nuit > .5 ? '#ffffff' : V.read(s).sol === 'neige' && !V.read(s).wc ? '#16294f' : '')},
        help: 'Une année, un pas. Deux traces se rejoignent : un mariage. De petits pas apparaissent à côté : un enfant. Une trace s’arrête, avec une fleur : un décès. Une trace s’en va au bord : un départ. ✓ raconte une famille sans un seul chiffre · ✗ une famille à la fois. La neige, le sable ou la terre se choisissent dans « 🛰 Vue d’en haut ».',
        grids: [{key: 'rows', label: 'Les personnes (une trace par ligne)', cols: [C('name', 'Nom'), C('born', 'Premier pas (naissance)'), C('died', 'Dernier pas (décès ou départ)'), C('parent', 'Enfant de (un nom du tableau)'), C('spouse', 'Se marie avec'), C('wed', 'Année du mariage'), C('fin', 'Sa trace finit', 'select', {choices: [['', 'Par un décès'], ['part', 'Par un départ : elle sort de l’image'], ['perdu', 'On perd sa trace : elle s’efface']]}), C('sexe', 'Homme ou femme', 'select', {choices: [['', '—'], ['h', 'Homme'], ['f', 'Femme']]}), C('shoe', 'Ses traces', 'select', {choices: [['', 'Comme le réglage'], ...SOULIERS]}), C('color', 'Couleur (facultatif)', 'color')]},
            {key: 'marks', label: 'Les repères : mariage, départ, guerre, avec ton texte', cols: [C('year', 'Année'), C('kind', 'Repère', 'select', {choices: [['mariage', 'Mariage'], ['depart', 'Départ'], ['guerre', 'Guerre'], ['autre', 'Autre']]}), C('who', 'Pour qui (un nom du tableau)'), C('text', 'Ton texte')]}],
        options: [choix('pied', 'Les chaussures', SOULIERS), choix('gens', 'Les personnes', [['', 'Toute la famille'], ['enfants', 'Le couple et ses enfants : plus simple'], ['couple', 'Le couple seul']]),
            choix('noms', 'Les étiquettes', [['', 'Les prénoms et les repères'], ['prenoms', 'Seulement les prénoms'], ['reperes', 'Seulement les repères'], ['aucune', 'Aucune : rien que les pas']]), choix('dates', 'À côté du prénom', [['', 'Rien'], ['ans', 'Ses années']], {when: si('noms', '', 'prenoms')}),
            nombre('y0', 'Première année (vide : un peu avant le mariage)'), nombre('y1', 'Dernière année (vide : après le dernier décès du couple)'), oui('regle', 'Les années écrites au bord', true),
            ...avances([titre('unpas', 'Un pas'), choix('pas', 'Un pas, c’est', [['', 'Une année'], ['5', 'Cinq ans : de grands pas, pour une longue période'], ['etape', 'Une étape de la vie : naissance, école, mariage, enfants, vieillesse']]), plage('taille', 'Taille des pas', 60, 160, 5, 100, {unit: '%'}), plage('creux', 'Profondeur des traces', 0, 100, 5, 60, {unit: '%'}),
                titre('traces', 'Les traces'), coul('ch', 'Couleur des hommes', '#4a649a'), coul('cf', 'Couleur des femmes', '#8c4a78'), oui('chien', 'Le chien de la maison marche avec le couple'), oui('fleurs', 'Une fleur là où une vie s’arrête', true),
                titre('reperes', 'Les repères', {when: si('noms', '', 'reperes')}), oui('lMar', 'Les mariages', true, {when: si('noms', '', 'reperes')}), oui('lDep', 'Les départs', true, {when: si('noms', '', 'reperes')}), oui('lGue', 'Les guerres', true, {when: si('noms', '', 'reperes')}), oui('lAut', 'Les autres repères', true, {when: si('noms', '', 'reperes')}), oui('signes', 'Un signe tracé au sol pour chaque repère', true, {when: si('noms', '', 'reperes')}),
                titre('decor', 'Autour'), oui('arbres', 'Quelques arbres', true)])],
        apps: [['s4', '🌳 Les parents de mon père'], ['s6', '🌳 Les parents de ma mère'], ['s8', '🌳 Les grands-parents de mon père (côté de son père)'], ['s10', '🌳 Les grands-parents de mon père (côté de sa mère)'], ['s12', '🌳 Les grands-parents de ma mère (côté de son père)'], ['s14', '🌳 Les grands-parents de ma mère (côté de sa mère)'], ['grande', '👨‍👩‍👧 La famille la plus nombreuse de ma base']],
        time: {range: s => ext.vuHautF?.neigeAnnees?.(s) || bornes(rowsOf(s).flatMap(r => [yearOf(r.born), yearOf(r.wed), yearOf(r.died)])), at: passe},
        pieces: {fond: 'Le sol', relief: 'Les creux et les bosses', arbre: 'Les arbres', pas: 'Les pas d’une personne', chien: 'Les pattes du chien', fin: 'La fleur, là où une trace s’arrête', signe: 'Le signe d’un repère', nom: 'Les prénoms', repere: 'Le texte des repères', regle: 'Les années au bord', cle: 'Ce que vaut un pas', annee: 'L’année', temps: 'La lumière du soir et la brume', message: 'Le message'},
    };

    /* ═════════ 👥 Toute la famille sur la place ═════════ */
    /** 412 personnes en 32 lignes : les totaux par branche (142, 98, 77, 95), par siècle (38, 117, 176, 81) et par métier (138, 84, 72, 41, 77) sont ceux de l'exemple */
    const foule = () => {
        const B = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], S = [1662, 1748, 1836, 1911], M = [T('Laboureurs'), T('Journaliers'), T('Artisans'), T('Domestiques'), T('Autres métiers')], L = ['Ussel', 'Meymac', 'Tulle', 'Égletons', 'Treignac'];
        const parS = [[15, 40, 58, 29], [8, 28, 43, 19], [5, 21, 36, 15], [10, 28, 39, 18]], parM = [[62, 24, 18, 12, 26], [28, 26, 20, 9, 15], [18, 14, 22, 8, 15], [30, 20, 12, 12, 21]], ordre = [[0, 2, 1, 4, 3], [1, 0, 3, 2, 4], [2, 1, 0, 3, 4], [3, 0, 4, 1, 2]], rows = [];
        B.forEach((b, i) => { const s = parS[i].slice(), m = parM[i].slice(); let j = 0, k = 0; while (j < 4 && k < 5) { const o = ordre[i][k], n = Math.min(s[j], m[o]); if (n) rows.push({name: '', n: String(n), branch: b, year: String(S[j] + (k * 7 + i * 5) % 30), occ: M[o], grp: L[(i * 2 + j + k) % 5]}); s[j] -= n; m[o] -= n; if (!s[j]) j++; if (!m[o]) k++; } });
        return {o: {title: T('La famille MAZAUD au complet'), mot: 'MAZAUD'}, rows};
    };
    const aMot = si('ordre', ''), aGroupes = si('ordre', 'siecle', 'metier', 'branche', 'groupe', 'cercle', 'couloirs'), PLEIN = {'': 1.86, france: 1.12, arbre: 1.08, cercle: 1.16, forme: 1.08, couloirs: 1.5};
    const PLACE = {
        icon: '👥', label: 'Toute la famille sur la place', group: 'Récit', legend: 'bottom', bleed: true, sample: foule, multi: false, multiWhy: 'Une foule par dessin : change le mot ou les groupes, ou fais un deuxième diagramme.',
        haut: {def: {h: 9.5, az: 300, s: 'ete', sol: 'pierre', g: .25, af: .32}, sols: ['pierre', 'pave', 'gravier', 'pelouse', 'prairie', 'sable', 'neige', 'terre', 'eau'], ratio: s => PLEIN[V.vals(s).ordre] || 1.62, encre: s => (V.light(s).nuit > .5 || ['moutons', 'bateaux'].includes(V.vals(s).gens) && !s?.o?.vh?.sol ? '#ffffff' : '')},
        help: 'Chaque personne est une silhouette vue d’en haut. Elles marchent et se rangent : elles écrivent ton mot, se groupent par siècle, par métier ou par branche, dessinent la France. ▶ montre la marche. ✓ chaque personne compte pour une, on le ressent · ✗ au-delà de 3 000 personnes, une silhouette en représente plusieurs, et c’est écrit. Sans branche dans le tableau, le nom de famille en MAJUSCULES en tient lieu. Il reprend les formes de « Forme et chute ».',
        grids: [{key: 'rows', label: 'Les personnes (une par ligne, ou un groupe avec « Combien »)', cols: [C('name', 'Nom (facultatif)'), C('n', 'Combien (vide = 1)', 'number'), C('branch', 'Branche'), C('year', 'Naissance (année)'), C('occ', 'Métier'), C('grp', 'Groupe (lieu, prénom… ce que tu veux)'), C('color', 'Couleur (facultatif)', 'color')]}],
        options: [choix('ordre', 'Elles se rangent', [['', 'Pour écrire un mot : chaque personne est un point de la lettre'], ['siecle', 'Par siècle : un groupe par siècle'], ['metier', 'Par métier : un groupe par métier'], ['branche', 'Par branche : les quatre grands-parents'], ['groupe', 'Par la colonne « Groupe » : lieu, prénom…'], ['couloirs', 'En couloirs : des files que l’on compare d’un coup d’œil'], ['cercle', 'En cercle : une ronde par siècle, la plus ancienne au milieu'], ['arbre', 'En arbre : les plus anciens dans le tronc'], ['france', 'La France : la foule dessine la carte'], ['forme', 'Dans une forme dessinée']]),
            mot('mot', 'Un mot, un nom, une année (vide : le nom le plus fréquent)', {when: aMot}), choix('files', 'Un couloir par', [['', 'Siècle'], ['metier', 'Métier'], ['branche', 'Branche'], ['groupe', 'Groupe']], {when: si('ordre', 'couloirs')}), choix('forme', 'La forme', [['coeur', 'Un cœur'], ['maison', 'Une maison'], ['silhouette', 'Une silhouette'], ['sapin', 'Un sapin'], ['custom', 'La mienne : un tracé SVG']], {when: si('ordre', 'forme')}), mot('path', 'Ton tracé (M, L, C… Z)', {when: s => si('ordre', 'forme')(s) && si('forme', 'custom')(s)}),
            choix('couleur', 'La couleur dit', [['', 'La branche'], ['siecle', 'Le siècle'], ['metier', 'Le métier'], ['groupe', 'Le groupe'], ['une', 'Rien : une seule couleur']]), coul('c', 'Ma couleur', '#2f7d8c', {when: si('couleur', 'une')}), plage('taille', 'Taille des gens', 50, 170, 5, 100, {unit: '%'}), plage('vitesse', 'Vitesse de la marche', 100, 400, 10, 130, {unit: '%'}),
            ...avances([titre('gens', 'Les gens'), choix('gens', 'Les gens sont', [['', 'Des silhouettes'], ['points', 'Des points'], ['moutons', 'Des moutons'], ['bateaux', 'Des bateaux']]), oui('ombres', 'Leur ombre', true), choix('chapeaux', 'Des chapeaux', [['', 'Pour une personne sur trois'], ['tous', 'Pour tout le monde'], ['aucun', 'Pour personne']], {when: si('gens', '')}),
                titre('groupes', 'Les groupes'), mot('cats', 'Leur ordre (séparés par |)', {when: aGroupes}), choix('dits', 'Près de chaque groupe', [['', 'Son nom et le nombre'], ['nom', 'Son nom'], ['pct', 'Son nom et sa part en %'], ['aucun', 'Rien']], {when: aGroupes}), choix('melange', 'Les couleurs dans le dessin', [['', 'Rangées côte à côte : on voit la part de chacun'], ['mele', 'Mélangées, comme dans une foule']], {when: s => si('ordre', '', 'arbre', 'forme')(s) && !si('couleur', 'une')(s)}),
                titre('marche', 'Le mouvement'), choix('depart', 'Elles partent', [['', 'Toutes ensemble'], ['un', 'L’une après l’autre'], ['groupe', 'Un groupe après l’autre']]),
                titre('decor', 'Autour'), choix('decor', 'Le bord de la place', [['', 'Des toits et des arbres'], ['arbres', 'Seulement des arbres'], ['aucun', 'Rien']]), oui('dalles', 'Les dalles du sol', true), oui('total', 'Écrire le nombre de personnes', true)])],
        apps: [['occ', '🛠 Toute ma base, avec les métiers'], ['place', '📍 Toute ma base, groupe = lieu de naissance'], ['first', '👤 Toute ma base, groupe = prénom'], ['nom', '🔤 Toute ma base, groupe = nom de famille'], ['mort', '📍 Toute ma base, groupe = lieu de décès'], ['anc', '🌳 Seulement mes ancêtres']],
        animParams: [AVANCE('Les gens marchent et se rangent')],
        pieces: {fond: 'Le sol', dalles: 'Les dalles', toit: 'Les toits au bord', arbre: 'Les arbres', couloir: 'Les lignes des couloirs', ombre: 'Les ombres', gens: 'Les gens d’un groupe', nom: 'Le nom d’un groupe', total: 'Le nombre de personnes', conseil: 'Le conseil', temps: 'La lumière du soir et la brume', message: 'Le message'},
    };

    /* ═════════ ⚓ Le port des départs ═════════ */
    const hasard = n => { let a = n >>> 0; return () => { a = (a * 48271 + 11) % 2147483647; return a / 2147483647; }; };
    const FEMMES = ['Marie', 'Anne', 'Jeanne', 'Louise', 'Catherine', 'Rose', 'Julie', 'Léonie', 'Zélie', 'Agnès', 'Aimée'], HOMMES = ['Jean', 'Pierre', 'Antoine', 'Léonard', 'François', 'Martial', 'Louis', 'Étienne', 'Joseph', 'Blaise', 'Élie'];
    const port = () => {
        const f = hasard(19), rows = [], G = [['MAZAUD', 14, 3], ['LACOMBE', 11, 2], ['DURAND', 9, 4], ['VALOMBRE', 7, 5]], L = ['Ussel', 'Meymac', 'Tulle', 'Égletons'];
        G.forEach(([b, n, p], g) => { for (let i = 0; i < n + p; i++) { const l = i % 2 ? FEMMES : HOMMES, j = Math.floor(i / 2); rows.push({name: `${l[(j + g * 3) % 11]} ${b}`, branch: b, place: L[(g + Math.floor(f() * 2.4)) % 4], gen: String(3 + Math.floor(f() * 4)), years: i < n ? String(Math.round(18 + f() * 68)) : '', state: i < n ? '' : 'perdue'}); } });
        return {o: {title: T('Ceux qui sont restés, ceux qui sont partis')}, rows, trips: lignes(['dest', 'year', 'n', 'branch'], `Québec|1759|1|LACOMBE
Alger|1848|2|VALOMBRE
Buenos Aires|1889|4|MAZAUD
New York|1912|6|DURAND`)};
    };
    const avecTextes = s => !si('textes', 'aucun')(s), partis = s => !si('dest', 'sans')(s);
    const PORT = {
        icon: '⚓', label: 'Le port des départs', group: 'Récit', noLegend: true, bleed: true, sample: port, multi: false, multiWhy: 'Un port par famille : pour en montrer un autre, fais un deuxième diagramme.',
        haut: {def: {h: 10, az: 315, s: 'ete', eau: 'atlantique', sol: 'pierre', g: .3}, sols: ['pierre', 'pave', 'gravier', 'terre'], sans: ['s'], ratio: 1.38, encre: '#ffffff'},
        help: 'Un quai par branche, un bateau par personne. Ceux qui sont partis loin sont en mer, avec leur sillage ; une place vide est une personne dont on a perdu la trace. ▶ fait partir les bateaux dans l’ordre des années. ✓ met en avant les émigrants et les disparus · ✗ les bateaux en mer ne sont pas à la bonne distance, et c’est écrit.',
        grids: [{key: 'rows', label: 'À quai (une personne par ligne)', cols: [C('name', 'Nom'), C('branch', 'Branche'), C('place', 'Lieu'), C('gen', 'Génération', 'number'), C('years', 'Années vécues', 'number'), C('state', 'On sait ce qu’elle est devenue ?', 'select', {choices: [['', 'Oui : un bateau à quai'], ['perdue', 'Non, trace perdue : une place vide']]}), C('color', 'Couleur (facultatif)', 'color')]},
            {key: 'trips', label: 'En mer (un départ par ligne)', cols: [C('dest', 'Destination'), C('year', 'Année'), C('n', 'Nombre de personnes', 'number'), C('branch', 'Partis de quel quai ?'), C('color', 'Couleur (facultatif)', 'color')]}],
        options: [choix('bateau', 'Les bateaux à quai', [['', 'Des barques'], ['voilier', 'Des voiliers'], ['vapeur', 'Des vapeurs']]), choix('par', 'Un quai', [['', 'Par branche : on voit qui manque dans chaque famille'], ['lieu', 'Par lieu'], ['gen', 'Par génération']]),
            choix('dest', 'Les destinations', [['', 'Un bateau en mer par départ'], ['groupe', 'Un seul bateau par destination : plus aéré'], ['sans', 'Aucune : seulement les quais']]), choix('couleur', 'La couleur dit', [['', 'Le quai'], ['branche', 'La branche'], ['lieu', 'Le lieu'], ['gen', 'La génération'], ['une', 'Rien : une seule couleur']]), coul('c', 'Ma couleur', '#2f7fe0', {when: si('couleur', 'une')}),
            choix('textes', 'Les textes', [['', 'Le nom des quais et des destinations'], ['nombre', 'Aussi le nombre de bateaux de chaque quai'], ['prenoms', 'Aussi le prénom de chaque bateau'], ['aucun', 'Aucun']]),
            ...avances([titre('bateaux', 'Les bateaux'), choix('taille', 'Leur taille', [['', 'Selon les années vécues : longue vie, grand bateau'], ['pareil', 'Tous pareils']]), choix('mer', 'En mer', [['', 'Selon l’année : voilier avant 1850, vapeur après'], ['voilier', 'Des voiliers'], ['vapeur', 'Des vapeurs'], ['barque', 'Des barques']], {when: partis}), choix('vide', 'Une trace perdue laisse', [['', 'Une place vide et un « ? »'], ['place', 'Une place vide'], ['bouee', 'Une bouée']]),
                titre('quais', 'Les quais'), mot('cats', 'Leur ordre (séparés par |)'), coul('bois', 'Couleur du bois', '#a77b52'), oui('ville', 'La ville et ses passants', true),
                titre('departs', 'Les départs', {when: partis}), oui('lDest', 'Écrire la destination', true, {when: s => partis(s) && avecTextes(s)}), oui('lAn', 'Écrire l’année', true, {when: s => partis(s) && avecTextes(s)}), oui('lN', 'Écrire le nombre de personnes', true, {when: s => partis(s) && avecTextes(s)}), plage('sillage', 'Longueur du sillage', 0, 200, 10, 100, {unit: '%', when: partis})])],
        apps: [['anc', '🌳 Mes ancêtres : un quai par grand-parent, et les départs de ma base'], ['nom', '🔤 Toute ma base : un quai par nom de famille'], ['lieu', '📍 Toute ma base : un quai par lieu de naissance']],
        time: {range: s => ext.vuHautF?.portAnnees?.(s) || bornes(rowsOf(s, 'trips').map(r => yearOf(r.year))), at: passe},
        pieces: {fond: 'La mer', vagues: 'Les vagues', quai: 'Le quai de pierre', toit: 'Les maisons du port', passant: 'Les passants', lampe: 'Les lumières du quai', ponton: 'Les pontons', bateau: 'Les bateaux d’un quai', vide: 'Les places vides', sillage: 'Le sillage d’un départ', mer: 'Un bateau en mer', nom: 'Le nom d’un quai', prenom: 'Les prénoms des bateaux', depart: 'Le texte d’un départ', note: 'La note sur les distances', annee: 'L’année', temps: 'La lumière du soir et la brume', message: 'Le message'},
    };

    /* ═════════ 🌾 Le champ que l'on partage ═════════ */
    const PARTS = () => ({o: {title: T('Le champ de François')}, rows: lignes(['name', 'from', 'year', 'area'], `François MAZAUD||1760|12
Jean MAZAUD|François MAZAUD|1791|5,2
Marie MAZAUD|François MAZAUD|1791|2,8
Pierre MAZAUD|François MAZAUD|1791
Louis MAZAUD|Jean MAZAUD|1824
Anne MAZAUD|Jean MAZAUD|1824
Martial MAZAUD|Jean MAZAUD|1824
Joseph LACOMBE|Marie MAZAUD|1819
Rose LACOMBE|Marie MAZAUD|1819
Léonard MAZAUD|Pierre MAZAUD|1828
Jeanne MAZAUD|Pierre MAZAUD|1828
Antoine MAZAUD|Pierre MAZAUD|1828
Étienne MAZAUD|Louis MAZAUD|1856
Julie MAZAUD|Louis MAZAUD|1856
Paul DURAND|Anne MAZAUD|1861
Émile DURAND|Anne MAZAUD|1861
Louise DURAND|Anne MAZAUD|1861
Blaise MAZAUD|Martial MAZAUD|1853
Zélie MAZAUD|Martial MAZAUD|1853
Élie LACOMBE|Joseph LACOMBE|1858
Eugénie LACOMBE|Joseph LACOMBE|1858
Jules LACOMBE|Joseph LACOMBE|1858
Auguste VALOMBRE|Rose LACOMBE|1863
Adèle VALOMBRE|Rose LACOMBE|1863
Gabriel MAZAUD|Léonard MAZAUD|1866
Victor MAZAUD|Léonard MAZAUD|1866
Henri DURAND|Jeanne MAZAUD|1870
Berthe DURAND|Jeanne MAZAUD|1870
Lucien DURAND|Jeanne MAZAUD|1870
Célestin MAZAUD|Antoine MAZAUD|1864
Irma MAZAUD|Antoine MAZAUD|1864`)});
    const ecrites = s => !si('etiq', 'aucune')(s);
    const PARTAGE = {
        icon: '🌾', label: 'Le champ que l’on partage', group: 'Parts', noLegend: true, bleed: true, sample: PARTS, multi: false, multiWhy: 'Un champ par diagramme : pour comparer deux règles, duplique-le et change la règle.',
        haut: {def: {h: 10, az: 315, s: 'ete', sol: 'prairie', g: .3}, sols: ['prairie', 'pelouse', 'ble', 'terre', 'pierre', 'neige'], sans: ['eau', 'ec'], ratio: 1.5, encre: '#ffffff'},
        help: 'Un champ, puis un partage à chaque décès : la terre se divise d’une génération à l’autre. Les surfaces dessinées sont exactes : une part de 1/9 occupe 1/9 du champ. Change la règle d’héritage : tout change. ✓ explique en dix secondes pourquoi un enfant part à la ville · ✗ sans les actes de partage, c’est une estimation, et c’est écrit.',
        grids: [{key: 'rows', label: 'Les héritiers (un par ligne, du plus âgé au plus jeune)', cols: [C('name', 'Nom'), C('from', 'Hérite de (vide = le premier propriétaire)'), C('year', 'Année du partage (premier propriétaire : le début)'), C('area', 'Surface lue dans l’acte (ha)', 'number'), C('color', 'Couleur de sa parcelle (facultatif)', 'color')]}],
        options: [choix('regle', 'La règle d’héritage', [['', 'À parts égales : chaque enfant reçoit autant'], ['aine', 'L’aîné garde la moitié : les autres se partagent le reste'], ['seul', 'Un seul reprend tout : le champ ne bouge pas'], ['actes', 'Les vrais partages lus dans les actes']]),
            choix('champ', 'La parcelle', [['', 'Un grand champ'], ['long', 'Une longue bande'], ['el', 'Un champ en L'], ['clos', 'Un clos arrondi'], ['trace', 'Ta vraie parcelle ou ton tracé']]), mot('trace', 'Le tracé (points « x y, x y… » ou M, L, C… Z)', {when: si('champ', 'trace')}), nombre('surface', 'Surface du champ en hectares (vide = celle du tableau)'),
            choix('heritiers', 'Les héritiers', [['', 'Tous, jusqu’au dernier partage'], ['petits', 'Jusqu’aux petits-enfants'], ['enfants', 'Seulement les enfants']]), choix('cultures', 'Les cultures', [['', 'Mélangées'], ['branche', 'Une couleur par enfant du premier : on suit sa branche'], ['ble', 'Du blé partout'], ['pre', 'Des prés partout'], ['labour', 'Des labours partout']]),
            choix('etiq', 'Les étiquettes', [['', 'Sur chaque parcelle'], ['grandes', 'Seulement sur les plus grandes'], ['aucune', 'Aucune']]),
            ...avances([titre('heritage', 'L’héritage'), choix('reprend', 'Celui qui garde la terre', [['', 'L’aîné : le premier de la liste'], ['dernier', 'Le plus jeune : le dernier de la liste']], {when: si('regle', 'aine', 'seul')}), oui('partis', 'Montrer sur la route ceux qui n’ont pas de terre', true, {when: si('regle', 'seul')}),
                titre('champ', 'Le champ'), choix('haies', 'Entre deux parcelles', [['', 'Des haies'], ['murets', 'Des murets de pierre'], ['bornes', 'Des bornes et un trait'], ['trait', 'Un simple trait']]), oui('sillons', 'Les sillons', true), oui('voisins', 'Autour : les champs voisins, la route et la ferme', true),
                titre('etiquette', 'L’étiquette', {when: ecrites}), oui('lNom', 'Écrire le nom de l’héritier', true, {when: ecrites}), oui('lSurf', 'Écrire la surface', true, {when: ecrites}), oui('lDate', 'Écrire l’année du partage', false, {when: ecrites}), choix('unite', 'La surface s’écrit', [['', 'En hectares et en ares'], ['m2', 'En mètres carrés'], ['part', 'En part du champ (1/9)']], {when: s => ecrites(s) && V.vals(s).lSurf}),
                titre('bilan', 'Le bilan'), oui('total', 'Écrire le nombre de parcelles et la plus petite', true)])],
        apps: [['anc', '🌳 Un ancêtre et ses descendants : les partages estimés à chaque décès'], ['actes', '📜 Les surfaces notées dans mes actes de partage'], ['parcelle', '🗺 Ma vraie parcelle du cadastre, partagée entre les enfants']],
        time: {range: s => ext.vuHautF?.partageAnnees?.(s) || bornes(rowsOf(s, 'rows').map(r => yearOf(r.year))), at: passe},
        pieces: {fond: 'Le sol', voisins: 'Les champs voisins', route: 'La route', ferme: 'La ferme', parcelle: 'Les parcelles', haie: 'Les haies d’un partage', arbre: 'Les arbres', partis: 'Ceux qui partent', nom: 'L’étiquette d’une parcelle', bilan: 'Le bilan', regle: 'La règle et l’estimation', annee: 'L’année', temps: 'La lumière du soir et la brume', message: 'Le message'},
    };

    /* ═════════ ⛏ Les fouilles ═════════ */
    const TROUS = () => ({o: {title: T('Où en est ma recherche')}, rows: lignes(['branch', 'village', 'gen', 'year', 'deeds', 'photos', 'letters', 'proofs', 'hours', 'todo'], `MAZAUD|Ussel|4|1850-1900|41|9|6|64|30
MAZAUD|Ussel|5|1800-1850|38|2|3|47|24
MAZAUD|Meymac|7|1750-1800|27|0|1|29|21
MAZAUD|Meymac|9|1700-1750|11|0|0|9|12
LACOMBE|Meymac|4|1850-1900|36|7|2|51|18
LACOMBE|Meymac|5|1800-1850|29|1|1|33|15
LACOMBE|Ussel|7|1750-1800|9|0|0|8|9
LACOMBE|Ussel|9|1700-1750|0|0|0|0|2|Le mariage de Léonard LACOMBE
DURAND|Tulle|4|1850-1900|33|5|8|40|16
DURAND|Tulle|6|1800-1850|30|0|2|36|11
DURAND|Tulle|7|1750-1800|18|0|0|15|10
DURAND|Égletons|9|1700-1750|4|0|0|3|5
VALOMBRE|Égletons|4|1850-1900|28|3|1|30|8
VALOMBRE|Égletons|6|1800-1850|12|0|0|11|4
VALOMBRE|Égletons|7|1750-1800|0|0|0|0|1|La naissance d’Antoine VALOMBRE`)});
    const FOUILLES = {
        icon: '⛏', label: 'Les fouilles', group: 'Ma recherche', noLegend: true, bleed: true, sample: TROUS, multi: false, multiWhy: 'Un chantier par diagramme : pour comparer deux recherches, fais-en deux.',
        haut: {def: {h: 9.5, az: 315, s: 'ete', sol: 'pelouse', g: .3}, sols: ['pelouse', 'prairie', 'terre', 'sable', 'neige', 'ble'], sans: ['s', 'eau', 'ec'], ratio: 1.24, encre: '#ffffff'},
        help: 'Ta recherche en chantier : une colonne par branche, une rangée par époque, la plus ancienne en bas. Plus le trou est profond et sombre, plus tu as d’actes ; là où il reste de l’herbe, c’est là qu’il faut creuser. Un clic sur une case ouvre la recherche à faire. Un acte est un événement noté dans une fiche, une preuve est une source ou une image reliée. ✓ te dit où chercher ensuite · ✗ compte les actes, pas leur importance.',
        grids: [{key: 'rows', label: 'Ce que tu as trouvé (une ligne par branche et par époque)', cols: [C('branch', 'Branche'), C('village', 'Village'), C('gen', 'Génération', 'number'), C('year', 'Année ou époque'), C('deeds', 'Actes', 'number'), C('photos', 'Photos', 'number'), C('letters', 'Lettres', 'number'), C('proofs', 'Preuves', 'number'), C('hours', 'Heures de recherche', 'number'), C('todo', 'La recherche à faire')]}],
        options: [choix('cols', 'Une colonne', [['', 'Par branche : on voit la famille la moins connue'], ['village', 'Par village'], ['gen', 'Par génération']]), choix('rang', 'Une rangée', [['', 'Tous les cinquante ans'], ['25', 'Tous les vingt-cinq ans'], ['100', 'Tous les cent ans']]),
            choix('prof', 'Un trou est profond quand il y a beaucoup', [['', 'D’actes'], ['preuves', 'De preuves'], ['heures', 'D’heures de recherche']]), choix('objets', 'Les objets trouvés', [['', 'Actes, photos et lettres'], ['actes', 'Seulement les actes'], ['aucun', 'Aucun : seulement les trous']]), nombre('y0', 'Depuis l’année (vide = tout)'), nombre('y1', 'Jusqu’à l’année (vide = tout)'), oui('nombres', 'Écrire le nombre dans chaque trou', true),
            ...avances([titre('chantier', 'Le chantier'), mot('cats', 'Les colonnes, dans l’ordre (séparées par |)'), oui('gens', 'Les fouilleurs', true), oui('ficelles', 'Les ficelles', true), oui('outils', 'L’échelle, les seaux et le tas de terre', true),
                titre('profondeur', 'La profondeur'), nombre('maxi', 'Le trou le plus profond vaut (vide = le plus grand nombre)'), plage('creux', 'Profondeur dessinée', 40, 160, 10, 100, {unit: '%'}),
                titre('objets', 'Les objets', {when: s => !si('objets', 'aucun')(s)}), oui('oPhotos', 'Les photos', true, {when: si('objets', '')}), oui('oLettres', 'Les lettres', true, {when: si('objets', '')}), plage('taille', 'Taille des objets', 60, 160, 10, 100, {unit: '%', when: s => !si('objets', 'aucun')(s)}), oui('cailloux', 'Des cailloux et des tessons (pour le décor)', true),
                titre('fouiller', 'À fouiller'), choix('vide', 'Une case sans rien', [['', 'De l’herbe, un cadre et « à fouiller »'], ['piquets', 'De l’herbe et quatre piquets'], ['herbe', 'De l’herbe, sans rien']]), choix('absent', 'Une case sans ligne dans le tableau', [['', 'À fouiller aussi'], ['rien', 'Personne à cette époque : juste de l’herbe']], {when: s => !si('cols', 'gen')(s)}), oui('todo', 'Y écrire la recherche à faire', true, {when: si('vide', '')}), choix('clic', 'Un clic sur une case ouvre', [['', 'La recherche à faire'], ['fiche', 'La fiche de la personne'], ['non', 'Rien']])])],
        apps: [['anc', '🌳 Les quatre branches de mes grands-parents : actes, preuves et heures'], ['villages', '📍 Mes villages : là où j’ai trouvé, là où il reste à chercher'], ['gen', '🪜 Mes ancêtres, génération par génération']],
        animParams: [AVANCE('On creuse, de l’époque la plus proche à la plus ancienne')],
        pieces: {fond: 'Le terrain', chemin: 'Les passages entre les trous', trou: 'Un trou', objet: 'Les objets d’un trou', vide: 'Une case à fouiller', ficelle: 'Les ficelles', outil: 'Les outils', fouilleur: 'Les fouilleurs', colonne: 'Le nom d’une colonne', epoque: 'Une époque', nombre: 'Le nombre d’un trou', cle: 'Ce que vaut une feuille', temps: 'La lumière du soir et la brume', message: 'Le message'},
    };

    Tard.declare(LOT, {vhneige: NEIGE, vhplace: PLACE, vhport: PORT, vhpartage: PARTAGE, vhfouilles: FOUILLES});

    /* ═════════ 🛣 L'échangeur : un autre habillage du « Flux (Sankey) » ═════════ */
    const isEch = s => String(s?.o?.look || '') === 'echangeur', dansEch = l => l.map(o => ({...o, when: s => isEch(s) && (!o.when || o.when(s))}));
    const METIERS = () => ({o: {look: 'echangeur', title: T('Du métier du père à celui de l’enfant'), ecA: T('Le métier du père'), ecB: T('Le métier de l’enfant')}, rows: lignes(['from', 'to', 'value'], `Laboureurs|Laboureurs|38
Laboureurs|Ouvriers|10
Laboureurs|Cheminots|8
Laboureurs|Employés|6
Journaliers|Laboureurs|6
Journaliers|Ouvriers|19
Journaliers|Cheminots|13
Journaliers|Employés|3
Tisserands|Ouvriers|10
Tisserands|Cheminots|4
Tisserands|Employés|12
Tisserands|Maçons|2
Maçons|Cheminots|2
Maçons|Employés|3
Maçons|Maçons|12`)});
    Tard.look(LOT, 'sankey', {echangeur: {label: '🛣 Un échangeur vu d’en haut', bleed: true,
        haut: {def: {h: 10, az: 315, s: 'ete', sol: 'prairie', g: .3}, sols: ['prairie', 'pelouse', 'ble', 'terre', 'neige', 'sable'], sans: ['eau', 'ec'], ratio: 1.5, encre: '#ffffff'},
        options: dansEch([choix('ecMoment', 'Le moment', [['', 'Le jour'], ['nuit', 'La nuit, phares allumés'], ['pluie', 'Un jour de pluie'], ['nuitpluie', 'Une nuit de pluie']]),
            choix('ecCouleur', 'La couleur des voitures', [['', 'D’où elles viennent : le côté gauche'], ['arrivee', 'Où elles vont : le côté droit'], ['vraies', 'De vraies couleurs de voitures']]),
            plage('ecVit', 'Vitesse', 50, 300, 25, 100, {unit: '%'}), plage('ecTrafic', 'Nombre de voitures', 0, 200, 10, 100, {unit: '%'}), oui('ecNombres', 'Écrire combien de personnes', true), mot('ecA', 'Titre à gauche'), mot('ecB', 'Titre à droite'),
            ...avances([titre('ecRoutes', 'Les routes'), choix('ecVoie', 'Une voie de circulation', [['', 'Autant de personnes qu’il faut (c’est écrit)'], ['1', 'Une personne'], ['2', 'Deux personnes'], ['5', 'Cinq personnes'], ['10', 'Dix personnes'], ['50', 'Cinquante personnes']]), choix('ecOrdre', 'Ranger', [['', 'Pour que les routes se croisent le moins'], ['taille', 'Du plus grand au plus petit'], ['tableau', 'Dans l’ordre du tableau']]), plage('ecMax', 'Au plus, de chaque côté (le reste devient « Autres »)', 3, 14, 1, 8),
                titre('ecCirc', 'La circulation'), oui('ecCamions', 'Des camions et des autocars', true), oui('ecLignes', 'Les lignes blanches', true),
                titre('ecDec', 'Le décor'), choix('ecDecor', 'Autour des routes', [['', 'La campagne'], ['ville', 'La ville'], ['aucun', 'Seulement le sol']])])]),
        animParams: [AVANCE('La circulation s’ouvre'), {key: 'ecTour', label: 'Les voitures roulent en boucle', min: 0, max: 1, step: .01, default: 0, wrap: true}],
        pieces: {fond: 'Le sol', voisins: 'Les champs autour', maison: 'Les maisons', arbre: 'Les arbres', route: 'Une route', entree: 'Le départ et l’arrivée des routes', voiture: 'Les voitures d’une route', pluie: 'La pluie', nom: 'Un nom', nombre: 'Un nombre', titre: 'Les titres des deux côtés', voie: 'Ce que vaut une voie', temps: 'La lumière du soir et la brume', message: 'Le message'}}});
    if (KINDS.sankey) {
        // ce qui ne change rien à l'échangeur se cache tant qu'il est choisi
        KINDS.sankey.options.forEach(o => { if (!['values', 'height'].includes(o.k)) return; const w = o.when; o.when = s => !isEch(s) && (!w || w(s)); });
        const pal = KINDS.sankey.options.find(o => o.k === 'palette'), wp = pal?.when; if (pal) pal.when = s => (isEch(s) ? s.o?.ecCouleur !== 'vraies' : !wp || wp(s));
        // une vignette à part dans la galerie
        if (!Array.isArray(KINDS.sankey.presets)) KINDS.sankey.presets = [{id: 'base', label: KINDS.sankey.label, sample: KINDS.sankey.sample}]; if (!KINDS.sankey.presets.some(p => p?.id === 'echangeur')) KINDS.sankey.presets.push({id: 'echangeur', icon: '🛣', label: 'L’échangeur (du métier du père à celui de l’enfant)', sample: METIERS});
        // deux sources de plus, lues par le gros fichier ; celles d'avant restent telles quelles
        const P = KINDS.sankey.app, MES = [['hf:noms', 'Nom de la mère → nom de l’enfant'], ['hf:communes', 'Commune du parent → commune de l’enfant']];
        KINDS.sankey.app = {...(P || {}), _plus: !!P?._plus, sources: [...(P?.sources || []), ...MES], fill: async (spec, key) => {
            if (!MES.some(m => m[0] === key)) return P.fill(spec, key);
            if (!await Tard.ready({...spec, kind: 'sankey', o: {...(spec.o || {}), look: 'echangeur'}}) || !ext.vuHautF?.routes) throw new Error(T('Le dessin n’a pas pu se charger : rien n’est perdu, réessaie.'));
            return ext.vuHautF.routes(spec, key); }};
    }

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /\b(pas|traces?|empreintes?) (dans|sur) (la |le )?(neige|sable|terre)|traces? de pas|empreintes? de pas|deux traces/, kind: 'vhneige', first: true, reason: 'Une famille en traces de pas : deux traces se rejoignent, de petits pas apparaissent, une trace s’arrête.'},
        {rx: /sur (la|une) (grande )?place|\bfoule\b|(famille|personnes?|gens|ancetres) .*(ecri(t|vent|re)|forment|dessinent|marchent|se rangent)|(ecrire|former?) (un|le|mon|notre) (mot|nom) avec/, kind: 'vhplace', first: true, reason: 'Une silhouette par personne : elles marchent, écrivent ton mot ou se rangent par siècle, métier ou branche.'},
        {rx: /\bport (des|de) (departs?|emigr\w*|mes ancetres)|bateaux? par personne|(un |mes )?quais? par (branche|famille|lieu)|(partis?|departs?) (en bateau|en mer|outre mer|au loin)|\bemigrants?\b/, kind: 'vhport', first: true, reason: 'Un quai par branche, un bateau par personne ; ceux qui sont partis loin sont en mer.'},
        {rx: /(champ|terre|parcelle|ferme|domaine)s? .*(partag|divis|morcel|herit)\w*|(partag|divis|morcel)\w* .*(champ|terre|parcelle|ferme|domaine)s?\b|regles? d heritage|droit d ainesse|morcellement/, kind: 'vhpartage', first: true, reason: 'Un champ partagé à chaque décès : change la règle d’héritage, tout change.'},
        {rx: /\bechangeurs?\b|\bautoroutes?\b|voies? rapides?|\bcirculation\b|routes? (qui se croisent|vues? d (en haut|avion))/, kind: 'sankey', preset: 'echangeur', first: true, reason: 'Un échangeur vu d’en haut : une route par chemin, d’autant plus large qu’il y a du monde.'},
        {rx: /\bfouilles?\b|\bfouiller\b|chantier (de|en) .*recherches?|ou (creuser|chercher ensuite)|recherches? en chantier/, kind: 'vhfouilles', first: true, reason: 'Ta recherche en chantier : plus le trou est profond, plus tu as d’actes ; l’herbe, c’est là qu’il faut creuser.'},
    ];
    ext.diagramAssistantWords = [...WORDS, ...(ext.diagramAssistantWords || [])];
    ext.vuHautFDef = {lignes, passe, WORDS};
})();
