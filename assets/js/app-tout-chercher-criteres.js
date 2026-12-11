/* LCNDA — 🔎 Tout chercher : le volet « ＋ Ajouter un critère » (maquette-tout-chercher-complet.html, cartes au trait noir, ombre bleue).
 *  15 onglets ; dans chacun des cartes (barre de titre noire, lignes « étiquette | réglage », pastilles à cocher qui passent en bleu).
 *  Chaque critère rempli s'écrit dans la barre (« métier:meunier ») et devient une étiquette ✕ ; écrire dans la barre remplit le volet :
 *  la barre est la seule vérité (le serveur lit les deux : lib/tout_chercher.php, tc_full_options).
 *  Ce que le serveur ne sait pas encore faire reste visible, grisé, « bientôt » (la raison en bulle) : jamais de faux résultats.
 *  🔎 « Chercher un critère », « Tout replier », « ↶ Tout effacer » (↶ Annuler), « 💾 Enregistrer ces critères » (genealogie-tout-chercher : crit,
 *  aussi dans les « 💾 Réglages enregistrés »).
 *  ⋯ Réorganiser : les onglets, les cartes d'un onglet, les lignes d'une carte — LA fenêtre commune (UI.menus.open : glisser ⠿, ↑ / ↓,
 *  Affiché / Masqué, ↺, ↶ Annuler), gardée dans « genealogie-menus » (clés tc:tabs, tc:cards:…, tc:card:…) ; « ↶ Réinitialiser » remet tout.
 *  API : LCNDA_EXT.tcCrit = {html(ctx), bind(box, ctx) (une fois), mount(box, ctx) (après chaque dessin), TABS, CARDS, SOON}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const B = () => ext.tcBar;
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    /* ═════ les onglets et leurs cartes ═════ */
    const TABS = [['main', '⭐', 'Principal', ['parts', 'read', 'who', 'when', 'place']], ['people', '👤', 'Personnes', ['ident', 'who']], ['family', '👪', 'Famille', ['family', 'ages']],
        ['dates', '📅', 'Dates', ['when', 'ages']], ['places', '📍', 'Lieux', ['place']], ['acts', '📜', 'Actes et sources', ['acts']], ['docs', '🖼', 'Documents', ['docs']],
        ['jobs', '⚒', 'Métiers et vie', ['jobs']], ['mil', '⚔', 'Militaire', ['mil']], ['goods', '💰', 'Biens', ['goods']], ['dna', '🧬', 'ADN', ['dna']],
        ['ctx', '🌍', 'Contexte', ['ctx']], ['work', '🧩', 'Mon travail', ['work']], ['quality', '✔', 'Qualité', ['quality']], ['expert', '🧪', 'Expert', ['read', 'results', 'parts']]];
    // pourquoi « bientôt » (la bulle) : ce qui manque dans la base ou dans le moteur
    const WHY = {data: 'Ces informations ne sont pas encore rangées dans la base : ce critère viendra avec elles.', engine: 'Le moteur de recherche ne sait pas encore le calculer.',
        view: 'Ces façons de voir les résultats viendront avec la suite de « Tout chercher ».'};
    const soon = (id, label, why = 'engine', type = 'chip') => ({id, label, soon: why, type});
    const PARTS = [['persons', 'Personnes'], ['sources', 'Sources et transcriptions'], ['documents', 'Documents et photos'], ['investigations', 'Enquêtes'], ['sheets', 'Fiches'],
        ['places', 'Lieux'], ['work', 'Atelier, Journal, Paniers'], ['succession', 'Successions'], ['data', 'Données installées']];
    const SEL = (id, label, bar, options, extra = {}) => ({id, label, type: 'select', bar, options, ...extra});
    const CARDS = {
        parts: {icon: '📂', t: 'Où chercher', rows: [...PARTS.map(([k, l]) => ({id: 'p-' + k, type: 'part', part: k, label: l})),
            soon('p-maps', 'Carte, Diagrammes, Rapports'), soon('p-games', 'Trésors et jeux'), soon('p-trash', 'Corbeille'), soon('p-field', 'Dans le champ', 'engine', 'row')]},
        read: {icon: '🔤', t: 'Comment lire les mots', rows: [{id: 'o-accents', type: 'opt', o: 'accents', label: 'Sans tenir compte des accents'}, {id: 'o-phon', type: 'opt', o: 'phon', label: 'Sons proches (Mazaud ≈ Mazaut)'},
            {id: 'o-word', type: 'opt', o: 'word', label: 'Mot entier seulement'}, {id: 'o-casse', type: 'opt', o: 'casse', label: 'Majuscules exactes'},
            soon('o-fuzzy', 'Orthographe proche, fautes tolérées'), soon('o-given', 'Variantes de prénoms (Jean ≈ Jehan)', 'data'), soon('o-oldnames', 'Anciens noms de lieux', 'data'), soon('o-near', 'Mots proches', 'engine', 'row')]},
        who: {icon: '👥', t: 'Parmi quelles personnes', rows: [{id: 'w-who', type: 'who', label: 'Parmi'}, {id: 'w-gens', type: 'gens', label: 'Générations'},
            soon('w-cousins', 'Cousins de…'), soon('w-line', 'Lignée de père en fils / de mère en fille'), soon('w-contemp', 'Contemporains de…, Même lieu que…')]},
        ident: {icon: '👤', t: 'Identité', rows: [{id: 'i-nom', type: 'text', bar: 'nom', label: 'Nom'}, {id: 'i-prenom', type: 'text', bar: 'prenom', label: 'Prénom'},
            SEL('i-sexe', 'Sexe', 'sexe', [['', 'tous'], ['femme', 'femmes'], ['homme', 'hommes']]), SEL('i-statut', 'Statut', 'statut', [['', 'tous'], ['décédé', 'décédés'], ['vivant', 'vivants'], ['à-vérifier', 'à vérifier']])]},
        when: {icon: '📅', t: 'Quand', rows: [{id: 'd-years', type: 'years', label: 'Années'}, SEL('d-century', 'ou siècle', 'siecle', [['', '—'], ...[12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map(n => [String(n), '{n}e siècle'])], {group: ['annee', 'avant', 'apres', 'siecle', 'decennie']}),
            {id: 'd-on', type: 'on', label: 'Porte sur'}, {id: 'd-days', type: 'days', label: 'Ces derniers jours'}, {id: 'd-type', type: 'evtype', label: 'Événement'},
            SEL('d-pendant', 'Pendant', 'pendant', [['', '—'], ['révolution', 'la Révolution'], ['guerre', 'une guerre'], ['épidémie', 'une épidémie'], ['famine', 'une famine'], ['hiver', 'un hiver terrible']]),
            {id: 'd-approx', type: 'flag', bar: 'date', val: 'approx', label: 'date approximative'},
            soon('d-month', 'Mois', 'engine', 'row'), soon('d-day', 'Jour de la semaine', 'engine', 'row'), soon('d-season', 'Saison', 'engine', 'row'), soon('d-cal', 'Calendrier (républicain, julien)', 'engine', 'row')]},
        ages: {icon: '⏳', t: 'Âges et durées', rows: [{id: 'a-death', type: 'range', bar: 'agedeces', label: 'Âge au décès entre', unit: 'ans'}, {id: 'a-marr', type: 'range', bar: 'agemariage', label: 'Âge au mariage entre', unit: 'ans'},
            soon('a-gap', 'Écart d’âge des époux', 'engine', 'row'), soon('a-len', 'Durée du mariage', 'engine', 'row'), soon('a-bapt', 'Délai du baptême', 'engine', 'row'), soon('a-mother', 'Âge de la mère, du père', 'engine', 'row')]},
        place: {icon: '📍', t: 'Où', rows: [{id: 'l-around', type: 'around', label: 'Lieu'}, {id: 'l-km', type: 'km', label: 'Rayon'}, {id: 'l-text', type: 'text', bar: 'lieu', kind: 'place', label: 'ou commune / département / pays'},
            SEL('l-of', 'Lieu de', 'lieude', [['', 'n’importe quel événement'], ['naissance', 'naissance'], ['décès', 'décès'], ['mariage', 'mariage']]),
            {id: 'l-dist', type: 'gt', bar: 'distance', label: 'Distance naissance → décès plus de', unit: 'km'},
            {id: 'l-migr', type: 'flag', bar: 'avec', val: 'migration', label: 'a migré'}, {id: 'l-abroad', type: 'flag', bar: 'avec', val: 'etranger', label: 'à l’étranger'},
            soon('l-draw', '✏ Dessiner une zone sur la carte'), soon('l-alt', 'Altitude', 'data'), soon('l-gone', 'Commune disparue', 'data')]},
        family: {icon: '👪', t: 'Famille', rows: [SEL('f-kids', 'Enfants', 'enfants', [['', 'peu importe'], ['0', 'aucun'], ['1..3', '1 à 3'], ['4..7', '4 à 7'], ['>7', 'plus de 7']]),
            SEL('f-marr', 'Mariages', 'mariages', [['', 'peu importe'], ['1', '1'], ['2+', '2 et plus']]),
            {id: 'f-noparents', type: 'flag', bar: 'sans', val: 'parents', label: 'sans parents'}, {id: 'f-nospouse', type: 'flag', bar: 'sans', val: 'conjoint', label: 'sans conjoint'},
            soon('f-widow', 'veuf, veuve'), soon('f-natural', 'enfant naturel', 'data'), soon('f-placed', 'placé, adopté', 'data'), soon('f-twins', 'jumeaux'), soon('f-cousins', 'mariage entre cousins'),
            soon('f-step', 'famille recomposée'), soon('f-implex', 'implexe'), soon('f-rank', 'Rang (aîné, benjamin)', 'engine', 'row')]},
        acts: {icon: '📜', t: 'Actes et sources', rows: [{id: 's-src', type: 'sources', label: 'Sources'}, {id: 's-txt', type: 'flag', bar: 'avec', val: 'texte', label: 'transcrit'},
            {id: 's-cote', type: 'text', bar: 'cote', label: 'Cote'},
            soon('s-type', 'Type d’acte', 'data', 'row'), soon('s-reg', 'Registre (paroissial, état civil, notarié)', 'data', 'row'), soon('s-role', 'Cité comme (parrain, témoin…)', 'engine', 'row'),
            soon('s-contra', 'Sources contradictoires'), soon('s-proof', 'Preuve', 'engine', 'row'), soon('s-signed', 'signé', 'data'), soon('s-nosign', 'ne sait signer', 'data'),
            soon('s-margin', 'mention marginale', 'data'), soon('s-lang', 'Langue (latin, occitan…)', 'data', 'row')]},
        docs: {icon: '🖼', t: 'Documents', rows: [SEL('m-type', 'Type', 'type', [['', 'tous'], ['acte', 'acte'], ['photo', 'photo'], ['carte', 'carte postale'], ['lettre', 'lettre']]),
            {id: 'm-fmt', type: 'formats', label: 'Format'}, {id: 'm-mo', type: 'num', bar: 'taille', label: 'Taille : plus de', unit: 'Mo', step: '0.1'},
            {id: 'm-px', type: 'num', bar: 'largeur', label: 'Largeur : au moins', unit: 'px'},
            {id: 'm-nodate', type: 'flag', bar: 'sans', val: 'date', label: 'sans date'}, {id: 'm-person', type: 'flag', bar: 'avec', val: 'personne', label: 'personne identifiée'},
            {id: 'm-nolink', type: 'flag', bar: 'sans', val: 'lien', label: 'rattaché à aucune fiche'},
            {id: 'm-corr', type: 'text', bar: 'correspondant', label: 'Expéditeur ou destinataire'},
            soon('m-pages', 'Pages', 'data', 'row'), soon('m-dur', 'Durée', 'engine', 'row'), soon('m-dup', 'doublon d’image')]},
        jobs: {icon: '⚒', t: 'Métiers et vie', rows: [{id: 'j-job', type: 'text', bar: 'metier', label: 'Métier'}, {id: 'j-father', type: 'text', bar: 'metierpere', label: 'Métier du père'},
            {id: 'j-cause', type: 'text', bar: 'cause', label: 'Cause du décès'},
            soon('j-family', 'Famille de métier', 'data', 'row'), soon('j-change', 'a changé de métier'), soon('j-gone', 'métier disparu', 'data'), soon('j-owner', 'propriétaire', 'data'),
            soon('j-noble', 'noble', 'data'), soon('j-clergy', 'clergé', 'data'), soon('j-elected', 'élu', 'data'), soon('j-read', 'sait lire', 'data'), soon('j-diploma', 'Diplôme', 'data', 'row')]},
        mil: {icon: '⚔', t: 'Militaire', rows: [{id: 'x-mpf', type: 'flag', bar: 'avec', val: 'mpf', label: 'mort pour la France'},
            soon('x-class', 'Classe', 'data', 'row'), soon('x-reg', 'Régiment', 'data', 'row'), soon('x-hurt', 'blessé', 'data')]},
        goods: {icon: '💰', t: 'Biens', rows: [{id: 'g-succ', type: 'flag', bar: 'avec', val: 'succession', label: 'avec une succession'},
            soon('g-dot', 'Dot ou montant (en euros d’aujourd’hui)', 'data', 'row'), soon('g-will', 'testament', 'data')]},
        dna: {icon: '🧬', t: 'ADN', rows: [soon('n-tested', 'testé ADN', 'data'), soon('n-cm', 'cM', 'data', 'row'), soon('n-hg', 'Haplogroupe', 'data', 'row')]},
        ctx: {icon: '🌍', t: 'Contexte', rows: [SEL('c-pendant', 'Pendant', 'pendant', [['', '—'], ['révolution', 'la Révolution'], ['guerre', 'une guerre'], ['épidémie', 'une épidémie'], ['famine', 'une famine'], ['hiver', 'un hiver terrible']]),
            {id: 'c-data', type: 'part', part: 'data', label: '🧰 Chercher aussi dans les Données installées'},
            soon('c-lent', 'Carême, Avent'), soon('c-sameday', 'Le même jour qu’un événement de l’histoire'), soon('c-weather', 'Le temps qu’il faisait ce jour-là', 'data')]},
        work: {icon: '🧩', t: 'Mon travail', rows: [{id: 'k-inv', type: 'text', bar: 'enquete', label: 'Enquête'}, {id: 'k-fav', type: 'flag', bar: 'avec', val: 'favori', label: 'favori'},
            soon('k-state', 'État de l’enquête', 'engine', 'row'), soon('k-task', 'tâche ouverte'), soon('k-pin', 'épinglé'), soon('k-seen', 'vu récemment'), soon('k-import', 'Importé depuis', 'data', 'row'),
            soon('k-by', 'Saisi par', 'data', 'row'), soon('k-leads', 'pistes à creuser'), soon('k-missing', 'acte manquant'), soon('k-end', 'fin de ligne')]},
        quality: {icon: '✔', t: 'Qualité et état', rows: [{id: 'q-nodate', type: 'flag', bar: 'sans', val: 'date', label: 'sans date'}, {id: 'q-noplace', type: 'flag', bar: 'sans', val: 'lieu', label: 'sans lieu'},
            {id: 'q-vague', type: 'flag', bar: 'sans', val: 'coordonnees', label: 'lieu imprécis'}, {id: 'q-photo', type: 'state', st: 'photo', label: 'Photo'}, {id: 'q-txt', type: 'state', st: 'texte', label: 'Texte lu'},
            {id: 'q-2src', type: 'flag', bar: 'avec', val: '2-sources', label: 'au moins 2 sources'},
            soon('q-incoh', 'incohérence'), soon('q-dup', 'doublon possible'), soon('q-homonym', 'homonyme'), soon('q-check', 'à vérifier', 'data'), soon('q-hyp', 'hypothèse', 'data'),
            soon('q-reread', 'à relire', 'data'), soon('q-filled', 'Fiche remplie à plus de', 'engine', 'row')]},
        results: {icon: '📊', t: 'Résultats', rows: [{id: 'r-sort', type: 'sort', label: 'Trier'}, {id: 'r-max', type: 'num', bar: 'max', label: 'Nombre max', unit: 'par sorte'},
            {id: 'r-view', type: 'view', label: 'Voir'}, {id: 'r-group', type: 'grp', label: 'Grouper par'}, {id: 'r-one', type: 'one', label: 'un par nom'},
            {id: 'r-alert', type: 'alert', label: '🔔 me prévenir des nouveaux résultats'},
            soon('r-map', 'Voir sur une carte, un arbre, un diagramme', 'view', 'row')]},
    };
    const SOON = Object.values(CARDS).flatMap(c => c.rows.filter(r => r.soon).map(r => [c.t, r.label, r.soon]));

    /* ═════ ⋯ Réorganiser : la fenêtre commune (UI.menus) ═════ */
    const M = () => UI().menus;
    const ordered = (list, id) => {
        const p = M()?.prefsOf?.(id) || {order: [], hidden: []}, pos = new Map(p.order.map((k, i) => [k, i])), hid = new Set(p.hidden);
        const known = list.filter(x => pos.has(x.key)).sort((a, b) => pos.get(a.key) - pos.get(b.key)), rest = list.filter(x => !pos.has(x.key));
        // une ligne absente de l'ordre gardé garde sa place naturelle
        const out = [...known]; rest.forEach(x => { const i = list.indexOf(x); out.splice(Math.min(i, out.length), 0, x); });
        return out.filter(x => !hid.has(x.key));
    };
    const tabsOf = () => { const t = ordered(TABS.map(([key, icon, label, cards]) => ({key, icon, label, cards})), 'tc:tabs'); return t.length ? t : [{key: 'main', icon: '⭐', label: 'Principal', cards: TABS[0][3]}]; };
    const cardsOf = tab => ordered((TABS.find(x => x[0] === tab)?.[3] || []).map(key => ({key, ...CARDS[key]})), `tc:cards:${tab}`);
    const rowsOf = card => ordered(CARDS[card].rows.map(r => ({key: r.id, ...r})), `tc:card:${card}`);
    function reorg(kind, ref, ctx) {
        const m = M(); if (!m?.open || m.readOnly?.()) return;
        let id, entries, title;
        if (kind === 'tabs') { id = 'tc:tabs'; entries = TABS.map(([key, icon, label]) => ({key, g: '', icon, label: T(label)})); title = T('Onglets des critères'); }
        else if (kind === 'cards') { id = `tc:cards:${ref}`; entries = (TABS.find(x => x[0] === ref)?.[3] || []).map(key => ({key, g: '', icon: CARDS[key].icon, label: T(CARDS[key].t)})); title = T('Cartes de l’onglet « {x} »', {x: T(TABS.find(x => x[0] === ref)?.[2] || '')}); }
        else { id = `tc:card:${ref}`; entries = CARDS[ref].rows.map(r => ({key: r.id, g: '', icon: '', label: T(r.label) + (r.soon ? ` (${T('bientôt')})` : '')})); title = T(CARDS[ref].t); }
        const dlg = m.open(id, entries, title);
        if (!dlg) return;
        const redraw = () => setTimeout(() => ctx.redraw(), 0);
        ['change', 'click', 'dragend', 'close'].forEach(ev => dlg.addEventListener(ev, redraw));
    }
    /** ↶ Réinitialiser : l'ordre et les lignes cachées du volet, tels qu'au départ */
    function resetReorg(ctx) {
        const m = M(); if (!m || m.readOnly?.()) return;
        let all = {}; try { all = JSON.parse(localStorage.getItem(m.KEY) || '{}') || {}; } catch (_) {}
        const mine = Object.keys(all).filter(k => k.startsWith('tc:'));
        if (!mine.length) { A().toast?.(T('Le volet est déjà rangé comme au départ.')); return; }
        const before = Object.fromEntries(mine.map(k => [k, m.prefsOf(k)]));
        const clear = () => { mine.forEach(k => m.savePrefs(k, null)); ctx.redraw(); };
        clear();
        A().undoToast?.(T('Volet des critères remis comme au départ'), {undo: () => { Object.entries(before).forEach(([k, p]) => m.savePrefs(k, p)); ctx.redraw(); }, redo: clear});
    }

    /* ═════ dessiner ═════ */
    const opt = (v, l, sel) => `<option value="${esc(v)}"${fold(v) === fold(sel) ? ' selected' : ''}>${esc(T(l, {n: v}))}</option>`;
    const tok = (q, key) => B().tokens(q).filter(t => t.canon === key);
    const val = (q, key) => { const t = tok(q, key); return t.length ? t[t.length - 1].value : ''; };
    const rangeOf = v => {
        const s = String(v || '').replace(/\s*(ans|km)$/u, '').replace(/[–—]/g, '..');
        let m;
        if ((m = s.match(/^(-?\d+)\.\.(-?\d+)?$/))) return [m[1], m[2] || ''];
        if ((m = s.match(/^\.\.(-?\d+)$/))) return ['', m[1]];
        if ((m = s.match(/^>(=?)(-?\d+)$/))) return [String(Number(m[2]) + (m[1] ? 0 : 1)), ''];
        if ((m = s.match(/^<(=?)(-?\d+)$/))) return ['', String(Number(m[2]) - (m[1] ? 0 : 1))];
        if ((m = s.match(/^(\d+)\+$/))) return [m[1], ''];
        if (/^-?\d+$/.test(s)) return [s, s];
        return ['', ''];
    };
    const numIn = (attrs, v, label, extra = '') => `<input type="number" ${attrs} value="${esc(v)}" aria-label="${esc(T(label))}"${extra}>`;
    function rowHtml(r, ctx) {
        const q = ctx.q(), o = ctx.o(), ro = ctx.kiosk();
        const lab = `<span class="lab">${esc(T(r.label))}</span>`;
        const fr = (ctl, extra = '') => `<div class="tc-fr" data-tc-row="${esc(r.id)}"${extra}>${lab}<span class="ctl">${ctl}</span></div>`;
        const tg = (input, extra = '') => `<label class="tc-tg" data-tc-row="${esc(r.id)}"${extra}>${input} ${esc(T(r.label))}</label>`;
        if (r.soon) {
            const why = T(WHY[r.soon] || WHY.engine), mark = `<small class="tc-soon">${esc(T('bientôt'))}</small>`;
            return r.type === 'row' ? `<div class="tc-fr is-soon" data-tc-row="${esc(r.id)}" title="${esc(why)}" aria-disabled="true">${lab}<span class="ctl">${mark}</span></div>`
                : `<label class="tc-tg is-soon" data-tc-row="${esc(r.id)}" title="${esc(why)}" aria-disabled="true"><input type="checkbox" disabled> ${esc(T(r.label))} ${mark}</label>`;
        }
        switch (r.type) {
            case 'part': {
                if (ro && (r.part === 'work' || r.part === 'succession')) return '';
                const parts = ctx.partsNow();
                return tg(`<input type="checkbox" data-tc-part="${esc(r.part)}"${parts.includes(r.part) ? ' checked' : ''}>`);
            }
            case 'opt': return tg(`<input type="checkbox" data-tc-opt="${esc(r.o)}"${o[r.o] ? ' checked' : ''}>`);
            case 'flag': return tg(`<input type="checkbox" data-tc-flag="${esc(r.bar)}:${esc(r.val)}"${B().hasFlag(q, r.bar, r.val) ? ' checked' : ''}>`);
            case 'state': {
                const w = B().hasFlag(q, 'avec', r.st), wo = B().hasFlag(q, 'sans', r.st);
                return fr(`<select data-tc-st="${esc(r.st)}" aria-label="${esc(T(r.label))}">${opt('', 'peu importe', w ? 'avec' : wo ? 'sans' : '')}${opt('avec', 'avec', w ? 'avec' : wo ? 'sans' : '')}${opt('sans', 'sans', w ? 'avec' : wo ? 'sans' : '')}</select>`);
            }
            case 'sources': {
                const cur = B().hasFlag(q, 'sans', 'source') ? 'sans:source' : B().hasFlag(q, 'avec', '2-sources') ? 'avec:2-sources' : B().hasFlag(q, 'avec', 'source') ? 'avec:source' : '';
                return fr(`<select data-tc-sources aria-label="${esc(T(r.label))}">${[['', 'peu importe'], ['sans:source', 'aucune'], ['avec:source', 'au moins une'], ['avec:2-sources', 'au moins 2']].map(([v, l]) => opt(v, l, cur)).join('')}</select>`);
            }
            case 'text': return fr(`<input type="text" data-tc-text="${esc(r.bar)}"${r.kind ? ` data-tc-kind="${esc(r.kind)}"` : ''} value="${esc(val(q, r.bar))}" autocomplete="off" spellcheck="false" aria-label="${esc(T(r.label))}">`);
            case 'select': {
                const v = val(q, r.bar);
                return fr(`<select data-tc-sel="${esc(r.bar)}"${r.group ? ` data-tc-group="${esc(r.group.join(','))}"` : ''} aria-label="${esc(T(r.label))}">${r.options.map(([k, l]) => opt(k, l, v)).join('')}</select>`);
            }
            case 'range': { const [a, b] = rangeOf(val(q, r.bar)); return fr(`${numIn(`data-tc-range="${esc(r.bar)}" data-tc-end="a"`, a, r.label)}<span class="u">${esc(T('et'))}</span>${numIn(`data-tc-range="${esc(r.bar)}" data-tc-end="b"`, b, r.label)}${r.unit ? `<span class="u">${esc(T(r.unit))}</span>` : ''}`); }
            case 'gt': { const [a] = rangeOf(val(q, r.bar)); return fr(`${numIn(`data-tc-gt="${esc(r.bar)}"`, a ? Number(a) - 1 : '', r.label, ' min="0"')}<span class="u">${esc(T(r.unit))}</span>`); }
            case 'num': { const v = String(val(q, r.bar)).replace(/^>=?\s*/, '').replace(/\s*(mo|px)$/i, ''); return fr(`${numIn(`data-tc-num="${esc(r.bar)}"`, v, r.label, ` min="0"${r.step ? ` step="${r.step}"` : ''}`)}${r.unit ? `<span class="u">${esc(T(r.unit))}</span>` : ''}`); }
            case 'years': {
                const on = tok(q, 'ajoute').length ? 'ajoute' : tok(q, 'modifie').length ? 'modifie' : 'annee';
                const raw = val(q, on), days = /^\d+\s*j$/i.test(raw);
                let [a, b] = days ? ['', ''] : rangeOf(raw);
                if (on === 'annee' && !a && !b) { a = val(q, 'apres'); b = val(q, 'avant'); }
                if (!a && !b) { a = o.when?.from ?? ''; b = o.when?.to ?? ''; }
                return fr(`${numIn('data-tc-f="when.from"', a, 'De l’année')}<span class="u">${esc(T('à'))}</span>${numIn('data-tc-f="when.to"', b, 'À l’année')}`);
            }
            case 'on': {
                const on = tok(q, 'ajoute').length ? 'added' : tok(q, 'modifie').length ? 'modified' : (o.when?.on || 'event');
                return fr(`<select data-tc-f="when.on" aria-label="${esc(T(r.label))}">${opt('event', 'la date de l’événement', on)}${opt('added', 'la date d’ajout dans l’app', on)}${opt('modified', 'la date de modification', on)}</select>`);
            }
            case 'days': {
                const raw = val(q, 'ajoute') || val(q, 'modifie'), m = String(raw).match(/^(\d+)\s*j$/i);
                return fr(`${numIn('data-tc-days', m ? m[1] : '', r.label, ' min="1"')}<span class="u">${esc(T('jours (ajout ou modification)'))}</span>`);
            }
            case 'evtype': {
                const v = val(q, 'evenement'), types = ctx.choices()?.types || [];
                return fr(`<select data-tc-sel="evenement" aria-label="${esc(T(r.label))}">${opt('', 'tous', v)}${types.map(t => opt(t.label, t.label, v)).join('')}</select>`);
            }
            case 'formats': {
                const v = fold(val(q, 'format')).split(/[,+]/), M2 = {image: ['image', 'images'], pdf: ['pdf'], son: ['son', 'sons', 'audio'], video: ['video', 'videos']};
                return `<div class="tc-fr" data-tc-row="${esc(r.id)}">${lab}<span class="ctl">${[['image', 'image'], ['pdf', 'PDF'], ['son', 'son'], ['video', 'vidéo']].map(([k, l]) => `<label class="tc-tg"><input type="checkbox" data-tc-fmt="${k}"${M2[k].some(x => v.includes(x)) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</span></div>`;
            }
            case 'who': {
                const W = [['all', 'Tout le monde'], ['branche', 'Une branche'], ['ascendants', 'Ascendants de…'], ['descendants', 'Descendants de…'], ['etiquette', 'Une étiquette'], ['liste', 'Une liste'], ...(ro ? [] : [['panier', 'Un panier']]), ['sosa', 'Sosa de … à …']];
                const t = B().tokens(q).filter(x => W.some(w => w[0] === x.canon)).pop(), mode = ctx.whoMode() || t?.canon || 'all';
                let ctl = '';
                if (mode === 'sosa') { const [a, b] = rangeOf(t?.canon === 'sosa' ? t.value : ''); ctl = `${numIn('data-tc-sosa="a" min="1"', a, 'Sosa de')}<span class="u">${esc(T('à'))}</span>${numIn('data-tc-sosa="b" min="1"', b, 'Sosa jusqu’à')}`; }
                else if (mode !== 'all') ctl = `<input type="text" data-tc-who-val${mode === 'ascendants' || mode === 'descendants' ? ' data-tc-kind="person"' : ''} value="${esc(t?.canon === mode ? t.value : '')}" autocomplete="off" spellcheck="false" aria-label="${esc(T('Nom'))}">`;
                return `<div class="tc-fr" data-tc-row="${esc(r.id)}">${lab}<span class="ctl"><select data-tc-who-mode aria-label="${esc(T(r.label))}">${W.map(([k, l]) => opt(k, l, mode)).join('')}</select>${ctl}</span></div>`;
            }
            case 'gens': return fr(`${numIn('data-tc-gens min="1" max="40"', o.who?.gens || 30, r.label)}<span class="u">${esc(T('pour les ascendants et descendants'))}</span>`);
            case 'around': { const t = tok(q, 'autour').pop(); return fr(`<input type="text" data-tc-around data-tc-kind="place" value="${esc(t ? t.value : '')}" autocomplete="off" spellcheck="false" aria-label="${esc(T(r.label))}">`); }
            case 'km': { const t = tok(q, 'autour').pop(); return fr(`${numIn('data-tc-f="where.km" min="0" max="500"', t?.km ? t.km : (o.where?.km ?? 20), r.label)}<span class="u">km</span>`); }
            case 'sort': return fr(`<select data-tc-sortc aria-label="${esc(T(r.label))}">${opt('rel', 'pertinence', ctx.sort())}${opt('date', 'date', ctx.sort())}${opt('name', 'nom', ctx.sort())}${opt('rand', 'au hasard (échantillon)', ctx.sort())}</select>`);
            case 'view': { const V = ext.tcVues; if (!V) return ''; return fr(`<select data-tc-viewc="view" aria-label="${esc(T(r.label))}">${V.VIEWS.map(([k, i, l]) => `<option value="${k}"${k === ctx.view() ? ' selected' : ''}>${i} ${esc(T(l))}</option>`).join('')}</select>`); }
            case 'grp': { const V = ext.tcVues; if (!V) return ''; return fr(`<select data-tc-viewc="group" aria-label="${esc(T(r.label))}">${V.GROUPS.map(([k, l]) => opt(k, l, ctx.group())).join('')}</select>`); }
            case 'one': return tg(`<input type="checkbox" data-tc-one${ctx.one() ? ' checked' : ''}>`);
            case 'alert': return ro ? '' : fr(`<button type="button" class="button small secondary" data-tc-alertc>${esc(T('🔔 Me prévenir'))}</button>`);
        }
        return '';
    }
    /** les lignes d'une carte : les pastilles qui se suivent sont rangées ensemble */
    function rowsHtml(rows, ctx) {
        let out = '', chips = '';
        const flush = () => { if (chips) out += `<div class="tc-tgs">${chips}</div>`; chips = ''; };
        rows.forEach(r => { const h = rowHtml(r, ctx); if (!h) return; if (h.startsWith('<label class="tc-tg')) chips += h; else { flush(); out += h; } });
        flush();
        return out;
    }
    function cardHtml(key, ctx, rows = null, folded = false) {
        const c = CARDS[key], ro = M()?.readOnly?.() || ctx.kiosk();
        return `<section class="tc-cc${folded ? ' is-folded' : ''}" data-tc-card="${esc(key)}"><h3><button type="button" class="tc-cc-t" data-tc-fold="${esc(key)}" aria-expanded="${!folded}">${esc(c.icon)} ${esc(T(c.t))}</button>${ro ? '' : `<button type="button" class="tc-cc-m" data-tc-reorg="card:${esc(key)}" title="${esc(T('⋯ Réorganiser cette carte'))}" aria-label="${esc(T('⋯ Réorganiser cette carte'))}">⋯</button>`}</h3>
            <div class="tc-ccb"${folded ? ' hidden' : ''}>${rowsHtml(rows || rowsOf(key), ctx)}</div></section>`;
    }
    /** le volet (ctx : voir app-tout-chercher.js) */
    function html(ctx) {
        const st = ctx.state(), tabs = tabsOf(), ro = M()?.readOnly?.() || ctx.kiosk();
        if (!tabs.some(t => t.key === st.tab)) st.tab = tabs[0].key;
        const find = fold(st.find || '');
        let body;
        if (find) {
            const seen = new Set(), cards = [];
            TABS.forEach(([, , , cs]) => cs.forEach(k => { if (seen.has(k)) return; seen.add(k); const rows = rowsOf(k).filter(r => fold(T(r.label)).includes(find) || fold(r.label).includes(find) || fold(T(CARDS[k].t)).includes(find)); if (rows.length) cards.push(cardHtml(k, ctx, rows)); }));
            body = cards.length ? `<div class="tc-ccgrid">${cards.join('')}</div>` : `<p class="tc-note">${esc(T('Aucun critère ne contient « {q} ».', {q: st.find}))}</p>`;
        } else {
            body = `<div class="tc-ccgrid">${cardsOf(st.tab).map(c => cardHtml(c.key, ctx, null, st.folded.has(c.key))).join('')}</div>`;
        }
        const saved = ctx.savedCrit();
        return `<h2>${esc(T('＋ Ajouter un critère'))}</h2>
            <div class="tc-crit-top"><input type="search" data-tc-find value="${esc(st.find || '')}" placeholder="${esc(T('🔎 Chercher un critère : « parrain », « métier », « photo »…'))}" aria-label="${esc(T('Chercher un critère'))}" autocomplete="off">
                <button type="button" class="button small secondary" data-tc-foldall>${esc(st.folded.size ? T('Tout déplier') : T('Tout replier'))}</button>
                <button type="button" class="button small secondary" data-tc-clear>${esc(T('↶ Tout effacer'))}</button>
                ${ro ? '' : `<button type="button" class="button small secondary" data-tc-savecrit>${esc(T('💾 Enregistrer ces critères'))}</button>`}</div>
            <p class="tc-note">${esc(T('Chaque critère rempli devient une étiquette ✕ et s’écrit aussi dans la barre (ex. métier:meunier) : on apprend la syntaxe en cliquant.'))}</p>
            <div class="tc-tabs" role="tablist" aria-label="${esc(T('Onglets des critères'))}">${tabs.map(t => `<button type="button" role="tab" data-tc-tab="${esc(t.key)}" aria-selected="${t.key === st.tab && !find}"${t.key === st.tab && !find ? ' class="on"' : ''}>${esc(t.icon)} ${esc(T(t.label))}</button>`).join('')}
                ${ro ? '' : `<button type="button" class="tc-tab-m" data-tc-reorg="tabs" title="${esc(T('⋯ Réorganiser les onglets'))}">⋯ ${esc(T('Réorganiser'))}</button>`}</div>
            ${ro || find ? '' : `<div class="tc-crit-tools"><button type="button" class="button small secondary" data-tc-reorg="cards:${esc(st.tab)}">⋯ ${esc(T('Réorganiser les cartes de cet onglet'))}</button><button type="button" class="button small secondary" data-tc-reorg-reset>${esc(T('↶ Réinitialiser'))}</button></div>`}
            ${body}
            ${saved.length ? `<div class="tc-critsaved"><b>💾 ${esc(T('Mes critères enregistrés'))}</b> ${saved.map(s => `<span class="tc-chip"><button type="button" class="tc-open" data-tc-usecrit="${esc(s.id)}">▶ ${esc(s.name)}</button>${ro ? '' : `<button type="button" class="tc-chip-x" data-tc-delcrit="${esc(s.id)}" aria-label="${esc(T('Supprimer « {n} »', {n: s.name}))}">✕</button>`}</span>`).join(' ')}</div>` : ''}
            <p class="tc-note">${esc(T('Un critère ne s’applique qu’aux parties où il a un sens : les autres sont laissées de côté (c’est dit au-dessus des résultats). « bientôt » : pas encore possible, rien n’est inventé.'))}</p>`;
    }

    /* ═════ le volet → la barre ═════ */
    function bind(box, ctx) {
        const st = ctx.state();
        const put = (key, value, group, extra) => ctx.setQ(B().setField(ctx.q(), key, value, group, extra));
        const toggle = (key, v, on) => { const q = B().removeWhere(ctx.q(), t => t.canon === key && B().fold(t.value) === B().fold(v)); ctx.setQ(on ? `${q} ${B().WRITE[key] || key}:${v}`.trim() : q); };
        const rng = (a, b) => (a === '' && b === '' ? '' : a !== '' && b !== '' ? (a === b ? a : `${a}..${b}`) : a !== '' ? `${a}..` : `..${b}`);
        const years = () => {
            const a = box.querySelector('[data-tc-f="when.from"]')?.value.trim() || '', b = box.querySelector('[data-tc-f="when.to"]')?.value.trim() || '';
            const on = box.querySelector('[data-tc-f="when.on"]')?.value || 'event', key = on === 'added' ? 'ajoute' : on === 'modified' ? 'modifie' : 'annee';
            const days = box.querySelector('[data-tc-days]')?.value.trim() || '';
            const v = on !== 'event' && days && a === '' && b === '' ? `${days}j` : rng(a, b);
            ctx.setO(o => { o.when = {...o.when, from: '', to: '', on: 'event', days: 0}; });
            put(key, v, ['annee', 'avant', 'apres', 'siecle', 'decennie', 'ajoute', 'modifie']);
        };
        const who = () => {
            const mode = box.querySelector('[data-tc-who-mode]')?.value || 'all';
            const group = ['branche', 'ascendants', 'descendants', 'etiquette', 'liste', 'panier', 'sosa'];
            ctx.setO(o => { o.who = {...o.who, mode: 'all', ref: '', id: 0}; });
            if (mode === 'all') { put('branche', '', group); return; }
            if (mode === 'sosa') { const a = box.querySelector('[data-tc-sosa="a"]')?.value.trim() || '', b = box.querySelector('[data-tc-sosa="b"]')?.value.trim() || ''; put('sosa', rng(a, b), group); return; }
            put(mode, box.querySelector('[data-tc-who-val]')?.value.trim() || '', group);
        };
        const around = () => {
            const name = box.querySelector('[data-tc-around]')?.value.trim() || '', km = box.querySelector('[data-tc-f="where.km"]')?.value.trim() || '';
            ctx.setO(o => { o.where = {...o.where, place_id: 0, text: ''}; if (km !== '') o.where.km = Number(km) || 0; });
            put('autour', name, ['autour', 'lieu'], name && km !== '' ? `${Number(km) || 0}km` : '');
        };
        const apply = el => {
            if (el.matches('[data-tc-part]')) { ctx.setPart(el.dataset.tcPart, el.checked); return; }
            if (el.matches('[data-tc-opt]')) { ctx.setOpt(el.dataset.tcOpt, el.checked); return; }
            if (el.matches('[data-tc-flag]')) { const [k, v] = el.dataset.tcFlag.split(':'); toggle(k, v, el.checked); return; }
            if (el.matches('[data-tc-st]')) { const k = el.dataset.tcSt; let q = B().removeWhere(ctx.q(), t => (t.canon === 'avec' || t.canon === 'sans') && B().chipOf(t) === 'state' && B().fold(t.value).startsWith(k.slice(0, 4))); if (el.value) q = `${q} ${el.value}:${k}`.trim(); ctx.setQ(q); return; }
            if (el.matches('[data-tc-sources]')) { let q = B().removeWhere(ctx.q(), t => ((t.canon === 'avec' || t.canon === 'sans') && /^sources?$/.test(B().fold(t.value))) || B().flagOf(t) === 'sources2'); if (el.value) q = `${q} ${el.value}`.trim(); ctx.setQ(q); return; }
            if (el.matches('[data-tc-text]')) { put(el.dataset.tcText, el.value); return; }
            if (el.matches('[data-tc-sel]')) { put(el.dataset.tcSel, el.value, el.dataset.tcGroup ? el.dataset.tcGroup.split(',') : undefined); return; }
            if (el.matches('[data-tc-range]')) { const k = el.dataset.tcRange, a = box.querySelector(`[data-tc-range="${k}"][data-tc-end="a"]`).value.trim(), b = box.querySelector(`[data-tc-range="${k}"][data-tc-end="b"]`).value.trim(); put(k, rng(a, b)); return; }
            if (el.matches('[data-tc-gt]')) { put(el.dataset.tcGt, el.value.trim() !== '' ? `>${el.value.trim()}` : ''); return; }
            if (el.matches('[data-tc-num]')) { put(el.dataset.tcNum, el.value.trim()); return; }
            if (el.matches('[data-tc-f="when.from"], [data-tc-f="when.to"], [data-tc-f="when.on"], [data-tc-days]')) { years(); return; }
            if (el.matches('[data-tc-fmt]')) { put('format', [...box.querySelectorAll('[data-tc-fmt]:checked')].map(x => x.dataset.tcFmt).join('+')); return; }
            if (el.matches('[data-tc-who-mode]')) { st.whoMode = el.value; if (el.value === 'all') who(); ctx.redraw(); return; }
            if (el.matches('[data-tc-who-val], [data-tc-sosa]')) { who(); return; }
            if (el.matches('[data-tc-gens]')) { ctx.setO(o => { o.who = {...o.who, gens: Math.max(1, Math.min(40, Number(el.value) || 30))}; }); ctx.changed(); return; }
            if (el.matches('[data-tc-around], [data-tc-f="where.km"]')) { around(); return; }
            if (el.matches('[data-tc-sortc]')) { ctx.setSort(el.value); return; }
            if (el.matches('[data-tc-viewc]')) { ctx.setView(el.dataset.tcViewc, el.value); return; }
            if (el.matches('[data-tc-one]')) { ctx.setView('one', el.checked); return; }
        };
        let typing = 0;
        box.addEventListener('change', e => { if (e.target.closest('[data-tc-crit]') !== box || e.target.matches('[data-tc-find]')) return; clearTimeout(typing); apply(e.target); });
        box.addEventListener('input', e => {
            const t = e.target;
            if (t.matches('[data-tc-find]')) { st.find = t.value; ctx.redraw({keepFind: true}); return; }
            if (t.matches('input[type=text], input[type=number]')) { clearTimeout(typing); typing = setTimeout(() => apply(t), 450); }
        });
        box.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !box.contains(b)) return;
            if (b.matches('[data-tc-tab]')) { st.tab = b.dataset.tcTab; st.find = ''; ctx.redraw(); box.querySelector(`[data-tc-tab="${CSS.escape(st.tab)}"]`)?.focus(); return; }
            if (b.matches('[data-tc-fold]')) { const k = b.dataset.tcFold; if (st.folded.has(k)) st.folded.delete(k); else st.folded.add(k); ctx.redraw(); box.querySelector(`[data-tc-fold="${CSS.escape(k)}"]`)?.focus(); return; }
            if (b.matches('[data-tc-foldall]')) { const keys = cardsOf(st.tab).map(c => c.key); if (st.folded.size) st.folded.clear(); else keys.forEach(k => st.folded.add(k)); ctx.redraw(); return; }
            if (b.matches('[data-tc-clear]')) { ctx.clearAll(); return; }
            if (b.matches('[data-tc-savecrit]')) { ctx.saveCrit(); return; }
            if (b.matches('[data-tc-usecrit]')) { ctx.useCrit(b.dataset.tcUsecrit); return; }
            if (b.matches('[data-tc-delcrit]')) { ctx.delCrit(b.dataset.tcDelcrit); return; }
            if (b.matches('[data-tc-reorg-reset]')) { resetReorg(ctx); return; }
            if (b.matches('[data-tc-alertc]')) { ctx.alert(); return; }
            if (b.matches('[data-tc-reorg]')) { const [kind, ref] = b.dataset.tcReorg.split(':'); reorg(kind, ref, ctx); return; }
        });
        // ← → entre les onglets (comme partout)
        box.addEventListener('keydown', e => {
            const t = e.target; if (!t.matches?.('[data-tc-tab]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            const all = [...box.querySelectorAll('[data-tc-tab]')], i = all.indexOf(t);
            const n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
            e.preventDefault(); all[n].click();
        });
        box._tcApply = el => { clearTimeout(typing); apply(el); };
    }
    /** après chaque dessin : les propositions des champs du volet, par la liste standard (lieux, personnes : picker_search ; noms, métiers… : la base) */
    function mount(box, ctx) {
        const st = ctx.state(), apply = el => box._tcApply?.(el);
        const P = window.LCNDA_PICKER;
        if (P?.pickerSuggest) {
            box.querySelectorAll('[data-tc-text], [data-tc-around], [data-tc-who-val]').forEach(inp => {
                const key = inp.dataset.tcText || (inp.matches('[data-tc-around]') ? 'autour' : box.querySelector('[data-tc-who-mode]')?.value || '');
                const kind = inp.dataset.tcKind || '';
                if (!kind && !['nom', 'prenom', 'metier', 'metierpere', 'enquete', 'cote', 'branche', 'etiquette', 'liste', 'panier'].includes(key)) return;
                const sg = P.pickerSuggest(inp, {
                    ask: () => ({kind: kind || 'value', key, q: inp.value.trim(), min: kind ? 2 : 1}),
                    fetch: ask => (ask.kind === 'value' ? A().api('tout_chercher_suggest', {k: key, q: ask.q}) : A().api('picker_search', {kind: ask.kind, q: ask.q, offset: 0, limit: 8})),
                    onPick: it => { inp.value = kind === 'place' ? (it.name || it.title) : kind === 'person' ? String(it.title || '').replace(/\s*\(.*$/, '') : it.title; apply(inp); },
                });
                inp.addEventListener('input', () => sg.refresh());
                st.suggests.push(sg);
            });
        }
    }

    ext.tcCrit = {html, bind, mount, TABS, CARDS, SOON, WHY};
})();
