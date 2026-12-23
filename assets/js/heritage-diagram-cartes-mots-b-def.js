/* LCNDA — 🗺️✍ Cartes à mots, seconde moitié (cartes 7 à 14 de la maquette validée docs/design/cartes-a-mots.html) : les noms, les tableaux,
 * les réglages et les exemples (petit fichier, au démarrage). Les dessins : heritage-diagram-cartes-mots-b.js, chargé à la demande (groupe « cartes-mots-b »).
 *   cmphrase   — 🖋 une phrase qui suit la route (un trajet, une rivière, le tour d'une zone) ; ▶ une plume l'écrit ;
 *   cmbulles   — 💬 les bulles qui parlent ;  cmbonjour — 🏞 un bonjour de… (vieille carte postale à grosses lettres) ;
 *   cmlettres  — 🔠 les lettres qui épousent la zone ;  cmtrous — ✏ la carte à trous (feuille A4 et sa solution) ;  cmcommune — 🏡 ma commune, mot par mot ;
 *   et deux habillages : « Tassés dans la vraie forme d'une zone » du Nuage de mots (wordcloud), « Une image par zone » de la Carte aux drapeaux (flagmap).
 * Le moteur des mots (la plus grande taille dans une forme) : app-cartes-mots-core.js. Essai : tests/test-diagrammes-cartes-mots-b.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const TD = ext.diagramTard, H = ext.diagramLot17?.H, GC = ext.diagramCartes; if (!TD || !H || !GC || ext.cartesMotsB) return;
    const {i18n, C, clone} = H, LOT = 'cartes-mots-b';

    /* ═════════ Ce que les réglages ont en commun ═════════ */
    const HABILLAGES = [['ecole', 'Carte d’école'], ['papier', 'Papier découpé'], ['affiche', 'Affiche'], ['nuit', 'Nuit'], ['craie', 'Craie'], ['encre', 'Noir et blanc']];
    const POLICES = [['gras', 'Grasse'], ['affiche', 'Affiche'], ['etroite', 'Étroite'], ['ronde', 'Ronde'], ['livre', 'Livre'], ['italique', 'Livre penché'], ['machine', 'Machine à écrire'], ['main', 'À la main']];
    /** les huit polices de la maquette, puis toute la liste de l'app (app-fonts.js) */
    const policeChoix = d => () => { const own = POLICES.filter(p => p[0] === d).concat(POLICES.filter(p => p[0] !== d)); try { const L = root.LCNDA_FONTS?.LIST; if (Array.isArray(L)) return [...own, ...L.filter(x => Array.isArray(x) && x[0]).slice(0, 200).map(x => [String(x[0]), String(x[1])])]; } catch (_) {} return own; };
    const police = (def, k = 'pol', label = 'Police') => { const o = {k, label, type: 'select', def}; Object.defineProperty(o, 'choices', {get: policeChoix(def), enumerable: true}); return o; };
    const habillage = def => C('hab', 'Habillage', 'select', {choices: HABILLAGES, def});
    const coche = (k, label, def = true, extra = {}) => C(k, label, 'check', {def, ...extra});
    const coul = (k, label, def, extra = {}) => C(k, label, 'color', {def, ...extra});
    const regle = (k, label, min, max, def, extra = {}) => C(k, label, 'range', {min, max, def, ...extra});
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const avances = list => [ADV, ...list.map(x => { const o = {...x, when: s => !!s.o?.adv && (!x.when || x.when(s))}; const c = Object.getOwnPropertyDescriptor(x, 'choices'); if (c?.get) Object.defineProperty(o, 'choices', c); return o; })];
    /** la carte dessous : pays, découpage, cadrage, projection (les réglages communs des cartes) */
    const carte = (sauf = []) => GC.mapOpts().filter(x => !['height', 'insets', 'idf', 'parentLines', 'sea', 'seaColor', 'decoupageYear', ...sauf].includes(x.k));
    const TIRAGE = C('graine', '🎲 Autre tirage (un nombre)', 'number', {min: 1, max: 999, def: 1});
    const avance = label => [{key: 'avance', label, min: 0, max: 1, step: .01, default: 1}];

    const PAYSAGES = [['', 'Celui que l’app propose'], ['mer', 'La côte et son phare'], ['falaise', 'Des falaises'], ['bocage', 'Un bocage'], ['plaine', 'Des blés et un moulin'], ['vigne', 'Des vignes'], ['sapin', 'Des sapins'], ['mont', 'La montagne'], ['volcan', 'Des volcans'], ['lavande', 'De la lavande'], ['dune', 'Une dune et des pins'], ['chateau', 'Un château'], ['toits', 'Des toits'], ['foret', 'Des châtaigniers'], ['cypres', 'Des cyprès'], ['ile', 'Une île']];

    /* ═════════ 🖋 9. La phrase qui suit la route ═════════ */
    const LIEU = {Naves: [45.312, 1.766], Uzerche: [45.425, 1.564], Limoges: [45.834, 1.261], 'La Souterraine': [46.237, 1.487], Argenton: [46.587, 1.517], Châteauroux: [46.811, 1.692], Vierzon: [47.222, 2.069], Orléans: [47.903, 1.909], Étampes: [48.434, 2.162], Paris: [48.857, 2.352]};
    const etape = (name, date = '') => ({name, date, lat: LIEU[name][0], lon: LIEU[name][1]});
    const DORDOGNE = [2.814, 45.53, 2.74, 45.59, 2.56, 45.5, 2.5, 45.4, 2.41, 45.31, 2.21, 45.27, 2.06, 45.17, 1.938, 45.093, 1.839, 44.979, 1.7, 44.9, 1.6, 44.925, 1.477, 44.894, 1.37, 44.83, 1.25, 44.8, 1.18, 44.825, 1.06, 44.85, .95, 44.87, .89, 44.885, .737, 44.838, .6, 44.85, .483, 44.853, .35, 44.83, .217, 44.84, .08, 44.83, -.04, 44.853, -.16, 44.88, -.243, 44.915, -.4, 44.98, -.555, 45.03];
    const phraseRoute = () => ({o: {title: i18n('De Naves à Paris, à pied'), line: '', texte: i18n('Parti de Naves à pied le 2 mars 1857, arrivé à Paris le 13. J’ai pleuré à Vierzon.'), taille: 30, decal: -36, hab: 'ecole', note: i18n('Trajet approché, histoire inventée')},
        rows: [etape('Naves', i18n('2 mars')), etape('Uzerche'), etape('Limoges', i18n('4 mars')), etape('La Souterraine'), etape('Argenton'), etape('Châteauroux', i18n('8 mars')), etape('Vierzon', i18n('9 mars')), etape('Orléans', i18n('11 mars')), etape('Étampes'), etape('Paris', i18n('13 mars'))].map((r, i) => ([1, 3, 4, 8].includes(i) ? {...r, cache: '1'} : r)), pts: []});
    const phraseRiviere = () => ({o: {title: i18n('Au bord de la Dordogne'), line: 'pts', texte: i18n('Mamie lavait le linge ici, Papi pêchait là, et moi je nageais entre les deux.'), taille: 34, decal: -30, hab: 'ecole', encre: '#1d4e7a', trait: '#6fa9cf', trait_g: 'eau', note: i18n('Rivière simplifiée, histoire inventée')},
        rows: [], pts: Array.from({length: DORDOGNE.length / 2}, (_, i) => ({lat: DORDOGNE[DORDOGNE.length - 1 - 2 * i], lon: DORDOGNE[DORDOGNE.length - 2 - 2 * i]}))});
    const phraseContour = () => ({o: {title: i18n('Le tour de la Corrèze'), line: 'zone', zoneNom: 'Corrèze', texte: i18n('On a fait le tour du pays à pied, de borne en borne, on a bu à toutes les fontaines, on a compté les chiens, les chats et les cousins, et au retour la soupe était encore chaude.'), taille: 26, decal: 8, hab: 'ecole', note: i18n('Histoire inventée')},
        rows: [etape('Naves'), {name: 'Tulle', date: '', lat: 45.269, lon: 1.768}, etape('Uzerche')], pts: []});
    const LIGNE = s => s.o?.line || '';
    const rivieres = () => { const o = {k: 'riviere', label: 'La rivière', type: 'select', def: 'la Dordogne', when: s => LIGNE(s) === 'riviere'}; Object.defineProperty(o, 'choices', {enumerable: true, get: () => { const L = (ext.diagramFleuves?.ESQUISSE?.rows || []).map(r => String(r[2])); return (L.length ? L : ['la Dordogne']).slice().sort((a, b) => a.replace(/^(la|le|l’)\s*/, '').localeCompare(b.replace(/^(la|le|l’)\s*/, ''), 'fr')).map(n => [n, n]); }}); return o; };

    const DEFS = {
        cmphrase: {icon: '🖋', label: 'Une phrase qui suit la route (trajet, rivière, contour)', group: 'Cartes', sample: phraseRoute,
            presets: [{id: 'route', icon: '🖋', label: 'Une phrase qui suit la route (trajet, rivière, contour)', sample: phraseRoute}, {id: 'riviere', icon: '🎣', label: 'Une phrase au fil d’une rivière', sample: phraseRiviere}, {id: 'contour', icon: '🥾', label: 'Une phrase autour d’un département', sample: phraseContour}],
            help: 'Une histoire entière écrite le long d’un trajet, d’une rivière ou d’une frontière, lettre après lettre. On lit en voyageant ; dans les virages serrés, les lettres se serrent aussi.',
            grids: [{key: 'rows', label: 'Les étapes, dans l’ordre', cols: [C('name', 'Lieu'), C('date', 'Date (écrite sous le nom)'), C('lat', 'Latitude', 'number', {ph: '45.31'}), C('lon', 'Longitude', 'number', {ph: '1.77'}), C('color', 'Encre à partir d’ici', 'color'), C('cache', 'Nom', 'select', {choices: [['', 'Écrit'], ['1', 'Pas écrit']]})]},
                {key: 'pts', label: 'Les points de la ligne (facultatif : un tracé, une rivière, un GPS)', cols: [C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}],
            options: [C('line', 'La ligne', 'select', {choices: [['', 'Mes étapes, dans l’ordre'], ['pts', 'Les points du second tableau'], ['riviere', 'Une rivière'], ['zone', 'Le tour d’une zone (département, région, pays…)']]}),
                rivieres(), C('zoneNom', 'La zone (son nom ou son numéro)', 'text', {def: 'Corrèze', when: s => LIGNE(s) === 'zone'}),
                C('texte', 'L’histoire'), C('mode', 'Longueur', 'select', {choices: [['', 'Une fois, d’un bout à l’autre'], ['rep', 'Répétée jusqu’au bout']]}),
                regle('taille', 'Taille des lettres', 16, 60, 30), regle('decal', 'Au-dessus ou au-dessous de la ligne', -60, 50, -36), coul('encre', 'Couleur de l’encre', '#9c2f1c'), police('livre'), habillage('ecole'),
                coche('ligne', 'Garder la ligne'), coche('inverse', 'Lire la ligne dans l’autre sens', false),
                ...avances([regle('pousse', 'Lettres qui grandissent (＋) ou rapetissent (−) en route', -60, 60, 0, {unit: '%', step: 5}), coche('ruban', 'Un ruban clair sous les lettres'), coul('ruban_c', 'Couleur du ruban', '#fbf6e6', {when: s => s.o?.ruban !== false}),
                    C('trait_g', 'Dessin de la ligne', 'select', {choices: [['', 'En pointillé'], ['plein', 'Trait plein'], ['eau', 'Une rivière bleue']], when: s => s.o?.ligne !== false}), coul('trait', 'Couleur de la ligne', '#a08a6c', {when: s => s.o?.ligne !== false}), regle('trait_ep', 'Épaisseur de la ligne (0 : automatique)', 0, 40, 0, {when: s => s.o?.ligne !== false}), coche('villes', 'Écrire les étapes'), coche('dates', 'Écrire leurs dates', true, {when: s => s.o?.villes !== false}), regle('villes_t', 'Taille des noms des étapes', 16, 44, 25, {when: s => s.o?.villes !== false}),
                    coche('zones', 'Écrire les noms des zones'), coul('fond', 'Couleur du fond', '#c3dde8'), coul('terre', 'Couleur des zones', '#f4ecd8'), C('note', 'Note en bas du dessin'), ...carte()])],
            apps: [['vie', '🧭 Les lieux d’une vie, dans l’ordre des actes'], ['pere', '👨 De père en père : les lieux de naissance'], ['mere', '👩 De mère en mère : les lieux de naissance']],
            pieces: {fond: 'Le fond', pays: 'Les pays autour', zone: 'Les zones', nomzone: 'Les noms des zones', ligne: 'La ligne', ruban: 'Le ruban', phrase: 'La phrase', mot: 'Les mots', ville: 'Les étapes', plume: 'La plume', pied: 'Le bas de page'},
            multi: false, multiWhy: 'Une seule ligne, une seule histoire.', animParams: avance('La plume écrit la phrase')},
    };

    /* ═════════ 💬 12. Les bulles qui parlent ═════════ */
    const TONS = [['', 'Parle'], ['pense', 'Pense'], ['crie', 'Crie']], COIFFES = [['', 'Au choix de l’app'], ['beret', 'Un béret'], ['chignon', 'Un chignon'], ['paille', 'Un chapeau de paille'], ['casquette', 'Une casquette'], ['cheveux', 'Sans chapeau']];
    const bulles = (titre, L) => () => ({o: {title: i18n(titre), map: 'fr', level: 'reg15', hab: 'ecole', taille: 25, note: i18n('Dialogue inventé')}, rows: L.map(([zone, t, ton]) => ({zone, texte: i18n(t), ton: ton || ''}))});
    const REPAS = bulles('Le dimanche où tout le monde vient', [['Centre', 'On mange à midi !', 'crie'], ['Midi-Pyrénées', 'À midi quand ?'], ['Bretagne', 'Il fait beau, on vient à pied'], ['Basse-Normandie', 'Menteur, il pleut', 'pense'], ['Provence-Alpes-Côte d\'Azur', 'J’apporte la glace !'], ['Rhône-Alpes', 'Elle va fondre…', 'pense'], ['Limousin', 'Qui a pris le plat de Mamie ?', 'crie'], ['Auvergne', 'Pas moi', 'pense'], ['Alsace', 'Je viens avec trois manteaux'], ['Corse', 'Et nous, on compte pour du beurre ?', 'crie']]);
    const LETTRE = bulles('La lettre qui a fait le tour de la famille', [['Limousin', 'Tante Rose se marie'], ['Aquitaine', 'Tante Rose se marie ?'], ['Pays de la Loire', 'Rose se marie. Avec qui ?'], ['Île-de-France', 'Il paraît que c’est un marin'], ['Lorraine', 'Un marin, à Tulle ?', 'pense'], ['Franche-Comté', 'Un horloger, on m’a dit'], ['Languedoc-Roussillon', 'Moi je sais tout', 'pense'], ['Rhône-Alpes', 'Mais dis-le !', 'crie']]);
    DEFS.cmbulles = {icon: '💬', label: 'Les bulles qui parlent (dialogue sur une carte)', group: 'Cartes', sample: REPAS,
        presets: [{id: 'repas', icon: '💬', label: 'Les bulles qui parlent (dialogue sur une carte)', sample: REPAS}, {id: 'lettre', icon: '💌', label: 'La lettre qui a fait le tour de la famille (bulles)', sample: LETTRE}, {id: 'vide', icon: '🗨', label: 'Une carte à faire parler (une seule bulle)', sample: bulles('À toi de les faire parler', [['Limousin', 'Il y a quelqu’un ?']])}],
        help: 'Chaque zone a son personnage et sa bulle : elle parle, elle pense ou elle crie. Écris les répliques dans l’ordre : elles se posent toutes seules, sans se recouvrir.',
        grids: [{key: 'rows', label: 'Qui dit quoi, dans l’ordre', cols: [C('zone', 'Zone (« Bretagne », « 19 »)'), C('texte', 'Ce qui est dit'), C('ton', 'Façon', 'select', {choices: TONS}), C('tete', 'Personnage', 'select', {choices: COIFFES}), C('couleur', 'Couleur de la bulle', 'color'), C('dx', 'Glisser ↔ (%)', 'number', {min: -100, max: 100}), C('dy', 'Glisser ↕ (%)', 'number', {min: -100, max: 100})]}],
        options: [regle('taille', 'Taille du texte', 14, 44, 25), habillage('ecole'), police('ronde'), coul('encre', 'Couleur du trait', '#2a2019'), coche('tetes', 'Montrer les personnages'),
            ...avances([regle('tetes_t', 'Taille des personnages', 40, 250, 100, {unit: '%', step: 5, when: s => s.o?.tetes !== false}), regle('trait_ep', 'Épaisseur du trait', 1, 10, 3.6, {step: .2}), coul('bulle_parle', 'Bulle : parle', '#fffef8'), coul('bulle_pense', 'Bulle : pense', '#eef4fb'), coul('bulle_crie', 'Bulle : crie', '#ffe36b'),
                coul('fond', 'Couleur du fond', '#c3dde8'), coul('terre', 'Couleur des zones qui se taisent', '#f4ecd8'), coche('voisins', 'Montrer les pays autour', false), C('note', 'Note en bas du dessin'), ...carte()])],
        apps: [['nes', '👋 Mes ancêtres se présentent, là où ils arrivent'], ['prenoms', '🔤 Le prénom que chaque coin préférait']],
        pieces: {fond: 'Le fond', pays: 'Les pays autour', ombre: 'L’ombre', zone: 'Les zones', perso: 'Les personnages', bulle: 'Les bulles', pied: 'Le bas de page', message: 'Le message'},
        multi: false, multiWhy: 'Une seule conversation.', animParams: avance('Ils parlent tour à tour')};

    /* ═════════ 🏞 11. Un bonjour de… ═════════ */
    const PERSO = s => s.o?.relief === 'perso', DOS = s => s.o?.face === 'verso' || s.o?.face === 'deux';
    const bonjour = plus => () => ({o: {title: '', map: 'fr', level: 'dep', lieu: 'Corrèze', haut: i18n('Un bonjour de'), bas: i18n('Toute la famille {n} t’embrasse, été 1912', {n: 'MAZAUD'}), relief: 'rouge', arc: 70, ep: 26, message: i18n('Chère Marie, il fait beau, on a fait les foins et goûté les cerises. Le petit a ri toute la journée. On rentre dimanche.'), adresse: 'Mlle Marie LACOMBE / 3, rue du Puits / 87000 Limoges', cachet: i18n('12 août 1912'), ...plus}});
    DEFS.cmbonjour = {icon: '🏞', label: 'Un bonjour de… (vieille carte postale à grosses lettres)', group: 'Lieux', sample: bonjour({}),
        presets: [{id: 'recto', icon: '🏞', label: 'Un bonjour de… (vieille carte postale à grosses lettres)', sample: bonjour({})}, {id: 'dos', icon: '✉', label: 'Un bonjour de… : la carte et son dos écrit', sample: bonjour({face: 'deux', lieu: 'Finistère', relief: 'bleu', graine: 4})}],
        help: 'Le nom d’un lieu en grosses lettres remplies de paysages, comme sur les cartes postales d’autrefois. Au dos : un message, une adresse, un timbre et un cachet.',
        grids: [], options: [C('lieu', 'Le lieu (département, région, commune, pays : son nom ou son numéro)', 'text', {def: 'Corrèze'}), C('haut', 'En haut'), C('bas', 'En bas'),
            C('paysages', 'Images dans les lettres', 'select', {choices: [['', 'Un paysage par lettre'], ['meme', 'Le paysage du lieu, partout'], ...PAYSAGES.slice(1)]}), C('relief', 'Couleur du relief', 'select', {choices: [['rouge', 'Rouge'], ['bleu', 'Bleu'], ['vert', 'Vert'], ['orange', 'Orange'], ['perso', 'Mes couleurs']], def: 'rouge'}),
            coul('c_face', 'Relief, côté clair', '#b9271c', {when: PERSO}), coul('c_ombre', 'Relief, côté sombre', '#7d140f', {when: PERSO}), coul('c_texte', 'Les mots du haut', '#fff7dd', {when: PERSO}), police('gras'), regle('arc', 'Arrondi du mot', 0, 160, 70), regle('ep', 'Épaisseur du relief', 0, 50, 26), coche('maj', 'En majuscules'), coche('dentele', 'Bord dentelé'), TIRAGE,
            ...avances([C('mot', 'Un autre mot à écrire (vide : le nom du lieu)'), C('face', 'Ce qu’on voit', 'select', {choices: [['', 'La carte'], ['verso', 'Le dos'], ['deux', 'La carte et le dos']]}), C('sens', 'Sens de la carte', 'select', {choices: [['', 'En largeur'], ['haut', 'En hauteur']]}),
                C('message', 'Au dos : le message'), C('adresse', 'Au dos : l’adresse (une barre / entre deux lignes)'), C('cachet', 'Au dos : la date du cachet'), C('cachet_lieu', 'Au dos : le lieu du cachet (vide : le lieu de la carte)'), coul('encre', 'Au dos : couleur de l’encre', '#22356b'),
                coche('forme', 'Montrer la forme du lieu'), coche('rayons', 'Les rayons du soleil'), coul('ciel1', 'Ciel, en haut', '#3f9ec4'), coul('ciel2', 'Ciel, au milieu', '#f6e3b4'), coul('ciel3', 'Ciel, en bas', '#f0a458'), C('ton', 'Couleurs de la carte', 'select', {choices: [['', 'Naturelles'], ['sepia', 'Sépia'], ['nb', 'Noir et blanc'], ['cyan', 'Bleu (cyanotype)']]}),
                coul('papier', 'Couleur du carton', '#fbf4e2'), coul('table', 'Couleur de la table', '#8d7a63'), C('note', 'Note en bas du dessin'), ...carte(['frame', 'frameZone', 'view', 'context'])])],
        apps: [['dep', '🌳 Le coin d’où vient la famille'], ['com', '🏡 La commune où l’on est le plus né']],
        pieces: {fond: 'Le fond', ombre: 'L’ombre', carton: 'Le carton', ciel: 'Le ciel', rayons: 'Les rayons du soleil', zone: 'La forme du lieu', relief: 'Le relief des lettres', lisere: 'Le liseré des lettres', lettre: 'Les lettres', haut: 'Les mots du haut', bas: 'Les mots du bas', ombredos: 'L’ombre du dos', dos: 'Le dos de la carte', lignes: 'Les lignes du dos', message: 'Le message', timbre: 'Le timbre', adresse: 'L’adresse', cachet: 'Le cachet de la poste', pied: 'Le bas de page'},
        multi: false, multiWhy: 'Une carte postale, un lieu.', animParams: [...avance('Les lettres se posent une à une'), {key: 'tourne', label: 'La carte se retourne', min: 0, max: 1, step: .01, default: 0}]};

    TD.declare(LOT, Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, {noLegend: true, resolve: GC.resolve, ...d}])));

    /* ═════════ 🖼 10. Une image par zone : un habillage de la Carte aux drapeaux (flagmap) ═════════ */
    const siImage = x => ({...x, when: s => s.o?.look === 'image' && (!x.when || x.when(s))}), siPhotos = list => list.map(x => { const o = siImage(x), c = Object.getOwnPropertyDescriptor(x, 'choices'); if (c?.get) Object.defineProperty(o, 'choices', c); return o; });
    TD.look(LOT, 'flagmap', {image: {label: '🏞 Une image par zone (paysages dessinés ou mes photos)', pieces: {fond: 'Le fond', ombre: 'L’ombre', socle: 'Le bord blanc', image: 'Les images', bord: 'Les limites', nom: 'Les noms', pied: 'Le bas de page', message: 'Le message'},
        options: siPhotos([C('img_ton', 'Couleurs des images', 'select', {choices: [['', 'Naturelles'], ['sepia', 'Sépia'], ['nb', 'Noir et blanc'], ['cyan', 'Bleu (cyanotype)']]}), coche('img_une', 'Une seule image sur toute la carte', false), C('img_seule', 'Cette image', 'select', {choices: PAYSAGES.slice(1), def: 'foret', when: s => s.o?.img_une === true}),
            coche('img_noms', 'Écrire les noms des zones'), regle('img_bord', 'Largeur du bord', 0, 16, 6), coul('img_bordc', 'Couleur du bord', '#fffdf6'), coul('img_fond', 'Couleur derrière la carte', '#39505c'),
            C('img_tirage', '🎲 Autre tirage (un nombre)', 'number', {min: 1, max: 999, def: 1}), coche('img_seules', 'Seulement les zones de mon tableau d’images', false), regle('img_nomt', 'Taille des noms', 10, 60, 30, {when: s => s.o?.img_noms !== false}), coul('img_nomc', 'Couleur des noms', '#ffffff', {when: s => s.o?.img_noms !== false}), police('gras', 'img_pol', 'Police des noms')])}});
    const FL = ext.diagramRender.KINDS.flagmap;
    if (FL) {
        FL.grids = [...(FL.grids || []), {key: 'images', label: '🏞 Habillage « Une image par zone » : un paysage ou une photo par zone', cols: [C('zone', 'Zone (« Bretagne », « 19 »)'), C('paysage', 'Paysage', 'select', {choices: PAYSAGES}), C('photo', 'Ma photo'), C('zoom', 'Grossir la photo (%)', 'number', {min: 100, max: 400, ph: '100'}), C('dx', 'Glisser ↔ (%)', 'number', {min: -100, max: 100}), C('dy', 'Glisser ↕ (%)', 'number', {min: -100, max: 100})]}];
        const mienne = {id: 'cm-image', icon: '🏞', label: 'Une image par zone (paysages ou photos)', sample: () => ({o: {title: i18n('La France en paysages'), look: 'image', map: 'fr', level: 'reg15', mode: 'hand'}, rows: [], hand: [], images: [{zone: 'Limousin', paysage: 'foret', photo: ''}, {zone: 'Bretagne', paysage: 'mer', photo: ''}]})};
        FL.presets = [...(FL.presets || [{id: 'base', icon: FL.icon, label: FL.label, sample: FL.sample}]), mienne];
        if (Array.isArray(FL.animParams)) FL.animParams.push({key: 'avance', label: 'Les images arrivent une à une', min: 0, max: 1, step: .01, default: 1});
        const avant = FL.dataPane; FL.dataPane = (pane, api) => { try { avant?.(pane, api); } catch (e) { console.error(e); } photos(pane, api); };
    }
    /** la colonne « Ma photo » : 📷 choisir une photo de l'ordinateur (réduite à 900 points, gardée dans le diagramme), ✕ l'enlever */
    function photos(pane, api) {
        const {esc} = H, spec = api.spec(), gi = (ext.diagramRender.KINDS[spec?.kind]?.grids || []).findIndex(g => g.key === 'images'); if (gi < 0) return;
        pane.querySelectorAll(`input[data-g="${gi}"][data-k="zone"]`).forEach(i => GC.zoneField?.(i, {spec: () => api.spec(), here: true}));
        pane.querySelectorAll(`input[data-g="${gi}"][data-k="photo"]`).forEach(inp => {
            if (inp.dataset.cmPhoto) return; inp.dataset.cmPhoto = '1'; inp.type = 'hidden'; const cell = document.createElement('span'), row = () => api.spec()?.images?.[Number(inp.dataset.r)];
            const poser = v => { inp.value = v; const r = row(); if (r) r.photo = v; voir(); api.changed(); }, voir = () => { const v = inp.value; cell.innerHTML = `${/^data:image\/(png|jpeg|webp|gif);base64,/.test(v) ? `<img src="${esc(v)}" alt="" height="28"> ` : ''}<label class="button small secondary">📷 ${esc(i18n(v ? 'Changer' : 'Choisir une photo'))}<input type="file" accept="image/*" hidden></label>${v ? ` <button type="button" class="button small secondary" data-cm-x aria-label="${esc(i18n('Enlever la photo'))}">✕</button>` : ''}`; };
            inp.after(cell); voir();
            cell.addEventListener('click', e => { if (e.target.closest('[data-cm-x]')) { const old = inp.value; poser(''); root.LCNDA_APP?.undoToast?.(i18n('Photo enlevée.'), {icon: '📷', undo: () => poser(old)}); } });
            cell.addEventListener('change', async e => { const f = e.target.files?.[0]; if (!f) return; try { const u = URL.createObjectURL(f), im = new Image(); im.src = u; await im.decode(); let v = ''; for (const [max, q] of [[900, .84], [700, .78], [480, .72]]) { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); v = cv.toDataURL('image/jpeg', q); if (v.length < 420000) break; } URL.revokeObjectURL(u); poser(v); } catch (_) { root.LCNDA_APP?.toast?.(i18n('Cette image ne peut pas être utilisée.'), 'error'); } });
        });
    }

    /* ═════════ 💬 « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /carte postale|cartes postales|bonjour de|grosses lettres|souvenir de vacances/, kind: 'cmbonjour', first: true, reason: 'Le nom d’un lieu en grosses lettres remplies de paysages, avec le dos à écrire.'},
        {rx: /bulle|dialogue|conversation|faire parler|se parlent|qui parle/, kind: 'cmbulles', first: true, reason: 'Des personnages qui parlent, chacun depuis sa zone sur la carte.'},
        {rx: /(phrase|histoire|texte|recit) (qui suit|le long|autour|au fil)|le long (d|de l|du) ?(une |un |la |le )?(route|riviere|chemin|trajet|frontiere)|ecrire .*(le long|sur la route)/, kind: 'cmphrase', first: true, reason: 'Une histoire écrite le long d’un trajet, d’une rivière ou d’un contour.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.cartesMotsB = {LOT, KINDS: Object.keys(DEFS), HABILLAGES, POLICES, WORDS};
})();
