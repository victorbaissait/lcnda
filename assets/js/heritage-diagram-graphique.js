/* LCNDA — 📊 Diagrammes, onglet « Depuis l'app » : un menu « Graphique » pour CHAQUE type.
 *  1. Les types à panneau propre (cartes, frises, éventail, survie, métiers, ADN, D23–D38…) : « Graphique » en tête du panneau,
 *     des points de départ tout prêts qui règlent les champs du panneau (et le groupe de personnes, la période) ;
 *     « ✏️ Sur mesure » laisse tout à la main. Rien n'est pris tant qu'on ne clique pas sur le bouton du panneau (« Prendre… »).
 *  2. Les types qui n'avaient rien ou presque (nuage de points, flux, organigramme, frises des personnes, cartes de chiffres,
 *     barre d'objectif) : des données de l'arbre (kind.app = {sources, fill}), dans « 🌳 Des données de mon arbre → Graphique ».
 * Chargé après heritage-diagrams-render.js et les fichiers des types ; heritage-diagrams.js appelle ext.diagramGraphique.mount(pane, kind).
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const R = () => ext.diagramRender;
    const PK = () => window.LCNDA_PICKER;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const startId = () => Number(A()?.state?.bootstrap?.startPersonId) || 0;
    // 👁 « Montrer aussi les vivants (seulement chez toi) » : joint aux lectures qui savent l'écouter (le serveur ne l'écoute que pour le propriétaire)
    const LIVE = /^diagram_(genea|people|more|cartes2|numbers|famille|lot_c|vie|bulle)$/;
    const api = (action, q = {}) => A().api(action, {...q, ...(LIVE.test(action) ? ext.diagramLiving?.() || {} : {})});
    /** rien à dessiner : le dire quand c'est parce que ces personnes, vivantes, sont masquées */
    const kiosk = () => !!(window.LCNDA_GUEST || document.body?.classList.contains('is-kiosk'));
    const why = (list, msg) => (ext.diagramLiving?.().vivants || !(list || []).some(p => p?.masked || p?.living) ? msg : kiosk() ? 'Les personnes vivantes sont masquées, selon les règles de l’app.'
        : 'Ces personnes sont vivantes, donc masquées dans les diagrammes. Pour les voir chez toi : Réglages → Écrans → « 📊 Diagrammes » → « Montrer aussi les vivants (seulement chez toi) ».');
    const yearOf = v => { const m = String(v || '').match(/-?\d{3,4}/); return m ? Number(m[0]) : null; };
    const dateTxt = v => String(v || '').replace(/-00/g, '').replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1').replace(/^(\d{4})-(\d{2})$/, '$2/$1');
    const NOW = new Date().getFullYear();

    /* ═════════ 1. Les points de départ des panneaux propres ═════════
     * [nom, réglages] ; réglages = {sélecteur dans le panneau: valeur} ;
     *  « @pop », « @from », « @to », « @gens » : les options communes (groupe de personnes, période) ;
     *  une liste de valeurs : les cases à cocher de ce sélecteur (cochées si leur valeur y est) ;
     *  « pk:nom » : un menu de choix (valeur = un numéro ou une liste, ou une fonction async qui la rend). */
    // « @rules » : les critères du bloc commun (ext.criteria, format {match, rules}) — un exemple : les bûcherons pères d'au moins 3 enfants
    const BUCHERONS = {match: 'all', rules: [{field: 'occupation', op: 'contains', value: 'bûcheron', values: []}, {field: 'gender', value: 'male', values: []}, {field: 'children_count', op: 'min', from: 3, to: null, values: []}]};
    const ANC = {'@pop': 'anc'}, XIX = {'@from': '1801', '@to': '1900'}, XVIII = {'@from': '1701', '@to': '1800'};
    const gensList = (sel, list, word = g => `${g} générations`) => list.map(([g, l]) => [l || word(g), {[sel]: String(g)}]);
    const popList = (extra = {}) => [['Toute ma base', {...extra}], ['Mes ancêtres', {...extra, ...ANC}], ['Mes descendants', {...extra, '@pop': 'desc'}],
        ['Ma branche paternelle (côté père)', {...extra, '@pop': 'pat'}], ['Ma branche maternelle (côté mère)', {...extra, '@pop': 'mat'}]];
    const periods = (extra = {}) => [['Avant la Révolution (jusqu’en 1789)', {...extra, '@to': '1789'}], ['Au XVIIIe siècle', {...extra, ...XVIII}], ['Au XIXe siècle', {...extra, ...XIX}], ['Depuis 1900', {...extra, '@from': '1900'}]];
    const GEO = sel => [['Naissances par lieu', {[sel]: 'births'}], ['Naissances de mes ancêtres', {[sel]: 'births', ...ANC}], ['Décès par lieu', {[sel]: 'deaths'}], ['Mariages par lieu', {[sel]: 'marriages'}],
        ['Naissances, mariages et décès', {[sel]: 'all'}], ['Départs (nés ici, morts ailleurs)', {[sel]: 'departures'}], ['Arrivées (nés ailleurs, morts ici)', {[sel]: 'arrivals'}],
        ['Personnes différentes par lieu', {[sel]: 'people'}], ['Familles (patronymes différents) par lieu', {[sel]: 'surnames'}], ['Âge moyen au décès par lieu', {[sel]: 'age_death'}],
        ['Actes trouvés (événements avec une source)', {[sel]: 'sourced'}], ['Métiers (lieux où on les exerçait)', {[sel]: 'occupations'}], ['Recensements', {[sel]: 'census'}],
        ['Naissances au XIXe siècle', {[sel]: 'births', ...XIX}], ['Naissances avant la Révolution', {[sel]: 'births', '@to': '1789'}],
        ['Naissances des bûcherons pères d’au moins 3 enfants', {[sel]: 'births', '@rules': BUCHERONS}]];
    const C2EV = [['Naissances', {'[data-c2="ev"]': 'births'}], ['Naissances de mes ancêtres', {'[data-c2="ev"]': 'births', ...ANC}], ['Décès', {'[data-c2="ev"]': 'deaths'}], ['Mariages', {'[data-c2="ev"]': 'marriages'}],
        ['Résidences et recensements', {'[data-c2="ev"]': 'residences'}], ['Naissances, mariages et décès', {'[data-c2="ev"]': 'all'}], ['Tout au XIXe siècle', {'[data-c2="ev"]': 'all', ...XIX}], ['Tout, avant la Révolution', {'[data-c2="ev"]': 'all', '@to': '1789'}]];
    const N6 = k => `[data-n6="${k}"]`; // les panneaux de heritage-diagram-nouveaux.js
    const TYPES = '[data-gn-type]', EVT = ['birth', 'bapt', 'marriage', 'death', 'burial'];
    const DATES = [['Naissances et baptêmes', {[TYPES]: ['birth', 'bapt']}], ['Mariages', {[TYPES]: ['marriage']}], ['Décès et sépultures', {[TYPES]: ['death', 'burial']}],
        ['Naissances, mariages et décès', {[TYPES]: EVT}], ['Les anniversaires de mes ancêtres', {[TYPES]: ['birth', 'bapt'], ...ANC}], ['Mariages de mes ancêtres', {[TYPES]: ['marriage'], ...ANC}],
        ['Naissances au XIXe siècle', {[TYPES]: ['birth', 'bapt'], ...XIX}]];
    const VIE_POP = (extra = {}) => [...popList(extra), ['Au XIXe siècle', {...extra, ...XIX}], ['Au XVIIIe siècle', {...extra, ...XVIII}]];
    // 🔤 🔥 cartes du temps (heritage-diagram-cartes-plus.js) : « Quels événements »
    const CPEV = [['Naissances, mariages et décès', {'[data-cp="ev"]': 'all'}], ['Naissances', {'[data-cp="ev"]': 'births'}], ['Mariages', {'[data-cp="ev"]': 'marriages'}], ['Décès', {'[data-cp="ev"]': 'deaths'}], ['Résidences et recensements', {'[data-cp="ev"]': 'residences'}]];
    // D23–D38 (heritage-diagram-lot-a.js…) : « Personnes comptées »
    const DPL_ANC = {'[data-dpl="scope"]': 'anc'}, DPL_SCOPE = [['Toute ma base', {'[data-dpl="scope"]': ''}], ['Les ancêtres de la personne de départ', DPL_ANC]];
    const STEP = (sel, extra = {}) => [['Par siècle', {...extra, [sel]: '100'}], ['Par demi-siècle', {...extra, [sel]: '50'}], ['Par quart de siècle', {...extra, [sel]: '25'}], ['Par décennie', {...extra, [sel]: '10'}]];
    // les personnes pour les menus de choix à plusieurs (matrice de parenté, cousinages, frise des lieux)
    const idsAnc = n => async () => { const r = await api('diagram_genea', {what: 'fan', root: startId(), gens: Math.max(3, n)}); return (r.rows || []).filter(x => x.sosa < 2 ** n).map(x => x.id).slice(0, 20); };
    const idsSib = mode => async () => { if (!startId()) return []; const r = await api('diagram_more', {what: 'siblings', person: startId(), mode}); return (r.people || []).map(x => x.id).slice(0, 20); };
    const idsFamily = async () => { const [a, k] = await Promise.all([idsAnc(2)(), idsSib('children')().catch(() => [])]); return [...new Set([...a, ...k])].slice(0, 20); };

    const PANELS = {
        // ⏳ 📅 🧠 🎯 🫧 ⭕ (heritage-diagram-nouveaux.js) : des réglages combinés (qui, combien de générations, quoi, tri, « Autres », décédés seulement)
        hourglass: [['Ses parents et ses enfants', {[N6('up')]: '1', [N6('down')]: '1'}], ['Grands-parents et petits-enfants', {[N6('up')]: '2', [N6('down')]: '2'}], ['Le plus loin possible', {[N6('up')]: '8', [N6('down')]: '8'}],
            ['Ses ancêtres sur 5 générations, avec leurs métiers', {[N6('up')]: '5', [N6('down')]: '1', [N6('note')]: 'occ'}], ['Ses descendants sur 4 générations, avec leur commune', {[N6('up')]: '1', [N6('down')]: '4', [N6('note')]: 'place'}],
            ['Deux éventails, couleur de l’âge au décès', {[N6('up')]: '4', [N6('down')]: '3', [N6('shape')]: 'fans', [N6('value')]: 'age', [N6('color')]: 'value'}],
            ['Deux éventails, le nombre d’enfants', {[N6('up')]: '4', [N6('down')]: '3', [N6('shape')]: 'fans', [N6('value')]: 'kids', [N6('color')]: 'value'}],
            ['Les années de naissance (3 générations de chaque côté)', {[N6('up')]: '3', [N6('down')]: '3', [N6('value')]: 'birth'}], ['Pour partager : décédés seulement', {[N6('up')]: '4', [N6('down')]: '3', [N6('alive')]: 'dead'}]],
        gantt: [['Les vies de ses ancêtres (3 générations)', {[N6('who')]: 'anc', [N6('gens')]: '3'}], ['Sa famille proche', {[N6('who')]: 'fam'}], ['Les vies de ses descendants', {[N6('who')]: 'desc', [N6('gens')]: '3'}],
            ['Ses ancêtres sur 6 générations, côté père / côté mère', {[N6('who')]: 'anc', [N6('gens')]: '6', [N6('group')]: 'side', [N6('sort')]: 'birth'}],
            ['Sa lignée paternelle, par siècle', {[N6('who')]: 'pat', [N6('gens')]: '8', [N6('group')]: 'century', [N6('sort')]: 'birth'}], ['Sa lignée maternelle, par siècle', {[N6('who')]: 'mat', [N6('gens')]: '8', [N6('group')]: 'century', [N6('sort')]: 'birth'}],
            ['Les porteurs de son nom', {[N6('who')]: 'surname', [N6('group')]: 'century'}], ['Les gens nés dans sa commune', {[N6('who')]: 'born', [N6('group')]: 'last'}],
            ['Ses ancêtres, par métier', {[N6('who')]: 'anc', [N6('gens')]: '5', [N6('group')]: 'occ', [N6('label')]: 'name'}], ['Les vies les plus longues de ses ancêtres', {[N6('who')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'long', [N6('alive')]: 'dead'}]],
        mindmap: [['Ses enfants et petits-enfants', {[N6('by')]: 'kids', [N6('gens')]: '2'}], ['Sa descendance sur 4 générations, avec les dates', {[N6('by')]: 'kids', [N6('gens')]: '4', [N6('leaf')]: 'dates'}],
            ['Ses ancêtres, génération par génération', {[N6('by')]: 'ancgen', [N6('gens')]: '4'}], ['Ses ancêtres côté père et côté mère (5 générations)', {[N6('by')]: 'side', [N6('gens')]: '5', [N6('leaf')]: 'dates'}],
            ['Les métiers de ses ancêtres', {[N6('by')]: 'occ', [N6('among')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'n', [N6('min')]: '2'}], ['Les métiers de ses descendants', {[N6('by')]: 'occ', [N6('among')]: 'desc', [N6('gens')]: '4', [N6('sort')]: 'n'}],
            ['Les communes de naissance de ses ancêtres', {[N6('by')]: 'bplace', [N6('among')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'n', [N6('min')]: '2'}],
            ['Les communes de mariage de ses ancêtres', {[N6('by')]: 'mplace', [N6('among')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'n'}], ['Les communes de décès de ses ancêtres', {[N6('by')]: 'dplace', [N6('among')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'n'}],
            ['Les départements de ses ancêtres (en nombres)', {[N6('by')]: 'county', [N6('among')]: 'anc', [N6('gens')]: '8', [N6('leaf')]: 'count', [N6('sort')]: 'n'}],
            ['Les pays de ses ancêtres', {[N6('by')]: 'country', [N6('among')]: 'anc', [N6('gens')]: '10', [N6('leaf')]: 'count', [N6('sort')]: 'n'}],
            ['Les noms de famille de ses ancêtres', {[N6('by')]: 'last', [N6('among')]: 'anc', [N6('gens')]: '6', [N6('sort')]: 'n', [N6('min')]: '2'}],
            ['Ses ancêtres par siècle', {[N6('by')]: 'century', [N6('among')]: 'anc', [N6('gens')]: '10', [N6('sort')]: 'date', [N6('leaf')]: 'dates'}],
            ['Ses conjoints et leurs enfants', {[N6('by')]: 'spouses', [N6('leaf')]: 'dates'}], ['Ses frères et sœurs et leurs familles', {[N6('by')]: 'siblings'}],
            ['Ses sources et documents', {[N6('by')]: 'docs'}], ['Les événements de sa vie', {[N6('by')]: 'events', [N6('sort')]: 'date'}],
            ['Les migrations de ses ancêtres', {[N6('by')]: 'moves', [N6('among')]: 'anc', [N6('gens')]: '8', [N6('sort')]: 'n'}], ['Les religions dans sa famille', {[N6('by')]: 'religion', [N6('among')]: 'both', [N6('gens')]: '6'}],
            ['Les causes de décès de ses ancêtres', {[N6('by')]: 'cause', [N6('among')]: 'anc', [N6('gens')]: '8', [N6('sort')]: 'n'}]],
        radialbar: [['Les prénoms les plus donnés', {[N6('by')]: 'first', [N6('n')]: '10'}], ['Les noms de famille', {[N6('by')]: 'last', [N6('n')]: '10'}], ['Les métiers', {[N6('by')]: 'occ', [N6('n')]: '10'}], ['Les siècles de naissance', {[N6('by')]: 'century', [N6('n')]: '10', [N6('sort')]: 'az'}],
            ['Les prénoms de mes ancêtres', {[N6('by')]: 'first', [N6('among')]: 'anc', [N6('n')]: '15'}], ['Les métiers de mes ancêtres, avec « Autres »', {[N6('by')]: 'occ', [N6('among')]: 'anc', [N6('n')]: '10', [N6('others')]: '1'}],
            ['Les départements de naissance (en %)', {[N6('by')]: 'county', [N6('n')]: '10', [N6('unit')]: 'pct', [N6('others')]: '1'}], ['Les mois de naissance', {[N6('by')]: 'bmonth', [N6('n')]: '15'}],
            ['L’âge au décès', {[N6('by')]: 'agedeath', [N6('n')]: '15', [N6('sort')]: 'az'}], ['Les causes de décès', {[N6('by')]: 'cause', [N6('n')]: '10', [N6('others')]: '1'}],
            ['Les communes de décès de mes descendants', {[N6('by')]: 'dplace', [N6('among')]: 'desc', [N6('n')]: '10'}]],
        circlepack: [['Les noms de famille', {[N6('by')]: 'last', [N6('n')]: '15'}], ['Les communes de naissance', {[N6('by')]: 'bplace', [N6('n')]: '15'}], ['Les métiers', {[N6('by')]: 'occ', [N6('n')]: '15'}],
            ['Les noms, colorés par siècle', {[N6('by')]: 'last', [N6('n')]: '30', [N6('group')]: 'century'}], ['Les communes, colorées par département', {[N6('by')]: 'bplace', [N6('n')]: '30', [N6('group')]: 'county'}],
            ['Les métiers des hommes et des femmes', {[N6('by')]: 'occ', [N6('n')]: '30', [N6('group')]: 'gender'}], ['Les noms de mes ancêtres', {[N6('by')]: 'last', [N6('among')]: 'anc', [N6('n')]: '30', [N6('group')]: 'country'}],
            ['Les communes de mariage', {[N6('by')]: 'mplace', [N6('n')]: '20'}], ['Les prénoms, colorés par siècle', {[N6('by')]: 'first', [N6('n')]: '40', [N6('group')]: 'century'}],
            ['Les pays, avec « Autres »', {[N6('by')]: 'country', [N6('n')]: '8', [N6('others')]: '1'}]],
        rings: [['Les ancêtres trouvés par génération', {[N6('by')]: 'gens'}], ['Les fiches complètes', {[N6('by')]: 'facts'}], ['Ancêtres trouvés sur 8 générations', {[N6('by')]: 'gens', [N6('gens')]: '8'}],
            ['Côté père et côté mère (4 générations)', {[N6('by')]: 'side', [N6('gens')]: '4'}], ['Dates de naissance de mes ancêtres', {[N6('by')]: 'dates', [N6('gens')]: '6'}], ['Lieux de naissance de mes ancêtres', {[N6('by')]: 'places', [N6('gens')]: '6'}],
            ['Dates de décès de mes ancêtres', {[N6('by')]: 'deaths', [N6('gens')]: '6'}], ['Métiers de mes ancêtres', {[N6('by')]: 'occ', [N6('gens')]: '6'}], ['Les deux parents connus', {[N6('by')]: 'parents', [N6('gens')]: '6'}],
            ['Portraits de mes ancêtres', {[N6('by')]: 'portraits', [N6('gens')]: '5'}], ['Les fiches complètes de mes ancêtres', {[N6('by')]: 'facts', [N6('among')]: 'anc', [N6('gens')]: '8'}],
            ['Mes descendants : dates de naissance', {[N6('by')]: 'descgen', [N6('gens')]: '4'}]],
        fan: [['Taux de recherche de mes ancêtres (5 générations)', {'[data-gn="gens"]': '5', '[data-gn="by"]': 'score'}], ['Régions de naissance (6 générations)', {'[data-gn="gens"]': '6', '[data-gn="by"]': 'state'}],
            ['Départements de naissance (6 générations)', {'[data-gn="gens"]': '6', '[data-gn="by"]': 'county'}], ['Pays de naissance (8 générations)', {'[data-gn="gens"]': '8', '[data-gn="by"]': 'country'}],
            ['Communes de naissance (5 générations)', {'[data-gn="gens"]': '5', '[data-gn="by"]': 'birth_place'}], ['Métiers de mes ancêtres (5 générations)', {'[data-gn="gens"]': '5', '[data-gn="by"]': 'occupation'}],
            ['Siècles de naissance (8 générations)', {'[data-gn="gens"]': '8', '[data-gn="by"]': 'century'}], ['Noms de famille (6 générations)', {'[data-gn="gens"]': '6', '[data-gn="by"]': 'last'}],
            ['Hommes et femmes (4 générations)', {'[data-gn="gens"]': '4', '[data-gn="by"]': 'gender'}], ['Le plus loin possible (10 générations)', {'[data-gn="gens"]': '10', '[data-gn="by"]': 'score'}]],
        sunburst: [['Ses enfants et petits-enfants', {'[data-gn="gens"]': '2'}], ['3 générations', {'[data-gn="gens"]': '3'}], ['4 générations', {'[data-gn="gens"]': '4'}], ['5 générations', {'[data-gn="gens"]': '5'}], ['Toute la descendance connue (8 générations)', {'[data-gn="gens"]': '8'}]],
        icicle: [['Ses enfants et petits-enfants', {'[data-c2="gens"]': '2'}], ['3 générations', {'[data-c2="gens"]': '3'}], ['4 générations', {'[data-c2="gens"]': '4'}], ['6 générations', {'[data-c2="gens"]': '6'}], ['Toute la descendance connue (10 générations)', {'[data-c2="gens"]': '10'}]],
        network: [['Ses liens directs (témoins, parrains, marraines)', {'[data-gn="depth"]': '1'}], ['Ses liens et les liens de ses liens', {'[data-gn="depth"]': '2'}], ['Tous les liens de ma base', {'[data-gn="depth"]': 'all'}]],
        arcs: [['Mariages entre familles (noms)', {'[data-gn="src"]': 'marriages'}], ['Implexe : un même ancêtre par plusieurs chemins', {'[data-gn="src"]': 'implexe'}], ['Témoins, parrains et marraines', {'[data-gn="src"]': 'witness'}]],
        venn: [['Mes ancêtres et les fiches avec une source', {'[data-gn-sets] input[type=checkbox]': ['sosa', 'sourced']}], ['Avec un portrait, avec une source', {'[data-gn-sets] input[type=checkbox]': ['photo', 'sourced']}],
            ['Mes ancêtres, avec portrait, avec source', {'[data-gn-sets] input[type=checkbox]': ['sosa', 'photo', 'sourced']}], ['Vivants, avec un portrait, avec une source', {'[data-gn-sets] input[type=checkbox]': ['living', 'photo', 'sourced']}],
            ['Mes ancêtres, hommes, avec source', {'[data-gn-sets] input[type=checkbox]': ['sosa', 'male', 'sourced']}]],
        calendar: DATES, monthrose: DATES,
        spiral: [['Les vies de toute ma base', {'[data-gn="what"]': 'lives'}], ['Les vies de mes ancêtres', {'[data-gn="what"]': 'lives', ...ANC}], ['Naissances, mariages et décès', {'[data-gn="what"]': 'events', [TYPES]: EVT}],
            ['Naissances seulement', {'[data-gn="what"]': 'events', [TYPES]: ['birth', 'bapt']}], ['Mariages seulement', {'[data-gn="what"]': 'events', [TYPES]: ['marriage']}], ['Décès seulement', {'[data-gn="what"]': 'events', [TYPES]: ['death', 'burial']}]],
        choropleth: GEO('[data-dgm-what]'), bubblemap: GEO('[data-dgm-what]'), cartogram: GEO('[data-dgm-what]'),
        flowmap: [['Lieu de naissance → lieu de décès', {'[data-dgm-what]': 'birth_death'}], ['Lieu de naissance → lieu du mariage', {'[data-dgm-what]': 'birth_marriage'}], ['D’une génération à l’autre', {'[data-dgm-what]': 'generation'}],
            ['Mes ancêtres : naissance → décès', {'[data-dgm-what]': 'birth_death', ...ANC}], ['Mes ancêtres : d’une génération à l’autre', {'[data-dgm-what]': 'generation', ...ANC}], ['Au XIXe siècle : naissance → décès', {'[data-dgm-what]': 'birth_death', ...XIX}]],
        dotmap: C2EV, hexmap: C2EV,
        storymap: [['Sa vie : les étapes avec un lieu', {'[data-c2="noplace"]': false}], ['Sa vie : toutes les étapes (même sans lieu)', {'[data-c2="noplace"]': true}]],
        godnames: [['Toute ma base', {}], ['Mes ancêtres', ANC], ['Avant la Révolution', {'@to': '1789'}], ['Au XIXe siècle', XIX]],
        causesun: [['Toute ma base', {}], ['Mes ancêtres', ANC], ['Mes descendants', {'@pop': 'desc'}], ['Avant 1900', {'@to': '1900'}], ['Depuis 1900', {'@from': '1900'}]],
        genbars: gensList('[data-dm="gens"]', [[3, 'Mes parents et grands-parents (3 générations)'], [4], [5], [6], [8], [10, 'Le plus loin possible (10 générations)']]),
        crises: [['Année par année', {'[data-dm="step"]': '1'}], ['Par 5 ans', {'[data-dm="step"]': '5'}], ['Par 10 ans', {'[data-dm="step"]': '10'}], ['Le XVIIIe siècle, année par année', {'[data-dm="step"]': '1', ...XVIII}],
            ['Le XIXe siècle, année par année', {'[data-dm="step"]': '1', ...XIX}], ['Mes ancêtres, par 5 ans', {'[data-dm="step"]': '5', ...ANC}]],
        siblings: [['Sa fratrie (elle comprise)', {'[data-dm="mode"]': 'siblings'}], ['Ses enfants', {'[data-dm="mode"]': 'children'}]],
        alivepyr: [[1700, 60], [1789, 60], [1800, 60], [1850, 60], [1900, 60], [1914, 60], [1950, 80], [NOW, 0]].map(([y, u]) => [y === NOW ? 'Qui vit aujourd’hui' : `Qui vivait en ${y}`, {'[data-dm="year"]': String(y), '[data-dm="unk"]': String(u)}]),
        accordion: [['Ses frères et sœurs (1 génération)', {'[data-dm="gens"]': '1'}], ['Ses cousins germains (2 générations)', {'[data-dm="gens"]': '2'}], ['Ses cousins issus de germains (3 générations)', {'[data-dm="gens"]': '3'}], ['4 générations', {'[data-dm="gens"]': '4'}], ['5 générations', {'[data-dm="gens"]': '5'}]],
        cousinage: [['Les cousins germains (2 générations)', {'[data-dm="gens"]': '2', '[data-dm="links"]': ''}], ['Les cousins issus de germains (3 générations)', {'[data-dm="gens"]': '3', '[data-dm="links"]': ''}],
            ['Jusqu’à 4 générations, tous les liens', {'[data-dm="gens"]': '4', '[data-dm="links"]': 'all'}], ['Jusqu’à 6 générations, tous les liens', {'[data-dm="gens"]': '6', '[data-dm="links"]': 'all'}]],
        kinmatrix: [['Moi, mes parents et mes grands-parents', {'pk:dm_ids': idsAnc(3)}], ['Moi et mes parents', {'pk:dm_ids': idsAnc(2)}], ['Ma fratrie', {'pk:dm_ids': idsSib('siblings')}], ['Mes parents, moi et mes enfants', {'pk:dm_ids': idsFamily}]],
        surnametree: gensList('[data-dm="gens"]', [[4], [6], [8], [10], [14, 'Le plus loin possible (14 générations)']]),
        ancestorgrid: [['Ce que je sais (6 générations)', {'[data-dm="gens"]': '6', '[data-dm="by"]': 'complete'}], ['Taux de recherche (8 générations)', {'[data-dm="gens"]': '8', '[data-dm="by"]': 'score'}],
            ['Régions de naissance (6 générations)', {'[data-dm="gens"]': '6', '[data-dm="by"]': 'state'}], ['Siècles de naissance (8 générations)', {'[data-dm="gens"]': '8', '[data-dm="by"]': 'century'}],
            ['Métiers (5 générations)', {'[data-dm="gens"]': '5', '[data-dm="by"]': 'occupation'}], ['Noms de famille (6 générations)', {'[data-dm="gens"]': '6', '[data-dm="by"]': 'last'}], ['Hommes et femmes (5 générations)', {'[data-dm="gens"]': '5', '[data-dm="by"]': 'gender'}]],
        chord: [['Les villages des deux époux (10 lieux)', {'[data-dm="mode"]': 'spouses', '[data-dm="top"]': '10'}], ['Les villages des deux époux (20 lieux)', {'[data-dm="mode"]': 'spouses', '[data-dm="top"]': '20'}],
            ['Le village de chacun → le lieu du mariage (10 lieux)', {'[data-dm="mode"]': 'marriage', '[data-dm="top"]': '10'}], ['Les 6 villages principaux', {'[data-dm="mode"]': 'spouses', '[data-dm="top"]': '6'}]],
        violin: [['Âge au décès, par siècle', {'[data-dm="what"]': 'ages_death', '[data-dm="by"]': 'century'}], ['Âge au décès, femmes et hommes', {'[data-dm="what"]': 'ages_death', '[data-dm="by"]': 'group'}],
            ['Âge au mariage, par siècle', {'[data-dm="what"]': 'ages_marriage', '[data-dm="by"]': 'century'}], ['Âge au mariage, femmes et hommes', {'[data-dm="what"]': 'ages_marriage', '[data-dm="by"]': 'group'}],
            ['Mes ancêtres : âge au décès, par siècle', {'[data-dm="what"]': 'ages_death', '[data-dm="by"]': 'century', ...ANC}]],
        faknown: [['Ses grands-parents et ses petits-enfants', {'[data-dfa="up"]': '2', '[data-dfa="down"]': '2'}], ['Quatre générations d’ancêtres', {'[data-dfa="up"]': '4', '[data-dfa="down"]': '0'}],
            ['Six générations d’ancêtres', {'[data-dfa="up"]': '6', '[data-dfa="down"]': '0'}], ['Ses descendants sur 4 générations', {'[data-dfa="up"]': '0', '[data-dfa="down"]': '4'}], ['Trois générations de chaque côté', {'[data-dfa="up"]': '3', '[data-dfa="down"]': '3'}]],
        fasurvie: [['Une courbe par siècle de naissance', {'[data-dfa="by"]': 'century'}], ['Femmes et hommes', {'[data-dfa="by"]': 'sex'}], ['Branche paternelle et maternelle', {'[data-dfa="by"]': 'branch'}],
            ['Mes ancêtres, génération par génération', {'[data-dfa="by"]': 'gen', ...ANC}], ['Une seule courbe pour toute ma base', {'[data-dfa="by"]': 'all'}], ['Nés au XIXe siècle, femmes et hommes', {'[data-dfa="by"]': 'sex', ...XIX}]],
        fametiers: [['Père → fils, sur 3 générations', {'[data-dfa="chain"]': 'male', '[data-dfa="gens"]': '3'}], ['Père → fils, sur 5 générations', {'[data-dfa="chain"]': 'male', '[data-dfa="gens"]': '5'}],
            ['Parents → enfants, sur 3 générations', {'[data-dfa="chain"]': 'parent', '[data-dfa="gens"]': '3'}], ['Mes ancêtres : père → fils', {'[data-dfa="chain"]': 'male', '[data-dfa="gens"]': '4', ...ANC}]],
        famariages: popList(), viedurees: VIE_POP(), vieveuvage: VIE_POP(), vieparents: VIE_POP(), vieecart: VIE_POP(),
        faimplexe: gensList('[data-dfa="gens"]', [[6], [8], [10], [12], [16], [20]]),
        famois: [['Toute ma base', {}], ['Mes ancêtres', ANC], ...periods()],
        fanaiss: [['Les 5 mères qui ont eu le plus d’enfants', {'[data-dfa="mode"]': 'all', '[data-dfa="top"]': '5'}], ['Les 10 mères qui ont eu le plus d’enfants', {'[data-dfa="mode"]': 'all', '[data-dfa="top"]': '10'}],
            ['Les mères parmi mes ancêtres', {'[data-dfa="mode"]': 'anc', '[data-dfa="top"]': '10'}]],
        falieux: [['Mes ancêtres sur 2 générations', {'[data-dfa="mode"]': 'anc', '[data-dfa="gens"]': '2'}], ['Mes ancêtres sur 3 générations', {'[data-dfa="mode"]': 'anc', '[data-dfa="gens"]': '3'}],
            ['Mes ancêtres sur 4 générations', {'[data-dfa="mode"]': 'anc', '[data-dfa="gens"]': '4'}], ['Ses parents, elle et ses enfants', {'[data-dfa="mode"]': 'family'}]],
        vieenfants: [...STEP('[data-dvi="step"]'), ['Mes ancêtres, par siècle', {'[data-dvi="step"]': '100', ...ANC}], ['Au XIXe siècle, par décennie', {'[data-dvi="step"]': '10', ...XIX}]],
        viesaisons: [...STEP('[data-dvi="step"]'), ['Mes ancêtres, par siècle', {'[data-dvi="step"]': '100', ...ANC}]],
        viefratries: [['Les 20 couples qui ont eu le plus d’enfants', {'[data-dvi="top"]': '20', '[data-dvi="adult"]': '15'}], ['Les 40 couples', {'[data-dvi="top"]': '40', '[data-dvi="adult"]': '15'}],
            ['Adulte à 21 ans (majorité d’autrefois)', {'[data-dvi="top"]': '20', '[data-dvi="adult"]': '21'}], ['Mes ancêtres', {'[data-dvi="top"]': '20', '[data-dvi="adult"]': '15', ...ANC}], ['Au XIXe siècle', {'[data-dvi="top"]': '20', '[data-dvi="adult"]': '15', ...XIX}]],
        vieavant: [['Par siècle, moins de 8 mois', {'[data-dvi="step"]': '100', '[data-dvi="limit"]': '8'}], ['Par demi-siècle, moins de 8 mois', {'[data-dvi="step"]': '50', '[data-dvi="limit"]': '8'}],
            ['Par décennie, moins de 8 mois', {'[data-dvi="step"]': '10', '[data-dvi="limit"]': '8'}], ['Très tôt : moins de 7 mois, par siècle', {'[data-dvi="step"]': '100', '[data-dvi="limit"]': '7'}], ['Mes ancêtres, par siècle', {'[data-dvi="step"]': '100', '[data-dvi="limit"]': '8', ...ANC}]],
        vieberceau: [['Depuis son lieu de naissance (8 générations)', {'[data-dvi="gens"]': '8', '[data-dvi="ref"]': 'root'}], ['Depuis son lieu de naissance (5 générations)', {'[data-dvi="gens"]': '5', '[data-dvi="ref"]': 'root'}],
            ['Depuis le berceau des plus anciens (10 générations)', {'[data-dvi="gens"]': '10', '[data-dvi="ref"]': 'oldest'}], ['Le plus loin possible (14 générations)', {'[data-dvi="gens"]': '14', '[data-dvi="ref"]': 'root'}]],
        viesigner: STEP('[data-dvi="step"]'),
        viepreuves: gensList('[data-dvi="gens"]', [[4], [6], [8], [10], [12]]),
        vieregistres: [['Les 8 communes les plus suivies', {'[data-dvi="top"]': '8'}], ['12 communes', {'[data-dvi="top"]': '12'}], ['20 communes', {'[data-dvi="top"]': '20'}], ['40 communes', {'[data-dvi="top"]': '40'}]],
        chromo: [['Tous les segments', {'[data-dac="min"]': '0'}], ['Segments d’au moins 7 cM (les plus sûrs)', {'[data-dac="min"]': '7'}], ['Segments d’au moins 10 cM', {'[data-dac="min"]': '10'}], ['Gros segments (20 cM et plus)', {'[data-dac="min"]': '20'}]],
        cmruler: [['Toutes les correspondances (150 au plus)', {'[data-dac="min"]': '0', '[data-dac="max"]': '150'}], ['Au moins 20 cM (150 au plus)', {'[data-dac="min"]': '20', '[data-dac="max"]': '150'}],
            ['Cousins proches (90 cM et plus)', {'[data-dac="min"]': '90', '[data-dac="max"]': '3000'}], ['Au moins 50 cM, toutes', {'[data-dac="min"]': '50', '[data-dac="max"]': '3000'}]],
        // les types venus ensuite (cartes du temps, lots A et B, D23–D38…) : leurs panneaux propres ont aussi leur « Graphique »
        surnamemap: CPEV, heatdecades: CPEV,
        dnamap: [['Sans le nom des correspondances', {'[data-cp="names"]': false}], ['Avec le nom des correspondances (pas pour un export partagé)', {'[data-cp="names"]': true}]],
        researchmap: [['Tout : vu, en partie, à chercher', {'[data-cp="rstate"]': ''}], ['Seulement ce qui reste à faire', {'[data-cp="rstate"]': 'todo'}], ['Seulement ce qui a été vu', {'[data-cp="rstate"]': 'seen'}]],
        censusgrid: popList(), proofmap: popList(),
        lexis: [...popList(), ...periods()], ternary: [...popList(), ...periods()], namevariants: [...popList(), ...periods()],
        wordtree: [['Ce qui suit', {'[data-lotc="dir"]': 'after'}], ['Ce qui précède', {'[data-lotc="dir"]': 'before'}]],
        dplkin: [['Tous les ancêtres répétés', {'[data-dla="closest"]': ''}], ['Le plus proche seulement', {'[data-dla="closest"]': '1'}]],
        dplgrav: gensList('[data-dpl="gens"]', [[3], [4], [5], [6], [8]]), dplgenmap: gensList('[data-dpl="gens"]', [[3], [4], [5], [6], [8]]),
        dplcomp: gensList('[data-dpl="gens"]', [[4], [5], [6], [8], [10]]), dplahn: gensList('[data-dpl="gens"]', [[2], [3], [4], [5], [6], [8]]),
        dplleeds: [['Cousins proches (90 cM et plus)', {'[data-dpl="lo"]': '90', '[data-dpl="hi"]': '3000'}], ['Au moins 50 cM, toutes', {'[data-dpl="lo"]': '50', '[data-dpl="hi"]': '3000'}]],
        dplwheel: [['Les personnes en vie (et leurs mariages)', {'[data-dpl="who"]': 'living'}], ['Mes ancêtres', {'[data-dpl="who"]': 'anc'}], ['Toute ma base', {'[data-dpl="who"]': 'all'}]],
        dplbarline: [...STEP('[data-dpl="step"]'), ['Mes ancêtres, par siècle', {'[data-dpl="step"]': '100', ...DPL_ANC}]],
        dpldiv: [['Décès ↔ naissances', {'[data-dpl="pair"]': 'bd'}], ['Naissances : filles ↔ garçons', {'[data-dpl="pair"]': 'sex'}], ['Mes ancêtres, par siècle', {'[data-dpl="step"]': '100', ...DPL_ANC}]],
        dplhills: STEP('[data-dpl="step"]').filter(([, s]) => s['[data-dpl="step"]'] !== '100'), // (pas de « par siècle » pour les collines des noms)
        dplpar: DPL_SCOPE, dplstep: DPL_SCOPE,
        // 🗺️ cartes en plus, vague 2 (heritage-diagram-cartes-plus2.js) : « ✏️ Sur mesure » reste en tête du menu
        trademap: [['Par grand secteur (12)', {'[data-cq="classify"]': ''}], ['Par famille de métiers du dictionnaire (18)', {'[data-cq="classify"]': 'domain'}], ['Un métier et ses variantes…', {'[data-cq="classify"]': 'one'}],
            ['Mes ancêtres seulement', {'[data-cq="pop"]': 'anc'}], ['Au XIXe siècle', {'[data-cq="from"]': '1801'}], ['Les hommes', {'[data-cq="sex"]': 'm'}], ['Les femmes', {'[data-cq="sex"]': 'f'}]],
        mirrormap: [['Côté père / côté mère', {'[data-cq="side"]': 'pat'}], ['Mes quatre grands-parents (4 couleurs)', {'[data-cq="side"]': 'grand'}], ['Deux personnes au choix', {'[data-cq="side"]': 'two'}],
            ['Deux noms de famille', {'[data-cq="side"]': 'names'}], ['Côté père / côté mère, avant la Révolution', {'[data-cq="side"]': 'pat', '[data-cq="period"]': '-1789'}]],
        lifearea: [['Mes ancêtres, 8 générations', {'[data-cq="group"]': 'gen', '[data-cq="gens"]': '8'}], ['Le plus loin possible (14 générations)', {'[data-cq="group"]': 'gen', '[data-cq="gens"]': '14'}],
            ['Toute ma base, siècle par siècle', {'[data-cq="group"]': 'century'}], ['Côté père et côté mère (deux couleurs)', {'[data-cq="group"]': 'gen', '[data-cq="colors"]': 'side'}], ['Une vie (les étapes d’une personne)', {'[data-cq="group"]': 'person'}]],
        linkmap: [['Parrains et marraines des baptêmes', {'[data-cq="roles"]': ['parrain', 'marraine']}], ['Témoins des mariages', {'[data-cq="roles"]': ['témoin']}],
            ['Tous les liens (parrains, témoins, déclarants…)', {'[data-cq="roles"]': ['parrain', 'marraine', 'témoin', 'déclarant', 'voisin', 'curé']}], ['Autour de mes ancêtres', {'[data-cq="roles"]': ['parrain', 'marraine', 'témoin'], '[data-cq="pop"]': 'anc'}],
            ['Avant la Révolution', {'[data-cq="roles"]': ['parrain', 'marraine'], '[data-cq="yto"]': '1789'}], ['Au XIXe siècle', {'[data-cq="roles"]': ['parrain', 'marraine'], '[data-cq="yfrom"]': '1801', '[data-cq="yto"]': '1900'}]],
        crisismap: [['Toute ma base', {'[data-cq="pop"]': 'all', '[data-cq="kids"]': ''}], ['Mes ancêtres et leurs familles', {'[data-cq="pop"]': 'anc'}], ['Les enfants à part (moins de 10 ans)', {'[data-cq="kids"]': 'apart'}],
            ['Le XVIIIe siècle', {'[data-cq="period"]': '1700'}], ['Le XIXe siècle', {'[data-cq="period"]': '1800'}]],
        quarters: [['8 quartiers (arrière-grands-parents)', {'[data-dla="gens"]': '3'}], ['16 quartiers', {'[data-dla="gens"]': '4'}], ['32 quartiers', {'[data-dla="gens"]': '5'}]],
        // les sortes « manquantes » (heritage-diagram-manquants.js) : leurs propres cases (data-dgm), des points de départ tout prêts
        parsets: [['Né à → métier → mort à', {'[data-dgm="a"]': 'bplace', '[data-dgm="b"]': 'occ', '[data-dgm="c"]': 'dplace'}], ['Siècle → métier → âge au décès', {'[data-dgm="a"]': 'century', '[data-dgm="b"]': 'occ', '[data-dgm="c"]': 'age'}],
            ['Nom de famille → lieu de naissance → mort au même lieu ?', {'[data-dgm="a"]': 'surname', '[data-dgm="b"]': 'bplace', '[data-dgm="c"]': 'moved'}]],
        uncertain: [['Seulement les dates approchées', {'[data-dgm="what"]': 'fuzzy'}], ['Toutes les dates (sûres et approchées)', {'[data-dgm="what"]': 'all'}]],
        lifespans: [['Une couleur par nom de famille', {'[data-dgm="g"]': 'surname'}], ['Une couleur par siècle', {'[data-dgm="g"]': 'century'}], ['Hommes et femmes', {'[data-dgm="g"]': 'sex'}]],
        density: [['Les âges au décès, par siècle', {'[data-dgm="g"]': 'century'}], ['Hommes et femmes', {'[data-dgm="g"]': 'sex'}], ['Tous ensemble', {'[data-dgm="g"]': ''}]],
        stemleaf: [['Hommes et femmes, dos à dos', {'[data-dgm="two"]': 'sex'}], ['Tout le monde ensemble', {'[data-dgm="two"]': ''}]],
        tally: [['Les naissances par décennie', {'[data-dgm="k"]': 'decade'}], ['Les prénoms', {'[data-dgm="k"]': 'first'}], ['Les villages de naissance', {'[data-dgm="k"]': 'bplace'}]],
        chordlines: [['Les mariages entre noms de famille', {'[data-dgm="by"]': 'surname'}], ['Les mariages entre lieux de naissance', {'[data-dgm="by"]': 'bplace'}]],
        unitdots: [['Par décennie, hommes et femmes', {'[data-dgm="c"]': 'decade', '[data-dgm="g"]': 'sex'}], ['Par siècle, une couleur par nom', {'[data-dgm="c"]': 'century', '[data-dgm="g"]': 'surname'}], ['Par âge au décès', {'[data-dgm="c"]': 'age', '[data-dgm="g"]': 'sex'}]],
        proparea: [['Les villages de naissance', {'[data-dgm="k"]': 'bplace'}], ['Les noms de famille', {'[data-dgm="k"]': 'surname'}], ['Les prénoms', {'[data-dgm="k"]': 'first'}], ['Les métiers', {'[data-dgm="k"]': 'occ'}]],
        radialcol: [['Le mois des naissances', {'[data-dgm="what"]': 'bt'}], ['Le mois des décès', {'[data-dgm="what"]': 'dt'}]],
        stackarea: [['Une couleur par nom de famille', {'[data-dgm="g"]': 'surname'}], ['Hommes et femmes', {'[data-dgm="g"]': 'sex'}], ['Par lieu de naissance', {'[data-dgm="g"]': 'bplace'}]],
        // les trois sortes qu'on écrit soi-même : un modèle vide (dit tel quel, rien d'inventé) ou les vrais faits de la fiche ouverte
        flowtext: [['Modèle vide à remplir', {'[data-dgm="tpl"]': 'blank'}], ['Les actes de la personne ouverte (trouvés, à chercher)', {'[data-dgm="tpl"]': 'acts'}]],
        timetable: [['Modèle vide à remplir', {'[data-dgm="tpl"]': 'blank'}], ['Les événements avec une heure, de la personne ouverte', {'[data-dgm="tpl"]': 'hours'}]],
        annotated: [['Modèle vide à remplir', {'[data-dgm="tpl"]': 'blank'}], ['Le portrait de la personne ouverte et ses événements', {'[data-dgm="tpl"]': 'person'}]],
    };
    const GO = '[data-gn-go], [data-n6-go], [data-dm-go], [data-dfa-go], [data-dgm-go], [data-c2-go], [data-dac-go], [data-cp-go], [data-lotc-go], [data-dpl-go], [data-dla-go], [data-cq-go], [data-lay-go]';

    /** les valeurs à poser : une fonction est appelée (personnes calculées) */
    const fire = el => { el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); };
    function setVal(el, v) {
        if (!el) return;
        if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked === !!v) return; el.checked = !!v; return fire(el); }
        const s = String(v ?? '');
        if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === s)) return; // pas cette valeur ici (un test ADN…) : on laisse
        if (el.value === s) return;
        el.value = s; fire(el);
    }
    const find = (pane, sel) => sel === '@rules' ? [...pane.querySelectorAll('[data-dgo-box] [data-crit]')] : sel.startsWith('@') ? [...pane.querySelectorAll(`[data-dgo-box] [data-dgo="${sel.slice(1)}"]`)]
        : sel.startsWith('pk:') ? [...pane.querySelectorAll(`input[name="${sel.slice(3)}"]`)].map(i => i.closest('.pk')).filter(Boolean) : [...pane.querySelectorAll(sel)];
    const readVal = (el, sel) => sel === '@rules' ? JSON.stringify(el._crit?.get() || {match: 'all', rules: []}) : sel.startsWith('pk:') ? (el.querySelector('input[type=hidden]')?.value || '') : el.type === 'checkbox' ? el.checked : el.value;
    async function applySet(pane, set, snap) {
        // ce que règle un autre point de départ et pas celui-ci revient comme à l'ouverture
        const all = {...Object.fromEntries(Object.keys(snap).map(k => [k, undefined])), ...set};
        for (const [sel, v0] of Object.entries(all)) {
            const els = find(pane, sel); if (!els.length) continue;
            if (sel === '@rules') { // les critères : posés dans le composant (↶ les défait)
                const v = v0 === undefined ? JSON.parse(snap[sel] || '{"rules":[]}') : v0;
                els.forEach(el => { if (el._crit && JSON.stringify(el._crit.get()) !== JSON.stringify(ext.criteria?.norm?.(v) || v)) el._crit.set(v, {keepHistory: true}); });
                continue;
            }
            if (v0 === undefined) { // retour à l'ouverture
                const old = snap[sel];
                if (sel.startsWith('pk:')) { els.forEach(pk => PK()?.pickerSet?.(pk, old ? String(old).split(',').map(Number).filter(Boolean) : [])); continue; }
                if (Array.isArray(old)) els.forEach((el, i) => setVal(el, old[i])); else els.forEach(el => setVal(el, old));
                continue;
            }
            const v = typeof v0 === 'function' ? await v0() : v0;
            if (sel.startsWith('pk:')) { els.forEach(pk => { PK()?.pickerSet?.(pk, Array.isArray(v) ? v : v ? [v] : []); pk.dispatchEvent(new CustomEvent('picker-change', {bubbles: true, detail: {name: sel.slice(3), value: (Array.isArray(v) ? v : [v]).join(',')}})); }); continue; }
            if (Array.isArray(v)) els.forEach(el => setVal(el, v.includes(el.value)));
            else els.forEach(el => setVal(el, v));
        }
    }
    /** les réglages du panneau qu'un point de départ peut régler : [sélecteur, menu] (ni le bloc commun, ni les menus de personnes, ni « Graphique ») */
    function panelSelects(pane) {
        const out = [], seen = new Set();
        pane.querySelectorAll('select').forEach(el => {
            if (el.closest('[data-dgo-box], .h-dgg, .pk, [data-dgo-count]') || el.options.length < 2 || el.disabled) return;
            const at = [...el.attributes].find(a => a.name.startsWith('data-') && !/^data-(help|dgg)/.test(a.name)); if (!at) return;
            const sel = at.value ? `[${at.name}="${at.value}"]` : `[${at.name}]`;
            if (seen.has(sel) || pane.querySelectorAll(sel).length !== 1) return; seen.add(sel); out.push([sel, el]);
        });
        return out;
    }
    /** des points de départ en plus pour un panneau qui en a peu (moins de 8) : chaque autre choix d'un menu, puis deux menus combinés,
     *  tirés des menus du panneau tels qu'ils sont (leurs textes, déjà dans la langue de l'écran) ; jamais deux fois le même réglage */
    function autoSets(pane, list, want = 10) {
        if (list.length >= 8) return [];
        const S = panelSelects(pane), have = new Set(list.map(([, x]) => JSON.stringify(x))), out = [];
        const labelOf = el => { const l = el.closest('label'); return l ? [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : ''; };
        const others = el => [...el.options].filter(o => o.value !== el.value && !o.disabled).slice(0, 6);
        const add = (name, set) => { const k = JSON.stringify(set); if (have.has(k) || list.length + out.length >= want) return; have.add(k); out.push([name, set]); };
        S.forEach(([sel, el]) => others(el).forEach(o => add(`${labelOf(el) ? labelOf(el) + ' : ' : ''}${o.textContent.trim()}`, {[sel]: o.value})));
        for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) others(S[i][1]).forEach(a => others(S[j][1]).forEach(b => add(`${a.textContent.trim()} · ${b.textContent.trim()}`, {[S[i][0]]: a.value, [S[j][0]]: b.value})));
        return out;
    }
    /* Les points de départ qui règlent le bloc commun « Ce qu'on compte » ajouté au panneau d'un type (« @what » : sa mesure, « @by », « @series »…),
     * mis à la suite de ceux du type (qui ne règlent que les champs de son propre panneau) : 🌸 saisons et ➰ flux, 🚩 drapeaux (« Qui est compté »,
     * heritage-diagram-options.js MAPS et wirePeople), 〰️ courbes compactes, 🎯 barres radiales superposées, 🌞 soleil hiérarchique (countBlock). */
    const MORE = {
        seasonsmap: [['Les enfants morts avant 5 ans (mois du décès)', {'@what': 'p_infant'}], ['Les naissances de mes ancêtres', {'@what': 'p_anc'}], ['Les naissances des filles', {'@what': 'p_women'}],
            ['Les contrats de mariage', {'@what': 'ev_marc'}], ['Les recensements', {'@what': 'ev_cens'}], ['Les départs (naissance ici, décès ailleurs)', {'@what': 'mv_dep'}]],
        flowsmap: [['Les hommes, par département', {'[data-cq="level"]': 'dep', '@what': 'p_men'}], ['Les femmes, par département', {'[data-cq="level"]': 'dep', '@what': 'p_women'}],
            ['Mes ancêtres côté père, par région', {'[data-cq="level"]': 'reg', '@what': 'p_pat'}], ['Mes ancêtres côté mère, par région', {'[data-cq="level"]': 'reg', '@what': 'p_mat'}],
            ['Les centenaires, par commune', {'[data-cq="level"]': 'place', '@what': 'p_cent'}]],
        flagmap: [['Le pays d’origine des hommes', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_men'}], ['Le pays d’origine des femmes', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_women'}],
            ['Le pays d’origine des arrivants (nés ailleurs)', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'mv_arr'}], ['Le pays d’origine de mes ancêtres côté mère', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_mat'}]],
        n1horizon: [['Naissances par décennie, une courbe par département', {'@what': 'births', '@by': 'decade', '@series': 'county'}], ['Décès par décennie, hommes et femmes', {'@what': 'deaths', '@by': 'decade', '@series': 'sex'}],
            ['Mes ancêtres par décennie, côté père et côté mère', {'@what': 'persons', '@pop': 'anc', '@by': 'decade', '@series': 'branch'}], ['Mariages par année, une courbe par pays', {'@what': 'marriages', '@by': 'year', '@series': 'country'}]],
        radialstack: [['Naissances par siècle, hommes et femmes', {'@what': 'persons', '@by': 'century', '@series': 'sex'}], ['Métiers, par siècle', {'@what': 'persons', '@by': 'occupation', '@series': 'century', '@limit': '6'}],
            ['Mes ancêtres par génération, côté père et côté mère', {'@what': 'persons', '@pop': 'anc', '@by': 'generation', '@series': 'branch'}], ['Décès par département, par siècle', {'@what': 'deaths', '@by': 'county', '@series': 'century', '@limit': '6'}]],
        sunhier: [['Départements › siècles (naissances)', {'@what': 'births', '@by': 'county', '@series': 'century'}], ['Pays › sexe (personnes)', {'@what': 'persons', '@by': 'country', '@series': 'sex'}],
            ['Noms de famille › côté père / côté mère (mes ancêtres)', {'@what': 'persons', '@pop': 'anc', '@by': 'last_name', '@series': 'branch'}]]};
    /** les points de départ d'un type : les siens, puis ceux du bloc commun quand il est dans le panneau */
    const listOf = (kind, pane) => [...(PANELS[kind] || []), ...(MORE[kind] && pane?.querySelector?.('[data-dgo-box]') ? MORE[kind] : [])];
    /** « Graphique » en tête d'un panneau propre ; rien à faire pour un type sans points de départ */
    function mount(pane, kind, {onApply = null} = {}) {
        const own = listOf(kind, pane); if (!pane || !own?.length || pane.querySelector('[data-dgg]')) return null;
        const more = autoSets(pane, own), list = [...own, ...more]; // un panneau qui en avait peu : ses autres choix, seuls ou à deux
        const app = pane.querySelector('.h-dg-app') || pane, head = app.querySelector('h4'), after = head?.nextElementSibling?.matches('p.muted') ? head.nextElementSibling : head;
        const lab = document.createElement('label'); lab.className = 'h-dgg';
        const opts = (from, to) => list.slice(from, to).map(([l], i) => `<option value="${from + i}">${esc(l)}</option>`).join('');
        lab.innerHTML = `<span>Graphique</span><select data-dgg aria-label="Graphique : un point de départ tout prêt"><option value="">✏️ Sur mesure (les réglages ci-dessous)</option>${opts(0, own.length)}${more.length ? `<optgroup label="${esc(i18n('D’autres réglages du panneau'))}">${opts(own.length, list.length)}</optgroup>` : ''}</select><small class="muted" data-dgg-hint hidden></small>`;
        if (after) after.after(lab); else app.prepend(lab);
        // l'état de départ des champs que les points de départ règlent
        const keys = [...new Set(list.flatMap(([, s]) => Object.keys(s)))], snap = {};
        const takeSnap = () => keys.forEach(sel => { const els = find(pane, sel); if (!els.length) return; snap[sel] = els.length > 1 && els[0].type === 'checkbox' ? els.map(e => e.checked) : readVal(els[0], sel); });
        takeSnap();
        const sel = lab.querySelector('select'), hint = lab.querySelector('[data-dgg-hint]');
        sel.addEventListener('change', async () => {
            const p = list[Number(sel.value)]; hint.hidden = true; if (sel.value === '' || !p) return;
            keys.forEach(k => { if (!(k in snap)) { const els = find(pane, k); if (els.length) snap[k] = els.length > 1 && els[0].type === 'checkbox' ? els.map(e => e.checked) : readVal(els[0], k); } }); // venus après (ensembles, tests ADN…)
            sel.disabled = true;
            try { await applySet(pane, p[1], snap); } catch (err) { A().toast(err.message || i18n('Ce point de départ n’a pas pu être réglé.'), 'error'); } finally { sel.disabled = false; }
            const go = pane.querySelector(GO);
            if (go) { hint.textContent = i18n('Réglé. Clique sur « {label} » pour voir le dessin.', {label: go.textContent.trim()}); hint.hidden = false; }
            onApply?.(p);
        });
        // une main sur un réglage du panneau : on repasse en « Sur mesure »
        pane.addEventListener('change', e => { if (!e.isTrusted || e.target === sel || sel.disabled) return; if (sel.value !== '') { sel.value = ''; hint.hidden = true; } });
        return sel;
    }

    /* ═════════ 2. Des données de l'arbre pour les types qui n'en avaient pas (ou une seule) ═════════ */
    const need = (cond, msg) => { if (!cond) throw new Error(i18n(msg)); };
    const fan = async gens => { const r = await api('diagram_genea', {what: 'fan', root: startId(), gens: Math.max(3, gens)}); need(r.rows?.length, 'Pas d’ascendance : choisis une personne de départ (Personnes → sa fiche → « Personne de départ »).'); return r; };
    const genOf = sosa => Math.floor(Math.log2(sosa)) + 1;
    const numbers = (what, extra = {}) => api('diagram_numbers', {what, ...extra});
    const lifeRow = (p, role) => { const b = dateTxt(p.birth), alive = !p.death && p.living !== false && (yearOf(p.birth) || 0) > NOW - 105;
        return b ? {name: p.name, roles: role, start: b, end: p.death ? dateTxt(p.death) : alive ? '' : b, note: !p.death && !alive ? i18n('décès inconnu') : '', ...(Number(p.id) > 0 ? {pid: Number(p.id)} : {})} : null; }; // pid : la personne (« ＋ Ajouter un critère »)
    const GEN_COLORS = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#76b7b2', '#edc948', '#9c755f'];
    const genWord = g => g === 1 ? i18n('La personne de départ') : g === 2 ? i18n('Parents') : g === 3 ? i18n('Grands-parents') : g === 4 ? i18n('Arrière-grands-parents') : i18n('Génération {g}', {g: String(g)});
    async function sibs(mode) { need(startId(), 'Choisis d’abord une personne de départ.'); const r = await api('diagram_more', {what: 'siblings', person: startId(), mode}); need(r.people?.length, mode === 'children' ? 'Pas d’enfant connu pour la personne de départ.' : 'Pas de fratrie connue.'); return r; }
    const APP = {
        timeline: {sources: [['anc:3', 'Mes ancêtres sur 3 générations (parents, grands-parents)'], ['anc:4', 'Mes ancêtres sur 4 générations'], ['anc:5', 'Mes ancêtres sur 5 générations'],
            ['sib', 'La fratrie de la personne de départ'], ['kids', 'Les enfants de la personne de départ'], ['desc:2', 'Ses enfants et petits-enfants']],
            fill: async (spec, key) => { const [w, n] = key.split(':'); let rows = [], roles = [], title = '', seen = [];
                if (w === 'anc') { const r = await fan(Number(n)); const list = seen = r.rows.filter(x => x.sosa < 2 ** Number(n)).sort((a, b) => a.sosa - b.sosa);
                    rows = list.map(p => lifeRow(p, genWord(genOf(p.sosa)))).filter(Boolean); roles = [...new Set(list.map(p => genWord(genOf(p.sosa))))].map((role, i) => ({role, color: GEN_COLORS[i % 8]})); title = i18n('Les vies de mes ancêtres ({n} générations)', {n: String(n)}); }
                else if (w === 'desc') { const r = await api('diagram_genea', {what: 'desc', root: startId(), gens: Number(n) || 2}); const ids = (r.nodes || []).map(x => x.id).slice(0, 120); need(ids.length > 1, why(r.nodes, 'Pas de descendance connue.'));
                    const pp = await api('diagram_people', {ids: ids.join(','), for: 'edit'}), gen = Object.fromEntries((r.nodes || []).map(x => [x.id, x.gen])); // for=edit : le propriétaire bâtit sa frise (tout, comme ses ancêtres) ; invité ou consultation : vivants et confidentielles ôtés par le serveur
                    rows = (pp.people || []).map(p => lifeRow(p, [i18n('La personne de départ'), i18n('Enfants'), i18n('Petits-enfants'), i18n('Arrière-petits-enfants')][gen[p.id]] || i18n('Descendants'))).filter(Boolean); roles = [i18n('La personne de départ'), i18n('Enfants'), i18n('Petits-enfants')].map((role, i) => ({role, color: GEN_COLORS[i]})); title = i18n('Sa descendance'); }
                else { const r = await sibs(w === 'kids' ? 'children' : 'siblings'); seen = r.people; rows = r.people.map(p => lifeRow(p, p.sex === 'h' ? i18n('Homme') : p.sex === 'f' ? i18n('Femme') : i18n('Vie'))).filter(Boolean); roles = [{role: i18n('Homme'), color: '#4e79a7'}, {role: i18n('Femme'), color: '#e15759'}]; title = r.title || ''; }
                need(rows.length, why(seen, 'Aucune date de naissance pour ces personnes.'));
                spec.rows = rows; spec.roles = roles; spec.events = spec.events?.filter(e => e.date) || []; spec.o = {...(spec.o || {}), title, order: 'start'}; return spec; }},
        chrono: {sources: [['story', 'La vie de la personne de départ, étape par étape'], ['anc:3', 'Naissances et décès de mes ancêtres (3 générations)'], ['anc:4', 'Naissances et décès de mes ancêtres (4 générations)'],
            ['sib', 'Naissances, mariages et décès de sa fratrie'], ['kids', 'La naissance de ses enfants']],
            fill: async (spec, key) => { const [w, n] = key.split(':'); let rows = [], title = '', seen = [];
                if (w === 'story') { need(startId(), i18n('Choisis d’abord une personne de départ.')); const r = await api('diagram_cartes2', {what: 'story', person: startId()}); seen = [r];
                    rows = (r.steps || []).filter(s => s.date || s.year).map(s => ({date: s.date || String(s.year), label: s.with ? (s.place ? i18n('{what} avec {who} à {place}', {what: s.kind, who: s.with, place: s.place}) : i18n('{what} avec {who}', {what: s.kind, who: s.with})) : s.place ? i18n('{what} à {place}', {what: s.kind, place: s.place}) : s.kind})); title = r.name ? i18n('La vie de {name}', {name: r.name}) : ''; }
                else if (w === 'anc') { const r = await fan(Number(n)); seen = r.rows; r.rows.filter(x => x.sosa < 2 ** Number(n)).forEach(p => { if (p.birth) rows.push({date: dateTxt(p.birth), label: i18n('Naissance de {name}', {name: p.name})}); if (p.death) rows.push({date: dateTxt(p.death), label: i18n('Décès de {name}', {name: p.name})}); }); title = i18n('Mes ancêtres : naissances et décès'); }
                else { const r = await sibs(w === 'kids' ? 'children' : 'siblings'); seen = r.people; r.people.forEach(p => { if (p.birth) rows.push({date: dateTxt(p.birth), label: i18n('Naissance de {name}', {name: p.name})});
                    if (w === 'sib') { String(p.marriages || '').split(', ').filter(Boolean).slice(0, 2).forEach(m => rows.push({date: dateTxt(m), label: i18n('Mariage de {name}', {name: p.name})})); if (p.death) rows.push({date: dateTxt(p.death), label: i18n('Décès de {name}', {name: p.name})}); } }); title = r.title || ''; }
                need(rows.length, why(seen, 'Aucune date pour ce choix.'));
                rows.sort((a, b) => (yearOf(a.date) ?? 9999) - (yearOf(b.date) ?? 9999)); spec.rows = rows.slice(0, 80); spec.o = {...(spec.o || {}), title}; return spec; }},
        scatter: {sources: [['birth_death', 'Année de naissance et âge au décès (une personne = un point)'], ['marr_death', 'Âge au mariage et âge au décès'], ['couples', 'Âge de l’époux et âge de l’épouse au mariage']],
            fill: async (spec, key) => { let rows = [], xl = '', yl = '', title = '';
                if (key === 'couples') { const r = await numbers('couples'); rows = (r.items || []).slice(0, 400).map(x => ({label: `${x.label} (${x.year})`, x: x.a, y: x.b, size: 1})); xl = i18n('Âge de l’époux'); yl = i18n('Âge de l’épouse'); title = i18n('Âge des époux au mariage'); }
                else { const [d, o] = await Promise.all([numbers('ages_death'), numbers(key === 'birth_death' ? 'birth_years' : 'ages_marriage')]); const other = new Map((o.items || []).map(x => [x.id, x.value]));
                    rows = (d.items || []).filter(x => other.has(x.id)).slice(0, 600).map(x => ({label: x.name, x: other.get(x.id), y: x.value, size: 1, color: x.group === 'Femmes' ? '#e15759' : x.group === 'Hommes' ? '#4e79a7' : ''}));
                    xl = key === 'birth_death' ? i18n('Année de naissance') : i18n('Âge au mariage'); yl = i18n('Âge au décès'); title = key === 'birth_death' ? i18n('Âge au décès selon l’année de naissance') : i18n('Âge au mariage et âge au décès'); }
                need(rows.length, i18n('Pas assez de dates dans l’arbre pour ce choix.'));
                spec.rows = rows; spec.o = {...(spec.o || {}), title, xLabel: xl, yLabel: yl, maxBubble: 8, subtitle: key === 'couples' ? '' : i18n('bleu : hommes · rouge : femmes')}; return spec; }},
        sankey: {sources: [['mob:sons', 'Métier du père → métier du fils'], ['mob:daughters', 'Métier du père → métier de la fille'], ['geo:birth_death:county', 'Département de naissance → département de décès'],
            ['geo:birth_marriage:county', 'Département de naissance → département du mariage'], ['geo:generation:county', 'Département du parent → département de l’enfant'], ['geo:birth_death:country', 'Pays de naissance → pays de décès'], ['geo:birth_death:name', 'Commune de naissance → commune de décès']],
            fill: async (spec, key) => { const [w, a, b] = key.split(':'); let rows = [], title = '';
                if (w === 'mob') { const r = await api('diagram_adn_numbers', {what: 'mobility', who: a}); need(r.rows?.length, i18n('Aucun couple père / enfant dont les deux métiers sont connus.'));
                    const kid = a === 'sons' ? i18n('Fils') : i18n('Fille'); rows = r.rows.filter(x => x.count > 0).sort((x, y) => y.count - x.count).slice(0, 30).map(x => ({from: i18n('Père : {x}', {x: x.from}), to: `${kid} : ${x.to}`, value: x.count})); title = a === 'sons' ? i18n('Métier du père, métier du fils') : i18n('Métier du père, métier de la fille'); }
                else { const r = await api('diagram_geo', {what: a}); const pl = new Map((r.places || []).map(p => [Number(p.id), p])), name = id => { const p = pl.get(Number(id)); return p ? (String(p[b] || '').trim() || (b === 'name' ? '' : p.name)) : ''; };
                    const agg = new Map(); (r.pairs || []).forEach(([x, y, n]) => { const f = name(x), t = name(y); if (!f || !t) return; const k = f + '\u0000' + t; agg.set(k, (agg.get(k) || 0) + Number(n || 0)); });
                    const [s1, s2] = a === 'birth_death' ? ['°', '†'] : a === 'birth_marriage' ? ['°', '⚭'] : [i18n('Parent :'), i18n('Enfant :')];
                    rows = [...agg].sort((x, y) => y[1] - x[1]).slice(0, 30).map(([k, value]) => { const [f, t] = k.split('\u0000'); return {from: `${s1} ${f}`, to: `${s2} ${t}`, value}; });
                    need(rows.length, i18n('Pas assez de lieux connus des deux côtés.')); title = i18n(SANKEY_L[key] || ''); }
                spec.rows = rows; spec.o = {...(spec.o || {}), title}; return spec; }},
        orgchart: {sources: [['anc:3', 'Mes ancêtres sur 3 générations'], ['anc:4', 'Mes ancêtres sur 4 générations'], ['desc:2', 'Sa descendance sur 2 générations'], ['desc:3', 'Sa descendance sur 3 générations']],
            fill: async (spec, key) => { const [w, n] = key.split(':'); const used = new Map(), uniq = nm => { let k = nm, i = 2; while (used.has(k)) k = `${nm} (${i++})`; used.set(k, 1); return k; }; let rows = [];
                if (w === 'anc') { const r = await fan(Number(n)), bySosa = new Map(); r.rows.filter(x => x.sosa < 2 ** Number(n)).sort((a, b) => a.sosa - b.sosa).forEach(p => { const nm = uniq(p.name); bySosa.set(p.sosa, nm);
                    rows.push({name: nm, parent: p.sosa > 1 ? bySosa.get(Math.floor(p.sosa / 2)) || '' : '', detail: [p.birth_year, p.death_year].some(Boolean) ? `${p.birth_year || '?'} – ${p.death_year || ''}` : '', color: p.gender === 'female' ? '#e15759' : p.gender === 'male' ? '#4e79a7' : ''}); }); }
                else { const r = await api('diagram_genea', {what: 'desc', root: startId(), gens: Number(n) || 2}); need((r.nodes || []).length > 1, why(r.nodes, 'Pas de descendance connue.')); const byId = new Map();
                    r.nodes.slice(0, 120).forEach(x => { const nm = uniq(x.name); byId.set(x.id, nm); rows.push({name: nm, parent: x.parent ? byId.get(x.parent) || '' : '', detail: x.year ? `° ${x.year}` : '', color: x.gender === 'female' ? '#e15759' : x.gender === 'male' ? '#4e79a7' : ''}); }); }
                need(rows.length, i18n('Rien à dessiner pour ce choix.'));
                spec.rows = rows; spec.o = {...(spec.o || {}), title: w === 'anc' ? i18n('Mes ancêtres ({n} générations)', {n: String(n)}) : i18n('Sa descendance'), oneColor: false}; return spec; }},
        kpi: {sources: [['ancestors', 'Mes ancêtres en chiffres (trouvés, sourcés, taux de recherche)'], ['quality', 'La qualité de ma base (sources, noms, lieux)']],
            fill: async (spec, key) => {
                if (key === 'ancestors') { const r = await fan(10), byG = {}; r.rows.forEach(p => { const g = genOf(p.sosa); (byG[g] = byG[g] || []).push(p); });
                    const anc = r.rows.filter(p => p.sosa > 1), found8 = anc.filter(p => genOf(p.sosa) <= 8).length, exp8 = 2 ** 8 - 2, src = anc.filter(p => p.sourced).length, sc = anc.length ? Math.round(anc.reduce((a, p) => a + (p.score || 0), 0) / anc.length) : 0;
                    const far = Math.max(...Object.keys(byG).map(Number));
                    spec.rows = [{label: i18n('Ancêtres trouvés (10 générations)'), value: anc.length, spark: Object.keys(byG).sort((a, b) => a - b).map(g => byG[g].length).join(' ')}, {label: i18n('Trouvés sur 8 générations'), value: Math.round(found8 / exp8 * 1000) / 10, unit: '%', good: 75, bad: 40, note: i18n('{a} sur {b}', {a: found8, b: exp8})},
                        {label: i18n('Ancêtres avec une source'), value: anc.length ? Math.round(src / anc.length * 1000) / 10 : 0, unit: '%', good: 60, bad: 25, note: i18n('{a} sur {b}', {a: src, b: anc.length})}, {label: i18n('Taux de recherche moyen'), value: sc, unit: '%', good: 70, bad: 40}, {label: i18n('Génération la plus lointaine'), value: far}];
                    spec.o = {...(spec.o || {}), title: i18n('Mes ancêtres en chiffres'), subtitle: r.root_name ? i18n('à partir de {name}', {name: r.root_name}) : '', source: ''}; return spec; }
                const O = ext.diagramAppOpts; need(O?.count, i18n('Les chiffres ne sont pas encore prêts.'));
                const [src, liv, names, places] = await Promise.all([O.count({what: 'persons', by: 'sourced', limit: 0}), O.count({what: 'persons', by: 'living', limit: 0}), O.count({what: 'persons', by: 'last_name', limit: 0}), O.count({what: 'births', by: 'commune', limit: 0})]);
                const part = (res, re) => { const rows = res?.rows || [], tot = rows.reduce((a, x) => a + Number(x.value || 0), 0), hit = rows.filter(x => re.test(String(x.label))).reduce((a, x) => a + Number(x.value || 0), 0); return [tot ? Math.round(hit / tot * 1000) / 10 : 0, hit, tot]; };
                const [ps, hs, ts] = part(src, /^avec/i), [pd] = part(liv, /décéd/i);
                spec.rows = [{label: i18n('Fiches avec une source'), value: ps, unit: '%', good: 60, bad: 25, note: i18n('{a} sur {b}', {a: hs, b: ts})}, {label: i18n('Personnes décédées'), value: pd, unit: '%'},
                    {label: i18n('Noms de famille différents'), value: (names?.rows || []).filter(x => !/^(inconnu|sans nom|autres)$/i.test(x.label)).length}, {label: i18n('Communes de naissance'), value: (places?.rows || []).filter(x => !/^(inconnu|autres)$/i.test(x.label)).length}];
                spec.o = {...(spec.o || {}), title: i18n('La qualité de ma base'), subtitle: '', source: ''}; return spec; }},
        bullet: {sources: [['sourced', 'Ancêtres avec une source, génération par génération'], ['score', 'Taux de recherche moyen, génération par génération'], ['dated', 'Ancêtres dont on connaît la date de naissance, par génération']],
            fill: async (spec, key) => { const r = await fan(8), byG = {}; r.rows.filter(p => p.sosa > 1).forEach(p => { const g = genOf(p.sosa); (byG[g] = byG[g] || []).push(p); });
                const val = l => key === 'score' ? Math.round(l.reduce((a, p) => a + (p.score || 0), 0) / l.length) : Math.round(l.filter(p => key === 'sourced' ? p.sourced : !!p.birth).length / l.length * 100);
                spec.rows = Object.keys(byG).map(Number).sort((a, b) => a - b).map(g => ({label: i18n('Génér. {g}', {g: String(g)}), value: val(byG[g]), target: key === 'dated' ? 90 : 75, max: 100, zones: '50;75'}));
                need(spec.rows.length, i18n('Pas d’ancêtre trouvé.'));
                spec.o = {...(spec.o || {}), unit: ' %', title: {sourced: i18n('Ancêtres avec une source'), score: i18n('Taux de recherche, génération par génération'), dated: i18n('Date de naissance connue')}[key], subtitle: r.root_name ? i18n('à partir de {name} (parmi les ancêtres trouvés)', {name: r.root_name}) : '', source: i18n('Objectif à changer dans le tableau')}; return spec; }},
        // 🕯 chandeliers : une bougie par décennie, avec le nombre par an (1re année = ouverture, dernière = clôture, année la plus basse, la plus haute)
        candles: {sources: [['births', 'Naissances par an, une bougie par décennie'], ['deaths', 'Décès par an, une bougie par décennie (les années de crise en haut des mèches)'], ['marriages', 'Mariages par an, une bougie par décennie']],
            fill: async (spec, key) => { const O = ext.diagramAppOpts; need(O?.count, i18n('Les chiffres ne sont pas encore prêts.'));
                const res = await O.count({what: key, by: 'year', limit: 0}), per = new Map();
                (res?.rows || []).forEach(r => { const y = Number(r.label); if (Number.isInteger(y) && y > 0 && y <= NOW) per.set(y, (per.get(y) || 0) + Number(r.value || 0)); });
                need(per.size >= 2, i18n('Pas assez d’années datées pour ce choix.'));
                const ys = [...per.keys()], y0 = Math.min(...ys), y1 = Math.max(...ys), rows = [];
                for (let d = Math.floor(y0 / 10) * 10; d <= y1; d += 10) { const a = Math.max(d, y0), b = Math.min(d + 9, y1), vals = [];
                    for (let y = a; y <= b; y++) vals.push(per.get(y) || 0); // une année sans acte compte pour 0
                    if (!vals.some(Boolean)) continue;
                    rows.push({label: String(d), open: String(vals[0]), close: String(vals[vals.length - 1]), low: String(Math.min(...vals)), high: String(Math.max(...vals))}); }
                need(rows.length, i18n('Pas assez d’années datées pour ce choix.'));
                let bands = [];
                try { const h = await api('diagram_lot_b', {what: 'history', dg_from: y0, dg_to: y1}); bands = (h.rows || []).map(b => ({label: b.label, from: String(b.from), to: String(b.to), color: /guerre|war|conflit/i.test(b.category + b.label) ? '#e15759' : '#9c755f'})); } catch (_) { bands = spec.bands || []; }
                const T0 = {births: 'Naissances par an, décennie par décennie', deaths: 'Décès par an, décennie par décennie', marriages: 'Mariages par an, décennie par décennie'};
                spec.rows = rows; spec.bands = bands;
                spec.o = {...(spec.o || {}), title: i18n(T0[key]), unit: 'none', unitFree: i18n('par an'), subtitle: i18n('Chaque bougie : la 1re et la dernière année de la décennie, l’année la plus basse et la plus haute')}; return spec; }},
    };
    const SANKEY_L = Object.fromEntries(APP.sankey.sources);
    // brancher : un type sans sources en reçoit ; un type qui en a déjà (cartes de chiffres, barre d'objectif) garde les siennes en premier
    function wire() {
        const K = R()?.KINDS; if (!K) return false;
        Object.entries(APP).forEach(([k, add]) => { const kind = K[k]; if (!kind || kind.fromApp) return;
            if (!kind.app) { kind.app = {_plus: true, sources: add.sources, fill: add.fill}; return; }
            if (kind.app._plus) return;
            const old = kind.app, mine = new Set(add.sources.map(s => s[0]));
            kind.app = {_plus: true, sources: [...old.sources, ...add.sources.filter(s => !old.sources.some(o => o[0] === s[0]))], fill: (spec, key) => (mine.has(key) ? add.fill(spec, key) : old.fill(spec, key))};
        });
        return true;
    }
    wire(); document.addEventListener('DOMContentLoaded', wire); // encore une fois quand tout est chargé : les types des fichiers venus après (🕯 chandeliers…)
    ext.diagramGraphique = {PANELS, MORE, APP, mount, applySet, wire, autoSets, panelSelects, listOf};
})();
