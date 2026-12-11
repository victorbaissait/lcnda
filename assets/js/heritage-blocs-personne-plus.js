/* LCNDA — 🧩 Les blocs de la fiche « en plus » : 15 blocs de l'app pour la fiche d'une personne, faits avec le moteur des blocs à soi
 *  (Réglages → Éditeur de blocs, heritage-more.js ; serveur : lib/heritage_more.php, custom_block_defs / custom_block_entries).
 *  Un bloc de l'app est créé la première fois qu'on le pose sur une fiche (sa clé « builtin » : il n'existe qu'une fois), puis il se
 *  personnalise comme tous les blocs à soi : ✎ Personnaliser → nom, icône, couleur, champs ajoutés / retirés / rangés.
 *  Le serveur vérifie chaque champ (custom_fields_clean) et la clé (CUSTOM_BUILTINS) ; la confidentialité ne descend jamais sous celle
 *  du modèle : 🧾 Papiers d'identité (privacy « living ») jamais pour une personne vivante ou une fiche confidentielle (écran,
 *  exports, consultation) ; ⚖️ Justice (privacy « deceased ») seulement pour une personne décédée, jamais en consultation.
 *  Les blocs : 🏠 Adresses successives · 🗺 Lieux de sa vie · 🧭 Frise de vie avec le contexte · 🎵 Loisirs et passions ·
 *  🍽 Recettes et savoir-faire · 👕 Apparence au fil du temps · 🧾 Papiers d'identité · 💰 Biens et fortune · ✍️ Ses écrits ·
 *  🤝 Parrainages · 🏛 Fonctions publiques · ⚖️ Justice · ❓ À vérifier · 🔢 Sa vie en chiffres · 🎂 Dates à retenir.
 *  Déjà couverts par un bloc de la fiche (enrichi, pas de doublon) : 🏫 Scolarité → 🎓 Diplômes et formation (heritage-blocs-school.js,
 *  + la source d'une étape) ; 🐾 Ses animaux → Animaux de compagnie (heritage-pets.js) ; 🏅 Prix et distinctions locales →
 *  🏆 Concours et récompenses (heritage-blocs-awards.js, + comice, certificat, fête du village) ; 👥 Amis, voisins et témoins →
 *  🤝 Son réseau (heritage-reseau.js) ; 🩺 Santé → 🩺 Santé (heritage-sante.js).
 *  Champs « 🤖 Calculé par l'app » (type auto, calc) : places (tous ses lieux, carte + frise), context (ses événements à côté de ceux
 *  de son époque : api world_events, données livrées assets/data/monde-autour.json, sources ↗), figures (âges, enfants ; espérance de
 *  vie de son pays et de son époque seulement si monde-chiffres.json la donne, Clio-Infra), dates (anniversaires, 🔔 rappel ordinaire
 *  de l'app avec ↶ Annuler), godchildren (actes où il ou elle est témoin, parrain, marraine), amounts (montants et mesures expliqués,
 *  LCNDA_MONTANTS), witness (les actes où il ou elle est témoin).
 *  Sur la fiche : le bloc « 🧩 Blocs en plus » (plié) pose un bloc (↶ Annuler) ; rien en consultation.
 * API : window.LCNDA_EXT.bpp = {CATALOGUE, MERGED, CALCS, byKey(k), fieldsOf(cat), defBody(cat), add(pid, key), autoHtml(f, b, detail), allowed(cat, person)}.
 * Essais : tests/test-blocs-personne-plus.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.personBlocks = ext.personBlocks || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r?.result ?? r; };

    /* ═════════ le catalogue : [type, intitulé, choix ou {calc}] ═════════ */
    const SRC = [['text', 'Source (cote, registre, page)'], ['url', 'Source en ligne ↗']];
    const CATALOGUE = [
        {key: 'adresses', icon: '🏠', name: 'Adresses successives', desc: 'Où il ou elle a habité, de quand à quand, avec qui.', repeatable: 1, fields: [
            ['place', 'Adresse'], ['text', 'Commune, quartier, lieu-dit'], ['date', 'Du'], ['date', 'Au'],
            ['select', 'Statut', ['propriétaire', 'locataire', 'logé par l’employeur', 'chez un parent', 'pensionnaire', 'hospice, institution', 'autre']],
            ['text', 'Type de logement'], ['person', 'Avec qui'], ['person', 'Propriétaire ou logeur'],
            ['select', 'Connu par', ['recensement', 'acte', 'annuaire', 'lettre', 'souvenir', 'liste électorale', 'autre']],
            ['longtext', 'Souvenirs, description'], ['media', 'Photos de la maison, plans'], ...SRC, ['map', 'Carte des adresses']]},
        {key: 'lieux', icon: '🗺', name: 'Lieux de sa vie', desc: 'Tous ses lieux sur une carte et une frise, repris de la fiche.', repeatable: 0, fields: [
            ['auto', 'Tous ses lieux (carte et frise)', {calc: 'places'}], ['longtext', 'Notes sur ses lieux'], ['url', 'Source en ligne ↗']]},
        {key: 'frise_contexte', icon: '🧭', name: 'Frise de vie avec le contexte', desc: 'Ses événements à côté de ceux de son époque (sources ↗).', repeatable: 0, fields: [
            ['auto', 'Sa vie et son époque', {calc: 'context'}], ['longtext', 'Ce que l’époque a changé pour lui ou elle'], ['url', 'Source en ligne ↗']]},
        {key: 'loisirs', icon: '🎵', name: 'Loisirs et passions', desc: 'Sports, clubs, musique, associations.', repeatable: 1, fields: [
            ['select', 'Sorte', ['sport', 'musique', 'chant, chorale', 'club', 'association', 'fanfare, harmonie', 'jeu', 'lecture', 'jardinage', 'chasse, pêche', 'collection', 'bricolage', 'voyage', 'danse', 'théâtre', 'autre']],
            ['text', 'Activité'], ['text', 'Club, association, société'], ['place', 'Lieu'], ['date', 'Depuis'], ['date', 'Jusqu’à'],
            ['text', 'Rôle (membre, président, capitaine…)'], ['text', 'Résultats, prix'], ['person', 'Avec qui'], ['longtext', 'Souvenirs'],
            ['media', 'Photos, programmes, cartes de membre'], ...SRC]},
        {key: 'recettes', icon: '🍽', name: 'Recettes et savoir-faire', desc: 'Recettes, gestes, tours de main : qui les faisait, transmis par qui et à qui.', repeatable: 1, fields: [
            ['select', 'Sorte', ['recette', 'conserve', 'remède de grand-mère', 'geste de métier', 'couture, broderie', 'tricot', 'jardinage', 'bricolage', 'cuisine de fête', 'autre']],
            ['text', 'Nom'], ['person', 'Qui la faisait'], ['longtext', 'Ingrédients, matériel'], ['longtext', 'Étapes, gestes'], ['text', 'Pour combien, durée'], ['text', 'Occasion, saison'],
            ['person', 'Transmis par'], ['person', 'Transmis à'], ['text', 'Région, terroir'], ['media', 'Photos, carnet, film'], ...SRC]},
        {key: 'apparence', icon: '👕', name: 'Apparence au fil du temps', desc: 'Photos datées et signalements : taille, cheveux, yeux, signes.', repeatable: 1, fields: [
            ['date', 'Date'], ['text', 'Âge à ce moment'], ['text', 'Taille'], ['text', 'Cheveux'], ['text', 'Yeux'], ['text', 'Visage, teint'], ['text', 'Signes particuliers'],
            ['text', 'Vêtements, uniforme'], ['select', 'D’après', ['photo', 'registre matricule', 'passeport', 'signalement', 'portrait peint', 'souvenir']],
            ['media', 'Photo datée'], ...SRC]},
        {key: 'papiers', icon: '🧾', name: 'Papiers d’identité', desc: 'Livret de famille, passeport, cartes, numéros. Jamais pour une personne vivante ni une fiche confidentielle.', repeatable: 1, privacy: 'living', fields: [
            ['select', 'Papier', ['livret de famille', 'carte d’identité', 'passeport', 'livret militaire', 'carte d’électeur', 'carte de travail', 'carte d’ancien combattant', 'permis de conduire', 'carte de séjour', 'certificat de nationalité', 'autre']],
            ['text', 'Numéro'], ['date', 'Délivré le'], ['text', 'Par (mairie, préfecture, consulat)'], ['place', 'Lieu de délivrance'], ['date', 'Valable jusqu’au'],
            ['text', 'Signalement noté'], ['text', 'Où est l’original'], ['media', 'Scan'], ['longtext', 'Notes'], ['url', 'Source en ligne ↗']]},
        {key: 'biens', icon: '💰', name: 'Biens et fortune', desc: 'Propriétés, impôts, rentes, dot, achats et ventes ; montants et mesures tels qu’écrits, expliqués.', repeatable: 1, fields: [
            ['select', 'Sorte', ['maison', 'terre', 'pré', 'vigne', 'bois', 'commerce, fonds', 'bétail', 'rente', 'dot', 'impôt', 'achat', 'vente', 'héritage', 'emprunt, dette', 'autre']],
            ['text', 'Bien'], ['date', 'Date'], ['text', 'Montant (tel qu’écrit)'], ['text', 'Surface, mesure (telle qu’écrite)'], ['place', 'Lieu'],
            ['person', 'Avec (acheteur, vendeur, héritier)'], ['text', 'Notaire, étude'], ['longtext', 'Détail'], ['media', 'Acte, plan'], ...SRC,
            ['auto', 'Montants et mesures expliqués', {calc: 'amounts'}]]},
        {key: 'ecrits', icon: '✍️', name: 'Ses écrits', desc: 'Carnets, journaux, livres de comptes, poèmes, avec les scans.', repeatable: 1, fields: [
            ['select', 'Sorte', ['carnet', 'journal intime', 'livre de comptes', 'livre de raison', 'lettre', 'poème', 'chanson', 'mémoires', 'cahier de recettes', 'article', 'autre']],
            ['text', 'Titre'], ['date', 'Du'], ['date', 'Au'], ['text', 'Nombre de pages'], ['text', 'Où il se trouve'], ['person', 'Gardé par'],
            ['longtext', 'Extrait, transcription'], ['media', 'Scans'], ...SRC]},
        {key: 'parrainages', icon: '🤝', name: 'Parrainages', desc: 'Parrains, marraines et filleuls : qui ils étaient, leur lien avec la famille, reliés aux fiches.', repeatable: 1, fields: [
            ['select', 'Lien', ['son parrain', 'sa marraine', 'son filleul', 'sa filleule']], ['person', 'Personne'], ['text', 'Qui il ou elle était (métier, âge)'], ['select', 'Lien avec la famille', ['grand-parent', 'oncle', 'tante', 'frère', 'sœur', 'cousin', 'cousine', 'voisin', 'ami', 'employeur', 'aucun', 'autre']], ['date', 'Date du baptême'], ['place', 'Lieu'],
            ['text', 'Paroisse'], ['longtext', 'Notes'], ['media', 'Acte'], ...SRC, ['auto', 'Repris des actes (parrain, marraine, témoin)', {calc: 'godchildren'}]]},
        {key: 'fonctions', icon: '🏛', name: 'Fonctions publiques', desc: 'Maire, conseiller, garde champêtre, juge de paix… avec les dates.', repeatable: 1, fields: [
            ['select', 'Fonction', ['maire', 'adjoint', 'conseiller municipal', 'conseiller général', 'garde champêtre', 'garde forestier', 'juge de paix', 'greffier', 'notaire', 'huissier', 'percepteur, receveur', 'instituteur public', 'secrétaire de mairie', 'cantonnier', 'sapeur-pompier', 'syndic', 'autre']],
            ['text', 'Intitulé exact'], ['place', 'Commune, ressort'], ['date', 'Du'], ['date', 'Au'], ['select', 'Comment', ['élu', 'nommé', 'désigné', 'autre']],
            ['person', 'Prédécesseur'], ['person', 'Successeur'], ['longtext', 'Faits notés'], ['media', 'Documents'], ...SRC]},
        {key: 'justice', icon: '⚖️', name: 'Justice', desc: 'Procès, jugements, registres d’écrou. Seulement pour une personne décédée, jamais en consultation.', repeatable: 1, privacy: 'deceased', fields: [
            ['select', 'Sorte', ['procès', 'jugement', 'registre d’écrou', 'plainte', 'témoignage', 'amende', 'prison', 'bagne', 'grâce, amnistie', 'autre']],
            ['select', 'Rôle', ['accusé', 'plaignant', 'témoin', 'juré', 'victime', 'autre']], ['text', 'Juridiction'], ['date', 'Date'], ['place', 'Lieu'],
            ['longtext', 'Motif'], ['longtext', 'Décision'], ['media', 'Documents'], ...SRC]},
        {key: 'a_verifier', icon: '❓', name: 'À vérifier', desc: 'Contradictions entre sources, doutes, pistes.', repeatable: 1, fields: [
            ['select', 'Sorte', ['contradiction entre sources', 'doute', 'piste', 'hypothèse', 'erreur possible']], ['text', 'Ce qui est en question'],
            ['text', 'Une source dit'], ['text', 'Une autre source dit'], ['select', 'État', ['à vérifier', 'en cours', 'vérifié', 'abandonné']],
            ['select', 'Priorité', ['haute', 'moyenne', 'basse']], ['longtext', 'Pistes, ce qu’il faut chercher'], ['date', 'Noté le'], ...SRC]},
        {key: 'chiffres', icon: '🔢', name: 'Sa vie en chiffres', desc: 'Âge au mariage, enfants, âge au décès, calculés d’après la base.', repeatable: 0, fields: [
            ['auto', 'Sa vie en chiffres', {calc: 'figures'}], ['longtext', 'Commentaire']]},
        {key: 'dates', icon: '🎂', name: 'Dates à retenir', desc: 'Anniversaires de naissance, mariage, décès, avec un rappel si tu veux.', repeatable: 1, fields: [
            ['auto', 'Ses anniversaires', {calc: 'dates'}], ['text', 'Autre date à retenir'], ['date', 'Date'], ['longtext', 'Pourquoi']]},
    ];
    /** déjà couverts par un bloc de la fiche : on va à ce bloc (clé de defaultPersonBlocks) */
    const MERGED = [
        {key: 'scolarite', icon: '🏫', name: 'Scolarité', to: 'education', toName: '🎓 Diplômes et formation', fields: [['text', 'École'], ['date', 'Années'], ['text', 'Classe'], ['text', 'Instituteur, institutrice'], ['checkbox', 'Certificat d’études'], ['text', 'Diplômes'], ['text', 'Prix'], ['media', 'Photos de classe'], ...SRC]},
        {key: 'animaux', icon: '🐾', name: 'Ses animaux', to: 'pets', toName: '🐾 Animaux de compagnie', fields: [['text', 'Nom'], ['text', 'Espèce, race'], ['date', 'Années'], ['media', 'Photos'], ['longtext', 'Souvenirs']]},
        {key: 'prix_locaux', icon: '🏅', name: 'Prix et distinctions locales', to: 'awards', toName: '🏆 Concours et récompenses', fields: [['select', 'Sorte', ['comice agricole', 'concours', 'certificat', 'fête du village', 'autre']], ['text', 'Prix'], ['date', 'Date'], ['place', 'Lieu'], ['media', 'Diplôme, photo'], ...SRC]},
        {key: 'amis', icon: '👥', name: 'Amis, voisins et témoins', to: 'reseau', toName: '🤝 Son réseau', fields: [['person', 'Personne'], ['select', 'Lien', ['ami', 'voisin', 'témoin', 'collègue', 'autre']], ['date', 'Depuis'], ['longtext', 'Notes'], ...SRC]},
        {key: 'sante', icon: '🩺', name: 'Santé', to: 'health', toName: '🩺 Santé', fields: [['text', 'Maladie, blessure'], ['date', 'Date'], ['text', 'Épidémie de son époque'], ['person_info', 'Décès (date et lieu)'], ['text', 'Cause du décès'], ['longtext', 'Notes'], ...SRC]},
    ];
    const CALCS = [['places', '🗺 Tous ses lieux (carte et frise)'], ['context', '🧭 Sa vie à côté de son époque'], ['figures', '🔢 Sa vie en chiffres'], ['dates', '🎂 Ses anniversaires'],
        ['godchildren', '🤝 Parrain, marraine, témoin (actes)'], ['amounts', '💰 Montants et mesures expliqués'], ['witness', '✍️ Actes où il ou elle est témoin']];
    const byKey = k => CATALOGUE.find(c => c.key === k) || null;
    let seq = 0;
    const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 18);
    /** les champs prêts pour l'éditeur et le serveur (même forme que newField de heritage-more.js) */
    function fieldsOf(cat, fresh = false) {
        const seen = new Set();
        return arr(cat.fields).map(([type, label, extra], i) => {
            let key = (fresh ? 'f' + Math.random().toString(36).slice(2, 8) : `${slug(cat.key)}_${i}_${slug(label)}`).slice(0, 40); while (seen.has(key)) key += 'x'; seen.add(key);
            const o = Array.isArray(extra) ? extra : [];
            return {key, type, label, help: '', options: type === 'select' ? o.slice() : [], info: type === 'person_info' ? (/Décès/.test(label) ? 'death' : 'birth') : 'birth', from: 'self', accept: 'all', required: false,
                ...(type === 'auto' ? {calc: extra?.calc || 'figures'} : {})};
        });
    }
    /** la définition envoyée la première fois (le nom dans la langue de l'écran) */
    const defBody = cat => ({name: T(cat.name), icon: cat.icon, description: T(cat.desc), repeatable: cat.repeatable ? 1 : 0, display: 'flag', labels: 1, targets: ['person'], builtin: cat.key, privacy: cat.privacy || '', color: '', fields: fieldsOf(cat)});
    /** ce bloc est-il permis sur cette fiche ? (le serveur le vérifie aussi) */
    const isDead = p => p?.living_status === 'deceased' || !!(p?.death_year || p?.death_date);
    function allowed(cat, p) {
        const pr = cat.privacy || '';
        if (!pr) return true;
        if (!p || p.living_status === 'living' || Number(p.is_private)) return false;
        if (pr === 'deceased') return isDead(p) && !kioskOn();
        return true;
    }
    const fillable = cat => arr(cat.fields).some(([t]) => !['auto', 'map', 'person_info', 'widget', 'stat'].includes(t));

    /* ═════════ poser un bloc sur une fiche ═════════ */
    async function add(pid, key) {
        const cat = byKey(key); if (!cat || !pid) return null;
        let defs = []; try { defs = (await A().api('custom_blocks_defs')).blocks || []; } catch (_) {}
        let id = Number(defs.find(d => d.builtin === key)?.id) || 0;
        if (!id) id = Number((await post('save_custom_block_def', defBody(cat)))?.id) || 0;
        if (!id) return null;
        await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 1});
        const redraw = () => { document.dispatchEvent(new CustomEvent('lcnda-mes-blocs-changed')); ext.refreshView?.(); };
        (A().undoToast || ((m) => A().toast?.(m)))(T('Bloc « {name} » posé sur la fiche', {name: T(cat.name)}), {
            undo: async () => { await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 0}); redraw(); },
            redo: async () => { await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 1}); redraw(); }});
        redraw();
        if (fillable(cat) && cat.repeatable && ext.customBlockEntry) setTimeout(() => ext.customBlockEntry(id, 0), 350);
        return id;
    }
    async function remove(pid, id, name) {
        const redraw = () => { document.dispatchEvent(new CustomEvent('lcnda-mes-blocs-changed')); ext.refreshView?.(); };
        await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 0}); redraw();
        (A().undoToast || ((m) => A().toast?.(m)))(T('Bloc « {name} » retiré de la fiche', {name}), {
            undo: async () => { await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 1}); redraw(); },
            redo: async () => { await post('set_custom_block_flag', {person_id: pid, block_id: id, on: 0}); redraw(); }});
    }

    /* ═════════ les champs « 🤖 Calculé par l'app » ═════════ */
    const UI = () => window.LCNDA_UI || {};
    const yearOf = v => { const m = String(v ?? '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? Number(m[1]) : null; };
    const pname = p => [p?.first_name, String(p?.last_name || '').toLocaleUpperCase('fr-FR')].filter(Boolean).join(' ') || p?.owner_name || '';
    const personBtn = (id, label) => id ? `<button type="button" class="link-button bpp-plink" data-bpp-person="${Number(id)}">${esc(label)}</button>` : esc(label);
    const evYear = e => Number(e.year) || yearOf(e.date_text) || null;
    const empty = t => `<p class="bpp-none muted">${esc(t)}</p>`;
    /** 🗺 tous ses lieux : événements de la fiche + lieux écrits dans ses blocs (adresses…) ; une ligne par lieu, ses années */
    function placesOf(detail) {
        const map = new Map();
        const put = (name, lat, lon, year, what) => {
            const n = String(name || '').trim(); if (!n) return;
            const k = n.toLowerCase(), x = map.get(k) || {name: n, lat: null, lon: null, years: [], what: new Set()};
            if (x.lat == null && lat != null && lat !== '' && Number(lat) !== 0) { x.lat = Number(lat); x.lon = Number(lon); }
            if (year) x.years.push(year); if (what) x.what.add(what); map.set(k, x);
        };
        arr(detail?.events).forEach(e => put(e.place_name, e.latitude, e.longitude, evYear(e), e.type_label || ''));
        arr(detail?.heritage?.custom_blocks).forEach(b => arr(b.entries).forEach(en => arr(b.fields).forEach(f => {
            if (f.type !== 'place') return; const v = en.data?.[f.key]; if (!v?.text) return;
            const y = arr(b.fields).filter(g => g.type === 'date').map(g => yearOf(en.data?.[g.key])).find(Boolean) || null;
            put(v.text, v.lat, v.lon, y, `${b.icon || '🧩'} ${b.name}`);
        })));
        return [...map.values()].map(x => ({...x, from: x.years.length ? Math.min(...x.years) : null, to: x.years.length ? Math.max(...x.years) : null, what: [...x.what]}))
            .sort((a, b) => (a.from ?? 9999) - (b.from ?? 9999) || a.name.localeCompare(b.name));
    }
    function placesHtml(detail) {
        const list = placesOf(detail);
        if (!list.length) return empty(T('Aucun lieu noté pour l’instant : les lieux des événements et des blocs (adresses…) viendront ici.'));
        const pts = list.filter(x => x.lat != null).map((x, i) => ({lat: x.lat, lon: x.lon, label: `${x.name}${x.from ? ` (${x.from}${x.to && x.to !== x.from ? '–' + x.to : ''})` : ''}`, n: i + 1}));
        const dated = list.filter(x => x.from), a = dated.length ? Math.min(...dated.map(x => x.from)) : 0, b = dated.length ? Math.max(...dated.map(x => x.to)) + 1 : 1, span = Math.max(4, b - a);
        const bar = x => x.from ? `<span class="bpp-bar" style="left:${((x.from - a) / span * 100).toFixed(1)}%;width:${Math.max(2, ((x.to + 1 - x.from) / span * 100)).toFixed(1)}%"></span>` : '';
        const frise = `<ol class="bpp-places">${list.map(x => `<li><span class="bpp-pl-name">📍 ${esc(x.name)}</span><span class="bpp-pl-years">${x.from ? esc(x.from === x.to ? String(x.from) : `${x.from}–${x.to}`) : '—'}</span><span class="bpp-pl-track" aria-hidden="true">${bar(x)}</span><small class="bpp-pl-what muted">${esc(x.what.slice(0, 4).join(' · '))}</small></li>`).join('')}</ol>`;
        const map = pts.length && ext.miniMap ? `<div class="bpp-map">${ext.miniMap(pts, pts.length > 1 ? [{coords: pts.map(p => [p.lat, p.lon]), color: '#0066cc', dashed: true}] : [], {height: 260})}</div>` : '';
        return `<div class="bpp-places-wrap">${map}${frise}</div>`;
    }
    /** 🧭 sa vie et son époque : la frise se remplit après (api world_events, données livrées avec l'app) */
    function contextHtml(detail) {
        const p = detail?.person || {}, years = arr(detail?.events).map(evYear).filter(Boolean);
        const from = Number(p.birth_year) || (years.length ? Math.min(...years) : 0), to = Number(p.death_year) || (years.length ? Math.max(...years) : 0) || (from ? Math.min(from + 80, new Date().getFullYear()) : 0);
        if (!from) return empty(T('Il faut au moins une date (naissance, événement) pour placer sa vie dans son époque.'));
        setTimeout(fillContexts, 0);
        return `<div class="bpp-ctx" data-bpp-ctx="${Number(p.id) || 0}" data-from="${from}" data-to="${to}">${UI().spinner ? UI().spinner(T('On cherche les événements de son époque…')) : esc(T('Chargement…'))}</div>`;
    }
    const ctxCache = new Map(), ctxDetails = new Map();
    async function fillContexts() {
        for (const host of document.querySelectorAll('[data-bpp-ctx]:not([data-done])')) {
            host.dataset.done = '1';
            const from = Number(host.dataset.from), to = Number(host.dataset.to), detail = ctxDetails.get(Number(host.dataset.bppCtx)) || {};
            const k = `${from}:${to}`;
            let world = ctxCache.get(k);
            try { if (!world) { world = await A().api('world_events', {from, to}); ctxCache.set(k, world); } } catch (e) { host.innerHTML = empty(e.message || T('Les événements de l’époque ne sont pas disponibles.')); continue; }
            const mine = arr(detail.events).filter(e => evYear(e)).map(e => ({y: evYear(e), side: 'me', html: `<b>${esc(e.type_label || '')}</b>${e.date_text ? ` · ${esc(e.date_text)}` : ''}${e.place_name ? ` · 📍 ${esc(e.place_name)}` : ''}`}));
            const ws = arr(world?.events).filter(e => Number(e.level || 1) <= 2 || e.own).slice(0, 60).map(e => ({y: Number(e.from), side: 'world', html: `${esc(world.cats?.[e.cat]?.icon || '🌍')} <b>${esc(e.title)}</b>${Number(e.to) > Number(e.from) ? ` <small>(${e.from}–${e.to})</small>` : ''}${e.url ? ` <a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" class="bpp-src">${esc(e.src || T('source'))} ↗</a>` : e.src ? ` <small class="muted">${esc(e.src)}</small>` : ''}`}));
            const rows = [...mine, ...ws].sort((a, b) => a.y - b.y || (a.side === 'me' ? -1 : 1));
            if (!rows.length) { host.innerHTML = empty(T('Rien à montrer pour ces années.')); continue; }
            host.innerHTML = `<div class="bpp-ctx-head"><span>👤 ${esc(T('Sa vie'))}</span><span>🌍 ${esc(T('Son époque'))}</span></div><ol class="bpp-ctx-list">${rows.map(r => `<li class="is-${r.side}"><span class="bpp-ctx-y">${r.y}</span><span class="bpp-ctx-t">${r.html}</span></li>`).join('')}</ol>${world?.credit ? `<p class="bpp-credit muted"><small>${esc(world.credit)}${world.licence ? ` · ${esc(world.licence)}` : ''}</small></p>` : ''}`;
        }
    }
    /** 🔢 sa vie en chiffres ; l'espérance de vie de son pays seulement quand le fichier livré la donne (Clio-Infra) */
    function figures(detail) {
        const p = detail?.person || {}, by = Number(p.birth_year) || null, dy = Number(p.death_year) || null;
        const mar = arr(detail?.families).map(f => Number(f.marriage_year)).filter(Boolean).sort((a, b) => a - b);
        const kids = arr(detail?.children), ky = kids.map(c => Number(c.birth_year)).filter(Boolean).sort((a, b) => a - b);
        const out = [];
        if (by) out.push(['🎂', T('Naissance'), String(by)]);
        if (by && mar.length) out.push(['💍', T('Âge au (premier) mariage'), T('{n} ans', {n: mar[0] - by})]);
        if (arr(detail?.families).length) out.push(['👫', T('Unions'), String(arr(detail.families).length)]);
        out.push(['👶', T('Enfants'), String(kids.length)]);
        if (by && ky.length) out.push(['🍼', T('Âge au premier enfant'), T('{n} ans', {n: ky[0] - by})]);
        if (by && ky.length > 1) out.push(['🧒', T('Âge au dernier enfant'), T('{n} ans', {n: ky[ky.length - 1] - by})]);
        if (arr(detail?.siblings).length) out.push(['👥', T('Frères et sœurs'), String(arr(detail.siblings).length)]);
        if (by && dy) out.push(['🕯', T('Âge au décès'), T('{n} ans', {n: dy - by})]);
        return out;
    }
    function figuresHtml(detail) {
        const rows = figures(detail), p = detail?.person || {};
        if (!rows.length) return empty(T('Pas encore de dates pour calculer ses chiffres.'));
        const birth = arr(detail?.events).find(e => e.gedcom_tag === 'BIRT' || e.gedcom_tag === 'CHR');
        if (birth?.country && Number(p.birth_year)) setTimeout(() => fillEra(Number(p.id), birth.country, Number(p.birth_year)), 0);
        return `<dl class="bpp-figs">${rows.map(([ic, l, v]) => `<div><dt>${ic} ${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="bpp-era" data-bpp-era="${Number(p.id) || 0}"></div>`;
    }
    async function fillEra(pid, country, year) {
        const MC = ext.mondeContexte; if (!MC?.loadStats) return;
        try {
            const C = await MC.loadStats(), iso = MC.isoByName?.(C, country); if (!iso) return;
            const s = MC.statAt?.(C, iso, 'le', year); if (!s) return;
            document.querySelectorAll(`[data-bpp-era="${pid}"]`).forEach(el => { el.innerHTML = `<p class="muted"><small>📊 ${esc(T('À son époque : en {c} vers {y}, {t}.', {c: country, y: String(s.y), t: MC.statText(s.key || 'le', s.v)}))} ${esc(T('Source : Clio-Infra (chiffres des pays livrés avec l’app).'))}</small></p>`; });
        } catch (_) {}
    }
    /** 🎂 les anniversaires (naissance, mariage, décès) : le prochain jour, combien d'années ; 🔔 un rappel ordinaire de l'app */
    const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    function dates(detail, today = new Date()) {
        const out = [];
        const tags = {BIRT: ['🎂', 'naissance'], CHR: ['🎂', 'baptême'], MARR: ['💍', 'mariage'], DEAT: ['🕯', 'décès']};
        arr(detail?.events).forEach(e => {
            const t = tags[e.gedcom_tag]; if (!t) return;
            const r = UI().readDate ? UI().readDate(String(e.date_text || '')) : null;
            const k = Number(r?.k) || 0, y = Math.floor(k / 10000) || evYear(e), m = Math.floor(k / 100) % 100, d = k % 100;
            if (!y || !m || !d) return;
            let next = new Date(today.getFullYear(), m - 1, d); if (iso(next) < iso(today)) next = new Date(today.getFullYear() + 1, m - 1, d);
            out.push({icon: t[0], kind: t[1], label: e.type_label || t[1], date: e.date_text, next: iso(next), years: next.getFullYear() - y, event: e});
        });
        return out.sort((a, b) => a.next.localeCompare(b.next));
    }
    function datesHtml(detail) {
        const list = dates(detail);
        if (!list.length) return empty(T('Aucune date complète (jour, mois, année) de naissance, de mariage ou de décès.'));
        const ro = kioskOn() || Number(detail?.person?.is_locked);
        const fmt = s => new Date(`${s}T12:00:00`).toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
        return `<ul class="bpp-dates">${list.map((x, i) => `<li><span class="bpp-d-ic" aria-hidden="true">${x.icon}</span><span><b>${esc(x.label)}</b> · ${esc(x.date)}<br><small>${esc(T('Prochain anniversaire : {d} ({n} ans)', {d: fmt(x.next), n: x.years}))}</small></span>${ro ? '' : `<button type="button" class="button small secondary" data-bpp-remind="${i}" data-pid="${Number(detail?.person?.id) || 0}">🔔 ${esc(T('Rappel'))}</button>`}</li>`).join('')}</ul>`;
    }
    async function remind(pid, i) {
        const detail = ctxDetails.get(pid); const x = dates(detail)[i]; if (!x) return;
        const day = new Date(`${x.next}T12:00:00`); day.setDate(day.getDate() - 1);
        const due = iso(day) < iso(new Date()) ? x.next : iso(day), who = pname(detail.person);
        try {
            const r = await post('save_standalone_reminder', {title: `${x.icon} ${T('{what} de {who} : {n} ans', {what: x.label, who, n: x.years})} — ${x.next}`, reminder_due_at: due, reminder_mode: 'on', reminder_category: 'autre',
                notes: `${T('Posé depuis le bloc « Dates à retenir ».')}\n${T('Fiche')} : ${who} (n° ${pid})`});
            const id = Number(r?.id) || 0;
            (A().undoToast || ((m) => A().toast?.(m)))(T('🔔 Rappel posé pour le {d} (Listes → Rappels)', {d: due}), {undo: async () => { if (id) await post('delete_standalone_reminder', {id}); }});
            try { window.lcnda?.refreshReminders?.(); } catch (_) {}
        } catch (e) { A().toast?.(e.message, 'error'); }
    }
    /** 🤝 actes où il ou elle est parrain, marraine, témoin (event_witnesses) */
    function witnessHtml(detail, onlyGod) {
        const l = arr(detail?.witnessEvents).filter(e => !onlyGod || ['BAPM', 'CHR', 'BIRT'].includes(e.gedcom_tag) || /parrain|marraine|godf|godm/i.test(String(e.witness_note || '')));
        if (!l.length) return empty(onlyGod ? T('Aucun acte où il ou elle est noté parrain, marraine ou témoin d’un baptême.') : T('Aucun acte où il ou elle est noté témoin.'));
        return `<ul class="bpp-wit">${l.slice(0, 40).map(e => `<li>${esc(e.icon || '📜')} <b>${esc(e.type_label || '')}</b> ${esc(T('de'))} ${personBtn(e.person_id, e.owner_name || '')}${e.date_text ? ` · ${esc(e.date_text)}` : ''}${e.place_name ? ` · 📍 ${esc(e.place_name)}` : ''}${e.witness_note ? ` <small class="muted">(${esc(e.witness_note)})</small>` : ''}</li>`).join('')}</ul>`;
    }
    /** 💰 les montants et mesures écrits dans les lignes du bloc, expliqués (convertisseur d'autrefois, LCNDA_MONTANTS) */
    function amountsHtml(b) {
        const MT = window.LCNDA_MONTANTS; if (!MT?.scan) return '';
        const rows = [];
        arr(b?.entries).forEach(en => {
            const year = arr(b.fields).filter(f => f.type === 'date').map(f => yearOf(en.data?.[f.key])).find(Boolean) || null;
            arr(b.fields).filter(f => ['text', 'longtext'].includes(f.type)).forEach(f => {
                arr(MT.scan(String(en.data?.[f.key] || ''))).slice(0, 6).forEach(h => { let x = null; try { x = MT.explain(h, {year}); } catch (_) {} rows.push({raw: h.raw, x, year}); });
            });
        });
        if (!rows.length) return empty(T('Écris un montant ou une mesure comme dans l’acte (« trois cents livres », « un arpent ») : l’app l’expliquera ici.'));
        return `<ul class="bpp-amounts">${rows.slice(0, 30).map(r => `<li><b>${esc(r.raw)}</b>${r.year ? ` <small>(${r.year})</small>` : ''}${r.x ? ` — ${esc(r.x.title || '')}${arr(r.x.lines).length ? `<br><small>${esc(arr(r.x.lines).slice(0, 2).join(' · '))}</small>` : ''}${r.x.url ? ` <a href="${esc(r.x.url)}" target="_blank" rel="noopener noreferrer">${esc(r.x.source || T('source'))} ↗</a>` : ''}` : ''}</li>`).join('')}</ul>`;
    }
    function autoHtml(f, b, detail) {
        if (detail?.person?.id) ctxDetails.set(Number(detail.person.id), detail);
        let body = '';
        try {
            switch (f.calc) {
                case 'places': body = placesHtml(detail); break;
                case 'context': body = contextHtml(detail); break;
                case 'figures': body = figuresHtml(detail); break;
                case 'dates': body = datesHtml(detail); break;
                case 'godchildren': body = witnessHtml(detail, true); break;
                case 'witness': body = witnessHtml(detail, false); break;
                case 'amounts': body = amountsHtml(b); break;
                default: body = '';
            }
        } catch (e) { console.error(e); body = empty(T('Calcul impossible pour cette fiche.')); }
        return `<div class="bpp-auto" data-bpp-calc="${esc(f.calc)}"><span class="section-label">🤖 ${esc(f.label)}</span>${body}</div>`;
    }

    /* ═════════ la fiche : « 🧩 Blocs en plus » (plié) ═════════ */
    function paletteHtml(detail) {
        const p = detail?.person || {}, pid = Number(p.id) || 0;
        const blocks = arr(detail?.heritage?.custom_blocks), on = new Map(blocks.filter(b => b.builtin).map(b => [b.builtin, b]));
        const tile0 = c => { const b = on.get(c.key), here = b && (b.flagged || arr(b.entries).length || b.display === 'always');
            return `<button type="button" class="bpp-tile blk-pick-card${here ? ' is-on' : ''}" data-bpp-add="${esc(c.key)}" data-pid="${pid}" aria-pressed="${here ? 'true' : 'false'}" title="${esc(T(c.desc))}"><span class="blk-pick-ico" aria-hidden="true">${esc(c.icon)}</span><b>${esc(T(c.name))}</b>${here ? `<small>✓ ${esc(T('sur la fiche'))}</small>` : c.privacy ? `<small>🔒 ${esc(T(c.privacy === 'living' ? 'pas pour les vivants' : 'décédés seulement'))}</small>` : ''}</button>`; };
        // ✕ retirer un bloc posé, depuis sa case (↶ Annuler) ; un bloc qui a des lignes remplies les garde : on le dit
        const tile = c => { const b = on.get(c.key), here = b && (b.flagged || arr(b.entries).length || b.display === 'always');
            if (!here) return tile0(c);
            const n = arr(b.entries).length;
            return `<div class="bpp-tile-wrap">${tile0(c)}<button type="button" class="bpp-tile-x" data-bpp-remove="${Number(b.id)}" data-pid="${pid}" data-name="${esc(T(c.name))}" data-n="${n}" title="${esc(T('Retirer ce bloc de la fiche'))}" aria-label="${esc(T('Retirer « {name} » de la fiche', {name: T(c.name)}))}">✕</button></div>`; };
        const merged = c => `<button type="button" class="bpp-tile blk-pick-card is-merged" data-bpp-goto="${esc(c.to)}" title="${esc(T('Déjà dans le bloc {b}', {b: c.toName}))}"><span class="blk-pick-ico" aria-hidden="true">${esc(c.icon)}</span><b>${esc(T(c.name))}</b><small>→ ${esc(T(c.toName))}</small></button>`;
        const list = CATALOGUE.filter(c => allowed(c, p));
        return `<details class="bpp-palette" data-bpp-palette="${pid}"><summary>${esc(T('Poser un bloc de plus sur cette fiche : adresses, loisirs, papiers, biens, justice, dates à retenir…'))}</summary>
            <div class="bpp-tiles blk-pick-grid">${list.map(tile).join('')}${MERGED.map(merged).join('')}</div>
            <p class="muted"><small>${esc(T('Chaque bloc posé se personnalise : ✎ Personnaliser → nom, icône, couleur, champs (Réglages → Éditeur de blocs).'))}</small></p></details>`;
    }
    ext.personBlocks.blocs_plus = (index, detail) => {
        const p = detail?.person || {};
        if (!p.id || p.kind === 'animal' || kioskOn() || Number(p.is_locked)) return '';
        return A().card(index, T('🧩 Blocs en plus'), '', paletteHtml(detail), 'span-12');
    };
    document.addEventListener('click', e => {
        const t = e.target.closest?.('[data-bpp-add]');
        if (t) { e.preventDefault(); const pid = Number(t.dataset.pid), key = t.dataset.bppAdd;
            if (t.classList.contains('is-on')) { const el = [...document.querySelectorAll('.card h3')].find(h => h.textContent.includes(t.querySelector('b')?.textContent || '§')); el?.scrollIntoView?.({block: 'center'}); return; }
            add(pid, key).catch(err => A().toast?.(err.message, 'error')); return; }
        const g = e.target.closest?.('[data-bpp-goto]');
        if (g) { e.preventDefault(); const c = MERGED.find(x => x.to === g.dataset.bppGoto); const h = [...document.querySelectorAll('.card h3')].find(x => c && x.textContent.includes(T(c.toName).replace(/^\S+\s/, '')));
            if (h) h.scrollIntoView?.({block: 'center'}); else A().toast?.(T('Ce bloc est {b} : montre-le avec « Blocs à afficher » de la fiche.', {b: T(c?.toName || '')})); return; }
        const r = e.target.closest?.('[data-bpp-remind]');
        if (r) { e.preventDefault(); remind(Number(r.dataset.pid), Number(r.dataset.bppRemind)); return; }
        const pl = e.target.closest?.('[data-bpp-person]');
        if (pl) { e.preventDefault(); A().openPersonById?.(Number(pl.dataset.bppPerson)); return; }
        const rm = e.target.closest?.('[data-bpp-remove]');
        if (rm) { e.preventDefault();
            if (Number(rm.dataset.n) > 0) { A().toast?.(T('« {name} » a {n} ligne(s) remplie(s) : il reste sur la fiche tant qu’elles existent. Efface-les dans le bloc (✕ sur chaque ligne), ou masque-le avec « Blocs à afficher ».', {name: rm.dataset.name || '', n: rm.dataset.n}), 'error');
                const h = [...document.querySelectorAll('.card[data-cb-def="' + Number(rm.dataset.bppRemove) + '"]')][0]; h?.scrollIntoView?.({block: 'center'}); return; }
            remove(Number(rm.dataset.pid), Number(rm.dataset.bppRemove), rm.dataset.name || '').catch(err => A().toast?.(err.message, 'error')); }
    });
    /* la place dans la liste des blocs de la fiche (Apparence → ordre, largeur, masqué) */
    function register() {
        const app = A(), B = app.defaultPersonBlocks;
        if (!Array.isArray(B)) return false;
        if (!B.some(b => b[0] === 'blocs_plus')) { const i = B.findIndex(b => b[0] === 'custom_blocks'); B.splice(i < 0 ? B.length : i + 1, 0, ['blocs_plus', '🧩 Blocs en plus (adresses, loisirs, papiers, biens…)']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans.blocs_plus ||= '12';
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});

    ext.bpp = {CATALOGUE, MERGED, CALCS, byKey, fieldsOf, defBody, add, remove, autoHtml, allowed, fillable, placesOf, figures, dates};
})();
