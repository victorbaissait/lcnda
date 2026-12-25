/* LCNDA — 🏷 « Lire une cote » : les lettres des archives (départements, communes, hôpitaux, Archives nationales) et le décodeur.
 *   window.LCNDA_COTES = {SOURCES, DEP, SOUS, COM, COMS, HOP, AN, decode(texte, {ou, dep, compte}), compte(X, fold), rom}
 * Chaque sens vient d'une source lue : les numéros entre crochets renvoient à SOURCES (montrées au bas du tuto, avec leur lien et leur
 * licence). Ce que la liste officielle montre pour un département passe avant la règle générale ; ce qui change d'un endroit à l'autre
 * est dit. Les phrases sont des modèles ({variables}) : l'écran les traduit et les remplit (heritage-regarde-la-ui.js). Rien d'ajouté
 * sans source. Chargé à la demande (LCNDA_LAZY, groupe « regardeLa »). Essai : tests/test-regarde-la.js.
 */
(function (root, make) {
    const M = make();
    if (typeof module === 'object' && module.exports) module.exports = M; else root.LCNDA_COTES = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /** n° → [titre, qui et quand, licence, adresse, ce qui en vient] */
    const SOURCES = {
        1: ['Lois, instructions et règlements relatifs aux archives départementales, communales et hospitalières', 'Paris, 1884', 'domaine public', 'https://archive.org/details/loisinstruction00frangoog', 'La façon de fabriquer une cote (circulaire du 24 avril 1841), les lettres des communes (1857 et 1879) et des hôpitaux (1854).'],
        2: ['Archives départementales', 'Wikipédia', 'CC BY-SA 4.0', 'https://fr.wikipedia.org/wiki/Archives_d%C3%A9partementales', 'Les lettres d’aujourd’hui dans un département, leurs dates, la série W.'],
        3: ['Archives communales en France', 'Wikipédia', 'CC BY-SA 4.0', 'https://fr.wikipedia.org/wiki/Archives_communales_en_France', 'Les lettres et les sous-séries des communes (règlement du 31 décembre 1926).'],
        4: ['Cadre de classement', 'Wikipédia', 'CC BY-SA 4.0', 'https://fr.wikipedia.org/wiki/Cadre_de_classement', 'Les cotes des Archives nationales et le classement de l’armée, arme par arme.'],
        5: ['Série U des archives départementales, et les pages sœurs (K, N, O, Z)', 'Wikipédia', 'CC BY-SA 4.0', 'https://fr.wikipedia.org/wiki/S%C3%A9rie_U_des_archives_d%C3%A9partementales', 'Les sous-séries de la justice, des communes vues par le préfet, des sous-préfectures.'],
        6: ['Liste des inventaires d’archives départementales sur FranceArchives', 'data.gouv.fr, version du 27 août 2025', 'Licence Ouverte 2.0', 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-departementales-sur-francearchives', '55 407 inventaires : ce que chaque numéro veut dire dans chaque département.'],
        7: ['Liste des inventaires d’archives communales sur FranceArchives', 'data.gouv.fr', 'Licence Ouverte 2.0', 'https://www.data.gouv.fr/datasets/liste-des-inventaires-darchives-communales-sur-francearchives', '4 042 inventaires de communes.'],
        8: ['Liste des inventaires des Archives nationales publiés en ligne', 'ministère de la Culture, data.gouv.fr', 'Licence Ouverte 2.0', 'https://www.data.gouv.fr/datasets/liste-des-inventaires-des-archives-nationales-publies-en-ligne', '31 001 inventaires : les lettres des Archives nationales et des notaires de Paris.'],
        9: ['Ce que vous trouverez aux Archives nationales', 'Archives nationales', 'page officielle, seulement citée', 'https://www.archives-nationales.culture.gouv.fr/ce-que-vous-trouverez-aux-archives-nationales', 'Où sont les registres, les notaires de Paris, les dispenses, les dossiers de soldats.'],
        10: ['Code du patrimoine, article L213-2', 'Légifrance', 'texte de loi', 'https://www.legifrance.gouv.fr/search/code?tab_selection=code&searchField=ALL&query=L213-2%20code%20du%20patrimoine&page=1&init=true', 'Au bout de combien d’années chaque papier s’ouvre à tous.'],
        11: ['Code civil des Français, 1804', 'édition d’origine, articles 40 à 82', 'domaine public', 'https://archive.org/details/10548846bsb', 'Les deux exemplaires des registres, le dossier du mariage, les témoins.'],
        12: ['Loi du 22 frimaire an VII sur l’enregistrement', 'Collection complète des lois, tome 11', 'domaine public', 'https://archive.org/details/collectioncompl07unkngoog', 'Ce que le receveur écrit au bas de l’acte (article 57), et ses délais (article 20).'],
        13: ['Loi du 10 vendémiaire an IV sur la police des communes', 'Collection complète des lois, tome 8', 'domaine public', 'https://archive.org/details/collectioncompl08duvegoog', 'Le tableau de tous les habitants de plus de douze ans (titre II).'],
        14: ['Décrets du 4 mai 1793 et du 21 pluviôse an II', 'Bulletin annoté des lois, tomes 4 et 5', 'domaine public', 'https://archive.org/details/bulletinannotd05fran', 'L’argent versé aux familles des soldats, et à qui.'],
        15: ['Loi du 20 septembre 1792 sur l’état civil', 'Collection complète des lois, tome 4', 'domaine public', 'https://archive.org/details/bub_gb_9UYUAAAAYAAJ', 'Les trois registres et leurs deux exemplaires, la table de l’année et celle de dix ans (titre II).'],
    };
    /** les lettres d'un département : [ce qu'on y trouve, années, sources, utile pour une famille ?] */
    const DEP = {
        A: ['Actes du roi et domaine royal', 'avant 1790', [2], 0], B: ['Les tribunaux d’avant 1790 : bailliages, sénéchaussées, justices des seigneurs', 'avant 1790', [2], 1],
        C: ['L’administration d’avant 1790 : l’intendant, et souvent le contrôle des actes', 'avant 1790', [2, 6], 1], D: ['Écoles, sciences et arts d’avant 1790', 'avant 1790', [2], 0],
        E: ['Familles, seigneuries et métiers d’avant 1790 ; et, à toutes les dates, l’état civil et les notaires', 'toutes dates', [2], 1], F: ['Fonds divers ; fermée depuis 1998', 'toutes dates', [2], 0],
        G: ['L’Église : évêchés, chapitres, paroisses', 'avant 1790', [2], 1], H: ['Abbayes, couvents, prieurés', 'avant 1790', [2], 0], I: ['Fonds protestants ; fermée depuis 1998', 'toutes dates', [2], 1],
        J: ['Papiers entrés autrement que par l’administration : dons, legs, achats', 'toutes dates', [2], 1], K: ['Lois et arrêtés', '1789-1940', [2], 0], L: ['La Révolution : département, districts, cantons, tribunaux', '1789-1800', [2], 1],
        M: ['Administration générale : élections, police, recensements', '1800-1940', [2], 1], N: ['Le département, ses comptes et ses bâtiments', '1800-1940', [2], 0], O: ['Les communes vues par le préfet : budgets, écoles, chemins, employés', '1800-1940', [2, 5], 1],
        P: ['Impôts et cadastre', '1800-1940', [2], 1], Q: ['Domaines, enregistrement, hypothèques', 'depuis la Révolution', [2], 1], R: ['Armée et guerres', '1800-1940', [2], 1], S: ['Travaux publics et transports', '1800-1940', [2], 0],
        T: ['Écoles, culture et sport', '1800-1940', [2], 1], U: ['Justice', '1800-1940', [2, 5], 1], V: ['Cultes', '1800-1940', [2], 0], W: ['Papiers des administrations d’après le 10 juillet 1940, rangés par arrivée', 'après 1940', [2], 1],
        X: ['Assistance : hôpitaux, enfants assistés', '1800-1940', [2], 1], Y: ['Prisons', '1800-1940', [2], 1], Z: ['Sous-préfectures', '1800-1940', [2, 5], 0],
        'E dépôt': ['Archives des communes, gardées par le département : registres, délibérations…', 'toutes dates', [2], 1], 'H dépôt': ['Archives des hôpitaux, gardées par le département', 'toutes dates', [2], 1],
        ETP: ['Organismes publics, comme les chambres de commerce', 'toutes dates', [2], 0], Fi: ['Images : cartes, plans, cartes postales', 'toutes dates', [2], 1], Mi: ['Microfilms : la photo d’un registre qui a sa propre cote', 'toutes dates', [2], 1],
        AV: ['Sons et films', 'toutes dates', [2], 0], Num: ['Fichiers numériques', 'toutes dates', [4], 0],
    };
    /** le numéro devant la lettre, dans un département : [sens le plus courant, mots cherchés dans les titres de la liste] → le nombre de départements d'accord est compté sur la liste (compte()) */
    const SOUS = {
        '2 C': ['Contrôle des actes, insinuation, centième denier', 'controle des actes|insinuation|centieme denier'], '1 M': ['Administration générale du département', 'administration generale'], '2 M': ['Personnel de l’administration', 'personnel'],
        '3 M': ['Élections, plébiscites', 'election|plebiscite'], '4 M': [SENS('Police', 'police'), 'police|surete'], '5 M': ['Santé publique et hygiène', 'sante|hygiene'], '6 M': ['Population : recensements, statistiques', 'population|denombrement|recensement|statistique'],
        '7 M': ['Agriculture, eaux et forêts', 'agriculture|eaux et forets'], '8 M': ['Commerce et tourisme', 'commerce|tourisme'], '10 M': ['Travail et main-d’œuvre', 'travail'], '1 N': ['Conseil général', 'conseil general'], '2 O': ['Dossiers de chaque commune', 'administration communale|commune'],
        '2 P': ['Contributions directes (impôts)', 'contributions directes'], '3 P': ['Cadastre', 'cadastr'], '4 P': ['Contributions indirectes', 'contributions indirectes'], '1 Q': ['Domaines, biens nationaux', 'domaine|biens nationaux'],
        '3 Q': ['Enregistrement : actes, successions, table des décès', 'enregistrement'], '4 Q': ['Hypothèques', 'hypothe'], '1 R': ['Recrutement : tirage au sort, registres matricules', 'recrutement|preparation militaire|matricule|conscription'], '2 R': ['Organisation de l’armée', 'organisation de l armee|armee'],
        '3 R': ['Anciens combattants et victimes de guerre', 'anciens combattants|victimes'], '4 R': ['Garde nationale, pompiers et autres corps', 'garde nationale|corps speciaux'], '1 S': ['Ponts et chaussées', 'ponts et chaussees'], '1 T': ['Enseignement', 'enseignement|ecole|inspection academique'],
        '2 U': ['Cour d’assises, tribunal criminel, cour d’appel', 'assises|criminel|appel'], '3 U': ['Tribunaux de première instance', 'premiere instance'], '4 U': ['Justices de paix', 'justices? de paix'], '5 U': ['Conseils de prud’hommes', 'prud'], '6 U': ['Tribunaux de commerce', 'commerce'],
        '7 U': ['Juridictions d’exception', 'exception|prevotale|special'], '8 U': ['Officiers publics : doubles des répertoires de notaires', 'officiers publics|notaire|repertoires'], '1 V': ['Clergé catholique', 'clerge|catholique'], '5 V': ['Fabriques (les comptes des églises)', 'fabrique'],
        '1 X': ['Administration des hôpitaux', 'hospital|hopita|hospice'], '3 X': ['Assistance sociale', 'assistance'], '1 Y': ['Prisons, dossiers de la préfecture', 'penitentiaire|prison'], '2 Y': ['Prisons, registres de l’établissement', 'penitentiaire|prison|maison d arret|maison centrale'],
    };
    /** les communes : avant 1790 (lettre double), puis après (une lettre) */
    const COM = {
        AA: ['Actes qui fondent la commune, grandes lettres', 'avant 1790', [3], 0], BB: ['Administration de la commune : délibérations', 'avant 1790', [3, 1], 1], CC: ['Impôts et comptes', 'avant 1790', [3], 1], DD: ['Biens, eaux, forêts, chemins', 'avant 1790', [3], 0], EE: ['Affaires militaires', 'avant 1790', [3], 0],
        FF: ['Justice et police', 'avant 1790', [3], 1], GG: ['Église, école, assistance ; et les registres des paroisses', 'avant 1790', [3, 1], 1], HH: ['Agriculture, industrie, commerce', 'avant 1790', [3], 0], II: ['Divers', 'avant 1790', [3], 0],
        A: ['Lois', 'depuis 1790', [3], 0], B: ['Actes du département', 'depuis 1790', [3], 0], C: ['Bibliothèque de la mairie', 'depuis 1790', [3], 0], D: ['Administration de la commune : conseil municipal, arrêtés', 'depuis 1790', [3], 1], E: ['État civil', 'depuis 1790', [3], 1],
        F: ['Population : recensements ; commerce, agriculture, travail', 'depuis 1790', [3], 1], G: ['Impôts et cadastre', 'depuis 1790', [3], 1], H: ['Affaires militaires : recrutement, garde nationale', 'depuis 1790', [3], 1], I: ['Police, justice, hygiène', 'depuis 1790', [3], 1], K: ['Élections et personnel', 'depuis 1790', [3], 1],
        L: ['Comptes de la commune', 'depuis 1790', [3], 0], M: ['Bâtiments, cimetières, écoles', 'depuis 1790', [3], 0], N: ['Biens de la commune, bois, biens nationaux', 'depuis 1790', [3], 1], O: ['Travaux, chemins, rivières', 'depuis 1790', [3], 0], P: ['Cultes', 'depuis 1790', [3], 0],
        Q: ['Assistance : bienfaisance, hôpital', 'depuis 1790', [3], 1], R: ['École, sciences, arts, sport', 'depuis 1790', [3], 1], S: ['Divers', 'depuis 1790', [3], 0], T: ['Urbanisme, souvent (cette lettre n’est pas dans le règlement)', 'depuis 1790', [3], 0], W: ['Papiers récents, rangés par arrivée', 'récent', [3], 0], Fi: ['Images, souvent', 'toutes dates', [3], 0],
    };
    const COMS = {'1 D': 'Conseil municipal', '2 D': 'Arrêtés et lettres de la mairie', '3 D': 'Administration de la commune', '4 D': 'Procès de la commune', '1 F': 'Population : les recensements', '2 F': 'Commerce et industrie', '3 F': 'Agriculture', '4 F': 'Subsistances', '5 F': 'Statistiques', '6 F': 'Mesures d’exception', '7 F': 'Travail',
        '1 G': 'Impôts directs : le cadastre', '2 G': 'Impôts extraordinaires', '3 G': 'Poste, poids et mesures', '1 H': 'Recrutement', '2 H': 'Administration militaire', '3 H': 'Garde nationale et pompiers', '4 H': 'Faits de guerre', '1 I': 'Police locale', '2 I': 'Police urbaine', '3 I': 'Justice', '4 I': 'Prison', '5 I': 'Hygiène',
        '1 K': 'Élections', '2 K': 'Personnel de la mairie', '3 K': 'Fêtes et décorations', '1 L': 'Comptes', '2 L': 'Emprunts, dons, octroi', '1 M': 'Bâtiments publics', '2 M': 'Églises et cimetières', '3 M': 'Bâtiments d’assistance', '4 M': 'Écoles, bâtiments', '1 N': 'Biens de la commune', '2 N': SENS('Bois', 'woods'), '3 N': 'Eaux', '4 N': 'Propriétés et droits', '5 N': 'Biens nationaux',
        '1 O': 'Travaux et chemins', '2 O': 'Transports', '3 O': 'Rivières et navigation', '1 P': 'Culte catholique', '2 P': 'Culte protestant', '3 P': 'Culte israélite', '4 P': 'Autres cultes', '5 P': 'Cultes sous la Révolution', '6 P': 'Police des cultes', '1 Q': 'Bienfaisance, secours', '2 Q': 'Œuvres charitables', '3 Q': 'Hôpital', '4 Q': 'Autres institutions', '5 Q': 'Lois d’assistance', '1 R': 'Écoles', '2 R': 'Sciences, lettres et arts', '3 R': 'Sport et tourisme'};
    /** les hôpitaux (cadre de 1854) */
    const HOP = {A: ['Actes de fondation', '', [1], 0], B: ['Titres de propriété', '', [1], 0], C: ['Affaires religieuses', '', [1], 0], D: ['Inventaires', '', [1], 0], E: ['Administration et comptes', '', [1], 0], F: ['Registres d’entrée et de sortie des malades', '', [1], 1], G: ['Bureau des pauvres, enfants trouvés, orphelins', '', [1], 1], H: ['Papiers divers', '', [1], 0]};
    /** les Archives nationales : les plus utiles, vues dans la liste officielle ou sur leur page */
    const AN = {
        'MC/ET': ['Notaires de Paris : les actes, étude par étude', '', [8, 9], 1], 'MC/RE': ['Notaires de Paris : les répertoires (la liste des actes)', '', [8], 1], 'BB/15': ['Dispenses pour se marier', '', [9], 1], 'BB/12': ['Changements de nom', '', [9], 1], 'BB/14': ['Marins absents ou disparus (cartons 7 et 8)', '', [9], 1], BB: ['Ministère de la Justice', '', [8], 1],
        'F/7': ['Police générale ; passeports, émigrés', '', [9], 1], 'F/9': ['Affaires militaires ; état civil de régiments, 1914-1918', '', [9], 1], 'F/14': ['Travaux publics ; ingénieurs', '', [9], 0], 'F/16': ['Prisons ; condamnés et chaînes de forçats jusqu’en 1865', '', [9], 1], F: ['Ministères', '', [8], 0],
        LH: ['Légion d’honneur', '', [4], 1], AP: ['Archives privées', '', [4, 8], 0], Y: ['Châtelet de Paris (justice)', 'avant 1790', [8, 9], 1], X: ['Parlement de Paris', 'avant 1790', [8, 9], 0], Z: ['Tribunaux spéciaux d’avant 1790', 'avant 1790', [8, 9], 0], W: ['Tribunal révolutionnaire', 'Révolution', [9], 1], T: ['Papiers d’émigrés et de condamnés', 'Révolution', [8, 9], 1],
        MAR: ['Marine d’avant 1790', 'avant 1790', [8, 9], 1], TT: ['Biens des protestants', 'avant 1790', [8], 1], O: ['Maison du roi', '', [8], 0], JJ: ['Trésor des chartes', '', [8], 0], AJ: ['Fonds divers', '', [8], 0], AS: ['Associations', '', [8], 0], AF: ['Papiers des chefs d’État', '', [4], 0], AG: ['Présidence', '', [8], 0], 'CP/F': ['Plans', '', [8], 0],
    };
    const up = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    const P = (s, t, v, src, sur) => ({s, t: t.replace(/…\./g, '…'), v: v || {}, src: src || [], sur});
    const ROM = {I: 1, V: 5, X: 10, L: 50, C: 100}, rom = r => { let n = 0; for (let i = 0; i < r.length; i++) { const a = ROM[r[i]] || 0, b = ROM[r[i + 1]] || 0; n += a < b ? -a : a; } return n; };
    /** compte, sur la liste, combien de départements donnent ce sens à cette sous-série : {'3 Q': [38, 43]} ; X = moteur de core.js */
    function compte(X, fold) {
        const out = {}; for (const k in SOUS) out[k] = [0, 0];
        for (const d of X.deps) for (const s of X.series(d)) { const r = SOUS[s.key]; if (!r) continue; out[s.key][1]++; const re = new RegExp(r[1]); if (s.rows.some(i => re.test(fold(X.row(i).title)))) out[s.key][0]++; }
        return out;
    }
    /** ce qui suit la cote : vue, folio, page, n° */
    function queue(txt) {
        const out = []; let s = txt;
        for (let n = 0; n < 5; n++) {
            const m = /[\s,;–-]*\b(vue|image|img|page|p\.|folio|fol\.?|f°|f\.|n°|no|acte|pièce|piece)\s*(\d+)\s*(r°|v°|recto|verso|r|v)?\.?\s*(?:(?:\/|sur)\s*(\d+))?\s*$/i.exec(s); if (!m || !s.slice(0, m.index).trim()) break;
            const w = up(m[1]), k = /^(VUE|IMAGE|IMG)/.test(w) ? 'vue' : /^(P|PAGE)/.test(w) && !/PIECE/.test(w) ? 'page' : /^F/.test(w) ? 'folio' : 'num', rv = up(m[3] || '')[0] || '';
            out.unshift(k === 'vue' ? P(m[0].replace(/^[\s,;–-]+/, ''), m[4] ? 'L’image n° {n} sur {t}, à l’écran. Ce n’est pas le numéro de la page.' : 'L’image n° {n}, à l’écran. Ce n’est pas le numéro de la page.', {n: m[2], t: m[4]}, [], 'mot')
                : k === 'page' ? P(m[0].replace(/^[\s,;–-]+/, ''), 'La page n° {n} du registre.', {n: m[2]}, [], 'mot')
                    : k === 'folio' ? P(m[0].replace(/^[\s,;–-]+/, ''), rv === 'V' ? 'La feuille n° {n}, au dos (verso).' : rv === 'R' ? 'La feuille n° {n}, côté face (recto).' : 'La feuille n° {n} : une feuille a deux pages.', {n: m[2]}, [], 'mot')
                        : P(m[0].replace(/^[\s,;–-]+/, ''), 'Le numéro {n} : celui de l’acte ou de la pièce.', {n: m[2]}, [], 'mot'));
            s = s.slice(0, m.index);
        }
        return {reste: s.trim().replace(/[,;]+$/, ''), fin: out};
    }
    const num = (s, L) => { // ce qui reste après la lettre : l'article, et peut-être un morceau
        const t = s.trim().replace(/^[-/.,\s]+/, ''); if (!t) return [];
        const g = /^(.*?)(\d+)\s*[-–]\s*(\d+)$/.exec(t);
        if (g && Number(g[3]) > Number(g[2])) {
            const av = g[1].replace(/[\s/.,-]+$/, ''), fin = P(`${g[2]}-${g[3]}`, 'Les articles {a} à {b} : tout un inventaire, pas un seul registre. À l’intérieur, chaque registre a son numéro.', {a: g[2], b: g[3]}, [1, 6], 'regle');
            if (!av) return [fin];
            return [P(av, /^\d+$/.test(av) ? 'Le fonds n° {n} : une étude, un bureau, un canton ou une commune. L’inventaire dit lequel.' : 'Les numéros du milieu : un fonds, puis une de ses parties. L’inventaire les explique.', {n: av}, [6], 'varie'), fin];
        }
        const m = t.split(/[\s/.,-]+/).filter(Boolean);
        if (m.length === 1 && /^\d+$/.test(m[0])) return [P(t, 'Le numéro de l’article : un registre, un carton ou une liasse.', {n: m[0]}, [1], 'regle')];
        if (m.length === 2 && m.every(x => /^\d+$/.test(x))) return [P(t, L === 'E' || L === 'Q' || L === 'U' ? 'Deux lectures, selon le département. Soit l’étude, le bureau ou le fonds n° {a}, puis son article {b}. Soit l’article {a}, puis sa partie {b}. L’inventaire le dit.' : 'L’article {a}, puis sa partie {b}. Parfois, le premier numéro est celui d’un fonds : l’inventaire le dit.', {a: m[0], b: m[1]}, [1], 'varie')];
        return [P(t, 'Le numéro de l’article, puis ses parties. Le détail est dans l’inventaire.', {}, [1], 'varie')];
    };
    /** lit une cote : {ou, dep, parts, fin, piege} ; o = {ou: '' | dep | com | an | hop, dep, compte} */
    function decode(txt, o = {}) {
        let s = String(txt || '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(), ou = o.ou || '', dep = o.dep || ''; const parts = [];
        const q = queue(s); s = q.reste; let m;
        if ((m = /^(?:FRAD0?(\d{2,3})[_ -]*|(?:A\.?D\.?|Arch(?:ives|\.)? d[ée]p(?:artementales|\.)?(?: d[eu]s?(?: la)?| de l’| d’)?)\s*(\d{2,3}|2[AB])?\b)[\s,:_-]*/i.exec(s))) { const d = m[1] || m[2] || ''; parts.push(P(m[0].replace(/[\s,:_-]+$/, ''), d ? 'Archives du département n° {d}.' : 'Archives d’un département.', {d}, [], 'mot')); if (d) dep = d.length === 3 && d[0] === '0' ? d.slice(1) : d; ou = 'dep'; s = s.slice(m[0].length); }
        else if ((m = /^(?:A\.?[MC]\.?|Arch(?:ives|\.)? (?:com|mun)[a-z.]*)\b[\s,:]*/i.exec(s))) { parts.push(P(m[0].replace(/[\s,:]+$/, ''), 'Archives d’une commune : ses lettres ne sont pas celles du département.', {}, [3], 'mot')); ou = 'com'; s = s.slice(m[0].length); }
        else if ((m = /^(?:A\.?N\.?|Arch(?:ives|\.)? nat[a-z.]*)(?=[\s,:])[\s,:]*/i.exec(s))) { parts.push(P(m[0].replace(/[\s,:]+$/, ''), 'Archives nationales.', {}, [], 'mot')); ou = 'an'; s = s.slice(m[0].length); }
        else if ((m = /^(?:SHD|GR(?= ))[\s,:/]*/i.exec(s))) { parts.push(P(s, 'Service historique de la Défense. L’armée range ses papiers par arme, avec un alphabet à elle : je ne traduis pas ces lettres, son inventaire le fait.', {}, [4], 'doute')); return {ou: 'shd', dep, parts, fin: q.fin, reste: ''}; }
        const U = up(s);
        // Archives nationales
        if ((m = /^((?:19|20)\d{2})(\d{4})(?:\/(.+))?$/.exec(U))) { parts.push(P(m[1] + m[2], 'Le versement n° {n} de l’année {y} : des papiers arrivés ensemble.', {n: Number(m[2]), y: m[1]}, [4, 8], 'regle')); if (m[3]) parts.push(P('/' + m[3], 'L’article n° {n} de ce versement.', {n: m[3]}, [4], 'regle')); return {ou: 'an', dep, parts, fin: q.fin}; }
        if ((m = /^MC\/(ET|RE)\/([IVXLC]+)(?:\/(.+))?$/.exec(U))) { parts.push(P('MC', 'Le Minutier central : les notaires de Paris.', {}, [8, 9], 'liste'), P(m[1], m[1] === 'ET' ? 'Les actes d’une étude.' : 'Les répertoires d’une étude : la liste de ses actes.', {}, [8], 'liste'), P(m[2], 'L’étude n° {n}, en chiffres romains.', {n: rom(m[2])}, [8], 'liste')); if (m[3]) parts.push(P(m[3], 'L’article n° {n} de cette étude.', {n: m[3]}, [8], 'regle')); return {ou: 'an', dep, parts, fin: q.fin}; }
        if (ou === 'an' || (!ou && /^[A-Z]{1,3}\*?\/{1,2}[\dIVXL*]/.test(U) && !/^\d/.test(U))) {
            const seg = U.split(/[\s/]+/).filter(Boolean), two = seg.length > 1 ? seg[0] + '/' + seg[1] : '', k = AN[two] ? two : seg[0].replace(/\*/g, '');
            if (AN[two] && AN[seg[0]]) parts.push(P(seg[0], AN[seg[0]][0] + '.', {}, AN[seg[0]][2], 'regle'));
            if (AN[k]) parts.push(P(k, AN[k][0] + '.', {}, AN[k][2], 'regle')); else parts.push(P(seg[0], 'Une série des Archives nationales que je n’ai pas dans ma table : leur site la décrit.', {}, [8], 'doute'));
            const r = seg.slice(k === two ? 2 : 1).join('/'); if (r) parts.push(P(r, 'Les numéros suivants vont du plus grand au plus petit : le carton ou le registre, puis la pièce.', {}, [], 'regle'));
            return {ou: 'an', dep, parts, fin: q.fin};
        }
        m = /^(\d{1,4})?\s*[-/]?\s*(E[\s_-]*DEPOTS?|E[\s_-]*DEP\b|EDEP|EDT|EDPT|H[\s_-]*DEPOTS?|HDEP\w?|[A-Z]{1,3})(?![A-Z])\.?\s*(.*)$/.exec(U);
        if (!m) return {ou, dep, parts: parts.concat(s ? [P(s, 'Je ne reconnais pas cette cote. Vérifie les lettres, ou dis-moi d’où elle vient.', {}, [], 'doute')] : []), fin: q.fin};
        const n = m[1] || '', L = m[2], rest = s.slice(s.length - (m[3] || '').length).trim();
        if (/^(E[\s_-]*D|EDEP|EDT|EDPT)/.test(L) && L.length > 1) {
            parts.push(P((n ? n + ' ' : '') + 'E dépôt', DEP['E dépôt'][0] + '.', {}, [2], 'regle'));
            const rg = /^(\d+)\s*[-–]\s*(\d+)$/.exec(rest); if (rg && Number(rg[2]) > Number(rg[1])) { parts.push(...num(rest, '')); return {ou: 'dep', dep, parts, fin: q.fin, key: 'EDEPOT'}; }
            const r = /^[\s/-]*(\d+)?[\s/-]*(.*)$/.exec(rest); if (r[1]) parts.push(P(r[1], 'Le numéro que le département a donné à cette commune.', {}, [6], 'liste'));
            if (r[2]) { const c = decode(r[2], {ou: 'com'}); parts.push(P('', 'À l’intérieur, ce sont les lettres des communes :', {}, [3], 'piege'), ...c.parts); }
            return {ou: 'dep', dep, parts, fin: q.fin, key: 'EDEPOT'};
        }
        if (/^H[\s_-]*DEP|^HDEP/.test(L)) { parts.push(P((n ? n + ' ' : '') + 'H dépôt', DEP['H dépôt'][0] + '.', {}, [2], 'regle')); const r = /^[\s/-]*(\d+)?[\s/-]*(.*)$/.exec(rest); if (r[1]) parts.push(P(r[1], 'Le numéro que le département a donné à cet hôpital.', {}, [6], 'liste')); const h = /^([A-H])\s*(.*)$/.exec(up(r[2])); if (h) { parts.push(P(h[1], HOP[h[1]][0] + ' (cadre de 1854).', {}, [1], 'souvent')); parts.push(...num(h[2], '')); } return {ou: 'dep', dep, parts, fin: q.fin, key: 'HDEPOT'}; }
        if (!ou) ou = /^([A-I])\1$/.test(L) ? 'com' : 'dep';
        if (ou === 'com' || ou === 'hop') {
            const T = ou === 'hop' ? HOP : COM, key = L === 'FI' ? 'Fi' : L, e = T[key];
            if (!e) { parts.push(P(L, 'Cette lettre n’est pas dans le règlement des communes : l’inventaire de la commune dira ce que c’est.', {}, [3], 'doute')); return {ou, dep, parts: parts.concat(num(rest, '')), fin: q.fin}; }
            if (n && COMS[`${n} ${key}`] && ou === 'com') parts.push(P(key, e[0] + '.', {}, e[2], 'regle'), P(`${n} ${key}`, COMS[`${n} ${key}`] + '.', {}, [3], 'regle'));
            else { parts.push(P(key, e[0] + (e[1] ? ', ' + e[1] : '') + '.', {}, e[2], 'regle')); if (n) parts.push(P(`${n} ${key}`, L === 'W' ? 'Le versement n° {n} : des papiers arrivés ensemble.' : 'Une partie de cette série, choisie par la commune : son inventaire le dit.', {n}, [3], L === 'W' ? 'regle' : 'varie')); }
            return {ou, dep, parts: parts.concat(num(rest, '')), fin: q.fin, key: `${n} ${key}`.trim()};
        }
        const key = L === 'FI' ? 'Fi' : L === 'MI' ? 'Mi' : L === 'NUM' ? 'Num' : L, e = DEP[key], k2 = `${n} ${L}`.trim();
        if (!e) { parts.push(P(L, 'Cette lettre n’est pas dans le cadre commun à tous les départements : celui-ci l’a peut-être ajoutée.', {}, [2], 'doute')); return {ou: 'dep', dep, parts: parts.concat(num(rest, L)), fin: q.fin, key: k2}; }
        parts.push(P(key, e[0] + '.', {}, e[2], 'regle'));
        if (L === 'W') { if (n) parts.push(P(`${n} W`, Number(n) < 1000 ? 'Le versement n° {n}, arrivé avant 1980.' : 'Le versement n° {n}, arrivé depuis 1980.', {n}, [2], 'regle')); }
        else if (n) {
            const c = o.compte?.[k2]; if (SOUS[k2]) parts.push(P(`${n} ${key}`, c ? '{t}. C’est ce sens-là dans {a} départements de la liste sur {b}.' : '{t}, le plus souvent.', {t: SOUS[k2][0], a: c?.[0], b: c?.[1]}, [6], 'souvent'));
            else parts.push(P(`${n} ${key}`, L === 'J' ? 'Un fonds précis : le numéro dit lequel.' : L === 'MI' ? 'Un groupe de films : le numéro change d’un département à l’autre.' : L === 'FI' ? 'Une sorte ou un format d’images, choisi par le département.' : 'Une partie de cette série. Ce numéro change d’un département à l’autre.', {}, [2, 6], 'varie'));
        }
        return {ou: 'dep', dep, parts: parts.concat(num(rest, L)), fin: q.fin, key: k2, cote: s};
    }
    return {SOURCES, DEP, SOUS, COM, COMS, HOP, AN, decode, compte, rom};
});
