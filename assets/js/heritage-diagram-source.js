/* LCNDA — 📊 Diagrammes : « Partir des données » est le SEUL endroit où l'on choisit Qui (les personnes), les années (la période)
 * et « Ce qui est compté » (décision validée par l'utilisateur). Les réglages d'un dessin (onglet « Réglages ») n'en montrent plus
 * qu'une phrase en lecture seule (« Qui : descendants de Pierre MAZAUD · 1800–1900 · compté : naissances ») et un bouton
 * « Modifier dans Partir des données » qui ouvre l'onglet au bon endroit.
 *
 *  · role(kind, clé) → 'who' | 'years' | 'what' | '' : la place d'un réglage d'un type. Viennent d'ici : les réglages des cartes
 *    branchées sur le catalogue commun (heritage-diagram-options.js : MAP_CFG, PEOPLE_CFG → what, a, b, ev, mesure, mWho, mSex…),
 *    la table PER_KIND (années propres, « Qui » d'un dessin…), le drapeau {src: 'who'|'years'|'what'} d'un type à venir, et les
 *    libellés qui le disent (« Qui », « Ce qui est compté », « Hommes et femmes »…) : un nouveau type est donc rangé tout seul.
 *  · MIGRATED : les anciens réglages des cartes (mPop, mFrom, mTo, mCert, mVal) passent sans bruit dans spec.mq, que lit déjà le
 *    bloc commun de « Partir des données » (même résultat : mapFilters les lisait déjà ensemble) — aucun choix perdu.
 *  · settingsOptions(kind) : les réglages restants de l'onglet « Réglages » (sans Qui / années / compté, sans la présentation,
 *    rangée dans ⚙️ Personnaliser) ; srcOptions(kind) : ceux montrés en tête de « Partir des données ».
 *  · summary(spec) → {who, years, what, text} ; sumHtml(spec) ; blockHtml(spec, optHtml) ; migrate(spec).
 * Essai : tests/test-diagrammes-source-unique.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = () => ext.diagramRender;
    const O = () => ext.diagramAppOpts;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ─── Les réglages qui disent Qui, les années, ce qui est compté ─── */
    // les cartes branchées sur le catalogue commun : ces clés-là vivent maintenant dans spec.mq (le bloc commun de « Partir des données »)
    const MIGRATED = {mPop: 'pop', mFrom: 'from', mTo: 'to', mCert: 'cert', mVal: 'mval'};
    const GENERIC = {mWho: 'who', mSex: 'who', mPop: 'who', mFrom: 'years', mTo: 'years', mCert: 'what', mVal: 'what'};
    const PER_KIND = {
        beforeafter: {from1: 'years', to1: 'years', from2: 'years', to2: 'years'},
        spikemap: {from: 'years', to: 'years'}, tilegrid: {from: 'years', to: 'years'}, ratemap: {period: 'years', from: 'years', to: 'years'},
        dotmap: {from: 'years', to: 'years'}, hexmap: {from: 'years', to: 'years'}, researchmap: {from: 'years', to: 'years'}, linkmap: {yfrom: 'years', yto: 'years'},
        wordtree: {from: 'years', to: 'years'}, censusgrid: {from: 'years', to: 'years', years: 'years', only: 'who'}, household: {year: 'years'},
        signmap: {who: 'who'}, firstnamemap: {which: 'what'}, alivepyr: {pyrSrc: 'what'},
        lifeweeks: {who: 'who'}, liferiver: {who: 'who'}, treerings: {who: 'who'}, daymonth: {what: 'what'}, weekmonth: {what: 'what'}, dplkin: {person: 'who'},
    };
    // les libellés qui trahissent un choix de données (un type à venir qui l'oublie est rangé quand même ; l'essai le vérifie)
    const LABEL_RE = [[/^Qui$|^Qui est compté|^Qui \(pour|^Hommes (et|ou) femmes$|^Les personnes$|^Personnes montrées$/i, 'who'], [/^Ce qu(i est|’on|'on) compt|données de ma base|^Prénoms comptés$/i, 'what'], [/^(De|À) l’année \(données|^Années comptées$/i, 'years']];
    // les types dont le bloc commun de « Partir des données » (période) mène aussi leurs années à eux : une seule case « Années »
    const DGO_YEARS = new Set(['dotmap', 'hexmap']);
    const ROLES = ['who', 'years', 'what'];

    const kindOf = k => R()?.KINDS?.[k] || null;
    const wiredKeys = k => [...(O()?.MAP_CFG?.[k]?.keys || [])];
    function role(kind, key, opt = null) {
        const o = opt || (kindOf(kind)?.options || []).find(x => x.k === key);
        if (o?.src && ROLES.includes(o.src)) return o.src;
        if (o?.src === false) return '';
        if (wiredKeys(kind).includes(key)) return 'what';
        if (PER_KIND[kind]?.[key]) return PER_KIND[kind][key];
        if (GENERIC[key] && (O()?.MAP_CFG?.[kind] || O()?.PEOPLE_CFG?.[kind] || key === 'mWho')) return GENERIC[key];
        const lab = String(o?.label || '');
        for (const [re, r] of LABEL_RE) if (re.test(lab)) return r;
        return '';
    }
    const migrated = (kind, key) => !!MIGRATED[key] && !!(O()?.MAP_CFG?.[kind] || O()?.PEOPLE_CFG?.[kind]);
    /** la présentation (titre, couleurs, fond, taille des textes, légende, largeur) : ⚙️ Personnaliser seulement */
    const PRESENTATION = ['title', 'subtitle', 'source', 'titleAlign', 'legend', 'palette', 'width', 'bg', 'bgColor', 'fg'];
    // et aussi : les nombres écrits sur le dessin (values, sauf « Les valeurs » d'une carte, qui dit ce qu'on montre), les classes de la
    // légende d'une carte (nombre, découpage, seuils) et le style de sa légende ; une option à venir peut le dire elle-même (pres: true)
    const MAP_LEGEND = ['classes', 'method', 'breaks', 'legendStyle'];
    const presentational = (kind, o) => o.pres === true || (o.pres !== false && (PRESENTATION.includes(o.k)
        || (o.k === 'values' && o.label !== 'Les valeurs')
        || (MAP_LEGEND.includes(o.k) && kindOf(kind)?.group === 'Cartes')));
    /** où va une option de présentation dans ⚙️ Personnaliser : 'legend' | 'num' | 'colors' */
    const presPlace = o => (['legend', ...MAP_LEGEND].includes(o.k) ? 'legend' : o.k === 'values' ? 'num' : 'colors');
    /** ce que le bloc commun « Ce qu'on compte » d'une carte branchée choisit déjà (son menu « what » écrit la clé du type) : un seul menu, le sien */
    const dgoOwned = (kind, key) => wiredKeys(kind).includes(key) || (key === 'mWho' && !!O()?.PEOPLE_CFG?.[kind]);
    const srcOptions = kind => (kindOf(kind)?.options || []).filter(o => role(kind, o.k, o) && !migrated(kind, o.k) && !dgoOwned(kind, o.k) && !(DGO_YEARS.has(kind) && role(kind, o.k, o) === 'years'));
    const settingsOptions = kind => (kindOf(kind)?.options || []).filter(o => !role(kind, o.k, o) && !presentational(kind, o));
    /** les réglages de présentation propres à un type (sa palette, sa légende, son fond) : montrés dans ⚙️ Personnaliser */
    const ownPresentation = kind => (kindOf(kind)?.options || []).filter(o => presentational(kind, o));

    /* ─── Les anciens diagrammes : rien de perdu ─── */
    /** les anciens réglages d'une carte (mPop, mFrom…) passent dans spec.mq ; les années d'un type mené par le bloc commun passent dans spec.dgq */
    function migrate(spec) {
        if (!spec || typeof spec !== 'object') return spec;
        const o = spec.o || {}, k = spec.kind; let moved = false;
        if (O()?.MAP_CFG?.[k] || O()?.PEOPLE_CFG?.[k]) {
            Object.entries(MIGRATED).forEach(([old, nk]) => { const v = o[old]; if (v === undefined || v === null) return; if (v !== '' || nk === 'pop') { spec.mq = {...(spec.mq && typeof spec.mq === 'object' ? spec.mq : {}), [nk]: v}; } delete o[old]; moved = true; });
        }
        if (DGO_YEARS.has(k) && (o.from || o.to)) { const q = {...(spec.dgq || {})}; if (!q.from && o.from) q.from = String(o.from); if (!q.to && o.to) q.to = String(o.to); spec.dgq = q; moved = true; }
        if (moved) spec.o = o;
        return spec;
    }

    /* ─── La phrase (lecture seule) ─── */
    const optLabel = (o, v) => { if (v === undefined || v === null || v === '') return ''; const ch = typeof o.groups === 'function' ? o.groups({o: {}}).flatMap(([, c]) => c) : (o.choices || []); const hit = ch.find(([k]) => String(k) === String(v)); return hit ? String(hit[1]) : String(v); };
    const yearsTxt = (a, b) => (a && b ? (String(a) === String(b) ? String(a) : `${a}–${b}`) : a ? i18n('depuis {a}', {a, ctx: 'periode'}) : b ? i18n('jusqu’en {b}', {b, ctx: 'periode'}) : '');
    function summary(spec) {
        const s = spec || {}, o = s.o || {}, kind = s.kind, D = O();
        const q = {...(s.dgq || {}), ...(s.mq || {}), ...(s.live?.tq || {}), ...(s.live?.q || {})};
        const out = {who: '', years: '', what: ''};
        if (D && q.pop) { try { out.who = D.popText(D.norm(q)); } catch (_) {} }
        if (D && (q.from || q.to)) { const f = D.fromYear(q.from), t = D.toYear(q.to); out.years = yearsTxt(f ?? '', t ?? ''); }
        if (D && s.live?.q?.what) { try { out.what = D.mLabel(s.live.q.what) + (s.live.q.more?.length ? ` (+${s.live.q.more.length})` : ''); } catch (_) {} }
        else if (s.live?.label) out.what = String(s.live.label);
        else if (s.live?.data) out.what = i18n('une liste de données');
        const own = (kindOf(kind)?.options || []).filter(x => role(kind, x.k, x));
        const yrs = {};
        own.forEach(x => { const r = role(kind, x.k, x), v = o[x.k] ?? (migrated(kind, x.k) ? undefined : x.def);
            if (migrated(kind, x.k) || v === undefined || v === '' || v === null) return;
            if (r === 'years') { yrs[x.k] = v; return; }
            const t = x.type === 'select' ? optLabel(x, v) : String(v);
            if (r === 'who' && !out.who && t) out.who = t;
            if (r === 'what' && t && (!out.what || wiredKeys(kind).includes(x.k))) out.what = t; });
        if (!out.years) { const a = yrs.from ?? yrs.yfrom ?? yrs.from1 ?? yrs.year ?? '', b = yrs.to ?? yrs.yto ?? yrs.to2 ?? ''; if (a !== '' || b !== '') out.years = yearsTxt(a, b); else if (yrs.years) out.years = String(yrs.years); }
        const parts = [];
        if (out.who) parts.push(i18n('Qui : {v}', {v: out.who}));
        if (out.years) parts.push(out.years);
        if (out.what) parts.push(i18n('compté : {v}', {v: String(out.what).toLowerCase()}));
        out.text = parts.join(' · ');
        return out;
    }
    const hasSource = spec => !!(srcOptions(spec?.kind).length || spec?.live || spec?.dgq || spec?.mq || O()?.MAP_CFG?.[spec?.kind] || O()?.CUSTOM?.[spec?.kind] || kindOf(spec?.kind)?.fromApp || kindOf(spec?.kind)?.app);
    /** le bloc de l'onglet « Réglages » : la phrase et le bouton */
    function sumHtml(spec) {
        const S = summary(spec), txt = S.text || (hasSource(spec) ? i18n('Qui : toute ma base · toutes les années') : i18n('Chiffres saisis à la main (onglet Données)'));
        return `<div class="h-dgs-sum" data-dgs-sum><span class="h-dgs-ic" aria-hidden="true">🎯</span><span class="h-dgs-line" data-dgs-line>${esc(txt)}</span><button type="button" class="button small secondary" data-dgs-go>${esc(i18n('Modifier dans Partir des données'))}</button></div>`;
    }
    /** le bloc en tête de « Partir des données » (Mon arbre) : les réglages du type qui choisissent qui, quelles années, quoi */
    function blockHtml(spec, optHtml) {
        const list = srcOptions(spec?.kind); if (!list.length || typeof optHtml !== 'function') return '';
        const body = list.map(o => optHtml(o, spec)).join('');
        if (!body.trim()) return '';
        return `<section class="h-dgs-src h-dg-opts" data-dgs-src><h4>🎯 ${esc(i18n('Qui, quelles années, ce qui est compté'))}</h4><p class="ui-hint">${esc(i18n('Ces choix se font seulement ici : l’onglet Réglages en montre le résumé.'))}</p>${body}</section>`;
    }
    /** les années d'un type mené par le bloc commun (dotmap, hexmap) : recopiées du bloc vers ses réglages, pour un seul choix */
    function syncYears(spec, q) {
        if (!spec || !DGO_YEARS.has(spec.kind) || !q || !O()) return false;
        const f = O().fromYear(q.from), t = O().toYear(q.to); spec.o = spec.o || {};
        const before = JSON.stringify([spec.o.from, spec.o.to]);
        if (f === null) delete spec.o.from; else spec.o.from = f; if (t === null) delete spec.o.to; else spec.o.to = t;
        return before !== JSON.stringify([spec.o.from, spec.o.to]);
    }
    /** tous les types et leurs réglages de données (pour l'essai et l'audit) */
    const audit = () => Object.keys(R()?.KINDS || {}).map(k => ({kind: k, src: srcOptions(k).map(o => [o.k, role(k, o.k, o)]), migrated: (kindOf(k)?.options || []).filter(o => migrated(k, o.k)).map(o => o.k), settings: settingsOptions(k).map(o => o.k)}));

    /* ─── ＋ Plusieurs données (règle de l'interface) : chaque type dit comment, ou pourquoi pas ─── */
    // 'more'  : le bloc commun de « Graphique » (＋ Ajouter une donnée, ＋ Un calcul) ; 'count' : « 🧮 Ou compter dans ma base » sous le panneau du type ;
    // 'map'   : une carte (plusieurs données, un calcul par lieu ou par zone, « Donnée montrée ») ; 'types' : plusieurs sortes d'événements cochées ensemble.
    const COUNT = ['n1horizon', 'radialstack', 'sunhier', 'dplbarline', 'dplhills', 'circlepack', 'radialbar', 'rings'];
    const MAP_MORE = ['choropleth', 'bubblemap', 'cartogram'];
    const TYPES = []; // (avant : calendrier, spirale, rose des mois — plusieurs sortes d'événements cochées ensemble ; maintenant MORE_OWN)
    // 'more' dans leur panneau propre : « ＋ Ajouter une donnée » du bloc commun de « Partir des données », chaque donnée dessinée à part
    // (🗓 cases partagées, 🌀 une piste de plus, 📉 une courbe de plus, 🌸 un pétale de plus) ; ▦ petites cartes, ▦ petits graphiques,
    // ⁘ semis de points : une carte, une barre ou une couleur par donnée (MAP_ALL, heritage-diagram-options.js)
    const MORE_OWN = ['calendar', 'spiral', 'crises', 'monthrose'];
    // pourquoi un type garde une seule donnée (dit dans l'essai et à qui le demande)
    const WHY = {
        one: 'Un seul chiffre montré (jauge, compteur, carte de score) : une donnée de plus n’aurait pas de place.',
        tree: 'Un arbre ou un schéma de parenté : il montre des personnes et leurs liens, pas des chiffres.',
        links: 'Un schéma de liens (flux, réseau, logigramme, métro, Sankey) : des relations, pas une série de chiffres.',
        people: 'Une frise de vies ou de moments : des personnes et des dates, pas des chiffres.',
        lot17: 'Un dessin à une seule histoire (lot 17) : ses données sont celles d’une personne ou d’une liste précise.',
        heat: 'Une densité, une chaleur ou des courbes de niveau : une seule surface à la fois (les calques empilent les cartes).',
        map1: 'Une carte d’une seule chose (lieux, flux, parcours, noms) : on superpose plusieurs cartes avec 🗂 la carte en couches.',
        research: 'Un état de ma recherche (preuves, sources, impasses) : une seule lecture de l’arbre.',
        dna: 'Des correspondances ADN : les données sont celles des tests, une seule série.',
        image: 'Une image annotée : pas de chiffres.',
        own: 'Un dessin aux colonnes fixes (x et y, valeurs, début et fin, deux séries face à face) : une seule série par nature.',
        compose: 'Un assemblage de diagrammes déjà enregistrés (récit, curseur avant / après) : chacun garde ses propres données.',
    };
    const EXEMPT_GROUP = {Généalogie: 'tree', Liens: 'links', ADN: 'dna', Images: 'image', 'Chiffres clés': 'one', 'Ma recherche': 'research', Assemblées: 'one'};
    const EXEMPT = {gauge: 'one', kpi: 'one', bullet: 'one', parliament: 'one', proparea: 'one', ternary: 'own', unitdots: 'one', tally: 'one', stemleaf: 'one', density: 'heat', violin: 'own', fasurvie: 'own',
        dumbbell: 'own', slope: 'own', pyramid: 'own', dpldiv: 'own', dplpar: 'own', dplstep: 'own', errorbars: 'own', ohlc: 'own', candles: 'own', kagi: 'own', pnf: 'own', splom: 'own', pareto: 'own', lorenz: 'own', scatter: 'own', boxplot: 'own', beeswarm: 'own', histogram: 'own', ridgeline: 'own', dotplot: 'own', mobility: 'own', waterfall: 'own', lollipop: 'own', lollipop_v: 'own', radialcol: 'own',
        purchase: 'lot17', genlength: 'lot17', lands: 'lot17', dowries: 'lot17', barrace: 'lot17', bubblemove: 'lot17', stackarea: 'own',
        timeline: 'people', chrono: 'people', genbars: 'people', siblings: 'people', alivepyr: 'own', faknown: 'people', famois: 'own', fanaiss: 'people', falieux: 'people', gantt: 'people', uncertain: 'people', lifespans: 'people', timetable: 'people', dplwheel: 'people', n1history: 'people',
        lifeweeks: 'lot17', liferiver: 'lot17', marey: 'lot17', twotier: 'lot17', daymonth: 'lot17', barcode: 'lot17', weekmonth: 'lot17', career: 'lot17', treerings: 'lot17', agealign: 'lot17',
        circlepack0: 'own', sunburst: 'tree', nightingale0: 'own', marimekko: 'own',
        vieenfants: 'own', viefratries: 'own', viesaisons: 'own', lexis: 'heat', vieveuvage: 'own', viedurees: 'own', vieparents: 'own', vieavant: 'own', vieecart: 'own', n1famsize: 'own', n1compare: 'own', blended: 'tree',
        vieberceau: 'own', stcube: 'lot17', departrose: 'lot17', tour: 'lot17', annotated: 'image', dataplan: 'image',
        flowmap: 'links', flowsmap: 'links', flagmap: 'map1', dotmap: 'map1', hexmap: 'heat', storymap: 'map1', surnamemap: 'map1', heatdecades: 'heat', dnamap: 'dna', researchmap: 'research', trademap: 'map1', mirrormap: 'map1', lifearea: 'map1', linkmap: 'links', crisismap: 'map1',
        marriagemap: 'links', traveltime: 'map1', bordermap: 'map1', certaintymap: 'research', firstnamemap: 'map1', longevitymap: 'map1', burialmap: 'map1', soldiermap: 'map1', familylivesmap: 'map1', quartersmap: 'map1', signmap: 'map1', typomap: 'map1', lostcommunesmap: 'map1',
        ridgemap: 'heat', anamorph: 'map1', olsonmap: 'map1', travelmap: 'links', surfacemap: 'heat', ternarymap: 'own', precisionmap: 'research', variantsmap: 'map1', archivesmap: 'research', mediamap: 'research', flowanim: 'links', gpstrack: 'map1', dplgrav: 'map1', dplgenmap: 'tree', layers: 'map1',
        // les lots « plus 25 » et « plus 40 », et les frises, climat, récit… arrivés depuis : une seule donnée, et pourquoi
        warsage: 'people', filiations: 'people', househist: 'people', neighbours: 'people', milirun: 'people', emigrun: 'people', storyline: 'people', nestederas: 'people', gooseboard: 'people', p25synchro: 'people',
        vsaverage: 'own', windrose: 'own', climograph: 'own', stripes: 'own', tempspiral: 'own', sunyear: 'own', moongrid: 'own', annotline: 'own', fanchart: 'own', sparktable: 'own', voronoitree: 'own', starglyphs: 'own',
        controlchart: 'own', olsband: 'own', corrmatrix: 'own', pcabiplot: 'own', forestplot: 'own', raincloud: 'own', decompose: 'own', qqplot: 'own', bullseye: 'own',
        dataflowers: 'own', pythagoras: 'own', radialline: 'own', clock24: 'own', steppyramid: 'own', periodicany: 'own', isobars: 'own', histomap: 'own', wordtime: 'own', kwic: 'own', datacomic: 'own',
        riskmatrix: 'own', melody: 'own', calligram: 'own', p25connected: 'own', typoposter: 'one',
        clusterheat: 'heat', kdecontour: 'heat', hexbin: 'heat', radialheat: 'heat', isolinemap: 'heat',
        minard: 'map1', piemap: 'map1', azimuthal: 'map1', globe: 'map1', minitimemap: 'map1', p25samescale: 'map1', p25strip: 'map1',
        flowfield: 'links', odgrid: 'links', sequence: 'links', dataschema: 'links', hubspoke: 'links', p25circos: 'links', p25adjmatrix: 'links',
        familycarpet: 'tree', p25bricks: 'tree', p25pixel: 'tree', p25story: 'compose', p25slider: 'compose'};
    const isTableKind = k => { const t = ext.diagramStatKinds?.() || {}; return (t.TABLE_KINDS || []).includes(k) || (t.STAT_KINDS || []).includes(k) || !!kindOf(k)?.pairs; };
    const seriesKind = k => { const g = kindOf(k)?.grids?.[0]; return !!g && g.key === 'rows' && (g.series === true || Number(g.series) >= 2); };
    /** un type à séries sans bloc commun : l'éditeur lui ajoute « 🧮 Ou compter dans ma base » (plusieurs données, calculs) */
    const autoCount = k => !!kindOf(k) && !MORE_OWN.includes(k) && seriesKind(k) && !isTableKind(k) && !COUNT.includes(k) && !O()?.MAP_CFG?.[k] && !(EXEMPT[k] && kindOf(k)?.multi === false);
    /** comment un type prend plusieurs données → {how, why} ; how = '' : ni moyen ni raison (l'essai échoue) */
    function multiOf(k) {
        const K = kindOf(k); if (!K) return {how: '', why: ''};
        if (typeof K.multi === 'string') return {how: K.multi, why: ''};
        if (K.multi === false && K.multiWhy) return {how: 'exempt', why: String(K.multiWhy)};
        if (isTableKind(k)) return {how: 'more', why: ''};
        if (COUNT.includes(k)) return {how: 'count', why: ''};
        if (MORE_OWN.includes(k)) return {how: 'more', why: ''};
        if (O()?.MAP_CFG?.[k] || MAP_MORE.includes(k)) return {how: 'map', why: ''};
        if (TYPES.includes(k)) return {how: 'types', why: ''};
        if (autoCount(k)) return {how: 'count', why: ''};
        const why = EXEMPT[k] || EXEMPT_GROUP[K.group] || '';
        return why ? {how: 'exempt', why: WHY[why] || why} : {how: '', why: ''};
    }

    ext.diagramSource = {dgoOwned, presPlace, MAP_LEGEND, multiOf, autoCount, COUNT, MAP_MORE, TYPES, MORE_OWN, EXEMPT, WHY,role, migrated, srcOptions, settingsOptions, ownPresentation, PRESENTATION, PER_KIND, GENERIC, MIGRATED, DGO_YEARS, migrate, summary, sumHtml, blockHtml, syncYears, audit, hasSource};
})();
