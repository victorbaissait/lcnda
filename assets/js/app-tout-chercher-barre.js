/* LCNDA — 🔎 Tout chercher : la barre en couleur et ses propositions (maquette-tout-chercher-complet.html, « La barre colore chaque morceau »).
 *  · Un calque derrière la case colore chaque morceau : clé « métier: », valeur, opérateurs ET / OU / SAUF / -, ( ) ; une faute
 *    (parenthèse ou guillemet pas fermé) est soulignée d'une vague rouge, et dite en français sous la barre, tout de suite.
 *  · Les propositions, au fil de la frappe : les clés (« mét » → métier:), puis les valeurs — lieux et personnes par LA liste standard
 *    du menu de choix (LCNDA_PICKER.pickerSuggest + picker_search : « Dans ta généalogie », « Communes de France », « Villes du monde »),
 *    noms, prénoms, métiers… de la base (api tout_chercher_suggest, rendus par la même liste). ↑ ↓ Entrée Échap.
 *  · Les outils de la barre (lire, poser, enlever un « clé:valeur ») servent au volet « ＋ Ajouter un critère » (app-tout-chercher-criteres.js).
 *  Les clés sont les mêmes que celles du serveur (lib/tout_chercher.php : tc_bar_keys).
 *  API : LCNDA_EXT.tcBar = {KEYS, canon, tokens, setField, removeWhere, hasFlag, flagOf, quote, problem, attach}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    /* ═════ les clés (comme tc_bar_keys) : [écrite, la clé, ce qu'elle fait] ═════ */
    const KEYS = [
        ['année', 'annee', 'Années : année:1789 ou année:1780..1830'], ['avant', 'avant', 'Avant une année'], ['après', 'apres', 'Après une année'],
        ['siècle', 'siecle', 'Un siècle : siècle:18'], ['décennie', 'decennie', 'Une décennie : décennie:1780'],
        ['ajouté', 'ajoute', 'Ajouté dans l’app : ajouté:30j ou ajouté:2024'], ['modifié', 'modifie', 'Modifié : modifié:7j'],
        ['événement', 'evenement', 'Une sorte d’événement : événement:mariage'], ['pendant', 'pendant', 'Pendant une guerre, une épidémie, une famine, un hiver terrible, la Révolution'],
        ['lieu', 'lieu', 'Un lieu (commune, département, pays) : lieu:Treignac'], ['autour', 'autour', 'Autour d’un lieu : autour:"Saint-Flour" 20km'],
        ['lieu-de', 'lieude', 'Le lieu porte sur : naissance, décès ou mariage'], ['dans', 'dans', 'Où chercher : dans:personnes+sources'],
        ['sexe', 'sexe', 'Sexe : femme ou homme'], ['statut', 'statut', 'Statut : décédé, vivant, à vérifier'],
        ['nom', 'nom', 'Le nom de famille'], ['prénom', 'prenom', 'Le prénom'], ['métier', 'metier', 'Le métier'], ['métier-père', 'metierpere', 'Le métier du père'],
        ['avec', 'avec', 'Avec : source, photo, texte, favori, succession, migration, 2-sources, mpf…'], ['sans', 'sans', 'Sans : source, photo, texte, date, lieu, parents, conjoint, enfants…'],
        ['enfants', 'enfants', 'Nombre d’enfants : enfants:0, enfants:>8'], ['mariages', 'mariages', 'Nombre de mariages : mariages:2+'],
        ['âge-décès', 'agedeces', 'Âge au décès : âge-décès:80..120'], ['âge-mariage', 'agemariage', 'Âge au mariage : âge-mariage:..18'],
        ['distance', 'distance', 'Naissance → décès : distance:>100'], ['type', 'type', 'Documents : acte, photo, carte, lettre'], ['format', 'format', 'Documents : image, pdf, son, vidéo'],
        ['taille', 'taille', 'Documents : plus de N Mo'], ['largeur', 'largeur', 'Documents : au moins N px de large'], ['cote', 'cote', 'La cote d’archives'],
        ['correspondant', 'correspondant', 'Expéditeur ou destinataire d’une lettre'], ['cause', 'cause', 'La cause du décès'],
        ['branche', 'branche', 'Une branche (ou un nom de famille)'], ['ascendants', 'ascendants', 'Les ascendants de quelqu’un'], ['descendants', 'descendants', 'Les descendants de quelqu’un'],
        ['étiquette', 'etiquette', 'Les personnes d’une étiquette'], ['liste', 'liste', 'Les personnes d’une liste'], ['panier', 'panier', 'Ce qui est dans un panier'],
        ['sosa', 'sosa', 'Des numéros Sosa : sosa:1..63'], ['enquête', 'enquete', 'Une enquête'], ['max', 'max', 'Le nombre de résultats au plus'], ['date', 'date', 'date:approx : une date approximative'],
    ];
    // 🔎 « pers » (lib/tout_chercher_pers.php : tcp_bar_keys)
    KEYS.push(['cousins', 'cousins', 'Les cousins de quelqu’un : cousins:"Jean MAZAUD"'], ['lignée-père', 'ligneepere', 'La lignée de père en fils de quelqu’un'], ['lignée-mère', 'ligneemere', 'La lignée de mère en fille de quelqu’un'],
        ['contemporains', 'contemporains', 'Ceux qui ont vécu en même temps que quelqu’un'], ['même-lieu', 'memelieu', 'Ceux qui ont un événement là où quelqu’un en a un'],
        ['mois', 'mois', 'Le mois d’un événement : mois:mai'], ['jour', 'jour', 'Le jour de la semaine : jour:dimanche'], ['saison', 'saison', 'La saison : saison:hiver'], ['calendrier', 'calendrier', 'Le calendrier de la date : républicain, julien'],
        ['écart-âge', 'ecartage', 'Écart d’âge des époux : écart-âge:10..'], ['durée-mariage', 'dureemariage', 'Durée du mariage : durée-mariage:40..'], ['délai-baptême', 'delaibapteme', 'Jours entre naissance et baptême : délai-baptême:0..3'],
        ['âge-mère', 'agemere', 'Âge de la mère à la naissance : âge-mère:..18'], ['âge-père', 'agepere', 'Âge du père à la naissance : âge-père:50..'],
        ['champ', 'champ', 'Les mots seulement dans un champ : nom, prénom, métier, note, lieu, titre'], ['proche', 'proche', 'Les mots à N mots au plus l’un de l’autre : proche:3'],
        ['lire', 'lire', 'Comment lire les mots : fautes, prénoms, anciens-noms']);
    const ALIASES = {lieude: 'lieude', metierpere: 'metierpere', agedeces: 'agedeces', agemariage: 'agemariage', 'age-deces': 'agedeces', 'age-mariage': 'agemariage', 'age-au-deces': 'agedeces', 'age-au-mariage': 'agemariage',
        'metier-pere': 'metierpere', annees: 'annee', an: 'annee'};
    const WRITE = Object.fromEntries(KEYS.map(([w, k]) => [k, w]));
    /** « Métier » → metier ; une clé inconnue → '' */
    const canon = k => { const f = fold(k); const hit = KEYS.find(x => fold(x[0]) === f || x[1] === f); return hit ? hit[1] : (ALIASES[f] || ''); };
    // le même motif que tc_fields_extract (lib/tout_chercher.php)
    const RX = () => /(^|[\s(])([\p{L}][\p{L}\-]*):(?:"([^"]*)"?|«\s*([^»]*?)\s*»?|([^\s()"«]+))?(?:\s+(\d+(?:[.,]\d+)?)\s?km\b)?/gu;
    /** les « clé:valeur » de la barre : [{start, end, key (écrite), canon, value, km, ks, ke}] (ks/ke : la clé) */
    function tokens(q) {
        const out = [], s = String(q ?? ''), rx = RX();
        let m;
        while ((m = rx.exec(s))) {
            const c = canon(m[2]); if (!c) continue;
            const start = m.index + m[1].length, v = m[3] != null ? m[3] : (m[4] != null ? m[4] : (m[5] || ''));
            const kmPart = m[6] && c !== 'autour' ? (m[0].match(/\s+\d+(?:[.,]\d+)?\s?km$/) || [''])[0] : ''; // « 20km » après une autre clé : un mot de la recherche
            out.push({start, end: m.index + m[0].length - kmPart.length, key: m[2], canon: c, value: v, km: c === 'autour' ? (m[6] || '') : '', ks: start, ke: start + m[2].length + 1});
        }
        return out;
    }
    const quote = v => { const s = String(v ?? '').trim(); return /[\s()"«»:]/.test(s) || s === '' ? `"${s.replace(/"/g, '')}"` : s; };
    const tidy = s => String(s).replace(/\s{2,}/g, ' ').replace(/\(\s+/g, '(').trim();
    /** enlève les « clé:valeur » qui répondent à test(token) */
    function removeWhere(q, test) {
        let s = String(q ?? '');
        tokens(s).filter(test).reverse().forEach(t => { s = s.slice(0, t.start) + ' ' + s.slice(t.end); });
        return tidy(s);
    }
    /** pose « clé:valeur » (remplace les clés du groupe) ; valeur vide : l'enlève. extra = « 20km » (autour) */
    function setField(q, key, value, group = [key], extra = '') {
        let s = removeWhere(q, t => group.includes(t.canon));
        const v = value == null ? '' : String(value).trim();
        if (v !== '') s = tidy(`${s} ${WRITE[key] || key}:${key === 'avec' || key === 'sans' ? v : quote(v)}${extra ? ' ' + extra : ''}`);
        return s;
    }
    // avec: / sans: / date: / lieu: → le critère ++ (comme tc_apply_fields)
    const FLAG = {avec: {favori: 'favori', succession: 'succession', migration: 'migration', etranger: 'etranger', personne: 'personne', 'deux-sources': 'sources2', '2-sources': 'sources2', sources2: 'sources2', mpf: 'mpf', 'mort-pour-la-france': 'mpf'},
        sans: {date: 'sansdate', lieu: 'sanslieu', parents: 'sansparents', conjoint: 'sansconjoint', coordonnees: 'sanscoord', lien: 'sanslien', fiche: 'sanslien', enfants: 'enfants'},
        date: {approx: 'dateapprox', approximative: 'dateapprox', environ: 'dateapprox'}, lieu: {etranger: 'etranger', 'a-l-etranger': 'etranger'}};
    FLAG.lire = {fautes: 'lfautes', faute: 'lfautes', orthographe: 'lfautes', prenoms: 'lprenoms', prenom: 'lprenoms', 'variantes-prenoms': 'lprenoms', 'anciens-noms': 'lanciens', 'anciens-lieux': 'lanciens', anciens: 'lanciens'}; // 🔎 « pers »
    const STATE = {source: 'src', sources: 'src', photo: 'photo', photos: 'photo', texte: 'txt', 'texte-lu': 'txt', transcription: 'txt'};
    /** le critère d'un « clé:valeur » : 'f:metier', 'when', 'where', 'who', 'parts', 'docs', 'state' */
    function chipOf(t) {
        const c = t.canon, v = fold(t.value);
        if ((c === 'avec' || c === 'sans') && STATE[v]) return 'state';
        if (FLAG[c]?.[v]) return 'f:' + FLAG[c][v];
        if (['annee', 'avant', 'apres', 'siecle', 'decennie', 'ajoute', 'modifie', 'evenement'].includes(c)) return 'when';
        if (c === 'lieu' || c === 'autour') return 'where';
        if (['branche', 'ascendants', 'descendants', 'etiquette', 'liste', 'panier', 'sosa'].includes(c)) return 'who';
        if (c === 'dans') return 'parts';
        if (['type', 'format', 'taille', 'largeur'].includes(c)) return 'docs';
        return 'f:' + c;
    }
    const flagOf = t => FLAG[t.canon]?.[fold(t.value)] || '';
    const hasFlag = (q, key, val) => tokens(q).some(t => t.canon === key && (fold(t.value) === fold(val) || (FLAG[key] && FLAG[key][fold(t.value)] && FLAG[key][fold(t.value)] === FLAG[key][fold(val)])));

    /* ═════ les fautes : parenthèse ou guillemet pas fermé (le serveur dit la même chose en cherchant) ═════ */
    /** → {at, len, msg} | null */
    function problem(q) {
        const s = String(q ?? ''); let inQ = -1; const open = [];
        for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (c === '"') { inQ = inQ < 0 ? i : -1; continue; }
            if (inQ >= 0) continue;
            if (c === '(') open.push(i);
            else if (c === ')') { if (open.length) open.pop(); else return {at: i, len: 1, msg: T('Il y a une parenthèse fermante « ) » de trop, avant « {x} ».', {x: s.slice(Math.max(0, i - 12), i).trim() || ')'})}; }
        }
        if (inQ >= 0) { const w = s.slice(inQ, inQ + 24).trim(); return {at: inQ, len: s.length - inQ, msg: T('Il manque un guillemet pour fermer « {x} ».', {x: w})}; }
        if (open.length) { const i = open[open.length - 1], w = (s.slice(i).match(/^\(\s*[^\s()]*/) || ['('])[0]; return {at: i, len: w.length, msg: T('Il manque une parenthèse après « {x} ».', {x: w})}; }
        return null;
    }

    /* ═════ le calque de couleurs ═════ */
    function paint(q) {
        const s = String(q ?? ''), cls = new Array(s.length).fill('');
        const set = (a, b, c) => { for (let i = Math.max(0, a); i < Math.min(s.length, b); i++) cls[i] = c; };
        // opérateurs et signes
        s.replace(/(^|[\s(])(ET|OU|SAUF|AND|OR|NOT)(?=$|[\s)])/g, (m, pre, w, off) => { set(off + pre.length, off + pre.length + w.length, 'op'); return m; });
        s.replace(/(^|[\s(])-(?=["\p{L}\p{N}])/gu, (m, pre, off) => { set(off + pre.length, off + pre.length + 1, 'op'); return m; });
        for (let i = 0; i < s.length; i++) { if (s[i] === '(' || s[i] === ')') cls[i] = 'op'; if (s[i] === '*') cls[i] = 'op'; }
        let inQ = -1; for (let i = 0; i < s.length; i++) { if (s[i] === '"') { if (inQ < 0) inQ = i; else { set(inQ, i + 1, 'q'); inQ = -1; } } }
        tokens(s).forEach(t => { set(t.ks, t.ke, 'k'); set(t.ke, t.end, 'v'); });
        const p = problem(s); if (p) set(p.at, p.at + p.len, 'err');
        let out = '', cur = null, buf = '';
        const flush = () => { if (buf) out += cur ? `<span class="tc-hl-${cur}">${esc(buf)}</span>` : esc(buf); buf = ''; };
        for (let i = 0; i < s.length; i++) { if (cls[i] !== cur) { flush(); cur = cls[i]; } buf += s[i]; }
        flush();
        return out + '&#8203;';
    }

    /* ═════ les propositions ═════ */
    const PICK = {lieu: 'place', autour: 'place', ascendants: 'person', descendants: 'person'};
    const SUGGEST = ['nom', 'prenom', 'metier', 'metierpere', 'evenement', 'etiquette', 'liste', 'panier', 'branche', 'enquete', 'cote'];
    const FIXED = {
        pendant: [['guerre', 'pendant une guerre'], ['épidémie', 'pendant une épidémie'], ['famine', 'pendant une famine'], ['hiver', 'pendant un hiver terrible'], ['révolution', 'pendant la Révolution']],
        'lieu-de': [['naissance', 'lieu de naissance'], ['décès', 'lieu de décès'], ['mariage', 'lieu de mariage']],
        sexe: [['femme', 'femmes'], ['homme', 'hommes']], statut: [['décédé', 'décédés'], ['vivant', 'vivants'], ['à-vérifier', 'statut à vérifier']],
        avec: [['source', 'avec une source'], ['photo', 'avec une photo'], ['texte', 'avec du texte lu'], ['favori', 'favori'], ['succession', 'avec une succession'], ['migration', 'a migré'], ['etranger', 'à l’étranger'], ['2-sources', 'au moins 2 sources'], ['personne', 'personne identifiée'], ['mpf', 'mort pour la France']],
        sans: [['source', 'sans source'], ['photo', 'sans photo'], ['texte', 'sans texte lu'], ['date', 'sans date'], ['lieu', 'sans lieu'], ['parents', 'sans parents'], ['conjoint', 'sans conjoint'], ['enfants', 'sans enfants'], ['coordonnees', 'lieu imprécis'], ['lien', 'rattaché à aucune fiche']],
        type: [['acte', 'actes'], ['photo', 'photos'], ['carte', 'cartes postales'], ['lettre', 'lettres']], format: [['image', 'images'], ['pdf', 'PDF'], ['son', 'sons'], ['vidéo', 'vidéos']],
        dans: [['personnes', 'Personnes'], ['sources', 'Sources et transcriptions'], ['documents', 'Documents et photos'], ['enquêtes', 'Enquêtes'], ['fiches', 'Fiches'], ['lieux', 'Lieux'], ['atelier', 'Atelier, Journal, Paniers'], ['successions', 'Successions'], ['données', 'Données installées']],
        date: [['approx', 'date approximative']],
    };
    // 🔎 « pers » : les valeurs à choix et les personnes à proposer
    Object.assign(PICK, {cousins: 'person', ligneepere: 'person', ligneemere: 'person', contemporains: 'person', memelieu: 'person'});
    FIXED.dans.push(['cartes', 'Cartes et diagrammes'], ['trésors', 'Trésors'], ['corbeille', 'Corbeille']);
    Object.assign(FIXED, {mois: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'].map(m => [m, m]),
        jour: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map(d => [d, d]), saison: [['hiver', 'décembre à février'], ['printemps', 'mars à mai'], ['été', 'juin à août'], ['automne', 'septembre à novembre']],
        calendrier: [['républicain', 'calendrier républicain'], ['julien', 'calendrier julien'], ['grégorien', 'calendrier grégorien']],
        champ: [['nom', 'le nom'], ['prénom', 'le prénom'], ['métier', 'le métier'], ['note', 'les notes'], ['lieu', 'le lieu'], ['titre', 'le titre']],
        lire: [['fautes', 'fautes tolérées dans les noms'], ['prénoms', 'variantes de prénoms'], ['anciens-noms', 'anciens noms de lieux']]});
    // 🔎 « fam » (lib/tout_chercher_fam.php : tc_fam_bar_keys) : lieux, famille, actes, métiers
    KEYS.push(['zone', 'zone', 'Une zone dessinée sur la carte : zone:"45.1,1.2;45.3,1.2;45.2,1.5"'], ['altitude', 'altitude', 'L’altitude du lieu, en mètres : altitude:1000..'],
        ['rang', 'rang', 'Le rang parmi les enfants : aîné, cadet, benjamin, unique'], ['acte', 'acte', 'Le type d’acte : naissance, baptême, mariage, décès, sépulture, notarial…'],
        ['registre', 'registre', 'Le registre : paroissial, état-civil, notarial, recensement…'], ['cité', 'cite', 'Cité dans un acte comme : parrain, témoin, déclarant, tout'],
        ['preuve', 'preuve', 'La preuve : prouvée, probable, possible, réfutée, à-vérifier'], ['signé', 'signe', 'A signé un acte : signé:oui ou signé:non (ne sait signer)'],
        ['famille-métier', 'famillemetier', 'La famille de métier : agriculture, artisanat, commerce, clergé…'], ['langue', 'langue', 'La langue de l’acte : langue:latin'],
        ['diplôme', 'diplome', 'Un diplôme : diplôme:oui ou diplôme:bac']);
    Object.assign(ALIASES, {'type-acte': 'acte', typeacte: 'acte', 'cite-comme': 'cite', citecomme: 'cite'});
    WRITE.zone = 'zone'; WRITE.altitude = 'altitude'; WRITE.rang = 'rang'; WRITE.acte = 'acte'; WRITE.registre = 'registre'; WRITE.cite = 'cité'; WRITE.preuve = 'preuve'; WRITE.signe = 'signé';
    WRITE.famillemetier = 'famille-métier'; WRITE.langue = 'langue'; WRITE.diplome = 'diplôme';
    Object.assign(FLAG.avec, {veuf: 'veuf', veuve: 'veuf', 'enfant-naturel': 'naturel', naturel: 'naturel', placement: 'placement', place: 'placement', adopte: 'placement', adoption: 'placement',
        jumeau: 'jumeau', jumeaux: 'jumeau', jumelle: 'jumeau', 'mariage-cousins': 'mariagecousins', 'famille-recomposee': 'recompose', recomposee: 'recompose', implexe: 'implexe',
        'commune-disparue': 'communedisparue', contradiction: 'contradiction', contradictions: 'contradiction', 'sources-contradictoires': 'contradiction', 'mention-marginale': 'marge', marge: 'marge',
        'changement-metier': 'chgmetier', 'metier-disparu': 'metierdisparu', proprietaire: 'proprietaire', noble: 'noble', noblesse: 'noble', clerge: 'clerge', elu: 'elu', 'sait-lire': 'saitlire'});
    FLAG.sans.signature = 'signe'; FLAG.avec.signature = 'signe';
    FIXED.avec.push(['veuf', 'veuf ou veuve'], ['enfant-naturel', 'enfant naturel'], ['placement', 'placé ou adopté'], ['jumeau', 'jumeau ou jumelle'], ['mariage-cousins', 'mariage entre cousins'],
        ['famille-recomposee', 'famille recomposée'], ['implexe', 'implexe (ancêtre présent plusieurs fois)'], ['commune-disparue', 'commune disparue'], ['contradiction', 'sources contradictoires'],
        ['mention-marginale', 'mention marginale'], ['changement-metier', 'a changé de métier'], ['metier-disparu', 'métier disparu'], ['proprietaire', 'propriétaire'], ['noble', 'noble'],
        ['clerge', 'clergé'], ['elu', 'élu'], ['sait-lire', 'sait lire']);
    Object.assign(FIXED, {rang: [['aîné', 'l’aîné(e)'], ['cadet', 'ni l’aîné ni le dernier'], ['benjamin', 'le benjamin, la benjamine'], ['unique', 'enfant unique']],
        acte: [['naissance', 'naissance'], ['baptême', 'baptême'], ['mariage', 'mariage'], ['décès', 'décès'], ['sépulture', 'sépulture'], ['notarial', 'acte notarié'], ['notoriété', 'acte de notoriété'], ['recensement', 'recensement'], ['militaire', 'militaire'], ['lettre', 'lettre'], ['autre', 'autre']],
        registre: [['paroissial', 'registre paroissial'], ['état-civil', 'état civil'], ['notarial', 'notarié'], ['recensement', 'recensement'], ['militaire', 'militaire'], ['cadastre', 'cadastre'], ['judiciaire', 'judiciaire'], ['hospitalier', 'hospitalier'], ['presse', 'presse'], ['correspondance', 'correspondance'], ['autre', 'autre']],
        'cité': [['parrain', 'parrain ou marraine'], ['témoin', 'témoin'], ['déclarant', 'déclarant'], ['tout', 'parrain, témoin ou déclarant']],
        preuve: [['prouvée', 'prouvé'], ['probable', 'probable'], ['possible', 'possible'], ['réfutée', 'réfuté'], ['à-vérifier', 'à vérifier']], 'signé': [['oui', 'a signé'], ['non', 'ne sait signer']],
        'famille-métier': [['agriculture', 'agriculture et forêt'], ['artisanat', 'artisanat'], ['industrie', 'industrie, mines'], ['commerce', 'commerce'], ['transports', 'transports et mer'], ['services', 'services, domestiques'], ['armée', 'armée et police'], ['clergé', 'clergé'], ['libérales', 'professions libérales, école, administration'], ['rentiers', 'rentiers, rangs et statuts'], ['foyer', 'au foyer, sans profession']]});
    // 🔎 « work » (lib/tout_chercher_work.php : tcw_bar_keys) : documents, militaire, biens, ADN, contexte, mon travail, qualité
    KEYS.push(['pages', 'pages', 'Le nombre de pages d’un document : pages:3, pages:2..10'], ['durée', 'duree', 'La durée d’un son ou d’une vidéo, en minutes : durée:5..30'],
        ['classe', 'classe', 'La classe (fiche matricule) : classe:1912, classe:1910..1915'], ['régiment', 'regiment', 'Le régiment, l’unité : régiment:126'],
        ['dot', 'dot', 'Une dot ou un montant d’un acte, en euros d’aujourd’hui : dot:5000..'], ['cm', 'cm', 'L’ADN partagé avec une correspondance, en cM : cm:100..400'],
        ['haplogroupe', 'haplogroupe', 'L’haplogroupe (Y ou mt), par le début : haplogroupe:R1b'], ['état-enquête', 'etatenquete', 'L’état de l’enquête : en-cours, en-pause, terminée'],
        ['importé', 'importe', 'Ajouté par un import (les 20 derniers) ou les archives en ligne : importé:gallica'], ['saisi-par', 'saisipar', 'Saisi par un compte de la famille : saisi-par:Mamie'],
        ['liturgie', 'liturgie', 'Pendant le Carême ou l’Avent : liturgie:carême'], ['météo', 'meteo', 'Le temps du jour (packs météo) : pluie, neige, gel, chaleur, sec'],
        ['rempli', 'rempli', 'La fiche remplie à plus de N % : rempli:>80']);
    Object.assign(ALIASES, {montant: 'dot', haplo: 'haplogroupe', 'etat-enquete': 'etatenquete', 'saisi-par': 'saisipar'});
    Object.assign(WRITE, {pages: 'pages', duree: 'durée', classe: 'classe', regiment: 'régiment', dot: 'dot', cm: 'cm', haplogroupe: 'haplogroupe', etatenquete: 'état-enquête', importe: 'importé',
        saisipar: 'saisi-par', liturgie: 'liturgie', meteo: 'météo', rempli: 'rempli'});
    Object.assign(FLAG.avec, {'doublon-image': 'dupimg', 'doublon-d-image': 'dupimg', blesse: 'blesse', blessure: 'blesse', testament: 'testament', adn: 'adn', 'teste-adn': 'adn', 'meme-jour': 'memejour',
        tache: 'tache', taches: 'tache', epingle: 'epingle', 'vu-recemment': 'vu', pistes: 'pistes', piste: 'pistes', 'acte-manquant': 'actemanquant', 'fin-de-ligne': 'findeligne',
        incoherence: 'incoh', doublon: 'doublon', 'doublon-possible': 'doublon', homonyme: 'homonyme', 'a-verifier': 'averifier', hypothese: 'hypothese', 'a-relire': 'arelire'});
    FIXED.avec.push(['doublon-image', 'doublon d’image (même fichier)'], ['blessé', 'blessé ou gazé (poilu)'], ['testament', 'a fait un testament'], ['adn', 'testé ADN'],
        ['même-jour', 'le même jour qu’un événement de l’histoire'], ['tâche', 'tâche ouverte'], ['épinglé', 'épinglé'], ['vu-récemment', 'vu récemment'], ['pistes', 'pistes à creuser'],
        ['acte-manquant', 'acte manquant'], ['fin-de-ligne', 'fin de ligne'], ['incohérence', 'incohérence'], ['doublon', 'doublon possible'], ['homonyme', 'homonyme'],
        ['à-vérifier', 'à vérifier'], ['hypothèse', 'hypothèse en cours'], ['à-relire', 'à relire']);
    Object.assign(FIXED, {'état-enquête': [['en-cours', 'en cours'], ['en-pause', 'en pause'], ['terminée', 'terminée']], liturgie: [['carême', 'pendant le Carême'], ['avent', 'pendant l’Avent']],
        'météo': [['pluie', 'un jour de pluie'], ['neige', 'un jour de neige'], ['gel', 'un jour de gel'], ['chaleur', '30 °C et plus'], ['sec', 'un jour sans pluie']]});
    /** ce qu'il faut proposer au curseur : {kind, q, mode: 'key'|'value', key, from, to} | null */
    function askAt(input) {
        const s = input.value, at = input.selectionStart ?? s.length, before = s.slice(0, at);
        if (problemInQuote(before)) {
            const m = before.match(/(^|[\s(])([\p{L}][\p{L}\-]*):"([^"]*)$/u);
            if (!m) return null;
            const c = canon(m[2]); if (!c) return null;
            return valueAsk(c, m[2], m[3], at - m[3].length - 1, at, s);
        }
        let m = before.match(/(^|[\s(])([\p{L}][\p{L}\-]*):([^\s()"«]*)$/u);
        if (m) { const c = canon(m[2]); if (!c) return null; return valueAsk(c, m[2], m[3], at - m[3].length, at, s); }
        m = before.match(/(^|[\s(])([\p{L}][\p{L}\-]{1,})$/u);
        if (m && !/^(ET|OU|SAUF)$/.test(m[2])) {
            const f = fold(m[2]), keys = KEYS.filter(([w]) => fold(w).startsWith(f) && fold(w) !== f);
            if (keys.length) return {mode: 'key', kind: 'key', q: m[2], keys, from: at - m[2].length, to: at, min: 2};
        }
        return null;
    }
    const problemInQuote = s => ((s.match(/"/g) || []).length % 2) === 1;
    function valueAsk(c, written, v, from, at, s) {
        // la valeur va jusqu'au prochain espace (ou guillemet fermant)
        let to = at; const rest = s.slice(at), quoted = s[from - 1] === '"';
        const mm = quoted ? rest.match(/^[^"]*"?/) : rest.match(/^[^\s()]*/); if (mm) to = at + mm[0].length;
        if (quoted) from -= 1;
        if (PICK[c]) return {mode: 'value', kind: PICK[c], key: c, written, q: v, from, to, min: 2};
        if (SUGGEST.includes(c)) return {mode: 'value', kind: 'value', key: c, written, q: v, from, to, min: c === 'nom' || c === 'prenom' ? 1 : 0};
        const fx = FIXED[WRITE[c]] || FIXED[c];
        if (fx) return {mode: 'value', kind: 'fixed', key: c, written, q: v, from, to, min: 0, fixed: fx};
        return null;
    }
    async function fetchAsk(ask) {
        if (ask.mode === 'key') {
            return {head: T('{n} clés', {n: ask.keys.length}), groups: [{key: 'keys', label: T('Clés de recherche'), total: ask.keys.length, items: ask.keys.slice(0, 10).map(([w, k, help], i) => ({id: i + 1, kind: 'key', title: `${w}:`, meta: T(help), icon: '🔑', _key: k}))}]};
        }
        if (ask.kind === 'fixed') {
            const f = fold(ask.q), items = ask.fixed.filter(([v, l]) => !f || fold(v).startsWith(f) || fold(T(l)).includes(f)).map(([v, l], i) => ({id: i + 1, kind: 'value', title: v, meta: T(l), icon: '•'}));
            return {head: T('{n} propositions', {n: items.length}), groups: items.length ? [{key: 'base', label: T('Valeurs possibles'), total: items.length, items}] : []};
        }
        if (ask.kind === 'value') return A().api('tout_chercher_suggest', {k: ask.key, q: ask.q});
        return null; // lieux, personnes : picker_search (la liste standard)
    }
    /** relie la barre : calque, faute dite tout de suite, propositions. opts = {onChange(q)} */
    function attach(input, opts = {}) {
        const wrap = input.closest('.tc-qwrap'), hl = wrap?.querySelector('.tc-hl'), err = opts.errBox || null;
        const repaint = () => {
            if (hl) { hl.innerHTML = paint(input.value); hl.scrollLeft = input.scrollLeft; }
            const p = problem(input.value);
            if (err) { err.hidden = !p; err.textContent = p ? `⚠ ${p.msg}` : ''; }
        };
        input.addEventListener('input', repaint);
        input.addEventListener('scroll', () => { if (hl) hl.scrollLeft = input.scrollLeft; });
        ['keyup', 'click', 'select'].forEach(ev => input.addEventListener(ev, () => { if (hl) hl.scrollLeft = input.scrollLeft; }));
        repaint();
        const P = window.LCNDA_PICKER;
        let sg = null;
        if (P?.pickerSuggest) {
            sg = P.pickerSuggest(input, {
                anchor: wrap || input,
                ask: () => askAt(input),
                fetch: ask => (ask.kind === 'place' || ask.kind === 'person' ? A().api('picker_search', {kind: ask.kind, q: ask.q, offset: 0, limit: 8}) : fetchAsk(ask)),
                onPick: (it, ask) => {
                    const s = input.value;
                    let put, caret;
                    if (ask.mode === 'key') { put = it.title; caret = ask.from + put.length; }
                    else {
                        const raw = ask.kind === 'place' ? (it.name || it.title) : ask.kind === 'person' ? String(it.title || '').replace(/\s*\(.*$/, '') : it.title;
                        const v = ask.key === 'avec' || ask.key === 'sans' ? raw : quote(raw);
                        put = v + ' '; caret = ask.from + put.length;
                    }
                    input.value = s.slice(0, ask.from) + put + s.slice(ask.to).replace(/^\s+/, ask.mode === 'key' ? '' : '');
                    input.setSelectionRange(caret, caret);
                    repaint(); opts.onChange?.(input.value);
                    if (ask.mode === 'key') sg.refresh();
                },
            });
            input.addEventListener('input', () => sg.refresh());
            input.addEventListener('focus', () => sg.refresh());
        }
        return {repaint, suggest: sg, close: () => sg?.close(), isOpen: () => !!sg?.isOpen()};
    }

    ext.tcBar = {KEYS, WRITE, canon, tokens, setField, removeWhere, chipOf, flagOf, hasFlag, quote, problem, paint, attach, fold, FIXED};
})();
