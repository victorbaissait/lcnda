/* LCNDA — 📦 Champs « tout faits » et 🔗 champs liés (champs-plus-4, lot G) pour les blocs faits soi-même (Réglages → Éditeur de blocs).
 *
 * 📦 Un tout fait n'est PAS une nouvelle sorte de champ : c'est un 🔁 Groupe de champs (36, heritage-champs-plus-d.js) déjà garni de
 *    sous-champs, posé d'un clic depuis la catégorie « 📦 Tout faits » de la palette, puis modifiable comme tout groupe (chaque morceau se
 *    renomme, se règle, se retire, s'ajoute). Pas de doublon : quand un modèle de bloc existe déjà (« Maison de famille », « Sépulture »,
 *    « Contrat de mariage », « Inventaire après décès »…), le tout fait reprend ses champs (ext.blockTemplates, ext.blocModels).
 *    « Lieu et date » n'est pas un groupe : c'est le champ 📍 Lieu avec son réglage « Avec la date » (fusion des doublons, existait déjà).
 *    « Mes tout faits » : un groupe réglé s'enregistre comme tout fait (📦 Enregistrer comme tout fait), se renomme, se supprime (↶ Annuler) ;
 *    clé genealogie-champs-toutfaits (« 💾 Réglages enregistrés »). Un tout fait posé est une copie : changer ou supprimer un tout fait ne
 *    touche jamais un bloc déjà fait ni ses valeurs.
 *    Réglages en plus du groupe (rangés seulement s'ils servent, serveur : lib/champs_plus_toutfaits.php) : sumKey (le total d'un sous-champ
 *    Nombre, tout seul : inventaire après décès, frais), priv (🔒 privé, comme la note privée : santé ; rien de montré pour une personne
 *    vivante ou confidentielle, jamais imprimé, exporté ni en consultation).
 * 🔗 85 Liaison : réglage commun « Lié à une donnée de l'app » d'un champ ou d'un sous-champ Texte, Texte long, Date ou Lieu : il lit la
 *    personne de la fiche, ou la personne, l'événement, la source choisis dans un autre champ du bloc (ou de la même ligne) : nom, métier,
 *    date et lieu de naissance, baptême, mariage, décès, inhumation ; date, lieu, titre d'un événement ; titre, auteur, cote, notaire,
 *    dépôt d'une source. Le serveur relit la valeur à chaque affichage (changée ailleurs = changée ici). Dans « Remplir », changer une
 *    valeur liée propose « ✎ Modifier aussi dans la fiche » (la donnée d'origine, ↶ Annuler) ou « ⛓ Détacher (garder ma valeur) » ;
 *    enregistrer sans choisir détache (rien n'est perdu). Source disparue : dernière valeur connue gardée, marquée ⚠.
 *    Kiosque / invités : lecture seule, jamais la donnée d'une personne vivante ou confidentielle.
 * Branché par trois petits crochets : LCNDA_FIELDS.paletteExtra / settingsExtra (registre), subSettingsExtra (heritage-champs-plus-d.js),
 *    et ext.toutFaits.make (heritage-more.js : un clic de la palette « tf:… »). Essais : tests/test-champs-toutfaits.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, arr, obj, fold} = F;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const KEY = 'genealogie-champs-toutfaits';
    const undo = (msg, back, again) => { if (A().undoToast) A().undoToast(msg, {undo: back, redo: again}); else A().toast?.(msg); };
    const rk = () => 's' + Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, '0');

    /* ═════════ 🔗 ce qu'un champ peut lire ═════════ [clé, genre de source, sorte de valeur, intitulé] */
    const WHAT = [
        ['name', 'person', 'text', 'Prénom et nom'], ['first_name', 'person', 'text', 'Prénom'], ['last_name', 'person', 'text', 'Nom de famille'], ['occupation', 'person', 'text', 'Métier'],
        ['birth_date', 'person', 'date', 'Date de naissance'], ['birth_place', 'person', 'place', 'Lieu de naissance'], ['bapt_date', 'person', 'date', 'Date du baptême'], ['bapt_place', 'person', 'place', 'Lieu du baptême'],
        ['marr_date', 'person', 'date', 'Date du mariage'], ['marr_place', 'person', 'place', 'Lieu du mariage'], ['death_date', 'person', 'date', 'Date du décès'], ['death_place', 'person', 'place', 'Lieu du décès'],
        ['buri_date', 'person', 'date', 'Date de l’inhumation'], ['buri_place', 'person', 'place', 'Lieu de l’inhumation'],
        ['ev_date', 'event', 'date', 'Date de l’événement'], ['ev_place', 'event', 'place', 'Lieu de l’événement'], ['ev_title', 'event', 'text', 'Nom de l’événement'],
        ['src_title', 'source', 'text', 'Titre de la source'], ['src_author', 'source', 'text', 'Auteur de la source'], ['src_cote', 'source', 'text', 'Cote de la source'], ['src_notary', 'source', 'text', 'Notaire de la source'], ['src_agency', 'source', 'text', 'Dépôt de la source'],
    ];
    const WHAT_BY = Object.fromEntries(WHAT.map(w => [w[0], w]));
    const LINK_TYPES = ['text', 'longtext', 'date', 'place'];
    const FROM_KIND = {person: 'person', people: 'person', event: 'event', sourceref: 'source'};
    const fits = (w, type) => (type === 'date' ? w[2] === 'date' : type === 'place' ? w[2] === 'place' : true);
    const whatOptions = (kind, type, cur) => WHAT.filter(w => w[1] === kind && fits(w, type)).map(w => `<option value="${w[0]}" ${w[0] === cur ? 'selected' : ''}>${esc(T(w[3]))}</option>`).join('');
    const whatLabel = k => (WHAT_BY[k] ? T(WHAT_BY[k][3]) : '');

    /* ═════════ 📦 le catalogue ═════════
     * from : 'app:<bloc de l'Éditeur>' ou 'model:<modèle de bloc>' (leurs champs repris, ceux qui vont dans un groupe) ; pre / sub / add :
     * [sorte, intitulé, choix, {id, cond: [id, op, valeur], link: ['self' | id, quoi], req, sum}] ; tweak : {intitulé: {opts, link…}} ;
     * pick : les intitulés gardés ; row : le nom d'une ligne ; priv : 🔒 privé ; field : une sorte seule (pas un groupe). Au plus 12 sous-champs. */
    const SRC = ['text', 'Source (cote, registre, page)'];
    const TF = [
        {id: 'placedate', icon: '📌', name: 'Lieu et date', help: 'Où et quand, ensemble (le champ Lieu avec la date)', field: 'placedate'},
        {id: 'range', icon: '↔️', name: 'Fourchette de valeurs', help: 'Au moins, au plus, et d’après quoi', sub: [['number', 'Au moins'], ['number', 'Au plus'], ['text', 'Unité'], ['text', 'D’après']]},
        {id: 'yesno_why', icon: '❔', name: 'Oui / non avec justification', help: 'Si la réponse est non, dire pourquoi (obligatoire)', sub: [['text', 'Question'], ['yesno', 'Réponse', null, {id: 'r'}], ['longtext', 'Pourquoi non ?', null, {cond: ['r', 'equals', 'non'], req: true}]]},
        {id: 'godparents', icon: '🕊️', name: 'Parrain et marraine', help: 'Qui, son lien, sa naissance et son métier lus sur sa fiche, a signé ou non', row: 'Parrain ou marraine',
            sub: [['person', 'Qui', null, {id: 'p'}], ['select', 'Rôle', ['parrain', 'marraine']], ['text', 'Lien avec l’enfant'], ['date', 'Né(e) le', null, {link: ['p', 'birth_date']}], ['text', 'Métier', null, {link: ['p', 'occupation']}], ['checkbox', 'A signé']]},
        {id: 'witnesses', icon: '✍️', name: 'Témoins', help: 'Les témoins d’un acte : âge, métier, domicile, signe ou ne sait pas signer', row: 'Témoin',
            sub: [['person', 'Témoin', null, {id: 'p'}], ['text', 'Âge déclaré'], ['text', 'Métier', null, {link: ['p', 'occupation']}], ['text', 'Domicile'], ['text', 'Lien avec la famille'], ['select', 'Signature', ['signe', 'ne sait pas signer', 'déclare ne pas savoir signer', 'non précisé']]]},
        {id: 'nickname', icon: '🏷️', name: 'Surnom, « dit »', help: 'Le surnom, pourquoi, depuis quand, d’après quoi', row: 'Surnom', sub: [['text', 'Surnom ou « dit »'], ['text', 'Pourquoi ce surnom'], ['date', 'Noté depuis'], SRC]},
        {id: 'burial', icon: '🪦', name: 'Sépulture', help: 'Cimetière, carré, concession, inscription, photo ; la date lue sur la fiche', from: 'app:Sépulture', pre: [['date', 'Inhumé le', null, {link: ['self', 'buri_date']}]], add: [['mediapick', 'Photo de la tombe']]},
        {id: 'letter', icon: '✉️', name: 'Lettre', help: 'Expéditeur, destinataire, date, lieu, texte', from: 'app:Correspondance', add: [['person', 'Destinataire'], ['text', 'Cote, où est l’original']]},
        {id: 'recipe', icon: '📖', name: 'Recette, chanson ou poème', help: 'Le texte, qui l’a transmis, pour quelle occasion', from: 'app:Mémoire familiale', tweak: {Sorte: {opts: ['recette', 'chanson', 'poème', 'comptine', 'prière', 'autre']}}, add: [['text', 'Pour quelle occasion'], ['date', 'Noté le']]},
        {id: 'interview', icon: '🎤', name: 'Dialogue, questions et réponses', help: 'Une interview : une ligne par question', row: 'Question', sub: [['text', 'Question'], ['longtext', 'Réponse'], ['person', 'Qui répond'], ['date', 'Date']]},
        {id: 'biblio', icon: '📚', name: 'Bibliographie', help: 'Livres et articles : auteur, titre, éditeur, année, pages', row: 'Ouvrage', sub: [['text', 'Auteur'], ['text', 'Titre'], ['text', 'Éditeur, revue'], ['text', 'Année'], ['text', 'Pages'], ['url', 'Lien'], ['sourceref', 'Source de la base']]},
        {id: 'archlinks', icon: '🌐', name: 'Liens d’archives en ligne', help: 'Avec la date de vérification et l’état du lien', row: 'Lien', sub: [['text', 'Site, service d’archives'], ['url', 'Lien'], ['text', 'Ce qu’on y trouve'], ['date', 'Vérifié le'], ['select', 'État', ['fonctionne', 'à revérifier', 'ne répond plus', 'déplacé']]]},
        {id: 'actref', icon: '📜', name: 'Référence d’acte', help: 'Registre, folio, vue, lien ; la cote lue dans la source', sub: [['sourceref', 'Source', null, {id: 's'}], ['text', 'Registre'], ['text', 'Folio'], ['text', 'Vue'], ['text', 'Cote', null, {link: ['s', 'src_cote']}], ['url', 'Lien vers la vue']]},
        {id: 'census', icon: '🏠', name: 'Ligne de recensement', help: 'Année, commune, adresse, place dans le ménage, âge et métier notés', from: ['app:Recensement', 'model:recensements'], add: [['text', 'Métier noté']]},
        {id: 'marriage_contract', icon: '💍', name: 'Contrat de mariage', help: 'Notaire, régime, dot, apports, témoins, clauses', from: 'model:contrat_mariage'},
        {id: 'probate', icon: '📦', name: 'Inventaire après décès', help: 'Une ligne par objet ; le total des valeurs se fait tout seul', from: 'model:inventaire', row: 'Objet', sum: 'Valeur'},
        {id: 'notarial', icon: '🖋️', name: 'Acte notarié', help: 'Nature, date, parties ; le notaire et la cote lus dans la source', sub: [['select', 'Acte', ['vente', 'testament', 'donation', 'bail', 'partage', 'obligation, prêt', 'quittance', 'procuration', 'autre']], ['date', 'Date'],
            ['sourceref', 'Source', null, {id: 's'}], ['text', 'Notaire', null, {link: ['s', 'src_notary']}], ['text', 'Cote', null, {link: ['s', 'src_cote']}], ['people', 'Parties'], ['place', 'Lieu'], ['longtext', 'Résumé']]},
        {id: 'lease', icon: '🌾', name: 'Bail, fermage', help: 'Bailleur, preneur, bien, durée, loyer', sub: [['select', 'Sorte', ['bail', 'fermage', 'métayage', 'location', 'autre']], ['person', 'Bailleur'], ['person', 'Preneur'], ['text', 'Bien loué'], ['place', 'Lieu'], ['date', 'Début'], ['text', 'Durée'], ['text', 'Loyer, redevance (tel qu’écrit)'], ['text', 'Notaire, étude'], SRC]},
        {id: 'workbook', icon: '📘', name: 'Livret ouvrier', help: 'Le livret et ses employeurs successifs', row: 'Employeur', sub: [['text', 'Numéro du livret'], ['date', 'Délivré le'], ['text', 'Délivré par'], ['text', 'Employeur'], ['place', 'Lieu'], ['date', 'Entré le'], ['date', 'Sorti le'], ['text', 'Métier, emploi'], ['text', 'Visas, observations']]},
        {id: 'idpapers', icon: '🪪', name: 'Papiers d’identité anciens', help: 'Passeport, livret, carte : numéro, délivré par, visas', from: 'model:papiers_detail', row: 'Papier'},
        {id: 'justice', icon: '⚖️', name: 'Affaire en justice', help: 'Tribunal, rôle, faits, décision, cote', from: 'model:affaires_justice', row: 'Affaire'},
        {id: 'matricule', icon: '🎖', name: 'Fiche matricule', help: 'Classe, numéro, bureau, signalement, services', from: 'app:Militaire (registre matricule)'},
        {id: 'decoration', icon: '🎖️', name: 'Décoration ou blessure', help: 'Médaille, citation, blessure : quand, où, pourquoi', from: 'app:Décorations et médailles', pre: [['select', 'Sorte', ['décoration', 'médaille', 'citation', 'blessure', 'maladie', 'autre']]], add: [['place', 'Où'], SRC]},
        {id: 'emigration', icon: '🚢', name: 'Émigration', help: 'Départ, navire, escales, arrivée, naturalisation', from: 'app:Départs et émigration'},
        {id: 'school', icon: '🎓', name: 'Scolarité', help: 'Écoles, classes, diplômes, maîtres', row: 'École', sub: [['text', 'École'], ['place', 'Lieu'], ['date', 'Du'], ['date', 'Au'], ['text', 'Classe, niveau'], ['text', 'Diplôme, certificat'], ['text', 'Maître, institutrice'], ['longtext', 'Souvenirs'], SRC]},
        {id: 'health', icon: '🩺', name: 'Santé', help: '🔒 Privé : rien de montré pour une personne vivante ; jamais imprimé, exporté ni en consultation', from: 'model:maladie', priv: true,
            pick: ['Sorte', 'Tel qu’écrit dans l’acte', 'Ce que ça voulait dire', 'Date', 'Médecin ou déclarant', 'Ce qu’on en sait', 'Source (cote, registre, page)']},
        {id: 'homes', icon: '🏘️', name: 'Domiciles successifs', help: 'Une ligne par adresse, du… au…', row: 'Domicile', sub: [['place', 'Adresse'], ['date', 'Du'], ['date', 'Au'], ['text', 'Avec qui'], SRC]},
        {id: 'journal', icon: '📓', name: 'Journal de recherche', help: 'Où j’ai cherché, quoi, ce que j’ai trouvé', row: 'Recherche', sub: [['date', 'Date'], ['text', 'Où j’ai cherché'], ['text', 'Quoi (registre, cote, années)'], ['select', 'Résultat', ['trouvé', 'rien trouvé', 'à revoir']], ['longtext', 'Notes']]},
        {id: 'nextlead', icon: '🧭', name: 'Prochaine piste', help: 'Où chercher ensuite, priorité, pour quand', row: 'Piste', sub: [['text', 'Piste'], ['text', 'Où chercher'], ['select', 'Priorité', ['haute', 'moyenne', 'basse']], ['date', 'Pour le'], ['select', 'État', ['à faire', 'en cours', 'faite']]]},
        {id: 'archreq', icon: '📮', name: 'Demande aux archives', help: 'À qui, quoi, quand, la réponse, les frais', row: 'Demande', sub: [['text', 'Service d’archives'], ['text', 'Ce que je demande'], ['date', 'Envoyée le'], ['text', 'Référence du dossier'], ['select', 'Réponse', ['en attente', 'reçue', 'refusée']], ['date', 'Réponse le'], ['number', 'Frais']]},
        {id: 'costs', icon: '💶', name: 'Frais', help: 'Une ligne par dépense ; le total se fait tout seul', row: 'Dépense', sum: 'Montant', sub: [['date', 'Date'], ['text', 'Pour quoi'], ['number', 'Montant'], ['text', 'Payé à']]},
        {id: 'imagerights', icon: '©️', name: 'Droits d’image', help: 'Auteur, droits, licence, autorisation', sub: [['text', 'Auteur de l’image'], ['select', 'Droits', ['domaine public', 'licence libre', 'autorisation écrite', 'droits réservés', 'inconnu']], ['text', 'Licence, mention à écrire'], ['person', 'Autorisé par'], ['date', 'Autorisé le'], ['text', 'Limites (pas en ligne…)']]},
        {id: 'provenance', icon: '🧾', name: 'Provenance', help: 'D’où vient le document ou l’objet, qui l’a donné, quand', sub: [['text', 'Vient de'], ['select', 'Comment', ['don', 'héritage', 'achat', 'prêt', 'copie', 'trouvé']], ['person', 'Donné par'], ['date', 'Reçu le'], ['text', 'Où est l’original'], SRC]},
        {id: 'location', icon: '🗄️', name: 'Emplacement physique', help: 'Maison, meuble, boîte, étagère, numéro d’inventaire', sub: [['text', 'Maison, pièce'], ['text', 'Meuble, boîte, classeur'], ['text', 'Étagère, rang'], ['text', 'N° d’inventaire'], ['person', 'Chez qui']]},
        {id: 'lent', icon: '🤝', name: 'Prêté à', help: 'À qui, quand, rendu quand', row: 'Prêt', sub: [['person', 'Prêté à'], ['text', 'Nom (sans fiche)'], ['date', 'Le'], ['date', 'Rendu le'], ['longtext', 'Note']]},
        {id: 'condition', icon: '🩹', name: 'État de conservation', help: 'Bon, fragile, à restaurer ; à numériser', sub: [['select', 'État', ['bon', 'fragile', 'abîmé', 'à restaurer']], ['checkbox', 'À numériser'], ['checkbox', 'Numérisé'], ['date', 'Vérifié le'], ['longtext', 'Note']]},
        {id: 'house', icon: '🏡', name: 'Maison', help: 'Adresse, période, souvenirs, photo', from: 'app:Maison de famille', row: 'Maison', add: [['date', 'Du'], ['date', 'Au'], ['mediapick', 'Photo']]},
        {id: 'quote', icon: '💬', name: 'Citation', help: 'Une phrase, qui l’a dite ou écrite, d’après quoi', row: 'Citation', sub: [['longtext', 'Citation'], ['person', 'Dite ou écrite par'], ['text', 'Où, quand'], SRC]},
        {id: 'heirloom', icon: '🏺', name: 'Objet de famille', help: 'L’objet, son histoire, qui le garde, où il est', from: 'app:Objet de famille'},
    ];

    /* ═════════ 📦 fabriquer un tout fait ═════════ */
    const NO_SUB = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto', 'privnote'];
    const subOk = t => { const d = F.get(t); return !!d && !NO_SUB.includes(t) && d.fillable !== false && !d.noGroup && !d.private; };
    const subsOf = f => { let s = f?.sub; if (typeof s === 'string') { try { s = JSON.parse(s); } catch (_) { s = []; } } return arr(s).filter(x => x && x.key); };
    const srcFields = src => {
        if (src.startsWith('app:')) { const t = arr(ext.blockTemplates?.()).find(x => x.name === src.slice(4)); return t ? arr(t.fields) : []; }
        if (src.startsWith('model:')) { const m = ext.blocModels?.byId?.(src.slice(6)); return m ? arr(m.fields) : []; }
        return [];
    };
    /** les sous-champs d'un tout fait (sans clés) : [sorte, intitulé, choix, extra] */
    function specsOf(tf) {
        const out = [...arr(tf.pre)];
        [].concat(tf.from || []).forEach(src => srcFields(src).forEach(([type, label, o]) => out.push([type, label, Array.isArray(o) ? o : null, {}])));
        out.push(...arr(tf.sub), ...arr(tf.add));
        return out;
    }
    function build(tf) {
        if (tf.field) { const R = F.get(tf.field); return R ? {key: 'f' + rk().slice(1), type: tf.field, label: T(tf.name), help: '', options: [], required: false, ...(R.defaults?.() || {}), tf: tf.id} : null; }
        const seen = new Set(), refs = {}, subs = [];
        for (const sp of specsOf(tf)) {
            const [type, label] = sp; let opts = sp[2], ex = {...obj(sp[3])};
            const tw = obj(obj(tf.tweak)[label]); if (tw.opts) opts = tw.opts; Object.assign(ex, tw);
            if (tf.pick && !tf.pick.includes(label)) continue;
            if (!subOk(type) || seen.has(fold(label))) continue;
            if (subs.length >= 12) break;
            seen.add(fold(label));
            const R = F.get(type);
            const s = {...(R.defaults?.() || {}), key: rk(), type, label: T(label), help: '', options: Array.isArray(opts) ? opts.map(o => T(o)) : (type === 'select' ? [T('Choix 1'), T('Choix 2')] : []), required: !!ex.req};
            if (ex.id) refs[ex.id] = s.key;
            if (tf.sum === label && type === 'number') refs._sum = s.key;
            subs.push([s, ex]);
        }
        subs.forEach(([s, ex]) => {
            if (ex.cond && refs[ex.cond[0]]) { s.condKey = refs[ex.cond[0]]; s.condOp = ex.cond[1]; s.condVal = ex.cond[2] || ''; } // « non » : la valeur gardée d'un Oui / non, dans toutes les langues
            if (ex.link) { const from = ex.link[0] === 'self' ? 'self' : refs[ex.link[0]]; if (from && WHAT_BY[ex.link[1]]) { s.linkFrom = from; s.linkWhat = ex.link[1]; } }
        });
        if (!subs.length) return null;
        return {key: 'f' + rk().slice(1), type: 'group', label: T(tf.name), help: '', options: [], required: false, sub: subs.map(x => x[0]), rowName: tf.row ? T(tf.row) : '',
            ...(refs._sum ? {sumKey: refs._sum} : {}), ...(tf.priv ? {priv: true} : {}), tf: tf.id};
    }

    /* ═════════ 📦 Mes tout faits (genealogie-champs-toutfaits) ═════════ */
    const cleanName = (v, n = 60) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
    function loadMine() {
        let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { o = {}; }
        return arr(o.list).filter(x => x && /^u[a-z0-9]{3,16}$/.test(String(x.id || '')) && cleanName(x.name) && x.field && typeof x.field === 'object' && subsOf(x.field).length)
            .slice(0, 60).map(x => ({id: x.id, name: cleanName(x.name), icon: cleanName(x.icon, 16) || '📦', field: x.field}));
    }
    function saveMine(list) {
        try { localStorage.setItem(KEY, JSON.stringify({v: 1, list})); } catch (_) {}
        refreshPalette();
        document.dispatchEvent(new CustomEvent('lcnda-toutfaits-changed'));
    }
    /** un tout fait (« tf:<id> » du catalogue, « tfu:<id> » des miens) → un champ neuf, copié (jamais relié au tout fait) */
    function make(v) {
        const s = String(v || '');
        if (s.startsWith('tf:')) { const tf = TF.find(x => x.id === s.slice(3)); return tf ? build(tf) : null; }
        if (s.startsWith('tfu:')) {
            const m = loadMine().find(x => x.id === s.slice(4)); if (!m) return null;
            const f = JSON.parse(JSON.stringify(m.field));
            return {...f, key: 'f' + rk().slice(1), type: 'group', label: cleanName(f.label, 80) || m.name, help: String(f.help || ''), options: [], required: false, sub: subsOf(f), tf: 'u:' + m.id};
        }
        return null;
    }

    /* ═════════ 📦 la catégorie de la palette (registre : LCNDA_FIELDS.paletteExtra) ═════════ */
    const tfBtn = (val, icon, name, help) => `<button type="button" class="button small secondary" data-be-add="${esc(val)}" title="${esc(help)}" data-fp-txt="${esc(fold(`${name} ${help} ${T('Tout faits')} tout fait`))}">${esc(icon)} ${esc(name)}</button>`;
    function paletteExtra() {
        let closed = false; try { closed = F.load().closed.includes('toutfaits'); } catch (_) {}
        const mine = loadMine();
        return `<details class="h-fp-cat h-tf-cat" data-fp-cat="toutfaits" ${closed ? '' : 'open'}><summary><span class="h-fp-cat-ico" aria-hidden="true">📦</span> ${esc(T('Tout faits'))} <small class="muted">${TF.length + mine.length}</small></summary>
            <p class="muted h-tf-intro">${esc(T('Un groupe de champs déjà prêt : tu peux ensuite changer, ajouter ou retirer chaque morceau.'))}</p>
            <div class="h-be-palette">${TF.map(tf => tfBtn('tf:' + tf.id, tf.icon, T(tf.name), T(tf.help))).join('')}</div>
            ${mine.length ? `<p class="h-tf-minehead"><strong>📦 ${esc(T('Mes tout faits'))}</strong></p><div class="h-be-palette" data-tf-mine>${mine.map(m => tfBtn('tfu:' + m.id, m.icon, m.name, T('Mon tout fait'))).join('')}</div>` : ''}
            <p class="h-tf-manage"><button type="button" class="button small secondary" data-tf-manage>⚙️ ${esc(T('Mes tout faits'))}</button> <small class="muted">${esc(T('Pour en créer un : règle un 🔁 groupe, puis « 📦 Enregistrer comme tout fait ».'))}</small></p></details>`;
    }
    function refreshPalette() {
        const cat = document.querySelector('[data-fp] [data-fp-cat="toutfaits"]'); if (!cat) return;
        const q = cat.closest('[data-fp]')?.querySelector('[data-fp-q]');
        cat.outerHTML = paletteExtra();
        if (q?.value) q.dispatchEvent(new Event('input', {bubbles: true}));
    }

    /* ═════════ ⚙ Mes tout faits : renommer, supprimer (↶ Annuler) ═════════ */
    function manageBody() {
        const mine = loadMine();
        return mine.length ? `<ul class="h-tf-mylist">${mine.map(m => `<li data-tf-my="${esc(m.id)}"><input class="h-be-icon" data-tf-myicon value="${esc(m.icon)}" maxlength="16" aria-label="${esc(T('Icône'))}"><input data-tf-myname value="${esc(m.name)}" maxlength="60" aria-label="${esc(T('Nom du tout fait'))}">
                <small class="muted">${esc(F.plural(subsOf(m.field).length, T('sous-champ'), T('sous-champs')))}</small><button type="button" class="icon-button" data-tf-mydel title="${esc(T('Supprimer ce tout fait'))}" aria-label="${esc(T('Supprimer ce tout fait'))}">🗑</button></li>`).join('')}</ul>`
            : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📦</span><span class="empty-line-text">${esc(T('Aucun tout fait à toi pour l’instant. Règle un 🔁 groupe dans un bloc, puis « 📦 Enregistrer comme tout fait ».'))}</span></p>`;
    }
    function openManage() {
        if (F.readOnly()) return null;
        const open = ext.openDialog || A().openDialog; if (!open) return null;
        return open({eyebrow: T('ÉDITEUR DE BLOCS'), title: `📦 ${T('Mes tout faits')}`, body: `<p class="muted">${esc(T('Changer ou supprimer un tout fait ne touche jamais les blocs déjà faits ni ce qui y est rempli.'))}</p><div data-tf-mybody>${manageBody()}</div>`,
            submitLabel: T('Fermer'), onSubmit: () => true,
            onOpen: d => {
                const body = d.querySelector('[data-tf-mybody]'), draw = () => { body.innerHTML = manageBody(); };
                body.addEventListener('change', e => {
                    const li = e.target.closest('[data-tf-my]'); if (!li) return;
                    const list = loadMine(), m = list.find(x => x.id === li.dataset.tfMy); if (!m) return;
                    if (e.target.matches('[data-tf-myname]')) { const n = cleanName(e.target.value); if (!n) { window.LCNDA_UI?.fail?.(e.target, T('Donne un nom au tout fait.')); return; } m.name = n; }
                    if (e.target.matches('[data-tf-myicon]')) m.icon = cleanName(e.target.value, 16) || '📦';
                    saveMine(list);
                });
                body.addEventListener('click', e => {
                    const li = e.target.closest('[data-tf-my]'); if (!li || !e.target.closest('[data-tf-mydel]')) return;
                    const list = loadMine(), at = list.findIndex(x => x.id === li.dataset.tfMy); if (at < 0) return;
                    const gone = list.splice(at, 1)[0]; saveMine(list); draw();
                    undo(T('Tout fait « {name} » supprimé.', {name: gone.name}), () => { const l = loadMine(); l.splice(Math.min(at, l.length), 0, gone); saveMine(l); draw(); }, () => { saveMine(loadMine().filter(x => x.id !== gone.id)); draw(); });
                });
            }});
    }
    document.addEventListener('click', e => { if (e.target.closest?.('[data-tf-manage]')) { e.preventDefault(); openManage(); } });

    /* ═════════ 🔁 le groupe : total tout seul, 🔒 privé, 📦 enregistrer comme tout fait ═════════ */
    const G = F.get('group');
    const numOf = v => { if (typeof v === 'number') return v; const m = String(v ?? '').replace(/\s/g, '').match(/^-?\d+(?:[.,]\d+)?$/); return m ? Number(m[0].replace(',', '.')) : NaN; };
    const sumOf = (f, rows) => { let n = 0, any = false; arr(rows).forEach(r => { const x = numOf(obj(r)[f.sumKey]); if (Number.isFinite(x)) { n += x; any = true; } }); return any ? n : null; };
    const sumSub = f => subsOf(f).find(s => s.key === f.sumKey && s.type === 'number') || null;
    const totalText = (f, rows) => { const s = sumSub(f); if (!s) return ''; const n = sumOf(f, rows); return T('Total « {name} » : {n}', {name: s.label, n: F.nf(n ?? 0, 2)}); };
    const PRIV_NOTE = 'Privé : seulement pour toi, jamais imprimé, exporté ni montré en consultation.';
    const PRIV_HID = 'Privé : rien n’est montré pour une personne vivante ou une fiche confidentielle (ce qui était noté reste gardé).';
    if (G && !G._tf) {
        G._tf = true;
        const ed = G.editorHtml, ve = G.valueEditorHtml, rv = G.readValue, rh = G.renderHtml, tt = G.toText;
        G.editorHtml = function (f, ctx) {
            const nums = subsOf(f).filter(s => s.type === 'number');
            return ed.call(this, f, ctx) + `<label>${esc(T('Total tout seul'))}<select data-be="sumKey" data-tf-sumkey><option value="">${esc(T('non'))}</option>${nums.map(s => `<option value="${esc(s.key)}" ${f.sumKey === s.key ? 'selected' : ''}>${esc(T('le total de « {name} »', {name: s.label}))}</option>`).join('')}</select></label>
                <label class="checkbox-line"><input type="checkbox" data-be="priv" ${f.priv ? 'checked' : ''}> 🔒 ${esc(T('Privé (santé…)'))} <small class="muted">(${esc(T('jamais montré pour une personne vivante, jamais imprimé ni exporté'))})</small></label>
                <p class="span-2 h-tf-saveas"><button type="button" class="button small secondary" data-tf-saveas>📦 ${esc(T('Enregistrer comme tout fait'))}</button> <small class="muted">${esc(T('Il apparaît ensuite dans la palette, catégorie 📦 Tout faits.'))}</small></p>`;
        };
        G.valueEditorHtml = function (f, v, ctx = {}) {
            if (f.priv && obj(ctx.entry?._privhid)[f.key]) return `<p class="muted h-tf-priv" data-tf-privhid>🔒 ${esc(T(PRIV_HID))}</p>`;
            if (f.priv && (v === undefined || v === null)) v = obj(ctx.entry?.private_notes)[f.key];
            let h = ve.call(this, f, v, ctx);
            if (f.sumKey && sumSub(f)) h += `<p class="h-tf-total" data-tf-total>${esc(totalText(f, v))}</p>`;
            return f.priv ? `<small class="muted h-tf-priv">🔒 ${esc(T(PRIV_NOTE))}</small>${h}` : h;
        };
        G.readValue = function (box, f, ctx) { if (box.querySelector('[data-tf-privhid]')) return undefined; return rv.call(this, box, f, ctx); };
        G.live = (box, f) => { if (!f.sumKey) return; const el = box.querySelector('[data-tf-total]'); if (!el) return; let rows = []; try { rows = rv.call(G, box, f, {}); } catch (_) { return; } el.textContent = totalText(f, rows); };
        G.renderHtml = function (f, v, ctx = {}) {
            if (f.priv) {
                if (obj(ctx.entry?._privhid)[f.key]) return `<span class="muted h-tf-priv">🔒 ${esc(T(PRIV_HID))}</span>`;
                if (v === undefined || v === null) v = obj(ctx.entry?.private_notes)[f.key];
            }
            let h = rh.call(this, f, v, ctx);
            if (h && f.sumKey && sumSub(f)) h += `<p class="h-tf-total"><strong>${esc(totalText(f, v))}</strong></p>`;
            return h && f.priv ? `<div class="h-tf-privbox"><small class="muted">🔒 ${esc(T(PRIV_NOTE))}</small>${h}</div>` : h;
        };
        G.toText = function (f, v, ctx) {
            if (f.priv) return ''; // 🔒 jamais imprimé, exporté ni cherché
            const t = tt.call(this, f, v, ctx);
            return t && f.sumKey && sumSub(f) ? `${t} ; ${totalText(f, v)}` : t;
        };
    }
    // le menu « Total tout seul » suit les sous-champs Nombre du groupe
    document.addEventListener('input', e => {
        if (!e.target.matches?.('[data-gs] > [data-be="sub"]')) return;
        const grid = e.target.closest('.form-grid'), sel = grid?.querySelector('[data-tf-sumkey]'); if (!sel) return;
        const cur = sel.value, nums = subsOf({sub: e.target.value}).filter(s => s.type === 'number');
        sel.innerHTML = `<option value="">${esc(T('non'))}</option>${nums.map(s => `<option value="${esc(s.key)}" ${cur === s.key ? 'selected' : ''}>${esc(T('le total de « {name} »', {name: s.label}))}</option>`).join('')}`;
        if (sel.value !== cur) sel.dispatchEvent(new Event('change', {bubbles: true}));
    });
    // 📦 Enregistrer comme tout fait (le groupe tel qu'il est réglé dans l'Éditeur)
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-tf-saveas]'); if (!b || F.readOnly()) return;
        const row = b.closest('.h-be-field') || b.closest('.form-grid')?.parentElement; if (!row) return;
        const sub = subsOf({sub: row.querySelector('[data-gs] [data-be="sub"]')?.value || '[]'});
        if (!sub.length) { A().toast?.(T('Ajoute d’abord au moins un sous-champ.'), 'error'); return; }
        const label = cleanName(row.querySelector('[data-be="label"]')?.value || '', 80) || T('Mon tout fait');
        const field = {type: 'group', label, sub, rowName: cleanName(row.querySelector('[data-be="rowName"]')?.value || '', 40)};
        const sk = row.querySelector('[data-tf-sumkey]')?.value; if (sk) field.sumKey = sk;
        if (row.querySelector('[data-be="priv"]')?.checked) field.priv = true;
        const id = 'u' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 5).replace(/[^a-z0-9]/g, '0');
        const list = loadMine(); list.push({id, name: cleanName(label), icon: '📦', field}); saveMine(list);
        undo(T('« {name} » enregistré dans 📦 Mes tout faits.', {name: label}), () => saveMine(loadMine().filter(x => x.id !== id)), () => { const l = loadMine(); if (!l.some(x => x.id === id)) { l.push({id, name: cleanName(label), icon: '📦', field}); saveMine(l); } });
    });

    /* ═════════ 🔗 le réglage « Lié à une donnée de l'app » (champs : registre settingsExtra ; sous-champs : plus-d subSettingsExtra) ═════════ */
    function linkHtml(f, sibs, attr) {
        if (!f || !LINK_TYPES.includes(f.type)) return '';
        const others = arr(sibs).filter(x => x && x.key !== f.key && FROM_KIND[x.type]);
        const kindOf = k => (k === 'self' ? 'person' : FROM_KIND[others.find(x => x.key === k)?.type] || '');
        const kind = kindOf(f.linkFrom || '');
        const opt = (v, k, l) => `<option value="${esc(v)}" data-kind="${k}" ${String(f.linkFrom || '') === v ? 'selected' : ''}>${esc(l)}</option>`;
        const froms = opt('', '', T('rien : je l’écris moi-même')) + opt('self', 'person', T('la personne de la fiche')) + others.map(x => opt(x.key, FROM_KIND[x.type], T('le champ « {name} »', {name: x.label}))).join('');
        return `<details class="span-2 h-fx-beh h-tf-linkset" data-tf-linkset data-tf-ftype="${esc(f.type)}" ${f.linkFrom ? 'open' : ''}><summary>🔗 ${esc(T('Lié à une donnée de l’app'))}${f.linkFrom && f.linkWhat ? ` <small class="muted">(${esc(whatLabel(f.linkWhat))})</small>` : ''}</summary><div class="form-grid">
            <label>${esc(T('Lire la valeur dans'))}<select ${attr}="linkFrom" data-tf-linkfrom>${froms}</select></label>
            <label data-tf-whatwrap ${kind ? '' : 'hidden'}>${esc(T('Quelle donnée'))}<select ${attr}="linkWhat" data-tf-linkwhat>${kind ? whatOptions(kind, f.type, f.linkWhat) : ''}</select></label>
            <small class="muted span-2">${esc(T('Changée sur la fiche, elle change ici toute seule. Si la donnée d’origine disparaît, la dernière valeur connue est gardée (⚠).'))}</small></div></details>`;
    }
    F.settingsExtra = (f, fields) => linkHtml(f, fields, 'data-be');
    F.subSettingsExtra = (s, subs) => linkHtml(s, subs, 'data-gsbe');
    F.linkWhat = WHAT;
    document.addEventListener('change', e => {
        const sel = e.target.closest?.('[data-tf-linkfrom]'); if (!sel) return;
        const set = sel.closest('[data-tf-linkset]'), what = set?.querySelector('[data-tf-linkwhat]'), wrap = set?.querySelector('[data-tf-whatwrap]'); if (!what) return;
        const kind = sel.selectedOptions[0]?.dataset.kind || '', cur = what.value;
        what.innerHTML = kind ? whatOptions(kind, set.dataset.tfFtype, cur) : '';
        if (wrap) wrap.hidden = !kind;
        what.dispatchEvent(new Event('change', {bubbles: true}));
    });

    /* ═════════ 🔗 l'affichage : 🔗 lu à la source, ⚠ source disparue (dernière valeur connue) ═════════ */
    const vh = F.valueHtml;
    F.valueHtml = (f, v, ctx = {}) => {
        const h = vh(f, v, ctx);
        if (!h || !f?.linkFrom) return h;
        const st = obj(ctx.entry?._linked)[f.key] || obj(obj(ctx.data)._lk)[f.key];
        if (st?.st === 'gone') { const t = T('La donnée d’origine n’existe plus (ou a été vidée) : dernière valeur connue.'); return `${h} <span class="h-tf-warn" data-tf-warn title="${esc(t)}" aria-label="${esc(t)}">⚠</span>`; }
        if (st?.st === 'ok') { const t = T('Lu dans la fiche : {what}{who}', {what: whatLabel(f.linkWhat), who: st.n ? ` — ${st.n}` : ''}); return `${h} <span class="h-tf-lk" data-tf-lk title="${esc(t)}" aria-label="${esc(t)}">🔗</span>`; }
        return h;
    };

    /* ═════════ 🔗 la fenêtre « Remplir » : Modifier aussi dans la fiche, Détacher, Relier de nouveau ═════════ */
    const txt = v => String(v && typeof v === 'object' ? v.text ?? '' : v ?? '').trim();
    function addBar(it) {
        const {f, path, box} = it; if (!box || box.querySelector(':scope > [data-tf-link]')) return;
        const st = it.st || {};
        box.insertAdjacentHTML('beforeend', `<div class="h-tf-linkbar" data-tf-link="${esc(path)}" role="status"></div>`);
        const bar = box.lastElementChild, form = box.closest('form');
        const R = F.def(f.type), read = () => { try { return R.readValue(box, f, {name: `f_${f.key}`, form}); } catch (_) { return undefined; } };
        const el = () => box.querySelector(`[name="f_${f.key}"]`);
        let base = txt(read()), baseRaw = el()?.value ?? '', act = '', state = st.st || 'new', last = '';
        const who = st.n ? ` — ${st.n}` : '', what = whatLabel(f.linkWhat);
        const btn = (a, l, cls = 'secondary') => `<button type="button" class="button small ${cls}" ${a}>${esc(l)}</button>`;
        const draw = () => {
            const changed = txt(read()) !== base;
            if (act === 'pushed' && changed) act = '';
            bar.dataset.tfAct = act; bar.dataset.tfSt = state; bar.dataset.tfChanged = changed ? '1' : '';
            let h;
            if (act === 'off') h = `<span>⛓ ${esc(T('Détaché : ta valeur est gardée telle quelle.'))}</span>`;
            else if (state === 'off' && act !== 'on') h = `<span>⛓ ${esc(T('Détaché : ta valeur est gardée telle quelle.'))}</span> ${btn('data-tf-on', `🔗 ${T('Relier de nouveau')}`)}`;
            else if (act === 'on') h = `<span>🔗 ${esc(T('Relié de nouveau : la valeur sera lue dans la fiche à l’enregistrement.'))}</span>`;
            else if (state === 'gone') h = `<span>⚠ ${esc(T('La donnée d’origine n’existe plus : la dernière valeur connue est gardée.'))}</span> ${btn('data-tf-off', `⛓ ${T('Détacher (garder ma valeur)')}`)}`;
            else if (state === 'ok' && changed) h = `<span>🔗 ${esc(T('Valeur liée changée :'))}</span> ${btn('data-tf-push', `✎ ${T('Modifier aussi dans la fiche')}`, '')} ${btn('data-tf-off', `⛓ ${T('Détacher (garder ma valeur)')}`)} ${btn('data-tf-reset', `↺ ${T('Remettre')}`)}`;
            else if (state === 'ok') h = `<span class="muted">🔗 ${esc(T('Lu dans la fiche : {what}{who}', {what, who}))}</span>`;
            else if (state === 'hid') h = `<span class="muted">🔒 ${esc(T('Donnée cachée (personne vivante ou confidentielle).'))}</span>`;
            else h = `<span class="muted">🔗 ${esc(T('Lié : {what}, lu tout seul dans la fiche à l’enregistrement.', {what}))}</span>`;
            if (h !== last) { last = h; bar.innerHTML = h; } // pas redessinée pour rien : un clic sur un bouton n'est pas perdu (« change » au moment du clic)
        };
        const watch = e => { if (!bar.contains(e.target)) draw(); };
        ['input', 'change', 'picker-change'].forEach(ev => box.addEventListener(ev, watch));
        bar.addEventListener('click', async e => {
            if (e.target.closest('[data-tf-off]')) { const before = act; act = 'off'; draw(); undo(T('« {name} » détaché : ta valeur est gardée.', {name: f.label}), () => { act = before; draw(); }, () => { act = 'off'; draw(); }); }
            else if (e.target.closest('[data-tf-on]')) { act = 'on'; draw(); }
            else if (e.target.closest('[data-tf-reset]')) { const x = el(); if (x) { x.value = baseRaw; x.dispatchEvent(new Event('input', {bubbles: true})); } draw(); }
            else if (e.target.closest('[data-tf-push]')) {
                const v = read(), body = {kind: st.k, id: st.id, what: f.linkWhat, value: v && typeof v === 'object' ? txt(v) : v ?? ''};
                let r; try { r = (await A().api('toutfaits_link_push', {}, {method: 'POST', body})).result; } catch (err) { A().toast?.(err.message, 'error'); return; }
                const prev = r.prev ?? '', now = r.value ?? txt(v);
                base = txt(v); act = 'pushed'; draw();
                undo(T('Modifié aussi dans la fiche : {what}.', {what}), async () => { try { await A().api('toutfaits_link_push', {}, {method: 'POST', body: {...body, value: prev}}); base = txt(prev); act = ''; draw(); } catch (err) { A().toast?.(err.message, 'error'); } },
                    async () => { try { await A().api('toutfaits_link_push', {}, {method: 'POST', body: {...body, value: now}}); base = txt(now); act = 'pushed'; draw(); } catch (err) { A().toast?.(err.message, 'error'); } });
            }
        });
        draw();
    }
    function bindLinks(form, fields, ctx) { // ctx = {entry, def} de la fenêtre « Remplir »
        if (form.dataset.tfLinks) return; form.dataset.tfLinks = '1';
        const entry = obj(ctx.entry), links = obj(entry._links), linked = obj(entry._linked), data = obj(entry.data);
        arr(fields).forEach(f => {
            if (f.linkFrom && LINK_TYPES.includes(f.type)) addBar({f, path: f.key, box: form.querySelector(`[data-fx="${f.key}"]`), st: links[f.key] === 'off' ? {st: 'off'} : linked[f.key]});
            if (f.type !== 'group') return;
            const subs = subsOf(f).filter(s => s.linkFrom && LINK_TYPES.includes(s.type)); if (!subs.length) return;
            const gbox = form.querySelector(`[data-fx="${f.key}"]`), list = gbox?.querySelector('[data-gp-rows]'); if (!list) return;
            const rows = arr(data[f.key] ?? obj(entry.private_notes)[f.key]);
            const one = li => {
                if (li.dataset.tfLk) return; li.dataset.tfLk = '1';
                const rid = li.dataset.gpRow, row = obj(rows.find(r => obj(r)._id === rid));
                subs.forEach(s => { const fk = `${f.key}__${rid}__${s.key}`, path = `${f.key}/${rid}/${s.key}`; addBar({f: {...s, key: fk, label: s.label}, path, box: li.querySelector(`[data-fx="${fk}"]`), st: links[path] === 'off' ? {st: 'off'} : obj(row._lk)[s.key]}); });
            };
            [...list.children].forEach(one);
            new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.matches('[data-gp-row]')) one(n); }))).observe(list, {childList: true});
        });
    }
    const bf = F.bindForm;
    F.bindForm = (form, fields, ctx = {}) => {
        bf(form, fields, ctx);
        try { if (ctx.def && form?.tagName === 'FORM' && !F.readOnly()) bindLinks(form, fields, ctx); } catch (e) { console.warn(e); }
    };
    const ra = F.readAll;
    F.readAll = (form, fields, ctx = {}) => {
        const r = ra(form, fields, ctx);
        if (ctx.def && form?.tagName === 'FORM') {
            const off = [], on = [];
            form.querySelectorAll('[data-tf-link]').forEach(bar => {
                const p = bar.dataset.tfLink, a = bar.dataset.tfAct || '', s = bar.dataset.tfSt || '';
                if (a === 'off' || (s === 'ok' && bar.dataset.tfChanged === '1' && a !== 'pushed')) off.push(p); // changée sans choisir : détachée (rien n'est perdu)
                else if (a === 'on') on.push(p);
            });
            if (off.length) r.data._linkOff = off;
            if (on.length) r.data._linkOn = on;
        }
        return r;
    };

    /* ═════════ le style (bordures nettes, rien ne déborde à 390 px, thème sombre) ═════════ */
    if (!document.getElementById('h-tf-style')) {
        const st = document.createElement('style'); st.id = 'h-tf-style';
        st.textContent = `.h-tf-intro{margin:4px 0 6px}.h-tf-minehead{margin:8px 0 4px}.h-tf-manage{margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-tf-linkbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:4px;font-size:.92em;min-width:0}.h-tf-linkbar>span{min-width:0;overflow-wrap:anywhere}
.h-tf-linkbar[data-tf-st="gone"]{border-left:3px solid #b26a00;padding-left:6px}.h-tf-warn{color:#b26a00;cursor:help}.h-tf-lk{font-size:.85em;cursor:help;opacity:.8}
:root[data-theme="dark"] .h-tf-warn{color:#ffc266}:root[data-theme="dark"] .h-tf-linkbar[data-tf-st="gone"]{border-left-color:#ffc266}
.h-tf-total{margin:6px 0 0}.h-tf-priv{display:block;margin-bottom:4px}.h-tf-privbox{border-left:3px solid currentColor;padding-left:8px;min-width:0}
.h-tf-saveas{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0}.h-tf-linkset [hidden]{display:none!important}
.h-tf-mylist{list-style:none;margin:0;padding:0;display:grid;gap:6px}.h-tf-mylist li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}.h-tf-mylist [data-tf-myname]{flex:1 1 10em;min-width:0}`;
        document.head.appendChild(st);
    }

    ext.toutFaits = {TF, build, make, loadMine, saveMine, openManage, paletteExtra, KEY, WHAT, LINK_TYPES, specsOf};
    F.paletteExtra = paletteExtra;
    document.dispatchEvent(new CustomEvent('lcnda-fields-changed', {detail: {type: 'toutfaits'}}));
})();
