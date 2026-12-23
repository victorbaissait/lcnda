/* LCNDA — 📊 Diagrammes étonnants, lot b : des objets (la déclaration ; les dessins sont dans heritage-diagram-etonnants-b.js, chargé à la demande).
 *   🕯 lifespans  + habillage « bougies » — Barres de durée de vie : une bougie par personne ; l'année les allume, les fait fondre, les éteint ;
 *   🃏 etchateau  — le château de cartes : on retire un lien, on voit ce qui tomberait (les parents sont en bas) ;
 *   ⚖ n1compare  + habillage « balance » — Comparer deux familles : de vrais poids dont la somme donne le nombre ;
 *   🫙 shapefall  + habillage « bocaux »  — Forme et chute : une bille par personne, un bocal par case ;
 *   💿 etdisque   — une vie en 33 tours : le sillon est le temps, les plages sont les périodes.
 * Sans « Habillage », les trois sortes qui existaient se dessinent comme avant, à l'octet près.
 * À charger après heritage-diagram-tard.js, -manquants.js, -nouveaux1.js et -tableau.js. Essai : tests/test-diagrammes-etonnants-b.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const TD = ext.diagramTard, H = ext.diagramLot17?.H, R = ext.diagramRender; if (!TD || !H || !R?.KINDS || R.KINDS.etchateau) return;
    const {i18n, C, esc, num, clamp, rowsOf, str, PALETTE_OPT} = H, K = R.KINDS, G = 'etonnants-b', ok = Number.isFinite;
    const clone = v => JSON.parse(JSON.stringify(v ?? null)), A = () => root.LCNDA_APP;
    const ro = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains?.('is-kiosk') || root.document?.documentElement?.classList?.contains?.('base-readonly'));
    /** des lignes écrites court : « a|b|c » */
    const obj = (cols, t) => t.split('\n').map(l => { const v = l.split('|'); return Object.fromEntries(cols.map((c, i) => [c, v[i] || ''])); });
    /** ✓ / ✗ sous un choix */
    const PM = (k, plus, moins, when) => C(k, '', 'html', {src: false, ...(when ? {when} : {}), html: () => `<small class="ui-hint">✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(moins))}</small>`});
    /** les réglages avancés : une case, puis le reste ; when : cet habillage seulement */
    const adv = (when, list) => [C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false, ...(when ? {when} : {})}), ...list.map(o => ({...o, when: s => !!s?.o?.adv && (!when || when(s)) && (!o.when || o.when(s))}))];
    const seul = (when, list) => list.map(o => ({...o, when: s => when(s) && (!o.when || o.when(s))}));
    const lk = v => s => s?.o?.look === v, isBg = lk('bougies'), isBl = lk('balance'), isBx = lk('bocaux');
    const yearIn = v => { const m = String(v ?? '').match(/-?\d{3,4}/); return m ? Number(m[0]) : NaN; };

    /* ═════════ Les exemples (familles inventées) ═════════ */
    const vies = () => obj(['name', 'from', 'to', 'group'], 'Pierre MAZAUD|1746|1817|MAZAUD\nJean MAZAUD|1778|1846|MAZAUD\nMarie LACOMBE|1784|1869|LACOMBE\nLéonard MAZAUD|1811|1814|MAZAUD\nAntoine MAZAUD|1813|1887|MAZAUD\nCatherine DURAND|1820|1902|DURAND\nLouis MAZAUD|1845|1916|MAZAUD\nJeanne MAZAUD|1874|1951|MAZAUD');
    const sampleBougies = () => ({o: {look: 'bougies', title: i18n('Ceux qui ont vécu en même temps'), sort: 'birth', bgYear: '1852'}, rows: vies()});
    const sampleBalance = () => ({o: {look: 'balance', title: i18n('Deux branches sur la balance'), nameA: 'MAZAUD', nameB: 'LACOMBE'}, rows: [['Ancêtres connus', '', 87, 64], ['Actes trouvés', '', 142, 96], ['Villages différents', '', 23, 41], ['Âge moyen au décès', 'ans', 58, 62]]
        .map(([label, unit, a, b]) => ({label: i18n(label), unit: i18n(unit), kind: 'num', a: String(a), na: '', b: String(b), nb: ''}))});
    const sampleBocaux = () => {
        const F = 'Jean Marie Pierre Anne Antoine Jeanne Louis Catherine Joseph Louise Paul Marguerite Léonard Françoise'.split(' '), S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], cats = [['Cultivateurs', 34], ['Maçons', 22], ['Tisserands', 14], ['Servantes', 11], ['Soldats', 7]], rows = [];
        cats.forEach(([, n], c) => { for (let i = 0; i < n; i++) { const k = rows.length, g = (k * 7 + c * 3) % 17; rows.push({label: `${F[(k * 5 + c) % F.length]} ${S[g < 10 ? k % 2 : 2 + k % 2]}`, year: String(1640 + (k * 37) % 270), cat: String(c), hit: g < 10 ? 'oui' : ''}); } });
        return {o: {look: 'bocaux', title: i18n('Les métiers de mes ancêtres'), cats: cats.map(([n]) => i18n(n)).join('|'), bxHit: i18n('Côté père'), bxNo: i18n('Côté mère')}, rows};
    };
    const PREUVE = '2,3,4,5,6,7,8,9,10,12,14,15,16,17,20,21,24,28,31,19'.split(',').map(Number);
    const sampleChateau = () => {
        const N = 'Louis MAZAUD|Jeanne DURAND|Antoine MAZAUD|Marie LACOMBE|Paul DURAND|Rose VALOMBRE|Jean MAZAUD|Anne SERVE|Pierre LACOMBE|Louise BORIE|Joseph DURAND|Catherine FAURE|Léon VALOMBRE|Emma ROCHE|Pierre MAZAUD|Françoise BRUN|Léonard SERVE|Marguerite PRAT|Étienne LACOMBE|Thérèse VIDAL|Guillaume BORIE|Jacquette SOL|Martin DURAND|Suzanne GRANGE|Blaise FAURE|Toinette COMBE|Simon VALOMBRE|Élise MARTY|Gabriel ROCHE|Agathe LAVAL'.split('|');
        return {o: {title: i18n('Et si ce lien était faux ?'), cut: '5'}, rows: N.map((name, i) => ({sosa: String(i + 2), name, proofs: PREUVE.includes(i + 2) ? String(1 + (i * 5) % 3) : '0', dna: [2, 3, 4, 6, 12].includes(i + 2) ? 'oui' : ''}))};
    };
    const sampleDisque = () => ({o: {title: i18n('Une vie en 33 tours'), name: 'Jeanne MAZAUD', at: '1903'}, rows: obj(['from', 'label', 'place'], '1874|Enfance|Ussel\n1887|Servante|Tulle\n1897|Mariée, rue des Portes|Tulle\n1914|L’épicerie|Figeac\n1930|Veuve|Figeac\n1940|Chez sa fille|Paris\n1951||').map(r => ({...r, label: r.label && i18n(r.label)}))});

    /* ═════════ 🃏 Le château de cartes, 💿 Une vie en 33 tours : les deux sortes nouvelles ═════════ */
    /** les liens à retirer, étage par étage (la liste vient du tableau) */
    const liens = spec => {
        const top = 2 ** (clamp(Math.round(num(spec?.o?.floors)) || 4, 3, 6) + 1) - 1, by = new Map(rowsOf(spec || {}, 'rows', 400).map(r => [Math.round(num(r.sosa)), str(r.name, 60)]).filter(([n, s]) => n >= 2 && n <= top && s));
        const T = ['Tes parents', 'Tes grands-parents', 'Tes arrière-grands-parents'], out = [['', [['', i18n('Aucun : le château debout')]]]];
        for (let f = 1; 2 ** f <= top; f++) { const l = []; for (let n = 2 ** f; n < 2 ** (f + 1); n++) if (by.has(n)) l.push([String(n), `${n} · ${by.get(n)}`]); if (l.length) out.push([f <= 3 ? i18n(T[f - 1]) : i18n('Génération {n}', {n: String(f + 1)}), l]); }
        return out;
    };
    const COLS_OUI = {choices: [['', '—'], ['oui', 'Oui']]};
    TD.declare(G, {
        etchateau: {icon: '🃏', label: 'Le château de cartes', group: 'Généalogie', sample: sampleChateau, noLegend: true,
            help: 'Une carte par ancêtre, un étage par génération. Tes parents sont en bas, exprès : tout repose sur eux. Une carte sans preuve est transparente. Choisis un lien et retire-le : tu vois toutes les cartes qui tomberaient, donc le lien à vérifier en premier.',
            grids: [{key: 'rows', label: 'Les ancêtres', cols: [C('sosa', 'Numéro Sosa', 'number'), C('name', 'Nom complet'), C('proofs', 'Sources (combien)', 'number'), C('dna', 'ADN qui concorde', 'select', COLS_OUI)]}],
            options: [C('cut', 'Le lien à retirer (ou touche une carte)', 'select', {search: true, groups: liens}), PM('cutPm', 'montre quel lien vérifier en premier : celui qui fait tomber le plus de cartes', 'il ne dit pas que le lien est faux : il montre ce qui en dépend'),
                C('floors', 'Étages', 'range', {min: 3, max: 6, step: 1, def: 4}), PM('floorsPm', '3 ou 4 étages : on lit chaque carte', 'à partir du 5e étage, les cartes sont minuscules : montre plutôt une branche (réglages avancés)'),
                C('need', 'Ce qui compte comme preuve', 'select', {choices: [['', 'Un acte (une source)'], ['2', 'Deux sources'], ['dna', 'Un ADN qui concorde']]}),
                C('style', 'Dessin des cartes', 'select', {choices: [['', 'Cartes à jouer'], ['color', 'Cartons de couleur']]}),
                C('back', 'Dos des cartes', 'color', {def: '#8f2433'}), C('wall', 'Couleur du mur', 'color', {def: '#35566a'}),
                ...adv(null, [C('stay', 'Quand un lien est retiré', 'select', {choices: [['', 'Les cartes tombent'], ['show', 'Elles restent debout, entourées de rouge']]}), C('view', 'Montrer seulement la branche de (numéro Sosa)', 'number', {min: 1, max: 63}),
                    C('lean', 'Les cartes', 'select', {choices: [['', 'Penchées, en tente'], ['straight', 'Droites, en tables']]}), C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une par grand-parent'], ['side', 'Une par côté (père, mère)'], ['proof', 'Selon la solidité de la preuve']]}),
                    C('tSosa', 'Écrire le numéro Sosa', 'check', {def: true}), C('tName', 'Écrire les noms', 'check', {def: true}), C('tWeak', 'Un « ? » sur les cartes sans preuve', 'check', {def: true}), C('tGen', 'Écrire les générations', 'check', {def: true}),
                    C('table', 'Couleur de la table', 'color', {def: '#8a5a33'}), C('lamp', 'La lumière de la lampe', 'check', {def: true}), C('shadow', 'Les ombres', 'check', {def: true})])],
            pieces: {fond: 'Le mur', lampe: 'La lumière', table: 'La table', etage: 'Les noms des étages', socle: 'Les plateaux', ombre: 'Les ombres', carte: 'Les cartes', numero: 'Les numéros', nom: 'Les noms', doute: 'Les « ? »', contour: 'Le contour du lien retiré', message: 'Le message d’aide'},
            animParams: [{key: 'avance', label: 'Le château : il se monte, ou il tombe si un lien est retiré', min: 0, max: 1, step: .01, default: 1}],
            multi: false, multiWhy: 'Une carte = un ancêtre et la preuve de son lien : pas une série de chiffres à laquelle ajouter une autre donnée. Pour comparer deux personnes, fais deux châteaux.',
            apps: [['tree', '🌳 Mes ancêtres et leurs sources'], ['pere', '👨 Du côté de mon père'], ['mere', '👩 Du côté de ma mère'], ['fort', '🃏 Mes ancêtres : retirer le lien le plus risqué']]},
        etdisque: {icon: '💿', label: 'Une vie en 33 tours', group: 'Frises', sample: sampleDisque, noLegend: true,
            help: 'Un disque raconte une vie. Le sillon est le temps : la naissance au bord, le décès près du centre. Chaque plage est une période, large selon sa durée. Lance la lecture : le bras avance avec les années. « Cernes d’arbre d’une vie » compte les années ; ici, tu lis les périodes.',
            grids: [{key: 'rows', label: 'Les périodes (une année seule, à la fin = le décès)', cols: [C('from', 'Année du début'), C('label', 'Titre'), C('place', 'Lieu'), C('face', 'Face du disque', 'select', {choices: [['', 'A'], ['B', 'B']]})]}],
            options: [C('name', 'Nom sur l’étiquette'), C('at', 'Année sous le bras (vide : le milieu de la vie)', 'number'), C('c1', 'Couleur de l’étiquette', 'color', {def: '#c8452c'}), C('c2', 'Couleur du disque', 'color', {def: '#16161a'}),
                C('deck', 'Le tourne-disque', 'select', {choices: [['', 'Noyer'], ['white', 'Laque blanche'], ['metal', 'Métal gris']]}), PM('deckPm', 'un beau portrait, à offrir ou à encadrer', 'une période de moins de 5 ans est trop fine pour son titre : il s’écrit sous le disque'),
                ...adv(null, [C('rpm', 'Le disque', 'select', {choices: [['', '33 tours'], ['45', '45 tours (grand trou)']]}), C('face', 'Face montrée', 'select', {choices: [['', 'A'], ['B', 'B (deuxième époux, ou deuxième moitié de la vie)']]}), C('nameB', 'Nom sur la face B', 'text', {when: s => s?.o?.face === 'B'}),
                    C('sleeve', 'La pochette, à côté', 'select', {choices: [['', 'Sans pochette'], ['photo', 'Pochette avec une image'], ['list', 'Verso, avec la liste des plages']]}), C('c3', 'Couleur de la pochette', 'color', {def: '#e7d3a6', when: s => !!s?.o?.sleeve}),
                    C('clear', 'Disque transparent', 'check'), C('titles', 'Écrire les titres sur les plages', 'check', {def: true}), C('dates', 'Écrire les années', 'check', {def: true}), C('places', 'Écrire les lieux', 'check', {def: true}),
                    C('shine', 'Les reflets', 'check', {def: true}), C('counter', 'Le compteur (année et âge)', 'check', {def: true}), C('turns', 'Tours par an pendant la lecture', 'range', {min: 0, max: 1, step: .05, def: .15})])],
            pieces: {fond: 'Le tourne-disque', ombre: 'L’ombre', plateau: 'Le plateau tournant', disque: 'Le disque', plage: 'Les plages', titre: 'Les titres des plages', annees: 'Les années', etiquette: 'L’étiquette du milieu', nom: 'Le nom et les dates', axe: 'L’axe', reflet: 'Les reflets', bras: 'Le bras', tete: 'La tête de lecture', compteur: 'Le compteur', bouton: 'Le bouton de marche', pochette: 'La pochette', image: 'L’image de la pochette', liste: 'La liste des plages', message: 'Le message d’aide'},
            time: {continu: true, range: spec => { const y = rowsOf(spec, 'rows', 60).filter(r => (spec?.o?.face === 'B') === /^b$/i.test(str(r.face, 3))).map(r => yearIn(r.from)).filter(ok); return y.length ? [Math.min(...y), Math.max(...y)] : [NaN, NaN]; }, at: (spec, y) => { spec.o = {...(spec.o || {}), __an: y}; return spec; }},
            multi: false, multiWhy: 'Un disque raconte une seule vie : pour deux époux, mets le deuxième sur la face B, ou fais deux disques.',
            apps: [['rich', '🌳 L’ancêtre dont la vie est la mieux connue'], ['long', '🕯 L’ancêtre qui a vécu le plus longtemps'], ['start', '👤 Ma personne de départ (décédée)'], ['name', '✎ La personne écrite sur l’étiquette'], ['couple', '💍 Deux époux : face A et face B']]},
    });

    /* ═════════ Les trois habillages ═════════ */
    const LIGNES = spec => [['', rowsOf(spec || {}, 'rows', 40).filter(r => str(r.label, 80) && r.kind !== 'text' && (ok(num(r.a)) || ok(num(r.b)))).map(r => [str(r.label, 80), str(r.label, 80)])]];
    TD.look(G, 'lifespans', {bougies: {label: '🕯 Des bougies',
        options: [...seul(isBg, [PM('bgPm', 'on voit d’un coup qui a vécu en même temps que qui', 'au-delà de 25 personnes, les bougies deviennent fines : une étagère par groupe (réglages avancés)'), C('bgYear', 'Année montrée (vide : celle où il y en a le plus d’allumées)', 'number'), C('bgWax', 'Couleur de la cire', 'color', {def: '#f3e6c8', when: s => s.o?.bgColor !== 'group'}), C('bgWall', 'Couleur du mur', 'color', {def: '#33404d'}),
            C('bgMarks', 'Un trait tous les 10 ans sur la cire', 'check', {def: true}), C('bgGhost', 'La cire déjà fondue, en pointillé', 'check', {def: true})]),
        ...adv(isBg, [C('bgShape', 'Forme des bougies', 'select', {choices: [['', 'Classiques'], ['thin', 'Fines'], ['thick', 'Épaisses'], ['flat', 'Petites et plates']]}), C('bgHolder', 'Bougeoirs', 'select', {choices: [['', 'Une soucoupe en laiton'], ['stick', 'Un bougeoir à anse'], ['none', 'Sans bougeoir']]}), C('bgDrips', 'Les coulures de cire', 'check', {def: true}),
            C('bgRows', 'Étagères', 'select', {choices: [['', 'Autant qu’il en faut'], ['one', 'Une seule'], ['group', 'Une par groupe']]}), C('bgTall', 'Hauteur des bougies', 'range', {min: 40, max: 160, step: 10, def: 100, unit: '%'}), C('bgColor', 'Couleur des bougies', 'select', {choices: [['', 'La même pour toutes'], ['group', 'Une par groupe']]}), C('bgFlame', 'Couleur des flammes', 'color', {def: '#ff8d22'}),
            C('bgText', 'Sur la plaque', 'select', {choices: [['', 'Le prénom et le nom'], ['first', 'Le prénom'], ['none', 'Pas de nom']]}), C('bgDates', 'Les années de vie', 'check', {def: true}), C('bgAge', 'L’âge au-dessus de la flamme', 'check'),
            C('bgScene', 'Le fond', 'select', {choices: [['', 'Un mur'], ['window', 'Une fenêtre, la nuit'], ['plain', 'Un fond uni']]}), C('bgRoom', 'La pièce s’éclaire avec le nombre de vivants', 'check', {def: true}), C('bgSmoke', 'La fumée quand une bougie vient de s’éteindre', 'check', {def: true})])],
        pieces: {fond: 'Le fond', fenetre: 'La fenêtre', lumiere: 'La lumière de la pièce', etagere: 'Les étagères', groupe: 'Les noms des groupes', lueur: 'Les lueurs', personne: 'Une bougie entière (par personne)', bougie: 'La cire', flamme: 'Les flammes', fumee: 'Les fumées', fondu: 'La cire fondue (pointillé)', bougeoir: 'Les bougeoirs', plaque: 'Les plaques gravées', age: 'Les âges', annee: 'L’année', compte: 'Combien sont allumées', message: 'Le message d’aide'}}});
    TD.look(G, 'n1compare', {balance: {label: '⚖ Une balance à deux plateaux',
        options: [...seul(isBl, [C('blRow', 'Ce que l’on compare', 'select', {groups: LIGNES}), PM('blPm', 'une comparaison que tout le monde comprend sans lire d’axe', 'une seule chose à la fois ; pour davantage, garde les colonnes (« Comme avant »)'), C('blMetal', 'Couleur du métal', 'color', {def: '#cfa244'}), C('blWall', 'Couleur du mur', 'color', {def: '#b9c7bd'})]),
        ...adv(isBl, [C('blForm', 'La balance', 'select', {choices: [['', 'À colonne, plateaux suspendus'], ['kitchen', 'De cuisine, plateaux posés']]}), C('blWeights', 'Les poids', 'select', {choices: [['', 'À bouton'], ['round', 'Ronds et plats'], ['people', 'Des petits personnages']]}),
            C('blWood', 'Bois du socle', 'color', {def: '#6d4424'}), C('blPlate', 'Couleur des plaques', 'color', {def: '#fffaf0'}), C('blFont', 'L’écriture', 'select', {choices: [['', 'Ancienne'], ['sans', 'Simple']]}),
            C('blScene', 'Le fond', 'select', {choices: [['', 'Un mur lambrissé'], ['shop', 'Une épicerie'], ['desk', 'Un bureau'], ['plain', 'Un fond uni']]}), C('blShadow', 'L’ombre sur le mur', 'check', {def: true}), C('blNums', 'Les nombres sur les plaques', 'check', {def: true}), C('blMarks', 'Le chiffre sur chaque poids', 'check', {def: true}),
            C('blSay', 'La phrase de résultat', 'check', {def: true}), C('blSwing', 'Balancement', 'range', {min: 0, max: 100, step: 5, def: 50, unit: '%'})])],
        pieces: {fond: 'Le mur', decor: 'Le décor', table: 'La table', ombre: 'L’ombre', socle: 'Le socle en bois', colonne: 'La colonne de la balance', cadran: 'Le cadran', aiguille: 'L’aiguille', fleau: 'Le fléau', chaine: 'Les chaînes', plateau: 'Les plateaux', poids: 'Les poids', bord: 'Les bords des plateaux', plaque: 'Les plaques gravées', phrase: 'La phrase de résultat', message: 'Le message d’aide'}}});
    const cats = C('cats', 'Noms des bocaux, dans l’ordre (séparés par |)', 'text', {when: s => isBx(s) && !!s.o?.adv && !s.o?.bxBy});
    TD.look(G, 'shapefall', {bocaux: {label: '🫙 Des bocaux de billes',
        options: [...seul(isBx, [C('bxBy', 'Un bocal par', 'select', {choices: [['', 'Case du tableau'], ['century', 'Siècle'], ['decade', 'Décennie']]}), PM('bxPm', 'on compte vraiment les gens, un par un', 'deux bocaux presque pleins sont difficiles à départager à l’œil : le nombre reste écrit'),
            C('bxColorBy', 'La couleur des billes', 'select', {choices: [['', 'Allumée ou non (deux couleurs)'], ['century', 'Une par siècle'], ['jar', 'Une par bocal'], ['tint', 'Selon la colonne « Couleur selon »']]}),
            C('bxC1', 'Billes allumées', 'color', {def: '#d4532b', when: s => !s.o?.bxColorBy}), C('bxHit', 'Ce que veut dire cette couleur', 'text', {when: s => !s.o?.bxColorBy}), C('bxC2', 'Les autres billes', 'color', {def: '#1f7f8c', when: s => !s.o?.bxColorBy}), C('bxNo', 'Ce que veut dire l’autre couleur', 'text', {when: s => !s.o?.bxColorBy}), C('bxWall', 'Couleur du mur', 'color', {def: '#e3dccb'})])],
        pieces: {fond: 'Le mur', decor: 'Le décor', etagere: 'L’étagère', ombre: 'Les ombres', bocal: 'Les bocaux', bille: 'Les billes du bocal', bouchon: 'Les bouchons', etiquette: 'Les étiquettes', reflet: 'Les reflets', annee: 'L’année', message: 'Le message d’aide'}}});
    if (K.shapefall) { const L = K.shapefall.options; // sa case « Réglages avancés » existait déjà : les nôtres s'y ajoutent
        L.push(cats, ...adv(isBx, [C('bxShape', 'Forme des bocaux', 'select', {choices: [['', 'Bocaux droits'], ['round', 'Bocaux ronds'], ['box', 'Boîtes carrées'], ['tube', 'Éprouvettes']]}), C('bxItem', 'Dedans', 'select', {choices: [['', 'Des billes'], ['button', 'Des boutons'], ['candy', 'Des bonbons']]}), C('bxGlass', 'Teinte du verre', 'color', {def: '#dcefee'}), C('bxLid', 'Les bouchons', 'check', {def: true}),
            C('bxLabel', 'Étiquettes', 'select', {choices: [['', 'Écrites à la main'], ['print', 'Imprimées'], ['none', 'Sans étiquette']]}), C('bxNum', 'Sous le nom', 'select', {choices: [['', 'Le nombre'], ['pct', 'Le pourcentage'], ['both', 'Le nombre et le pourcentage'], ['none', 'Rien']]}), C('bxUnit', 'Une bille = combien de personnes (vide : tout seul)', 'number', {min: 1, max: 1000}),
            C('bxScene', 'Le fond', 'select', {choices: [['', 'Une étagère'], ['kitchen', 'Une cuisine'], ['shop', 'Un atelier'], ['plain', 'Un fond uni']]}), C('bxMove', 'Le mouvement', 'select', {choices: [['', 'Les billes tombent dans les bocaux'], ['jump', 'Elles sautent depuis l’autre rangement'], ['year', 'Elles arrivent année après année']]}),
            C('bxFrom', 'L’autre rangement', 'select', {choices: [['century', 'Siècle'], ['decade', 'Décennie'], ['', 'Case du tableau']], def: 'century', when: s => s.o?.bxMove === 'jump'})]).slice(1));
        const pal = L.find(o => o.k === 'palette'), w = pal?.when; if (pal) pal.when = s => (isBx(s) ? !!s.o?.bxColorBy : !w || w(s));
        const g = K.shapefall.grids?.[0]?.cols; if (g && !g.some(c => c.k === 'tint')) g.push(C('tint', 'Couleur selon', 'text', {when: s => isBx(s) && s.o?.bxColorBy === 'tint'})); }
    /** un réglage qui ne change rien à l'habillage se cache tant qu'il est choisi */
    const NOP = {lifespans: [isBg, 'colorBy barColor openEnd marks ages namesInside radius rowHeight height'], shapefall: [isBx, 'panels panelsPc shape shapePc path bright brightPc brightCat brightYear catsPc brightColor paleColor']};
    Object.entries(NOP).forEach(([k, [is, list]]) => (K[k]?.options || []).forEach(o => { if (o === cats || !(list + (k === 'shapefall' ? ' cats' : '')).split(' ').includes(o.k)) return; const w = o.when; o.when = s => !is(s) && (!w || w(s)); }));
    if (K.lifespans) { const p = K.lifespans.options.find(o => o.k === 'palette'), w = p?.when; if (p) p.when = s => (isBg(s) ? s.o?.bgColor === 'group' : !w || w(s)); }
    // une tuile à part dans la galerie, et des mots dans l'assistant
    const tuile = (k, id, icon, label, sample) => { const d = K[k]; if (!d) return; if (!Array.isArray(d.presets)) d.presets = [{id: 'base', label: d.label, sample: d.sample}]; if (!d.presets.some(p => p?.id === id)) d.presets.push({id, icon, label, sample}); };
    tuile('lifespans', 'bougies', '🕯', 'Les bougies (qui vivait cette année-là)', sampleBougies); tuile('n1compare', 'balance', '⚖', 'La balance à deux plateaux', sampleBalance); tuile('shapefall', 'bocaux', '🫙', 'Les bocaux de billes', sampleBocaux);

    /* ═════════ Le mouvement ═════════ */
    // les bougies : l'année lue par ▶ allume et fait fondre ; les autres habillages gardent leur lecture d'avant (orRows)
    if (K.lifespans && !K.lifespans.time) K.lifespans.time = {orRows: true, continu: true, range: s => { if (!isBg(s)) return null; const l = rowsOf(s, 'rows', 600).map(r => [yearIn(r.from), yearIn(r.to)]).filter(([a, b]) => ok(a) && (ok(b) || a <= H.NOWY - 100)), sup = clamp(num(s.o?.unknownLen) || 60, 1, 120); return l.length ? [Math.min(...l.map(x => x[0])) - 1, Math.max(...l.map(([a, b]) => (ok(b) ? Math.max(a, b) : a + sup))) + 5] : null; }, at: (s, y) => { s.o = {...(s.o || {}), __an: y}; return s; }};
    const param = (k, is, label) => { const d = K[k]; if (d && !(d.animParams || []).some(p => p.key === 'avance')) d.animParams = [...(d.animParams || []), {key: 'avance', label, min: 0, max: 1, step: .01, default: 1, apply: (s, v) => { if (is(s)) s.o = {...(s.o || {}), avance: v >= 1 ? undefined : v}; }}]; };
    param('n1compare', isBl, 'La balance : les poids posés un à un'); param('shapefall', isBx, 'Les bocaux : les billes tombent');
    /** ▶ sous le dessin : un film continu (barre commune) pour les habillages et le disque ; null : pas pour nous */
    function film(spec) {
        const k = spec?.kind, yrs = (k === 'lifespans' && isBg(spec)) || k === 'etdisque'; if (!yrs && !(k === 'n1compare' && isBl(spec)) && !(k === 'shapefall' && isBx(spec))) return null;
        let a = 0, b = 100, years = [0, 25, 50, 75, 100], at = y => ({...spec, o: {...(spec.o || {}), avance: y >= 100 - 1e-6 ? undefined : y / 100}}), full = [0, 100];
        if (yrs) { const T = ext.diagramPerso?.timeInfo?.(spec); if (!T || !(T.to > T.from)) return null; ({from: a, to: b, years, at} = T); full = T.full || [a, b]; }
        const dur = clamp(num(spec.o?.time?.dur) || (yrs ? clamp((b - a) / 7, 10, 32) : 9), 2, 300), n = Math.round(clamp(dur * 1000 / 70, 24, 420)), secOf = y => clamp((y - a) / (b - a), 0, 1) * dur, rest = yrs ? ext.diagramEtonnantsB?.annee?.(spec) : NaN;
        return {mine: yrs, still: ok(rest) ? secOf(rest) : dur, from: a, to: b, full, dur, hold: 1.2, build: !yrs, years, yearAt: s => a + (b - a) * clamp(s / dur, 0, 1), secOf, svg: y => R.svg(at(y)), label: y => (yrs ? String(Math.floor(y + 1e-6)) : `${Math.round(y)} %`),
            rec: rate => ({years: Array.from({length: n + 1}, (_, i) => a + (b - a) * i / n), at, per: Math.max(60, dur * 1000 / n / (rate || 1))})};
    }
    const brancher = () => { const B = ext.animeConstruit?.BUILD, T = ext.animeTemps; if (B) B.etchateau = 12; if (T && !T.etonnantsB) { const prev = T.film; T.film = s => film(s) || prev?.(s) || null; T.etonnantsB = true; } };
    brancher(); if (root.document && root.document.readyState !== 'complete') root.document.addEventListener?.('DOMContentLoaded', brancher);

    /* ═════════ « Partir des données » : des boutons de plus dans le panneau des trois sortes qui existaient ═════════ */
    const SRC = {
        lifespans: [isBg, 'bougies', 'Pour les bougies : seulement des personnes décédées.', [['tree', '🌳 Mes ancêtres'], ['sib', '👧 Une fratrie : la plus nombreuse de mes ancêtres'], ['place', '📍 Le village où sont nés le plus de mes ancêtres'], ['all', '📚 Toute la base, par nom de famille']]],
        n1compare: [isBl, 'balance', 'Pour la balance : quatre comptes prêts à peser (ancêtres, actes, villages, âge au décès).', [['sides', '👪 Côté père et côté mère'], ['names', '🌳 Mes deux noms de famille les plus fréquents'], ['places', '📍 Mes deux villages les plus fréquents'], ['cents', '📅 Deux siècles de ma famille'], ['two', '👤 Les deux personnes écrites à gauche et à droite']]],
        shapefall: [isBx, 'bocaux', 'Pour les bocaux : une bille par personne.', [['trade', '🛠 Mes ancêtres, un bocal par métier'], ['born', '📍 Mes ancêtres, un bocal par village de naissance'], ['cent', '📅 Mes ancêtres, un bocal par siècle'], ['base', '📚 Toute la base, un bocal par métier']]],
    };
    /** la donnée prise, avec l'habillage déjà mis */
    async function prendre(kind, spec, key) {
        const [, look] = SRC[kind], s = clone(spec) || {}; s.kind = kind; s.o = {...(s.o || {}), look};
        if (!await TD.ready(s) || !ext.diagramEtonnantsB?.sources?.[kind]) throw new Error(i18n('Le dessin n’a pas pu se charger : rien n’est perdu, réessaie.'));
        return {...await ext.diagramEtonnantsB.sources[kind](s, key), kind};
    }
    Object.entries(SRC).forEach(([kind, [is, look, hint, list]]) => {
        const d = K[kind]; if (!d) return;
        if (d.fromApp?.html && !d.fromApp.etB) { const P = d.fromApp;
            d.fromApp = {...P, etB: true, html: s => P.html(s) + (is(s) && !ro() ? `<div class="h-dg-app" data-etb="${look}"><p class="muted">${esc(i18n(hint))}</p><div class="h-dg-gridtools">${list.map(([k, l]) => `<button type="button" class="button small secondary" data-etb-src="${k}">${esc(i18n(l))}</button>`).join('')}</div><p class="muted" data-etb-msg aria-live="polite"></p></div>` : ''),
                bind: (pane, io) => { P.bind?.(pane, io); const box = pane.querySelector?.('[data-etb]'), msg = box?.querySelector('[data-etb-msg]');
                    box?.querySelectorAll('[data-etb-src]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; msg.textContent = i18n('Lecture de ta généalogie…');
                        try { io.apply(await prendre(kind, io.spec(), b.dataset.etbSrc)); A()?.toast?.(i18n('Données prises dans ta base.')); if (msg.isConnected) msg.textContent = ''; } catch (e) { msg.textContent = '⚠️ ' + (e?.message || e); } finally { b.disabled = false; } })); }}; }
        else if (d.app?.fill && !d.app.etB) { const P = d.app, src = Object.getOwnPropertyDescriptor(P, 'sources'), all = () => (src?.get ? src.get.call(P) : P.sources) || [];
            d.app = {title: P.title, hint: P.hint, done: P.done, etB: true, get sources() { const l = all(), ex = l.findIndex(x => x[0] === 'ex'), mine = list.map(([k, t]) => ['etb-' + k, i18n(t)]); return ex < 0 ? [...l, ...mine] : [...l.slice(0, ex), ...mine, ...l.slice(ex)]; },
                fill: async (s, k) => (String(k).startsWith('etb-') ? prendre(kind, s, String(k).slice(4)) : k === 'ex' && is(s) ? {...sampleBocaux(), kind} : P.fill(s, k))}; }
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /\bbougies?\b|\bchandelles?\b|vivai(t|ent) (cette annee|en meme temps)/, kind: 'lifespans', preset: 'bougies', first: true, reason: 'Une bougie par personne, aussi haute que sa vie : l’année choisie allume ceux qui vivaient.'},
        {rx: /chateau de cartes|lien (faux|douteux|fragile)|si (ce|un) lien|ce qui tomberait|solidite de (mon|l) arbre|cartes a jouer/, kind: 'etchateau', first: true, reason: 'Une carte par ancêtre : retire un lien et vois tout ce qui en dépend.'},
        {rx: /\bbalances?\b|\bdeux plateaux\b|\bpeser\b/, kind: 'n1compare', preset: 'balance', first: true, reason: 'Deux familles sur une balance : la plus lourde se voit sans lire d’axe.'},
        {rx: /\bbocal\b|\bbocaux\b|\bbilles?\b/, kind: 'shapefall', preset: 'bocaux', first: true, reason: 'Une bille par personne, un bocal par métier, village ou siècle.'},
        {rx: /33 tours|45 tours|\bvinyles?\b|\bdisque\b|\bplatine\b|periodes d une vie/, kind: 'etdisque', first: true, reason: 'Une vie sur un disque : chaque plage est une période, large selon sa durée.'},
    ];
    ext.diagramAssistantWords = [...WORDS, ...(ext.diagramAssistantWords || [])];
    ext.diagramEtonnantsBDef = {KINDS: ['etchateau', 'etdisque'], LOOKS: {lifespans: 'bougies', n1compare: 'balance', shapefall: 'bocaux'}, SAMPLES: {bougies: sampleBougies, balance: sampleBalance, bocaux: sampleBocaux}, WORDS, SRC, film, liens, prendre};
})();
