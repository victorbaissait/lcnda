/* LCNDA — 🧩 La page d'une enquête à la carte (« 08 Enquêtes » → une enquête), à la manière des widgets du tableau de bord
 * et des blocs de la fiche d'une personne :
 *  1. blocs à la carte (Question, Ce que je sais, Documents disponibles, Conclusion, Journal, Recherches sans résultat, Pièces,
 *     📊 Avancement, cadres à toi) : glisser pour ranger (ou ↑ ↓), cacher, plier, largeur 1 · 1/2 · 1/3 · 1/4 · 2/3 · 3/4, « ＋ Ajouter un bloc »,
 *     ↶ Annuler ; gardé pour l'enquête, et « ⭐ Par défaut » pour les nouvelles enquêtes ;
 *  2. cadres à toi : texte (mise en forme simple), liste à cocher, budget (avec le total) — « Hypothèses », « Contacts »… ; et les 21 sortes
 *     de la bibliothèque commune des blocs riches (heritage-blocs-communs.js + heritage-blocs-communs2.js, LCNDA_EXT.blocsCommuns, partagée
 *     avec les Fiches par un petit « hôte » : getC / saveC, ↶ Annuler, consultation, impression) : tableau, frise, galerie, liens, fiche à
 *     champs, compteur / objectif, questions-réponses, bloc composé, carte de l'enquête, recherche enregistrée, extrait d'acte, grille des
 *     sources, kanban, échéancier (rappels), courriers (+ lettre de demande aux archives), temps passé, petit arbre, arbre des hypothèses,
 *     lien vers une autre enquête, note vocale, croquis (le diagramme : le bloc « Diagramme » des fiches, « Comme dans les fiches ») ;
 *     et 26 de plus (heritage-blocs-communs3.js / 4.js, lots 3 et 4 : candidats, paroisses voisines, dépouillement, ADN, contexte, presse,
 *     preuve, prochaine étape, version à partager, fichiers joints, fil, bloc privé, mots-clés, parcours, adresse, cadastre, témoignage,
 *     photo à dater, mots illisibles, bibliographie, où chercher, carte mentale, sommaire, confiance, changements, calendrier) — l'hôte
 *     leur prête aussi ctx() (pistes, champs, recherches vides, conclusion), toc() et shareText() ;
 *     chacune renommable, avec icône et couleur, dans les modèles et « ⭐ Par défaut » (la forme sans le contenu) ; validées côté serveur
 *     (lib/enquetes_plus.php, enqp_custom_one) ; « ＋ Ajouter un bloc » : une recherche en haut, des rubriques repliables ;
 *     UN cadre commun pour tous les blocs (.enq-frame : un trait net, coins carrés, l'ombre bleue décalée, même marge, même en-tête),
 *     « Sans cadre » seulement si on le choisit (Apparence) ;
 *  3. les boutons du haut montrés ; 4. l'apparence (couleur, icône, image de couverture prise dans les pièces, compacte / aérée) ;
 *  5-6. Documents disponibles : une adresse devient « ↗ Nom du site » (sans utm_*, fbclid… ; l'adresse complète en bulle),
 *     un état par document (à consulter, consulté, commandé, reçu, rien trouvé), filtres par état, « → piste », « → source » ;
 *  7. Ce que je sais : **gras**, *italique*, listes, liens, @personnes et @lieux de la base ;
 *  8. les cotes d'archives (« 3 E 123 », « GR 1 K 205 »…) : la source de la base qui la porte, sinon « 🔍 Chercher cette cote » ;
 *  9. les états des pistes à soi (nom, couleur, icône) : la vue « Colonnes » les suit ;
 * 10. les champs en plus d'une piste (dépôt, cote, coût, demandée le, réponse attendue le → un rappel, lieu) ;
 * 11. le journal en frise, sur une carte (fonds hors ligne), en tableau ; des filtres gardés ;
 * 12. 📊 Avancement ; 13. mes modèles d'enquête ; 14. le rapport : les blocs imprimés, dans l'ordre choisi.
 * Rangé dans la base avec l'enquête (lib/enquetes_plus.php, colonne perso) ; défaut et modèles : genealogie-enquete-perso,
 * genealogie-enquete-modeles (gardés avec les réglages du site). Rien ne part en ligne : les liens s'ouvrent dans le navigateur.
 * 15. 🧱 20 blocs en plus (+ 15 de heritage-enquete-blocs2.js : frères et oncles, entourage, variantes du nom, signatures, lieux à identifier,
 *     notaires, dates, méthode, où j'en suis, contradictions, hypothèses en %, mur d'enquête, journée de l'acte, registres, comparer deux images) (bibliothèque : Sur la personne, Pour chercher, Pour s'organiser, Pour conclure) : automatiques (lib/enquete_blocs.php,
 *     un seul appel, seulement montrés et dépliés) ou à remplir (perso.bx) ; 16. 🗂 sections (perso.groups, layout.parent) ;
 *     17. 📒 « Comme dans les fiches » (heritage-fiches.js, LCNDA_EXT.fichesBlocks) et 📷 enquête photo reliée (perso.fb).
 * 18. ⭐ « Mes blocs » (heritage-mes-blocs.js, chargé avant) : dans « ＋ Ajouter un bloc », les blocs à soi faits pour les Enquêtes (Réglages →
 *     Éditeur de blocs) et « ＋ Créer mon bloc… » (l'éditeur, « Enquêtes » déjà coché) ; le bloc posé suit sa définition.
 * 19. ⚙ La barre du haut (clé « enquete », app-barres.js, data-bar-own : rangée ici, d'après « Boutons du haut ») : au départ celle d'une
 *     fiche — ✏️ Organiser · ＋ Bloc (la bibliothèque des blocs) · ⤓ Exporter ▾ · 🖨 Imprimer · ⋯ · ⭐ —, « ✎ Modifier » et « ⏱ » dans ⋯
 *     (un réglage gardé d'avant reste tel quel) ; « ⚙ Réorganiser cette barre… » au bout du ⋯ ouvre « Boutons du haut » ; ce qui ne tient pas passe dans ⋯.
 * Mode consultation : rien à modifier, la page telle qu'elle a été rangée. Essais : tests/test-mes-blocs.js, tests/test-enquete-perso.js, tests/test-enquete-blocs.js,
 * tests/test-fiches-blocs-communs.js (les blocs riches dans une fiche)
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const postA = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const KEY = 'genealogie-enquete-perso', MKEY = 'genealogie-enquete-modeles', PREFS = 'genealogie-enquetes-prefs';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const frDate = s => { if (!s) return ''; const d = new Date(window.LCNDA_I18N.jourIci(s) + 'T12:00:00'); return isNaN(d) ? String(s) : d.toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'short', year: 'numeric'}); };
    const hm = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? T('{h} h {m}', {h, m: String(m).padStart(2, '0')}) : m ? T('{m} min', {m}) : T('{s} s', {s: sec}); };
    const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0; return 'd' + h.toString(36); };
    const num = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
    const money = n => (Math.round(n * 100) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';

    /* ═════════ le catalogue des blocs ═════════ */
    // clé, icône, nom, aide, largeur de départ
    const BUILTIN = [
        ['persons', '👥', 'Personnes liées', 'Les personnes principales et secondaires de l’enquête', '12'],
        ['question', '❓', 'Question', 'Ce que tu cherches', '4'],
        ['known', '💡', 'Ce que je sais', 'Gras, italique, listes, liens et @personnes', '4'],
        ['documents', '📄', 'Documents disponibles', 'Les liens, l’état de chaque document, les cotes', '4'],
        ['conclusion', '✅', 'Conclusion', 'Ce que l’enquête a établi', '12'],
        ['journal', '🧭', 'Journal (pistes)', 'Les pistes : liste, colonnes, frise, carte, tableau', '12'],
        ['negatives', '🚫', 'Recherches sans résultat', 'Les registres parcourus sans rien trouver', '12'],
        ['pieces', '🖼', 'Pièces (médias)', 'Les médias évalués et leurs dossiers', '12'],
        ['diagrams', '📊', 'Diagrammes', 'Les diagrammes de l’enquête (hémicycle, frise, camembert…)', '12'], // sortis de « Pièces » : un bloc à part (heritage-diagrams.js)
        ['boards', '🧩', 'Tableaux', 'Les tableaux libres de l’enquête : notes, flèches, photos, fiches', '12'], // sortis de « Pièces » (heritage-boards.js)
        ['progress', '📊', 'Avancement', 'Pistes à explorer, explorées, impasses, documents reçus, temps passé', '12'],
    ];
    // 🧱 les blocs en plus, rangés par rubrique dans la bibliothèque (cachés au départ) : clé, icône, nom, aide, largeur, rubrique
    const MORE = [
        ['tree', '🌳', 'Petit arbre', 'Parents et grands-parents : une case vide, c’est ce qu’on cherche', '6', 'person'],
        ['lifeline', '🕰', 'Frise de sa vie', 'Ses événements datés, et les années sans aucun acte', '12', 'person'],
        ['known_db', '📋', 'Ce que la base sait déjà', 'Dates, lieux, métiers et sources déjà rangés', '6', 'person'],
        ['context', '🗓', 'Contexte de l’époque', 'Guerres, épidémies, histoire locale, communes : là où il a vécu', '6', 'person'],
        ['homonyms', '👥', 'Homonymes possibles', 'Même nom, prénom proche, né à 10 ans près', '6', 'search'],
        ['dna', '🧬', 'ADN', 'Les correspondances ADN de la personne et de sa branche', '6', 'search'],
        ['where', '🏛', 'Où chercher', 'Les archives de ses lieux, avec leur site officiel', '6', 'search'],
        ['searches', '🔎', 'Recherches toutes prêtes', 'Des liens déjà remplis (nom, lieu, années), ouverts dans ton navigateur', '6', 'search'],
        ['map', '🗺', 'Carte des lieux', 'Les lieux de la personne, des personnes liées et des pistes', '12', 'search'],
        ['needs', '🧩', 'Ce qui manque', 'Les besoins des pistes et ce qui y répond déjà', '6', 'search'],
        ['deadlines', '⏰', 'Prochaines échéances', 'Rappels et réponses attendues, par date', '4', 'organize'],
        ['letters', '📬', 'Courriers', 'Lettres envoyées et reçues : à qui, objet, état', '8', 'organize'],
        ['family_q', '💬', 'Questions pour la famille', 'À cocher, avec qui pourrait savoir', '6', 'organize'],
        ['links', '🔗', 'Liens utiles', 'Tes favoris pour cette enquête', '4', 'organize'],
        ['postit', '📌', 'Post-it', 'Une note courte, en couleur', '3', 'organize'],
        ['time', '⏱', 'Temps passé', 'Par semaine, d’après le chronomètre', '4', 'organize'],
        ['gallery', '🖼', 'Galerie', 'Les images de l’enquête, en grand', '12', 'organize'],
        ['proscons', '⚖️', 'Pour et contre', 'Par hypothèse : indices pour, indices contre, solidité de la preuve', '12', 'conclude'],
        ['transcripts', '📝', 'Transcriptions liées', 'Les actes de l’Atelier reliés à l’enquête', '6', 'conclude'],
        ['sources', '📚', 'Sources liées', 'Les sources de la personne et leur qualité', '6', 'conclude'],
    ];
    const X2 = () => ext.enqBlocs2; // 🧱 15 blocs de plus (heritage-enquete-blocs2.js, chargé avant) : dans les mêmes rubriques
    /* 🧱 les « fournées » de blocs en plus, arrivées d'un coup dans l'app (20 le 2 déc., 15 le 4 déc.) : voir LAYOUT_V et eff() */
    const GENS = [MORE.map(m => m[0]), (X2()?.MORE || []).map(m => m[0])].filter(g => g.length >= 4);
    MORE.push(...(X2()?.MORE || []));
    MORE.push(['annonces', '📣', 'Mes annonces', 'Les annonces préparées et « Où l’ai-je publiée ? »', '12', 'organize']); // 📣 après GENS : pas une « fournée »
    const XP = () => ext.enqBlocsPlus || []; // 🧩 des blocs en plus venus d'autres fichiers (heritage-fiche-widgets.js : « 🧩 Widgets »), chargés avant : après GENS, pas une « fournée »
    XP().forEach(x => MORE.push(...(x.MORE || [])));
    const LIB_SECTIONS = [['person', 'Sur la personne'], ['search', 'Pour chercher'], ['organize', 'Pour s’organiser'], ['conclude', 'Pour conclure']];
    BUILTIN.push(...MORE.map(m => m.slice(0, 5)));
    const BKEYS = BUILTIN.map(b => b[0]);
    const OFF0 = ['progress', ...MORE.map(m => m[0])]; // pas montrés au départ : « ＋ Ajouter un bloc »
    /* 🔀 deux cartes pour la même chose : la bibliothèque n'en garde qu'une (la sorte commune, qui va aussi dans les Fiches) ; le bloc d'avant
     * reste dessiné et modifiable dans les enquêtes qui l'ont, et la sorte gardée peut le montrer dedans (⇄ FOLD : « Aussi : … ») */
    const MERGED_MORE = {letters: 'mail', time: 'chrono', tree: 'ptree', gallery: 'gallery', context: 'epoque', where: 'where2', dna: 'dnam', deadlines: 'sched', dates: 'datecalc', compare: 'ba'};
    const FOLD = {mail: 'letters', chrono: 'time', ptree: 'tree', gallery: 'gallery', epoque: 'context', where2: 'where', dnam: 'dna', sched: 'deadlines'};
    const isGroup = k => /^g_[a-z0-9]+$/i.test(String(k)); // 🗂 une section : un cadre qui range plusieurs blocs
    // un bloc sorti d'un autre (anciennes pages) : il apparaît juste après lui, même largeur, même section, caché / plié s'il l'était
    const SPLIT_FROM = {diagrams: 'pieces', boards: 'diagrams'};
    /* 🙈 LAYOUT_V : un réglage écrit en entier (toutes les clés connues dans order, tous les blocs cachés dans hidden, « added » = les blocs
     * en plus ajoutés par la personne). Avant (pas de v), seul ce qui était écrit était gardé : un bloc en plus arrivé dans l'app après le
     * réglage était caché parce qu'il manquait dans order… jusqu'au premier glisser-déposer, qui réécrivait order avec TOUTES les clés de la
     * page sans les ajouter à hidden → les 35 blocs en plus (🧬 ADN, 🏛 Où chercher, 🔎 Recherches toutes prêtes, 🗺 Carte…) apparaissaient. */
    const LAYOUT_V = 2;
    const WIDTHS = [['12', '1'], ['6', '1/2'], ['4', '1/3'], ['3', '1/4'], ['8', '2/3'], ['9', '3/4']]; // comme ailleurs (fiche, sections, livrets)
    const KINDS = {text: ['📝', 'Texte'], list: ['☑️', 'Liste à cocher'], budget: ['💶', 'Budget']};
    const X3 = () => ext.blocsCommuns; // 🧱 la bibliothèque commune des blocs riches (heritage-blocs-communs.js et …2.js, chargés avant ; aussi dans les Fiches) : tableau, frise, galerie, liens, fiche à champs, compteur, questions-réponses, bloc composé, carte, recherche enregistrée, extrait d’acte…
    Object.assign(KINDS, X3()?.KINDS || {}); document.addEventListener('DOMContentLoaded', () => Object.assign(KINDS, X3()?.KINDS || {}), {once: true}); // une sorte ajoutée par un fichier chargé après celui-ci (🗃 app-archives-parlent.js)
    const isX3 = c => !!(c && X3()?.KINDS?.[c.kind]);
    const PRESETS = [['Préparer une rencontre', '🤝', 'list', 'meet'] /* 🗂 enquete-modeles : avec sa liste toute prête (heritage-blocs-communs7.js) */, ['Hypothèses', '🧪', 'list'], ['À demander aux archives', '📮', 'list'], ['Contacts', '📇', 'list'], ['Cotes à consulter', '🏷', 'list'], ['Budget', '💶', 'budget'], ['Notes', '📝', 'text']];
    const BUTTONS = [['edit', '✎', 'Modifier'], ['export', '⤓', 'Exporter'], ['print', '🖨', 'Imprimer'], ['more', '⋯', 'Plus d’actions (⋯)'], ['star', '⭐', 'Raccourci (⭐)'], ['chrono', '⏱', 'Chronomètre']];
    /* 🔘 les boutons du haut et les actions du ⋯ : Bouton / Dans ⋯ / Caché, dans l'ordre choisi (comme « ⚙️ Boutons de l'en-tête » de la fiche,
     * app-apparence.js) ; clé, icône, nom, où le trouver, où il est au départ, ce qu'il ne peut pas être.
     * Au départ, la même barre que celle d'une fiche (heritage-fiches.js) : ✏️ Organiser · ＋ Bloc · ⤓ Exporter ▾ · 🖨 Imprimer · ⋯ · ⭐ ;
     * « ✎ Modifier » et « ⏱ » dans le ⋯ (on peut les remettre en bouton) */
    const HEAD = [['org', '✏️', 'Organiser', '.enq-org-btn', 'button'], ['add', '＋', 'Ajouter un bloc', '.enq-add-btn', 'button'],
        ['export', '⤓', 'Exporter', '[data-enq-export]', 'button'], ['print', '🖨', 'Imprimer', '[data-enq-print]', 'button'],
        ['more', '⋯', 'Plus d’actions (⋯)', '.page-header details.ui-ph-more', 'button', ['menu', 'hidden']], ['star', '⭐', 'Raccourci (⭐)', '.h-sc-star', 'button', ['menu']],
        ['edit', '✎', 'Modifier', '#edit-investigation', 'menu'], ['chrono', '⏱', 'Chronomètre', '[data-enq-chrono]', 'menu'],
        ['m:org', '✏️', 'Organiser la page', '.ui-ph-menu > [data-enq-org], [data-enq-hk="m:org"]', 'menu'], ['m:printblocks', '🖨', 'Blocs du rapport…', '.ui-ph-menu > [data-enq-print-blocks], [data-enq-hk="m:printblocks"]', 'menu'],
        ['m:report', '⤓', 'Exporter le rapport…', '[data-enq-report-export]', 'menu'], ['m:dup', '⧉', 'Dupliquer l’enquête', '[data-enq-dup]', 'menu'],
        ['m:models', '🗂', 'Modèles d’enquête…', '.ui-ph-menu > [data-enqm-manager]', 'menu'], // 🗂 heritage-enquete-modeles.js : rangé comme les autres (sinon il restait en tête du ⋯, devant ✎ et ⏱)
        ['m:chronoreset', '⏱', 'Remettre le temps à zéro', '[data-enq-chrono-reset]', 'menu'], ['m:delete', '🗑', 'Supprimer l’enquête', '#delete-investigation', 'menu'],
        ['ranger', '📚', 'Ranger ce qu’on a trouvé', '.page-header [data-rgx-open]', 'button'], // 📚 app-ranger-trouve.js : tout va dans cette enquête
        ['annonce', '📣', 'Préparer une annonce', '[data-enq-annonce]', 'menu'], // 📣 heritage-annonce.js
        ['document', '📄', 'Lire un document pour cette enquête', '[data-enq-document]', 'menu']]; // 📄 app-document-lu-portes.js
    const HEAD_STATES = [['button', 'Bouton'], ['menu', 'Dans ⋯'], ['hidden', 'Caché']];
    /** le réglage des boutons : celui de l'enquête, sinon le défaut, sinon (anciennes enquêtes) les cases décochées → « Caché » */
    function headCfg(p, d) {
        // l'enquête d'abord (son réglage, ou ses anciennes cases), puis le défaut des nouvelles enquêtes (idem)
        const src = p.head && typeof p.head === 'object' ? p.head : !Array.isArray(p.buttonsOff) && d.head && typeof d.head === 'object' ? d.head : null, keys = HEAD.map(h => h[0]), st = {};
        HEAD.forEach(h => { st[h[0]] = h[4]; });
        if (src) {
            let o = Array.isArray(src.order) ? src.order.filter(k => keys.includes(k)) : [];
            // rangé avant « ✏️ Organiser » et « ＋ Bloc » dans la liste : la barre gardée telle qu'elle était (✎ et ⏱ en bouton,
            // 🧩 Organiser et ⏱ au bout de la rangée, juste avant ⋯) ; « ＋ Bloc », nouveau venu, dans le ⋯
            if (!o.includes('org') && !('org' in obj(src.st))) { o = [...o.filter(k => k !== 'chrono'), 'org', 'chrono']; Object.assign(st, {edit: 'button', chrono: 'button', add: 'menu'}); }
            Object.entries(obj(src.st)).forEach(([k, v]) => { const h = HEAD.find(x => x[0] === k); if (h && HEAD_STATES.some(x => x[0] === v) && !(h[5] || []).includes(v)) st[k] = v; });
            return {order: [...new Set([...o, ...keys])], st};
        }
        const off = Array.isArray(p.buttonsOff) ? p.buttonsOff : Array.isArray(d.buttonsOff) ? d.buttonsOff : [];
        off.forEach(k => { if (k === 'more') HEAD.filter(h => h[0].startsWith('m:')).forEach(h => { st[h[0]] = 'hidden'; }); else if (st[k] && st[k] !== 'hidden') st[k] = 'hidden'; }); // (une case décochée : nulle part)
        return {order: keys.slice(), st};
    }
    const DOC_STATES = [['todo', '⏳', 'À consulter'], ['seen', '👁', 'Consulté'], ['ordered', '📮', 'Commandé'], ['received', '📬', 'Reçu'], ['none', '🚫', 'Rien trouvé']];
    const BASES = [['to_explore', 'À explorer'], ['promising', 'En cours'], ['explored', 'Explorée'], ['closed', 'Impasse']];
    const BASE_STATUSES = {to_explore: ['to_explore_priority', 'to_explore'], promising: ['promising'], explored: ['explored'], closed: ['closed']};
    const DEF_STATUSES = [{key: 'todo', name: 'À explorer', base: 'to_explore'}, {key: 'doing', name: 'En cours', base: 'promising'}, {key: 'done', name: 'Explorée', base: 'explored'}, {key: 'dead', name: 'Impasse', base: 'closed'}];
    const FIELDS = [['depot', '🏛', 'Dépôt'], ['cote', '🏷', 'Cote'], ['cost', '💶', 'Coût'], ['asked', '📤', 'Demandée le'], ['due', '⏰', 'Réponse attendue le'], ['place', '📍', 'Lieu']];
    const FKEYS = FIELDS.map(f => f[0]);
    const VIEWS = [['timeline', '🕰', 'Frise'], ['map', '🗺', 'Carte'], ['table', '▦', 'Tableau']];
    const ICONS = ['🕵️', '🔍', '👪', '🎖', '🚢', '⛪', '🏛', '📜', '🧬', '🗺', '⚓', '🏠', '💍', '⚰️', '👶', '🌾'];
    const COLORS = ['#055dff', '#1aa34a', '#c98f00', '#d0182f', '#7b2ff7', '#0a8a8a', '#e0602a', '#5c6470'];
    const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Zm9.5-13.5 4 4"/></svg>'; // le crayon de l'app (app-harmony.js), posé tout de suite : la page ne bouge plus après coup
    const ITEM_KIND = {lead: 'Piste', link: 'Lien', source: 'Source', document: 'Document', note: 'Note', event: 'Événement'};

    /* ═════════ le réglage : celui de l'enquête, sinon le défaut des nouvelles enquêtes, sinon celui de départ ═════════ */
    const defaults = () => obj(lsGet(KEY, {}));
    /** 🖌 les cadres de la page (heritage-cadres.js) : {__all: tous les blocs, <bloc>: le sien, <section>: le cadre autour} — validés */
    const CAD = () => ext.cadres || null;
    function cleanCadres(v, keys) { const out = {}, C = CAD(); if (!C) return out; Object.entries(obj(v)).forEach(([k, st]) => { if (k !== '__all' && !keys.includes(k) && !(/^in:g_[a-z0-9]+$/i.test(k) && keys.includes(k.slice(3)))) return; const c = C.clean(st); if (!C.isEmpty(c)) out[k] = c; }); return out; }
    /** 🟦 la boîte qui porte LE cadre d'un bloc (un seul par bloc, enquete-perso.css « UN SEUL CADRE ») : la seule boîte intérieure
     *  de Question / Ce que je sais / Documents, de Conclusion et de Recherches sans résultat ; sinon le bloc lui-même */
    const cadreTarget = blk => blk.querySelector(':scope > .investigation-summary > .enq-sum, :scope > .enq-conclusion:only-child, :scope > .enq-negatives:only-child') || blk;
    function eff(perso) {
        const p = fixPerso(clone(perso)), d = defaults();
        const custom = (Array.isArray(p.custom) ? p.custom : Array.isArray(d.custom) ? d.custom : []).filter(c => c && /^c_[a-z0-9]+$/i.test(String(c.id)));
        const groups = (Array.isArray(p.groups) ? p.groups : Array.isArray(d.groups) ? d.groups : []).filter(g => g && isGroup(g.id)).map(g => ({id: String(g.id), title: String(g.title || '').slice(0, 80), icon: String(g.icon || '').slice(0, 8), eyebrow: String(g.eyebrow || '').slice(0, 40), ...(g.frame ? {frame: true} : {})}));
        const fb = (Array.isArray(p.fb) ? p.fb : Array.isArray(d.fb) ? d.fb : []).filter(b => b && isFb(b.id) && FB_TYPES.includes(b.type));
        const keys = [...BKEYS, ...custom.map(c => c.id), ...groups.map(g => g.id), ...fb.map(b => b.id)];
        const L0 = obj(p.layout && typeof p.layout === 'object' ? p.layout : d.layout);
        const order0 = Array.isArray(L0.order) ? L0.order.filter(k => keys.includes(k)) : [];
        const order = [...new Set([...order0, ...keys.filter(k => !order0.includes(k))])];
        const fresh = Array.isArray(L0.order) ? Object.keys(SPLIT_FROM).filter(k => !order0.includes(k)) : []; // à placer après leur ancien bloc
        fresh.forEach(k => { const i = order.indexOf(k); order.splice(i, 1); const at = order.indexOf(SPLIT_FROM[k]); order.splice(at < 0 ? order.length : at + 1, 0, k); });
        const hidden = Array.isArray(L0.hidden) ? L0.hidden.filter(k => keys.includes(k)) : OFF0.slice();
        fresh.forEach(k => { if (hidden.includes(SPLIT_FROM[k]) && !hidden.includes(k)) hidden.push(k); });
        // une clé qui n'était pas encore connue de ce réglage (bloc ajouté à l'app plus tard) : cachée si elle l'est au départ (avec ou sans order)
        keys.filter(k => !order0.includes(k) && OFF0.includes(k) && !hidden.includes(k)).forEach(k => hidden.push(k));
        const added = Array.isArray(L0.added) ? [...new Set(L0.added.filter(k => OFF0.includes(k) && keys.includes(k) && !hidden.includes(k)))] : [];
        // 🩹 un ancien réglage (sans v) abîmé par le glisser-déposer d'avant : une fournée ENTIÈRE de blocs en plus montrée d'un coup (20 ou 15
        // blocs, dont plusieurs que la bibliothèque ne propose même plus) ne vient pas de la personne → cachée de nouveau (gardé au prochain enregistrement)
        if (!(Number(L0.v) >= LAYOUT_V)) GENS.forEach(G => { if (G.every(k => keys.includes(k) && !hidden.includes(k))) hidden.push(...G); });
        const widths = {}; Object.entries(obj(L0.widths)).forEach(([k, w]) => { if (keys.includes(k) && WIDTHS.some(x => x[0] === String(w))) widths[k] = String(w); });
        const folded = Array.isArray(L0.folded) ? L0.folded.filter(k => keys.includes(k)) : [];
        // la section de chaque bloc ; une section peut être dans une section (un seul niveau : la section du dessus n'est dans aucune)
        const P0 = obj(L0.parent), gIds = new Set(groups.map(x => x.id)), parent = {};
        Object.entries(P0).forEach(([k, g]) => { g = String(g); if (!keys.includes(k) || !gIds.has(g) || g === k) return; if (isGroup(k) && (P0[g] || Object.values(P0).some((v, i) => String(v) === k && isGroup(Object.keys(P0)[i])))) return; parent[k] = g; });
        fresh.forEach(k => { const f = SPLIT_FROM[k]; if (!widths[k] && widths[f]) widths[k] = widths[f]; if (folded.includes(f) && !folded.includes(k)) folded.push(k); if (parent[f] && !parent[k]) parent[k] = parent[f]; });
        const st0 = Array.isArray(p.statuses) && p.statuses.length ? p.statuses : Array.isArray(d.statuses) && d.statuses.length ? d.statuses : DEF_STATUSES;
        const statuses = st0.filter(s => s && s.key && BASE_STATUSES[s.base]).map(s => ({key: String(s.key).replace(/[^a-z0-9_]/gi, '').slice(0, 40) || uid('s_'), name: String(s.name || '').slice(0, 60) || T('État'), base: s.base, color: /^#[0-9a-f]{3,8}$/i.test(String(s.color || '')) ? s.color : '', icon: String(s.icon || '').slice(0, 8)}));
        return {
            layout: {order, hidden, widths, folded, parent, added, v: LAYOUT_V}, custom, groups, fb, bx: obj(p.bx), cadres: cleanCadres(p.cadres !== undefined ? p.cadres : d.cadres, keys), statuses: statuses.length ? statuses : clone(DEF_STATUSES),
            fields: Array.isArray(p.fields) ? p.fields.filter(f => FKEYS.includes(f)) : Array.isArray(d.fields) ? d.fields.filter(f => FKEYS.includes(f)) : FKEYS.slice(),
            buttonsOff: Array.isArray(p.buttonsOff) ? p.buttonsOff : Array.isArray(d.buttonsOff) ? d.buttonsOff : [], head: headCfg(p, d),
            look: obj(p.look && typeof p.look === 'object' ? p.look : d.look),
            docs: obj(p.docs), items: obj(p.items), filters: Array.isArray(p.filters) ? p.filters : [], print: p.print && typeof p.print === 'object' ? p.print : null,
            pieces: p.pieces && typeof p.pieces === 'object' && !Array.isArray(p.pieces) ? p.pieces : null, // 🧾 le numéro des pièces (lib/fisc_deces.php)
        };
    }
    const widthOf = (e, k) => e.layout.widths[k] || BUILTIN.find(b => b[0] === k)?.[4] || '12';
    const isDefaultStatuses = st => st.length === DEF_STATUSES.length && st.every((s, i) => s.key === DEF_STATUSES[i].key && s.name === DEF_STATUSES[i].name && s.base === DEF_STATUSES[i].base && !s.color && !s.icon);
    const blockLabel = (e, k) => { const b = BUILTIN.find(x => x[0] === k); if (b) return `${b[1]} ${T(b[2])}`; if (k === 'plist') return `🗂 ${T('Liste des pièces')}`; const g = e.groups?.find(x => x.id === k); if (g) return `${g.icon || '🗂'} ${g.title || T('Section')}`; const f = e.fb?.find(x => x.id === k); if (f) return `${fbKind(f.type)[1]} ${fbTitle(f)}`; const c = e.custom.find(x => x.id === k); return c ? `${c.icon || KINDS[c.kind]?.[0] || '📝'} ${c.title || T('Cadre')}` : k; };
    /** 🗂 le sommaire : un bloc riche sans titre prend le nom de sa sorte (« 📰 Revue de presse » plutôt que « Cadre ») */
    const tocLabel = (e, k) => { const c = e.custom.find(x => x.id === k); if (c && !c.title) { const kk = ext.blocsCommuns?.kindOf?.(c.kind, 'enquete'); if (kk) return `${c.icon || kk[0]} ${T(kk[1])}`; } return blockLabel(e, k); };

    /* ═════════ l'enquête affichée ═════════ */
    let cur = {id: 0, perso: {}, places: {}, data: null, ctx: null};
    const editing = new Set(); // les enquêtes en train d'être rangées (✓ Terminé)
    /** PHP rend un objet vide en [] : on remet des objets là où il en faut */
    function fixPerso(p) {
        p = obj(p);
        ['docs', 'items', 'look', 'bx'].forEach(k => { if (k in p) p[k] = obj(p[k]); });
        if (p.layout && typeof p.layout === 'object') { p.layout = obj(p.layout); p.layout.widths = obj(p.layout.widths); if ('parent' in p.layout) p.layout.parent = obj(p.layout.parent); }
        return p;
    }
    function prepare(id, plus) { coteCache.clear(); /* une fiche de cote faite ailleurs (liste « 🏷 Cotes ») se voit tout de suite */ cur = {id: Number(id), perso: fixPerso(clone(plus?.extras?.perso)), places: obj(plus?.places), data: null, ctx: null, ex: plus?.extras || {}, neg: Array.isArray(plus?.negatives) ? plus.negatives : [], pieces: obj(plus?.pieces)}; }
    const E = () => eff(cur.perso);

    /** enregistrer le réglage de l'enquête (tout), avec « ↶ Annuler » ; redessine la page */
    // un réglage à la fois : deux clics rapides (ou deux changements) ne partent pas chacun de l'état d'avant — le second attend le premier
    let saveQ = Promise.resolve();
    /** une écriture du réglage (perso_save) mise dans la file : enregistrements, ↶ Annuler et ↷ Rétablir passent les uns après les autres */
    const queued = fn => { const run = saveQ.then(fn); saveQ = run.catch(() => {}); return run; };
    // l'enquête est celle du geste : si une autre est ouverte pendant l'attente, le changement va quand même dans la bonne
    function save(mut, msg, opts = {}) { const c = cur; return queued(() => saveNow(cur.id === c.id ? cur : c, mut, msg, opts)); }
    /* also : {undo, redo} d'un geste fait avec l'enregistrement (ex. une variante de nom rangée sur la fiche) : un seul « ↶ Annuler » défait les deux */
    async function saveNow(c, mut, msg, {quiet = false, redraw = true, also = null} = {}) {
        if (kiosk()) { toast(T('Mode consultation : rien ne peut être modifié.'), 'error'); return false; }
        const id = c.id, before = clone(c.perso), next = fixPerso(clone(c.perso)); let after = next;
        mut(next);
        try { await post('perso_save', {investigation_id: id, perso: next}); } catch (error) { toast(error.message, 'error'); return false; }
        c.perso = next; if (cur.id === id) cur.perso = next;
        // ↶ / ↷ : dans la file aussi ; si d'autres changements ont suivi, seul ce geste est repris (UI.undoOnly), le reste est gardé
        const full = (p, q) => { const o = clone(p); Object.keys(q).forEach(k => { if (!(k in o)) own(o, k); }); return o; }; // une clé pas encore écrite vaut son défaut
        const again = (from, to) => queued(async () => {
            const now = fixPerso(clone(cur.id === id ? cur.perso : (await get('detail', {id})).extras?.perso));
            const p = JSON.stringify(now) === JSON.stringify(from) ? clone(to) : fixPerso(UI().undoOnly(now, full(from, to), full(to, from)));
            await post('perso_save', {investigation_id: id, perso: p}); if (cur.id === id) { cur.perso = clone(p); await cur.ctx?.reload?.(); }
        });
        if (!quiet) undoToast(msg, {undo: async () => { await also?.undo(); await again(after, before); }, redo: async () => { await also?.redo(); await again(before, after); }});
        if (redraw && cur.id === id) { await cur.ctx?.reload?.(); if (cur.id === id) after = clone(cur.perso); } // le serveur a pu remettre un texte en forme
        return true;
    }
    /** une partie du réglage, détachée du défaut : la valeur en cours (eff) recopiée dans l'enquête puis changée */
    // 🙈 le réglage des blocs est toujours réécrit EN ENTIER (eff : toutes les clés, les blocs cachés au départ compris), jamais à moitié :
    // sinon une écriture qui part de la page (glisser-déposer) montrait les blocs que le réglage d'avant cachait sans les nommer
    const own = (p, key) => {
        if (key === 'layout') {
            const raw = p.layout && typeof p.layout === 'object' ? obj(p.layout) : null, L = clone(eff(p).layout);
            if (raw) { // une clé d'un fichier de blocs pas chargé cette fois : gardée telle quelle (ni perdue, ni montrée)
                const known = new Set([...BKEYS, ...L.order]), keep = k => typeof k === 'string' && !known.has(k) && /^[a-z][a-z0-9_]{0,40}$/.test(k);
                arr(raw.order).filter(keep).forEach(k => { if (!L.order.includes(k)) L.order.push(k); });
                arr(raw.hidden).filter(keep).forEach(k => { if (!L.hidden.includes(k)) L.hidden.push(k); });
            }
            p.layout = L; return L;
        }
        if (p[key] === undefined || p[key] === null) p[key] = clone(eff(p)[key]); return p[key];
    };

    /* ═════════ liens propres, texte mis en forme, cotes ═════════ */
    const TRACK = /^(utm_[a-z_]*|fbclid|gclid|gclsrc|dclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|hsa_[a-z]*|mkt_tok|oly_[a-z_]*|vero_[a-z]*|pk_[a-z]*|piwik_[a-z]*|mtm_[a-z]*|ref_src|ref_url|spm|wbraid|gbraid|srsltid|si)$/i;
    function cleanUrl(u) {
        try { const x = new URL(String(u).trim()); if (!/^https?:$/.test(x.protocol)) return String(u); [...x.searchParams.keys()].forEach(k => { if (TRACK.test(k)) x.searchParams.delete(k); }); let s = x.toString(); if (!x.search && s.endsWith('?')) s = s.slice(0, -1); return s; } catch (_) { return String(u); }
    }
    function linkHtml(url, label = '', plain = false) {
        const raw = String(url).trim(), clean = cleanUrl(raw), tip = clean !== raw ? T('Adresse complète : {u}', {u: raw}) : raw;
        if (!/^https?:\/\/[^\s]+$/i.test(clean)) return esc(label || raw); // 🔒 seulement http / https : javascript:, data:… restent du texte
        if (plain) return `<a href="${esc(clean)}">${esc(label || (UI().siteName?.(clean)) || clean)}</a>`;
        return UI().extLink ? UI().extLink(clean, label, {title: tip, attrs: 'data-enq-link'}) : `<a href="${esc(clean)}" target="_blank" rel="noopener noreferrer" title="${esc(tip)}" data-enq-link>↗ ${esc(label || clean)}</a>`;
    }
    // les cotes d'archives : série (lettres) entre deux nombres, « GR 1 K 205 », « 3 E 123 », « 4 M 56 », « 1234 W 5 », « 2 Fi 34 », « 3 E 145/2 »
    const COTE_RE = /(?<![\p{L}\p{N}/.,-])(?:GR\s?\d{1,3}\s?[A-Z]{1,2}\s?\d{1,6}|\d{1,4}\s?(?:ETP|EDT|Fi|Mi|E|M|J|W|Q|P|R|S|T|U|V|X|Z|L|K|H|G|F|D|C|B|O|Y)\s?\d{1,6})(?:\s?\/\s?\d{1,5})?(?![\p{L}\p{N}])/gu;
    const cotesIn = t => [...new Set((String(t || '').match(COTE_RE) || []).map(c => c.replace(/\s+/g, ' ').trim()))];
    const coteHtml = (c, plain) => (plain ? `<b>${esc(c)}</b>` : `<button type="button" class="enq-cote" data-enq-cote="${esc(c)}" title="${esc(T('Cote d’archives : clique pour la retrouver ou la chercher'))}">🏷 ${esc(c)}</button>`);
    /* 🧾 les pièces numérotées (heritage-blocs-fisc.js) : celles de l'enquête ouverte ; dans un rapport, celles de l'enquête imprimée (reportFor) */
    let rpt = null;
    const reportFor = r => { rpt = r ? {inv: obj(r.inv), pieces: obj(r.pieces), media: arr(r.media), custom: eff(r.perso).custom} : null; };
    const piecesNow = plain => (plain ? obj(rpt?.pieces) : obj(cur.pieces));
    /** un texte simple (conclusion, note d'une piste) : sans danger dans la page, ses « P9 » cliquables */
    const pieceText = (text, plain = false) => ext.fiscDeces?.textHtml?.(text, piecesNow(plain), plain) ?? esc(text);
    const pieceBadge = id => ext.fiscDeces?.mediaBadge?.(piecesNow(false), id) || '';
    /** le texte mis en forme : **gras**, *italique*, listes (- ou 1.), [texte](adresse), adresses, @[Nom](p:12) / @[Lieu](l:5), cotes */
    function rich(text, {plain = false, cotes = true} = {}) {
        const ph = []; const hold = h => `\u0002${ph.push(h) - 1}\u0003`;
        let s = String(text ?? '');
        s = s.replace(/@\[([^\]\n]{1,120})\]\((p|l):(\d{1,9})\)/g, (m, name, k, id) => hold(plain ? `<b>${k === 'p' ? '@' : '📍'}${esc(name)}</b>` : k === 'p' ? `<button type="button" class="enq-mention is-person table-link" data-open-person="${id}" title="${esc(T('Ouvrir la fiche'))}">@${esc(name)}</button>` : `<button type="button" class="enq-mention is-place" data-enq-place="${id}" title="${esc(T('Un lieu de la base'))}">📍${esc(name)}</button>`));
        s = s.replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, (m, label, url) => hold(linkHtml(url, label, plain)));
        s = s.replace(/\bhttps?:\/\/[^\s<>"'\u0002\u0003]+[^\s<>"'.,;:!?)\]\u0002\u0003]/g, u => hold(linkHtml(u, '', plain)));
        if (cotes) s = s.replace(COTE_RE, c => hold(coteHtml(c.replace(/\s+/g, ' ').trim(), plain)));
        if (ext.fiscDeces) s = ext.fiscDeces.mapRefs(s, piecesNow(plain), m => hold(ext.fiscDeces.refHtml(m, plain))); // 🧾 « P9 » : un lien vers la pièce
        const inline = t => esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(«])[*_]([^*_\n]+)[*_](?=$|[\s).,;:!?»])/g, '$1<i>$2</i>');
        const out = []; let list = null;
        const close = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
        s.split('\n').forEach(line => {
            const ul = line.match(/^\s*[-•*]\s+(.*)$/), ol = line.match(/^\s*\d{1,3}[.)]\s+(.*)$/);
            if (ul || ol) { const tag = ul ? 'ul' : 'ol'; if (!list || list.tag !== tag) { close(); list = {tag, items: []}; } list.items.push(inline((ul || ol)[1])); return; }
            close();
            if (line.trim()) out.push(`<p>${inline(line)}</p>`);
        });
        close();
        return `<div class="enq-rt">${out.join('').replace(/\u0002(\d+)\u0003/g, (m, i) => ph[Number(i)] || '')}</div>`;
    }

    /* ═════════ les documents disponibles ═════════ */
    const docLines = text => String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
    const docUrl = line => (line.match(/\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/) || [])[0] || '';
    const docTitle = line => { const u = docUrl(line); const t = line.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(u, '').replace(/^[-•*]\s+/, '').replace(/[\s:–—-]+$/, '').trim(); return t || (u ? (UI().siteName?.(cleanUrl(u)) || u) : line); };
    const docState = (e, line) => obj(e.docs[hash(line)]);
    function docsHtml(e, text, ro) {
        const lines = docLines(text);
        if (!lines.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📄</span><span class="empty-line-text">${esc(T('Aucun document noté : ✎ pour en écrire un par ligne (avec son adresse).'))}</span></p>`;
        const counts = Object.fromEntries(DOC_STATES.map(s => [s[0], 0])); lines.forEach(l => { counts[docState(e, l).s || 'todo']++; });
        const filter = cur.docFilter || '';
        const chips = `<div class="enq-doc-filter segmented" role="group" aria-label="${esc(T('Filtrer les documents par état'))}"><button type="button" data-enq-docf="" class="${filter ? '' : 'is-active'}" aria-pressed="${filter ? 'false' : 'true'}">${esc(T('Tous'))} <small>${lines.length}</small></button>${DOC_STATES.filter(s => counts[s[0]]).map(([k, ic, l]) => `<button type="button" data-enq-docf="${k}" class="${filter === k ? 'is-active' : ''}" aria-pressed="${filter === k}">${ic} ${esc(T(l))} <small>${counts[k]}</small></button>`).join('')}</div>`;
        return `${lines.length > 1 ? chips : ''}<ul class="enq-docs">${lines.map(line => {
            const st = docState(e, line), s = st.s || 'todo', k = hash(line), ds = DOC_STATES.find(x => x[0] === s);
            return `<li class="enq-doc is-${s}" data-enq-doc="${k}" data-state="${s}"${filter && filter !== s ? ' hidden' : ''}><div class="enq-doc-txt">${rich(line)}</div><div class="enq-doc-acts">${ro ? `<span class="enq-doc-st">${ds[1]} ${esc(T(ds[2]))}</span>` : `<select class="enq-doc-sel" data-enq-doc-state="${k}" aria-label="${esc(T('État du document'))}">${DOC_STATES.map(([v, ic, l]) => `<option value="${v}"${v === s ? ' selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select>`}${st.piste ? `<span class="ui-badge is-blue" title="${esc(T('Déjà une piste'))}">🧭 ${esc(T('piste'))}</span>` : ro ? '' : `<button type="button" class="button small secondary" data-enq-doc-piste="${k}" title="${esc(T('En faire une piste du journal'))}">→ ${esc(T('en faire une piste'))}</button>`}${st.source ? `<span class="ui-badge is-green" title="${esc(T('Déjà une source de la base'))}">📚 ${esc(T('source'))}</span>` : ro ? '' : `<button type="button" class="button small secondary" data-enq-doc-source="${k}" title="${esc(T('En faire une source de la base, reliée à la personne'))}">→ ${esc(T('en faire une source'))}</button>`}</div></li>`;
        }).join('')}</ul>`;
    }

    /* ═════════ les états des pistes ═════════ */
    function kanbanCols() {
        if (!cur.id) return null;
        const st = E().statuses;
        if (isDefaultStatuses(st)) return null;
        return st.map(s => [s.key, s.name, BASE_STATUSES[s.base], {color: s.color, icon: s.icon}]);
    }
    function colOfItem(it, e = E()) {
        const own = e.items[String(it.id)]?.st; if (!own) return null;
        const s = e.statuses.find(x => x.key === own);
        return s && BASE_STATUSES[s.base].includes(it.status) ? s.key : null;
    }
    const statusOf = (e, it) => e.statuses.find(s => s.key === colOfItem(it, e)) || e.statuses.find(s => BASE_STATUSES[s.base].includes(it.status)) || e.statuses[e.statuses.length - 1];
    function setItemCol(id, iid, col) {
        return queued(async () => {
            if (Number(id) !== cur.id) return;
            const next = clone(cur.perso); next.items = obj(next.items); next.items[String(iid)] = {...obj(next.items[String(iid)]), st: col};
            await post('perso_save', {investigation_id: id, perso: next}); cur.perso = next;
        });
    }

    /* ═════════ les champs en plus d'une piste ═════════ */
    const fieldsOf = (e, iid) => obj(e.items[String(iid)]);
    const overdue = f => !!(f.due && !f.answered && f.due < today());
    function fieldChips(e, f) {
        const on = e.fields, out = [];
        if (on.includes('depot') && f.depot) out.push(`<span class="enq-fchip">🏛 ${esc(f.depot)}</span>`);
        if (on.includes('cote') && f.cote) out.push(`<span class="enq-fchip">${coteHtml(f.cote)}</span>`);
        if (on.includes('cost') && f.cost) out.push(`<span class="enq-fchip">💶 ${esc(f.cost)}</span>`);
        if (on.includes('asked') && f.asked) out.push(`<span class="enq-fchip">📤 ${esc(T('demandée le {d}', {d: frDate(f.asked)}))}</span>`);
        if (on.includes('due') && f.due) out.push(`<span class="enq-fchip${overdue(f) ? ' is-late' : ''}">${overdue(f) ? '⏰ ' + esc(T('en retard : réponse attendue le {d}', {d: frDate(f.due)})) : f.answered ? '✓ ' + esc(T('réponse reçue')) : '⏰ ' + esc(T('réponse attendue le {d}', {d: frDate(f.due)}))}</span>`);
        if (on.includes('place') && f.place) out.push(`<span class="enq-fchip">📍 ${esc(f.place)}</span>`);
        return out.length ? `<div class="enq-fchips">${out.join('')}</div>` : '';
    }
    function openFieldsDialog(id, item, reload) {
        if (kiosk()) return;
        const e = E(), f = fieldsOf(e, item.id), on = e.fields, P = window.LCNDA_PICKER;
        const dlg = document.createElement('dialog'); dlg.className = 'modal enq-perso-dlg enq-fields-dlg';
        const row = (k, html) => (on.includes(k) ? html : '');
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('PISTE'))}</span><h2>📋 ${esc(item.title)}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="form-grid">${row('depot', `<label>${esc(T('Dépôt'))}<input name="depot" maxlength="200" value="${esc(f.depot || '')}" placeholder="${esc(T('Ex. AD de la Corrèze'))}"></label>`)}
            ${row('cote', `<label>${esc(T('Cote'))}<input name="cote" maxlength="120" value="${esc(f.cote || '')}" placeholder="3 E 123"></label>`)}
            ${row('cost', `<label>${esc(T('Coût'))}<input name="cost" maxlength="40" value="${esc(f.cost || '')}" placeholder="12,50"></label>`)}
            ${row('asked', `<label>${esc(T('Demandée le'))}<input type="date" name="asked" value="${esc(f.asked || '')}"></label>`)}
            ${row('due', `<label>${esc(T('Réponse attendue le'))}<input type="date" name="due" value="${esc(f.due || '')}"></label><label class="checkbox-line"><input type="checkbox" name="answered"${f.answered ? ' checked' : ''}> ${esc(T('Réponse reçue'))}</label>`)}
            ${row('place', `<div class="span-2"><span class="pk-lab">${esc(T('Lieu'))}</span>${P?.pickerField ? P.pickerField({name: 'enq_f_place', kind: 'place', value: f.place_id ? {id: f.place_id, title: f.place || '', kind: 'place'} : null}) : `<input name="place" value="${esc(f.place || '')}">`}</div>`)}</div>
            <p class="muted"><small>${esc(T('Une date « réponse attendue » ajoute un rappel sur la piste : il passe au rouge quand la date est dépassée.'))}</small></p>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button" data-enq-fields-go>${esc(T('Enregistrer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        let place = {id: f.place_id || 0, name: f.place || ''};
        dlg.addEventListener('picker-change', ev => { const it = ev.detail?.item; place = it && it.id ? {id: Number(it.id), name: it.title || it.name || ''} : {id: 0, name: ''}; });
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault();
            const fm = ev.target, val = n => (fm.elements[n] ? fm.elements[n].value.trim() : (f[n] || ''));
            const fields = {depot: val('depot'), cote: val('cote'), cost: val('cost'), asked: val('asked'), due: val('due'), answered: fm.elements.answered ? fm.elements.answered.checked : !!f.answered,
                place_id: fm.elements.enq_f_place ? place.id : (f.place_id || 0), place: fm.elements.enq_f_place ? place.name : (fm.elements.place ? val('place') : (f.place || '')), st: f.st};
            try {
                const r = await post('item_fields', {investigation_id: id, item_id: item.id, fields, keep_st: 1});
                dlg.close();
                cur.perso.items = obj(cur.perso.items); cur.perso.items[String(item.id)] = r.fields;
                const undo = async () => { await post('item_fields', {investigation_id: id, item_id: item.id, fields: r.before || {}}); await post('item_reminder_restore', {item_id: item.id, reminder: r.before_reminder}); await reload(); };
                const redo = async () => { await post('item_fields', {investigation_id: id, item_id: item.id, fields}); await reload(); };
                undoToast(r.reminder ? T('Champs gardés ; rappel ajouté pour le {d}', {d: frDate(fields.due)}) : T('Champs de la piste gardés'), {undo, redo});
                await reload();
            } catch (error) { toast(error.message, 'error'); }
        });
        dlg.showModal();
    }
    function itemMenu(id, item, reload) {
        if (kiosk() || Number(id) !== cur.id) return [];
        return [{icon: '📋', label: T('Champs de la piste… (dépôt, cote, coût, dates)'), run: () => openFieldsDialog(id, item, reload)}];
    }

    /* ═════════ les vues du journal : frise, carte, tableau ═════════ */
    const prefs = () => obj(lsGet(PREFS, {}));
    const setPref = (k, v) => lsSet(PREFS, {...prefs(), [k]: v});
    const itemDate = (e, it) => fieldsOf(e, it.id).asked || String(it.created_at || ''); // « 2026-10-18 12:00:00 » se trie comme son jour ; frDate n'en montre que le jour
    const stChip = (e, it) => { const s = statusOf(e, it); return `<span class="enq-stchip"${s?.color ? ` style="--enq-kc:${esc(s.color)}"` : ''}>${s?.icon ? esc(s.icon) + ' ' : ''}${esc(T(s?.name || ''))}</span>`; };
    function filtered(e, items) {
        const f = cur.filter || {}, q = String(f.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        return items.filter(it => {
            if (f.st && statusOf(e, it)?.key !== f.st) return false;
            if (q) { const hay = `${it.title} ${it.notes || ''} ${Object.values(fieldsOf(e, it.id)).join(' ')}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); if (!hay.includes(q)) return false; }
            return true;
        });
    }
    function timelineHtml(e, items) {
        const list = filtered(e, items).slice().sort((a, b) => itemDate(e, a).localeCompare(itemDate(e, b)) || a.id - b.id);
        if (!list.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🕰</span><span class="empty-line-text">${esc(T('Aucune piste à mettre sur la frise.'))}</span></p>`;
        let year = '';
        return `<ol class="enq-frise">${list.map(it => { const d = itemDate(e, it), y = d.slice(0, 4), f = fieldsOf(e, it.id); const head = y !== year ? `<li class="enq-frise-year" aria-hidden="true">${esc(y || '—')}</li>` : ''; year = y;
            return `${head}<li class="enq-frise-i${overdue(f) ? ' is-late' : ''}" data-enq-jitem="${it.id}"><span class="enq-frise-dot"></span><time>${esc(frDate(d))}</time><div><span class="investigation-item-kind-badge">${esc(T(ITEM_KIND[it.kind] || it.kind))}</span> <b>${esc(it.title)}</b> ${stChip(e, it)}${fieldChips(e, f)}</div></li>`; }).join('')}</ol>`;
    }
    const TABLE_COLS = [['title', 'Piste'], ['kind', 'Nature'], ['status', 'État'], ['depot', 'Dépôt'], ['cote', 'Cote'], ['cost', 'Coût'], ['asked', 'Demandée le'], ['due', 'Réponse attendue'], ['created', 'Ajoutée le']];
    function tableHtml(e, items) {
        const list = filtered(e, items), sort = cur.tsort || {k: 'created', dir: 1};
        const val = (it, k) => { const f = fieldsOf(e, it.id); return k === 'title' ? it.title : k === 'kind' ? T(ITEM_KIND[it.kind] || it.kind) : k === 'status' ? T(statusOf(e, it)?.name || '') : k === 'cost' ? num(f.cost) : k === 'created' ? String(it.created_at || '') : String(f[k] || ''); };
        list.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', {sensitivity: 'base', numeric: true})) * sort.dir || a.id - b.id; });
        const total = list.reduce((s, it) => s + num(fieldsOf(e, it.id).cost), 0);
        return `<div class="data-table-wrap enq-jtable-wrap"><table class="data-table enq-jtable"><thead><tr>${TABLE_COLS.map(([k, l]) => `<th><button type="button" data-enq-tsort="${k}" aria-sort="${sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}">${esc(T(l))}${sort.k === k ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead><tbody>${list.map(it => { const f = fieldsOf(e, it.id); return `<tr data-enq-jitem="${it.id}"${overdue(f) ? ' class="is-late"' : ''}><td><b>${esc(it.title)}</b></td><td>${esc(T(ITEM_KIND[it.kind] || it.kind))}</td><td>${stChip(e, it)}</td><td>${esc(f.depot || '')}</td><td>${f.cote ? coteHtml(f.cote) : ''}</td><td class="num">${esc(f.cost || '')}</td><td>${esc(frDate(f.asked))}</td><td>${f.due ? `${overdue(f) ? '⏰ ' : ''}${esc(frDate(f.due))}` : ''}</td><td>${esc(frDate(it.created_at))}</td></tr>`; }).join('') || `<tr><td colspan="${TABLE_COLS.length}" class="muted">${esc(T('Aucune piste dans ce filtre.'))}</td></tr>`}</tbody>${total ? `<tfoot><tr><td colspan="5">${esc(T('Total des coûts'))}</td><td class="num"><b>${esc(money(total))}</b></td><td colspan="3"></td></tr></tfoot>` : ''}</table></div>`;
    }
    function mapHtml(e, items, width) {
        const pts = filtered(e, items).map(it => ({it, p: cur.places[String(it.id)]})).filter(x => x.p && Number.isFinite(x.p.lat) && Number.isFinite(x.p.lon));
        if (!pts.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🗺</span><span class="empty-line-text">${esc(T('Aucune piste avec un lieu : choisis un lieu dans « 📋 Champs de la piste », ou relie un événement qui a un lieu.'))}</span></p>`;
        const W = Math.max(260, Math.min(1200, Math.round(width || 700))), H = Math.round(Math.min(420, Math.max(240, W * 0.55)));
        const px = (lat, lon, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
        const lats = pts.map(x => x.p.lat), lons = pts.map(x => x.p.lon);
        let z = 12; for (; z > 1; z--) { const a = px(Math.max(...lats), Math.min(...lons), z), b = px(Math.min(...lats), Math.max(...lons), z); if (b[0] - a[0] < W - 60 && b[1] - a[1] < H - 60) break; }
        const c = px((Math.max(...lats) + Math.min(...lats)) / 2, (Math.max(...lons) + Math.min(...lons)) / 2, z), left = c[0] - W / 2, top = c[1] - H / 2, world = 2 ** z;
        let tiles = '';
        const tile = (zz, x, y) => (A().mapTileUrl ? A().mapTileUrl('offline', zz, x, y) : `api.php?action=offline_tile&z=${zz}&x=${((x % 2 ** zz) + 2 ** zz) % 2 ** zz}&y=${y}`);
        for (let tx = Math.floor(left / 256); tx <= Math.floor((left + W) / 256); tx++) for (let ty = Math.floor(top / 256); ty <= Math.floor((top + H) / 256); ty++) { if (ty < 0 || ty >= world) continue; tiles += `<img class="enq-map-tile" alt="" loading="lazy" src="${esc(tile(z, tx, ty))}" style="left:${Math.round(tx * 256 - left)}px;top:${Math.round(ty * 256 - top)}px">`; }
        const marks = pts.map(({it, p}) => { const [x, y] = px(p.lat, p.lon, z), s = statusOf(e, it); return `<button type="button" class="enq-map-pin" data-enq-jitem="${it.id}" style="left:${Math.round(x - left)}px;top:${Math.round(y - top)}px${s?.color ? `;--enq-kc:${esc(s.color)}` : ''}" title="${esc(`${it.title} · ${p.name}`)}"><span aria-hidden="true">${esc(s?.icon || '📍')}</span><span class="sr-only">${esc(it.title)}</span></button>`; }).join('');
        return `<div class="enq-map" style="height:${H}px" role="img" aria-label="${esc(T('Carte des pistes'))}">${tiles}${marks}</div><ul class="enq-map-legend">${pts.map(({it, p}) => `<li data-enq-jitem="${it.id}">📍 <b>${esc(p.name)}</b> — ${esc(it.title)} ${stChip(e, it)}</li>`).join('')}</ul><small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`;
    }

    /* ═════════ 📊 avancement ═════════ */
    function progressCounts(e, items, docsText) {
        const c = {todo: 0, done: 0, dead: 0, total: items.length};
        items.forEach(it => { const b = statusOf(e, it)?.base; if (b === 'to_explore') c.todo++; else if (b === 'closed') c.dead++; else c.done++; });
        const lines = docLines(docsText); c.docs = lines.length; c.received = lines.filter(l => docState(e, l).s === 'received').length;
        return c;
    }
    function progressHtml(e, items, docsText, elapsed, plain = false) {
        const c = progressCounts(e, items, docsText), pct = n => (c.total ? Math.round(n * 100 / c.total) : 0);
        const bar = c.total ? `<div class="enq-prog-bar" role="img" aria-label="${esc(T('{a} explorées, {b} impasses, {c} à explorer', {a: c.done, b: c.dead, c: c.todo}))}"><span class="is-done" style="width:${pct(c.done)}%"></span><span class="is-dead" style="width:${pct(c.dead)}%"></span><span class="is-todo" style="width:${pct(c.todo)}%"></span></div>` : '';
        return `<div class="enq-prog">${plain ? '' : bar}<ul class="enq-prog-nums"><li data-enq-prog="todo"><b>${c.todo}</b> ${esc(T('à explorer'))}</li><li data-enq-prog="done"><b>${c.done}</b> ${esc(T('explorées'))}</li><li data-enq-prog="dead"><b>${c.dead}</b> ${esc(T('impasses'))}</li><li data-enq-prog="docs"><b>${c.received}</b> / ${c.docs} ${esc(T('documents reçus'))}</li><li data-enq-prog="time"><b>${esc(hm(elapsed))}</b> ${esc(T('de temps passé'))}</li></ul></div>`;
    }

    /* ═════════ les cadres à toi ═════════ */
    function customBody(c, ro) {
        if (isX3(c)) return X3().body(c, {ro}, H3());
        if (c.kind === 'text') return c.text ? rich(c.text) : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📝</span><span class="empty-line-text">${esc(T(ro ? 'Vide.' : 'Vide : ✎ pour écrire.'))}</span></p>`;
        const items = Array.isArray(c.items) ? c.items : [], budget = c.kind === 'budget';
        const total = items.reduce((s, x) => s + num(x.amount), 0);
        return `<ul class="enq-clist${budget ? ' is-budget' : ''}">${items.map((x, i) => `<li class="${x.done ? 'is-done' : ''}" data-enq-ci="${i}">${budget ? '' : `<input type="checkbox" data-enq-ci-done="${i}"${x.done ? ' checked' : ''}${ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}">`}<span class="enq-ci-t">${rich(x.t, {}).replace(/^<div class="enq-rt"><p>|<\/p><\/div>$/g, '')}</span>${budget ? `<span class="enq-ci-amt">${esc(money(num(x.amount)))}</span>` : ''}${ro ? '' : `<button type="button" class="icon-button small" data-enq-ci-del="${i}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}">×</button>`}</li>`).join('')}</ul>${!budget && !items.length && !ro && ext.blocsCommuns7 ? `<p class="enq-k7-ready"><button type="button" class="button small secondary" data-k7-ready="meet">🤝 ${esc(T('Contenu prêt : préparer une rencontre'))}</button></p>` : ''}${budget ? `<p class="enq-budget-total" data-enq-budget-total>${esc(T('Total'))} : <b>${esc(money(total))}</b></p>` : ''}${ro ? '' : `<form class="enq-ci-add" data-enq-ci-add><input name="t" maxlength="300" placeholder="${esc(T(budget ? 'Une dépense…' : 'Ajouter une ligne…'))}" aria-label="${esc(T('Nouvelle ligne'))}">${budget ? `<input name="amount" inputmode="decimal" maxlength="20" placeholder="${esc(T('Montant'))}" aria-label="${esc(T('Montant'))}">` : ''}<button type="submit" class="button small secondary">＋</button></form>`}`;
    }

    /* ═════════ 🧱 les blocs en plus (bibliothèque : Sur la personne, Pour chercher, Pour s'organiser, Pour conclure) ═════════
     * Automatiques : calculés par le serveur d'un seul appel (lib/enquete_blocs.php, op blocks), seulement s'ils sont montrés et dépliés.
     * À remplir : rangés dans perso.bx (courriers, questions, liens, post-it, pour et contre), avec ↶ Annuler. */
    const AUTO = ['tree', 'lifeline', 'known_db', 'homonyms', 'dna', 'context', 'map', 'needs', 'time', 'transcripts', 'sources', 'letters'];
    AUTO.push(...(X2()?.AUTO || []).filter(k => !AUTO.includes(k))); // calculés dans le même appel (lib/enquete_blocs2.php)
    const NEEDS_PERSON = ['where', 'searches'];
    const POSTIT_COLORS = [['yellow', 'Jaune'], ['pink', 'Rose'], ['green', 'Vert'], ['blue', 'Bleu'], ['orange', 'Orange']];
    const LETTER_STATES = [['waiting', '⏳', 'En attente'], ['answered', '📬', 'Réponse reçue'], ['none', '🚫', 'Sans réponse'], ['done', '✓', 'Classé']];
    const EVID = [['direct', 'Direct'], ['indirect', 'Indirect'], ['negative', 'Négatif']]; // comme les dossiers de preuve (heritage-preuve.js)
    const QUAL = [['original', 'Originale'], ['derived', 'Dérivée'], ['authored', 'Écrite par un auteur']];
    const CERT0 = {tocheck: ['À vérifier', 'yellow', '❓'], proved: ['Prouvé', 'green', '✅'], probable: ['Probable', 'blue', '👍'], possible: ['Possible', 'yellow', '🤔'], refuted: ['Réfuté', 'red', '⛔']};
    const CERT = () => (ext.preuve?.CERT && typeof ext.preuve.CERT === 'object' ? ext.preuve.CERT : CERT0);
    const SRC_QUAL = {3: 'Preuve directe', 2: 'Preuve secondaire', 1: 'Douteuse', 0: 'Peu fiable'};
    const SEARCH_SITES = ['so3_openarchives', 'francearchives', 'socface', 'geneanet', 'familysearch', 'filae', 'memoiredeshommes', 'gallica', 'retronews', 'matchid'];
    const NEED_WHAT = {birth: 'Acte de naissance', marriage: 'Acte de mariage', death: 'Acte de décès', census: 'Recensement', military: 'Registre matricule', notarial: 'Acte notarié', photo: 'Photo', source: 'Source', other: 'Autre'};
    const isMore = k => MORE.some(m => m[0] === k);
    const bxList = (e, k) => (Array.isArray(e.bx[k]) ? e.bx[k] : []);
    const emptyLine = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const pbtn = (o, attrs, html, cls = '') => (o.plain ? `<span>${html}</span>` : `<button type="button" class="${cls}" ${attrs}>${html}</button>`);
    const personBtn = (o, x) => (x ? pbtn(o, `data-enq-pp="${Number(x.id)}" title="${esc(T('Ouvrir la fiche'))}"`, `${esc(x.name)}${x.years ? ` <small class="muted">${esc(x.years)}</small>` : ''}`, 'enq-pp table-link') : '');
    const delBtn = (o, attrs) => (o.ro ? '' : `<button type="button" class="icon-button small" ${attrs} aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}">×</button>`);

    /** les données des blocs automatiques : gardées un moment pour l'enquête (une page redessinée ne redemande rien) */
    const autoCache = new Map();
    function autoSig(ctx) {
        const d = ctx.data || {};
        return [ctx.inv?.person_id, (d.items || []).map(i => `${i.id}:${i.status}:${i.linked_event_id || ''}`).join(','), (d.linked_persons || []).map(x => x.person_id).join(','), ctx.ex?.running ? 'r' : '', Math.floor((ctx.ex?.elapsed || 0) / 60), JSON.stringify(obj(cur.perso.items))].join('|');
    }
    function autoBox(id, sig) {
        let c = autoCache.get(id);
        if (!c || c.sig !== sig || Date.now() - c.t > 90000) { c = {sig, t: Date.now(), data: {}}; autoCache.set(id, c); }
        return c;
    }
    async function autoFetch(id, keys, box) {
        const miss = keys.filter(k => !(k in box.data));
        if (miss.length || !box.data.person) {
            const r = await get('blocks', {id, keys: miss.join(',')});
            Object.assign(box.data, r);
        }
        return box.data;
    }
    /** Où chercher et les recherches toutes prêtes : le moteur de « 🌍 Où chercher ? » et les sites de « Chercher sur internet » */
    async function oucData(pid) {
        const O = ext.ouChercher, C = window.LCNDA_OU_CHERCHER;
        if (!O?.loadPerson || !C?.context) return null;
        const data = await O.loadPerson(pid);
        const ctx = C.context(data.raw);
        let params = null, sites = [];
        try {
            const w = A().webSearchContext(data.detail), life = A().webSearchLifeRange ? A().webSearchLifeRange(w) : {from: ctx.by, to: ctx.dy};
            params = A().webSearchParams(w, {years: true, y1: life.from, y2: life.to, place: w.places?.[0]?.value || '', spouse: ''});
            const all = A().webSearchAllSites?.() || [];
            sites = SEARCH_SITES.map(k => all.find(s => s[0] === k)).filter(Boolean).map(s => { let href = ''; try { href = A().safeUrl ? A().safeUrl(s[3](params)) : s[3](params); } catch (_) { href = ''; } return {key: s[0], label: String(s[1]).replace(/^\p{Extended_Pictographic}️?\s*/u, ''), href}; }).filter(s => /^https?:\/\//i.test(s.href));
        } catch (_) { sites = []; }
        return {depts: ctx.depts || [], params, sites};
    }

    /* — les corps des blocs (o.plain : pour le rapport, sans bouton) — */
    const TREE_SLOTS = [['f', 1, 0, 'father'], ['m', 1, 1, 'mother'], ['ff', 2, 0, 'father'], ['fm', 2, 1, 'mother'], ['mf', 2, 2, 'father'], ['mm', 2, 3, 'mother']];
    function treeHtml(d, o) {
        const g = d?.gens || [[null], [null, null], [null, null, null, null]], self = g[0][0];
        const childOf = (gen, i) => (gen === 1 ? self : g[1][Math.floor(i / 2)]);
        const cell = (gen, i) => {
            const x = g[gen][i], slot = TREE_SLOTS.find(s => s[1] === gen && s[2] === i), rel = slot[3] === 'father' ? T('Père') : T('Mère');
            if (x) return `<div class="enq-tree-c is-full" data-slot="${slot[0]}">${pbtn(o, `data-enq-pp="${x.id}" title="${esc(T('Ouvrir la fiche'))}"`, `<small class="muted">${esc(rel)}</small><b>${esc(x.name)}</b>${x.years ? `<small>${esc(x.years)}</small>` : ''}`, 'enq-tree-b')}</div>`;
            const child = childOf(gen, i);
            if (!child) return `<div class="enq-tree-c is-none" data-slot="${slot[0]}"><small class="muted">${esc(rel)}</small><span>—</span></div>`;
            const title = slot[3] === 'father' ? T('Trouver le père de {n}', {n: child.name}) : T('Trouver la mère de {n}', {n: child.name});
            return `<div class="enq-tree-c is-empty" data-slot="${slot[0]}">${o.ro ? `<span><small class="muted">${esc(rel)}</small><b>？</b><small>${esc(T('à trouver'))}</small></span>` : `<button type="button" class="enq-tree-b" data-enq-tree-find="${slot[0]}" data-title="${esc(title)}" title="${esc(T('En faire une piste du journal'))}"><small class="muted">${esc(rel)}</small><b>？</b><small>${esc(T('à trouver : en faire une piste'))}</small></button>`}</div>`;
        };
        if (!self) return emptyLine('🌳', T('La personne de l’enquête est introuvable.'));
        return `<div class="enq-tree" role="group" aria-label="${esc(T('Petit arbre'))}"><div class="enq-tree-row is-g2">${[0, 1, 2, 3].map(i => cell(2, i)).join('')}</div><div class="enq-tree-row is-g1">${[0, 1].map(i => cell(1, i)).join('')}</div><div class="enq-tree-row is-g0"><div class="enq-tree-c is-self">${pbtn(o, `data-enq-pp="${self.id}"`, `<b>${esc(self.name)}</b>${self.years ? `<small>${esc(self.years)}</small>` : ''}`, 'enq-tree-b')}</div></div></div>`;
    }
    function lifelineHtml(d) {
        const ev = d?.events || [], gaps = d?.gaps || [];
        if (!ev.length) return emptyLine('🕰', T('Aucun événement daté pour cette personne : la frise est vide.'));
        const rows = []; let gi = 0;
        ev.forEach((x, i) => {
            rows.push(`<li class="enq-life-i"><time>${esc(x.year)}</time><span><b>${esc(T(x.label))}</b>${x.date && x.date !== String(x.year) ? ` <small class="muted">${esc(x.date)}</small>` : ''}${x.place ? ` · 📍 ${esc(x.place)}` : ''}</span></li>`);
            const nx = ev[i + 1]; if (nx && gaps[gi] && gaps[gi].from === x.year && gaps[gi].to === nx.year) { rows.push(`<li class="enq-life-gap">⚠ ${esc(T('Aucun acte entre {a} et {b} ({n} ans)', {a: String(gaps[gi].from), b: String(gaps[gi].to), n: gaps[gi].to - gaps[gi].from}))}</li>`); gi++; }
        });
        const tail = gaps.find(g => g.to === null);
        if (tail) rows.push(`<li class="enq-life-gap">⚠ ${esc(T('Aucun acte après {a} : son décès n’est pas connu', {a: String(tail.from)}))}</li>`);
        return `<ol class="enq-life">${rows.join('')}</ol>${d.undated ? `<small class="muted">${esc(T('{n} événement(s) sans date ne sont pas sur la frise.', {n: d.undated}))}</small>` : ''}`;
    }
    function knownHtml(d, o) {
        if (!d) return '';
        const ev = x => (x ? `${esc(x.date || '?')}${x.place ? ` · 📍 ${esc(x.place)}` : ''}` : `<span class="muted">${esc(T('pas encore dans la base'))}</span>`);
        return `<dl class="enq-kv"><dt>${esc(T('Naissance'))}</dt><dd>${ev(d.birth)}</dd><dt>${esc(T('Mariage'))}</dt><dd>${ev(d.marriage)}</dd><dt>${esc(T('Décès'))}</dt><dd>${ev(d.death)}</dd>
            <dt>${esc(T('Métiers'))}</dt><dd>${d.jobs?.length ? d.jobs.map(esc).join(' · ') : `<span class="muted">${esc(T('aucun noté'))}</span>`}</dd>
            <dt>${esc(T('Lieux'))}</dt><dd>${d.places?.length ? d.places.map(p => `📍 ${esc(p)}`).join(' · ') : `<span class="muted">—</span>`}</dd>
            <dt>${esc(T('Sources'))}</dt><dd>${d.source_count ? `${esc(T('{n} source(s) déjà rangée(s)', {n: d.source_count}))}<ul>${d.sources.map(s => `<li>📚 ${esc(s.title)}</li>`).join('')}</ul>` : `<span class="muted">${esc(T('aucune'))}</span>`}</dd></dl><small class="muted">${esc(T('{n} événement(s) dans la base', {n: d.events || 0}))}</small>`;
    }
    function homonymsHtml(d, o) {
        const l = d?.list || [];
        if (d?.reason === 'no_name') return emptyLine('👥', T('La personne n’a pas de nom : pas d’homonyme à chercher.'));
        if (!l.length) return emptyLine('👥', T('Aucun homonyme dans ta base (même nom, prénom proche, né à 10 ans près).'));
        return `<ul class="enq-xlist">${l.map(x => `<li>${personBtn(o, {id: x.id, name: x.name})} <small class="muted">${[x.birth ? T('né(e) vers {y}', {y: String(x.birth)}) : T('naissance inconnue'), x.place ? '📍 ' + x.place : '', x.km != null ? T('à {n} km', {n: x.km}) : ''].filter(Boolean).map(esc).join(' · ')}</small></li>`).join('')}</ul>${d.total > l.length ? `<small class="muted">${esc(T('et {n} autre(s)', {n: d.total - l.length}))}</small>` : ''}`;
    }
    function dnaHtml(d, o, name) {
        const l = d?.list || [];
        const open = o.plain ? '' : `<p><button type="button" class="button small secondary" data-enq-dna-open>🧬 ${esc(T('Ouvrir l’ADN'))}</button></p>`;
        if (!l.length) return emptyLine('🧬', d?.kits ? T('{n} test(s) ADN, mais aucune correspondance reliée à {p} ni à sa branche (parents, grands-parents).', {n: d.kits, p: name}) : T('Aucun test ADN ni correspondance reliée à {p} ou à sa branche. Range tes tests dans l’onglet ADN, puis relie les correspondances aux fiches.', {p: name})) + open;
        return `<ul class="enq-xlist">${l.map(x => `<li><b>${x.person_id ? personBtn(o, {id: x.person_id, name: x.name}) : esc(x.name)}</b> <span class="ui-badge is-blue">${esc(x.cm)} cM</span> <small class="muted">${[x.relationship, x.side === 'paternal' ? T('côté paternel') : x.side === 'maternal' ? T('côté maternel') : '', x.kit].filter(Boolean).map(esc).join(' · ')}</small></li>`).join('')}</ul>${open}`;
    }
    function contextHtml(d, o) {
        const l = d?.list || [], cm = d?.communes || [];
        const src = (url, label) => (url && /^https?:\/\//i.test(url) ? (o.plain ? ` <small>(${esc(label || T('source'))} : ${esc(url)})</small>` : ` ${linkHtml(url, label || T('source'))}`) : label ? ` <small class="muted">(${esc(label)})</small>` : '');
        if (!l.length && !cm.length) return emptyLine('🗓', d?.reason ? T(d.reason) : T('Rien de noté pour ses lieux et son époque.'));
        return `<ul class="enq-xlist enq-ctx">${cm.map(c => `<li class="is-commune">🏛 <b>${esc(c.title)}</b> <small>${esc(c.detail)}</small>${src(c.url, c.src)}</li>`).join('')}${l.map(x => `<li${x.local ? ' class="is-local"' : ''}><b>${esc(x.from)}${x.to > x.from ? '–' + esc(x.to) : ''}</b> ${esc(x.title)}${x.local ? ` <span class="ui-badge is-green">${esc(T('près de chez lui·elle'))}</span>` : ''}${x.phrase ? `<br><small>${esc(x.phrase)}</small>` : ''}${x.hint ? `<br><small class="muted">💡 ${esc(x.hint)}</small>` : ''}${src(x.url, x.src)}</li>`).join('')}</ul>`;
    }
    /** des épingles sur le fond de carte hors ligne ; {line: true} : reliées dans l'ordre par un trait (🛤 Parcours d'une vie), p.num écrit sur l'épingle */
    function pinsMap(points, width, opts = {}) {
        const W = Math.max(260, Math.min(1200, Math.round(width || 700))), H = Math.round(Math.min(380, Math.max(220, W * 0.5)));
        const px = (lat, lon, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
        const lats = points.map(x => x.lat), lons = points.map(x => x.lon);
        let z = 12; for (; z > 1; z--) { const a = px(Math.max(...lats), Math.min(...lons), z), b = px(Math.min(...lats), Math.max(...lons), z); if (b[0] - a[0] < W - 60 && b[1] - a[1] < H - 60) break; }
        const c = px((Math.max(...lats) + Math.min(...lats)) / 2, (Math.max(...lons) + Math.min(...lons)) / 2, z), left = c[0] - W / 2, top = c[1] - H / 2, world = 2 ** z;
        const tile = (zz, x, y) => (A().mapTileUrl ? A().mapTileUrl('offline', zz, x, y) : `api.php?action=offline_tile&z=${zz}&x=${((x % 2 ** zz) + 2 ** zz) % 2 ** zz}&y=${y}`);
        let tiles = '';
        for (let tx = Math.floor(left / 256); tx <= Math.floor((left + W) / 256); tx++) for (let ty = Math.floor(top / 256); ty <= Math.floor((top + H) / 256); ty++) { if (ty < 0 || ty >= world) continue; tiles += `<img class="enq-map-tile" alt="" loading="lazy" src="${esc(tile(z, tx, ty))}" style="left:${Math.round(tx * 256 - left)}px;top:${Math.round(ty * 256 - top)}px">`; }
        const ic = {person: '👤', linked: '👥', piste: '🧭'};
        const at = p => { const [x, y] = px(p.lat, p.lon, z); return [Math.round(x - left), Math.round(y - top)]; };
        const line = opts.line && points.length > 1 ? `<svg class="enq-map-line" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${points.map(p => at(p).join(',')).join(' ')}"/></svg>` : '';
        return `<div class="enq-map" style="height:${H}px;max-width:${W}px" role="img" aria-label="${esc(opts.label || T('Carte des lieux de l’enquête'))}">${tiles}${line}${points.map(p => { const [x, y] = at(p); return `<span class="enq-map-pin is-${esc(p.kind)}${p.num ? ' has-num' : ''}" style="left:${x}px;top:${y}px" title="${esc(`${p.name} · ${p.labels.join(' · ')}`)}"><span aria-hidden="true">${p.num ? esc(p.num) : ic[p.kind] || '📍'}</span></span>`; }).join('')}</div>`;
    }
    function mapBlockHtml(d, o, width) {
        const pts = d?.points || [];
        if (!pts.length) return emptyLine('🗺', T('Aucun lieu placé sur la carte : donne des coordonnées aux lieux de la personne ou des pistes.'));
        const legend = `<ul class="enq-map-legend">${pts.map(p => `<li>${p.kind === 'piste' ? '🧭' : p.kind === 'linked' ? '👥' : '👤'} <b>${esc(p.name)}</b> — ${p.labels.map(l => esc(T(l))).join(' · ')}</li>`).join('')}</ul>`;
        return o.plain ? legend : `${pinsMap(pts, width)}${legend}<small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`;
    }
    function needsHtml(d, o) {
        const l = d?.list || [], W = ext.cxNeeds?.WHAT || {};
        if (!l.length) return emptyLine('🧩', T('Aucun besoin : les pistes « à explorer » en donnent un (acte de naissance, de décès…).'));
        return `<ul class="enq-xlist">${l.map(n => `<li>${pbtn(o, `data-enq-need="${n.item_id}" title="${esc(T('Voir la piste'))}"`, `${esc(W[n.what]?.[0] || '🧩')} <b>${esc(T(W[n.what]?.[1] || NEED_WHAT[n.what] || n.what))}</b>`, 'enq-link-btn')} <small class="muted">${[n.person, n.place, n.from ? (n.to && n.to !== n.from ? `${n.from}–${n.to}` : String(n.from)) : '', n.item ? T('piste « {t} »', {t: n.item}) : ''].filter(Boolean).map(esc).join(' · ')}</small>${n.have ? ` <span class="ui-badge is-green">✓ ${esc(T('{n} réponse(s) déjà dans la base', {n: n.have}))}</span>` : ''}${n.guessed ? ` <span class="ui-badge">${esc(T('deviné'))}</span>` : ''}</li>`).join('')}</ul>`;
    }
    function timeHtml(d) {
        const w = (d?.weeks || []).slice(0, 10);
        if (!w.length && !d?.before) return emptyLine('⏱', T('Pas encore de temps compté : lance le chronomètre ⏱ en haut de la page.'));
        const max = Math.max(1, ...w.map(x => x.seconds));
        return `<ul class="enq-time">${w.map(x => `<li><span class="enq-time-w">${esc(T('semaine du {d}', {d: frDate(x.week)}))}</span><span class="enq-time-bar"><span style="width:${Math.max(3, Math.round(x.seconds * 100 / max))}%"></span></span><b>${esc(hm(x.seconds))}</b></li>`).join('')}</ul>${d.before ? `<small class="muted">${esc(T('Avant le suivi par semaine : {t}', {t: hm(d.before)}))}</small><br>` : ''}<small>${esc(T('Total'))} : <b>${esc(hm(d.total))}</b>${d.running ? ' · ⏱ ' + esc(T('en cours')) : ''}</small>`;
    }
    function transcriptsHtml(d, o) {
        const l = d?.list || [];
        if (!l.length) return emptyLine('📝', T('Aucun acte de l’Atelier relié aux pistes ou à la personne.'));
        return `<ul class="enq-xlist">${l.map(x => `<li>${pbtn(o, `data-enq-act="${x.act_id}" title="${esc(T('Ouvrir la transcription'))}"`, `📜 <b>${esc(x.title || T('Acte'))}</b>`, 'enq-link-btn')} <small class="muted">${[x.date, x.place, x.via === 'piste' ? T('piste « {t} »', {t: x.item}) : x.role ? T('relevé(e) : {r}', {r: x.role}) : T('relevé(e) dans l’acte')].filter(Boolean).map(esc).join(' · ')}</small></li>`).join('')}</ul>`;
    }
    function sourcesHtml(d, o) {
        const l = d?.list || [];
        if (!l.length) return emptyLine('📚', T('Aucune source reliée à la personne ou à ses événements.'));
        const q = s => (s.quality === '' ? `<span class="ui-badge">${esc(T('qualité non notée'))}</span>` : `<span class="ui-badge is-${Number(s.quality) >= 3 ? 'green' : Number(s.quality) === 2 ? 'blue' : 'yellow'}">${esc(T(SRC_QUAL[s.quality] || s.quality))}</span>`);
        return `<ul class="enq-xlist">${l.map(s => `<li>📚 <b>${esc(s.title)}</b> ${q(s)}${s.uses > 1 ? ` <small class="muted">${esc(T('citée {n} fois', {n: s.uses}))}</small>` : ''}${s.url && /^https?:\/\//i.test(s.url) ? ' ' + (o.plain ? `<small>${esc(s.url)}</small>` : linkHtml(s.url)) : ''}</li>`).join('')}</ul>`;
    }
    function whereHtml(x, o) {
        if (!x) return emptyLine('🏛', T('« Où chercher ? » n’est pas disponible.'));
        const deps = x.depts || [];
        const list = deps.length ? `<ul class="enq-xlist">${deps.map(d => `<li>🏛 <b>${esc(d.service || T('Archives du département'))}</b> <small class="muted">${esc([d.name, d.place].filter(Boolean).join(' · '))}</small>${d.url ? ' ' + (o.plain ? `<small>${esc(d.url)}</small>` : linkHtml(d.url, T('site officiel'))) : ''}</li>`).join('')}</ul>` : emptyLine('🏛', T('Aucun lieu connu pour la personne : ajoute un lieu à sa naissance, son mariage ou son décès.'));
        return `${list}${o.plain ? '' : `<p><button type="button" class="button small secondary" data-enq-ouc-open>🌍 ${esc(T('Toutes les idées de « Où chercher ? »'))}</button></p>`}`;
    }
    function searchesHtml(person, x, o) {
        if (!person) return '';
        if (!person.online_ok) return emptyLine('🔒', person.private ? T('Fiche confidentielle : pas de recherche en ligne pour elle.') : T('Personne vivante (ou peut-être vivante) : pas de recherche en ligne pour elle.'));
        if (kiosk()) return emptyLine('🔒', T('Mode consultation : pas de liens de recherche avec un nom.'));
        if (!x || !x.sites.length) return emptyLine('🔎', T('Aucun site de recherche disponible.'));
        const p = x.params || {};
        return `<p class="muted"><small>${esc([p.name, p.place, p.y1 ? `${p.y1}–${p.y2 || ''}` : ''].filter(Boolean).join(' · '))}</small></p><ul class="enq-xlist enq-search-l" data-enq-searches>${x.sites.map(s => `<li>${o.plain ? `${esc(s.label)} <small>${esc(s.href)}</small>` : linkHtml(s.href, s.label)}</li>`).join('')}</ul><small class="muted">${esc(T('Chaque lien s’ouvre dans ton navigateur, rien n’est envoyé tout seul.'))}</small>`;
    }
    /* — les blocs à remplir — */
    function deadlinesList(e, data) {
        const out = [], seen = new Set();
        (data?.items || []).forEach(it => { if (it.reminder_mode && it.reminder_mode !== 'none' && it.reminder_due_at && !Number(it.reminder_done)) { out.push({date: String(it.reminder_due_at).slice(0, 10), t: it.title, kind: T('Rappel'), item: it.id}); seen.add(`${it.id}|${String(it.reminder_due_at).slice(0, 10)}`); } });
        (data?.items || []).forEach(it => { const f = fieldsOf(e, it.id); if (f.due && !f.answered && !seen.has(`${it.id}|${f.due}`)) out.push({date: f.due, t: it.title, kind: T('Réponse attendue'), item: it.id}); });
        bxList(e, 'letters').forEach(l => { if (l.due && l.state === 'waiting') out.push({date: l.due, t: `${l.who || ''}${l.subject ? ' — ' + l.subject : ''}`, kind: T('Courrier')}); });
        return out.sort((a, b) => a.date.localeCompare(b.date));
    }
    function deadlinesHtml(e, data, o) {
        const l = deadlinesList(e, data).slice(0, 15), td = today();
        if (!l.length) return emptyLine('⏰', T('Aucune échéance : ajoute un rappel ou une date « réponse attendue » à une piste.'));
        return `<ul class="enq-dl">${l.map(x => `<li class="${x.date < td ? 'is-late' : x.date === td ? 'is-today' : ''}"><time>${esc(frDate(x.date))}</time><span>${x.date < td ? `<b>${esc(T('en retard'))}</b> · ` : ''}<small class="muted">${esc(x.kind)}</small> ${x.item && !o.plain ? pbtn(o, `data-enq-need="${x.item}"`, esc(x.t), 'enq-link-btn') : esc(x.t)}</span></li>`).join('')}</ul>`;
    }
    function lettersHtml(e, o) {
        const l = bxList(e, 'letters').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        const st = s => LETTER_STATES.find(x => x[0] === s) || LETTER_STATES[0];
        const rows = l.length ? `<ul class="enq-letters">${l.map(x => `<li data-id="${esc(x.id)}"><span class="enq-lt-dir" title="${esc(T(x.dir === 'in' ? 'Reçue' : 'Envoyée'))}">${x.dir === 'in' ? '📥' : '📤'}</span><span class="enq-lt-main"><b>${esc(x.who || '—')}</b>${x.subject ? ` — ${esc(x.subject)}` : ''}<br><small class="muted">${esc(frDate(x.date))}${x.due ? ' · ' + esc(T('réponse attendue le {d}', {d: frDate(x.due)})) : ''}</small></span>${o.ro ? `<span class="enq-lt-st">${st(x.state)[1]} ${esc(T(st(x.state)[2]))}</span>` : `<select data-enq-lt-state="${esc(x.id)}" aria-label="${esc(T('État du courrier'))}">${LETTER_STATES.map(([k, ic, n]) => `<option value="${k}"${(x.state || 'waiting') === k ? ' selected' : ''}>${ic} ${esc(T(n))}</option>`).join('')}</select>`}${delBtn(o, `data-enq-bx-del="letters:${esc(x.id)}"`)}</li>`).join('')}</ul>` : emptyLine('📬', T('Aucun courrier noté pour cette enquête.'));
        const form = o.ro ? '' : `<form class="enq-bx-form" data-enq-bx-add="letters"><select name="dir" aria-label="${esc(T('Sens'))}"><option value="out">📤 ${esc(T('Envoyée'))}</option><option value="in">📥 ${esc(T('Reçue'))}</option></select><input type="date" name="date" value="${today()}" aria-label="${esc(T('Date'))}"><input name="who" maxlength="120" placeholder="${esc(T('À qui / de qui'))}" aria-label="${esc(T('À qui / de qui'))}"><input name="subject" maxlength="200" placeholder="${esc(T('Objet'))}" aria-label="${esc(T('Objet'))}"><label class="enq-bx-due">${esc(T('Réponse attendue le'))} <input type="date" name="due"></label><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        return `${rows}${form}<div data-enq-letters-reg></div>`;
    }
    function lettersRegHtml(d) {
        const l = d?.list || []; if (!l.length) return '';
        return `<h4 class="enq-bx-sub">📮 ${esc(T('Dans le Registre de courriers'))}</h4><ul class="enq-xlist">${l.map(x => `<li><b>${esc(x.who || '—')}</b>${x.subject ? ` — ${esc(x.subject)}` : ''} <small class="muted">${esc(frDate(x.date))}${x.done ? ' · ✓' : x.due ? ' · ' + esc(T('relance le {d}', {d: frDate(x.due)})) : ''}</small></li>`).join('')}</ul>`;
    }
    function familyQHtml(e, o) {
        const l = bxList(e, 'family_q');
        const rows = l.length ? `<ul class="enq-clist">${l.map(x => `<li class="${x.done ? 'is-done' : ''}"><input type="checkbox" data-enq-fq-done="${esc(x.id)}"${x.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}"><span class="enq-ci-t">${esc(x.t)}${x.who || x.pid ? ` <small class="muted">→ ${x.pid ? personBtn(o, {id: x.pid, name: x.who || '#' + x.pid}) : esc(x.who)}</small>` : ''}</span>${delBtn(o, `data-enq-bx-del="family_q:${esc(x.id)}"`)}</li>`).join('')}</ul>` : emptyLine('💬', T('Aucune question pour la famille.'));
        const P = window.LCNDA_PICKER;
        const form = o.ro ? '' : `<form class="enq-bx-form" data-enq-bx-add="family_q"><input name="t" maxlength="300" placeholder="${esc(T('Une question…'))}" aria-label="${esc(T('Question'))}"><input name="who" maxlength="120" placeholder="${esc(T('Qui pourrait savoir ?'))}" aria-label="${esc(T('Qui pourrait savoir ?'))}">${P?.pickerField ? `<div class="enq-bx-pick">${P.pickerField({name: 'enq_fq_pid', kind: 'person', placeholder: T('ou une personne de la base')})}</div>` : ''}<button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        return rows + form;
    }
    function linksHtml(e, o) {
        const l = bxList(e, 'links');
        const rows = l.length ? `<ul class="enq-xlist enq-links">${l.map(x => `<li>${o.plain ? `${esc(x.title)} <small>${esc(x.url)}</small>` : linkHtml(x.url, x.title)}${delBtn(o, `data-enq-bx-del="links:${esc(x.id)}"`)}</li>`).join('')}</ul>` : emptyLine('🔗', T('Aucun lien gardé.'));
        const form = o.ro ? '' : `<form class="enq-bx-form" data-enq-bx-add="links"><input name="title" maxlength="120" placeholder="${esc(T('Titre'))}" aria-label="${esc(T('Titre'))}"><input name="url" maxlength="1000" inputmode="url" placeholder="https://…" aria-label="${esc(T('Adresse'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        return rows + form;
    }
    function postitHtml(e, o) {
        const p = obj(e.bx.postit), c = POSTIT_COLORS.some(x => x[0] === p.color) ? p.color : 'yellow';
        const body = p.text ? `<div class="enq-postit-t">${esc(p.text).replace(/\n/g, '<br>')}</div>` : `<div class="enq-postit-t muted">${esc(T(o.ro ? 'Vide.' : 'Vide : ✎ pour écrire.'))}</div>`;
        return `<div class="enq-postit" data-c="${c}" data-enq-postit>${body}</div>${o.ro ? '' : `<div class="enq-postit-c" role="group" aria-label="${esc(T('Couleur du post-it'))}">${POSTIT_COLORS.map(([k, n]) => `<button type="button" class="enq-pc" data-c="${k}" data-enq-pcolor="${k}" aria-pressed="${k === c}" title="${esc(T(n))}" aria-label="${esc(T(n))}"></button>`).join('')}</div>`}`;
    }
    const pcWeight = x => ({direct: 3, indirect: 2, negative: 1}[x.ev] || 1) * ({original: 1, derived: 0.7, authored: 0.4}[x.q] || 0.6);
    function prosconsHtml(e, o) {
        const l = bxList(e, 'proscons'), C = CERT();
        const card = h => {
            const items = Array.isArray(h.items) ? h.items : [], pro = items.filter(x => x.side !== 'against'), con = items.filter(x => x.side === 'against');
            const sp = pro.reduce((s, x) => s + pcWeight(x), 0), sc = con.reduce((s, x) => s + pcWeight(x), 0);
            const sol = !items.length ? '' : sc >= sp ? ['weak', T('fragile : les indices contre pèsent autant')] : sp - sc >= 4 && sc === 0 ? ['strong', T('solide')] : sp - sc >= 2 ? ['mid', T('assez solide')] : ['weak', T('fragile')];
            const cert = C[h.cert] ? h.cert : 'tocheck';
            const col = (list, side) => `<div class="enq-pc-col is-${side}"><h4>${side === 'for' ? '👍 ' + esc(T('Pour')) : '👎 ' + esc(T('Contre'))}</h4><ul>${list.map(x => `<li><span>${esc(x.t)}</span> <small class="muted">${esc(T(EVID.find(v => v[0] === x.ev)?.[1] || ''))}${x.q ? ' · ' + esc(T(QUAL.find(v => v[0] === x.q)?.[1] || '')) : ''}</small>${delBtn(o, `data-enq-pc-del="${esc(h.id)}:${esc(x.id)}"`)}</li>`).join('') || `<li class="muted">—</li>`}</ul></div>`;
            return `<article class="enq-pc" data-hid="${esc(h.id)}"><div class="enq-pc-head"><b>🧪 ${esc(h.h)}</b>${o.ro ? `<span class="ui-badge is-${C[cert][1]}">${esc(C[cert][2] || '')} ${esc(T(C[cert][0]))}</span>` : `<select data-enq-pc-cert="${esc(h.id)}" aria-label="${esc(T('Où en est cette hypothèse'))}">${Object.entries(C).map(([k, v]) => `<option value="${k}"${k === cert ? ' selected' : ''}>${esc(v[2] || '')} ${esc(T(v[0]))}</option>`).join('')}</select>`}${delBtn(o, `data-enq-bx-del="proscons:${esc(h.id)}"`)}</div>${sol ? `<p class="enq-pc-sol is-${sol[0]}">${esc(T('Solidité de la preuve : {s}', {s: sol[1]}))}</p>` : ''}<div class="enq-pc-cols">${col(pro, 'for')}${col(con, 'against')}</div>${o.ro ? '' : `<form class="enq-bx-form" data-enq-pc-add="${esc(h.id)}"><input name="t" maxlength="300" placeholder="${esc(T('Un indice…'))}" aria-label="${esc(T('Indice'))}"><select name="side" aria-label="${esc(T('Pour ou contre'))}"><option value="for">👍 ${esc(T('Pour'))}</option><option value="against">👎 ${esc(T('Contre'))}</option></select><select name="ev" aria-label="${esc(T('Sorte de preuve'))}">${EVID.map(([k, n]) => `<option value="${k}">${esc(T(n))}</option>`).join('')}</select><select name="q" aria-label="${esc(T('Qualité de la source'))}">${QUAL.map(([k, n]) => `<option value="${k}">${esc(T(n))}</option>`).join('')}</select><button type="submit" class="button small secondary">＋</button></form>`}</article>`;
        };
        return `${l.length ? l.map(card).join('') : emptyLine('⚖️', T('Aucune hypothèse : écris-en une, puis ses indices pour et contre.'))}${o.ro ? '' : `<form class="enq-bx-form" data-enq-bx-add="proscons"><input name="h" maxlength="200" placeholder="${esc(T('Une hypothèse… (ex. Pierre est le fils de Jean)'))}" aria-label="${esc(T('Hypothèse'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Hypothèse'))}</button>${ext.preuve?.chooseQuestion ? `<button type="button" class="button small secondary" data-enq-preuve>⚖️ ${esc(T('Dossier de preuve…'))}</button>` : ''}</form>`}`;
    }
    const galleryImgs = data => (data?.media || []).filter(m => m.filename && (A().normalizedMediaType ? A().normalizedMediaType(m) : m.media_type) === 'image');
    function galleryHtml(data, o) {
        const imgs = galleryImgs(data);
        if (!imgs.length) return emptyLine('🖼', T('Aucune image dans les pièces de l’enquête.'));
        return `<div class="enq-gal">${imgs.map((m, i) => `<figure>${pbtn(o, `data-enq-gal="${i}" title="${esc(m.title || m.filename)}"`, `<img src="media/${encodeURIComponent(o.plain ? (m.thumbnail || m.filename) : m.filename)}" alt="${esc(m.title || '')}" loading="lazy">`, 'enq-gal-b')}<figcaption>${esc(m.title || m.filename)}</figcaption></figure>`).join('')}</div>`;
    }
    /** ⇄ une sorte gardée montre, si on le veut, le bloc d'avant de l'enquête (ex. 🧬 Correspondances ADN + « Aussi : ADN d'après la base ») */
    function foldHtml(c, e, ctx, ro) {
        const k = FOLD[c?.kind], m = k && MORE.find(x => x[0] === k); if (!m) return '';
        if (!c.fold) return ro ? '' : `<p class="enq-foldin-add enq-edit-only"><button type="button" class="button small secondary" data-enq-fold="${esc(c.id)}">⇄ ${esc(T('Aussi : {b}', {b: `${m[1]} ${T(m[2])}`}))}</button></p>`;
        return `<div class="enq-foldin" data-enq-fold-of="${esc(c.id)}"><h4 class="enq-foldin-h">${esc(m[1])} ${esc(T(m[2]))}${ro ? '' : ` <button type="button" class="icon-button small" data-enq-fold="${esc(c.id)}" title="${esc(T('Ne plus le montrer ici'))}" aria-label="${esc(T('Ne plus le montrer ici'))}">×</button>`}</h4><div class="enq-xb" data-enq-xb="${k}" data-enq-xb-fold>${moreBody(k, e, ctx, {ro})}</div></div>`;
    }
    /** le corps d'un bloc en plus (sync : à remplir ; les automatiques reçoivent leurs données) */
    function moreBody(key, e, ctx, o, auto = null) {
        const x2 = X2()?.body?.(key, e, ctx, o, auto, host2()); if (x2 != null) return x2;
        for (const x of XP()) { const h = x.body?.(key, e, ctx, o, auto); if (h != null) return h; }
        const data = ctx.data, person = auto?.person, name = person?.name || ctx.inv?.person_name || '';
        switch (key) {
            case 'deadlines': return deadlinesHtml(e, data, o);
            case 'letters': return lettersHtml(e, o) + (auto && auto.letters ? lettersRegHtml(auto.letters) : '');
            case 'family_q': return familyQHtml(e, o);
            case 'links': return linksHtml(e, o);
            case 'postit': return postitHtml(e, o);
            case 'proscons': return prosconsHtml(e, o);
            case 'gallery': return galleryHtml(data, o);
            case 'annonces': return ext.annonce?.blockHtml ? ext.annonce.blockHtml(cur.id) : ''; // 📣 rempli par heritage-annonce.js
        }
        if (!auto) return `<p class="muted enq-xb-wait">⏳ ${esc(T('Chargement…'))}</p>`;
        const d = auto[key];
        if (d && d.error) return emptyLine('⚠️', d.error);
        switch (key) {
            case 'tree': return treeHtml(d, o);
            case 'lifeline': return lifelineHtml(d);
            case 'known_db': return knownHtml(d, o);
            case 'homonyms': return homonymsHtml(d, o);
            case 'dna': return dnaHtml(d, o, name);
            case 'context': return contextHtml(d, o);
            case 'map': return mapBlockHtml(d, o, o.width);
            case 'needs': return needsHtml(d, o);
            case 'time': return timeHtml(d);
            case 'transcripts': return transcriptsHtml(d, o);
            case 'sources': return sourcesHtml(d, o);
            case 'where': return whereHtml(auto.ouc, o);
            case 'searches': return searchesHtml(person, auto.ouc, o);
        }
        return '';
    }
    /** les sections qui contiennent un bloc, de la plus proche à la plus large (au plus deux) */
    const ancestors = (e, k) => { const out = []; let g = e.layout.parent[k]; while (g && !out.includes(g) && out.length < 3) { out.push(g); g = e.layout.parent[g]; } return out; };
    const isShown = (e, k) => { const L = e.layout; return [k, ...ancestors(e, k)].every(x => !L.hidden.includes(x) && !L.folded.includes(x)); };
    /** remplir les blocs automatiques montrés : un seul appel au serveur */
    async function loadAuto(page, ctx) {
        const e = E(), id = cur.id, ro = kiosk();
        const want = [...AUTO, ...NEEDS_PERSON].filter(k => (isShown(e, k) && page.querySelector(`[data-enq-xb="${k}"]`)) || page.querySelector(`[data-enq-xb="${k}"][data-enq-xb-fold]`)); // ⇄ aussi montré dans une sorte gardée
        const fbs = e.fb.filter(b => isShown(e, b.id) && page.querySelector(`[data-enq-fb="${CSS.escape(b.id)}"]`));
        if (fbs.some(b => ['people', 'auto'].includes(b.type))) want.push('fiches');
        if (fbs.some(b => b.type === 'photo')) want.push('photos');
        const mountFb = () => fbs.forEach(b => { const el = page.querySelector(`[data-enq-fb="${CSS.escape(b.id)}"]`); if (el && b.type !== 'photo' && !el.querySelector('.enq-xb-wait')) { try { FB()?.mount?.(el, fbHost(E())); } catch (_) {} } });
        if (!want.length && !fbs.some(b => b.type === 'photo' && b.inquiry)) { mountFb(); return; }
        const box = autoBox(id, autoSig(ctx));
        let data;
        try { data = await autoFetch(id, want.filter(k => AUTO.includes(k) || k === 'fiches' || k === 'photos'), box); } catch (error) { want.forEach(k => { const el = page.querySelector(`[data-enq-xb="${k}"]`); if (el) el.innerHTML = emptyLine('⚠️', error.message); }); return; }
        if (cur.id !== id) return;
        if (want.some(k => NEEDS_PERSON.includes(k)) && !('ouc' in data)) { try { data.ouc = data.person ? await oucData(data.person.id) : null; } catch (_) { data.ouc = null; } }
        for (const b of fbs.filter(x => x.type === 'photo' && x.inquiry)) { const k = 'ep:' + b.inquiry; if (!(k in data)) { try { data[k] = await A().api('ep', {op: 'get', id: Number(b.inquiry)}); } catch (error) { data[k] = {error: error.message}; } } }
        if (cur.id !== id) return;
        want.filter(k => k !== 'fiches' && k !== 'photos').forEach(k => page.querySelectorAll(`[data-enq-xb="${k}"]`).forEach(el => {
            if (!el.isConnected) return;
            if (k === 'letters') { const reg = el.querySelector('[data-enq-letters-reg]'); if (reg) reg.innerHTML = lettersRegHtml(data.letters); return; }
            el.innerHTML = moreBody(k, e, ctx, {ro, width: el.clientWidth - 4}, data);
        }));
        fbs.forEach(b => { const el = page.querySelector(`[data-enq-fb="${CSS.escape(b.id)}"]`); if (el && b.type !== 'divider' && (b.type === 'photo' || el.querySelector('.enq-xb-wait'))) el.innerHTML = fbBody(b, e, {ro}, data); });
        mountFb();
        page.dispatchEvent(new CustomEvent('enq-auto-done', {bubbles: true}));
    }
    /** pour le rapport : les données des blocs choisis */
    async function reportPrep(id, perso, order) {
        const keys = (order || []).filter(k => AUTO.includes(k) || NEEDS_PERSON.includes(k)), e = eff(perso), fbs = e.fb.filter(b => (order || []).includes(b.id));
        if (fbs.some(b => ['people', 'auto'].includes(b.type))) keys.push('fiches');
        await X3()?.prep?.(arr(e.custom).filter(c => (order || []).includes(c.id)), H3()); // 🔎 🌳 🔗 les cadres à toi qui lisent la base : lus avant d'écrire le rapport
        if (!keys.length && !fbs.length) return {};
        const r = await get('blocks', {id, keys: keys.filter(k => AUTO.includes(k) || k === 'fiches').join(',')});
        for (const b of fbs.filter(x => x.type === 'photo' && x.inquiry)) { try { r['ep:' + b.inquiry] = await A().api('ep', {op: 'get', id: Number(b.inquiry)}); } catch (error) { r['ep:' + b.inquiry] = {error: error.message}; } }
        if (keys.some(k => NEEDS_PERSON.includes(k)) && r.person) { try { r.ouc = await oucData(r.person.id); } catch (_) { r.ouc = null; } }
        return r;
    }
    /** une ligne gardée dans perso.bx (↶ Annuler avec le reste) */
    /** les outils prêtés aux 15 blocs de plus (heritage-enquete-blocs2.js) */
    const host2 = () => ({E, cur: () => cur, saveBx, emptyLine, pbtn, personBtn, delBtn, linkHtml, addPiste, galleryImgs, kiosk, toast});
    const saveBx = (key, mut, msg, opts) => save(p => { p.bx = obj(p.bx); const v = mut(clone(p.bx[key] ?? null)); if (v === undefined || v === null) delete p.bx[key]; else p.bx[key] = v; }, msg, opts);
    const arr = v => (Array.isArray(v) ? v : []);

    /* ═════════ 📒 « Comme dans les fiches » et 📷 Enquête photo : des blocs à poser plusieurs fois (perso.fb) ═════════
     * Les dessins et la fenêtre ✎ sont ceux des Fiches (heritage-fiches.js, LCNDA_EXT.fichesBlocks) : la page de l'enquête leur
     * prête une « fiche » (FI_HOST) dont l'enregistrement est capté ici et rangé dans perso.fb (↶ Annuler comme le reste).
     * Fusionnés avec ce qui existait déjà sur la page : Texte → un cadre texte à toi, Liens → 🔗 Liens utiles, Images → 🖼 Galerie. */
    const FI_HOST = -424242;
    const FB_TYPES = ['people', 'dates', 'quote', 'divider', 'screen', 'diagram', 'widget', 'photomap', 'auto', 'basket', 'data', 'photo'];
    const FB_MERGED = {text: 'custom-text', links: 'links', images: 'gallery'};
    const FB = () => ext.fichesBlocks || null;
    const isFb = k => /^f_[a-z0-9]+$/i.test(String(k));
    const fbKind = t => (t === 'photo' ? ['photo', '📷', 'Enquête photo', 'Une enquête photo reliée : la photo, ses indices, sa date, les personnes'] : FB()?.kindOf?.(t) || [t, '📒', t, '']);
    const fbTitle = b => (b.type === 'photo' ? (b.title || T('Enquête photo')) : (FB()?.titleOf ? FB().titleOf(b) : b.title) || T(fbKind(b.type)[2]));
    let fiHost = null; // la fiche prêtée pendant une fenêtre ✎ des Fiches
    function fiInstall() {
        const app = A(); if (!app || app.__enqFi) return; app.__enqFi = true;
        const api0 = app.api, set0 = app.setModule;
        app.api = function (action, q = {}, opts = {}) {
            const body = opts && opts.body;
            if (action === 'save_topic_sheet' && body && Number(body.id) === FI_HOST) return Promise.resolve(fiHost?.onSave?.(Array.isArray(body.blocks) ? body.blocks : [])).then(() => ({result: {id: FI_HOST}}));
            if (action === 'topic_sheet' && q && Number(q.id) === FI_HOST) return Promise.resolve({id: FI_HOST, title: '', subtitle: '', icon: '', color: '', blocks: clone(E().fb), people: {}, media: []});
            return api0.apply(this, arguments);
        };
        app.setModule = function (m) { if (m === 'fiches' && fiHost?.hold) { fiHost.hold = false; return fiHost.refresh?.(); } return set0.apply(this, arguments); };
    }
    function fbHost(e) {
        const box = autoCache.get(cur.id)?.data?.fiches;
        const people = obj(box?.people), ids = obj(box?.ids);
        return {id: FI_HOST, title: '', blocks: e.fb.map(b => (b.type === 'auto' ? {...b, ids: ids[b.id] || []} : b)), people, media: []};
    }
    /** ✎ la fenêtre des Fiches pour un bloc (fresh : un nouveau, à poser dans la section group) */
    function fbEdit(b, {fresh = false, group = ''} = {}) {
        if (kiosk() || !FB()?.edit) return;
        fiInstall();
        const id = cur.id, before = clone(cur.perso);
        fiHost = {hold: true, refresh: () => cur.ctx?.reload?.(), onSave: async blocks => {
            const mine = blocks.map(x => (x && FB_TYPES.includes(x.type) ? {...x, id: isFb(x.id) ? x.id : uid('f_')} : null)).filter(Boolean).map(x => { if (x.type === 'auto') delete x.ids; return x; });
            const data = mine.find(x => x.id === b.id)?.type === 'data';
            await save(p => { p.fb = mine; const L = own(p, 'layout'); mine.forEach(x => { if (!L.order.includes(x.id)) { L.order.push(x.id); if (fresh && x.id === b.id && group) { L.parent = obj(L.parent); L.parent[x.id] = group; } if (fresh && x.id === b.id && x.width) L.widths[x.id] = String(x.width); } }); },
                fresh ? T('Bloc « {b} » ajouté', {b: fbTitle(b)}) : T('Bloc « {b} » enregistré', {b: fbTitle(b)}), {quiet: data, redraw: !fiHost?.hold}); // pendant la fenêtre ✎ : la fiche redessine elle-même (refresh capté) // « Données » : la fiche donne déjà son ↶
            if (cur.id === id) autoCache.delete(id);
        }};
        const host = {...fbHost(E()), blocks: clone(E().fb)};
        FB().edit(fresh ? b : clone(b), host, fresh);
        void before;
    }
    function addFb(type, group = '') {
        if (type === 'photo') return save(p => { const nb = {id: uid('f_'), type: 'photo', title: '', inquiry: 0}; p.fb = [...arr(own(p, 'fb')), nb]; const L = own(p, 'layout'); L.order.push(nb.id); if (group) { L.parent = obj(L.parent); L.parent[nb.id] = group; } L.widths[nb.id] = '6'; }, T('Bloc « {b} » ajouté', {b: T('Enquête photo')}));
        const nb = {id: uid('f_'), type, title: '', width: ['divider', 'screen', 'data'].includes(type) ? '12' : '6', text: '', rows: [], ids: [], layout: 'grid', target: 'module:carte', height: 560};
        fbEdit(nb, {fresh: true, group});
    }
    /* — 📷 une enquête photo reliée — */
    const CERT_EP = {proven: ['Prouvé', 'green'], probable: ['Probable', 'blue'], supposed: ['Supposé', 'yellow'], refuted: ['Réfuté', 'red']};
    function photoBody(b, o, auto) {
        const linked = auto?.photos?.list || [], q = b.inquiry ? auto?.['ep:' + b.inquiry] : null;
        if (b.inquiry && !auto) return `<p class="muted enq-xb-wait">⏳ ${esc(T('Chargement…'))}</p>`;
        if (b.inquiry && q && !q.error) {
            const inq = q.inquiry || {}, img = (inq.images || []).find(i => i.media?.filename && !i.media.missing), c = inq.conclusion || {};
            const people = [...new Set([...(inq.links || []).filter(l => l.kind === 'person' && !l.private).map(l => l.label), ...Object.values(obj(inq.settings?.people)).flat().filter(m => m && m.label).map(m => m.label)])].slice(0, 10);
            const clues = (inq.clues || []).slice(0, 8);
            return `<div class="enq-ep">${img ? (o.plain ? `<img class="enq-ep-img" src="media/${encodeURIComponent(img.media.thumbnail || img.media.filename)}" alt="">` : `<button type="button" class="enq-ep-imgb" data-enq-ep-open="${Number(inq.id)}" title="${esc(T('Ouvrir l’enquête photo'))}"><img class="enq-ep-img" src="media/${encodeURIComponent(img.media.filename)}" alt="${esc(img.media.title || '')}" loading="lazy"></button>`) : ''}<div class="enq-ep-main">
                <p><b>📷 ${esc(inq.title || T('Enquête photo'))}</b> <span class="ui-badge${inq.status === 'done' ? ' is-green' : ''}">${esc(inq.status === 'done' ? T('terminée') : T('en cours'))}</span></p>
                <dl class="enq-kv"><dt>${esc(T('Date estimée'))}</dt><dd>${c.date?.text ? `${esc(c.date.text)}${c.date.certainty && CERT_EP[c.date.certainty] ? ` <span class="ui-badge is-${CERT_EP[c.date.certainty][1]}">${esc(T(CERT_EP[c.date.certainty][0]))}</span>` : ''}` : `<span class="muted">${esc(T('pas encore'))}</span>`}</dd>
                ${c.place?.name ? `<dt>${esc(T('Lieu'))}</dt><dd>📍 ${esc(c.place.name)}</dd>` : ''}<dt>${esc(T('Personnes'))}</dt><dd>${people.length ? people.map(esc).join(' · ') : `<span class="muted">${esc(T('personne d’identifié'))}</span>`}</dd></dl>
                <h4 class="enq-bx-sub">${esc(T('Indices ({n})', {n: (inq.clues || []).length}))}</h4>${clues.length ? `<ul class="enq-xlist">${clues.map(x => `<li>${esc(x.num ? x.num + '. ' : '')}${esc(x.text)} ${CERT_EP[x.certainty] ? `<span class="ui-badge is-${CERT_EP[x.certainty][1]}">${esc(T(CERT_EP[x.certainty][0]))}</span>` : ''}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun indice pour l’instant.'))}`}
                ${o.plain ? '' : `<p class="enq-ep-acts"><button type="button" class="button small" data-enq-ep-open="${Number(inq.id)}">↗ ${esc(T('Ouvrir'))}</button>${o.ro ? '' : `<button type="button" class="button small secondary" data-enq-ep-detach="${esc(b.id)}">⛓ ${esc(T('Détacher'))}</button>`}</p>`}</div></div>`;
        }
        if (b.inquiry && q?.error) return emptyLine('⚠️', q.error) + (o.ro ? '' : `<p><button type="button" class="button small secondary" data-enq-ep-detach="${esc(b.id)}">⛓ ${esc(T('Détacher'))}</button></p>`);
        const shown = new Set(E().fb.filter(x => x.type === 'photo').map(x => Number(x.inquiry)));
        const other = linked.filter(x => !shown.has(Number(x.id)));
        return `${emptyLine('📷', T('Aucune enquête photo attachée à ce bloc.'))}${other.length ? `<p class="muted">${esc(T('Déjà reliées à cette enquête :'))}</p><ul class="enq-xlist">${other.map(x => `<li>📷 <b>${esc(x.title)}</b> ${o.ro ? '' : `<button type="button" class="button small secondary" data-enq-ep-show="${esc(b.id)}:${x.id}">${esc(T('Montrer ici'))}</button>`}</li>`).join('')}</ul>` : ''}${o.ro || o.plain ? '' : `<p class="enq-ep-acts"><button type="button" class="button small secondary" data-enq-ep-attach="${esc(b.id)}">🔗 ${esc(T('Attacher une enquête photo existante…'))}</button><button type="button" class="button small secondary" data-enq-ep-new="${esc(b.id)}">＋ ${esc(T('Nouvelle enquête photo'))}</button></p>`}`;
    }
    function fbBody(b, e, o, auto) {
        if (b.type === 'photo') return photoBody(b, o, auto);
        if (!FB()?.body) return emptyLine('📒', T('Les Fiches ne sont pas chargées.'));
        if (['people', 'auto'].includes(b.type) && !auto?.fiches) return `<p class="muted enq-xb-wait">⏳ ${esc(T('Chargement…'))}</p>`;
        const host = fbHost(e); if (auto?.fiches) { host.people = obj(auto.fiches.people); host.blocks = e.fb.map(x => (x.type === 'auto' ? {...x, ids: obj(auto.fiches.ids)[x.id] || []} : x)); }
        const bb = host.blocks.find(x => x.id === b.id) || b;
        if (o.plain && b.type === 'data' && FB().dStatic) return FB().dStatic(bb);
        if (o.plain && ['screen', 'widget', 'photomap', 'diagram'].includes(b.type)) return `<p><i>${esc(T('(à voir dans LCNDA)'))}</i></p>`;
        try { return FB().body(bb, host); } catch (error) { return emptyLine('⚠️', error.message); }
    }
    /** 📷 attacher, détacher, créer (le lien est du côté des enquêtes photo : table photo_inquiry_links) */
    const epPost = (op, body) => A().api('ep_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    async function epLinkId(qid) { const r = await A().api('ep', {op: 'get', id: qid}); return (r.inquiry?.links || []).find(l => l.kind === 'investigation' && Number(l.ref_id) === cur.id)?.id || 0; }
    async function epAttach(fbId, qid) {
        const id = cur.id, had = await epLinkId(qid).catch(() => 0);
        try {
            const r = had ? {id: had} : await epPost('link_save', {inquiry_id: qid, kind: 'investigation', ref_id: id});
            const setQ = v => () => queued(async () => { if (cur.id !== id) return; const n = clone(cur.perso); n.fb = arr(n.fb).map(x => (x.id === fbId ? {...x, inquiry: v} : x)); await post('perso_save', {investigation_id: id, perso: n}); cur.perso = n; autoCache.delete(id); await cur.ctx?.reload?.(); });
            await setQ(qid)();
            undoToast(T('Enquête photo attachée'), {undo: async () => { if (!had) await epPost('link_delete', {id: r.id}).catch(() => {}); await setQ(0)(); }, redo: async () => { if (!had) await epPost('link_save', {inquiry_id: qid, kind: 'investigation', ref_id: id}); await setQ(qid)(); }});
        } catch (error) { toast(error.message, 'error'); }
    }
    async function epDetach(fbId) {
        const id = cur.id, b = E().fb.find(x => x.id === fbId); if (!b?.inquiry) return;
        const qid = Number(b.inquiry);
        try {
            const lid = await epLinkId(qid).catch(() => 0);
            if (lid) await epPost('link_delete', {id: lid});
            const setQ = v => () => queued(async () => { if (cur.id !== id) return; const n = clone(cur.perso); n.fb = arr(n.fb).map(x => (x.id === fbId ? {...x, inquiry: v} : x)); await post('perso_save', {investigation_id: id, perso: n}); cur.perso = n; autoCache.delete(id); await cur.ctx?.reload?.(); });
            await setQ(0)();
            undoToast(T('Enquête photo détachée'), {undo: async () => { if (lid) await epPost('link_save', {inquiry_id: qid, kind: 'investigation', ref_id: id}); await setQ(qid)(); }, redo: async () => { const l2 = await epLinkId(qid).catch(() => 0); if (l2) await epPost('link_delete', {id: l2}); await setQ(0)(); }});
        } catch (error) { toast(error.message, 'error'); }
    }
    async function epAttachDialog(fbId) {
        let list = []; try { list = (await A().api('ep', {op: 'list'})).inquiries || []; } catch (error) { return toast(error.message, 'error'); }
        if (!Array.isArray(list)) list = [];
        const dlg = dialog('enq-ep-dlg', T('ENQUÊTE PHOTO'), `🔗 ${T('Attacher une enquête photo existante…')}`, list.length ? `<div class="enq-lib-grid">${list.map(q => `<button type="button" class="enq-lib-card" data-enq-ep-pick="${Number(q.id)}">${q.thumb ? `<img class="enq-ep-thumb" src="media/${encodeURIComponent(q.thumb)}" alt="">` : '<span class="enq-lib-ico" aria-hidden="true">📷</span>'}<b>${esc(q.title)}</b><small class="muted">${esc([T('{n} image(s)', {n: q.n_images || 0}), T('{n} indice(s)', {n: q.n_clues || 0})].join(' · '))}</small></button>`).join('')}</div>` : emptyLine('📷', T('Aucune enquête photo pour l’instant : « ＋ Nouvelle enquête photo ».')), {okLabel: ''});
        dlg.addEventListener('click', ev => { const b = ev.target.closest('[data-enq-ep-pick]'); if (!b) return; dlg.close(); epAttach(fbId, Number(b.dataset.enqEpPick)); });
    }
    async function epNewDialog(fbId) {
        const imgs = galleryImgs(cur.data);
        const dlg = dialog('enq-ep-dlg', T('ENQUÊTE PHOTO'), `＋ ${T('Nouvelle enquête photo')}`, `<p class="muted">${esc(T('Choisis la photo à étudier : une pièce de l’enquête, ou une autre image de la base.'))}</p>${imgs.length ? `<div class="enq-lib-grid">${imgs.map(m => `<button type="button" class="enq-lib-card" data-enq-ep-media="${Number(m.id)}"><img class="enq-ep-thumb" src="media/${encodeURIComponent(m.thumbnail || m.filename)}" alt=""><b>${esc(m.title || m.filename)}</b></button>`).join('')}</div>` : ''}<p><button type="button" class="button small secondary" data-enq-ep-other>🖼 ${esc(T('Une autre image de la base…'))}</button></p>`, {okLabel: ''});
        const go = async mid => {
            dlg.close();
            try { const r = await epPost('create', {media_ids: [mid]}); await epAttach(fbId, Number(r.id)); } catch (error) { toast(error.message, 'error'); }
        };
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-enq-ep-media]'); if (b) return go(Number(b.dataset.enqEpMedia));
            if (ev.target.closest('[data-enq-ep-other]')) { const P = window.LCNDA_PICKER; const it = P?.openPicker ? await P.openPicker({kind: 'media', title: T('Une image de la base')}) : null; if (it && Number(it.id)) go(Number(it.id)); }
        });
    }
    if (!ext.openInvestigation) ext.openInvestigation = id => { const S = A().state; S.enquetesTab = 'enquetes'; S.currentInvestigationId = Number(id); S.investigationFolderId = 0; A().setModule('enquetes'); }; // 🕵️ depuis une enquête photo

    /* ═════════ dessiner : la page rangée en blocs ═════════ */
    const head = (key, icon, title, eyebrow) => `<div class="section-title enq-gen-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h3>${icon ? `<span aria-hidden="true">${esc(icon)}</span> ` : ''}${esc(title)}</h3></div><div class="page-actions"></div></div>`;
    /** l'en-tête d'un bloc en rangeant : ⠿ glisser, la largeur (« 1/2 ▾ »), 🖌 le cadre, ⋯ le reste ; hors rangement, ▾ plier */
    function toolsHtml(e, key, ro) {
        if (ro) return '';
        const folded = e.layout.folded.includes(key), w = widthOf(e, key), C = CAD(), wl = WIDTHS.find(x => x[0] === w)?.[1] || w;
        return `<span class="enq-blk-tools"><span class="enq-edit-only enq-blk-edit"><span class="enq-grip" title="${esc(T('Glisser pour ranger'))}" aria-hidden="true">⠿</span><button type="button" class="button small secondary enq-wbtn" data-enq-wmenu="${key}" aria-haspopup="menu" aria-expanded="false" title="${esc(T('Largeur du bloc'))}" aria-label="${esc(T('Largeur du bloc : {w}', {w: wl}))}">${esc(wl)} ▾</button>${C ? C.buttonHtml(`data-enq-cadre="${key}"`, {title: T('Cadre : trait, couleur, coins')}) : ''}<button type="button" class="icon-button small enq-mbtn" data-enq-bmenu="${key}" aria-haspopup="menu" aria-expanded="false" title="${esc(T('Plus d’actions (⋯)'))}" aria-label="${esc(T('Plus d’actions (⋯)'))}">⋯</button></span><button type="button" class="icon-button small enq-fold" data-enq-bfold="${key}" aria-expanded="${!folded}" title="${esc(T(folded ? 'Déplier' : 'Plier'))}" aria-label="${esc(T(folded ? 'Déplier' : 'Plier'))}">${folded ? '▸' : '▾'}</button></span>`;
    }
    /** un choix d'un menu de l'app (UI.menuAt, K14) : le même geste qu'avant (un bouton data-enq-… passé à bind), sans rien recopier */
    function fire(page, data) {
        const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.enqFired = '1';
        Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; });
        (page.querySelector('[data-enq-grid]') || page).appendChild(b); b.click(); b.remove();
    }
    /** ⋯ d'un bloc ou d'une section : le menu de l'app (↑ ↓, section, plier, titre, cadre autour, cacher, retirer) */
    function blockMenu(btn, page, e, key) {
        const group = isGroup(key), fbk = isFb(key), custom = !BKEYS.includes(key) && !group && !fbk, folded = e.layout.folded.includes(key), C = CAD();
        const g = group ? e.groups.find(x => x.id === key) : null, it = (icon, label, data, danger = false) => ({icon, label, danger, run: () => fire(page, data)});
        const canMove = !group ? e.groups.length > 0 : e.groups.some(x => x.id !== key && !e.layout.parent[x.id]) && !Object.entries(e.layout.parent).some(([k, v]) => v === key && isGroup(k));
        const items = [it('↑', T('Plus haut'), {enqBup: key}), it('↓', T('Plus bas'), {enqBdown: key}),
            canMove || e.layout.parent[key] ? it('📥', T('Mettre dans la section…'), {enqBmove: key}) : null,
            it(folded ? '▸' : '▾', T(folded ? 'Déplier' : 'Plier'), {enqBfold: key}),
            custom ? it('🏷', T('Titre et icône'), {enqCedit: key}) : null, group ? it('🏷', T('Titre et icône'), {enqGedit: key}) : null,
            group ? it('＋', T('Ajouter un bloc dans cette section'), {enqGadd: key}) : null,
            group && C ? it('▣', g?.frame ? T('Cadre autour : oui (toucher pour non)') : T('Cadre autour : non (toucher pour oui)'), {enqGframe: key}) : null,
            group && C ? it('🖌', T('Cadre de tous les blocs de cette section…'), {enqGcadre: key}) : null,
            '-', e.custom.find(c => c.id === key)?.keep ? null : it('×', T(group ? 'Cacher cette section' : custom ? 'Retirer ce cadre' : 'Cacher ce bloc'), {enqBhide: key}), /* ⛔ enquete-modeles : « Ce que l'outil ne fera jamais » ne se retire pas */
            OFF0.includes(key) ? it('🙈', T('Masquer les blocs que je n’ai pas ajoutés'), {enqHideunadded: ''}) : null,
            group ? it('🗑', T('Retirer la section (ses blocs restent sur la page)'), {enqGdel: key}, true) : null].filter(x => x !== null);
        UI().menuAt?.(btn, items, {title: blockLabel(e, key)});
    }
    /** la largeur d'un bloc : le menu de l'app, la largeur choisie cochée */
    function widthMenu(btn, page, e, key) {
        const w = widthOf(e, key);
        UI().menuAt?.(btn, WIDTHS.map(([v, t]) => ({icon: w === v ? '✓' : '', label: t, help: T('Largeur {w}', {w: t}), run: () => fire(page, {enqBw: `${key}:${v}`})})), {title: T('Largeur du bloc')});
    }
    /** ⋯ de la barre « Organiser » : les réglages moins fréquents (le menu de l'app) */
    function orgMore(btn, page) {
        const it = (icon, label, data, help = '') => ({icon, label: T(label), help: help ? T(help) : '', run: () => fire(page, data)});
        UI().menuAt?.(btn, [it('🔘', 'Boutons du haut', {enqButtons: ''}), it('🎨', 'Apparence', {enqLook: ''}), it('🏷', 'États des pistes', {enqStatuses: ''}), it('📋', 'Champs des pistes', {enqFieldsel: ''}), it('🖨', 'Blocs du rapport', {enqPrintBlocks: ''}), '-',
            it('⭐', 'Par défaut pour les nouvelles', {enqAsdefault: ''}, 'Les nouvelles enquêtes auront ces blocs, ces cadres, ces états et ces boutons'), it('🗂', 'Enregistrer comme modèle', {enqSavemodel: ''}), '-',
            it('🙈', 'Masquer les blocs que je n’ai pas ajoutés', {enqHideunadded: ''}, 'Les blocs en plus apparus sans que tu les ajoutes'), it('↺', 'Revenir à la disposition de départ', {enqResetdisp: ''}, 'Les blocs de l’app comme au départ ; tes blocs à toi restent'),
            it('↺', 'Comme au départ', {enqReset: ''})], {title: T('Organiser la page')});
    }
    function markFold(block, headEl) {
        let node = headEl;
        while (node && node !== block && node.parentElement) { [...node.parentElement.children].forEach(sib => { if (sib !== node && !sib.classList.contains('enq-blk-tools')) sib.classList.add('enq-fold-x'); }); node = node.parentElement; }
    }
    function paint(page, ctx) {
        if (!page || Number(ctx.id) !== cur.id) return;
        cur.ctx = ctx; cur.data = ctx.data;
        const e = E(), ro = kiosk(), inv = ctx.inv, data = ctx.data, id = cur.id;
        page.classList.add('enq-perso');
        page.classList.toggle('enq-editing', editing.has(id) && !ro);
        /* — 3. les boutons du haut — */
        page.dataset.enqOff = HEAD.filter(h => e.head.st[h[0]] === 'hidden' && !h[0].startsWith('m:')).map(h => h[0]).join(' '); // (le ⭐ peut arriver après : caché aussi par la feuille de style)
        /* — 4. l'apparence — */
        const look = e.look;
        if (/^#[0-9a-f]{3,8}$/i.test(String(look.color || ''))) { page.style.setProperty('--enq-c', look.color); page.classList.add('enq-has-color'); }
        page.classList.toggle('enq-dense', look.density === 'compact'); page.classList.toggle('enq-airy', look.density === 'airy');
        page.classList.toggle('enq-noframe', look.frame === 'none'); // 🟦 « Sans cadre » : seulement si on le choisit
        const h2 = page.querySelector(':scope > .page-header h2');
        if (h2 && look.icon && !h2.querySelector('.enq-ico')) h2.insertAdjacentHTML('afterbegin', `<span class="enq-ico" aria-hidden="true">${esc(String(look.icon).slice(0, 8))}</span> `);
        const cover = look.cover ? (data.media || []).find(m => Number(m.id) === Number(look.cover)) : null;
        if (cover) page.querySelector(':scope > .page-header')?.insertAdjacentHTML('afterend', `<figure class="enq-cover" data-enq-cover><img src="media/${encodeURIComponent(cover.filename)}" alt="${esc(cover.title || '')}"></figure>`);
        /* — ✏️ Organiser (✓ Terminé) et ＋ Bloc : dans la barre du haut, comme sur une fiche ; « Organiser la page » aussi dans le ⋯ — */
        const meta = page.querySelector(':scope > .enq-meta-bar'), hrow = page.querySelector(':scope > .page-header > .ui-ph-actions');
        if (hrow && !ro) hrow.insertAdjacentHTML('afterbegin', `<button type="button" class="button${editing.has(id) ? '' : ' secondary'} enq-org-btn" data-enq-org aria-pressed="${editing.has(id)}" title="${esc(T('Ranger la page : blocs, largeurs, cadres à toi, apparence'))}">${editing.has(id) ? '✓ ' + esc(T('Terminé')) : '✏️ ' + esc(T('Organiser'))}</button><button type="button" class="button secondary enq-add-btn" data-enq-add title="${esc(T('Ajouter un bloc'))}">＋ ${esc(T('Bloc'))}</button>`);
        const menu = page.querySelector('.ui-ph-more .ui-ph-menu');
        if (menu && !ro) menu.insertAdjacentHTML('afterbegin', `<button type="button" data-enq-org data-enq-hk="m:org">✏️ ${esc(T('Organiser la page'))}</button><button type="button" data-enq-print-blocks data-enq-hk="m:printblocks">🖨 ${esc(T('Blocs du rapport…'))}</button>`);
        // ⏱ son nom (« Chronomètre · 1 h 05 »), lu seulement dans le ⋯ ; le temps dans un <b> : le menu de l'app (app-actions.js) prend tout le texte
        const chr = page.querySelector('[data-enq-chrono]');
        if (chr && !chr.querySelector('.enq-chrono-lbl')) { const tm = chr.querySelector('span[data-enq-chrono-t]'); if (tm) { const b = document.createElement('b'); b.setAttribute('data-enq-chrono-t', ''); b.textContent = tm.textContent; tm.replaceWith(b); } chr.querySelector('[data-enq-chrono-t]')?.insertAdjacentHTML('beforebegin', `<em class="enq-chrono-lbl">${esc(T('Chronomètre'))} · </em>`); }
        applyHead(page, e, ro);
        /* — les morceaux de la page — */
        const titles = [...page.querySelectorAll(':scope > .section-title')];
        const jTitle = titles.find(t => t.querySelector('[data-enq-pview]')) || null, pTitle = titles.find(t => t.querySelector('#new-investigation-folder, #add-investigation-media')) || null;
        const piecesEls = []; if (pTitle) { let n = pTitle; while (n) { if (!n.matches('[data-dg-host], [data-board-host]')) piecesEls.push(n); n = n.nextElementSibling; } }
        // 📊 Diagrammes et 🧩 Tableaux : leurs propres blocs (avant, heritage-diagrams.js / heritage-boards.js les posaient dans « Pièces », à côté des recueils)
        const hostOf = (sel, html) => { const old = page.querySelector(`:scope > ${sel}`); if (old) return old; const t = document.createElement('div'); t.innerHTML = html; return t.firstElementChild; };
        const dgHost = hostOf('[data-dg-host]', `<div data-dg-host data-dg-owner="investigation" data-dg-key="${id}"></div>`), bdHost = hostOf('[data-board-host]', `<div data-board-host data-board-owner="investigation" data-board-key="${id}"></div>`);
        const holders = `<div data-dg-host data-dg-owner="investigation" data-dg-key="${id}" data-dg-filled hidden data-enq-holder></div><div data-board-host data-board-owner="investigation" data-board-key="${id}" data-bd-filled hidden data-enq-holder></div>`; // à côté des recueils : ils ne reposent pas les leurs
        const summary = page.querySelector(':scope > .investigation-summary');
        const parts = {
            persons: [page.querySelector(':scope > .inv-linked-persons')].filter(Boolean),
            conclusion: [page.querySelector(':scope > [data-enq-conclusion]')].filter(Boolean),
            journal: [jTitle, page.querySelector(':scope > [data-enq-kanban]'), page.querySelector(':scope > .investigation-items')].filter(Boolean),
            negatives: [page.querySelector(':scope > [data-enq-negatives]')].filter(Boolean),
            pieces: piecesEls,
            diagrams: [dgHost],
            boards: [bdHost],
        };
        const grid = document.createElement('div'); grid.className = 'enq-grid'; grid.dataset.enqGrid = ''; grid.dataset.dndOff = ''; grid.dataset.ordOff = ''; // les blocs ont leur poignée à eux (heritage-dnd.js ne s'en mêle pas)
        (summary || meta || page.querySelector(':scope > .page-header'))?.after(grid);
        // ⚙ « ⏱ » est rangé avec les boutons du haut (applyHead) : la ligne du chronomètre, vide, s'en va (une seule ligne ; ce qui ne tient pas passe dans ⋯, app-barres.js)
        if (meta && !meta.children.length) meta.remove();
        if (hrow) UI().bars?.schedule?.(hrow);
        const sum = (key, icon, title, eyebrow, body, acts = '') => `<div class="investigation-summary enq-sum-one"><article class="enq-sum" data-enq-sum="${key}"><div class="section-title enq-gen-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h3><span aria-hidden="true">${esc(icon)}</span> ${esc(title)}</h3></div><div class="page-actions">${acts}</div></div><div class="enq-sum-body">${body}</div></article></div>`;
        const pen = f => (ro ? '' : `<button type="button" class="icon-action icon-edit" data-enq-text="${f}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">${PEN}</button>`);
        const gen = {
            question: () => sum('question', '❓', T('Question'), T('QUESTION'), rich(inv.question || '—'), pen('question')),
            known: () => sum('known', '💡', T('Ce que je sais'), T('CE QUE JE SAIS'), inv.known_facts ? rich(inv.known_facts) : '<p>—</p>', pen('known_facts')),
            documents: () => sum('documents', '📄', T('Documents disponibles'), T('DOCUMENTS'), docsHtml(e, inv.documents, ro), pen('documents')),
            progress: () => head('progress', '📊', T('Avancement'), T('AVANCEMENT')) + progressHtml(e, data.items || [], inv.documents, ctx.ex?.elapsed || 0),
            persons: () => (parts.persons.length ? head('persons', '👥', T('Personnes liées'), T('PERSONNES')) : ''),
            diagrams: () => head('diagrams', '📊', T('Diagrammes'), T('DIAGRAMMES')),
            boards: () => head('boards', '🧩', T('Tableaux'), T('TABLEAUX')),
        };
        MORE.forEach(([k, ic, n, , , sec]) => { gen[k] = () => head(k, ic, T(n), T(LIB_SECTIONS.find(x => x[0] === sec)?.[1] || '').toUpperCase()) + `<div class="enq-xb" data-enq-xb="${k}">${moreBody(k, e, ctx, {ro})}</div>`; });
        const els = {};
        e.layout.order.forEach(key => {
            const custom = e.custom.find(c => c.id === key && !(ro && c.kind === 'priv')), group = e.groups.find(g => g.id === key), fbb = e.fb.find(b => b.id === key); // 🔐 un bloc privé : jamais en consultation
            if (!BKEYS.includes(key) && !custom && !group && !fbb) return;
            const blk = document.createElement('section');
            blk.className = `enq-blk enq-w-${widthOf(e, key)}${e.layout.folded.includes(key) && !ro ? ' is-folded' : ''}${custom ? ' enq-custom' : ''}${group ? ' enq-group' : ''}${isMore(key) || fbb ? ' enq-more' : ''}${fbb ? ' enq-fb is-' + fbb.type : ''}`;
            blk.dataset.enqBlk = key;
            if (e.layout.hidden.includes(key)) blk.hidden = true;
            if (group) blk.innerHTML = head(key, group.icon || '🗂', group.title || T('Section'), group.eyebrow || '') + `<div class="enq-gbody" data-enq-gbody="${esc(key)}"><p class="empty-line enq-edit-only enq-gempty"><span class="empty-line-ico" aria-hidden="true">🗂</span><span class="empty-line-text">${esc(T('Glisse des blocs ici, ou « ＋ » pour en ajouter.'))}</span></p></div>`;
            else if (fbb) blk.innerHTML = head(key, fbKind(fbb.type)[1], fbTitle(fbb), fbb.type === 'photo' ? T('ENQUÊTE PHOTO') : T('COMME DANS LES FICHES')) + `<div class="enq-xb" data-enq-fb="${esc(key)}">${fbb.type === 'divider' ? '' : fbBody(fbb, e, {ro}, autoCache.get(id)?.sig === autoSig(ctx) ? autoCache.get(id).data : null)}</div>`;
            else if (custom) blk.innerHTML = head(key, custom.icon || KINDS[custom.kind]?.[0], custom.title || T('Cadre'), T(KINDS[custom.kind]?.[1] || 'Cadre').toUpperCase()) + `<div class="enq-cbody" data-enq-cbody="${esc(key)}">${customBody(custom, ro)}</div>${foldHtml(custom, e, ctx, ro)}`;
            else if (gen[key]) blk.innerHTML = gen[key]();
            (parts[key] || []).forEach(el => blk.appendChild(el));
            if (!blk.children.length) return;
            const h = blk.querySelector('.section-title');
            // 🟦 un seul cadre par bloc, le même pour tous (sauf une section, encadrée seulement sur demande, et un séparateur)
            if (!group && !(fbb && fbb.type === 'divider')) {
                const fr = cadreTarget(blk); fr.classList.add('cadre-box', 'enq-frame'); fr.dataset.cadrePadBase = ''; // (son espace dedans = celui ajouté tout seul sous un trait : heritage-cadres.js padOne)
                const fh = fr.querySelector(':scope > .section-title'); if (fh) fh.classList.add('cadre-head');
                if (custom && /^#[0-9a-f]{6}$/i.test(String(custom.color || ''))) fr.style.setProperty('--enq-cc', custom.color);
            }
            if (h) {
                h.classList.add('enq-blk-head');
                const acts = h.querySelector('.page-actions');
                if (custom && custom.kind === 'text' && !ro) acts?.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action icon-edit" data-enq-ctext="${esc(key)}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">${PEN}</button>`);
                if (key === 'postit' && !ro) acts?.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action icon-edit" data-enq-postit-edit title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">${PEN}</button>`);
                if (fbb && fbb.type !== 'photo' && !ro && FB()?.edit) acts?.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action icon-edit" data-enq-fbedit="${esc(key)}" title="${esc(T('Modifier le bloc'))}" aria-label="${esc(T('Modifier le bloc'))}">${PEN}</button>`);
                if (group && !ro) acts?.insertAdjacentHTML('beforeend', `<button type="button" class="icon-button small enq-gadd" data-enq-gadd="${esc(key)}" title="${esc(T('Ajouter un bloc dans cette section'))}" aria-label="${esc(T('Ajouter un bloc dans cette section'))}">＋</button>`);
                h.insertAdjacentHTML('beforeend', toolsHtml(e, key, ro)); markFold(blk, h);
            }
            // 🖌 le cadre : celui de tous les blocs puis le sien ; une section encadrée (« Cadre autour : oui ») a le sien seulement
            const C = CAD();
            if (C && group) { if (group.frame) { blk.classList.add('cadre-box', 'is-framed'); blk.querySelector(':scope > .enq-blk-head')?.classList.add('cadre-head'); C.apply(blk, e.cadres[key]); } }
            else if (C) { const st = [...ancestors(e, key).reverse().map(g => e.cadres['in:' + g]), e.cadres[key]].reduce((a, b) => C.merge(a, b), e.cadres.__all || {}); /* tous les blocs, puis ceux de la section (et de celle du dessus), puis le sien */ if (!C.isEmpty(st)) { const tg = cadreTarget(blk); (tg.querySelector(':scope > .section-title') || tg.querySelector(':scope > .enq-blk-head'))?.classList.add('cadre-head'); C.apply(tg, st); tg.dataset.enqCadred = key; } }
            els[key] = blk;
        });
        // les recueils (dans « Pièces ») : à côté d'eux, de quoi dire aux diagrammes et aux tableaux qu'ils ont déjà leur place
        const rc = page.querySelector('[data-enq-blk="pieces"] > [data-rc-host]');
        if (rc) rc.insertAdjacentHTML('beforebegin', holders); else els.pieces?.insertAdjacentHTML('beforeend', holders);
        // les blocs d'une section vont dans son cadre, dans l'ordre de la page
        e.layout.order.forEach(key => { const blk = els[key]; if (!blk) return; const g = e.layout.parent[key]; const body = g && els[g]?.querySelector(':scope > .enq-gbody'); (body || grid).appendChild(blk); });
        summary?.remove();
        if (!ro) grid.insertAdjacentHTML('afterbegin', `<div class="enq-orgbar enq-edit-only" role="toolbar" aria-label="${esc(T('Organiser la page'))}"><button type="button" class="button small" data-enq-add>＋ ${esc(T('Ajouter un bloc'))}</button><button type="button" class="button small secondary" data-enq-gnew>🗂 ${esc(T('Ajouter une section'))}</button>${CAD() ? `<button type="button" class="button small secondary" data-enq-cadreall>🖌 ${esc(T('Cadre de tous les blocs…'))}</button>` : ''}<button type="button" class="button small secondary enq-orgmore" data-enq-orgmore aria-haspopup="menu" aria-expanded="false" title="${esc(T('Plus d’actions (⋯)'))}" aria-label="${esc(T('Plus d’actions (⋯)'))}">⋯</button></div>`);
        /* — le journal : ses vues en plus, son filtre — */
        paintJournal(page, e, data, ro);
        /* — les pistes de la liste : l'état à soi, les champs en plus — */
        page.querySelectorAll('.investigation-item[data-enq-piste]').forEach(el => {
            const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqPiste)); if (!it) return;
            const f = fieldsOf(e, it.id);
            if (!isDefaultStatuses(e.statuses)) { const b = el.querySelector('.investigation-item-status-badge'), s = statusOf(e, it); if (b && s) { b.textContent = `${s.icon ? s.icon + ' ' : ''}${T(s.name)}`; if (s.color) b.style.setProperty('--enq-kc', s.color); b.classList.add('enq-own-status'); } }
            const chips = fieldChips(e, f); if (chips) (el.querySelector('.investigation-item-head') || el.querySelector('.investigation-item-body'))?.insertAdjacentHTML('afterend', chips);
            if (overdue(f)) el.classList.add('enq-late');
            if (!ro) el.querySelector('.investigation-item-actions')?.insertAdjacentHTML('beforeend', `<span style="display:inline-block;width:.75rem"></span><button class="button small secondary" data-enq-fields="${it.id}">📋 ${esc(T('Champs'))}</button>`);
            if (!ro && f.cost) window.LCNDA_EXT?.liensOutils?.budgetChip?.(el, {item_id: it.id, cost: f.cost, depot: f.depot || ''}); // 💶 Ajouter au budget, sur clic (app-liens-outils.js)
        });
        bind(page, ctx);
        resolveCotes(page);
        loadAuto(page, ctx).then(() => resolveCotes(page)).catch(error => console.error(error));
        if (!ro) typedBack(page, id);
    }
    function paintJournal(page, e, data, ro) {
        const jb = page.querySelector('[data-enq-blk="journal"]'); if (!jb) return;
        const view = VIEWS.some(v => v[0] === prefs().pistesView) ? prefs().pistesView : '';
        const seg = jb.querySelector('.enq-pistes-view');
        if (seg) {
            seg.insertAdjacentHTML('beforeend', VIEWS.map(([k, ic, l]) => `<button type="button" data-enq-jview="${k}" class="${view === k ? 'is-active' : ''}" aria-pressed="${view === k}">${ic} ${esc(T(l))}</button>`).join(''));
            if (view) seg.querySelectorAll('[data-enq-pview]').forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-pressed', 'false'); });
        }
        const f = cur.filter || {};
        const bar = `<div class="enq-jfilter" role="search"><input type="search" data-enq-jq value="${esc(f.q || '')}" placeholder="${esc(T('Filtrer les pistes…'))}" aria-label="${esc(T('Filtrer les pistes'))}"><select data-enq-jst aria-label="${esc(T('État'))}"><option value="">${esc(T('Tous les états'))}</option>${e.statuses.map(s => `<option value="${esc(s.key)}"${f.st === s.key ? ' selected' : ''}>${esc(s.icon ? s.icon + ' ' : '')}${esc(T(s.name))}</option>`).join('')}</select><button type="button" class="button small secondary" data-enq-filters title="${esc(T('Mes filtres gardés'))}">🔖 ${esc(T('Filtres'))}${e.filters.length ? ` <small>${e.filters.length}</small>` : ''}</button></div>`;
        const headEl = jb.querySelector('.enq-blk-head');
        headEl?.insertAdjacentHTML('afterend', bar);
        const box = document.createElement('div'); box.className = 'enq-jview'; box.dataset.enqJview = view;
        jb.appendChild(box);
        if (view) { jb.querySelectorAll(':scope > .investigation-items, :scope > [data-enq-kanban]').forEach(x => { x.hidden = true; }); jb.querySelector('.enq-list-tools')?.setAttribute('hidden', ''); }
        if (headEl) { [...jb.children].forEach(c => { if (c !== headEl && !c.classList.contains('enq-blk-tools')) c.classList.add('enq-fold-x'); }); }
        renderJView(jb, e, data);
        applyListFilter(jb, e, data);
    }
    function renderJView(jb, e, data) {
        const box = jb.querySelector('.enq-jview'); if (!box) return;
        const v = box.dataset.enqJview, items = data.items || [];
        box.innerHTML = v === 'timeline' ? timelineHtml(e, items) : v === 'table' ? tableHtml(e, items) : v === 'map' ? mapHtml(e, items, jb.clientWidth - 24) : '';
    }
    function applyListFilter(jb, e, data) {
        const f = cur.filter || {};
        const on = it => filtered(e, [it]).length > 0;
        jb.querySelectorAll('.investigation-item[data-enq-piste]').forEach(el => { const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqPiste)); el.classList.toggle('enq-jf-off', Boolean(it && (f.q || f.st) && !on(it))); });
        jb.querySelectorAll('[data-enq-kcard]').forEach(el => { const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqKcard)); el.classList.toggle('enq-jf-off', Boolean(it && (f.q || f.st) && !on(it))); });
    }

    /* ═════════ les cotes : retrouvées dans la base ═════════ */
    const coteCache = new Map();
    /** les 🏷 d'un morceau de page : d'abord les écritures des cotes déjà connues (heritage-cotes.js, quelle que soit l'écriture),
     *  puis ce que la base sait de chacune (sa fiche, sa source, son recueil) : en vert, avec son nom */
    async function resolveCotes(root) {
        if (!root) return;
        try { await ext.cotes?.mark?.(root); } catch (_) {}
        const els = [...root.querySelectorAll('[data-enq-cote]')]; if (!els.length) return;
        const want = [...new Set(els.map(b => b.dataset.enqCote))].filter(c => !coteCache.has(c));
        if (want.length) { try { const r = await get('cotes', {cotes: want.join('|')}); want.forEach(c => coteCache.set(c, obj(r.found)[c] || null)); } catch (_) { return; } }
        els.forEach(b => {
            const hit = coteCache.get(b.dataset.enqCote); b.classList.toggle('is-found', !!hit); if (!hit) { delete b.dataset.name; return; }
            const name = hit.record?.title || hit.source?.title || hit.recueil?.title || '';
            if (name) b.dataset.name = name.length > 40 ? name.slice(0, 39) + '…' : name;
            b.title = (hit.record ? T('Fiche de la cote : {t}', {t: name || hit.record.cote}) : hit.source ? T('Dans ta base : la source « {t} »', {t: hit.source.title}) : T('Dans ta base : le recueil « {t} »', {t: hit.recueil?.title || ''})) + (hit.service ? ` · ${hit.service.name}` : '');
            b.setAttribute('aria-label', `${T('Cote {c}', {c: b.dataset.enqCote})}${name ? ' · ' + name : ''}`);
        });
    }
    function coteMenu(btn) {
        const c = btn.dataset.enqCote, hit = coteCache.get(c);
        const after = async () => { coteCache.clear(); await cur.ctx?.reload?.(); };
        const piste = !kiosk() && cur.id ? () => addPiste({kind: 'source', title: T('Consulter la cote {c}', {c}), url: '', cote: c}) : null;
        if (ext.cotes?.menu) return ext.cotes.menu(btn, c, hit, {piste, after});
        UI().menuAt?.(btn, [{icon: '📋', label: T('Copier la cote'), run: async () => { try { await navigator.clipboard.writeText(c); toast(T('Cote copiée.')); } catch (_) { toast(c); } }}], {title: T('Cote {c}', {c})});
    }

    /* ═════════ les actions ═════════ */
    async function addPiste({kind, title, url, cote = '', docKey = '', notes = ''}) {
        const id = cur.id, reload = cur.ctx?.reload;
        try {
            const r = await postA('add_investigation_item', {investigation_id: id, kind, title: title.slice(0, 300), status: 'to_explore', url: url || '', ...(notes ? {notes} : {})});
            const iid = Number(r.id);
            if (cote) await post('item_fields', {investigation_id: id, item_id: iid, fields: {cote}});
            if (docKey) await queued(async () => { if (cur.id !== id) return; const next = clone(cur.perso); next.docs = obj(next.docs); next.docs[docKey] = {...obj(next.docs[docKey]), piste: iid}; await post('perso_save', {investigation_id: id, perso: next}); cur.perso = next; });
            undoToast(T('Piste « {t} » ajoutée au journal', {t: title.slice(0, 60)}), {undo: async () => { await postA('delete_investigation_item', {id: iid}); if (docKey) await queued(async () => { if (cur.id !== id) return; const n2 = clone(cur.perso); if (n2.docs?.[docKey]) delete n2.docs[docKey].piste; await post('perso_save', {investigation_id: id, perso: n2}); cur.perso = n2; }); await reload?.(); }});
            await reload?.();
        } catch (error) { toast(error.message, 'error'); }
    }
    const docBusy = new Set(); // un double-clic sur « → en faire une source » ne fait pas deux sources
    async function docToSource(key) {
        const inv = cur.ctx?.inv, line = docLines(inv?.documents).find(l => hash(l) === key); if (!line) return;
        if (kiosk() || docBusy.has(key) || obj(cur.perso?.docs?.[key]).source) return;
        const id = cur.id, url = cleanUrl(docUrl(line)), cote = cotesIn(line)[0] || '';
        docBusy.add(key);
        try {
            const r = await post('doc_to_source', {investigation_id: id, title: docTitle(line), url, cote, link_note: T('D’après l’enquête « {t} »', {t: inv.title})});
            if (cur.id === id) await save(p => { p.docs = obj(p.docs); p.docs[key] = {...obj(p.docs[key]), source: Number(r.id)}; }, '', {quiet: true});
            undoToast(T('Source « {t} » ajoutée à la base', {t: docTitle(line).slice(0, 60)}), {undo: async () => { await post('undo_source', {source_id: r.id}); if (cur.id === id) await save(p => { if (p.docs?.[key]) delete p.docs[key].source; }, '', {quiet: true}); }});
        } catch (error) { toast(error.message, 'error'); } finally { docBusy.delete(key); }
    }
    // ✎ les cases ouvertes, pas encore enregistrées : « enquête|bouton » → la case. La page se redessine (un autre geste) ou un autre écran s'ouvre :
    // au dessin suivant de cette enquête, elles se rouvrent avec ce qui est tapé
    const typed = new Map(); let typedAgain = false;
    function typedBack(page, id) {
        for (const [k, old] of [...typed]) {
            const at = k.indexOf('|'); if (Number(k.slice(0, at)) !== id || page.contains(old)) continue;
            typed.delete(k); if (old.value === old.defaultValue) continue;
            typedAgain = true; try { page.querySelector(k.slice(at + 1))?.click(); } finally { typedAgain = false; }
            const ta = typed.get(k); if (ta) ta.value = old.value; else typed.set(k, old); // (bloc caché pour l'instant : gardé)
        }
    }
    window.addEventListener('beforeunload', ev => { if ([...typed.values()].some(ta => ta.value !== ta.defaultValue)) { ev.preventDefault(); ev.returnValue = ''; } }); // comme une fenêtre de saisie (app.js)
    /** ✎ écrire sur la page : la question, ce que je sais (mise en forme et @mentions), les documents, un cadre texte. from : le bouton qui ouvre la case ; max : la place prévue */
    function openEditor(host, {value, rich: withRich, save: onSave, label, hint = '', from = '', max = 60000}) {
        if (kiosk() || !host || host.querySelector('.enq-editor')) return;
        const old = host.innerHTML, key = `${cur.id}|${from}`;
        host.innerHTML = `<div class="enq-editor">${withRich ? `<div class="enq-rt-tools" role="toolbar" aria-label="${esc(T('Mise en forme'))}"><button type="button" data-rt="b" title="${esc(T('Gras'))}" aria-label="${esc(T('Gras'))}"><b>G</b></button><button type="button" data-rt="i" title="${esc(T('Italique'))}" aria-label="${esc(T('Italique'))}"><i>I</i></button><button type="button" data-rt="ul" title="${esc(T('Liste'))}" aria-label="${esc(T('Liste'))}">•</button><button type="button" data-rt="ol" title="${esc(T('Liste numérotée'))}" aria-label="${esc(T('Liste numérotée'))}">1.</button><button type="button" data-rt="a" title="${esc(T('Lien'))}" aria-label="${esc(T('Lien'))}">🔗</button><button type="button" data-rt="at" title="${esc(T('Mentionner une personne ou un lieu de la base'))}" aria-label="${esc(T('Mentionner une personne ou un lieu de la base'))}">@</button></div>` : ''}<textarea rows="${Math.min(14, Math.max(4, String(value || '').split('\n').length + 1))}" aria-label="${esc(label)}">${esc(value || '')}</textarea><div class="enq-mention-list" hidden role="listbox"></div><small class="muted">${esc(hint || T(withRich ? '**gras**, *italique*, « - » pour une liste, @ pour une personne ou un lieu de la base' : 'Un document par ligne, avec son adresse'))}</small><div class="enq-editor-acts"><button type="button" class="button small secondary" data-ed-x>${esc(T('Annuler'))}</button><button type="button" class="button small" data-ed-ok>${esc(T('Enregistrer'))}</button></div></div>`;
        const ta = host.querySelector('textarea'), list = host.querySelector('.enq-mention-list');
        if (from) typed.set(key, ta); if (!typedAgain) ta.focus();
        const wrap = (a, b, ph) => { const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en) || ph; ta.setRangeText(a + sel + b, s, en, 'end'); if (!ta.value.slice(s, en - 0)) { ta.selectionStart = s + a.length; ta.selectionEnd = s + a.length + sel.length; } ta.focus(); };
        const linePrefix = p => { const s = ta.selectionStart, ls = ta.value.lastIndexOf('\n', s - 1) + 1; ta.setRangeText(p, ls, ls, 'end'); ta.focus(); };
        host.querySelector('.enq-rt-tools')?.addEventListener('click', ev => {
            const b = ev.target.closest('[data-rt]'); if (!b) return;
            const k = b.dataset.rt;
            if (k === 'b') wrap('**', '**', T('texte'));
            else if (k === 'i') wrap('*', '*', T('texte'));
            else if (k === 'ul') linePrefix('- ');
            else if (k === 'ol') linePrefix('1. ');
            else if (k === 'a') { const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en) || T('texte'); ta.setRangeText(`[${sel}](https://)`, s, en, 'end'); ta.selectionStart = ta.selectionEnd = s + sel.length + 11; ta.focus(); }
            else if (k === 'at') { ta.setRangeText('@', ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); }
        });
        let t = 0, seq = 0;
        const mention = async () => {
            const before = ta.value.slice(0, ta.selectionStart), m = before.match(/(^|\s)@([^\s@[\]()]{2,40})$/u);
            if (!m) { list.hidden = true; return; }
            const q = m[2], my = ++seq;
            let r; try { r = await A().api('picker_search', {kind: 'person,place', q, limit: 8}); } catch (_) { return; }
            if (my !== seq) return;
            const found = (r.groups || []).flatMap(g => (g.items || []).map(x => ({...x, kind: x.kind || g.kind}))).filter(x => Number(x.id) > 0 && (x.kind === 'person' || x.kind === 'place')).slice(0, 8);
            if (!found.length) { list.hidden = true; return; }
            list.innerHTML = found.map((x, i) => `<button type="button" role="option" data-enq-mention="${i}">${x.kind === 'place' ? '📍' : '👤'} ${esc(x.title || x.name || '')}${x.meta ? ` <small class="muted">${esc(x.meta)}</small>` : ''}</button>`).join('');
            list.hidden = false;
            list.onclick = ev => {
                const b = ev.target.closest('[data-enq-mention]'); if (!b) return;
                const x = found[Number(b.dataset.enqMention)], name = String(x.title || x.name || '').replace(/[[\]\n]/g, ' ').trim();
                const s = ta.selectionStart - q.length - 1;
                ta.setRangeText(`@[${name}](${x.kind === 'place' ? 'l' : 'p'}:${Number(x.id)}) `, s, ta.selectionStart, 'end');
                list.hidden = true; ta.focus();
            };
        };
        if (withRich) ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(mention, 180); });
        ta.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (!list.hidden) { list.hidden = true; ev.stopPropagation(); } } if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) host.querySelector('[data-ed-ok]').click(); });
        host.querySelector('[data-ed-x]').addEventListener('click', () => { typed.delete(key); host.innerHTML = old; });
        host.querySelector('[data-ed-ok]').addEventListener('click', async ev => {
            const btn = ev.currentTarget, v = ta.value.replace(/\s+$/, ''), nf = n => n.toLocaleString(window.LCNDA_I18N?.locale?.() || 'fr-FR');
            if (v.length > max) return toast(T('Texte trop long ({n} signes) : {max} au plus.', {n: nf(v.length), max: nf(max)}), 'error');
            const again = () => { btn.disabled = false; if (from) typed.set(key, ta); }; // 💾 pas enregistré : le texte reste, « Enregistrer » se reclique
            btn.disabled = true; typed.delete(key);
            try { if (await onSave(v) === false) again(); } catch (error) { again(); toast(error.message, 'error'); }
        });
    }
    async function saveText(field, value) {
        const id = cur.id, reload = cur.ctx?.reload;
        const r = await post('set_text', {investigation_id: id, field, value});
        const names = {question: T('Question'), known_facts: T('Ce que je sais'), documents: T('Documents disponibles')};
        undoToast(T('« {b} » enregistré', {b: names[field]}), {undo: async () => { await post('set_text', {investigation_id: id, field, value: r.before}); await reload?.(); }, redo: async () => { await post('set_text', {investigation_id: id, field, value}); await reload?.(); }});
        await reload?.();
    }
    /** un cadre à toi, ou une partie d'un bloc composé (« c_… / p_… ») */
    const custIn = (list, ref) => { const [cid, pid] = String(ref).split('/'); const c = (Array.isArray(list) ? list : []).find(x => x && x.id === cid); return pid ? (Array.isArray(c?.parts) ? c.parts : []).find(x => x && x.id === pid) : c; };
    const custOf = (p, key) => custIn(own(p, 'custom'), key);
    /** l’adaptateur de l’hôte « enquete » pour la bibliothèque commune (heritage-blocs-communs.js) : où ranger (perso.custom), ↶ Annuler, consultation */
    const H3 = () => ({host: 'enquete', linkHtml, cleanUrl, rich, toast, dialog, kiosk, pinsMap, get, post, invId: () => cur.id, undoToast, fail: (el, m) => (UI().fail && el ? UI().fail(el, m) : toast(m, 'error')),
        getC: ref => custIn(E().custom, ref), saveC: (ref, mut, msg, opts) => save(p => { const x = custOf(p, ref); if (x) mut(x); }, msg, opts),
        saveAll: save, own, addPiste, pieces: () => ({...obj(cur.pieces), nums: obj(obj(cur.perso.pieces).nums)}), media: () => arr(cur.data?.media), rpt: () => rpt, // 🧾 les pièces et leur numéro (heritage-blocs-fisc.js)
        oldBody: (c, o) => (o.plain ? customReport(c) || `<p>—</p>` : customBody(c, o.ro)), oldReport: c => customReport(c) || '<p>—</p>',
        // 🧱 lots 3 et 4 (heritage-blocs-communs3.js / 4.js) : ce que la page sait déjà (✅ preuve, 🎯 prochaine étape, 📆 calendrier), 🗂 le sommaire, 📤 le texte à partager
        ctx: () => { const e = E(), inv = obj(cur.ctx?.inv); return {inv, items: arr(cur.data?.items), neg: arr(cur.neg), custom: e.custom, fields: iid => fieldsOf(e, iid), conclusion: cur.ex?.conclusion || '', proof: cur.ex?.proof || '', personId: Number(inv.person_id) || 0, persons: arr(cur.data?.linked_persons), documents: inv.documents || ''}; }, // 👥 📄 aussi pour 📒 « Envoyer vers une fiche » et 🤲 « Passer le relais » (heritage-blocs-enquetes-2b.js)
        toc: () => { const e = E(), L = e.layout; return flatOrder(e).filter(k => !L.hidden.includes(k) && (BKEYS.includes(k) || e.custom.some(c => c.id === k) || e.groups.some(g => g.id === k) || e.fb.some(b => b.id === k))).map(k => ({id: k, kind: e.custom.find(c => c.id === k)?.kind || '', label: tocLabel(e, k), lvl: isGroup(k) ? 1 : L.parent[k] ? 3 : 2, sel: `[data-enq-blk="${CSS.escape(k)}"]`})); },
        shareText: () => shareText()});
    /** 📤 « Version à partager » : la question, ce qu'on sait, les pistes faites, la conclusion — en texte simple (le serveur retire les vivants) */
    function shareText() {
        const inv = obj(cur.ctx?.inv), items = arr(cur.data?.items), plain = t => { const d = document.createElement('div'); d.innerHTML = rich(String(t || ''), {plain: true}); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); };
        const done = items.filter(i => ['explored', 'closed'].includes(String(i.status)) || /explor|done|dead/.test(String(i.status)));
        return [inv.title ? `${inv.title}` : '', inv.person_name ? T('Au sujet de : {n}', {n: inv.person_name}) : '', inv.question ? `${T('La question')} :\n${plain(inv.question)}` : '', inv.known_facts ? `${T('Ce que je sais')} :\n${plain(inv.known_facts)}` : '',
            done.length ? `${T('Ce qui a été cherché')} :\n${done.map(i => `- ${i.title}`).join('\n')}` : '', cur.ex?.conclusion ? `${T('Conclusion')} :\n${plain(cur.ex.conclusion)}` : ''].filter(Boolean).join('\n\n');
    }
    /** ⭐ / modèles : un cadre sans son contenu (gardés : colonnes, champs, objectif, parties) */
    const custSkeleton = c => (X3()?.skeleton ? X3().skeleton(c) : {id: c.id, title: c.title, icon: c.icon, kind: c.kind, text: '', items: []});

    /* ═════════ les fenêtres ═════════ */
    function dialog(cls, eyebrow, title, body, {okLabel = T('Enregistrer'), withDefault = false} = {}) {
        const dlg = document.createElement('dialog'); dlg.className = `modal enq-perso-dlg ${cls}`;
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div><div class="enq-dlg-body">${body}</div>${withDefault ? `<label class="checkbox-line enq-dlg-def"><input type="checkbox" name="as_default"> ${esc(T('Aussi pour les nouvelles enquêtes (par défaut)'))}</label>` : ''}<div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button>${okLabel ? `<button type="submit" class="button" data-ok>${esc(okLabel)}</button>` : ''}</div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        return dlg;
    }
    /** garder aussi une partie comme défaut des nouvelles enquêtes (↶ avec le reste) */
    const alsoDefault = (dlg, key, value) => { if (!dlg.querySelector('[name=as_default]')?.checked) return; const d = defaults(); d[key] = clone(value); lsSet(KEY, d); };
    /** ＋ la bibliothèque des blocs ; target : la section où mettre le bloc choisi */
    function openLibrary(target = '') {
        const MB = ext.mesBlocs; // ⭐ « Mes blocs » (heritage-mes-blocs.js) : les définitions d'abord
        if (MB && !MB.loaded()) { MB.load().then(() => openLibrary(target)).catch(() => {}); return; }
        const e = E(), g = target ? e.groups.find(x => x.id === target) : null;
        if (target && !g) target = '';
        const moreKeys = MORE.map(m => m[0]);
        const hiddenB = BUILTIN.filter(b => !moreKeys.includes(b[0]) && e.layout.hidden.includes(b[0]));
        const hiddenC = [...e.custom, ...e.groups].filter(c => e.layout.hidden.includes(c.id) && c.id !== target);
        const card = (attrs, icon, name, hint, extra = '') => `<button type="button" class="enq-lib-card blk-pick-card${extra ? ' is-there' : ''}" data-blk-lib-card ${attrs}><span class="enq-lib-ico blk-pick-ico" aria-hidden="true">${esc(icon)}</span><b>${esc(name)}</b><small class="muted">${esc(hint)}</small>${extra}</button>`;
        const moreCard = m => { const on = !e.layout.hidden.includes(m[0]), inHere = target && e.layout.parent[m[0]] === target;
            if (on && (!target || inHere)) return card(`disabled aria-disabled="true" data-enq-lib-there="${m[0]}"`, m[1], T(m[2]), T(m[3]), `<small class="enq-lib-there">✓ ${esc(T('déjà sur la page'))}</small>`);
            return card(`data-enq-lib-show="${m[0]}"`, m[1], T(m[2]), T(m[3]), on ? `<small class="enq-lib-there">${esc(T('déjà sur la page : le mettre ici'))}</small>` : ''); };
        const fbCards = [...(FB()?.KINDS || []).map(([k, ic, n, h]) => {
            const mg = FB_MERGED[k];
            if (mg === 'custom-text') return card(`data-enq-lib-preset-text`, ic, T(n), T('Un cadre texte à toi (même mise en forme)'));
            if (mg && MERGED_MORE[mg]) return ''; // 🖼 « Images et documents » : c'est la Galerie (une seule carte, rubrique « Pour s'organiser »)
            if (mg) { const m = MORE.find(x => x[0] === mg); return moreCard([mg, ic, n, T('C’est le bloc « {b} » de la page', {b: `${m[1]} ${T(m[2])}`}), m[4], m[5]]); }
            return FB_TYPES.includes(k) ? card(`data-enq-lib-fb="${k}"`, ic, T(n), T(h)) : '';
        }), card('data-enq-lib-fb="photo"', '📷', T('Enquête photo'), T('Une enquête photo reliée : la photo, ses indices, sa date, les personnes'))].join('');
        // 🗂 rubriques repliables + 🔍 recherche (heritage-blocs-communs.js) ; les sortes de la bibliothèque commune vont dans la rubrique qu'elles disent (ENQ_GROUP)
        const xLib = X3()?.libFor ? X3().libFor('enquete') : X3()?.LIB || [], xGroup = k => X3()?.ENQ_GROUP?.[k] || '';
        const xCard = ([k, h]) => card(`data-enq-lib-xkind="${k}"`, KINDS[k][0], T(KINDS[k][1]), T(h));
        const grp = (k, n, inner, open = true) => `<details class="blk-lib-grp" data-blk-lib-grp="${k}"${open ? ' open' : ''}><summary><h3>${esc(n)}</h3></summary><div class="enq-lib-grid blk-pick-grid"${['hidden', 'own', 'mine'].includes(k) ? '' : ` data-enq-lib-sec="${k}"`}>${inner}</div></details>`;
        const SECS = [...LIB_SECTIONS, ...(X3()?.ENQ_SECTIONS || []).filter(([k]) => !LIB_SECTIONS.some(x => x[0] === k))]; // 🧱 lots 5 et 6 : « Le lieu et l’époque », « Raconter et mettre en page »
        const secs = SECS.map(([k, n]) => grp(k, T(n), MORE.filter(m => m[5] === k && !MERGED_MORE[m[0]]).map(moreCard).join('') + xLib.filter(([x]) => xGroup(x) === k).map(xCard).join(''))).join('');
        const dlg = dialog('enq-lib blk-pick', g ? T('SECTION « {t} »', {t: g.title}) : T('BIBLIOTHÈQUE DES BLOCS'), `＋ ${T('Ajouter un bloc')}`, `${X3()?.libSearchHtml ? X3().libSearchHtml() : ''}${hiddenB.length || hiddenC.length ? grp('hidden', T('Blocs cachés'), `${hiddenB.map(b => card(`data-enq-lib-show="${b[0]}"`, b[1], T(b[2]), T(b[3]))).join('')}${hiddenC.map(c => card(`data-enq-lib-show="${c.id}"`, c.icon || (isGroup(c.id) ? '🗂' : '📝'), c.title, isGroup(c.id) ? T('Section') : T(KINDS[c.kind]?.[1] || ''))).join('')}`) : ''}
            ${MB ? grp('mine', `⭐ ${T('Mes blocs')}`, `${MB.cardsFor('enquete').map(d => card(`data-enq-lib-mine="${d.id}"`, d.icon, d.name, d.hint)).join('')}${card('data-enq-lib-mine-new', '＋', T('Créer mon bloc…'), T('Un bloc à toi, fait de morceaux, pour tes enquêtes'))}`) : ''}
            ${secs}
            ${grp('fiches', T('Comme dans les fiches'), fbCards)}
            ${grp('own', T('Tes propres cadres'), `${PRESETS.map(([n, ic, k], i) => card(`data-enq-lib-preset="${i}"`, ic, T(n), T(KINDS[k][1]))).join('')}${xLib.filter(([x]) => !SECS.some(([k]) => k === xGroup(x))).map(xCard).join('')}${card('data-enq-lib-blank', '✎', T('Un cadre vide…'), T('Ton titre, ton icône, ta couleur : texte, liste, budget, tableau…'))}${target ? '' : card('data-enq-lib-group', '🗂', T('Une section…'), T('Un grand titre qui range plusieurs blocs'))}`)}`, {okLabel: ''});
        X3()?.libSearch?.(dlg); // 🧩 la même fenêtre que « Nouveau bloc » et les fiches (assets/css/blocs-fenetres.css)
        setTimeout(() => { try { dlg.querySelector('[data-blk-lib-q]')?.focus({preventScroll: true}); } catch (_) {} }, 30);
        dlg.addEventListener('click', async ev => {
            const s = ev.target.closest('[data-enq-lib-show]'), pr = ev.target.closest('[data-enq-lib-preset]'), bl = ev.target.closest('[data-enq-lib-blank]'), gr = ev.target.closest('[data-enq-lib-group]');
            if (s) { dlg.close(); const k = s.dataset.enqLibShow; await save(p => { const L = own(p, 'layout'); L.hidden = L.hidden.filter(x => x !== k); if (OFF0.includes(k) && !L.added.includes(k)) L.added.push(k); if (target && !isGroup(k)) { L.parent = obj(L.parent); L.parent[k] = target; L.order = [...L.order.filter(x => x !== k), k]; } }, target ? T('Bloc « {b} » ajouté dans « {s} »', {b: blockLabel(e, k), s: g.title}) : T('Bloc « {b} » ajouté', {b: blockLabel(e, k)})); }
            else if (pr) { dlg.close(); const [n, ic, k, ready] = PRESETS[Number(pr.dataset.enqLibPreset)]; await addCustom({title: T(n), icon: ic, kind: k, group: target, items: ready ? ext.blocsCommuns7?.readyItems?.(ready) : undefined}); }
            else if (bl) { dlg.close(); openCustomDialog(null, target); }
            else if (gr) { dlg.close(); openGroupDialog(null); }
            else if (ev.target.closest('[data-enq-lib-fb]')) { dlg.close(); addFb(ev.target.closest('[data-enq-lib-fb]').dataset.enqLibFb, target); }
            else if (ev.target.closest('[data-enq-lib-preset-text]')) { dlg.close(); await addCustom({title: T('Texte'), icon: '📝', kind: 'text', group: target}); }
            else if (ev.target.closest('[data-enq-lib-mine]')) { dlg.close(); const def = MB?.byId(ev.target.closest('[data-enq-lib-mine]').dataset.enqLibMine); if (def) await addMine(def, target); }
            else if (ev.target.closest('[data-enq-lib-mine-new]')) { dlg.close(); MB?.openEditor({targets: ['enquete']}); }
            else if (ev.target.closest('[data-enq-lib-xkind]')) { dlg.close(); const k = ev.target.closest('[data-enq-lib-xkind]').dataset.enqLibXkind; await addCustom({title: T(KINDS[k][1]), icon: KINDS[k][0], kind: k, group: target}); }
        });
    }
    async function addCustom({title, icon, kind, group = '', color = '', items}) {
        const k = KINDS[kind] ? kind : 'text';
        const c = {id: uid('c_'), title: String(title).slice(0, 80), icon: String(icon || '').slice(0, 8), kind: k, text: '', items: [], ...(X3()?.KINDS?.[k] ? X3().fresh(k) : {}), ...(/^#[0-9a-f]{6}$/i.test(String(color || '')) ? {color} : {}), ...(Array.isArray(items) && items.length ? {items} : {})};
        const top = !group && arr(X3()?.TOP).includes(k), wide = arr(X3()?.WIDE).includes(k); // 📌 « À retenir » : en haut de la page ; 🗺 🗂 🎏… en pleine largeur
        await save(p => { own(p, 'custom').push(c); const L = own(p, 'layout'); const rest = L.order.filter(x => x !== c.id); L.order = top ? [c.id, ...rest] : [...rest, c.id]; L.hidden = L.hidden.filter(x => x !== c.id); if (wide) { L.widths = obj(L.widths); L.widths[c.id] = '12'; } if (group) { L.parent = obj(L.parent); L.parent[c.id] = group; } }, T('Cadre « {t} » ajouté', {t: c.title}));
    }
    /** ⭐ un bloc de « Mes blocs » : il renvoie à sa définition (heritage-mes-blocs.js), ses morceaux prêts à remplir ; « ↶ Annuler » le retire */
    async function addMine(def, group = '') {
        const c = ext.mesBlocs.instance(def);
        await save(p => { own(p, 'custom').push(c); const L = own(p, 'layout'); L.order = [...L.order.filter(k => k !== c.id), c.id]; L.hidden = L.hidden.filter(k => k !== c.id); L.widths = obj(L.widths); L.widths[c.id] = '12'; if (group) { L.parent = obj(L.parent); L.parent[c.id] = group; } }, T('Bloc « {t} » ajouté', {t: c.title}));
    }
    /* 🗂 les sections : un grand titre (sur-titre, icône) qui range plusieurs blocs */
    function openGroupDialog(key) {
        const g = key ? E().groups.find(x => x.id === key) : null;
        const dlg = dialog('enq-grp-dlg', T('SECTION'), g ? T('Renommer la section') : `🗂 ${T('Ajouter une section')}`, `<div class="form-grid"><label class="span-2">${esc(T('Titre'))}<input name="title" maxlength="80" required value="${esc(g?.title || '')}" placeholder="${esc(T('Ex. Les recherches aux archives'))}"></label><label>${esc(T('Icône'))}<input name="icon" maxlength="8" value="${esc(g?.icon || '🗂')}"></label><label>${esc(T('Sur-titre (facultatif)'))}<input name="eyebrow" maxlength="40" value="${esc(g?.eyebrow || '')}" placeholder="${esc(T('Ex. ARCHIVES'))}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, title = f.title.value.trim();
            if (!title) { UI().fail ? UI().fail(f.title, T('Donne un titre à la section.')) : toast(T('Donne un titre à la section.'), 'error'); return; }
            dlg.close();
            const val = {title: title.slice(0, 80), icon: f.icon.value.trim().slice(0, 8), eyebrow: f.eyebrow.value.trim().slice(0, 40)};
            if (g) await save(p => { const x = own(p, 'groups').find(y => y.id === key); if (x) Object.assign(x, val); }, T('Section « {t} » renommée', {t: val.title}));
            else { const id = uid('g_'); await save(p => { own(p, 'groups').push({id, ...val}); const L = own(p, 'layout'); L.order = [...L.order.filter(k => k !== id), id]; L.hidden = L.hidden.filter(k => k !== id); }, T('Section « {t} » ajoutée', {t: val.title})); }
        });
    }
    /** 🗑 retirer une section : ses blocs reviennent sur la page, à sa place (↶ Annuler) */
    function deleteGroup(key) {
        const g = E().groups.find(x => x.id === key); if (!g) return;
        return save(p => {
            const L = own(p, 'layout'); L.parent = obj(L.parent);
            const kids = L.order.filter(x => L.parent[x] === key);
            const order = []; L.order.forEach(x => { if (x === key) order.push(...kids); else if (!kids.includes(x)) order.push(x); });
            kids.forEach(x => { delete L.parent[x]; });
            L.order = order; L.hidden = L.hidden.filter(x => x !== key); L.folded = L.folded.filter(x => x !== key); delete L.widths[key];
            p.groups = own(p, 'groups').filter(x => x.id !== key);
        }, T('Section « {t} » retirée : ses blocs restent sur la page', {t: g.title}));
    }
    /** 🖌 le cadre d'un bloc ou d'une section (le panneau commun, heritage-cadres.js) ; gardé dans perso.cadres, ↶ Annuler */
    function cadreEdit(key, anchor) {
        const C = CAD(); if (!C || kiosk()) return;
        const e = E(), group = isGroup(key), name = blockLabel(e, key);
        const tgt = () => { const b = document.querySelector(`.investigation-detail [data-enq-blk="${CSS.escape(key)}"]`); return b ? (group ? b : cadreTarget(b)) : null; };
        C.editor(anchor, e.cadres[key] || {}, () => {}, {title: name, base: group ? null : e.cadres.__all, preview: tgt,
            all: group ? null : st => save(p => { const c = {}; Object.entries(own(p, 'cadres')).forEach(([k, v]) => { if (isGroup(k)) c[k] = v; }); if (!C.isEmpty(st)) c.__all = C.clean(st); p.cadres = c; }, T('Tous les blocs de la page ont ce cadre')),
            onClose: (st, changed) => { if (!changed) return cur.ctx?.reload?.(); save(p => { const c = own(p, 'cadres'); if (C.isEmpty(st)) delete c[key]; else c[key] = C.clean(st); if (group && !C.isEmpty(st)) { const g = own(p, 'groups').find(x => x.id === key); if (g) g.frame = true; } }, T('Cadre de « {nm} » changé', {nm: name})); }});
    }
    /** 🖌 « Cadre de tous les blocs de cette section » : sous le cadre propre de chaque bloc (le sien gagne toujours) */
    function cadreSection(gid, anchor) {
        const C = CAD(); if (!C || kiosk()) return;
        const e = E(), g = e.groups.find(x => x.id === gid); if (!g) return;
        const inside = () => [...document.querySelectorAll(`.investigation-detail [data-enq-blk="${CSS.escape(gid)}"] .enq-blk:not(.enq-group)`)].filter(b => !e.cadres[b.dataset.enqBlk]).map(cadreTarget);
        C.editor(anchor, e.cadres['in:' + gid] || {}, () => {}, {title: T('les blocs de la section « {t} »', {t: g.title}), base: e.cadres.__all, preview: inside,
            onClose: (st, changed) => { if (!changed) return cur.ctx?.reload?.(); save(p => { const c = own(p, 'cadres'); if (C.isEmpty(st)) delete c['in:' + gid]; else c['in:' + gid] = C.clean(st); }, T('Cadre des blocs de « {t} » changé', {t: g.title})); }});
    }
    function cadreAll(anchor) {
        const C = CAD(); if (!C || kiosk()) return;
        const e = E();
        C.editor(anchor, e.cadres.__all || {}, () => {}, {title: T('tous les blocs de la page'),
            preview: () => [...document.querySelectorAll('.investigation-detail .enq-blk:not(.enq-group)')].filter(b => !e.cadres[b.dataset.enqBlk]).map(cadreTarget),
            onClose: (st, changed) => { if (!changed) return cur.ctx?.reload?.(); save(p => { const c = own(p, 'cadres'); if (C.isEmpty(st)) delete c.__all; else c.__all = C.clean(st); }, T('Cadre de tous les blocs changé')); }});
    }
    /** pour l'impression et l'export : le cadre en CSS simple (inline) autour du bloc */
    function reportWrap(perso, key, html) {
        const C = CAD(); if (!C || !html) return html;
        const e = eff(perso), g = e.groups.find(x => x.id === key);
        const st = g ? (g.frame ? e.cadres[key] || {bw: 2} : null) : [...ancestors(e, key).reverse().map(x => e.cadres['in:' + x]), e.cadres[key]].reduce((a, b) => C.merge(a, b), e.cadres.__all || {});
        const css = st ? C.inline(st) : '';
        return css ? `<div class="enq-rpt-cadre" style="${css};padding:2pt 8pt 6pt;margin:8pt 0;break-inside:avoid">${html}</div>` : html;
    }
    /** 📥 mettre un bloc dans une section (ou l'en sortir) */
    function moveMenu(btn, key) {
        const e = E(), inG = e.layout.parent[key];
        // une section dans une section : un seul niveau (la section d'accueil n'est dans aucune, celle qu'on range n'en contient aucune)
        const kidGroups = Object.entries(e.layout.parent).some(([k, v]) => v === key && isGroup(k));
        const items = e.groups.filter(g => g.id !== inG && g.id !== key && (!isGroup(key) || (!e.layout.parent[g.id] && !kidGroups))).map(g => ({icon: g.icon || '🗂', label: g.title, run: () => save(p => { const L = own(p, 'layout'); L.parent = obj(L.parent); L.parent[key] = g.id; L.order = [...L.order.filter(x => x !== key), key]; L.hidden = L.hidden.filter(x => x !== g.id); }, T('Bloc « {b} » mis dans « {s} »', {b: blockLabel(e, key), s: g.title}))}));
        if (inG) items.push('-', {icon: '⤴', label: T('Hors de la section'), run: () => save(p => { const L = own(p, 'layout'); L.parent = obj(L.parent); delete L.parent[key]; const o = L.order.filter(x => x !== key), i = o.indexOf(inG); o.splice(i < 0 ? o.length : i + 1, 0, key); L.order = o; }, T('Bloc « {b} » sorti de la section', {b: blockLabel(e, key)}))});
        UI().menuAt?.(btn, items, {title: T('Mettre dans la section…')});
    }
    function openCustomDialog(key, group = '') {
        const c = key ? E().custom.find(x => x.id === key) : null;
        const col0 = /^#[0-9a-f]{6}$/i.test(String(c?.color || '')) ? c.color : '';
        const dlg = dialog('enq-cust-dlg', T('CADRE À TOI'), c ? T('Titre et icône du cadre') : T('Un cadre à toi'), `<div class="form-grid"><label class="span-2">${esc(T('Titre'))}<input name="title" maxlength="80" required value="${esc(c?.title || '')}" placeholder="${esc(T('Ex. Hypothèses'))}"></label><label>${esc(T('Icône'))}<input name="icon" maxlength="8" value="${esc(c?.icon || '📝')}"></label>${c ? '' : `<label>${esc(T('Sorte'))}<select name="kind">${Object.entries(KINDS).filter(([k]) => k !== 'mine').map(([k, [ic, l]]) => `<option value="${k}">${ic} ${esc(T(l))}</option>`).join('')}</select></label>`}</div>
            <fieldset class="enq-look-f"><legend>${esc(T('Couleur'))}</legend><div class="enq-swatches">${['', ...COLORS].map(x => `<label class="enq-swatch${x ? '' : ' is-none'}" title="${esc(x || T('Sans couleur'))}"${x ? ` style="--sw:${x}"` : ''}><input type="radio" name="color" value="${x}"${col0 === x ? ' checked' : ''}><span>${x ? '' : '∅'}</span></label>`).join('')}</div></fieldset>`);
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, title = f.title.value.trim();
            if (!title) { UI().fail ? UI().fail(f.title, T('Donne un titre au cadre.')) : toast(T('Donne un titre au cadre.'), 'error'); return; }
            dlg.close();
            const color = f.querySelector('[name=color]:checked')?.value || '';
            if (c) await save(p => { const x = custOf(p, key); if (x) { x.title = title.slice(0, 80); x.icon = f.icon.value.trim().slice(0, 8); if (color) x.color = color; else delete x.color; } }, T('Cadre « {t} » renommé', {t: title}));
            else await addCustom({title, icon: f.icon.value.trim(), kind: f.kind.value, group, color});
        });
    }
    /** 🔘 les boutons du haut et le ⋯ : chacun à sa place (Bouton dans la rangée, Dans ⋯, Caché), dans l'ordre choisi.
     *  Consultation sans menu ⋯ : ce qui devait être « Dans ⋯ » se montre en bouton, comme sur la fiche. */
    function applyHead(page, e, ro) {
        const head = page.querySelector(':scope > .page-header'); if (!head) return;
        const row = head.querySelector('.ui-ph-actions'), more = head.querySelector('details.ui-ph-more'), menu = more?.querySelector('.ui-ph-menu');
        e.head.order.forEach(k => {
            const h = HEAD.find(x => x[0] === k); if (!h || k === 'more' || k === 'star') return; // ⭐ reste où il est (montré ou caché)
            const el = page.querySelector(`[data-enq-hk="${CSS.escape(k)}"]`) || page.querySelector(h[3]); if (!el || el.closest('.enq-grid')) return;
            el.dataset.enqHk = k;
            if (k === 'edit' && el.classList.contains('button')) el.classList.add('secondary'); // (plus de bouton bleu : la barre d'une fiche)
            let st = e.head.st[k]; if (st === 'menu' && !menu) st = 'button';
            el.hidden = st === 'hidden';
            if (st === 'button' && row) { if (el.closest('.ui-ph-menu')) el.classList.add('button', 'small', 'secondary'); el.classList.add('enq-hbtn'); more && more.parentElement === row ? row.insertBefore(el, more) : row.appendChild(el); }
            else if (st === 'menu' && menu) { if (el.classList.contains('enq-hbtn') || !el.closest('.ui-ph-menu')) el.classList.remove('button', 'small', 'secondary', 'enq-hbtn'); menu.appendChild(el); }
        });
        // ⚙ la barre « enquete » se range ici (ses réglages : ceux de l'enquête) ; app-barres.js y met « ⚙ Réorganiser cette barre… »
        // au bout du ⋯ (il ouvre « Boutons du haut ») et fait passer dans ⋯ ce qui ne tient pas sur la ligne
        if (row) { row.setAttribute('data-bar-key', 'enquete'); row.setAttribute('data-bar-own', ''); row._barOpen = openButtonsDialog; UI().bars?.arrange?.(row); }
        // le ⋯ : seulement s'il lui reste une action ; un menu vide disparaît
        if (more) more.hidden = e.head.st.more === 'hidden' || ![...(menu?.children || [])].some(c => !c.hidden);
        const star = head.querySelector('.h-sc-star'); if (star) star.hidden = e.head.st.star === 'hidden';
        // la rangée est rangée ici, d'après le choix de la personne : l'en-tête commun (app-pages.js) ne la réordonne plus
        head.setAttribute('data-ph-off', '');
    }
    /** ⚙️ « Boutons du haut » : la liste de la fiche (app-apparence.js, ext.headButtonsList) — Bouton / Dans ⋯ / Caché, ⠿ ou Alt + ↑ / ↓ ;
     *  chaque changement se voit tout de suite et se défait avec ↶ ; « ↺ Remettre comme au départ » */
    function headRowHtml(e, k, i) {
        const h = HEAD.find(x => x[0] === k); if (!h) return '';
        const st = e.head.st[k], no = h[5] || [], nm = T(h[2]), note = k === 'more' ? T('Toujours là tant qu’il reste une action dedans.') : k.startsWith('m:') ? T('Action du menu ⋯') : '';
        const seg = `<div class="segmented lc-hh-seg" role="radiogroup" aria-label="${esc(T('Où mettre « {nm} »', {nm}))}">${HEAD_STATES.map(([v, l]) => `<button type="button" role="radio" data-hh-st="${v}" class="${st === v ? 'is-active' : ''}" aria-checked="${st === v}" tabindex="${st === v ? 0 : -1}"${no.includes(v) ? ' disabled' : ''}>${esc(T(l))}</button>`).join('')}</div>`;
        return `<div class="order-row has-visibility lc-hh-row${k.startsWith('m:') ? ' lc-hh-mrow' : ''} is-${st}" data-order-key="${esc(k)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span><span class="lc-hh-ico" aria-hidden="true">${esc(h[1])}</span><b>${esc(nm)}${note ? ` <small class="muted">${esc(note)}</small>` : ''}</b>${seg}<span class="page-actions"><button type="button" class="icon-button small" data-hh-move="-1" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-hh-move="1" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}">↓</button></span></div>`;
    }
    const readHead = list => { const rows = [...list.querySelectorAll('.order-row[data-order-key]')]; return {order: rows.map(r => r.dataset.orderKey), st: Object.fromEntries(rows.map(r => [r.dataset.orderKey, r.querySelector('[data-hh-st].is-active')?.dataset.hhSt || 'button']))}; };
    function openButtonsDialog() {
        const dlg = dialog('enq-btn-dlg', T('PAGE DE L’ENQUÊTE'), `🔘 ${T('Boutons du haut')}`, `<div class="lc-hh-dlg order-editor"><p class="muted">${esc(T('Pour chaque bouton et chaque action du menu ⋯ : « Bouton » (dans la rangée du haut), « Dans ⋯ » (dans le menu ⋯) ou « Caché » (nulle part). Glisse ⠿, ou Alt + ↑ / ↓, pour l’ordre : il vaut aussi dans le menu ⋯.'))}</p>
            <div class="lc-hh-dlg-foot"><button type="button" class="button small secondary" data-enq-head-reset>${esc(T('↺ Remettre comme au départ'))}</button></div>
            <div class="order-list block-order-list lc-hh-order" data-enq-head-list></div></div>`, {okLabel: T('Fermer'), withDefault: true});
        const list = dlg.querySelector('[data-enq-head-list]');
        const draw = () => { list.innerHTML = E().head.order.map((k, i) => headRowHtml(E(), k, i)).join(''); };
        draw();
        if (ext.headButtonsList?.bind) ext.headButtonsList.bind(list);
        else list.addEventListener('click', ev => { const b = ev.target.closest('[data-hh-st]'); if (!b || b.disabled) return; b.closest('.lc-hh-seg').querySelectorAll('[data-hh-st]').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-checked', String(x === b)); }); list.dispatchEvent(new Event('change', {bubbles: true})); });
        const keep = v => { if (dlg.querySelector('[name=as_default]')?.checked) { const d = defaults(); d.head = clone(v); lsSet(KEY, d); } };
        list.addEventListener('change', async () => { const v = readHead(list); keep(v); await save(p => { p.head = v; delete p.buttonsOff; }, T('Boutons du haut changés')); });
        dlg.querySelector('[data-enq-head-reset]').addEventListener('click', async () => { await save(p => { delete p.head; p.buttonsOff = []; }, T('Boutons du haut remis comme au départ')); const d = defaults(); if (dlg.querySelector('[name=as_default]')?.checked && d.head) { delete d.head; lsSet(KEY, d); } draw(); });
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); dlg.close(); });
        return dlg;
    }
    function openLookDialog() {
        const e = E(), look = e.look, imgs = (cur.data?.media || []).filter(m => (A().normalizedMediaType ? A().normalizedMediaType(m) : m.media_type) === 'image');
        const dlg = dialog('enq-look-dlg', T('PAGE DE L’ENQUÊTE'), `🎨 ${T('Apparence')}`, `<fieldset class="enq-look-f"><legend>${esc(T('Couleur'))}</legend><div class="enq-swatches">${['', ...COLORS].map(c => `<label class="enq-swatch${c ? '' : ' is-none'}" title="${esc(c || T('Sans couleur'))}"${c ? ` style="--sw:${c}"` : ''}><input type="radio" name="color" value="${c}"${(look.color || '') === c ? ' checked' : ''}><span>${c ? '' : '∅'}</span></label>`).join('')}<label class="enq-swatch is-own" title="${esc(T('Une autre couleur'))}"><input type="radio" name="color" value="own"${look.color && !COLORS.includes(look.color) ? ' checked' : ''}><input type="color" name="own" value="${esc(look.color && !COLORS.includes(look.color) ? look.color : '#055dff')}" aria-label="${esc(T('Une autre couleur'))}"></label></div></fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Icône'))}</legend><div class="enq-icons">${['', ...ICONS].map(ic => `<label class="enq-iconpick"><input type="radio" name="icon" value="${esc(ic)}"${(look.icon || '') === ic ? ' checked' : ''}><span>${ic ? esc(ic) : '∅'}</span></label>`).join('')}</div><label>${esc(T('ou une autre'))} <input name="icon_own" maxlength="8" value="${esc(look.icon && !ICONS.includes(look.icon) ? look.icon : '')}"></label></fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Image de couverture'))}</legend>${imgs.length ? `<div class="enq-covers"><label class="enq-coverpick"><input type="radio" name="cover" value="0"${look.cover ? '' : ' checked'}><span>∅ ${esc(T('Aucune'))}</span></label>${imgs.map(m => `<label class="enq-coverpick"><input type="radio" name="cover" value="${Number(m.id)}"${Number(look.cover) === Number(m.id) ? ' checked' : ''}><img src="media/${encodeURIComponent(m.thumbnail || m.filename)}" alt="${esc(m.title || '')}"></label>`).join('')}</div>` : `<p class="muted">${esc(T('Ajoute une image dans les pièces de l’enquête pour en faire la couverture.'))}</p>`}</fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Espacement'))}</legend><div class="enq-check-list is-row">${[['', 'Normal'], ['compact', 'Compacte'], ['airy', 'Aérée']].map(([v, l]) => `<label class="radio-line"><input type="radio" name="density" value="${v}"${(look.density || '') === v ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div></fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Cadres des blocs'))}</legend><div class="enq-check-list is-row">${[['', 'Le même cadre pour tous (trait noir, ombre bleue)'], ['none', 'Sans cadre']].map(([v, l]) => `<label class="radio-line"><input type="radio" name="frame" value="${v}"${(look.frame || '') === v ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div></fieldset>`, {withDefault: true});
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, cv = f.querySelector('[name=color]:checked')?.value || '';
            const next = {color: cv === 'own' ? f.own.value : cv, icon: (f.icon_own.value.trim() || f.querySelector('[name=icon]:checked')?.value || '').slice(0, 8), cover: Number(f.querySelector('[name=cover]:checked')?.value) || 0, density: f.querySelector('[name=density]:checked')?.value || '', frame: f.querySelector('[name=frame]:checked')?.value === 'none' ? 'none' : ''};
            alsoDefault(dlg, 'look', {...next, cover: 0}); dlg.close();
            await save(p => { p.look = next; }, T('Apparence changée'));
        });
    }
    function openStatusesDialog() {
        let rows = clone(E().statuses);
        const rowHtml = (s, i) => `<div class="enq-st-row" data-i="${i}"><input name="icon" maxlength="8" value="${esc(s.icon || '')}" placeholder="•" aria-label="${esc(T('Icône'))}" class="enq-st-ic"><input name="name" maxlength="60" value="${esc(s.name)}" aria-label="${esc(T('Nom'))}" required><input type="color" name="color" value="${esc(s.color || '#8a8f99')}" aria-label="${esc(T('Couleur'))}"><label class="checkbox-line enq-st-nocol"><input type="checkbox" name="nocolor"${s.color ? '' : ' checked'}> ${esc(T('sans'))}</label><select name="base" aria-label="${esc(T('Compte comme'))}">${BASES.map(([b, l]) => `<option value="${b}"${s.base === b ? ' selected' : ''}>${esc(T('compte comme « {s} »', {s: T(l)}))}</option>`).join('')}</select><span class="enq-st-acts"><button type="button" class="icon-button small" data-st-up="${i}" aria-label="${esc(T('Plus haut'))}">↑</button><button type="button" class="icon-button small" data-st-down="${i}" aria-label="${esc(T('Plus bas'))}">↓</button><button type="button" class="icon-button small" data-st-del="${i}" aria-label="${esc(T('Retirer'))}">×</button></span></div>`;
        const dlg = dialog('enq-st-dlg', T('PISTES'), `🏷 ${T('États des pistes')}`, `<p class="muted">${esc(T('Chaque état devient une colonne de la vue « Colonnes ». « Compte comme » sert à l’avancement et au rapport.'))}</p><div class="enq-st-list"></div><div class="page-actions"><button type="button" class="button small secondary" data-st-add>＋ ${esc(T('Un état'))}</button><button type="button" class="button small secondary" data-st-reset>↺ ${esc(T('Les états de départ'))}</button></div>`, {withDefault: true});
        const list = dlg.querySelector('.enq-st-list');
        const read = () => [...list.querySelectorAll('.enq-st-row')].map((r, i) => ({key: rows[i].key, icon: r.querySelector('[name=icon]').value.trim(), name: r.querySelector('[name=name]').value.trim(), color: r.querySelector('[name=nocolor]').checked ? '' : r.querySelector('[name=color]').value, base: r.querySelector('[name=base]').value}));
        const draw = () => { list.innerHTML = rows.map(rowHtml).join(''); };
        draw();
        dlg.addEventListener('click', ev => {
            const b = ev.target.closest('button'); if (!b) return;
            if (b.dataset.stAdd !== undefined) { rows = read(); rows.push({key: uid('s_'), name: T('Nouvel état'), base: 'to_explore', color: '', icon: ''}); draw(); }
            else if (b.dataset.stReset !== undefined) { rows = clone(DEF_STATUSES); draw(); }
            else if (b.dataset.stDel !== undefined) { rows = read(); if (rows.length > 1) rows.splice(Number(b.dataset.stDel), 1); draw(); }
            else if (b.dataset.stUp !== undefined || b.dataset.stDown !== undefined) { rows = read(); const i = Number(b.dataset.stUp ?? b.dataset.stDown), j = i + (b.dataset.stUp !== undefined ? -1 : 1); if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); }
        });
        list.addEventListener('input', ev => { if (ev.target.name === 'color') { const nc = ev.target.closest('.enq-st-row').querySelector('[name=nocolor]'); nc.checked = false; } });
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const st = read().map(s => ({...s, name: s.name || T('État')}));
            alsoDefault(dlg, 'statuses', st); dlg.close();
            await save(p => { p.statuses = st; }, T('États des pistes changés'));
        });
    }
    function openFieldSelDialog() {
        const e = E();
        const dlg = dialog('enq-fsel-dlg', T('PISTES'), `📋 ${T('Champs des pistes')}`, `<p class="muted">${esc(T('Les champs en plus, montrés sur chaque piste et dans le tableau.'))}</p><div class="enq-check-list">${FIELDS.map(([k, ic, l]) => `<label class="checkbox-line"><input type="checkbox" name="f" value="${k}"${e.fields.includes(k) ? ' checked' : ''}> ${ic} ${esc(T(l))}</label>`).join('')}</div>`, {withDefault: true});
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const on = FKEYS.filter(k => ev.target.querySelector(`[name=f][value="${k}"]`).checked);
            alsoDefault(dlg, 'fields', on); dlg.close();
            await save(p => { p.fields = on; }, T('Champs des pistes changés'));
        });
    }
    /* 🖨 les blocs du rapport : lesquels, dans quel ordre */
    const RPT_EXTRA = ['progress', 'plist']; // 🗂 plist : la liste des pièces, à la fin (heritage-blocs-fisc.js)
    /** l'ordre de la page « à plat » : chaque section, puis ses blocs */
    function flatOrder(e) {
        const L = e.layout, out = [];
        const walk = k => { out.push(k); if (isGroup(k)) L.order.filter(x => L.parent[x] === k).forEach(walk); };
        L.order.filter(k => !L.parent[k]).forEach(walk);
        return out;
    }
    function printChoices(perso, keys) {
        const e = eff(perso), pr = e.print, L = e.layout;
        const offPage = k => [k, ...ancestors(e, k)].some(x => L.hidden.includes(x));
        // les blocs en plus : seulement ceux montrés sur la page (ou déjà choisis pour le rapport)
        const more = MORE.map(m => m[0]).filter(k => !offPage(k) || (pr && Array.isArray(pr.order) && pr.order.includes(k)));
        const all = [...keys, ...RPT_EXTRA, ...more, ...e.custom.map(c => c.id), ...e.groups.map(g => g.id), ...e.fb.map(b => b.id)];
        const flat = flatOrder(e);
        const pageOrder = flat.filter(k => all.includes(k)).concat(all.filter(k => !flat.includes(k)));
        const order0 = pr && Array.isArray(pr.order) ? pr.order.filter(k => all.includes(k)) : pageOrder;
        // un bloc que le rapport ne connaissait pas encore : à sa place de la page (après celui qui le précède)
        const order = order0.slice();
        pageOrder.forEach((k, i) => { if (order.includes(k)) return; const prev = pageOrder.slice(0, i).reverse().find(x => order.includes(x)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); });
        const off = pr && Array.isArray(pr.off) ? pr.off : order.filter(k => offPage(k) || k === 'persons');
        const nums = !!e.pieces || e.custom.some(c => c.kind === 'fisc' && c.st), asked = Array.isArray(pr?.order) && pr.order.includes('plist'); // la liste des pièces : toute seule dès que les numéros servent, sinon à cocher
        return order.filter(k => k !== 'persons').map(k => ({key: k, label: blockLabel(e, k), checked: k === 'plist' && !asked ? nums : !off.includes(k)}));
    }
    const printBlocks = (perso, keys) => printChoices(perso, keys).filter(x => x.checked).map(x => x.key);
    function openPrintBlocksDialog() {
        let rows = printChoices(cur.perso, ['question', 'known', 'documents', 'journal', 'negatives', 'pieces', 'conclusion']);
        const dlg = dialog('enq-pr-dlg', T('RAPPORT'), `🖨 ${T('Blocs du rapport')}`, `<p class="muted">${esc(T('Les blocs imprimés ou exportés, dans cet ordre.'))}</p><ol class="enq-pr-list" data-dnd-off data-ord-off></ol>`);
        const list = dlg.querySelector('.enq-pr-list');
        const read = () => [...list.querySelectorAll('li')].map(li => ({key: li.dataset.k, label: rows.find(r => r.key === li.dataset.k).label, checked: li.querySelector('input').checked}));
        const draw = () => { list.innerHTML = rows.map((r, i) => `<li data-k="${esc(r.key)}"><label class="checkbox-line"><input type="checkbox"${r.checked ? ' checked' : ''}> ${esc(r.label)}</label><span><button type="button" class="icon-button small" data-pr-up="${i}" aria-label="${esc(T('Plus haut'))}">↑</button><button type="button" class="icon-button small" data-pr-down="${i}" aria-label="${esc(T('Plus bas'))}">↓</button></span></li>`).join(''); };
        draw();
        list.addEventListener('click', ev => { const b = ev.target.closest('[data-pr-up],[data-pr-down]'); if (!b) return; rows = read(); const i = Number(b.dataset.prUp ?? b.dataset.prDown), j = i + (b.dataset.prUp !== undefined ? -1 : 1); if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); });
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); rows = read(); dlg.close();
            await save(p => { p.print = {order: rows.map(r => r.key), off: rows.filter(r => !r.checked).map(r => r.key)}; }, T('Blocs du rapport choisis'));
        });
    }
    /** ⭐ ce rangement pour les nouvelles enquêtes (les cadres sans leur contenu) ; ↶ Annuler */
    function asDefault() {
        const e = E(), d = {layout: e.layout, groups: e.groups, cadres: e.cadres, fb: e.fb.map(b => (b.type === 'photo' ? {...b, inquiry: 0} : b)), custom: e.custom.map(custSkeleton), statuses: e.statuses, fields: e.fields, buttonsOff: e.buttonsOff, head: e.head, look: {...e.look, cover: 0}};
        const act = () => lsSet(KEY, clone(d));
        if (A().undoLocalChange) A().undoLocalChange(T('Les nouvelles enquêtes auront cette page'), [KEY], act, () => cur.ctx?.reload?.());
        else { act(); toast(T('Les nouvelles enquêtes auront cette page')); }
    }
    async function resetLayout() {
        await save(p => { ['layout', 'custom', 'groups', 'fb', 'cadres', 'statuses', 'fields', 'buttonsOff', 'head', 'look', 'print'].forEach(k => { delete p[k]; }); p.layout = {order: [...BKEYS], hidden: OFF0.slice(), widths: {}, folded: [], parent: {}, added: [], v: LAYOUT_V}; }, T('Page remise comme au départ'));
    }
    /** 🙈 les blocs en plus que la personne n'a pas ajoutés elle-même (« ＋ Ajouter un bloc ») : cachés d'un coup ; ↶ Annuler */
    const unadded = e => OFF0.filter(k => e.layout.order.includes(k) && !e.layout.hidden.includes(k) && !e.layout.added.includes(k));
    async function hideUnadded() {
        const n = unadded(E()).length;
        if (!n) { toast(T('Aucun bloc à masquer : ceux qui restent, tu les as ajoutés.')); return; }
        await save(p => { const L = own(p, 'layout'); unadded({layout: L}).forEach(k => { if (!L.hidden.includes(k)) L.hidden.push(k); }); }, T('{n} bloc(s) masqué(s) : ceux que tu n’avais pas ajoutés', {n}));
    }
    /** ↺ la disposition de départ des blocs de l'app (ordre, cachés, largeurs, plis) ; tes cadres, sections et blocs à toi restent ; ↶ Annuler */
    async function resetDisposition() {
        await save(p => {
            const L = own(p, 'layout'), mine = L.order.filter(k => !BKEYS.includes(k)), drop = o => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => !BKEYS.includes(k)));
            L.order = [...BKEYS, ...mine]; L.hidden = [...OFF0, ...L.hidden.filter(k => !BKEYS.includes(k))]; L.widths = drop(L.widths); L.parent = drop(L.parent);
            L.folded = L.folded.filter(k => !BKEYS.includes(k)); L.added = [];
        }, T('Disposition de départ remise (tes blocs à toi restent)'));
    }
    /* 🗂 mes modèles */
    const models = () => (ext.enqModeles ? ext.enqModeles.mine() /* 🗂 enquete-modeles : rangés dans la généalogie */ : (Array.isArray(lsGet(MKEY, [])) ? lsGet(MKEY, []) : [])).filter(m => m && m.id && m.name);
    function openSaveModelDialog() {
        const e = E(), inv = cur.ctx?.inv || {}, items = cur.data?.items || [];
        const dlg = dialog('enq-model-dlg', T('MODÈLES D’ENQUÊTE'), `🗂 ${T('Enregistrer comme modèle')}`, `<div class="form-grid"><label class="span-2">${esc(T('Nom du modèle'))}<input name="name" maxlength="80" required value="${esc(inv.title || '')}"></label><label>${esc(T('Icône'))}<input name="icon" maxlength="8" value="${esc(e.look.icon || '🧩')}"></label></div><div class="enq-check-list"><label class="checkbox-line"><input type="checkbox" checked disabled> ${esc(T('Les blocs, les cadres à toi, les états et les champs des pistes, les boutons, l’apparence'))}</label><label class="checkbox-line"><input type="checkbox" name="question"${inv.question ? ' checked' : ''}> ${esc(T('La question'))}</label><label class="checkbox-line"><input type="checkbox" name="items"${items.length ? ' checked' : ''}> ${esc(T('Les pistes ({n}), sans leurs notes', {n: items.length}))}</label><label class="checkbox-line"><input type="checkbox" name="content"> ${esc(T('Le contenu des cadres à toi et des blocs à remplir (courriers, questions, liens, post-it, pour et contre)'))}</label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, name = f.name.value.trim();
            if (!name) { toast(T('Donne un nom au modèle.'), 'error'); return; }
            const m = {id: uid('m_'), name: name.slice(0, 80), icon: f.icon.value.trim().slice(0, 8) || '🧩', question: f.question.checked ? String(inv.question || '') : '',
                items: f.items.checked ? items.map(it => [it.kind, it.title, ['to_explore_priority', 'to_explore'].includes(it.status) ? it.status : 'to_explore', it.url || '']) : [],
                perso: {layout: e.layout, groups: e.groups, cadres: e.cadres, fb: e.fb.map(b => (b.type === 'photo' ? {...b, inquiry: 0} : b)), ...(f.content.checked && Object.keys(e.bx).length ? {bx: clone(e.bx)} : {}), custom: e.custom.map(c => (f.content.checked && c.kind !== 'priv' ? clone(c) : custSkeleton(c))), /* 🔐 un bloc privé : jamais son contenu dans un modèle */ statuses: e.statuses, fields: e.fields, buttonsOff: e.buttonsOff, head: e.head, look: {...e.look, cover: 0}}};
            dlg.close();
            if (ext.enqModeles) { ext.enqModeles.saveMine({...m, id: ''}).catch(er => toast(er.message, 'error')); return; } // 🗂 enquete-modeles : dans la généalogie
            const act = () => lsSet(MKEY, [...models(), m]);
            if (A().undoLocalChange) A().undoLocalChange(T('Modèle « {n} » enregistré : « 🗂 Depuis un modèle… »', {n: m.name}), [MKEY], act); else { act(); toast(T('Modèle « {n} » enregistré', {n: m.name})); }
        });
    }
    const modelTemplates = () => models().map(m => ({key: 'm:' + m.id, model: m.id, icon: m.icon || '🧩', name: m.name, hint: [T('mon modèle'), m.items?.length ? T('{n} pistes préparées', {n: m.items.length}) : '', T('{n} blocs', {n: eff(m.perso).layout.order.filter(k => !eff(m.perso).layout.hidden.includes(k)).length})].filter(Boolean).join(' · '), title: '', question: m.question || '', known: '', items: Array.isArray(m.items) ? m.items : [], perso: m.perso || {}}));
    async function renameModel(id) {
        if (ext.enqModeles) return ext.enqModeles.renameMine(id); // 🗂 enquete-modeles
        const m = models().find(x => x.id === id); if (!m) return;
        const name = A().askText ? await A().askText({title: T('Renommer le modèle'), label: T('Nom du modèle'), value: m.name}) : window.prompt(T('Nom du modèle'), m.name);
        const n = String(name ?? '').trim(); if (!n || n === m.name) return;
        const act = () => lsSet(MKEY, models().map(x => (x.id === id ? {...x, name: n.slice(0, 80)} : x)));
        if (A().undoLocalChange) A().undoLocalChange(T('Modèle renommé'), [MKEY], act); else act();
    }
    function deleteModel(id, after) {
        if (ext.enqModeles) return ext.enqModeles.deleteMine(id, after); // 🗂 enquete-modeles
        const m = models().find(x => x.id === id); if (!m) return;
        const act = () => lsSet(MKEY, models().filter(x => x.id !== id));
        if (A().undoLocalChange) A().undoLocalChange(T('Modèle « {n} » supprimé', {n: m.name}), [MKEY], act, () => after?.()); else act();
    }

    /* ═════════ les gestes sur la page ═════════ */
    function bind(page, ctx) {
        const id = cur.id, ro = kiosk(), e = () => E();
        try { X2()?.bind?.(page, ctx, host2()); } catch (error) { console.error(error); }
        XP().forEach(x => { try { x.bind?.(page, ctx); } catch (error) { console.error(error); } });
        try { X3()?.bind?.(page, H3()); } catch (error) { console.error(error); }
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button, [data-enq-org]'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            if (d.enqCote !== undefined) { ev.preventDefault(); ev.stopPropagation(); return coteMenu(t); }
            if (d.enqPlace) { const s = A().state; s.listType = 'places'; return A().setModule?.('listes'); }
            if (d.enqDocf !== undefined) { cur.docFilter = d.enqDocf; const blk = page.querySelector('[data-enq-sum="documents"] .enq-sum-body'); if (blk) { blk.innerHTML = docsHtml(e(), ctx.inv.documents, ro); resolveCotes(blk); } return; }
            if (d.enqJview) { setPref('pistesView', d.enqJview); return ctx.reload(); }
            if (d.enqTsort) { const s = cur.tsort || {k: 'created', dir: 1}; cur.tsort = {k: d.enqTsort, dir: s.k === d.enqTsort ? -s.dir : 1}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); resolveCotes(jb); return; }
            if (d.enqFilters !== undefined) return filtersMenu(t, page, ctx);
            if (d.enqPp) { ev.preventDefault(); return A().openPersonById ? A().openPersonById(Number(d.enqPp)) : (A().state.currentPersonId = Number(d.enqPp), A().setModule?.('personnes')); }
            if (d.enqGal !== undefined) { const imgs = galleryImgs(ctx.data); if (imgs.length && A().openLightbox) A().openLightbox(imgs.map(m => ({...m})), Number(d.enqGal), kiosk()); return; }
            if (d.enqAct) { if (ext.openActTranscriber) return ext.openActTranscriber({id: Number(d.enqAct), onSaved: () => {}, onClose: () => {}}); return toast(T('L’Atelier de transcription n’est pas chargé.'), 'error'); }
            if (d.enqNeed) { const el = page.querySelector(`[data-enq-piste="${CSS.escape(d.enqNeed)}"], [data-enq-kcard="${CSS.escape(d.enqNeed)}"]`); if (el) { el.scrollIntoView({block: 'center', behavior: 'smooth'}); el.classList.add('enq-flash'); setTimeout(() => el.classList.remove('enq-flash'), 1600); } return; }
            if (d.enqDnaOpen !== undefined) { A().state.adnTab = 'matches'; return A().setModule?.('adn'); }
            if (d.enqEpOpen) return ext.enquetePhoto?.open ? ext.enquetePhoto.open(Number(d.enqEpOpen)) : toast(T('L’enquête photo n’est pas chargée.'), 'error');
            if (d.enqOucOpen !== undefined) { const pid = Number(ctx.inv.person_id); return ext.ouChercher?.openPerson ? ext.ouChercher.openPerson(pid) : null; }
            if (ro) return;
            const menuBtn = k => page.querySelector(`[data-enq-bmenu="${CSS.escape(k)}"]`) || t; // un choix d'un menu ⋯ : la suite s'accroche à son ⋯
            if (d.enqWmenu) return widthMenu(t, page, e(), d.enqWmenu);
            if (d.enqBmenu) return blockMenu(t, page, e(), d.enqBmenu);
            if (d.enqOrgmore !== undefined) return orgMore(t, page);
            if (d.enqGcadre) return cadreSection(d.enqGcadre, menuBtn(d.enqGcadre));
            if (d.enqFbedit) { const b = E().fb.find(x => x.id === d.enqFbedit); return b ? fbEdit(b) : null; }
            if (d.enqEpAttach) return epAttachDialog(d.enqEpAttach);
            if (d.enqEpNew) return epNewDialog(d.enqEpNew);
            if (d.enqEpDetach) return epDetach(d.enqEpDetach);
            if (d.enqEpShow) { const [fid, qid] = d.enqEpShow.split(':'); return epAttach(fid, Number(qid)); }
            if (d.enqGnew !== undefined) return openGroupDialog(null);
            if (d.enqCadre) return cadreEdit(d.enqCadre, t);
            if (d.enqCadreall !== undefined) return cadreAll(t);
            if (d.enqGframe) { const k = d.enqGframe, g = E().groups.find(x => x.id === k); if (!g) return; return save(p => { const x = own(p, 'groups').find(y => y.id === k); if (!x) return; if (x.frame) delete x.frame; else x.frame = true; }, g.frame ? T('Section « {t} » sans cadre autour', {t: g.title}) : T('Section « {t} » encadrée', {t: g.title})); }
            if (d.enqGedit) return openGroupDialog(d.enqGedit);
            if (d.enqGdel) return deleteGroup(d.enqGdel);
            if (d.enqGadd) return openLibrary(d.enqGadd);
            if (d.enqBmove) return moveMenu(d.enqFired ? menuBtn(d.enqBmove) : t, d.enqBmove);
            if (d.enqTreeFind) { const title = d.title || T('Trouver un ancêtre'); return addPiste({kind: 'lead', title, url: ''}); }
            if (d.enqPreuve !== undefined) return ext.preuve?.chooseQuestion?.(Number(ctx.inv.person_id));
            if (d.enqPcolor) { const c = d.enqPcolor; return saveBx('postit', v => ({...obj(v), color: c}), T('Couleur du post-it changée')); }
            if (d.enqPostitEdit !== undefined) { const host = page.querySelector('[data-enq-xb="postit"] [data-enq-postit]'); const pv = obj(E().bx.postit); return openEditor(host, {value: pv.text || '', rich: false, from: '[data-enq-postit-edit]', max: 2000, hint: T('Une note courte'), label: T('Post-it'), save: v => saveBx('postit', x => ({...obj(x), text: v.slice(0, 2000)}), T('Post-it enregistré'))}); }
            if (d.enqBxDel) { const [k, iid] = d.enqBxDel.split(':'); const lab = {letters: T('Courrier retiré'), family_q: T('Question retirée'), links: T('Lien retiré'), proscons: T('Hypothèse retirée')}[k] || T('Ligne retirée'); return saveBx(k, v => arr(v).filter(x => String(x.id) !== iid), lab); }
            if (d.enqPcDel) { const [hid, iid] = d.enqPcDel.split(':'); return saveBx('proscons', v => arr(v).map(h => (String(h.id) === hid ? {...h, items: arr(h.items).filter(x => String(x.id) !== iid)} : h)), T('Indice retiré')); }
            if (d.enqOrg !== undefined) { t.closest('details')?.removeAttribute('open'); if (editing.has(id)) editing.delete(id); else editing.add(id); return ctx.reload(); }
            if (d.enqAdd !== undefined) return openLibrary();
            if (d.enqButtons !== undefined) return openButtonsDialog();
            if (d.enqLook !== undefined) return openLookDialog();
            if (d.enqStatuses !== undefined) return openStatusesDialog();
            if (d.enqFieldsel !== undefined) return openFieldSelDialog();
            if (d.enqPrintBlocks !== undefined) { t.closest('details')?.removeAttribute('open'); return openPrintBlocksDialog(); }
            if (d.enqAsdefault !== undefined) return asDefault();
            if (d.enqSavemodel !== undefined) return openSaveModelDialog();
            if (d.enqReset !== undefined) return resetLayout();
            if (d.enqHideunadded !== undefined) return hideUnadded();
            if (d.enqResetdisp !== undefined) return resetDisposition();
            if (d.enqBup || d.enqBdown) { const k = d.enqBup || d.enqBdown, up = !!d.enqBup; return save(p => { const L = own(p, 'layout'), box = x => obj(L.parent)[x] || '', vis = L.order.filter(x => !L.hidden.includes(x) && box(x) === box(k)); const i = vis.indexOf(k), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= vis.length) return; const other = vis[j], a = L.order.indexOf(k), b = L.order.indexOf(other); [L.order[a], L.order[b]] = [L.order[b], L.order[a]]; }, T('Bloc « {b} » déplacé', {b: blockLabel(e(), k)})); }
            if (d.enqBw) { const [k, w] = d.enqBw.split(':'); return save(p => { own(p, 'layout').widths[k] = w; }, T('Largeur de « {b} » : {w}', {b: blockLabel(e(), k), w: WIDTHS.find(x => x[0] === w)?.[1] || w})); }
            if (d.enqBhide) { const k = d.enqBhide; if (e().custom.find(c => c.id === k)?.keep) return toast(T('Ce bloc ne peut pas être retiré.')); return save(p => { const L = own(p, 'layout'); if (!L.hidden.includes(k)) L.hidden.push(k); L.added = L.added.filter(x => x !== k); }, T('Bloc « {b} » caché : « ＋ Ajouter un bloc » pour le remettre', {b: blockLabel(e(), k)})); }
            if (d.enqBfold) { const k = d.enqBfold; return save(p => { const L = own(p, 'layout'); L.folded = L.folded.includes(k) ? L.folded.filter(x => x !== k) : [...L.folded, k]; }, '', {quiet: true}); }
            if (d.enqCedit) return openCustomDialog(d.enqCedit);
            if (d.enqFold) { const k = d.enqFold, c = custIn(e().custom, k); if (!c) return; const on = !c.fold, m = MORE.find(x => x[0] === FOLD[c.kind]); return save(p => { const x = custOf(p, k); if (x) x.fold = on; }, T(on ? '« {b} » montré dans ce bloc' : '« {b} » retiré de ce bloc', {b: m ? T(m[2]) : ''})); } // ⇄
            if (d.enqText) { const f = d.enqText, host = t.closest('.enq-sum')?.querySelector('.enq-sum-body'); return openEditor(host, {value: ctx.inv[f] || '', rich: f === 'known_facts', from: `[data-enq-text="${f}"]`, label: f, save: v => saveText(f, v)}); }
            if (d.enqCtext) { const k = d.enqCtext, c = custIn(e().custom, k), host = page.querySelector(`[data-enq-cbody="${CSS.escape(k)}"]`); return openEditor(host, {value: c?.text || '', rich: true, from: `[data-enq-ctext="${k}"]`, label: c?.title || '', save: v => save(p => { const x = custOf(p, k); if (x) x.text = v.slice(0, 60000); }, T('Cadre « {t} » enregistré', {t: c?.title || ''}))}); }
            if (d.enqCiDel !== undefined) { const k = t.closest('[data-enq-cbody]').dataset.enqCbody, i = Number(d.enqCiDel); return save(p => { const x = custOf(p, k); if (x && Array.isArray(x.items)) x.items.splice(i, 1); }, T('Ligne retirée')); }
            if (d.enqDocPiste) { const line = docLines(ctx.inv.documents).find(l => hash(l) === d.enqDocPiste); if (!line) return; const u = cleanUrl(docUrl(line)); return addPiste({kind: u ? 'link' : 'document', title: docTitle(line), url: u, cote: cotesIn(line)[0] || '', docKey: d.enqDocPiste}); }
            if (d.enqDocSource) return docToSource(d.enqDocSource);
            if (d.enqFields) { const it = (ctx.data.items || []).find(x => Number(x.id) === Number(d.enqFields)); if (it) openFieldsDialog(id, it, ctx.reload); return; }
        });
        page.addEventListener('change', async ev => {
            const t = ev.target;
            if (t.matches('[data-enq-doc-state]') && !ro) { const k = t.dataset.enqDocState, v = t.value; const li = t.closest('[data-enq-doc]'); if (li) { li.className = `enq-doc is-${v}`; li.dataset.state = v; } return save(p => { p.docs = obj(p.docs); p.docs[k] = {...obj(p.docs[k]), s: v}; }, T('Document : {s}', {s: T(DOC_STATES.find(x => x[0] === v)?.[2] || v)}), {redraw: false}).then(() => repaintProgress(page, ctx)); }
            if (t.matches('[data-enq-ci-done]') && !ro) { const k = t.closest('[data-enq-cbody]').dataset.enqCbody, i = Number(t.dataset.enqCiDone), on = t.checked; t.closest('li')?.classList.toggle('is-done', on); return save(p => { const x = custOf(p, k); if (x?.items?.[i]) x.items[i].done = on; }, '', {quiet: true, redraw: false}); }
            if (t.matches('[data-enq-fq-done]') && !ro) { const iid = t.dataset.enqFqDone, on = t.checked; t.closest('li')?.classList.toggle('is-done', on); return saveBx('family_q', v => arr(v).map(x => (String(x.id) === iid ? {...x, done: on} : x)), '', {quiet: true, redraw: false}); }
            if (t.matches('[data-enq-lt-state]') && !ro) { const iid = t.dataset.enqLtState, v0 = t.value; return saveBx('letters', v => arr(v).map(x => (String(x.id) === iid ? {...x, state: v0} : x)), T('Courrier : {s}', {s: T(LETTER_STATES.find(x => x[0] === v0)?.[2] || v0)})); }
            if (t.matches('[data-enq-pc-cert]') && !ro) { const hid = t.dataset.enqPcCert, v0 = t.value; return saveBx('proscons', v => arr(v).map(h => (String(h.id) === hid ? {...h, cert: v0} : h)), T('Hypothèse : {s}', {s: T(CERT()[v0]?.[0] || v0)})); }
            if (t.matches('[data-enq-jst]')) { cur.filter = {...(cur.filter || {}), st: t.value}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); applyListFilter(jb, e(), ctx.data); resolveCotes(jb); }
        });
        page.addEventListener('input', ev => {
            const t = ev.target; if (!t.matches('[data-enq-jq]')) return;
            clearTimeout(t._t); t._t = setTimeout(() => { cur.filter = {...(cur.filter || {}), q: t.value.trim()}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); applyListFilter(jb, e(), ctx.data); }, 150);
        });
        page.addEventListener('picker-change', ev => { const f = ev.target.closest?.('form[data-enq-bx-add]'); if (f) { const it = ev.detail?.item; f._pick = it && it.id ? {id: Number(it.id), name: it.title || it.name || ''} : null; } });
        page.addEventListener('submit', ev => {
            const bf = ev.target.closest('[data-enq-bx-add], [data-enq-pc-add]');
            if (bf) { ev.preventDefault(); if (!ro) submitBx(bf); return; }
            const f = ev.target.closest('[data-enq-ci-add]'); if (!f || ro) return; ev.preventDefault();
            const k = f.closest('[data-enq-cbody]').dataset.enqCbody, txt = f.t.value.trim(), amount = f.amount ? f.amount.value.trim() : '';
            if (!txt) return;
            save(p => { const x = custOf(p, k); if (!x) return; x.items = Array.isArray(x.items) ? x.items : []; x.items.push(amount ? {t: txt.slice(0, 300), amount: amount.slice(0, 20)} : {t: txt.slice(0, 300)}); }, T('Ligne ajoutée'));
        });
        if (ro) return;
        /* glisser un bloc (en rangeant) */
        const grid = page.querySelector('[data-enq-grid]'); if (!grid) return;
        let dragged = null;
        grid.addEventListener('pointerdown', ev => { const g = ev.target.closest('.enq-grip'); const b = g?.closest('.enq-blk'); if (b && page.classList.contains('enq-editing')) b.draggable = true; });
        grid.addEventListener('pointerup', () => { if (!dragged) grid.querySelectorAll('.enq-blk[draggable="true"]').forEach(b => { b.draggable = false; }); });
        grid.addEventListener('dragstart', ev => { const b = ev.target.closest?.('.enq-blk[draggable="true"]'); if (!b) return; dragged = b; b.classList.add('is-dragging'); ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/enq-blk', b.dataset.enqBlk); } catch (_) {} });
        const top = el => { while (el && el.parentElement !== grid) el = el.parentElement?.closest('.enq-blk'); return el; };
        grid.addEventListener('dragover', ev => {
            if (!dragged) return; ev.preventDefault();
            const isG = dragged.classList.contains('enq-group'), over0 = ev.target.closest('.enq-blk'), gbody = ev.target.closest('.enq-gbody');
            // au-dessus du cadre d'une section (pas d'un de ses blocs) : le bloc y entre
            if (!isG && gbody && over0 && over0.classList.contains('enq-group') && over0.contains(gbody)) { if (dragged.parentElement !== gbody) gbody.appendChild(dragged); return; }
            const over = isG ? top(over0) : over0;
            if (!over || over === dragged || dragged.contains(over)) return;
            const r = over.getBoundingClientRect(); const after = (ev.clientY - r.top) > r.height / 2 || (ev.clientX - r.left) > r.width * 0.66; over[after ? 'after' : 'before'](dragged);
        });
        grid.addEventListener('dragend', () => {
            if (!dragged) return; dragged.classList.remove('is-dragging'); dragged.draggable = false; const k = dragged.dataset.enqBlk; dragged = null;
            const seen = [], parent = {};
            const walk = (b, g) => { const k = b.dataset.enqBlk; seen.push(k); if (g) parent[k] = g; if (b.classList.contains('enq-group')) b.querySelectorAll(':scope > .enq-gbody > .enq-blk').forEach(c => walk(c, k)); };
            grid.querySelectorAll(':scope > .enq-blk').forEach(b => walk(b, ''));
            save(p => { const L = own(p, 'layout'); const old = obj(L.parent); L.order = [...seen, ...L.order.filter(x => !seen.includes(x))]; L.parent = {...Object.fromEntries(Object.entries(old).filter(([x]) => !seen.includes(x))), ...parent}; }, T('Bloc « {b} » déplacé', {b: blockLabel(e(), k)}));
        });
    }
    /** ＋ une ligne d'un bloc à remplir (courriers, questions, liens, hypothèses, indices) */
    function submitBx(f) {
        const v = n => (f.elements[n] ? String(f.elements[n].value || '').trim() : '');
        const fail = (n, m) => { const el = f.elements[n]; if (UI().fail && el) UI().fail(el, m); else toast(m, 'error'); };
        const kind = f.dataset.enqBxAdd;
        if (f.dataset.enqPcAdd) {
            const hid = f.dataset.enqPcAdd, t = v('t'); if (!t) return fail('t', T('Écris l’indice.'));
            const it = {id: uid('i'), t: t.slice(0, 300), side: v('side') === 'against' ? 'against' : 'for', ev: EVID.some(x => x[0] === v('ev')) ? v('ev') : 'direct', q: QUAL.some(x => x[0] === v('q')) ? v('q') : 'original'};
            return saveBx('proscons', l => arr(l).map(h => (String(h.id) === hid ? {...h, items: [...arr(h.items), it]} : h)), it.side === 'for' ? T('Indice pour ajouté') : T('Indice contre ajouté'));
        }
        if (kind === 'letters') {
            const who = v('who'), subject = v('subject'); if (!who && !subject) return fail('who', T('Écris à qui, ou l’objet du courrier.'));
            const x = {id: uid('l'), dir: v('dir') === 'in' ? 'in' : 'out', date: /^\d{4}-\d{2}-\d{2}$/.test(v('date')) ? v('date') : today(), who: who.slice(0, 120), subject: subject.slice(0, 200), state: v('dir') === 'in' ? 'answered' : 'waiting', due: /^\d{4}-\d{2}-\d{2}$/.test(v('due')) ? v('due') : ''};
            return saveBx('letters', l => [...arr(l), x], T('Courrier ajouté'));
        }
        if (kind === 'family_q') {
            const t = v('t'); if (!t) return fail('t', T('Écris la question.'));
            const pk = f._pick || null;
            return saveBx('family_q', l => [...arr(l), {id: uid('q'), t: t.slice(0, 300), who: (v('who') || pk?.name || '').slice(0, 120), pid: pk?.id || 0, done: false}], T('Question ajoutée'));
        }
        if (kind === 'links') {
            const url = v('url'); if (!/^https?:\/\/[^\s]+$/i.test(url)) return fail('url', T('Une adresse qui commence par http:// ou https://'));
            const clean = cleanUrl(url);
            return saveBx('links', l => [...arr(l), {id: uid('u'), title: (v('title') || UI().siteName?.(clean) || clean).slice(0, 120), url: clean.slice(0, 1000)}], T('Lien ajouté'));
        }
        if (kind === 'proscons') {
            const h = v('h'); if (!h) return fail('h', T('Écris l’hypothèse.'));
            return saveBx('proscons', l => [...arr(l), {id: uid('h'), h: h.slice(0, 200), cert: 'tocheck', items: []}], T('Hypothèse ajoutée'));
        }
    }
    function repaintProgress(page, ctx) {
        const box = page.querySelector('[data-enq-blk="progress"] .enq-prog'); if (!box) return;
        box.outerHTML = progressHtml(E(), ctx.data.items || [], ctx.inv.documents, ctx.ex?.elapsed || 0);
        const docs = page.querySelector('[data-enq-sum="documents"] .enq-sum-body'); if (docs && docs.querySelector('.enq-doc-filter')) { docs.innerHTML = docsHtml(E(), ctx.inv.documents, kiosk()); resolveCotes(docs); }
    }
    function filtersMenu(btn, page, ctx) {
        const e = E(), f = cur.filter || {}, items = e.filters.map((x, i) => ({icon: '🔖', label: x.name, run: () => { cur.filter = {q: x.q || '', st: x.st || ''}; ctx.reload(); }}));
        if (!kiosk()) {
            if (f.q || f.st) items.push('-', {icon: '💾', label: T('Garder ce filtre…'), run: async () => { const name = A().askText ? await A().askText({title: T('Garder ce filtre'), label: T('Nom du filtre'), value: f.q || T(e.statuses.find(s => s.key === f.st)?.name || '')}) : window.prompt(T('Nom du filtre'), f.q || ''); const n = String(name ?? '').trim(); if (!n) return; save(p => { p.filters = Array.isArray(p.filters) ? p.filters : []; p.filters.push({name: n.slice(0, 60), q: f.q || '', st: f.st || ''}); }, T('Filtre « {n} » gardé', {n})); }});
            if (e.filters.length) items.push('-', ...e.filters.map((x, i) => ({icon: '🗑', label: T('Retirer « {n} »', {n: x.name}), danger: true, run: () => save(p => { p.filters.splice(i, 1); }, T('Filtre « {n} » retiré', {n: x.name}))})));
        }
        if (f.q || f.st) items.push('-', {icon: '✕', label: T('Tout montrer'), run: () => { cur.filter = {}; ctx.reload(); }});
        if (!items.length) items.push({icon: 'ℹ️', label: T('Choisis un état ou écris un mot, puis « Garder ce filtre… »'), run: () => {}});
        UI().menuAt?.(btn, items, {title: T('Mes filtres')});
    }

    /* ═════════ le rapport (app-enquetes.js reportHtml) ═════════ */
    const reportText = t => rich(t, {plain: true});
    function reportDocs(text, perso) {
        const e = eff(perso);
        return `<ul>${docLines(text).map(l => { const s = DOC_STATES.find(x => x[0] === (docState(e, l).s || 'todo')); return `<li>${rich(l, {plain: true}).replace(/^<div class="enq-rt"><p>|<\/p><\/div>$/g, '')} <small>(${esc(T(s[2]))})</small></li>`; }).join('')}</ul>`;
    }
    const statusWord = (perso, it) => { const e = eff(perso); if (isDefaultStatuses(e.statuses)) return ''; const s = statusOf(e, it); return s ? T(s.name) : ''; };
    function reportBlock(perso, key, {d, ex, auto} = {}) {
        const e = eff(perso);
        if (key === 'progress') return `<h2>${esc(T('Avancement'))}</h2>${progressHtml(e, d.items || [], d.investigation?.documents, ex?.elapsed || 0, true)}`;
        const g = e.groups.find(x => x.id === key);
        if (g) return `<div class="enq-rpt-sect">${g.eyebrow ? `<small>${esc(g.eyebrow)}</small>` : ''}<h1>${esc(g.icon || '')} ${esc(g.title)}</h1></div>`;
        const fbb = e.fb.find(x => x.id === key);
        if (fbb) { if (fbb.type === 'divider') return `<h2>${esc(fbTitle(fbb))}</h2>`; const body = fbBody(fbb, e, {plain: true, ro: true}, auto || {}); return `<h2>${esc(fbKind(fbb.type)[1])} ${esc(fbTitle(fbb))}</h2>${body.replace(/<form[\s\S]*?<\/form>/g, '').replace(/<button\b[^>]*>/g, '<span>').replace(/<\/button>/g, '</span>').replace(/<iframe[\s\S]*?<\/iframe>/g, '')}`; }
        const m = MORE.find(x => x[0] === key);
        if (m) { const body = moreBody(key, e, {data: d, inv: d.investigation}, {plain: true, ro: true}, auto || {}); return `<h2>${esc(m[1])} ${esc(T(m[2]))}</h2>${body.replace(/<form[\s\S]*?<\/form>/g, '')}`; }
        const c = custIn(e.custom, key); if (!c) return '';
        if (isX3(c)) return X3().report(c, H3());
        const b = customReport(c);
        return b ? `<h2>${esc(c.icon || '')} ${esc(c.title)}</h2>${b}` : '';
    }
    /** le contenu d'un cadre texte, liste ou budget pour le rapport ('' : vide) */
    function customReport(c) {
        if (c.kind === 'text') return c.text ? reportText(c.text) : '';
        const items = Array.isArray(c.items) ? c.items : []; if (!items.length) return '';
        const total = items.reduce((s, x) => s + num(x.amount), 0);
        return `<ul>${items.map(x => `<li>${c.kind === 'budget' ? '' : x.done ? '☑ ' : '☐ '}${esc(x.t)}${c.kind === 'budget' ? ` — ${esc(money(num(x.amount)))}` : ''}</li>`).join('')}</ul>${c.kind === 'budget' ? `<p><b>${esc(T('Total'))} : ${esc(money(total))}</b></p>` : ''}`;
    }
    const reportCss = '.enq-rt p{margin:3pt 0}.enq-rt ul,.enq-rt ol{margin:3pt 0 3pt 16pt;padding:0}.enq-prog-nums{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6pt 14pt}'
        + '.enq-rpt-sect{margin:18pt 0 2pt;border-bottom:2px solid #333}.enq-rpt-sect h1{font-size:16pt;margin:0}.enq-rpt-sect small{letter-spacing:.08em;color:#666}'
        + '.enq-tree-row{display:flex;gap:6pt;margin:3pt 0}.enq-tree-c{flex:1;border:1px solid #bbb;padding:3pt;font-size:9pt;display:grid}.enq-tree-c span{display:grid}.enq-kv dt{font-weight:bold;float:left;clear:left;width:28mm}.enq-kv dd{margin:0 0 3pt 30mm}'
        + '.enq-life,.enq-xlist,.enq-dl,.enq-letters,.enq-clist,.enq-time{margin:3pt 0 3pt 14pt;padding:0}.enq-life-gap{color:#a00}.enq-dl .is-late{color:#a00}.enq-postit{border:1px solid #bbb;background:#fff7b0;padding:6pt}'
        + '.enq-pc{border:1px solid #bbb;padding:4pt 6pt;margin:4pt 0}.enq-pc-cols{display:flex;gap:10pt}.enq-pc-col{flex:1}.enq-pc-col h4{margin:2pt 0}.enq-gal{display:flex;flex-wrap:wrap;gap:6pt}.enq-gal figure{margin:0;width:40mm;font-size:8pt}.enq-gal img{width:40mm;height:30mm;object-fit:cover}.enq-time-bar{display:none}.enq-map-legend{margin:0 0 0 14pt;padding:0}'
        + '';

    ext.enqPerso = {prepare, paint, linkHtml, kanbanCols, colOfItem: it => colOfItem(it), setItemCol, itemMenu, rich, cleanUrl, cotesIn, printChoices, printBlocks, reportText, reportDocs, reportBlock, reportPrep, reportWrap, get reportCss() { return reportCss + (X3()?.reportCss || ''); }, reportFor, pieceText, pieceBadge, statusWord, MORE, BUILTIN, flatOrder,
        modelTemplates, renameModel, deleteModel, models, eff, defaults, KEY, MKEY,
        /** 🧱 ce que les Fiches empruntent pour leurs blocs riches (heritage-fiches.js, hôte « fiche » de heritage-blocs-communs.js) */
        hostKit: () => ({linkHtml, cleanUrl, rich, dialog, pinsMap, get, post, toast, fail: (el, m) => (UI().fail && el ? UI().fail(el, m) : toast(m, 'error')),
            oldBody: (c, o) => (o.plain ? customReport(c) || '<p>—</p>' : customBody(c, o.ro)), oldReport: c => customReport(c) || '<p>—</p>'})};
})();
