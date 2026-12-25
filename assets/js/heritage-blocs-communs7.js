/* LCNDA — 🧱 La bibliothèque commune des blocs riches, lot 7 (branché sur heritage-blocs-communs.js par add()) : les 12 blocs demandés
 *  avec les modèles d'enquête (docs/design/recherche-origines.html, carte 26), pour l'enquête ET les fiches (et la page d'une personne par
 *  ⭐ Mes blocs, via les modèles de blocs plus bas) :
 *   🏛 Démarches officielles (étapes à cocher, à qui écrire, délai, « relancer dans N jours » → un Rappel par l'Échéancier, 5 lettres types)
 *   · 🗄 Sources par série (vues / à voir) · 👥 Personnes impliquées · ⛔ Limites (texte fixe, plié ; non retirable posé par 🧭 ou 🤝)
 *   · 🪪 Fiche matricule · ⚓ Rôle d'équipage · 🎖 État de services · 🏅 Médailles et décorations · 💶 Dossier de pension
 *   · ✍ Comparaison de signatures · 🧰 Vie de travail · 🏘 Recensements successifs.
 *  (📣 Mes annonces, le 13e, est le bloc « annonces » de l'enquête : heritage-annonce.js.)
 *  Et trois petits ajouts aux blocs d'avant : 🔒 « texte verrouillé » pour 📌 À retenir et ＋ En savoir plus (lockTools), le contenu prêt
 *  « 🤝 Préparer une rencontre » (READY) pour la ☑️ Liste à cocher des fiches et le cadre « liste » de l'enquête.
 * Vérifié côté serveur par lib/enquete_modeles.php (enqm_one, enqm_fix, enqm_kiosk). Chaque geste : ↶ Annuler (H.saveC).
 * Les sites officiels sont nommés, jamais d'adresse web : « à vérifier sur le site officiel ↗ ». Essais : tests/test-enquete-modeles.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const P = () => window.LCNDA_PICKER || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').slice(0, 10)) ? String(v).slice(0, 10) : '');
    const lang = () => document.documentElement.lang || 'fr-FR';
    const dShort = v => { const d = ymd(v); if (!d) return String(v || ''); try { return new Date(d + 'T12:00:00').toLocaleDateString(lang(), {day: '2-digit', month: '2-digit', year: 'numeric'}); } catch (_) { return d; } };
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const addDays = (d, n) => { const x = new Date(ymd(d) + 'T12:00:00'); if (Number.isNaN(x.getTime())) return ''; x.setDate(x.getDate() + Number(n || 0)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const askText = async (title, label, value = '', multi = false) => { if (A().askText) return A().askText({title, label, value, multiline: multi}); return null; };
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n)}</button>` : esc(p?.n || ''));
    const yearKey = v => { const m = /(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(v || '')); return m ? Number(m[1]) * 10000 + Number(m[2] || 0) * 100 + Number(m[3] || 0) : 99999999; };

    const KINDS = {demarch: ['🏛', 'Démarches officielles'], srcser: ['🗄', 'Sources par série'], involved: ['👥', 'Personnes impliquées'], limits: ['⛔', 'Ce que l’outil ne fera jamais'],
        fmatri: ['🪪', 'Fiche matricule'], crew: ['⚓', 'Rôle d’équipage'], services: ['🎖', 'État de services'], medals: ['🏅', 'Médailles et décorations'],
        pension: ['💶', 'Dossier de pension'], sigcmp: ['✍', 'Comparaison de signatures'], worklife: ['🧰', 'Vie de travail'], censuss: ['🏘', 'Recensements successifs']};
    const LIB = [
        ['demarch', 'Des étapes à cocher, à qui écrire, le délai habituel, « relancer dans N jours » (un rappel)'],
        ['srcser', 'Les séries d’archives : consultées (cote, résultat) et à consulter'],
        ['involved', 'Qui apparaît et à quel titre : témoin, voisin, employeur, parrain…'],
        ['limits', 'Le cadre « Ce que l’outil ne fera jamais » : texte fixe, plié en une ligne'],
        ['fmatri', 'Recopier la fiche matricule : classe, numéro, signalement, affectations, blessures, campagnes'],
        ['crew', 'Dépouiller un rôle : navire, port, dates, l’équipage en tableau, l’ancêtre surligné'],
        ['services', 'Les affectations et grades, avec les dates, dans l’ordre'],
        ['medals', 'Chaque décoration : nom, date, motif, source, photo de l’objet'],
        ['pension', 'Pension militaire, d’invalidité, de veuve : qui, combien, depuis quand, les pièces'],
        ['sigcmp', 'Les signatures de plusieurs actes côte à côte : est-ce la même personne ?'],
        ['worklife', 'Apprentissage, livret d’ouvrier, patente, corporation, accidents, retraite : une carrière'],
        ['censuss', 'Un foyer d’un recensement à l’autre : une colonne par année, une ligne par personne'],
    ];
    const BOTH = ['enquete', 'fiche'];
    const HOSTS = Object.fromEntries(Object.keys(KINDS).map(k => [k, BOTH]));
    const GROUP = {demarch: 'organiser', srcser: 'sourcer', involved: 'relier', limits: 'mise', fmatri: 'sourcer', crew: 'sourcer', services: 'montrer', medals: 'montrer', pension: 'sourcer', sigcmp: 'debattre', worklife: 'montrer', censuss: 'sourcer'};
    const ENQ_GROUP = {demarch: 'organize', srcser: 'search', involved: 'person', limits: 'share', fmatri: 'search', crew: 'search', services: 'person', medals: 'person', pension: 'search', sigcmp: 'conclude', worklife: 'person', censuss: 'search'};
    const NOPART = ['limits', 'demarch'];
    const WIDE = ['demarch', 'censuss', 'crew', 'srcser', 'sigcmp'];

    /* ═════════ les champs : une même petite mécanique pour les lignes et les réglages ═════════ */
    // [clé, intitulé, type, options] — types : text, area, date, dtxt (date libre : « mars 1916 »), num, sel, person, img, check
    const WL_K = [['app', '🎓 Apprentissage'], ['livret', '📒 Livret d’ouvrier'], ['patente', '🧾 Patente'], ['corpo', '🤝 Corporation ou syndicat'], ['lieu', '🏭 Lieu de travail'], ['accident', '🩹 Accident du travail'], ['retraite', '🪑 Retraite ou pension'], ['autre', '📝 Autre']];
    const PEN_K = [['mil', 'Pension militaire'], ['inv', 'Pension d’invalidité'], ['veuve', 'Pension de veuve'], ['asc', 'Pension d’ascendant'], ['autre', 'Autre']];
    const SIG_V = [['', 'Pas encore décidé'], ['same', '✅ Même personne'], ['unsure', '🤔 Peut-être'], ['diff', '❌ Deux personnes']];
    const ROLES = ['témoin', 'parrain', 'marraine', 'voisin', 'voisine', 'employeur', 'déclarant', 'officier d’état civil', 'notaire', 'curé', 'maire'];
    const SPEC = {
        srcser: {head: [['dep', 'Le département ou le service d’archives', 'text']], rows: [['s', 'Série ou cote', 'text'], ['what', 'Ce qu’on y cherche', 'text'], ['y', 'Années', 'text'], ['st', 'Où on en est', 'sel', [['todo', 'À voir'], ['done', 'Vu']]], ['res', 'Le résultat', 'text'], ['d', 'Vu le', 'date']], add: 'Une série'},
        involved: {rows: [['p', 'La personne (de la base)', 'person'], ['n', 'Ou son nom, tel qu’écrit dans l’acte', 'text'], ['role', 'À quel titre', 'role'], ['nb', 'Combien de fois', 'num'], ['note', 'Note', 'text']], add: 'Une personne'},
        fmatri: {head: [['classe', 'Classe', 'text'], ['num', 'Numéro matricule', 'text'], ['bureau', 'Bureau de recrutement', 'text'], ['nais', 'Naissance (date et lieu)', 'text'], ['parents', 'Parents', 'text'], ['metier', 'Profession', 'text'], ['sig', 'Signalement (cheveux, yeux, taille…)', 'area'], ['instr', 'Degré d’instruction', 'text'], ['aff', 'Affectations', 'area'], ['bles', 'Blessures', 'area'], ['camp', 'Campagnes', 'area'], ['deco', 'Décorations', 'area'], ['adr', 'Adresses successives', 'area'], ['cote', 'Cote (registre, page)', 'text'], ['img', 'L’image de la fiche (de la base)', 'img']]},
        crew: {head: [['ship', 'Le navire', 'text'], ['port', 'Le port', 'text'], ['from', 'Départ', 'dtxt'], ['to', SENS('Retour', 'return'), 'dtxt'], ['cote', 'Cote du rôle', 'text']], rows: [['n', 'Nom', 'text'], ['age', 'Âge', 'text'], ['fn', 'Fonction', 'text'], ['orig', 'Origine', 'text'], ['me', 'C’est l’ancêtre', 'check']], add: 'Un marin'},
        services: {rows: [['d', 'Date ou année', 'dtxt'], ['u', 'Affectation, unité', 'text'], ['g', 'Grade', 'text'], ['pl', 'Lieu', 'text'], ['note', 'Note', 'text']], add: 'Une ligne', sort: 'd'},
        medals: {rows: [['n', 'La décoration', 'text'], ['d', 'Date', 'dtxt'], ['why', 'Motif (citation)', 'area'], ['src', 'Source (cote, journal officiel…)', 'text'], ['img', 'Photo de l’objet (de la base)', 'img']], add: 'Une décoration', sort: 'd'},
        pension: {head: [['pk', 'La pension', 'sel', PEN_K], ['who', 'Pour qui', 'text'], ['rate', 'Taux', 'text'], ['amount', 'Montant', 'text'], ['since', 'Depuis', 'dtxt'], ['cote', 'Cote du dossier', 'text'], ['note', 'Note', 'area']], rows: [['t', 'La pièce', 'text'], ['done', 'Reçue', 'check']], add: 'Une pièce du dossier'},
        sigcmp: {head: [['verdict', 'Ce que j’en conclus', 'sel', SIG_V]], rows: [['img', 'L’image de la signature (de la base)', 'img'], ['act', 'L’acte', 'text'], ['d', 'Date', 'dtxt'], ['who', 'Signé par', 'text'], ['note', 'Note', 'text']], add: 'Une signature'},
        worklife: {rows: [['d', 'Date ou année', 'dtxt'], ['k', 'Quoi', 'sel', WL_K], ['t', 'Ce qui s’est passé', 'text'], ['src', 'Source', 'text']], add: 'Une ligne', sort: 'd'},
        censuss: {head: [['years', 'Les années (séparées par des virgules)', 'text']], rows: [['n', 'La personne', 'text']], add: 'Une personne'},
        demarch: {rows: [['t', 'La démarche', 'text'], ['who', 'À qui écrire', 'text'], ['join', 'Quoi joindre', 'text'], ['wait', 'Délai habituel', 'text'], ['days', 'Relancer dans (jours, 0 = jamais)', 'num'], ['sent', 'Envoyée le', 'date'], ['recv', 'Réponse reçue le', 'date'], ['note', 'Note', 'area']], add: 'Une démarche'},
    };

    /* ═════════ 🏛 les démarches toutes prêtes (France seulement) ; ⏳ 90 j pour le CNAOP, 30 j pour les services, 45 j pour un greffe ═════════ */
    const PRE = {
        cnaop: {t: 'Demande au CNAOP', who: 'Conseil national pour l’accès aux origines personnelles (CNAOP) ↗', join: 'Pièce d’identité et acte de naissance', wait: 'Plusieurs mois', days: 90, ltr: 'cnaop',
            note: 'C’est lui qui cherche si un secret a été laissé et qui sert d’intermédiaire.', checks: ['Remplir la demande (formulaire officiel ↗)', 'Joindre pièce d’identité et acte de naissance', 'Envoyer en recommandé, garder la copie']},
        ase: {t: 'Mon dossier ASE au département', who: 'Président du conseil départemental (aide sociale à l’enfance)', join: 'Pièce d’identité', wait: 'Environ un mois', days: 30, ltr: 'ase',
            note: 'Sans réponse après un mois : voir le recours sur la fiche officielle ↗.', checks: ['Écrire au président du conseil départemental', 'Demander à consulter sur place ou une copie']},
        mat: {t: 'Archives de la maternité ou de l’hôpital', who: 'Service des archives de l’établissement', join: 'Pièce d’identité et acte de naissance', wait: 'Variable', days: 30, ltr: 'mat',
            note: 'Les éléments protégés par le secret restent cachés.', checks: ['Trouver l’établissement de l’époque (fusions, fermetures)', 'Écrire au service des archives']},
        acte: {t: 'Acte de naissance intégral', who: 'Mairie du lieu de naissance (Service central d’état civil ↗ pour une naissance à l’étranger)', join: 'Pièce d’identité', wait: 'Quelques semaines', days: 30, ltr: 'mairie',
            note: 'La copie intégrale porte la filiation.', checks: ['Demander la copie intégrale', 'La ranger dans « Documents reçus » à son arrivée']},
        ad: {t: 'Archives départementales', who: 'Archives départementales du lieu', join: '', wait: 'Selon les délais de communication', days: 0,
            note: 'Registres, dossiers de pupilles anciens, presse locale.', checks: ['Demander les délais de communication', 'Prendre rendez-vous en salle de lecture']},
        jug: {t: 'Jugement d’adoption', who: 'Greffe du tribunal qui l’a prononcé', join: 'Pièce d’identité', wait: 'Plusieurs semaines', days: 45, ltr: 'greffe',
            note: 'Il dit la date, le tribunal, parfois le nom de naissance.', checks: ['Trouver le tribunal (lieu du domicile des adoptants)', 'Écrire au greffe']},
        shd: {t: 'Demande au Service historique de la Défense', who: 'Service historique de la Défense (SHD) ↗', join: 'Nom, date et lieu de naissance', wait: 'Plusieurs semaines', days: 30,
            checks: ['Trouver le bon site du SHD (Vincennes, Caen, Pau…)', 'Envoyer la demande, garder la copie']},
        onac: {t: 'Office national des combattants et des victimes de guerre', who: 'ONaCVG ↗ (service du département)', join: 'Nom, date et lieu de naissance', wait: 'Plusieurs semaines', days: 30, checks: ['Écrire au service du département', 'Demander ce que le dossier contient']},
        scec: {t: 'Acte d’état civil établi à l’étranger', who: 'Service central d’état civil (Nantes) ↗', join: 'Pièce d’identité', wait: 'Quelques semaines', days: 30, checks: ['Faire la demande d’acte', 'La ranger à son arrivée']},
        natur: {t: 'Dossier de naturalisation', who: 'Archives nationales ↗ (décrets) et archives départementales', join: '', wait: 'Selon les délais de communication', days: 30, checks: ['Chercher le décret (tables du Journal officiel ↗)', 'Demander le dossier']},
        nom: {t: 'Changement de nom : le décret', who: 'Journal officiel ↗ (tables annuelles) et greffe du tribunal', join: '', wait: '', days: 0, checks: ['Chercher le décret', 'Faire porter la mention en marge']},
        decl: {t: 'Jugement déclaratif de décès ou d’absence', who: 'Greffe du tribunal judiciaire', join: 'Pièce d’identité', wait: 'Plusieurs semaines', days: 45, ltr: 'greffe', checks: ['Trouver le tribunal', 'Écrire au greffe']},
        notaire: {t: 'Notaire chargé de la succession', who: 'L’étude notariale (Chambre des notaires ↗ pour la trouver)', join: '', wait: 'Quelques semaines', days: 30, checks: ['Trouver l’étude', 'Écrire au notaire']},
        hosp: {t: 'Dossier d’un séjour en asile', who: 'Archives départementales (fonds hospitaliers) et archives de l’établissement', join: 'Lien de parenté', wait: 'Selon les délais de communication', days: 30, checks: ['Demander les délais de communication', 'Écrire au service des archives']},
        pens: {t: 'Dossier de pension', who: 'Service historique de la Défense ↗ et archives départementales', join: 'Nom, date et lieu de naissance', wait: 'Plusieurs semaines', days: 30, checks: ['Demander le dossier de pension', 'Noter les pièces reçues']},
    };
    const PRE_ORDER = ['cnaop', 'ase', 'mat', 'acte', 'ad', 'jug', 'shd', 'onac', 'pens', 'scec', 'natur', 'nom', 'decl', 'notaire', 'hosp'];
    const stepOf = k => { const p = PRE[k]; if (!p) return null; return {id: uid('s'), pre: k, t: T(p.t), who: T(p.who), join: p.join ? T(p.join) : '', wait: p.wait ? T(p.wait) : '', days: p.days, sent: '', recv: '', done: false, note: p.note ? T(p.note) : '', ltr: p.ltr || '', checks: arr(p.checks).map(t => ({t: T(t), done: false}))}; };
    /** les rappels : une démarche envoyée, pas encore répondue → « relancer » à la date envoyée + N jours (le serveur refait le même calcul) */
    const tasksOf = steps => arr(steps).filter(s => ymd(s.sent) && Number(s.days) > 0).map(s => ({id: 't' + s.id, t: T('Relancer : {t}', {t: s.t}), d: addDays(s.sent, s.days), done: !!(s.done || ymd(s.recv)), rid: Number(s.rid) || 0}));

    /* ═════════ ✉️ les 5 lettres types (CNAOP, ASE, maternité, mairie, greffe) : l'app prépare, on relit, on envoie soi-même ═════════ */
    const LETTERS = {
        cnaop: {to: 'Conseil national pour l’accès aux origines personnelles', subj: 'Objet : demande d’accès à mes origines personnelles',
            body: 'Né(e) le {date} à {lieu}, je souhaite connaître mes origines personnelles. Je vous adresse ma demande d’accès, avec une copie de ma pièce d’identité et de mon acte de naissance.'},
        ase: {to: 'À l’attention du service de l’aide sociale à l’enfance, conseil départemental', subj: 'Objet : demande d’accès à mon dossier',
            body: 'Né(e) le {date} à {lieu}, j’ai été confié(e) au service de l’aide sociale à l’enfance. Je souhaite consulter mon dossier personnel, sur place ou par copie.'},
        mat: {to: 'Service des archives de l’établissement', subj: 'Objet : demande de communication de mon dossier de naissance',
            body: 'Né(e) le {date} à {lieu}, je souhaite obtenir la communication de mon dossier de naissance, dans le respect des éléments protégés par la loi.'},
        mairie: {to: 'Mairie — service de l’état civil', subj: 'Objet : demande de copie intégrale d’acte de naissance',
            body: 'Je vous prie de bien vouloir me faire parvenir une copie intégrale de mon acte de naissance : né(e) le {date} à {lieu}.'},
        greffe: {to: 'Greffe du tribunal', subj: 'Objet : demande de copie d’un jugement',
            body: 'Je vous prie de bien vouloir me faire parvenir une copie du jugement me concernant (né(e) le {date} à {lieu}).'},
    };
    function letterText(k, v) {
        const L = LETTERS[k]; if (!L) return '';
        return [v.name || T('Prénom NOM'), v.addr || T('[ton adresse]'), '', T(L.to), '', T(L.subj), '', T('Madame, Monsieur,'), '', T(L.body, {date: v.date || '…', lieu: v.place || '…'}), '',
            T('Vous trouverez ci-joint une copie de ma pièce d’identité.'), '', T('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.'), '', v.name || ''].join('\n');
    }

    /* ═════════ ⛔ ce que l'outil ne fera jamais (texte fixe, traduit, jamais modifiable) ═════════ */
    const LIMITS = ['Pas de recherche de personnes sur internet.', 'Pas d’aspiration de sites (« scraping »).', 'Pas de reconnaissance de visages, et pas de recherche de visages en ligne.',
        'Pas de recherche d’adresses ni de numéros de téléphone de personnes vivantes.', 'Aucun contact automatique de qui que ce soit (ni courriel, ni message, ni publication).'];
    const LIMITS_END = 'C’est toujours toi qui contactes, toi-même ou par l’intermédiaire officiel (CNAOP, son correspondant, le service du département). L’app prépare, range et se souvient ; elle ne va jamais chercher ni écrire à ta place.';

    /* ═════════ 🤝 contenus prêts pour la liste à cocher ═════════ */
    const READY = {
        meet: {title: 'Préparer une rencontre', icon: '🤝', items: ['Passer par le correspondant du CNAOP ou une association', 'Choisir un lieu neutre, prévoir un retour au calme', 'Être accompagné(e) le jour même',
            'Accepter que l’autre ait besoin de temps', 'Préparer les questions à poser (qui était mon père ? ai-je des frères et sœurs ? y a-t-il des maladies dans la famille ?)',
            'Se faire aider : association de personnes nées sous X ou adoptées, groupe de parole, accompagnement psychologique (ajoute toi-même les adresses que tu connais)']},
    };
    const readyItems = k => arr(READY[k]?.items).map(t => ({t: T(t), done: false}));

    function fresh(kind) {
        switch (kind) {
            case 'demarch': return {steps: [], tasks: []};
            case 'limits': return {keep: false};
            case 'fmatri': case 'pension': return {v: {}, rows: []};
            case 'crew': case 'srcser': case 'sigcmp': return {v: {}, rows: []};
            case 'censuss': return {v: {years: ''}, rows: []};
        }
        return {rows: []};
    }
    /** ⭐ modèles et « Par défaut » : la forme sans le contenu (les démarches gardent leurs étapes, sans dates ; le recensement ses années) */
    function skeleton(c) {
        switch (c.kind) {
            case 'demarch': return {steps: arr(c.steps).map(s => ({...s, id: uid('s'), sent: '', recv: '', done: false, rid: 0, checks: arr(s.checks).map(x => ({t: x.t, done: false}))})), tasks: []};
            case 'limits': return {keep: !!c.keep};
            case 'censuss': return {v: {years: String(obj(c.v).years || '')}, rows: []};
            case 'pension': return {v: {pk: obj(c.v).pk || ''}, rows: arr(c.rows).map(r => ({id: uid('r'), t: r.t, done: false}))};
        }
        return fresh(c.kind);
    }

    /* ═════════ les corps ═════════ */
    const cell = (f, v, o) => {
        const [, , ty, opts] = f;
        if (ty === 'person') return Number(obj(v).id) > 0 ? personBtn(v, o) : esc(obj(v).n || '');
        if (ty === 'check') return v ? '✓' : '';
        if (ty === 'sel') return esc(T(arr(opts).find(x => x[0] === v)?.[1] || ''));
        if (ty === 'date') return esc(dShort(v));
        if (ty === 'img') return v && v.f ? `<img class="enq-k7-thumb" src="${esc(mediaSrc(v.f))}" alt="" loading="lazy">` : '';
        return esc(v ?? '');
    };
    const rowVal = (r, f) => (f[2] === 'img' ? {mid: r.mid, f: r.f} : r[f[0]]);
    const rowTools = (o, i) => (o.ro || o.plain ? '' : `<td class="enq-k7-rt">${mini(`data-k7-edit="${i}"`, '✎', T('Modifier'))}${mini(`data-k7-del="${i}"`, '×', T('Retirer'))}</td>`);
    const sorted = (c, sp) => { const rows = arr(c.rows).map((r, i) => [r, i]); if (sp.sort) rows.sort((a, b) => yearKey(a[0][sp.sort]) - yearKey(b[0][sp.sort])); return rows; };
    function tableHtml(c, o, cols, rows, extraCls = '') {
        if (!rows.length || !Array.isArray(cols)) return '';
        return `<div class="enq-k7-scroll"><table class="enq-k7-tbl ${extraCls}"><thead><tr>${cols.map(f => `<th>${esc(T(f[1]))}</th>`).join('')}${o.ro || o.plain ? '' : '<th><span class="sr-only">' + esc(T('Actions')) + '</span></th>'}</tr></thead><tbody>${rows.map(([r, i]) => `<tr${r.me ? ' class="is-me"' : ''}>${cols.map(f => `<td>${cell(f, rowVal(r, f), o)}</td>`).join('')}${rowTools(o, i)}</tr>`).join('')}</tbody></table></div>`;
    }
    const addBtn = (sp, first) => btn('data-k7-add', `＋ ${esc(T(sp.add))}`, first ? 'button small' : 'button small secondary');
    const setBtn = (first) => btn('data-k7-set', `⚙ ${esc(T('Réglages'))}`, first ? 'button small' : 'button small secondary');
    const headLines = (c, sp, o) => { const v = obj(c.v); const li = arr(sp.head).filter(f => f[2] !== 'img' && v[f[0]] !== undefined && String(v[f[0]]) !== ''); return li.length ? `<dl class="enq-k7-dl">${li.map(f => `<div><dt>${esc(T(f[1]))}</dt><dd>${f[2] === 'area' ? esc(v[f[0]]).replace(/\n/g, '<br>') : cell(f, v[f[0]], o)}</dd></div>`).join('')}</dl>` : ''; };

    function genericHtml(c, o) {
        const sp = SPEC[c.kind], rows = sp.rows ? sorted(c, sp) : [], cols = sp.rows;
        const t = tools(o, `${sp.rows ? addBtn(sp, !rows.length) : ''}${sp.head ? setBtn(!sp.rows) : ''}`);
        const head = sp.head ? headLines(c, sp, o) : '';
        if (!rows.length && !head) return empty(KINDS[c.kind][0], T(LIB.find(x => x[0] === c.kind)?.[1] || '')) + t;
        return head + tableHtml(c, o, cols, rows) + t;
    }
    function srcserHtml(c, o) {
        const sp = SPEC.srcser, rows = sorted(c, sp), dep = String(obj(c.v).dep || '');
        const t = tools(o, `${addBtn(sp, !rows.length)}${setBtn(false)}`);
        if (!rows.length) return (dep ? `<p class="muted">🏛 ${esc(dep)}</p>` : '') + empty('🗄', T('Les séries vues (avec la cote et le résultat) et celles à voir.')) + t;
        const col = (st, title) => { const r = rows.filter(([x]) => (x.st === 'done') === (st === 'done')); return `<section class="enq-k7-col is-${st}"><h5>${esc(title)} <small>${r.length}</small></h5>${r.length ? `<ul>${r.map(([x, i]) => `<li><b>${esc(x.s)}</b>${x.y ? ` · ${esc(x.y)}` : ''}${x.what ? `<br><small>${esc(x.what)}</small>` : ''}${x.res ? `<br><small>→ ${esc(x.res)}</small>` : ''}${x.d ? ` <small class="muted">(${esc(dShort(x.d))})</small>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k7-rt">${mini(`data-k7-edit="${i}"`, '✎', T('Modifier'))}${mini(`data-k7-del="${i}"`, '×', T('Retirer'))}</span>`}</li>`).join('')}</ul>` : `<p class="muted">—</p>`}</section>`; };
        return `${dep ? `<p class="muted">🏛 ${esc(dep)}</p>` : ''}<div class="enq-k7-cols">${col('done', T('✓ Vu'))}${col('todo', T('À voir'))}</div>${t}`;
    }
    function sigHtml(c, o) {
        const sp = SPEC.sigcmp, rows = sorted(c, sp), v = obj(c.v);
        const t = tools(o, `${addBtn(sp, !rows.length)}${setBtn(false)}`);
        if (!rows.length) return empty('✍', T('Ajoute les signatures découpées dans plusieurs actes, pour les voir côte à côte.')) + t;
        const verdict = SIG_V.find(x => x[0] === v.verdict);
        return `<div class="enq-k7-sigs">${rows.map(([r, i]) => `<figure>${r.f ? `<img src="${esc(mediaSrc(r.f))}" alt="${esc(T('Signature'))}" loading="lazy">` : `<div class="enq-k7-noimg">✍</div>`}<figcaption><b>${esc(r.act || '—')}</b>${r.d ? ` · ${esc(r.d)}` : ''}${r.who ? `<br><small>${esc(r.who)}</small>` : ''}${r.note ? `<br><small class="muted">${esc(r.note)}</small>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k7-rt">${mini(`data-k7-edit="${i}"`, '✎', T('Modifier'))}${mini(`data-k7-del="${i}"`, '×', T('Retirer'))}</span>`}</figcaption></figure>`).join('<span class="enq-k7-approx" aria-hidden="true">≈</span>')}</div>${verdict && verdict[0] ? `<p class="enq-k7-verdict">${esc(T(verdict[1]))}</p>` : ''}${t}`;
    }
    const yearsOf = c => String(obj(c.v).years || '').split(/[,;\s]+/).map(x => parseInt(x, 10)).filter(y => y > 1000 && y < 2100).slice(0, 20);
    function censusHtml(c, o) {
        const ys = yearsOf(c), rows = arr(c.rows).map((r, i) => [r, i]);
        const t = tools(o, `${ys.length ? addBtn(SPEC.censuss, !rows.length) : ''}${setBtn(!ys.length)}`);
        if (!ys.length) return empty('🏘', T('Choisis les années des recensements (⚙️ Réglages), puis une ligne par personne.')) + t;
        const head = `<tr><th>${esc(T('Personne'))}</th>${ys.map(y => `<th>${y}</th>`).join('')}${o.ro || o.plain ? '' : `<th><span class="sr-only">${esc(T('Actions'))}</span></th>`}</tr>`;
        const body = rows.map(([r, i]) => `<tr><th scope="row">${esc(r.n)}</th>${ys.map(y => { const v = String(obj(r.v)[y] || ''); return `<td class="${v ? '' : 'is-absent'}">${esc(v || '—')}</td>`; }).join('')}${rowTools(o, i)}</tr>`).join('');
        return `<div class="enq-k7-scroll"><table class="enq-k7-tbl enq-k7-census"><thead>${head}</thead><tbody>${body}</tbody></table></div>${rows.length ? '' : empty('👪', T('Une ligne par personne : son âge et son métier à chaque recensement.'))}${t}`;
    }
    function demarchHtml(c, o) {
        const steps = arr(c.steps);
        const t = tools(o, `${btn('data-k7-add', `＋ ${esc(T('Une démarche'))}`, steps.length ? 'button small secondary' : 'button small')}${btn('data-k7-pre', `📋 ${esc(T('Démarches prêtes…'))}`)}`);
        const warn = `<p class="enq-k7-official">ℹ️ ${esc(T('Les règles peuvent changer : chaque étape est à vérifier sur le site officiel ↗.'))}</p>`;
        if (!steps.length) return warn + empty('🏛', T('Des étapes à cocher, à qui écrire, le délai habituel et la relance.')) + t;
        const done = steps.filter(s => s.done).length;
        const li = steps.map((s, i) => {
            const rel = ymd(s.sent) && Number(s.days) > 0 && !s.done && !ymd(s.recv) ? addDays(s.sent, s.days) : '';
            const late = rel && rel <= today();
            const checks = arr(s.checks).map((x, j) => `<li class="${x.done ? 'is-done' : ''}">${o.plain ? (x.done ? '☑ ' : '☐ ') : `<input type="checkbox" data-k7-chk="${i}:${j}"${x.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(x.t)}">`} ${esc(x.t)}</li>`).join('');
            const acts = o.ro || o.plain ? '' : `<div class="enq-k7-sacts">${s.ltr && LETTERS[s.ltr] ? btn(`data-k7-letter="${i}"`, `✉️ ${esc(T('Lettre type'))}`) : ''}${ymd(s.sent) ? '' : btn(`data-k7-sent="${i}"`, `📤 ${esc(T('Envoyée aujourd’hui'))}`)}${ymd(s.sent) && !ymd(s.recv) ? btn(`data-k7-recv="${i}"`, `📥 ${esc(T('Réponse reçue'))}`) : ''}${mini(`data-k7-edit="${i}"`, '✎', T('Modifier'))}${i ? mini(`data-k7-up="${i}"`, '↑', T('Plus haut')) : ''}${mini(`data-k7-del="${i}"`, '×', T('Retirer'))}</div>`;
            return `<li class="enq-k7-step${s.done ? ' is-done' : ''}${late ? ' is-late' : ''}"><div class="enq-k7-sh">${o.plain ? (s.done ? '☑' : '☐') : `<input type="checkbox" data-k7-done="${i}"${s.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}">`}<b>${i + 1}. ${esc(s.t)}</b></div>
                ${s.note ? `<p class="muted">${esc(s.note)}</p>` : ''}<p class="enq-k7-meta">${s.who ? `<span>✉️ ${esc(s.who)}</span>` : ''}${s.join ? `<span>📎 ${esc(s.join)}</span>` : ''}${s.wait ? `<span>⏳ ${esc(s.wait)}</span>` : ''}</p>
                ${checks ? `<ul class="enq-k7-checks">${checks}</ul>` : ''}
                <p class="enq-k7-meta">${ymd(s.sent) ? `<span>📤 ${esc(T('Envoyée le {d}', {d: dShort(s.sent)}))}</span>` : ''}${ymd(s.recv) ? `<span>📥 ${esc(T('Réponse le {d}', {d: dShort(s.recv)}))}</span>` : ''}${rel ? `<span class="enq-k7-rel">⏰ ${esc(T('Relancer le {d}', {d: dShort(rel)}))}</span>` : Number(s.days) > 0 && !ymd(s.sent) ? `<span>⏰ ${esc(T('Relancer dans {n} jours', {n: Number(s.days)}))}</span>` : ''}</p>${acts}</li>`;
        }).join('');
        return `${warn}<p class="enq-k7-progress"><b>${esc(T('{a} étape(s) faite(s) sur {b}', {a: done, b: steps.length}))}</b><span class="enq-k7-bar" aria-hidden="true"><span style="width:${steps.length ? Math.round(100 * done / steps.length) : 0}%"></span></span></p><ol class="enq-k7-steps">${li}</ol>${t}`;
    }
    function limitsHtml(c, o) {
        const body = `<ul class="enq-k7-limits">${LIMITS.map(x => `<li>${esc(T(x))}</li>`).join('')}</ul><p>${esc(T(LIMITS_END))}</p>`;
        if (o.plain) return `<div class="enq-k7-lim">${body}</div>`;
        return `<details class="enq-k7-lim"><summary>⛔ ${esc(T('Pas de recherche en ligne de personnes vivantes, pas de contact à ta place…'))}</summary>${body}</details>${c.keep && !o.ro ? `<p class="muted enq-k7-keep">🔒 ${esc(T('Ce cadre fait partie du modèle : il ne peut pas être retiré.'))}</p>` : ''}`;
    }
    function body(c, o, H) {
        switch (c.kind) {
            case 'demarch': return demarchHtml(c, o, H);
            case 'limits': return limitsHtml(c, o, H);
            case 'srcser': return srcserHtml(c, o, H);
            case 'sigcmp': return sigHtml(c, o, H);
            case 'censuss': return censusHtml(c, o, H);
        }
        return SPEC[c.kind] ? genericHtml(c, o, H) : '';
    }
    const reportCss = '.enq-k7-tbl{border-collapse:collapse;width:100%}.enq-k7-tbl th,.enq-k7-tbl td{border:1px solid #999;padding:2pt 4pt;text-align:left;vertical-align:top}.enq-k7-tbl tr.is-me td{font-weight:bold}'
        + '.enq-k7-cols{display:flex;gap:6mm}.enq-k7-cols>section{flex:1}.enq-k7-steps{padding-left:14pt}.enq-k7-meta span{margin-right:8pt}.enq-k7-checks{list-style:none;padding-left:8pt}.enq-k7-thumb{max-width:30mm;max-height:20mm}'
        + '.enq-k7-sigs{display:flex;flex-wrap:wrap;gap:4mm}.enq-k7-sigs figure{margin:0;width:45mm}.enq-k7-sigs img{max-width:100%;max-height:25mm}.enq-k7-dl div{display:flex;gap:6pt}.enq-k7-dl dt{font-weight:bold}.enq-k7-dl dd{margin:0}';

    /* ═════════ la petite fenêtre de champs ═════════ */
    function formDialog(H, title, fields, v0, onOk) {
        const picked = {};
        const f1 = ([k, label, ty, opts]) => {
            const v = v0[k];
            switch (ty) {
                case 'area': return `<label class="span-2">${esc(T(label))}<textarea name="${k}" rows="3" maxlength="4000">${esc(v || '')}</textarea></label>`;
                case 'date': return `<label>${esc(T(label))}<input name="${k}" type="date" min="1000-01-01" max="2100-12-31" value="${esc(ymd(v))}"></label>`;
                case 'num': return `<label>${esc(T(label))}<input name="${k}" type="number" min="0" max="9999" value="${Number(v) || 0}"></label>`;
                case 'check': return `<label class="checkbox-line span-2"><input type="checkbox" name="${k}"${v ? ' checked' : ''}> ${esc(T(label))}</label>`;
                case 'sel': return `<label>${esc(T(label))}<select name="${k}">${arr(opts).map(([x, n]) => `<option value="${esc(x)}"${x === (v || '') ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
                case 'role': return `<label>${esc(T(label))}<input name="${k}" maxlength="80" list="k7-roles" value="${esc(v || '')}"><datalist id="k7-roles">${ROLES.map(r => `<option value="${esc(T(r))}">`).join('')}</datalist></label>`;
                case 'person': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k7-show="${k}">${esc(obj(v).n || '—')}</b> ${btn(`data-k7-pick="${k}"`, `👤 ${esc(T('Choisir…'))}`)} ${btn(`data-k7-nopick="${k}"`, esc(T('Personne', {ctx: 'aucun'})))}</div>`;
                case 'img': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k7-show="${k}">${esc(v0.f ? String(v0.f).split('/').pop() : '—')}</b> ${btn(`data-k7-img="${k}"`, `🖼 ${esc(T('Choisir…'))}`)} ${btn(`data-k7-noimg="${k}"`, esc(T('Sans image')))}</div>`;
            }
            return `<label${ty === 'text' && /note|what|res|who|join|t$/.test(k) ? ' class="span-2"' : ''}>${esc(T(label))}<input name="${k}" maxlength="${ty === 'dtxt' ? 40 : 300}" value="${esc(v ?? '')}"${ty === 'dtxt' ? ' placeholder="1916"' : ''}></label>`;
        };
        const dlg = H.dialog('enq-k7-dlg', T('BLOC'), title, `<div class="form-grid enq-k-form">${fields.map(f1).join('')}</div>`);
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-k7-pick],[data-k7-nopick],[data-k7-img],[data-k7-noimg]'); if (!b) return;
            const d = b.dataset;
            if (d.k7Pick) { const it = await pickOne('person', T('Une personne')); if (!it) return; picked[d.k7Pick] = it; dlg.querySelector(`[data-k7-show="${d.k7Pick}"]`).textContent = it.n; return; }
            if (d.k7Nopick) { picked[d.k7Nopick] = {id: 0, n: ''}; dlg.querySelector(`[data-k7-show="${d.k7Nopick}"]`).textContent = '—'; return; }
            if (d.k7Img) { const pick = P().openMediaPicker || A().openMediaPicker; const it = pick ? await pick({types: ['image'], title: T('Une image de la base')}) : null; if (!it || !Number(it.id)) return; picked.__img = {mid: Number(it.id), f: String(it.filename || '')}; dlg.querySelector(`[data-k7-show="${d.k7Img}"]`).textContent = it.title || picked.__img.f; return; }
            if (d.k7Noimg) { picked.__img = {mid: 0, f: ''}; dlg.querySelector(`[data-k7-show="${d.k7Noimg}"]`).textContent = '—'; }
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , ty] of fields) {
                if (ty === 'person') { if (picked[k]) out[k] = picked[k]; continue; }
                if (ty === 'img') { if (picked.__img) { out.mid = picked.__img.mid; out.f = picked.__img.f; } continue; }
                const el = fm.elements[k]; if (!el) continue;
                if (ty === 'check') out[k] = !!el.checked;
                else if (ty === 'num') out[k] = Math.max(0, Math.min(9999, Number(el.value) || 0));
                else if (ty === 'date') out[k] = ymd(el.value);
                else out[k] = String(el.value || '').trim().slice(0, ty === 'area' ? 4000 : 300);
            }
            dlg.close(); onOk(out);
        });
        return dlg;
    }
    const rowFields = c => (c.kind === 'censuss' ? [...SPEC.censuss.rows, ...yearsOf(c).map(y => [String(y), T('En {y} (âge, métier)', {y}), 'text'])] : SPEC[c.kind].rows);
    const rowIn = (c, r) => (c.kind === 'censuss' ? {...r, ...obj(r.v)} : r);
    const rowOut = (c, base, out) => { if (c.kind !== 'censuss') return {...base, ...out}; const v = {}; yearsOf(c).forEach(y => { if (out[y]) v[y] = out[y]; }); return {id: base.id, n: out.n || '', v}; };

    /* ═════════ ✉️ la lettre type d'une démarche ═════════ */
    function letterDialog(H, ref, i) {
        const c = H.getC(ref), s = arr(c?.steps)[i]; if (!s || !LETTERS[s.ltr]) return;
        const cx = obj(H.ctx?.()), inv = obj(cx.inv), ro = kioskOn();
        const v = {name: String(inv.person_name || ''), addr: '', date: '', place: ''};
        const dlg = H.dialog('enq-k7-letter', T('DÉMARCHES OFFICIELLES'), `✉️ ${T('Lettre type')} — ${s.t}`, `<div class="form-grid"><label>${esc(T('Ton nom'))}<input name="name" maxlength="120" value="${esc(v.name)}"></label><label>${esc(T('Ton adresse'))}<input name="addr" maxlength="300"></label><label>${esc(T('Né(e) le'))}<input name="date" maxlength="60" placeholder="12 mars 1979"></label><label>${esc(T('à'))}<input name="place" maxlength="120"></label>
            <label class="span-2">${esc(T('La lettre'))}<textarea name="txt" rows="14" maxlength="6000"></textarea></label></div><p class="muted">${esc(T('L’app n’envoie rien : elle prépare le texte et se souvient.'))}</p>
            <div class="enq-k7-lacts">${btn('data-k7-lprint', `🖨 ${esc(T('Imprimer'))}`)}${btn('data-k7-lcopy', `📋 ${esc(T('Copier le texte'))}`)}${btn('data-k7-llayout', `📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}`)}</div>`, {okLabel: ro ? '' : `✅ ${T('Je l’ai envoyée')}`});
        const f = dlg.querySelector('form'); let touched = false;
        const read = () => Object.fromEntries(['name', 'addr', 'date', 'place'].map(k => [k, String(f.elements[k].value || '').trim()]));
        const fill = () => { if (!touched) f.txt.value = letterText(s.ltr, read()); };
        fill();
        f.addEventListener('input', ev => { if (ev.target.name === 'txt') touched = true; else fill(); });
        dlg.querySelector('[data-k7-lcopy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(f.txt.value); } catch (_) { f.txt.select(); } H.toast(T('Lettre copiée.')); });
        dlg.querySelector('[data-k7-lprint]').addEventListener('click', () => {
            const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(s.t)}</title><style>@page{size:A4;margin:22mm 20mm}body{font:12pt/1.5 Georgia,"Times New Roman",serif;color:#111;margin:0}.l{white-space:pre-wrap;max-width:170mm;margin:0 auto}</style></head><body><div class="l">${esc(f.txt.value)}</div></body></html>`;
            if (UI().openPrintDialog) return UI().openPrintDialog({title: s.t, key: 'lettre-demarche', zone: s.t, margin: 20, options: [], html: () => html});
            H.toast(T('L’impression n’est pas disponible ici.'), 'error');
        });
        dlg.querySelector('[data-k7-llayout]').addEventListener('click', () => toLayout(s.t, f.txt.value.split('\n')));
        f.addEventListener('submit', ev => { ev.preventDefault(); dlg.close(); if (ro) return; H.saveC(ref, x => { const y = arr(x.steps)[i]; if (y && !ymd(y.sent)) y.sent = today(); x.tasks = tasksOf(x.steps); }, T('Démarche envoyée : la relance est posée')); });
    }
    /** 📐 l'atelier de mise en page : un titre et des lignes */
    async function toLayout(title, lines) {
        const K = ext.layoutKit; if (!K?.openEditor) return A().toast?.(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (K.THEMES || [])[0], doc = K.themeDoc(th, ''); doc.title = title;
            const items = [K.textItem({x: 25, y: 20, w: 160, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')}),
                K.textItem({x: 25, y: 40, w: 160, h: Math.min(240, 8 + lines.length * 6), html: lines.map(l => `<p data-ps="ps-body">${esc(l) || '&nbsp;'}</p>`).join(''), name: T('Texte')})];
            doc.pages = [{id: K.nid ? K.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}];
            await K.openEditor({id: 0, name: title, doc});
        } catch (e) { A().toast?.(e?.message || String(e), 'error'); }
    }

    /* ═════════ 🔒 texte verrouillé (📌 À retenir, ＋ En savoir plus) ═════════ */
    const lockTools = (o, c, html) => (o.ro || o.plain ? '' : c.lock ? `<div class="enq-k-tools">${btn('data-enq-k7-unlock', `🔒 ${esc(T('Texte verrouillé : déverrouiller'))}`)}</div>` : `<div class="enq-k-tools">${html}${btn('data-enq-k7-lock', `🔓 ${esc(T('Verrouiller le texte'))}`)}</div>`);

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {refOf, ro} = K;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        page.addEventListener('change', ev => {
            const t = ev.target; if (!t.matches?.('[data-k7-done],[data-k7-chk]')) return;
            const [ref, c] = cOf(t); if (!c || c.kind !== 'demarch' || ro()) return;
            if (t.dataset.k7Done !== undefined) { const i = Number(t.dataset.k7Done), on = t.checked; return H.saveC(ref, x => { const s = arr(x.steps)[i]; if (s) s.done = on; x.tasks = tasksOf(x.steps); }, T(on ? 'Démarche faite' : 'Démarche à refaire')); }
            const [i, j] = t.dataset.k7Chk.split(':').map(Number), on = t.checked;
            return H.saveC(ref, x => { const s = arr(x.steps)[i]; if (s && s.checks?.[j]) s.checks[j].done = on; }, T(on ? 'Étape cochée' : 'Étape décochée'));
        });
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            const isMine = ['data-k7-add', 'data-k7-set', 'data-k7-edit', 'data-k7-del', 'data-k7-pre', 'data-k7-letter', 'data-k7-sent', 'data-k7-recv', 'data-k7-up', 'data-enq-k7-lock', 'data-enq-k7-unlock', 'data-k7-ready'].some(a => t.hasAttribute(a));
            if (!isMine) return;
            const [ref, c] = cOf(t); if (!ref || !c) return;
            if (ro()) return;
            // 🔒 📌 ➕ : verrouiller / déverrouiller le texte
            if (d.enqK7Lock !== undefined || d.enqK7Unlock !== undefined) { const on = d.enqK7Lock !== undefined; return H.saveC(ref, x => { x.lock = on; }, T(on ? 'Texte verrouillé' : 'Texte déverrouillé')); }
            // 🤝 contenu prêt d'une liste à cocher
            if (d.k7Ready) { const items = readyItems(d.k7Ready); if (!items.length) return; return H.saveC(ref, x => { x.items = [...arr(x.items), ...items]; }, T('Contenu prêt ajouté : « {t} »', {t: T(READY[d.k7Ready].title)})); }
            if (!KINDS[c.kind]) return;
            const title = c.title || T(KINDS[c.kind][1]);
            if (d.k7Pre !== undefined) {
                return UI().menuAt?.(t, PRE_ORDER.map(k => ({icon: '🏛', label: T(PRE[k].t), run: () => H.saveC(ref, x => { x.steps = [...arr(x.steps), stepOf(k)]; x.tasks = tasksOf(x.steps); }, T('Démarche ajoutée : {t}', {t: T(PRE[k].t)}))})), {title: T('Démarches prêtes (France)')});
            }
            if (d.k7Letter !== undefined) return letterDialog(H, ref, Number(d.k7Letter));
            if (d.k7Sent !== undefined) { const i = Number(d.k7Sent); return H.saveC(ref, x => { const s = arr(x.steps)[i]; if (s) s.sent = today(); x.tasks = tasksOf(x.steps); }, T('Démarche envoyée : la relance est posée')); }
            if (d.k7Recv !== undefined) { const i = Number(d.k7Recv); return H.saveC(ref, x => { const s = arr(x.steps)[i]; if (s) s.recv = today(); x.tasks = tasksOf(x.steps); }, T('Réponse reçue : la relance est retirée')); }
            if (d.k7Up !== undefined) { const i = Number(d.k7Up); return H.saveC(ref, x => { const s = arr(x.steps); if (i > 0 && s[i]) [s[i - 1], s[i]] = [s[i], s[i - 1]]; }, T('Démarche déplacée')); }
            if (d.k7Set !== undefined) { const sp = SPEC[c.kind]; if (!sp.head) return; return formDialog(H, `⚙ ${T('Réglages')} — ${title}`, sp.head, {...obj(c.v), mid: c.mid, f: c.f}, out => H.saveC(ref, x => { const {mid, f, ...rest} = out; x.v = {...obj(x.v), ...rest}; if (mid !== undefined) { x.mid = mid; x.f = f; } }, T('« {t} » réglé', {t: title}))); }
            if (d.k7Add !== undefined) {
                if (c.kind === 'demarch') return formDialog(H, `＋ ${T('Une démarche')}`, SPEC.demarch.rows, {days: 30}, out => { if (!out.t) return; H.saveC(ref, x => { x.steps = [...arr(x.steps), {id: uid('s'), done: false, checks: [], ltr: '', ...out}]; x.tasks = tasksOf(x.steps); }, T('Démarche ajoutée : {t}', {t: out.t})); });
                return formDialog(H, `＋ ${T(SPEC[c.kind].add)}`, rowFields(c), {}, out => H.saveC(ref, x => { x.rows = [...arr(x.rows), rowOut(c, {id: uid('r')}, out)]; }, T('Ligne ajoutée')));
            }
            if (d.k7Edit !== undefined) {
                const i = Number(d.k7Edit);
                if (c.kind === 'demarch') { const s = arr(c.steps)[i]; if (!s) return; return formDialog(H, `✎ ${s.t}`, SPEC.demarch.rows, s, out => H.saveC(ref, x => { const y = arr(x.steps)[i]; if (y) Object.assign(y, out); x.tasks = tasksOf(x.steps); }, T('Démarche modifiée'))); }
                const r = arr(c.rows)[i]; if (!r) return;
                return formDialog(H, `✎ ${title}`, rowFields(c), rowIn(c, r), out => H.saveC(ref, x => { const y = arr(x.rows)[i]; if (y) x.rows[i] = rowOut(c, y, out); }, T('Ligne modifiée')));
            }
            if (d.k7Del !== undefined) {
                const i = Number(d.k7Del);
                if (c.kind === 'demarch') return H.saveC(ref, x => { x.steps = arr(x.steps).filter((_, j) => j !== i); x.tasks = tasksOf(x.steps); }, T('Démarche retirée'));
                return H.saveC(ref, x => { x.rows = arr(x.rows).filter((_, j) => j !== i); }, T('Ligne retirée'));
            }
        });
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs7.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, fresh, skeleton, body, bind, reportCss});

    /* ═════════ 👤 sur la page d'une personne : 7 modèles de « ⭐ Mes blocs » (Réglages → Éditeur de blocs) ═════════ */
    // pour la personne seulement : dans Enquêtes et Fiches, ces sortes sont déjà des blocs de la bibliothèque commune (pas de nom en double)
    // heritage-modeles-blocs.js est chargé plus loin dans index.php : on ajoute les modèles dès qu'il est là
    const pushModels = () => {
    const MD = ext.blocModels;
    if (MD?.MODELS && !MD.MODELS.some(m => m.id === 'k7_demarch')) {
        const PEF = ['person'], SRC = [['text', 'Source (cote, registre, page)']];
        MD.MODELS.push(
            {id: 'k7_demarch', family: 'p_memoire', icon: '🏛', name: 'Démarches officielles', desc: 'Les démarches faites pour cette personne : à qui, quand, la réponse.', targets: PEF,
                fields: [['text', 'La démarche'], ['text', 'À qui'], ['date', 'Envoyée le'], ['date', 'Réponse le'], ['longtext', 'Ce qui a été répondu']]},
            {id: 'k7_fmatri', family: 'p_guerre', icon: '🪪', name: 'Fiche matricule (recopiée)', desc: 'Classe, numéro, signalement, affectations, blessures, campagnes, décorations.', targets: PEF,
                fields: [['text', 'Classe'], ['text', 'Numéro matricule'], ['text', 'Bureau de recrutement'], ['longtext', 'Signalement'], ['longtext', 'Affectations'], ['longtext', 'Blessures'], ['longtext', 'Campagnes'], ...SRC]},
            {id: 'k7_services', family: 'p_guerre', icon: '🎖', name: 'État de services', desc: 'Les affectations et grades, avec les dates.', targets: PEF,
                fields: [['text', 'Date ou année'], ['text', 'Affectation, unité'], ['text', 'Grade'], ['place', 'Lieu'], ...SRC]},
            {id: 'k7_medals', family: 'p_guerre', icon: '🏅', name: 'Médailles et décorations (détail)', desc: 'Nom, date, motif (citation), source, photo de l’objet.', targets: PEF,
                fields: [['text', 'La décoration'], ['date', 'Date'], ['longtext', 'Motif (citation)'], ...SRC]},
            {id: 'k7_pension', family: 'p_guerre', icon: '💶', name: 'Dossier de pension', desc: 'Pension militaire, d’invalidité, de veuve : qui, combien, depuis quand.', targets: PEF,
                fields: [['select', 'La pension', ['Pension militaire', 'Pension d’invalidité', 'Pension de veuve', 'Pension d’ascendant', 'Autre']], ['text', 'Taux'], ['text', 'Montant'], ['date', 'Depuis'], ...SRC]},
            {id: 'k7_worklife', family: 'p_travail', icon: '🧰', name: 'Vie de travail', desc: 'Apprentissage, livret, patente, corporation, accidents, retraite.', targets: PEF,
                fields: [['text', 'Date ou année'], ['select', 'Quoi', ['Apprentissage', 'Livret d’ouvrier', 'Patente', 'Corporation ou syndicat', 'Lieu de travail', 'Accident du travail', 'Retraite ou pension', 'Autre']], ['text', 'Ce qui s’est passé'], ...SRC]},
            {id: 'k7_censuss', family: 'p_vie', icon: '🏘', name: 'Recensements successifs', desc: 'Le foyer d’un recensement à l’autre : âge et métier à chaque fois.', targets: PEF,
                fields: [['number', 'Année'], ['text', 'Commune'], ['text', 'Âge noté'], ['text', 'Métier noté'], ['longtext', 'Le foyer'], ...SRC]});
    }
    };
    if (ext.blocModels) pushModels(); else { document.addEventListener('DOMContentLoaded', pushModels); window.addEventListener('load', pushModels); } // les scripts « defer » passent tous avant DOMContentLoaded

    ext.blocsCommuns7 = {KINDS, HOSTS, LIB, SPEC, PRE, PRE_ORDER, LETTERS, LIMITS, READY, fresh, skeleton, body, stepOf, tasksOf, letterText, lockTools, readyItems, toLayout};
})();
