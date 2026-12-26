/* LCNDA — 🗺️ Diagrammes « Cartes » (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  - choropleth : carte colorée par zones (départements, régions, provinces, cantons, régions NUTS, pays, continents),
 *    dégradé ou classes, légende, étiquettes, valeur au survol ;
 *  - flowmap : carte des migrations, flèches courbes d'un lieu à un autre, plus épaisses quand il y a plus de personnes ;
 *  - bubblemap : carte à symboles proportionnels, un rond par lieu (ou par zone) dont la surface suit le chiffre,
 *    légende en ronds emboîtés.
 * Fonds de carte : assets/data/geo/<fond>.json (TopoJSON simplifié, licences dans assets/data/geo/LICENCES.txt), chargés
 * seulement quand une carte est dessinée ; niveau « Communes (villes) » (France, Belgique, Suisse, Luxembourg) :
 * <pays>-communes.json.gz (scripts/build-geo-communes.js), décompressé ici, communes retrouvées par code puis par
 * nom + département (homonymes refusés), limites des départements tirées des communes. Encart zoomé sur
 * l'Île-de-France (spec.o.idf) dans un coin libre, ou sous la carte quand il n'y en a pas. Projections : Equal Earth, Robinson (monde), Lambert azimutale équivalente,
 * Lambert conique conforme (Europe, pays), Mercator. Cadrage libre (molette, glisser, cadre tracé) enregistré dans
 * spec.o.view, ou cadrages tout faits (spec.o.frame).
 * Branchements (heritage-diagrams.js) : kind.resolve(spec) → Promise<spec> (fond chargé, chiffres de l'app relus),
 * kind.afterDraw(aperçu, api) (cadrage à la souris dans l'éditeur), kind.appPane(boîte, api) (onglet « Depuis l'app »).
 * Données de l'app : api.php?action=diagram_geo (lib/diagram_cartes.php).
 * 🗂 Carte en couches (heritage-diagram-couches.js) : o.__frame = {view, proj, w, h, bare} impose à une carte la vue, la projection et la
 * taille communes (viewOf, projOf, fitProj) ; bare : sans son propre fond (drawBase). Aussi : 📐 seuils naturels de Jenks (jenks),
 * ↔ couleurs divergentes (colorMode 'diverge'), ▦ motifs au lieu des couleurs (o.patterns : patternsFor, patternize), 〰 faisceaux
 * des flux (o.bundle : bundleFlows). Test : tests/test-diagramme-couches.js.
 * 🔍 Zooms et îles (carte colorée) : o.zooms (vignettes zoomées : Paris par défaut, Marseille, un département, un cadre tracé…), o.isles
 * (outre-mer, Corse, territoires éloignés d'un autre pays : lesquels, où, taille, ordre), réglés dans ⚙️ Personnaliser et en glissant
 * les vignettes sur l'aperçu ; chaque vignette a le fond de la carte (drawBase). Test : tests/test-carte-zooms.js.
 * Onglet Données (kind.dataPane) : la case « Zone » propose, au fil de la frappe, les zones de chaque niveau de la carte et
 * les communes ; une ville choisie est retenue avec sa position (spec.places) et compte dans son département, sa région…
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const plural = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`);
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const DR = ext.diagramRender; if (!DR?.KINDS) return;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = DR.num, color = DR.color;
    // fonctions mathématiques gardées sous la main : les tracés des communes en appellent des millions de fois
    const msin = Math.sin, mcos = Math.cos, msqrt = Math.sqrt, mround = Math.round, mabs = Math.abs, isF = Number.isFinite, MPI = Math.PI;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2}); // un seul formateur : toLocaleString à chaque nombre est lent
    const fmt = n => NF.format(Number.isFinite(n) ? n : 0);
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', baseline = 'middle', style = '', halo = ''} = {}) =>
        `<text x="${r1(x)}" y="${r1(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${fill}"${style ? ` font-style="${style}"` : ''}${halo ? ` stroke="${halo}" stroke-width="${r2(size / 4)}" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;
    const contrast = c => { const m = String(c).match(/^#([0-9a-f]{6}|[0-9a-f]{3})\b/i); if (!m) return '#1d1d1f'; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#1d1d1f' : '#ffffff'; };
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    const rowsOf = (spec, max = 5000) => (Array.isArray(spec.rows) ? spec.rows : []).filter(r => r && typeof r === 'object').slice(0, max);
    const pl = (n, one, many = '') => A()?.plural ? A().plural(n, one, many) : `${n} ${n > 1 ? many || one + 's' : one}`;
    const hex6 = c => /^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : '';

    /* ═════════ Les fonds de carte ═════════ */
    const GEO_DIR = 'assets/data/geo/', GEO_V = 3;
    const ATTR = {ne: 'Fond : Natural Earth', ign: 'Fond : IGN Admin Express (Licence Ouverte)', nuts: 'Fond : © EuroGeographics (Eurostat GISCO)', osm: 'Fond : © contributeurs OpenStreetMap (ODbL)',
        ne1: 'Fond : Natural Earth (domaine public)', usc: 'Fond : U.S. Census Bureau (domaine public)', frc: 'Fond : IGN Admin Express, INSEE COG 2025 (Licence Ouverte)', bec: 'Fond : IGN-NGI, Statbel (CC BY 4.0)', chc: 'Fond : © swisstopo (Opendata BY)', luc: 'Fond : ACT Luxembourg (CC0)',
        // 🗳 circonscriptions législatives et anciens découpages (scripts/build-geo-decoupages.js, LICENCES.txt point 7)
        circ12: 'Fond : data.gouv.fr, Ministère de l’Intérieur (Licence Ouverte)', circ88: 'Fond : Ministère de l’Intérieur, législatives 2007 ; IGN Admin Express (Licence Ouverte)', cog14: 'Fond : INSEE COG 2014, IGN Admin Express (Licence Ouverte)', ar89: 'Fond : Atlas d’Ancien Régime (CC BY-SA 4.0), IGN Admin Express'};
    const FILES = {'monde-110m': 'ne', 'monde-50m': 'ne', continents: 'ne', 'fr-departements': 'ign', 'fr-regions': 'ign', 'be-provinces': 'nuts', 'be-regions': 'nuts', 'ch-cantons': 'nuts', 'ch-regions': 'nuts', 'lu-cantons': 'osm', 'eu-nuts1': 'nuts', 'eu-nuts2': 'nuts', 'eu-nuts3': 'nuts', 'us-comtes': 'usc',
        'fr-communes': 'frc', 'be-communes': 'bec', 'ch-communes': 'chc', 'lu-communes': 'luc', 'fr-circo-2012': 'circ12', 'fr-circo-1988': 'circ88', 'fr-cantons-2014': 'cog14', 'fr-arrondissements-2014': 'cog14', 'fr-regions-2015': 'cog14',
        'fr-1789-generalites': 'ar89', 'fr-1789-provinces': 'ar89', 'fr-1789-dioceses': 'ar89', 'fr-1789-bailliages': 'ar89',
        'fr-outre-mer': 'frc', // 🏝 les cinq départements d'outre-mer, toutes leurs îles, pour les dessiner en grand (scripts/build-geo-outre-mer.js)
        'fr-arrondissements-plm': 'ign'}; // 🗺 arrondissements municipaux de Paris, Lyon, Marseille (scripts/build-geo-arr-plm.js, aussi dans la Carte libre)
    // les communes : gros fichiers livrés compressés (gzip), chargés seulement quand on choisit ce niveau
    const GZ = new Set(['fr-communes', 'be-communes', 'ch-communes', 'lu-communes', 'eu-nuts3', 'us-comtes', 'fr-circo-2012', 'fr-circo-1988', 'fr-cantons-2014', 'fr-arrondissements-2014', 'fr-regions-2015', 'fr-1789-generalites', 'fr-1789-provinces', 'fr-1789-dioceses', 'fr-1789-bailliages']);
    // 🌍 « Un autre pays… » (scripts/build-geo-pays.js) : la liste des pays (pays/index.json) et un fichier par pays
    // (adm1-XX : régions, États, provinces ; reg-XX : grandes régions), lus seulement quand on choisit ce pays ;
    // le NUTS 3 d'un pays (« nuts3-IT ») = eu-nuts3.json.gz, lu une fois et découpé ici
    const PAYS_SHORT = ['DE', 'IT', 'ES', 'PT', 'GB', 'IE', 'NL', 'PL', 'AT', 'US', 'CA', 'DZ', 'MA', 'TN', 'AR', 'BR', 'AU', 'RU'];
    const PAYS_FR = {DE: 'Allemagne', IT: 'Italie', ES: 'Espagne', PT: 'Portugal', GB: 'Royaume-Uni', IE: 'Irlande', NL: 'Pays-Bas', PL: 'Pologne', AT: 'Autriche', US: 'États-Unis', CA: 'Canada', DZ: 'Algérie', MA: 'Maroc', TN: 'Tunisie', AR: 'Argentine', BR: 'Brésil', AU: 'Australie', RU: 'Russie'}; // en attendant pays/index.json (mêmes noms)
    // copie de pays/index.json (r : grandes régions, nuts : NUTS 3) : les réglages se construisent avant la liste
    const PAYS_REG = new Set('AZ BE BT BF CA ES US GN GW HK HU IE IT XK LV MV MT NP NZ UG PH RU SI SD SS LK TW TH'.split(' '));
    const PAYS_NUTS = new Set('AL DE AT BE BG CY HR DK ES EE FI FR GR HU IE IS IT XK LV LI LT LU MK MT ME NO NL PL PT RO RS SK SI SE CH CZ TR'.split(' '));
    const PAYS_LV = {IT: {reg: 'Régions', adm1: 'Provinces'}, ES: {reg: 'Communautés autonomes', adm1: 'Provinces'}, US: {adm1: 'États fédérés', reg: 'Grandes régions (Census)'}, DE: {adm1: 'Länder'}, AT: {adm1: 'Länder'}, CA: {adm1: 'Provinces et territoires'}};
    const PAYS_REG_FIRST = new Set(['IT', 'ES']); // des provinces nombreuses : les régions d'abord
    const fileOf = id => {
        if (FILES[id]) return {url: `${GEO_DIR}${id}.json${GZ.has(id) ? '.gz' : ''}`, gz: GZ.has(id), attr: ATTR[FILES[id]], shared: id === 'eu-nuts3'};
        if (/^(adm1|reg)-[A-Z]{2}$/.test(id)) return {url: `${GEO_DIR}pays/${id}.json.gz`, gz: true, attr: ATTR.ne1};
        if (/^nuts3-[A-Z]{2}$/.test(id)) return {url: `${GEO_DIR}eu-nuts3.json.gz`, gz: true, attr: ATTR.nuts, shared: true, sub: id.slice(6)};
        // 🏘 les communes d'un pays installées à la demande (heritage-communes-monde.js, lib/grands_packs.php lot W) : servies par le routeur
        //    à l'adresse assets/data/tw-communes_<pays>.json.gz ; la mention de la source est dans le fichier (raw.attr)
        if (/^w-[A-Z]{2}-communes$/.test(id)) return {url: `assets/data/tw-communes_${id.slice(2, 4).toLowerCase()}.json.gz`, gz: true, attr: '', world: true};
        return null;
    };
    let paysIdx = null, paysIdxP = null;
    const paysIndex = () => paysIdx ? Promise.resolve(paysIdx) : paysIdxP || (paysIdxP = fetch(`${GEO_DIR}pays/index.json?v=${GEO_V}`, {credentials: 'same-origin'})
        .then(r => { if (!r.ok) throw new Error('Liste des pays introuvable.'); return r.json(); }).then(j => { paysIdx = Array.isArray(j?.countries) ? j.countries : []; redrawWaiting(); return paysIdx; })
        .catch(e => { paysIdxP = null; throw e; }));
    const paysEntry = cc => paysIdx?.find(x => x.c === cc) || null;
    const paysName = cc => { const n = paysEntry(cc)?.n || PAYS_FR[cc] || ''; return window.LCNDA_I18N?.pays?.(cc, n) || n || cc; };
    const paysOf = o => /^[A-Z]{2}$/.test(String(o?.country || '')) ? String(o.country) : 'DE';
    /** les niveaux de détail d'un pays : [niveau, fond, nom] */
    // 🏘 com : les communes de ce pays, si elles sont installées (heritage-communes-monde.js) ; toujours en dernier
    const CMW = () => ext.communesMonde || null;
    function paysLevels(cc, com = !!CMW()?.isInstalled?.(cc)) {
        const e = paysEntry(cc), r = e ? !!e.r : PAYS_REG.has(cc), n = e ? !!e.nuts : PAYS_NUTS.has(cc), names = PAYS_LV[cc] || {};
        const L = MAPS.pays.levels.filter(([l]) => l === 'adm1' || (l === 'reg' && r) || (l === 'nuts3' && n) || (l === 'cty' && cc === 'US')).map(([l, id, nm]) => [l, id.replace('*', cc), names[l] || nm]);
        const out = PAYS_REG_FIRST.has(cc) ? [...L.filter(x => x[0] === 'reg'), ...L.filter(x => x[0] !== 'reg')] : L;
        return com ? [...out, ['com', `w-${cc}-communes`, 'Communes (villes)']] : out;
    }
    const keyOfLevels = L => L.map(([l, , n]) => l + ':' + n).join('|');
    const paysKey = cc => keyOfLevels(paysLevels(cc));
    /** le NUTS 3 d'un pays, découpé dans celui de l'Europe */
    const nutsPart = (raw, cc) => { const e = paysEntry(cc); return {...raw, name: `${paysName(cc)} — NUTS 3`, country: e ? [e.n, cc, ...(e.a || [])] : [cc], view: e?.v,
        topo: {...raw.topo, objects: {z: {...raw.topo.objects.z, geometries: raw.topo.objects.z.geometries.filter(g => g.properties?.p === cc)}}}}; };
    // pays de chaque fond des communes (un lieu d'un autre pays n'y est pas cherché par son nom)
    const COUNTRY = {'fr-communes': ['france', 'fr', 'fra', 'guadeloupe', 'martinique', 'guyane', 'guyane francaise', 'la reunion', 'reunion', 'mayotte'], 'be-communes': ['belgique', 'belgium', 'belgie', 'belgien', 'be', 'bel'],
        'ch-communes': ['suisse', 'switzerland', 'schweiz', 'svizzera', 'ch', 'che'], 'lu-communes': ['luxembourg', 'luxemburg', 'letzebuerg', 'lu', 'lux']};
    const PARENT_WORD = {'fr-communes': 'le département', 'be-communes': 'la province', 'ch-communes': 'le canton', 'lu-communes': 'le canton'};
    const DOM = {971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 976: 'Mayotte'};
    // les cartes, leurs niveaux de détail [niveau, fond, nom] et leur cadrage de départ [ouest, sud, est, nord]
    const MAPS = {
        fr: {label: 'France', levels: [['dep', 'fr-departements', 'Départements'], ['reg', 'fr-regions', 'Régions'], ['com', 'fr-communes', 'Communes (villes)'], ['par', 'fr-departements', 'Paroisses (zones autour des églises)'], ['circo', 'fr-circo-2012', 'Circonscriptions législatives (depuis 2012)'],
            ['circoA', '@circo', 'Circonscriptions législatives : automatique selon la date'], ['regA', '@reg', 'Régions : automatique selon la date'],
            ['circo88', 'fr-circo-1988', 'Circonscriptions législatives (1988–2007)'], ['reg15', 'fr-regions-2015', 'Anciennes régions (22, de 1982 à 2015)'], ['can14', 'fr-cantons-2014', 'Cantons d’avant 2015 (en 2014)'], ['arr14', 'fr-arrondissements-2014', 'Arrondissements (en 2014)'],
            ['g1789', 'fr-1789-generalites', 'Généralités (1789)'], ['p1789', 'fr-1789-provinces', 'Provinces (1789)'], ['d1789', 'fr-1789-dioceses', 'Diocèses (1789)'], ['b1789', 'fr-1789-bailliages', 'Bailliages et sénéchaussées (1789)'], ['plm', 'fr-arrondissements-plm', 'Arrondissements de Paris, Lyon et Marseille']], view: [-5.2, 41.3, 9.6, 51.15], ctx: true, insets: true, zoneBase: 'fr-departements', zoneWord: ['un département', 'Département', 'des départements', '35, Gers, Côtes-d’Armor…']},
        be: {label: 'Belgique', levels: [['prov', 'be-provinces', 'Provinces'], ['reg', 'be-regions', 'Régions'], ['nuts3', 'nuts3-BE', 'Arrondissements (NUTS 3)'], ['com', 'be-communes', 'Communes (villes)']], view: [2.5, 49.47, 6.43, 51.53], ctx: true, zoneBase: 'be-provinces', zoneWord: ['une province', 'Province', 'des provinces', 'Liège, Anvers, Hainaut…']},
        ch: {label: 'Suisse', levels: [['cant', 'ch-cantons', 'Cantons'], ['reg', 'ch-regions', 'Grandes régions'], ['com', 'ch-communes', 'Communes (villes)']], view: [5.92, 45.8, 10.52, 47.84], ctx: true, zoneBase: 'ch-cantons', zoneWord: ['un canton', 'Canton', 'des cantons', 'Vaud, VD, Berne…']},
        lu: {label: 'Luxembourg', levels: [['cant', 'lu-cantons', 'Cantons'], ['com', 'lu-communes', 'Communes (villes)']], view: [5.72, 49.43, 6.55, 50.19], ctx: true, zoneBase: 'lu-cantons', zoneWord: ['un canton', 'Canton', 'des cantons', 'Clervaux, Esch-sur-Alzette…']},
        eu: {label: 'Europe', levels: [['pays', 'monde-50m', 'Pays'], ['nuts1', 'eu-nuts1', 'Grandes régions (NUTS 1)'], ['nuts2', 'eu-nuts2', 'Régions (NUTS 2)'], ['nuts3', 'eu-nuts3', 'NUTS 3 (départements, Kreise, provinces…)']], view: [-24.5, 34.3, 44.8, 71.3], ctx: true},
        monde: {label: 'Monde', levels: [['pays', 'monde', 'Pays'], ['cont', 'continents', 'Continents']], view: [-180, -57, 180, 83.7]},
        // 🌍 n'importe quel pays (o.country) : ses niveaux et son cadrage viennent de pays/index.json (paysLevels, viewOf)
        pays: {label: '🌍 Un autre pays…', levels: [['adm1', 'adm1-*', 'Régions, États, provinces'], ['reg', 'reg-*', 'Grandes régions'], ['nuts3', 'nuts3-*', 'NUTS 3 (départements, Kreise, provinces…)'], ['cty', 'us-comtes', 'Comtés']], ctx: true, insets: true}, // 🔍 insets : ses territoires éloignés (Alaska, Hawaï, Canaries…) en vignettes
    };
    // cadrages tout faits [clé, nom, [ouest, sud, est, nord]]
    const FRAMES_WORLD = [['monde', 'Le monde entier', [-180, -57, 180, 83.7]], ['europe', 'Europe', [-24.5, 34.3, 44.8, 71.3]], ['euouest', 'Europe de l’Ouest', [-11, 35.6, 17.5, 59.5]], ['france', 'France et voisins', [-6.5, 41, 11, 51.8]],
        ['ilesbrit', 'Îles Britanniques', [-11, 49.7, 2.3, 59.4]], ['iberique', 'Péninsule Ibérique', [-10, 35.8, 4.5, 44]], ['italie', 'Italie', [6.5, 36.4, 18.6, 47.2]], ['allemagne', 'Allemagne et Benelux', [2.4, 47.1, 15.2, 55.1]],
        ['scandinavie', 'Scandinavie', [4, 54.4, 31.8, 71.3]], ['eucentrale', 'Europe centrale', [8.5, 45, 25, 55.5]], ['balkans', 'Balkans', [13, 35.5, 30, 48.5]], ['med', 'Méditerranée', [-10, 29.5, 37, 47.5]],
        ['afnord', 'Afrique du Nord', [-17.5, 18, 37, 38.5]], ['afouest', 'Afrique de l’Ouest', [-18, 3.5, 16, 25]], ['afrique', 'Afrique', [-19, -35.5, 52.5, 38]], ['moyenorient', 'Proche et Moyen-Orient', [25, 12, 63, 42.5]],
        ['ocindien', 'Océan Indien', [28, -38, 100, 26]], ['asie', 'Asie', [25, -11, 150, 56]], ['asiesudest', 'Asie du Sud-Est', [92, -11, 141, 29]], ['oceanie', 'Océanie', [110, -48, 180, 0]],
        ['atlantique', 'Atlantique Nord (vers l’Amérique)', [-100, 15, 20, 62]], ['amnord', 'Amérique du Nord', [-168, 14, -52, 72]], ['quebec', 'Québec et Acadie', [-80, 42, -57, 53]], ['usa', 'États-Unis', [-125, 24, -66, 50]],
        ['antilles', 'Antilles et Caraïbes', [-86, 9.5, -59, 24.5]], ['amcentrale', 'Amérique centrale', [-118, 6, -59, 33]], ['amsud', 'Amérique du Sud', [-82, -56, -34, 13]]];
    const FRAMES_FR = [['nordouest', 'Bretagne, Normandie, Pays de la Loire', [-5.2, 46.2, 1.9, 50.1]], ['nord', 'Nord, Picardie, Île-de-France', [0.8, 48, 4.4, 51.15]], ['est', 'Grand Est, Bourgogne, Franche-Comté', [2.8, 46.1, 8.3, 50.2]],
        ['centre', 'Centre et Massif central', [-0.5, 44.2, 4.9, 48.6]], ['sudouest', 'Sud-Ouest', [-2, 42.3, 3.3, 47]], ['sudest', 'Sud-Est et Alpes', [2.7, 42.9, 7.8, 46.6]], ['idf', 'Île-de-France', [1.4, 48.1, 3.6, 49.25]], ['corse', 'Corse', [8.4, 41.3, 9.7, 43.1]],
        ['paris', 'Paris', [2.22, 48.81, 2.47, 48.91]], ['lyon', 'Lyon', [4.76, 45.7, 4.9, 45.81]], ['marseille', 'Marseille', [5.22, 43.16, 5.54, 43.4]]];
    const framesOf = map => map === 'fr' ? FRAMES_FR : map === 'eu' || map === 'monde' ? FRAMES_WORLD : [];

    const store = new Map(); // fond → {data} | {promise} | {error}
    const waiting = new Map(); // jeton → {spec, width} : dessins à refaire quand leur fond arrive
    let waitSeq = 0, uidSeq = 0;
    /** clé d'un nom de commune : sans accents ni tirets, « St » = « Saint » */
    const nameKey = s => fold(s).replace(/\bste\b/g, 'sainte').replace(/\bst\b/g, 'saint');
    const ARTICLE = /^(le|la|les|l|de|het|den|d) /;
    function decode(raw, id) {
        const t0 = raw?.topo; if (!t0 || !Array.isArray(t0.arcs) || !t0.objects?.z || !Array.isArray(t0.objects.z.geometries)) throw new Error('Fond de carte illisible.');
        const communes = /-communes$/.test(id), meres = communes || id === 'us-comtes', zones = [], lines = []; // meres : ses zones ont une zone mère (département, État) dont on tire les limites
        // une topologie (plus, pour les communes, une par département d'outre-mer : « more »)
        [t0, ...(Array.isArray(raw.more) ? raw.more : [])].forEach(t => {
            if (!Array.isArray(t?.arcs) || !Array.isArray(t.objects?.z?.geometries)) return;
            const [sx, sy] = t.transform?.scale || [1, 1], [tx, ty] = t.transform?.translate || [0, 0];
            const arcs = t.arcs.map(a => { let x = 0, y = 0; const out = new Float64Array(a.length * 2); for (let i = 0; i < a.length; i++) { x += a[i][0]; y += a[i][1]; out[i * 2] = x * sx + tx; out[i * 2 + 1] = y * sy + ty; } return out; });
            const ring = idx => { let n = 0; for (const i of idx) { const a = arcs[i < 0 ? ~i : i]; if (a) n += a.length / 2; } const pts = new Float64Array(n * 2); let m = 0;
                for (const i of idx) { const a = arcs[i < 0 ? ~i : i]; if (!a) continue; const k = a.length / 2; for (let j = 0; j < k; j++) { if (j === 0 && m) continue; const q = i < 0 ? k - 1 - j : j; pts[m++] = a[q * 2]; pts[m++] = a[q * 2 + 1]; } } return pts.subarray(0, m); };
            const arcOwner = meres ? new Map() : null; // arc → parent de la 1re commune (ou du 1er comté) qui l'emprunte (limites des départements, des États, plus bas)
            t.objects.z.geometries.forEach(g => {
                const p = g.properties || {}, refs = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [], polys = refs.map(pp => pp.map(ring));
                let b = [Infinity, Infinity, -Infinity, -Infinity]; polys.forEach(pp => { const r = pp[0]; if (!r) return; for (let i = 0; i < r.length; i += 2) { if (r[i] < b[0]) b[0] = r[i]; if (r[i] > b[2]) b[2] = r[i]; if (r[i + 1] < b[1]) b[1] = r[i + 1]; if (r[i + 1] > b[3]) b[3] = r[i + 1]; } });
                const code = String(p.i ?? ''), parent = String(p.p ?? (raw.parentFromCode && code ? (/^97/.test(code) ? code.slice(0, 3) : code.slice(0, 2)) : ''));
                if (!polys.length || !polys[0][0]?.length) return;
                zones.push({i: zones.length, id: code, name: String(p.n ?? p.i ?? ''), alt: Array.isArray(p.a) ? p.a.map(String) : [], parent, label: Array.isArray(p.l) ? p.l.map(Number) : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], outre: !!p.o, old: !!p.x, polys, bbox: b});
                if (arcOwner) refs.flat(2).forEach(i => { const k = i < 0 ? ~i : i, o = arcOwner.get(k); if (o === undefined) arcOwner.set(k, {p: parent, n: 1, outre: !!p.o}); else { o.n++; if (o.p !== parent) o.diff = true; } });
            });
            // les limites des départements (ou provinces, cantons), tirées des communes elles-mêmes : exactement sur leurs limites
            if (arcOwner) arcOwner.forEach((o, k) => { if (o.diff) { const a = arcs[k]; let b0 = Infinity, b1 = Infinity, b2 = -Infinity, b3 = -Infinity; for (let i = 0; i < a.length; i += 2) { if (a[i] < b0) b0 = a[i]; if (a[i] > b2) b2 = a[i]; if (a[i + 1] < b1) b1 = a[i + 1]; if (a[i + 1] > b3) b3 = a[i + 1]; } lines.push({a, outre: o.outre, bbox: [b0, b1, b2, b3]}); } });
        });
        const index = new Map(), add = (k, z) => { const f = fold(k); if (f && !index.has(f)) index.set(f, z); };
        if (id === 'us-comtes') { // les villes indépendantes (codes 510 et plus : Baltimore, St. Louis, la Virginie) ne sont pas le comté du même nom : « Baltimore city » / « Baltimore County »
            const cle = z => `${z.parent}|${fold(z.name)}`, ville = z => /^(24|29|32|51)[5-9]\d\d$/.test(z.id), comtes = new Set(zones.filter(z => !ville(z)).map(cle));
            zones.filter(ville).forEach(z => { const a = z.alt.filter(x => !/ County\b/.test(x)), c = a.filter(x => /[,(]/.test(x)).map(x => x.replace(/^(.*?)(,| \()/, '$1 city$2')); if (comtes.has(cle(z))) { z.alt = [...c, ...a.filter(x => /\d/.test(x))]; z.name += ' city'; } else z.alt = [...a, ...c, `${z.name} city`]; });
        }
        const pfx = String(raw.pfx || '');
        if (!communes) { zones.forEach(z => { add(z.id, z); if (/^0\d$/.test(z.id) || (id === 'us-comtes' && /^0/.test(z.id))) add(z.id.slice(1), z); }); zones.forEach(z => z.alt.forEach(a => add(a, z))); zones.forEach(z => add(z.name, z)); }
        // communes : les codes (et anciens codes) d'un côté, les noms (souvent les mêmes pour des centaines de communes) de l'autre
        const byName = new Map(), byAlt = new Map(), push = (m, k, z) => { if (!k) return; const l = m.get(k); if (!l) m.set(k, [z]); else if (!l.includes(z)) l.push(z); };
        if (communes) zones.forEach(z => {
            add(z.id, z); if (pfx) add(pfx + z.id, z); if (/^\d+$/.test(z.id) && pfx) add(pfx + String(Number(z.id)), z);
            const k = nameKey(z.name); push(byName, k, z); if (ARTICLE.test(k)) push(byName, k.replace(ARTICLE, ''), z);
            z.alt.forEach(a => { if (/^\d[\dAB]\d{2,6}$/i.test(a)) add(a, z); else { const ka = nameKey(a); push(byAlt, ka, z); if (ARTICLE.test(ka)) push(byAlt, ka.replace(ARTICLE, ''), z);
                const arr = ka.match(/^(.+ \d+)(e|er) arrondissement$/); if (arr) { push(byAlt, arr[1] + arr[2], z); push(byAlt, arr[1], z); } } }); // « Paris 12e », « Lyon 3 »
        });
        const dupNames = new Set(); const seen = new Set(); zones.forEach(z => { const f = fold(z.name); if (seen.has(f)) dupNames.add(f); seen.add(f); });
        return {id, name: String(raw.name || id), attr: fileOf(id)?.attr || String(raw.attr || '').slice(0, 200), parentWord: String(raw.parentWord || ''), zones, index, dupNames, bbox: raw.bbox, communes, byName, byAlt, lines, pfx, parentBase: String(raw.parentBase || ''), byParent: !!raw.byParent, period: Array.isArray(raw.period) ? raw.period : null,
            country: COUNTRY[id] || (Array.isArray(raw.country) ? raw.country.map(fold).filter(Boolean) : []), view: Array.isArray(raw.view) && raw.view.length === 4 ? raw.view.map(Number) : null};
    }
    /** un fichier compressé (gzip) : décompressé ici, sans dépendre du serveur */
    async function readGeo(r, gz) {
        if (!gz) return r.json();
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf)); // déjà décompressé en route
        if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas ouvrir ce fond de carte.');
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const rawMem = new Map(); // eu-nuts3 : lu une fois, puis découpé par pays
    function load(id) {
        if (id === '@villes' && ext.carteOutils?.loadCities) { // ↔ les grandes villes (« À la même latitude que mon village », heritage-carte-outils.js)
            const h0 = store.get(id); if (h0?.data) return Promise.resolve(h0.data); if (h0?.promise) return h0.promise;
            const promise = ext.carteOutils.loadCities().then(data => { store.set(id, {data}); redrawWaiting(); return data; }).catch(e => { store.set(id, {error: e?.message || String(e)}); redrawWaiting(); throw e; });
            store.set(id, {promise}); return promise;
        }
        if (id === '@villes-famille' && ext.villesCarte?.loadFamily) { // 🏙 « Les lieux de ma famille » (heritage-villes-carte.js, api villes_famille)
            const h0 = store.get(id); if (h0?.data) return Promise.resolve(h0.data); if (h0?.promise) return h0.promise;
            const promise = ext.villesCarte.loadFamily().then(data => { store.set(id, {data}); redrawWaiting(); return data; }).catch(e => { store.set(id, {error: e?.message || String(e)}); redrawWaiting(); throw e; });
            store.set(id, {promise}); return promise;
        }
        const f = fileOf(id); if (!f) return Promise.reject(new Error('Fond de carte inconnu.'));
        const hit = store.get(id); if (hit?.data) return Promise.resolve(hit.data); if (hit?.promise) return hit.promise;
        const get1 = url => fetch(`${url}?v=${GEO_V}`, {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error('Fond de carte introuvable.'); return readGeo(r, f.gz); });
        // 🏘 un pays découpé par région (États-Unis : un pack par État, heritage-communes-monde.js) : les régions installées réunies (« more »)
        const parts = f.world ? (CMW()?.installedPacks?.(id.slice(2, 4)) || []) : [];
        const get = () => (parts.length > 1 || (parts[0] && !f.url.endsWith(`/${parts[0]}.json.gz`))
            ? Promise.all(parts.map(pk => get1(`assets/data/${pk}.json.gz`))).then(list => { const [a, ...rest] = list; const bb = list.map(x => x.bbox).filter(b => Array.isArray(b) && b.length === 4);
                return {...a, more: [...(Array.isArray(a.more) ? a.more : []), ...rest.flatMap(x => [x.topo, ...(Array.isArray(x.more) ? x.more : [])])], units: list.reduce((n, x) => n + (Number(x.units) || 0), 0),
                    bbox: bb.length ? [Math.min(...bb.map(b => b[0])), Math.min(...bb.map(b => b[1])), Math.max(...bb.map(b => b[2])), Math.max(...bb.map(b => b[3]))] : a.bbox}; })
            : get1(f.url));
        const raw0 = !f.shared ? get() : rawMem.get(f.url) || (rawMem.set(f.url, get().catch(e => { rawMem.delete(f.url); throw e; })), rawMem.get(f.url));
        const promise = (f.sub ? Promise.all([raw0, paysIndex().catch(() => null)]).then(([raw]) => nutsPart(raw, f.sub)) : raw0)
            .then(async raw => { const data = decode(raw, id); if (f.world && data.parentBase && fileOf(data.parentBase)) await load(data.parentBase).catch(() => {}); /* 🏘 « Valombre (Bavière) » : la région d'abord */ store.set(id, {data}); redrawWaiting(); return data; })
            .catch(e => { store.set(id, {error: (e?.name === 'AbortError' || e?.network === true || (e instanceof TypeError && /fetch|network|load failed/i.test(String(e.message || '')))) ? i18n('Pas de connexion avec LCNDA : rien n’est perdu, réessaie.') : e.message || 'Fond de carte indisponible.'}); redrawWaiting(); throw e; }); // téléchargement coupé : « réessaie », pas « Failed to fetch »
        store.set(id, {promise}); return promise;
    }
    const loaded = id => store.get(id)?.data || null;
    /** 🏘 un fond retiré ou réinstallé (les communes d'un pays) : relu au prochain dessin */
    const forget = id => { store.delete(id); };
    function redrawWaiting() {
        clearTimeout(redrawWaiting.t); redrawWaiting.t = setTimeout(() => {
            if (typeof document === 'undefined') return;
            document.querySelectorAll('[data-geo-wait]').forEach(el => { const w = waiting.get(el.getAttribute('data-geo-wait')); const root = el.closest('svg'); if (!w || !root?.parentNode) return; if (w.needs.some(n => store.get(n)?.promise)) return; waiting.delete(el.getAttribute('data-geo-wait')); try { root.outerHTML = DR.svg(w.spec, w.width); } catch (_) {} });
            if (waiting.size > 300) [...waiting.keys()].slice(0, waiting.size - 300).forEach(k => waiting.delete(k));
        }, 30);
    }

    /* ═════════ Les projections : (λ, φ en radians) → (x, y) ; y vers le haut ═════════
     * Chaque projection : f(λ, φ) → [x, y] (NaN = point caché : face cachée du globe, trop loin du centre), inv(x, y) → [λ, φ]
     * (formule exacte quand elle existe, sinon Newton à deux dimensions), fq (sans tableau, pour les 35 000 communes),
     * cut(anneau) → les morceaux d'un contour coupés proprement (à la ligne opposée au centre, au bord du globe) ou null s'il
     * n'y a rien à couper, outline() → le bord de la Terre projetée (ellipse, cercle…).
     * Trois familles : « coupées » (monde, cylindres, coniques : λ' = λ − λ0 entre −π et π, coupure à λ0 ± 180°) ; « en 3D »
     * (azimutales, Transverse Mercator, Cassini : le point tourné vers le centre, puis gardé dans des demi-espaces) ;
     * la Lambert azimutale équivalente (par défaut, la plus rapide, inchangée). */
    const RAD = Math.PI / 180, HALF = Math.PI / 2, SQ2 = Math.SQRT2;
    const wrap = l => { if (Math.abs(l) > 40) l %= 2 * Math.PI; /* une longitude sans sa virgule (« 4512345678901 ») : pas des milliards de tours */ while (l > Math.PI) l -= 2 * Math.PI; while (l < -Math.PI) l += 2 * Math.PI; return l; };
    const EE = {A1: 1.340264, A2: -0.081106, A3: 0.000893, A4: 0.003796, M: Math.sqrt(3) / 2};
    const ROB_X = [1, .9986, .9954, .99, .9822, .973, .96, .9427, .9216, .8962, .8679, .835, .7986, .7597, .7186, .6732, .6213, .5722, .5322];
    const ROB_Y = [0, .062, .124, .186, .248, .31, .372, .434, .4958, .5571, .6176, .6769, .7346, .7903, .8435, .8936, .9394, .9761, 1];
    const robI = (tab, d) => { const a = clamp(Math.abs(d) / 5, 0, 18), i = Math.min(17, Math.floor(a)), f = a - i; return tab[i] + (tab[i + 1] - tab[i]) * f; };
    const NAN2 = () => [NaN, NaN];
    const asinC = v => Math.asin(v > 1 ? 1 : v < -1 ? -1 : v);
    const sinc = a => (Math.abs(a) < 1e-12 ? 1 : Math.sin(a) / a);
    /** la liste montrée dans les menus : [clé, nom, groupe, ce qu'elle garde et quand la prendre] */
    const PROJ_GROUPS = ['Monde', 'Pays et régions', 'Globe et vues', 'Historiques', '✨ Surprenantes'];
    const PROJS = [
        ['equalearth', 'Equal Earth', 0, 'Surfaces justes, formes douces : la carte du monde conseillée aujourd’hui.'],
        ['robinson', 'Robinson', 0, 'Ni surfaces ni angles exacts, mais un monde agréable à l’œil (atlas d’école).'],
        ['naturalearth', 'Natural Earth I', 0, 'Un compromis doux, proche de Robinson, aux coins arrondis.'],
        ['winkel3', 'Winkel tripel', 0, 'Le meilleur compromis pour le monde (National Geographic) : peu de déformation partout.'],
        ['mollweide', 'Mollweide', 0, 'Surfaces justes, le monde dans une ellipse ; les bords sont étirés.'],
        ['hammer', 'Hammer', 0, 'Surfaces justes, le monde dans une ellipse aux bords moins pincés.'],
        ['aitoff', 'Aitoff', 0, 'Le monde dans une ellipse, avec peu de déformation au centre.'],
        ['eckert4', 'Eckert IV', 0, 'Surfaces justes, pôles en ligne, bords arrondis.'],
        ['eckert6', 'Eckert VI', 0, 'Surfaces justes, pôles en ligne, bords en courbe douce.'],
        ['kavrayskiy7', 'Kavraïski VII', 0, 'Un compromis simple : les distances sont peu faussées.'],
        ['wagner6', 'Wagner VI', 0, 'Un compromis simple : ni trop étiré aux pôles, ni trop écrasé.'],
        ['sinusoidal', 'Sinusoïdale', 0, 'Surfaces justes et distances justes le long des parallèles ; bords très penchés.'],
        ['equirect', 'Équirectangulaire (plate carrée)', 0, 'Longitude et latitude en simple quadrillage : la plus simple ; étire les pays du Nord.'],
        ['miller', 'Miller', 0, 'Comme Mercator, mais moins étirée vers les pôles, qui se voient.'],
        ['gallpeters', 'Gall-Peters (surfaces justes)', 0, 'Surfaces justes dans un rectangle : la vraie taille de l’Afrique, des formes écrasées.'],
        ['vandergrinten', 'Van der Grinten', 0, 'Le monde dans un cercle, comme les anciennes cartes du National Geographic.'],
        ['patterson', 'Patterson', 0, 'Un rectangle de compromis, plus doux que Mercator ou Miller.'],
        ['laea', 'Lambert azimutale équivalente', 1, 'Surfaces justes autour du centre : la projection officielle des cartes de l’Europe.'],
        ['lambert', 'Lambert conique conforme', 1, 'Angles et formes justes : bien pour un pays plus large que haut.'],
        ['lambert93', 'Lambert-93 (France officielle)', 1, 'La projection officielle de la France (IGN) : parallèles 44° et 49°, centre 3° Est. Fixe : son centre ne se change pas.'],
        ['albers', 'Albers conique équivalente', 1, 'Surfaces justes pour un grand pays large (États-Unis, Russie, Europe).'],
        ['conic', 'Conique équidistante', 1, 'Distances justes le long des méridiens : bien pour une région moyenne.'],
        ['tmerc', 'Transverse Mercator (UTM)', 1, 'Angles justes près du méridien du centre : pour un pays plus haut que large (Chili, Italie, Norvège).'],
        ['mercator', 'Mercator', 1, 'Angles justes (le cap des marins), comme les cartes en ligne ; grossit beaucoup le Nord.'],
        ['polyconic', 'Polyconique', 1, 'L’ancienne carte des États-Unis : juste le long du méridien du centre.'],
        ['ortho', 'Orthographique (globe vu de l’espace)', 2, 'La Terre vue de très loin, comme une photo : la face cachée ne se voit pas. Règle le centre et la rotation.'],
        ['perspective', 'Perspective verticale (vue de satellite)', 2, 'La Terre vue d’un satellite proche (à une fois son rayon) : on en voit moins qu’avec le globe.'],
        ['stereo', 'Stéréographique', 2, 'Angles justes, les cercles restent des cercles : belle pour les régions polaires.'],
        ['azeq', 'Azimutale équidistante', 2, 'Distances justes depuis le centre : centre-la sur le village de la famille pour voir jusqu’où elle est partie.'],
        ['gnomonic', 'Gnomonique', 2, 'Le plus court chemin (grand cercle) est une ligne droite ; très déformée loin du centre.'],
        ['cassini', 'Cassini (carte de Cassini, XVIIIe siècle)', 3, 'Distances justes le long du méridien du centre : la projection de la carte de Cassini.'],
        ['bonne', 'Bonne (carte d’État-major, 1820-1866)', 3, 'Surfaces justes : la projection de la carte d’État-major française.'],
        // ✨ maquette docs/design/projections-fleuves.html : calculées par d3-geo-projection / d3-geo-polygon (assets/vendor/d3-geo, chargés à la
        //    demande : heritage-projections-surprenantes.js) ; écartées exprès : AuthaGraph (brevetée), la rétroazimutale de Craig (usage religieux)
        ['spilhaus', 'Océans d’abord (façon Spilhaus)', 4, '✓ tous les océans réunis en un seul · ✗ les continents coupés sur les bords'],
        ['fuller', 'Icosaèdre façon Fuller', 4, '✓ les continents presque sans déformation · ✗ pas de haut ni de bas, déroutant'],
        ['waterman', 'Papillon de Waterman', 4, '✓ très belles proportions · ✗ les océans coupés en morceaux'],
        ['goode', 'Goode interrompue', 4, '✓ les surfaces exactes · ✗ les océans fendus'],
        ['berghaus', 'Étoile de Berghaus', 4, '✓ l’hémisphère nord superbe · ✗ le sud éclaté en branches'],
        ['peirce', 'Peirce quincunciale', 4, '✓ les angles exacts, se répète en pavé · ✗ les quatre coins très déformés'],
        ['bertin', 'Bertin 1953', 4, '✓ vivante, l’Europe bien visible · ✗ déformée exprès, pas pour mesurer'],
        ['nicolosi', 'Globe de Nicolosi', 4, '✓ l’effet globe ancien · ✗ seulement un hémisphère à la fois'],
        ['lee', 'Tétraèdre de Lee', 4, '✓ un triangle étonnant et juste · ✗ peu lisible pour les petits pays'],
        // ✨ sept de plus (décembre 2026) ; leurs lieux et réglages : o.projPts, o.projTilt, o.projAlt, o.projZoom (heritage-diagram-projections.js)
        ['twopoint', 'Équidistante à deux points', 4, '✓ distances justes depuis deux lieux, parfait pour une migration · ✗ le reste du monde déformé'],
        ['village', 'Mon village à la loupe (le monde qui rapetisse)', 4, '✓ frappante, toute la famille sur une carte · ✗ impossible d’y mesurer'],
        ['satellite', 'Vue de satellite penchée', 4, '✓ superbe pour une page de titre · ✗ on ne voit qu’une partie du monde'],
        ['werner', 'Cœur de Werner', 4, '✓ superbe pour un cadeau ou un mariage · ✗ les bords très tordus'],
        ['hemispheres', 'Deux hémisphères, façon atlas ancien', 4, '✓ le look des vieux atlas, lisible · ✗ les océans coupés au milieu'],
        ['armadillo', 'Armadillo (Raisz)', 4, '✓ étonnante et lisible · ✗ une partie de la Terre cachée derrière'],
        ['loximuthal', 'Loxodromique', 4, '✓ montre les traversées des émigrants · ✗ forme du monde étrange'],
        // ✨ et quatre de plus ; le trajet du ruban : o.projRoute ([{lon, lat, name}…], 30 au plus), sa largeur o.projWidth (km)
        ['atlantis', 'Atlantis (Bartholomew)', 4, '✓ idéale pour les départs vers l’Amérique · ✗ l’Asie rejetée sur les bords'],
        ['ribbon', 'Carte en ruban', 4, '✓ un trajet de village en village se lit d’un coup · ✗ on ne voit que ce qui borde le trajet'],
        ['goodeocean', 'Goode « océans entiers »', 4, '✓ va bien avec la carte des océans et les traversées · ✗ les continents coupés'],
        ['planet', 'Petite planète', 4, '✓ très amusante pour une couverture · ✗ purement décorative'],
        // ✨ 28 de plus (maquette docs/design/projections-villes.html), toutes calculées par d3 (chargé à la demande) ; Eckert I, II, III et V comptent pour une
        ['cube', '🎲 Le monde sur un dé', 4, '✓ se découpe et se plie en vrai dé (🖨 Planche à découper) · ✗ coupé en 6 morceaux'],
        ['dodeca', '⚽ Ballon à 12 faces', 4, '✓ très peu déformé · ✗ beaucoup de coupures'],
        ['healpix', '🏰 En créneaux (HEALPix)', 4, '✓ surfaces justes, look de château fort · ✗ les dents coupent les pôles'],
        ['collignon', '🔺 Le monde en triangle', 4, '✓ surfaces justes, forme inattendue · ✗ pôles très écrasés'],
        ['lagrange', '⭕ Le monde dans un cercle (Lagrange)', 4, '✓ angles justes, un rond parfait · ✗ bords très agrandis'],
        ['august', '🌸 Pétales arrondis (August)', 4, '✓ angles justes, forme de fleur · ✗ grand monde aux bords'],
        ['guyou', '⬛ Deux carrés (Guyou)', 4, '✓ angles justes, chaque hémisphère dans un carré · ✗ peu connue, déroutante'],
        ['gringorten', '🔷 Carré équivalent (Gringorten)', 4, '✓ surfaces justes dans un carré · ✗ coins tordus'],
        ['wiechel', '🌀 Moulinet (Wiechel)', 4, '✓ pôle au centre, en tourbillon · ✗ seulement pour le plaisir'],
        ['bottomley', '💗 Cœur réglable (Bottomley)', 4, '✓ entre le cœur de Werner et Bonne, un curseur règle la forme · ✗ déforme les bords'],
        ['gilbert', '🔮 Le monde sur une boule (Gilbert)', 4, '✓ toute la Terre sur un seul globe · ✗ bords écrasés'],
        ['retro', '🧭 Vers mon village (Hammer)', 4, '✓ depuis n’importe où, la direction exacte de ton village (ou d’un lieu choisi) · ✗ forme très étrange ; elle se replie, seule la moitié lisible est dessinée'],
        ['naturalearth2', 'Natural Earth II', 0, '✓ plus arrondie que la I, pôles plus doux · ✗ ni surfaces ni angles exacts'],
        ['wagner7', 'Wagner VII', 0, '✓ surfaces justes, ovale doux · ✗ pôles aplatis'],
        ['times', 'Times (atlas anglais)', 0, '✓ bonne lecture de l’Europe · ✗ pôles étirés'],
        ['craster', 'Craster parabolique', 0, '✓ surfaces justes, bords en arcs · ✗ coins pincés'],
        ['boggs', 'Boggs (interrompue)', 0, '✓ surfaces justes, continents peu déformés · ✗ océans coupés'],
        ['baker', 'Baker dinomique', 0, '✓ bien pour les régions du milieu · ✗ pôles en pointes'],
        ['hill', 'Hill eucyclique (en œuf)', 0, '✓ surfaces justes, en forme d’œuf · ✗ peu connue'],
        ['vandergrinten4', 'Van der Grinten IV (en pomme)', 0, '✓ forme douce · ✗ ni surfaces ni angles exacts'],
        ['nellhammer', 'Nell-Hammer', 0, '✓ surfaces justes, pôles plats · ✗ large'],
        ['ginzburg8', 'Ginzburg VIII (atlas d’Europe de l’Est)', 0, '✓ compromis agréable · ✗ peu connue'],
        ['larrivee', 'Larrivée (montgolfière)', 0, '✓ forme rare et jolie · ✗ pôles très déformés'],
        ['eckert1', 'Eckert I', 0, '✓ complète Eckert IV et VI · ✗ forme anguleuse'],
        ['eckert2', 'Eckert II', 0, '✓ surfaces justes, en hexagone · ✗ forme anguleuse'],
        ['eckert3', 'Eckert III', 0, '✓ pôles en ligne, bords arrondis · ✗ ni surfaces ni angles exacts'],
        ['eckert5', 'Eckert V', 0, '✓ pôles en ligne, bords en courbe · ✗ ni surfaces ni angles exacts'],
        ['gallstereo', 'Gall stéréographique (1855)', 3, '✓ la carte des vieux atlas, mers comprises · ✗ ni surfaces ni angles exacts'],
        ['littrow', 'Littrow (1833)', 3, '✓ angles justes, look d’autrefois · ✗ ne montre qu’une partie du monde'],
        ['eisenlohr', 'Eisenlohr (1870)', 3, '✓ angles justes, contours arrondis · ✗ peu connue'],
        ['chamberlin', 'Chamberlin (cartes des continents)', 1, '✓ idéale pour un continent seul (l’Afrique) · ✗ pas pour le monde entier ; son centre ne se change pas'],
        // ✨ et 19 de plus (« 1 bis · Encore 19 ») ; les familles ont une variante (o.projVar), Wagner ses curseurs (o.projWagner), la trimétrique 3 lieux (o.projPts)
        ['butterfly', '🦋 Papillon de Cahill (1909)', 4, '✓ huit triangles en ailes, très peu déformé · ✗ océans coupés'],
        ['collignonfly', '🦋 Papillon en losanges (Collignon)', 4, '✓ surfaces justes, ailes pointues · ✗ formes anguleuses'],
        ['gingery', '⭐ Étoile à branches (Gingery)', 4, '✓ centre juste, le monde finit en pointes · ✗ bords très tordus'],
        ['imago', '🌼 Imago (presque sans déformation)', 4, '✓ formes et surfaces presque justes partout · ✗ quelques coupures discrètes'],
        ['isinu', '🍊 Pelure en pointes', 4, '✓ surfaces justes, continents entiers · ✗ beaucoup de vide'],
        ['cox', '🔻 Triangle aux angles justes (Cox)', 4, '✓ le monde dans un triangle, formes fidèles · ✗ bords agrandis'],
        ['wagner', '🎛 Fabrique ta projection (Wagner)', 4, '✓ des curseurs changent la forme : du rond au rectangle · ✗ il faut jouer avec'],
        ['trimetric', '📐 Trimétrique : tes 3 villages', 4, '✓ tu choisis 3 lieux de ta famille : les distances depuis eux sont presque justes · ✗ pour une région, pas le monde'],
        ['homolosine', 'Goode non coupée', 0, '✓ le monde d’un seul tenant, surfaces justes · ✗ bords pincés'],
        ['cylequal', 'Cylindriques équivalentes (Lambert, Behrmann, Hobo-Dyer, Balthasart)', 0, '✓ une famille, un choix : complète Gall-Peters · ✗ formes étirées'],
        ['wagner4', 'Wagner IV', 0, '✓ surfaces justes, très utilisée en Allemagne · ✗ pôles aplatis'],
        ['laskowski', 'Laskowski (tri-optimale)', 0, '✓ compromis très étudié · ✗ peu connue'],
        ['vandergrinten23', 'Van der Grinten II et III', 0, '✓ complète la I et la IV · ✗ pôles agrandis'],
        ['ginzburg', 'Ginzburg IV, V, VI et IX', 0, '✓ les cartes des atlas d’Europe de l’Est · ✗ se ressemblent entre elles'],
        ['mcbryde', 'McBryde-Thomas (parabolique et sinusoïdale)', 0, '✓ surfaces justes, pôles plats · ✗ peu connue'],
        ['foucaut', 'Foucaut (et sinusoïdale)', 0, '✓ surfaces justes (1862) · ✗ bords tirés'],
        ['millerstereo', 'Europe et Afrique (Miller 1953)', 1, '✓ angles justes, peu déformé sur les deux continents · ✗ seulement cette zone'],
        ['leepacific', 'Océan Pacifique (Lee)', 1, '✓ pour les branches parties vers le Pacifique · ✗ seulement cette zone'],
        ['usa', 'États-Unis avec Alaska et Hawaï en encart', 1, '✓ pour les branches émigrées aux États-Unis · ✗ seulement les États-Unis ; trois cartes en une : ni rotation ni Sud en haut'],
        // ✨ « Projections, encore » (maquette docs/design/projections-encore.html) : 22 de plus, calculées par d3 ou par leurs formules publiées
        //    (heritage-projections-surprenantes.js) ; Hufnagel et l'hyperelliptique ont un curseur (o.projShape), l'azimutale à deux points ses lieux (o.projPts)
        ['airy', '⚖️ Airy (erreur minimale)', 2, '✓ un bon compromis pour une carte de région · ✗ ni les surfaces ni les angles ne sont parfaitement justes'],
        ['bromley', 'Bromley', 0, '✓ surfaces justes, formes plus douces à l’équateur · ✗ très proche de Mollweide'],
        ['cahillkeyes', '🦋 Cahill-Keyes', 4, '✓ très peu de déformation · ✗ le monde est en morceaux'],
        ['fahey', 'Fahey', 0, '✓ agréable à l’œil · ✗ peu connue'],
        ['hufnagel', '🎚 Hufnagel réglable', 4, '✓ on choisit la forme qui va avec la page · ✗ un réglage de plus à comprendre'],
        ['hyperelliptical', '🔵 Hyperelliptique de Tobler', 4, '✓ remplit mieux une page qu’une ellipse · ✗ bords un peu étirés'],
        ['iquartic', '🌷 Quartique interrompue', 4, '✓ continents peu déformés · ✗ les océans sont coupés'],
        ['isinumoll', '🌼 Sinu-Mollweide interrompue', 4, '✓ terres très lisibles · ✗ ressemble beaucoup à Goode'],
        ['mtquartic', 'McBryde-Thomas quartique (pôles plats)', 0, '✓ les régions polaires moins écrasées · ✗ moins connue que Robinson'],
        ['rectpolyconic', 'Polyconique rectangulaire', 1, '✓ bonne pour un pays allongé nord-sud · ✗ déforme loin du centre'],
        ['twopointaz', '📍 Azimutale à deux points', 4, '✓ raconte un voyage entre deux lieux · ✗ le reste du monde est très déformé'],
        ['gs50', 'États-Unis (stéréographique modifiée GS-50)', 1, '✓ très juste pour les 50 États · ✗ seulement pour cette région'],
        ['alaska', 'Alaska (stéréographique modifiée)', 1, '✓ très juste pour l’Alaska · ✗ seulement pour cette région'],
        ['complexlog', '🌀 Le monde en spirale (logarithme complexe)', 4, '✓ surprenant, beau à imprimer · ✗ illisible pour se repérer'],
        ['imollweide', '🌍 Mollweide interrompue', 4, '✓ surfaces justes, continents entiers · ✗ océans coupés'],
        ['ptolemy1', 'Ptolémée, 1re projection (IIe siècle)', 3, '✓ l’allure des cartes anciennes · ✗ seulement pour le monde connu de l’époque'],
        ['ptolemy2', 'Ptolémée, 2e projection (IIe siècle)', 3, '✓ l’allure des cartes anciennes · ✗ seulement pour le monde connu de l’époque'],
        ['ortelius', 'Ovale d’Ortelius (1570)', 3, '✓ l’allure d’un atlas d’époque · ✗ déforme les bords'],
        ['apian', 'Apian (1524)', 3, '✓ joli pour un arbre ou un livre ancien · ✗ peu précise'],
        ['briesemeister', 'Briesemeister', 0, '✓ toutes les terres d’un seul tenant · ✗ le Pacifique est coupé'],
        ['gores', '🌐 Fuseaux pour fabriquer un globe', 4, '✓ un vrai globe familial à fabriquer (🖨 Planche à découper) · ✗ demande de la patience pour le collage'],
        // 🗃 « Projections, la réserve » (maquette docs/design/projections-reserve.html) : 30 de plus, calculées par leurs formules publiées
        //    (PROJ, Snyder ; heritage-projections-reserve.js). Les cartes officielles de pays ont leurs paramètres officiels ; les familles, une variante (o.projVar)
        ['krovak', '🇨🇿 Krovák : carte officielle de Tchéquie et de Slovaquie', 1, '✓ superposer juste une vieille carte de là-bas · ✗ seulement pour cette région'],
        ['swiss', '🇨🇭 Mercator oblique : carte officielle de Suisse', 1, '✓ les cartes suisses anciennes et récentes se calent bien · ✗ seulement la Suisse'],
        ['laborde', '🇲🇬 Laborde : carte officielle de Madagascar', 1, '✓ utile pour des ancêtres à Madagascar · ✗ une seule île'],
        ['reunion', '🏝 Gauss-Schreiber : carte officielle de La Réunion', 1, '✓ caler une vieille carte de l’île · ✗ une seule île'],
        ['nzmg', '🇳🇿 NZMG : carte officielle de Nouvelle-Zélande', 1, '✓ cartes néo-zélandaises d’avant 2000 · ✗ un seul pays'],
        ['roussilhe', '📐 Roussilhe : carte officielle ancienne d’Afrique du Nord', 1, '✓ vieilles cartes d’Afrique du Nord · ✗ peu connue'],
        ['gs48', '🇺🇸 GS-48 : carte officielle des 48 États', 1, '✓ très juste pour les États-Unis · ✗ seulement ces États'],
        ['bipolar', '🌎 Conique bipolaire oblique : les deux Amériques', 1, '✓ les Amériques peu déformées · ✗ pour ce continent seulement'],
        ['ups', '🧊 UPS : carte officielle des régions polaires', 1, '✓ Arctique et Antarctique justes · ✗ seulement les pôles'],
        ['wagnerx', '🎚 Wagner I, II, III et V', 0, '✓ la famille complète · ✗ elles se ressemblent'],
        ['winkel12', '🎚 Winkel I et II', 0, '✓ pour comparer avec la tripel · ✗ moins belles que la tripel'],
        ['putnins', '🥚 Putniņš (P2 à P6′)', 0, '✓ beaucoup de formes au choix · ✗ très proches entre elles'],
        ['kavrayskiy5', '🌐 Kavraïski V', 0, '✓ pôles moins pointus · ✗ peu connue'],
        ['urmaev', '🌐 Urmaev (V et pôles plats)', 0, '✓ l’allure des atlas d’Europe de l’Est · ✗ peu connues'],
        ['nell', '🥚 Nell', 0, '✓ un ovale très doux · ✗ très proche de la Nell-Hammer'],
        ['denoyer', '🫧 Denoyer semi-elliptique (années 1920)', 3, '✓ allure ancienne · ✗ ni surfaces ni angles justes'],
        ['hatano', '🐚 Hatano asymétrique', 0, '✓ l’hémisphère nord plus lisible · ✗ surprenant au premier regard'],
        ['quarticauth', '🔲 Quartique authalique', 0, '✓ surfaces justes, un seul morceau · ✗ bords étirés'],
        ['millercompact', '📏 Miller compacte', 0, '✓ remplit bien un écran large · ✗ ni surfaces ni angles justes'],
        ['tobmerc', '📏 Tobler-Mercator', 0, '✓ aspect familier, surfaces justes · ✗ formes écrasées près des pôles'],
        ['bacon', '⚪ Bacon globulaire (XIIIe siècle)', 3, '✓ allure médiévale · ✗ peu précise'],
        ['adams', '⬛ Adams : hémisphère dans un carré, monde dans un carré I', 0, '✓ complète la famille des carrés · ✗ formes étirées aux coins'],
        ['schoolconic', '📐 Coniques d’école (Euler, Murdoch, Tissot, Vitkovski)', 1, '✓ beaucoup de choix pour une région · ✗ très semblables entre elles'],
        ['centralcyl', '📏 Cylindrique centrale', 0, '✓ intéressant pour comprendre les projections · ✗ pôles impossibles à montrer'],
        ['gnsinu', '🌀 Sinusoïdale généralisée', 4, '✓ forme étonnante · ✗ peu utile pour se repérer'],
        ['qsc', '🧊 Cube sphérique quadrillé (surfaces justes)', 4, '✓ un dé plus juste (🖨 Planche à découper) · ✗ très proche du dé déjà là'],
        ['rhealpix', '🏰 rHEALPix, le damier', 4, '✓ planche plus simple (🖨 Planche à découper) · ✗ très proche de HEALPix'],
        ['isea', '🔺 Icosaèdre à surfaces égales', 4, '✓ base de beaucoup de grilles mondiales · ✗ proche de l’icosaèdre façon Fuller'],
        ['geostat', '🛰 La Terre vue d’un satellite météo', 2, '✓ comme les images météo · ✗ on ne voit qu’une moitié de la Terre'],
        ['imw', '🗺 Carte internationale du monde au millionième (1909)', 3, '✓ caler une feuille de cette carte ancienne · ✗ une feuille à la fois'],
    ];
    /** 🔤 chercher par ancien nom (ou par un autre nom) : la clé → les noms qu'on lit dans les vieux atlas ou ailleurs. Jamais de nom de marque. */
    const PROJ_ALIASES = {
        sinusoidal: ['Sanson-Flamsteed', 'Sanson', 'Flamsteed', 'Mercator-Sanson'], equirect: ['plate carrée', 'carte plate', 'équidistante cylindrique', 'géographique', 'Marin de Tyr'],
        bonne: ['Bonne', 'carte d’État-major', 'pseudoconique'], mercator: ['Mercator conforme', 'Mercator 1569', 'carte marine', 'carte réduite', 'web'], gallpeters: ['Peters', 'Gall orthographique', 'Arno Peters'],
        fuller: ['icosaèdre', 'vingt faces', 'Fuller'], laea: ['Lambert équivalente', 'zénithale équivalente'], stereo: ['planisphère céleste', 'Hipparque'], gnomonic: ['centrale', 'Thalès'],
        azeq: ['Postel', 'zénithale équidistante', 'carte de l’ONU'], ortho: ['perspective', 'globe'], cassini: ['Cassini-Soldner'], werner: ['Stab-Werner', 'cordiforme', 'cœur'],
        mollweide: ['homalographique', 'Babinet', 'elliptique'], hammer: ['Hammer-Aitoff'], eckert4: ['Eckert'], winkel3: ['Winkel', 'National Geographic'], vandergrinten: ['Van der Grinten I'],
        polyconic: ['polyconique américaine', 'Hassler'], tmerc: ['Gauss-Krüger', 'UTM', 'Gauss'], lambert: ['conique conforme', 'Lambert II', 'Lambert étendu'], lambert93: ['RGF93', 'IGN'],
        albers: ['Albers'], cylequal: ['Lambert cylindrique', 'Behrmann', 'Hobo-Dyer', 'Balthasart'], homolosine: ['homolosine'], goode: ['Goode', 'peau d’orange', 'homolosine interrompue'],
        nicolosi: ['globulaire', 'Nicolosi'], apian: ['globulaire d’Apian', 'Apianus', 'Apian I'], ortelius: ['ovale', 'Ortelius', 'Theatrum Orbis Terrarum'], ptolemy1: ['Ptolémée', 'conique de Ptolémée', 'Géographie'],
        ptolemy2: ['Ptolémée', 'homéothère', 'Géographie'], briesemeister: ['Hammer oblique', 'American Geographical Society'], gs50: ['GS-50', 'GS50', 'stéréographique modifiée'],
        alaska: ['stéréographique modifiée', 'Alaska'], rectpolyconic: ['polyconique modifiée', 'état-major américain', 'War Office'], airy: ['minimum d’erreur', 'Airy 1861'],
        mtquartic: ['McBryde-Thomas', 'quartique', 'pôles plats'], cahillkeyes: ['Cahill', 'papillon', 'Keyes'], butterfly: ['papillon', 'Cahill'], twopointaz: ['deux points', 'Maurer'],
        twopoint: ['deux points', 'Close'], gores: ['fuseaux', 'globe à monter', 'Waldseemüller'], complexlog: ['spirale', 'logarithmique'], wagner: ['Wagner', 'Umbeziffern'],
        hufnagel: ['Hufnagel'], hyperelliptical: ['Tobler', 'hyperellipse'], imollweide: ['Mollweide interrompue', 'Goode'], isinumoll: ['sinu-Mollweide', 'Goode'], iquartic: ['quartique authalique'],
        spilhaus: ['Spilhaus', 'Adams', 'océans'], peirce: ['quincunciale'], gringorten: ['quincunciale', 'carré'], littrow: ['rétroazimutale'], retro: ['rétroazimutale', 'Hammer rétroazimutale'],
        kavrayskiy7: ['Kavraïski', 'Kavrayskiy'], kavrayskiy5: ['Kavraïski', 'Kavrayskiy', 'Kavraiskii'],
        krovak: ['Krovak', 'S-JTSK', 'Bohême', 'Moravie', 'Tchécoslovaquie', 'cadastre autrichien'], swiss: ['CH1903', 'LV95', 'Suisse', 'Berne', 'carte nationale suisse'],
        laborde: ['Tananarive', 'Madagascar'], reunion: ['Gauss-Laborde', 'Piton des Neiges', 'La Réunion', 'Bourbon', 'Mercator transverse'], nzmg: ['New Zealand Map Grid', 'Nouvelle-Zélande'],
        roussilhe: ['stéréographique oblique', 'Maroc', 'Tunisie', 'Algérie'], gs48: ['GS-48', 'GS48', 'États-Unis'], bipolar: ['bipolaire', 'Miller', 'Briesemeister', 'Amériques'],
        ups: ['stéréographique polaire', 'pôle Nord', 'pôle Sud', 'Antarctique', 'Arctique'], wagnerx: ['Wagner I', 'Wagner II', 'Wagner III', 'Wagner V', 'Umbeziffern'],
        winkel12: ['Winkel I', 'Winkel II'], putnins: ['Putnins', 'Putninsh', 'lettone'], urmaev: ['Urmaev', 'Ourmaïev', 'soviétique'], nell: ['Nell 1890'],
        denoyer: ['semi-elliptique', 'carte d’école'], hatano: ['asymétrique', 'Hatano'], quarticauth: ['quartique authalique', 'quartique', 'Siemon', 'Putniņš P4'],
        millercompact: ['Miller', 'compacte'], tobmerc: ['Tobler', 'Mercator à surfaces justes'], bacon: ['Roger Bacon', 'globulaire', 'médiévale'],
        adams: ['hémisphère dans un carré', 'monde dans un carré', 'Adams'], schoolconic: ['Euler', 'Murdoch', 'Tissot', 'Vitkovski', 'conique'],
        centralcyl: ['centrale', 'cylindrique perspective'], gnsinu: ['gnomonique sinusoïdale', 'sinusoïdale générale', 'série sinusoïdale'],
        qsc: ['QSC', 'cube quadrillé', 'COBE', 'dé'], rhealpix: ['rHEALPix', 'HEALPix', 'damier'], isea: ['ISEA', 'Snyder', 'icosaèdre', 'vingt faces', 'grille mondiale'],
        geostat: ['géostationnaire', 'Meteosat', 'satellite météo', 'vue de l’espace'], imw: ['millionième', 'IMW', 'carte du monde au 1:1 000 000', 'polyconique modifiée', 'Lallemand'], robinson: ['orthophanique'], loximuthal: ['loximutale', 'Siemon'], planet: ['stéréographique'], usa: ['Albers USA'],
    };
    /** 🔤 les projections qui répondent à une recherche (nom, forme, ancien nom ; sans accents ni majuscules) : [[clé, nom, ancien nom trouvé ou '']…] */
    const foldP = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`-]/g, ' ').replace(/\s+/g, ' ').trim();
    function projFind(q, max = 12) {
        const k = foldP(q); if (k.length < 2) return [];
        const out = [];
        PROJS.forEach(([key, name]) => { const al = (PROJ_ALIASES[key] || []).find(a => foldP(a).includes(k) || k.includes(foldP(a)));
            const hit = foldP(name).includes(k) || foldP(i18n(name)).includes(k) || foldP(PROJ_TAGS[key] || '').includes(k);
            if (hit || al) out.push([key, name, hit ? '' : al, hit ? 0 : 1]); });
        return out.sort((a, b) => a[3] - b[3]).slice(0, max).map(r => r.slice(0, 3));
    }
    /** les familles : leurs variantes (o.projVar) [valeur, nom, ✓, ✗] ; la première est celle par défaut */
    const PROJ_VARS = {
        cylequal: [['30', 'Behrmann (30°)', 'le monde en entier peu étiré', 'formes écrasées aux pôles'], ['0', 'Lambert (0°)', 'juste à l’équateur', 'le Nord très écrasé'], ['37.5', 'Hobo-Dyer (37,5°)', 'un bon équilibre', 'l’Afrique étirée en hauteur'], ['50', 'Balthasart (50°)', 'l’Europe peu déformée', 'les tropiques très étirés']],
        vandergrinten23: [['2', 'Van der Grinten II', 'le monde dans un cercle', 'pôles agrandis'], ['3', 'Van der Grinten III', 'bords plus doux', 'pôles agrandis']],
        ginzburg: [['4', 'Ginzburg IV', 'ovale doux', 'peu connue'], ['5', 'Ginzburg V', 'plus ronde', 'peu connue'], ['6', 'Ginzburg VI', 'pôles arrondis', 'peu connue'], ['9', 'Ginzburg IX', 'la carte des atlas russes', 'peu connue']],
        mcbryde: [['parabolic', 'Parabolique', 'bords en arcs', 'pôles plats'], ['sinusoidal', 'Sinusoïdale', 'bords plus droits', 'pôles plats']],
        foucaut: [['foucaut', 'Foucaut', 'surfaces justes', 'bords tirés'], ['sinusoidal', 'Foucaut sinusoïdale', 'bords plus doux', 'pôles moins nets']],
        // 🗃 la réserve (heritage-projections-reserve.js)
        ups: [['north', 'Pôle Nord (Arctique)', 'l’Arctique juste', 'seulement autour du pôle'], ['south', 'Pôle Sud (Antarctique)', 'l’Antarctique juste', 'seulement autour du pôle']],
        wagnerx: [['1', 'Wagner I', 'surfaces justes, pôles plats', 'bords tirés'], ['2', 'Wagner II', 'un compromis doux', 'ni surfaces ni angles justes'], ['3', 'Wagner III', 'parallèles justes', 'pôles très larges'], ['5', 'Wagner V', 'un ovale arrondi', 'ni surfaces ni angles justes']],
        winkel12: [['1', 'Winkel I', 'surface totale juste', 'bords pointus'], ['2', 'Winkel II', 'bords plus doux', 'pôles plats']],
        putnins: [['p2', 'Putniņš P2', 'surfaces justes', 'pôles en pointe'], ['p3', 'Putniņš P3', 'bords en paraboles', 'pôles en pointe'], ['p3p', 'Putniņš P3′', 'pôles plats', 'bords tirés'],
            ['p4p', 'Putniņš P4′', 'surfaces justes', 'pôles plats'], ['p5', 'Putniņš P5', 'bords en hyperboles', 'pôles en pointe'], ['p5p', 'Putniņš P5′', 'pôles plats', 'bords tirés'],
            ['p6', 'Putniņš P6', 'surfaces justes', 'pôles en pointe'], ['p6p', 'Putniņš P6′', 'surfaces justes, pôles plats', 'peu connue']],
        urmaev: [['5', 'Urmaev V', 'l’allure des atlas soviétiques', 'ni surfaces ni angles justes'], ['fps', 'Urmaev à pôles plats', 'surfaces justes', 'pôles plats']],
        adams: [['hemi', 'Hémisphère dans un carré', 'angles justes', 'une moitié du monde'], ['ws1', 'Monde dans un carré I', 'le monde entier, angles justes', 'coins étirés']],
        schoolconic: [['euler', 'Euler', 'distances justes le long des méridiens', 'pour une région seulement'], ['murd1', 'Murdoch I', 'longueur totale juste', 'très proche d’Euler'], ['murd2', 'Murdoch II', 'surface totale juste', 'très proche d’Euler'],
            ['murd3', 'Murdoch III', 'surface totale juste', 'très proche d’Euler'], ['tissot', 'Tissot', 'surfaces presque justes', 'peu connue'], ['vitk1', 'Vitkovski I', 'déformation moyenne faible', 'peu connue']],
    };
    /** 🎛 les curseurs de « Fabrique ta projection » (geoWagner) : [clé, nom, min, max, pas, défaut] */
    const WAGNER_PARAMS = [['poleline', 'Longueur de la ligne des pôles', 0, 90, 5, 65], ['parallels', 'Courbure des parallèles', 1, 89, 1, 60], ['inflation', 'Gonflement', 0, 100, 5, 20], ['ratio', 'Rapport largeur / hauteur', 50, 300, 10, 200]];
    /** ✨ les projections de d3 (chargées à la demande) : leur nom court (« Un dé à 20 faces déplié ») */
    const PROJ_TAGS = {spilhaus: 'Les océans d’un seul tenant', fuller: 'Un dé à 20 faces déplié', waterman: 'Huit ailes en papillon', goode: 'Une peau d’orange ouverte', berghaus: 'Le pôle Nord au centre d’une étoile',
        peirce: 'Le monde dans un carré', bertin: 'Un monde penché, très dessiné', nicolosi: 'Une moitié du monde comme une boule', lee: 'Le monde sur une pyramide à 3 faces',
        twopoint: 'Les distances justes depuis deux lieux (trois avec Chamberlin)', village: 'Un lieu énorme au centre, le monde qui rapetisse', satellite: 'La Terre vue de biais, depuis l’espace',
        werner: 'Le monde en forme de cœur', hemispheres: 'Deux disques côte à côte', armadillo: 'La Terre posée comme une carapace', loximuthal: 'Les caps constants depuis un port',
        atlantis: 'L’Atlantique debout, au milieu', ribbon: 'Une bande qui suit un trajet', goodeocean: 'Chaque océan d’un seul tenant', planet: 'Mon village en haut d’une toute petite Terre',
        cube: 'Le monde déplié sur les 6 faces d’un dé', dodeca: 'Un ballon de football déplié', healpix: 'Des créneaux de château fort', collignon: 'Le monde dans un triangle',
        lagrange: 'Le monde dans un rond parfait', august: 'Une fleur aux bords arrondis', guyou: 'Deux carrés côte à côte', gringorten: 'Le monde dans un carré, surfaces justes',
        wiechel: 'Un moulinet autour du pôle', bottomley: 'Un cœur plus ou moins marqué', gilbert: 'Toute la Terre sur une boule', retro: 'D’où qu’on soit, la direction du village',
        naturalearth2: 'Un ovale très arrondi', wagner7: 'Un ovale doux', times: 'Un rectangle aux coins arrondis', craster: 'Des bords en arcs de parabole',
        boggs: 'Une peau d’orange, version Boggs', baker: 'Des pôles en pointe', hill: 'Le monde en forme d’œuf', vandergrinten4: 'Le monde en forme de pomme',
        nellhammer: 'Un ovale aux pôles plats', ginzburg8: 'Un ovale de compromis', larrivee: 'Une montgolfière', eckert1: 'Un hexagone pointu', eckert2: 'Un hexagone aplati',
        eckert3: 'Un ovale aux pôles plats', eckert5: 'Un ovale aux pôles plats, courbé', gallstereo: 'Le rectangle des vieux atlas', littrow: 'Une moitié du monde, en éventail',
        eisenlohr: 'Un monde aux bords en vagues', chamberlin: 'Un continent bien proportionné',
        butterfly: 'Huit triangles en papillon', collignonfly: 'Un papillon en losanges', gingery: 'Une étoile à branches', imago: 'Le monde presque sans déformation',
        isinu: 'Une pelure en pointes', cox: 'Un triangle aux angles justes', wagner: 'Une forme à régler soi-même', trimetric: 'Les distances justes depuis 3 villages',
        homolosine: 'Goode d’un seul tenant', cylequal: 'Un rectangle, surfaces justes', wagner4: 'Un ovale, surfaces justes', laskowski: 'Un compromis très étudié',
        vandergrinten23: 'Le monde dans un cercle', ginzburg: 'Les atlas d’Europe de l’Est', mcbryde: 'Un ovale aux pôles plats', foucaut: 'Un ovale aux bords tirés',
        millerstereo: 'L’Europe et l’Afrique ensemble', leepacific: 'Le Pacifique au centre', usa: 'Les États-Unis, Alaska et Hawaï en encart',
        airy: 'Une région entière, peu déformée', bromley: 'Un ovale plus rond au milieu', cahillkeyes: 'Un papillon en huit triangles, continents moins coupés', fahey: 'Un ovale entre Robinson et Mollweide',
        hufnagel: 'Une forme à choisir au curseur', hyperelliptical: 'Entre le rectangle et l’ellipse', iquartic: 'Quatre pétales coupés dans les océans', isinumoll: 'Goode coupée autrement',
        mtquartic: 'Les pôles en ligne plate', rectpolyconic: 'L’ancienne carte d’état-major américaine', twopointaz: 'Les directions justes depuis deux lieux', gs50: 'Les 50 États sur leur carte officielle',
        alaska: 'L’Alaska sur sa carte officielle', complexlog: 'Le monde déroulé en spirale autour d’un lieu', imollweide: 'Mollweide coupée dans les océans',
        ptolemy1: 'Les parallèles en arcs, comme les atlas de la Renaissance', ptolemy2: 'Méridiens courbes, l’ancêtre de Bonne', ortelius: 'Le monde dans un ovale à bouts arrondis',
        apian: 'Le globe en cercle, méridiens en arcs', briesemeister: 'Toutes les terres dans un seul ovale', gores: 'Le monde en 12 fuseaux à coller sur une balle',
        krovak: 'La Tchéquie et la Slovaquie sur leur carte officielle', swiss: 'La Suisse sur sa carte officielle', laborde: 'Madagascar sur sa carte officielle', reunion: 'La Réunion sur sa carte officielle',
        nzmg: 'La Nouvelle-Zélande sur son ancienne grille', roussilhe: 'Une région sans déformer les formes', gs48: 'Les 48 États sur leur carte officielle', bipolar: 'Les deux Amériques d’un seul tenant',
        ups: 'Un pôle au centre, sans déformer les formes', wagnerx: 'Quatre ovales de la même famille', winkel12: 'Les deux sœurs de la tripel', putnins: 'Une famille d’ovales lettons',
        kavrayskiy5: 'Un ovale aux pôles arrondis', urmaev: 'Les ovales des atlas soviétiques', nell: 'Un ovale très doux', denoyer: 'Une carte d’école d’autrefois', hatano: 'Un ovale plus large au nord',
        quarticauth: 'Un ovale d’un seul morceau, surfaces justes', millercompact: 'Une Mercator adoucie et moins haute', tobmerc: 'Une Mercator à surfaces justes', bacon: 'Le monde médiéval dans un cercle',
        adams: 'Le monde dans un carré', schoolconic: 'Un éventail pour un pays', centralcyl: 'Le monde vu du centre de la Terre', gnsinu: 'Un ovale aux pôles plats, très arrondi',
        qsc: 'Un dé à surfaces justes', rhealpix: 'Un damier à six cases', isea: 'Vingt triangles à surfaces justes', geostat: 'La Terre comme sur les images météo',
        imw: 'Une feuille de la carte du monde au millionième'};
    /** ✨ celles qui se règlent en plus : les lieux (équidistante à deux points), la vue de satellite, le grossissement du village, le trajet du ruban */
    const D3X = new Set(['imw', 'twopoint', 'twopointaz', 'satellite', 'village', 'ribbon', 'bottomley', 'hufnagel', 'hyperelliptical', 'wagner', 'trimetric', ...Object.keys(PROJ_VARS)]);
    /** les réglages en plus de ces projections, lus dans o (null s'il n'y en a pas) : {pts: [[lon, lat]…], tilt, alt, rot, k} */
    function projExtra(o, kind) {
        if (!D3X.has(kind)) return null;
        const x = {}, n = v => { const y = optNum(v); return Number.isFinite(y) ? y : undefined; };
        if (kind === 'twopointaz' && Array.isArray(o.projPts)) { const P = o.projPts.map(p => [Number(p?.lon), Number(p?.lat)]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90).slice(0, 2); if (P.length === 2) x.pts = P; } // 📍 deux lieux, jamais trois
        if (kind === 'twopoint' && Array.isArray(o.projPts)) { const P = o.projPts.map(p => [Number(p?.lon), Number(p?.lat)]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90).slice(0, o.projThree ? 3 : 2); if (P.length >= 2) x.pts = P; }
        if (kind === 'satellite') { x.tilt = n(o.projTilt); x.alt = n(o.projAlt); x.rot = n(o.projRot); }
        if (kind === 'village') x.k = n(o.projZoom);
        if (kind === 'bottomley' || kind === 'hufnagel' || kind === 'hyperelliptical') x.k = n(o.projShape); // 💗 la forme du cœur, 🎚 de Hufnagel, 🔵 de l'hyperelliptique (5 à 100 %)
        if (PROJ_VARS[kind] && PROJ_VARS[kind].some(v => v[0] === String(o.projVar))) x.v = String(o.projVar);
        if (kind === 'imw' && /^[NS][A-V]-?\d{1,2}$/i.test(String(o.projSheet || '').trim())) x.sheet = String(o.projSheet).trim().toUpperCase(); // 🗺 la feuille choisie (« NL-31 »), sinon celle du centre
        if (kind === 'wagner' && o.projWagner && typeof o.projWagner === 'object') { const w = {}; WAGNER_PARAMS.forEach(([k]) => { const v = n(o.projWagner[k]); if (v !== undefined) w[k] = v; }); if (Object.keys(w).length) x.w = w; }
        if (kind === 'trimetric' && Array.isArray(o.projPts)) { const P = o.projPts.map(p => [Number(p?.lon), Number(p?.lat)]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90).slice(0, 3); if (P.length === 3) x.pts = P; }
        if (kind === 'ribbon') { if (Array.isArray(o.projRoute)) { const P = o.projRoute.map(p => [Number(p?.lon), Number(p?.lat)]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90).slice(0, 30); if (P.length >= 2) x.pts = P; }
            x.k = n(o.projWidth); }
        Object.keys(x).forEach(k => { if (x[k] === undefined) delete x[k]; });
        return Object.keys(x).length ? x : null;
    }
    const D3P = new Set(Object.keys(PROJ_TAGS));
    /** 🎞 les projections du monde qui passent en douceur de l'une à l'autre (o.projTo, o.projMix de 0 à 100 % ; calculé par d3 : morphRaw) */
    const MORPH = new Set(['equalearth', 'robinson', 'naturalearth', 'winkel3', 'mollweide', 'hammer', 'aitoff', 'eckert4', 'eckert6', 'kavrayskiy7', 'wagner6', 'sinusoidal', 'equirect', 'miller', 'gallpeters', 'vandergrinten', 'patterson', 'mercator']);
    /** le passage demandé par o (la projection de départ : kind) : {to, t} ou null */
    const mixOf = (o, kind) => { const to = String(o?.projTo || ''), m = optNum(o?.projMix); return MORPH.has(kind) && MORPH.has(to) && to !== kind && Number.isFinite(m) && m > 0 ? {to, t: Math.round(clamp(m, 0, 100) * 100) / 1e4} : null; };
    /** 🎞 Studio d'animation : le réglage « Passage d'une projection à l'autre » d'une carte qui a une projection d'arrivée (o.projTo) */
    function morphParam(spec) {
        const o = spec?.o || {}; if (!MORPH.has(String(o.projTo || '')) || o.__frame) return null;
        return {key: 'projMix', label: 'Passage d’une projection à l’autre', unit: '%', min: 0, max: 100, step: 1, default: 0, get: s => optNum(s?.o?.projMix), apply: (s, v) => ({...s, o: {...(s.o || {}), projMix: v}})};
    }
    /** d3-geo et ses projections (assets/vendor/d3-geo, licence ISC), puis le pont (heritage-projections-surprenantes.js) : une fois, à la demande */
    const D3_LIB = '@d3proj', D3_V = 5;
    const D3_FILES = ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon'].map(n => `assets/vendor/d3-geo/${n}.min.js?v=${D3_V}`).concat(`assets/js/heritage-projections-surprenantes.js?v=${D3_V}`, `assets/js/heritage-projections-reserve.js?v=${D3_V}`);
    /** prêtes : le pont, et 🗃 « la réserve » qui s'y ajoute (hors de l'app, sans document : le pont seul suffit) */
    const d3Ready = () => !!ext.projSurprenantes?.ready && (!!ext.projReserve?.ready || typeof document === 'undefined');
    function loadD3Proj() {
        if (d3Ready()) return Promise.resolve(ext.projSurprenantes);
        const hit = store.get(D3_LIB); if (hit?.promise) return hit.promise;
        if (typeof document === 'undefined' || !document.head) return Promise.reject(new Error(i18n('Ces projections ne se chargent que dans l’app.')));
        const one = src => new Promise((ok, ko) => { const el = document.createElement('script'); el.src = src; el.async = false; el.onload = ok; el.onerror = () => ko(new Error(i18n('Les projections surprenantes n’ont pas pu être chargées.'))); document.head.appendChild(el); });
        const promise = D3_FILES.reduce((pr, f) => pr.then(() => one(f)), Promise.resolve())
            .then(() => { if (!d3Ready()) throw new Error(i18n('Les projections surprenantes n’ont pas pu être chargées.')); store.set(D3_LIB, {data: true}); redrawWaiting(); return ext.projSurprenantes; })
            .catch(e => { store.set(D3_LIB, {error: e.message}); redrawWaiting(); setTimeout(() => { if (store.get(D3_LIB)?.error) store.delete(D3_LIB); }, 4000); throw e; });
        store.set(D3_LIB, {promise}); return promise;
    }
    /** la projection d'un dessin (o.proj, ou celle de la carte en couches) : une de d3 pas encore chargée ? */
    const specProjKind = o => String((o?.__frame && typeof o.__frame.proj === 'object' ? o.__frame.proj?.kind : o?.__frame?.proj) || o?.proj || '');
    const PROJ_KEYS = new Set(PROJS.map(p => p[0]));
    const GLOBE = new Set(['ortho', 'perspective', 'stereo', 'azeq', 'gnomonic']);
    const WORLD = new Set(PROJS.filter(p => p[2] === 0).map(p => p[0]));

    /** inverse sans formule : Newton à deux dimensions, parti du point le plus proche d'une grille grossière (ou d'un départ donné) */
    function newtonInv(raw, seed = null) {
        let grid = null;
        return (x, y) => {
            let l = 0, p = 0;
            const s0 = seed ? seed(x, y) : null;
            if (s0 && Number.isFinite(s0[0]) && Number.isFinite(s0[1])) { l = clamp(s0[0], -Math.PI, Math.PI); p = clamp(s0[1], -HALF, HALF); } else {
                if (!grid) { grid = []; for (let i = 0; i <= 36; i++) for (let j = 0; j <= 18; j++) { const gl = (-Math.PI + i * Math.PI / 18) * .999, gp = (-HALF + j * Math.PI / 18) * .999, q = raw(gl, gp); if (Number.isFinite(q[0]) && Number.isFinite(q[1])) grid.push([q[0], q[1], gl, gp]); } }
                let best = Infinity; for (const g of grid) { const dd = (g[0] - x) ** 2 + (g[1] - y) ** 2; if (dd < best) { best = dd; l = g[2]; p = g[3]; } }
            }
            for (let it = 0; it < 60; it++) {
                const f = raw(l, p), ex = f[0] - x, ey = f[1] - y;
                if (!(Math.abs(ex) + Math.abs(ey) > 1e-14)) break;
                const h = 1e-8, hl = l > 0 ? -h : h, hp = p > 0 ? -h : h, fl = raw(l + hl, p), fp = raw(l, p + hp);
                const a = (fl[0] - f[0]) / hl, c = (fl[1] - f[1]) / hl, b = (fp[0] - f[0]) / hp, d = (fp[1] - f[1]) / hp, det = a * d - b * c;
                if (!det || !Number.isFinite(det)) break;
                let dl = (d * ex - b * ey) / det, dp = (a * ey - c * ex) / det; const m = Math.max(Math.abs(dl), Math.abs(dp));
                if (m > .25) { dl *= .25 / m; dp *= .25 / m; }
                l = Math.max(-Math.PI, Math.min(Math.PI, l - dl)); p = Math.max(-HALF, Math.min(HALF, p - dp));
            }
            const f = raw(l, p); return Math.abs(f[0] - x) + Math.abs(f[1] - y) < 1e-8 ? [l, p] : [NaN, NaN];
        };
    }
    /** une équation θ ↦ g(θ) = k résolue par Newton (Mollweide, Eckert) */
    const solve = (g, dg, k, t0) => { let t = t0; for (let i = 0; i < 60; i++) { const d = dg(t); if (Math.abs(d) < 1e-15) break; const s = (g(t) - k) / d; t -= s; if (Math.abs(s) < 1e-15) break; } return t; };

    /* ── les projections « coupées » : f(λ', φ) avec λ' = λ − λ0 déjà entre −π et π ── */
    const MW_K = 2 * SQ2 / Math.PI, E4_X = 2 / Math.sqrt(Math.PI * (4 + Math.PI)), E4_Y = 2 * Math.sqrt(Math.PI / (4 + Math.PI)), E4_K = 2 + HALF, E6_S = Math.sqrt(2 + Math.PI), E6_K = 1 + HALF;
    const WT_C = 2 / Math.PI, KV_C = Math.PI * Math.PI / 3, PT = [1.0148, 0.23185, -0.14499, 0.02406];
    const L93 = {n: 0.7256077650532670, C: 11754255.426096, Xs: 700000, Ys: 12655612.049876, e: 0.0818191910428158, l0: 3 * RAD, A: 6378137};
    const isoLat = p => { const es = L93.e * Math.sin(p); return Math.log(Math.tan(Math.PI / 4 + p / 2)) - L93.e / 2 * Math.log((1 + es) / (1 - es)); };
    /** Lambert-93 (ellipsoïde GRS80, constantes de l'IGN) : longitude, latitude en degrés → X, Y en mètres */
    function lambert93(lo, la) { const g = L93.n * (lo * RAD - L93.l0), R = L93.C * Math.exp(-L93.n * isoLat(clamp(la, -89.9, 89.9) * RAD)); return [L93.Xs + R * Math.sin(g), L93.Ys - R * Math.cos(g)]; }
    function lambert93inv(X, Y) {
        const dx = X - L93.Xs, dy = L93.Ys - Y, R = Math.hypot(dx, dy), g = Math.atan2(dx, dy), L = -Math.log(R / L93.C) / L93.n;
        let p = 2 * Math.atan(Math.exp(L)) - HALF;
        for (let i = 0; i < 30; i++) { const es = L93.e * Math.sin(p), q = 2 * Math.atan(Math.pow((1 + es) / (1 - es), L93.e / 2) * Math.exp(L)) - HALF; if (Math.abs(q - p) < 1e-14) { p = q; break; } p = q; }
        return [(L93.l0 + g / L93.n) / RAD, p / RAD];
    }
    function cutRaw(kind, view, phi0) {
        const [, s, , n] = view;
        const p1 = (s + (n - s) / 6) * RAD, p2 = (n - (n - s) / 6) * RAD; // les deux parallèles des coniques (comme Lambert)
        const R = (f, inv, world = false, maxLat = 90) => ({f, inv, world, maxLat});
        switch (kind) {
            case 'equalearth': return R((l, p) => { const t = Math.asin(EE.M * Math.sin(p)), t2 = t * t, t6 = t2 * t2 * t2; return [l * Math.cos(t) / (EE.M * (EE.A1 + 3 * EE.A2 * t2 + t6 * (7 * EE.A3 + 9 * EE.A4 * t2))), t * (EE.A1 + EE.A2 * t2 + t6 * (EE.A3 + EE.A4 * t2))]; },
                (x, y) => { let t = y, t2, t6, fy, fpy; for (let i = 0; i < 12; i++) { t2 = t * t; t6 = t2 * t2 * t2; fy = t * (EE.A1 + EE.A2 * t2 + t6 * (EE.A3 + EE.A4 * t2)) - y; fpy = EE.A1 + 3 * EE.A2 * t2 + t6 * (7 * EE.A3 + 9 * EE.A4 * t2); t -= fy / fpy; if (Math.abs(fy) < 1e-12) break; } t2 = t * t; t6 = t2 * t2 * t2; const sp = Math.sin(t) / EE.M; if (Math.abs(sp) > 1 + 1e-9) return NAN2(); return [EE.M * x * (EE.A1 + 3 * EE.A2 * t2 + t6 * (7 * EE.A3 + 9 * EE.A4 * t2)) / Math.cos(t), asinC(sp)]; }, true);
            case 'robinson': return R((l, p) => { const d = p / RAD; return [.8487 * robI(ROB_X, d) * l, 1.3523 * robI(ROB_Y, d) * Math.sign(d)]; },
                (x, y) => { const yy = clamp(Math.abs(y) / 1.3523, 0, 1); let i = 0; while (i < 17 && ROB_Y[i + 1] < yy) i++; const d = (i + (yy - ROB_Y[i]) / ((ROB_Y[i + 1] - ROB_Y[i]) || 1)) * 5; return [x / (.8487 * robI(ROB_X, d)), Math.sign(y) * d * RAD]; }, true);
            case 'naturalearth': { const f = (l, p) => { const p2 = p * p, p4 = p2 * p2; return [l * (.8707 - .131979 * p2 + p4 * (-.013791 + p4 * (.003971 * p2 - .001529 * p4))), p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4)))]; };
                return R(f, (x, y) => { let p = y; for (let i = 0; i < 40; i++) { const p2 = p * p, p4 = p2 * p2, d = (p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4))) - y) / (1.007226 + p2 * (.015085 * 3 + p4 * (-.044475 * 7 + .028874 * 9 * p2 - .005916 * 11 * p4))); p -= d; if (Math.abs(d) < 1e-15) break; }
                    if (Math.abs(p) > HALF + 1e-9) return NAN2(); const p2 = p * p, p4 = p2 * p2; return [x / (.8707 + p2 * (-.131979 + p2 * (-.013791 + p4 * p2 * (.003971 - .001529 * p2)))), p]; }, true); }
            case 'winkel3': { const f = (l, p) => { const cp = Math.cos(p), a = Math.acos(clamp(cp * Math.cos(l / 2), -1, 1)), sa = sinc(a); return [(2 * cp * Math.sin(l / 2) / sa + l * WT_C) / 2, (Math.sin(p) / sa + p) / 2]; };
                return R(f, newtonInv(f, (x, y) => [x / ((1 + WT_C) / 2), y]), true); }
            case 'aitoff': { const f = (l, p) => { const cp = Math.cos(p), a = Math.acos(clamp(cp * Math.cos(l / 2), -1, 1)), sa = sinc(a); return [2 * cp * Math.sin(l / 2) / sa, Math.sin(p) / sa]; };
                return R(f, newtonInv(f), true); }
            case 'hammer': return R((l, p) => { const cp = Math.cos(p), z = Math.sqrt(1 + cp * Math.cos(l / 2)); return [2 * SQ2 * cp * Math.sin(l / 2) / z, SQ2 * Math.sin(p) / z]; },
                (x, y) => { if (x * x / 8 + y * y / 2 > 1 + 1e-9) return NAN2(); const z = Math.sqrt(Math.max(0, 1 - x * x / 16 - y * y / 4)); return [2 * Math.atan2(z * x, 2 * (2 * z * z - 1)), asinC(z * y)]; }, true);
            case 'mollweide': return R((l, p) => { const k = Math.PI * Math.sin(p), t = Math.abs(p) > HALF - 1e-12 ? Math.sign(p) * Math.PI : solve(u => u + Math.sin(u), u => 1 + Math.cos(u), k, p) ; return [MW_K * l * Math.cos(t / 2), SQ2 * Math.sin(t / 2)]; },
                (x, y) => { if (Math.abs(y) > SQ2 + 1e-9) return NAN2(); const t = asinC(y / SQ2), c = Math.cos(t); return [c < 1e-12 ? 0 : x / (MW_K * c), asinC((2 * t + Math.sin(2 * t)) / Math.PI)]; }, true);
            case 'eckert4': return R((l, p) => { const t = Math.abs(p) > HALF - 1e-12 ? Math.sign(p) * HALF : solve(u => u + Math.sin(u) * Math.cos(u) + 2 * Math.sin(u), u => 2 * Math.cos(u) * (1 + Math.cos(u)), E4_K * Math.sin(p), p / 2); return [E4_X * l * (1 + Math.cos(t)), E4_Y * Math.sin(t)]; },
                (x, y) => { if (Math.abs(y) > E4_Y + 1e-9) return NAN2(); const t = asinC(y / E4_Y); return [x / (E4_X * (1 + Math.cos(t))), asinC((t + Math.sin(t) * Math.cos(t) + 2 * Math.sin(t)) / E4_K)]; }, true);
            case 'eckert6': return R((l, p) => { const t = Math.abs(p) > HALF - 1e-12 ? Math.sign(p) * HALF : solve(u => u + Math.sin(u), u => 1 + Math.cos(u), E6_K * Math.sin(p), p); return [l * (1 + Math.cos(t)) / E6_S, 2 * t / E6_S]; },
                (x, y) => { const t = y * E6_S / 2; if (Math.abs(t) > HALF + 1e-9) return NAN2(); return [x * E6_S / (1 + Math.cos(t)), asinC((t + Math.sin(t)) / E6_K)]; }, true);
            case 'kavrayskiy7': return R((l, p) => [3 * l / (2 * Math.PI) * Math.sqrt(KV_C - p * p), p], (x, y) => (Math.abs(y) > HALF + 1e-9 ? NAN2() : [x * 2 * Math.PI / (3 * Math.sqrt(KV_C - y * y)), y]), true);
            case 'wagner6': return R((l, p) => [l * Math.sqrt(1 - 3 * (p / Math.PI) ** 2), p], (x, y) => (Math.abs(y) > HALF + 1e-9 ? NAN2() : [x / Math.sqrt(1 - 3 * (y / Math.PI) ** 2), y]), true);
            case 'sinusoidal': return R((l, p) => [l * Math.cos(p), p], (x, y) => (Math.abs(y) > HALF + 1e-9 ? NAN2() : [Math.cos(y) < 1e-12 ? 0 : x / Math.cos(y), y]), true);
            case 'equirect': return R((l, p) => [l, p], (x, y) => [x, y], true);
            case 'miller': return R((l, p) => [l, 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * p))], (x, y) => [x, 2.5 * Math.atan(Math.exp(.8 * y)) - .625 * Math.PI], true);
            case 'gallpeters': return R((l, p) => [l / SQ2, SQ2 * Math.sin(p)], (x, y) => (Math.abs(y) > SQ2 + 1e-9 ? NAN2() : [x * SQ2, asinC(y / SQ2)]), true);
            case 'patterson': { const fy = p => { const p2 = p * p; return p * (PT[0] + p2 * p2 * (PT[1] + p2 * (PT[2] + PT[3] * p2))); };
                return R((l, p) => [l, fy(p)], (x, y) => { let p = y; for (let i = 0; i < 40; i++) { const p2 = p * p, d = (fy(p) - y) / (PT[0] + p2 * p2 * (5 * PT[1] + p2 * (7 * PT[2] + 9 * PT[3] * p2))); p -= d; if (Math.abs(d) < 1e-15) break; } return Math.abs(p) > HALF + 1e-9 ? NAN2() : [x, p]; }, true); }
            case 'vandergrinten': {
                const f = (l, p) => {
                    if (Math.abs(p) < 1e-12) return [l, 0];
                    const sT = Math.min(1, Math.abs(p / HALF)), th = Math.asin(sT);
                    if (Math.abs(l) < 1e-12 || Math.abs(Math.abs(p) - HALF) < 1e-12) return [0, Math.sign(p) * Math.PI * Math.tan(th / 2)];
                    const cT = Math.cos(th), A = Math.abs(Math.PI / l - l / Math.PI) / 2, A2 = A * A, G = cT / (sT + cT - 1), P = G * (2 / sT - 1), P2 = P * P, PA = P2 + A2, GP = G - P2, Q = A2 + G;
                    return [Math.sign(l) * Math.PI * (A * GP + Math.sqrt(Math.max(0, A2 * GP * GP - PA * (G * G - P2)))) / PA, Math.sign(p) * Math.PI * (P * Q - A * Math.sqrt(Math.max(0, (A2 + 1) * PA - Q * Q))) / PA];
                };
                // départ : la formule inverse de Snyder (exacte sur le papier, un peu bruitée en machine), puis Newton
                const seed = (x, y) => {
                    const X = x / Math.PI, Y = y / Math.PI, XY = X * X + Y * Y, c1 = -Math.abs(Y) * (1 + XY), c2 = c1 - 2 * Y * Y + X * X, c3 = -2 * c1 + 1 + 2 * Y * Y + XY * XY;
                    const dd = Y * Y / c3 + (2 * c2 ** 3 / c3 ** 3 - 9 * c1 * c2 / c3 ** 2) / 27, a1 = (c1 - c2 * c2 / (3 * c3)) / c3, m1 = 2 * Math.sqrt(Math.max(0, -a1 / 3)), t1 = Math.acos(clamp(3 * dd / (a1 * m1), -1, 1)) / 3;
                    const p = Math.sign(y) * Math.PI * (-m1 * Math.cos(t1 + Math.PI / 3) - c2 / (3 * c3)), l = Math.abs(X) < 1e-12 ? 0 : Math.PI * (XY - 1 + Math.sqrt(1 + 2 * (X * X - Y * Y) + XY * XY)) / (2 * X);
                    return [l, p];
                };
                return R(f, newtonInv(f, seed), true, 89);
            }
            case 'mercator': return R((l, p) => [l, Math.log(Math.tan(Math.PI / 4 + clamp(p, -1.48, 1.48) / 2))], (x, y) => [x, 2 * Math.atan(Math.exp(y)) - HALF], false, 84.8);
            case 'lambert': {
                if (!(Math.abs(p1 + p2) > 4 * RAD && Math.abs(p1) < 1.5 && Math.abs(p2) < 1.5)) return null; // presque symétrique autour de l'équateur : la Lambert azimutale
                const tn = p => Math.tan(Math.PI / 4 + p / 2), nn = Math.abs(p1 - p2) < 1e-6 ? Math.sin(p1) : Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(tn(p2) / tn(p1));
                const F = Math.cos(p1) * Math.pow(tn(p1), nn) / nn, rho = p => F / Math.pow(tn(clamp(p, -1.5, 1.5)), nn), rho0 = rho(phi0);
                return R((l, p) => { const r = rho(p), t = nn * l; return [r * Math.sin(t), rho0 - r * Math.cos(t)]; },
                    (x, y) => { const dy = rho0 - y, r = Math.sign(nn) * Math.sqrt(x * x + dy * dy), t = Math.atan2(nn < 0 ? -x : x, nn < 0 ? -dy : dy); return [t / nn, 2 * Math.atan(Math.pow(F / r, 1 / nn)) - HALF]; }, false, 85);
            }
            case 'lambert93': return R((l, p) => { const g = L93.n * l, Rr = L93.C * Math.exp(-L93.n * isoLat(clamp(p, -1.55, 1.55))); return [Rr * Math.sin(g) / L93.A, (L93.Ys - Rr * Math.cos(g)) / L93.A]; },
                (x, y) => { const q = lambert93inv(x * L93.A + L93.Xs, y * L93.A); return [q[0] * RAD - L93.l0, q[1] * RAD]; }, false, 85);
            case 'albers': {
                const nn = (Math.sin(p1) + Math.sin(p2)) / 2;
                if (Math.abs(nn) < 1e-3) return R((l, p) => [l, Math.sin(p)], (x, y) => (Math.abs(y) > 1 + 1e-9 ? NAN2() : [x, asinC(y)]));
                const C = Math.cos(p1) ** 2 + 2 * nn * Math.sin(p1), rho = p => Math.sqrt(Math.max(0, C - 2 * nn * Math.sin(p))) / nn, r0 = rho(phi0);
                return R((l, p) => { const r = rho(p), t = nn * l; return [r * Math.sin(t), r0 - r * Math.cos(t)]; },
                    (x, y) => { const dy = r0 - y, r = Math.sign(nn) * Math.hypot(x, dy), t = Math.atan2(nn < 0 ? -x : x, nn < 0 ? -dy : dy), sp = (C - r * r * nn * nn) / (2 * nn); return Math.abs(sp) > 1 + 1e-9 ? NAN2() : [t / nn, asinC(sp)]; });
            }
            case 'conic': {
                const nn = Math.abs(p1 - p2) < 1e-6 ? Math.sin(p1) : (Math.cos(p1) - Math.cos(p2)) / (p2 - p1);
                if (Math.abs(nn) < 1e-3) return R((l, p) => [l, p], (x, y) => [x, y]);
                const G = Math.cos(p1) / nn + p1, r0 = G - phi0;
                return R((l, p) => { const r = G - p, t = nn * l; return [r * Math.sin(t), r0 - r * Math.cos(t)]; },
                    (x, y) => { const dy = r0 - y, r = Math.sign(nn) * Math.hypot(x, dy), t = Math.atan2(nn < 0 ? -x : x, nn < 0 ? -dy : dy), p = G - r; return Math.abs(p) > HALF + 1e-9 ? NAN2() : [t / nn, p]; });
            }
            case 'polyconic': { const f = (l, p) => { if (Math.abs(p) < 1e-10) return [l, -phi0]; const E = l * Math.sin(p), ct = 1 / Math.tan(p); return [ct * Math.sin(E), p - phi0 + ct * (1 - Math.cos(E))]; };
                return R(f, newtonInv(f, (x, y) => [x / Math.max(.2, Math.cos(clamp(y + phi0, -1.4, 1.4))), y + phi0]), false, 89); }
            case 'bonne': {
                const b1 = Math.abs(phi0) < 1e-3 ? 0 : phi0;
                if (!b1) return R((l, p) => [l * Math.cos(p), p], (x, y) => (Math.abs(y) > HALF + 1e-9 ? NAN2() : [Math.cos(y) < 1e-12 ? 0 : x / Math.cos(y), y]));
                const c1 = Math.cos(b1) / Math.sin(b1), sg = Math.sign(b1);
                return R((l, p) => { const r = c1 + b1 - p, E = Math.abs(r) < 1e-12 ? 0 : l * Math.cos(p) / r; return [r * Math.sin(E), c1 - r * Math.cos(E)]; },
                    (x, y) => { const r = sg * Math.hypot(x, c1 - y), p = c1 + b1 - r; if (Math.abs(p) > HALF + 1e-9) return NAN2(); const cp = Math.cos(p); return [cp < 1e-12 ? 0 : r * Math.atan2(sg * x, sg * (c1 - y)) / cp, p]; });
            }
        }
        return null;
    }
    /** un contour coupé à la ligne opposée au centre (λ' = ±180°) : chaque morceau refermé le long de cette ligne (ou par le pôle) */
    function seamCut(r, L0, rf, maxLat) {
        const n = r.length >> 1; if (n < 3) return null;
        const L = new Float64Array(n + 1), P = new Float64Array(n + 1);
        let v = ((r[0] - L0 + 180) % 360 + 360) % 360 - 180, lo = v, hi = v; L[0] = v; P[0] = r[1];
        for (let i = 1; i < n; i++) { let d = r[2 * i] - r[2 * i - 2]; if (d > 180) d -= 360; else if (d < -180) d += 360; v += d; L[i] = v; P[i] = r[2 * i + 1]; if (v < lo) lo = v; if (v > hi) hi = v; }
        let d = r[0] - r[2 * n - 2]; if (d > 180) d -= 360; else if (d < -180) d += 360;
        L[n] = L[n - 1] + d; P[n] = r[1]; const W = Math.round((L[n] - L[0]) / 360);
        if (!W && lo > -180 && hi < 180) return null; // rien à couper : le tracé rapide
        // K : la copie de chaque point (λ' − 360 K entre −180 et 180) ; un point pile sur la coupure garde la copie de son voisin
        const onB = x => { const m = ((x + 180) % 360 + 360) % 360; return m < 1e-9 || m > 360 - 1e-9; }, K = new Array(n + 1);
        let free = -1; for (let i = 0; i < n; i++) if (!onB(L[i])) { K[i] = Math.floor((L[i] + 180) / 360); if (free < 0) free = i; }
        if (free < 0) return [];
        for (let s = 1, c = K[free]; s < n; s++) {
            let i = free + s; if (i >= n) { i -= n; if (i === 0) c -= W; }
            if (K[i] === undefined) { K[i] = Math.abs(L[i] - 360 * c) <= 180 + 1e-9 ? c : Math.floor((L[i] + 180) / 360); }
            c = K[i];
        }
        K[n] = K[0] + W;
        let j0 = -1; for (let i = 0; i < n; i++) if (K[i] !== K[i + 1]) { j0 = i; break; }
        if (j0 < 0) { // pas de coupure franchie : le contour entier, ramené entre −180° et 180°
            const xy = new Float64Array(2 * n); for (let i = 0; i < n; i++) { const q = rf(clamp(L[i] - 360 * K[i], -180, 180) * RAD, clamp(P[i], -maxLat, maxLat) * RAD); xy[2 * i] = q[0]; xy[2 * i + 1] = q[1]; } return [xy];
        }
        const runs = []; let cur = null;
        const cross = (i, side) => { // la coupure franchie sur l'arête i → i+1 : fin d'un morceau, début d'un autre
            const B = side > 0 ? 180 + 360 * K[i] : -180 + 360 * K[i], t = (B - L[i]) / ((L[i + 1] - L[i]) || 1), ph = P[i] + clamp(t, 0, 1) * (P[i + 1] - P[i]);
            if (cur) { cur.pts.push(side * 180, ph); cur.end = side; cur.endP = ph; runs.push(cur); }
            cur = {k: K[i + 1], start: -side, startP: ph, pts: [-side * 180, ph]};
        };
        for (let s = 0; s <= n; s++) { // de la première coupure jusqu'à elle, une fois le tour fait (le dernier début de morceau est laissé)
            const i = (j0 + s) % n;
            if (s > 0) cur.pts.push(L[i] - 360 * K[i], P[i]);
            if (K[i] !== K[i + 1]) cross(i, K[i + 1] > K[i] ? 1 : -1);
        }
        // les morceaux d'une même copie, refermés le long de la coupure
        const groups = new Map(); runs.forEach(u => { const g = W ? 0 : u.k; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(u); });
        const mean = P.reduce((a, b) => a + b, 0) / (n + 1), pole = (mean < 0 ? -1 : 1) * Math.min(90, maxLat);
        const along = (out, side, a, b) => { const st = Math.max(1, Math.ceil(Math.abs(b - a) / 2)); for (let i = 1; i < st; i++) out.push(side * 180, a + (b - a) * i / st); };
        const join = (out, A, B) => {
            if (A.end === B.start) { along(out, A.end, A.endP, B.startP); return; }
            along(out, A.end, A.endP, pole); out.push(A.end * 180, pole); const st = 72; for (let i = 1; i < st; i++) out.push(A.end * 180 + (B.start - A.end) * 180 * i / st, pole); out.push(B.start * 180, pole); along(out, B.start, pole, B.startP);
        };
        const pieces = [];
        groups.forEach(list => {
            const out = [];
            list.forEach((u, i) => { for (let j = 0; j < u.pts.length; j++) out.push(u.pts[j]); join(out, u, list[(i + 1) % list.length]); });
            const xy = new Float64Array(out.length);
            for (let j = 0; j < out.length; j += 2) { const q = rf(clamp(out[j], -180, 180) * RAD, clamp(out[j + 1], -maxLat, maxLat) * RAD); xy[j] = q[0]; xy[j + 1] = q[1]; }
            pieces.push(xy);
        });
        return pieces;
    }
    function seamProj(R, lam0) {
        const L0 = lam0 / RAD;
        return {
            f: (l, p) => R.f(wrap(l - lam0), p),
            inv: (x, y) => { const q = R.inv(x, y); if (!q || !(Math.abs(q[0]) <= Math.PI + 1e-7) || !(Math.abs(q[1]) <= HALF + 1e-9)) return NAN2(); return [q[0] + lam0, q[1]]; },
            cut: r => seamCut(r, L0, R.f, R.maxLat),
            crosses: (a, b) => { const sm = L0 + 180; for (let m = -2; m <= 2; m++) { const x = sm + 360 * m; if (x > Math.min(a, b) + 1e-9 && x < Math.max(a, b) - 1e-9) return true; } return false; },
            // le bord : la ligne opposée au centre (λ' = ±180°) et les deux pôles (un arc pour les coniques, un point ou une ligne sinon)
            outline: () => { const o = [], M = R.maxLat * RAD, E = (l, p) => o.push(R.f(l, p)); for (let i = 0; i <= 90; i++) E(Math.PI, -M + 2 * M * i / 90); for (let i = 1; i < 72; i++) E(Math.PI - 2 * Math.PI * i / 72, M); for (let i = 0; i <= 90; i++) E(-Math.PI, M - 2 * M * i / 90); for (let i = 1; i < 72; i++) E(-Math.PI + 2 * Math.PI * i / 72, -M); return o.filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1])); },
        };
    }

    /* ── les projections « en 3D » : le point tourné (X vers le centre, Y vers l'est, Z vers le nord), puis f3(X, Y, Z) ── */
    function solidRaw(kind) {
        const cap = deg => [[1, 0, 0, Math.cos(deg * RAD)]];
        const band = [[0, -1, 0, -Math.sin(80 * RAD)], [0, 1, 0, -Math.sin(80 * RAD)], [1, 0, 0, 0]];
        const az = (cF, planes) => ({planes, globe: true, f3: (X, Y, Z) => { const s = Math.hypot(Y, Z); if (s < 1e-15) return [0, 0]; const k = cF.k(X, s); return [k * Y, k * Z]; },
            inv3: (x, y) => { const r = Math.hypot(x, y); if (r < 1e-15) return [1, 0, 0]; const c = cF.c(r); if (!Number.isFinite(c)) return null; const sc = Math.sin(c); return [Math.cos(c), sc * x / r, sc * y / r]; }});
        switch (kind) {
            case 'ortho': return az({k: () => 1, c: r => (r > 1 + 1e-12 ? NaN : Math.asin(Math.min(1, r)))}, cap(90));
            case 'stereo': return az({k: X => 2 / (1 + X), c: r => 2 * Math.atan(r / 2)}, cap(120));
            case 'azeq': return az({k: (X, s) => Math.atan2(s, X) / s, c: r => (r > Math.PI ? NaN : r)}, cap(175));
            case 'gnomonic': return az({k: X => 1 / X, c: r => Math.atan(r)}, cap(65));
            case 'perspective': { const PP = 2; return az({k: X => (PP - 1) / (PP - X), c: r => { const q = 1 - r * r * (PP + 1) / (PP - 1); if (q < -1e-12) return NaN; return Math.asin(Math.min(1, (PP - Math.sqrt(Math.max(0, q))) / ((PP - 1) / r + r / (PP - 1)))); }}, [[1, 0, 0, 1 / PP]]); }
            case 'tmerc': return {planes: band, frame0: true, f3: (X, Y, Z) => [Math.atanh(clamp(Y, -1 + 1e-15, 1 - 1e-15)), Math.atan2(Z, X)],
                inv3: (x, y) => { const Y = Math.tanh(x), c = Math.sqrt(Math.max(0, 1 - Y * Y)); return [c * Math.cos(y), Y, c * Math.sin(y)]; }};
            case 'cassini': return {planes: band, frame0: true, f3: (X, Y, Z) => [asinC(Y), Math.atan2(Z, X)],
                inv3: (x, y) => { if (Math.abs(x) > HALF) return null; const c = Math.cos(x); return [c * Math.cos(y), Math.sin(x), c * Math.sin(y)]; }};
        }
        return null;
    }
    /** un contour gardé dans un demi-espace a·v ≥ d (Sutherland-Hodgman sur la sphère) ; les sorties sont refermées par un arc
     *  du bord, parcouru dans le sens où le contour a tourné dehors (un grand pays à cheval sur le bord reste juste) */
    function clipHalf(poly, q) {
        const [a0, a1, a2, d] = q, sv = v => a0 * v[0] + a1 * v[1] + a2 * v[2] - d, m = poly.length;
        let st = -1; for (let i = 0; i < m; i++) if (sv(poly[i]) >= 0) { st = i; break; }
        if (st < 0) return [];
        // deux axes du plan du bord (pour l'angle autour de l'axe a)
        const tmp = Math.abs(a0) < .9 ? [1, 0, 0] : [0, 1, 0];
        let u = [tmp[1] * a2 - tmp[2] * a1, tmp[2] * a0 - tmp[0] * a2, tmp[0] * a1 - tmp[1] * a0]; const un = Math.hypot(...u); u = u.map(c => c / un);
        const w = [a1 * u[2] - a2 * u[1], a2 * u[0] - a0 * u[2], a0 * u[1] - a1 * u[0]];
        const ang = v => Math.atan2(v[0] * w[0] + v[1] * w[1] + v[2] * w[2], v[0] * u[0] + v[1] * u[1] + v[2] * u[2]);
        const nrm = x => { while (x > Math.PI) x -= 2 * Math.PI; while (x <= -Math.PI) x += 2 * Math.PI; return x; };
        const hit = (P, Q) => { let lo = 0, hi = 1; const sP = sv(P); for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2, V = [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]), P[2] + t * (Q[2] - P[2])], l = Math.hypot(...V), s = (a0 * V[0] + a1 * V[1] + a2 * V[2]) / l - d; if ((s >= 0) === (sP >= 0)) lo = t; else hi = t; }
            const t = (lo + hi) / 2, V = [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]), P[2] + t * (Q[2] - P[2])], l = Math.hypot(...V); return [V[0] / l, V[1] / l, V[2] / l]; };
        const rho = Math.sqrt(Math.max(0, 1 - d * d)), c0 = [d * a0, d * a1, d * a2];
        const out = [poly[st]]; let exitV = null, acc = 0, last = 0;
        for (let j = 1; j <= m; j++) {
            const P = poly[(st + j - 1) % m], Q = poly[(st + j) % m], sp = sv(P), sq = sv(Q), endQ = j === m;
            if (sp >= 0 && sq >= 0) { if (!endQ) out.push(Q); }
            else if (sp >= 0) { const I = hit(P, Q); out.push(I); exitV = I; acc = 0; last = ang(I); const aq = ang(Q); acc += nrm(aq - last); last = aq; }
            else if (sq < 0) { const aq = ang(Q); acc += nrm(aq - last); last = aq; }
            else {
                const I = hit(P, Q), ai = ang(I); acc += nrm(ai - last);
                const th0 = ang(exitV), N = Math.ceil(Math.abs(acc) / (3 * RAD));
                for (let i = 1; i < N; i++) { const th = th0 + acc * i / N, c = Math.cos(th), s = Math.sin(th); out.push([c0[0] + rho * (c * u[0] + s * w[0]), c0[1] + rho * (c * u[1] + s * w[1]), c0[2] + rho * (c * u[2] + s * w[2])]); }
                out.push(I); if (!endQ) out.push(Q);
            }
        }
        return out;
    }
    function solidProj(R, lam0, phiF, rot) {
        const sF = Math.sin(phiF), cF = Math.cos(phiF), cr = Math.cos(rot), sr = Math.sin(rot), PL = R.planes;
        const vis = (X, Y, Z) => { for (let i = 0; i < PL.length; i++) { const q = PL[i]; if (q[0] * X + q[1] * Y + q[2] * Z < q[3] - 1e-12) return false; } return true; };
        const turn = xy => (rot ? [xy[0] * cr - xy[1] * sr, xy[0] * sr + xy[1] * cr] : xy);
        const vec = (l, p) => { const dl = l - lam0, cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(dl); return [sF * sp + cF * cp * cl, cp * Math.sin(dl), cF * sp - sF * cp * cl]; };
        const f = (l, p) => { const v = vec(l, p); return vis(v[0], v[1], v[2]) ? turn(R.f3(v[0], v[1], v[2])) : NAN2(); };
        return {f, globe: !!R.globe,
            inv: (x, y) => { if (rot) { const a = x * cr + y * sr, b = -x * sr + y * cr; x = a; y = b; } const v = R.inv3(x, y); if (!v || !vis(v[0], v[1], v[2])) return NAN2(); return [lam0 + Math.atan2(v[1], v[0] * cF - v[2] * sF), asinC(v[0] * sF + v[2] * cF)]; },
            cut: r => {
                const n = r.length >> 1; if (n < 3) return null; const poly = new Array(n); let inside = 0;
                for (let i = 0; i < n; i++) { const v = vec(r[2 * i] * RAD, r[2 * i + 1] * RAD); poly[i] = v; if (vis(v[0], v[1], v[2])) inside++; }
                if (inside === n) return null; if (!inside) return [];
                let pp = poly; for (const q of PL) { pp = clipHalf(pp, q); if (pp.length < 3) return []; }
                const xy = new Float64Array(pp.length * 2); pp.forEach((v, i) => { const q = turn(R.f3(v[0], v[1], v[2])); xy[2 * i] = q[0]; xy[2 * i + 1] = q[1]; });
                return [xy];
            },
            outline: R.globe ? () => { const q = PL[0], d = q[3], rr = Math.sqrt(Math.max(0, 1 - d * d)), o = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI; o.push(turn(R.f3(d, rr * Math.cos(t), rr * Math.sin(t)))); } return o; } : null,
        };
    }
    /** ⬇ Sud en haut : la carte tournée de 180° (x → −x, y → −y) ; les textes, posés ensuite sur les points, restent droits */
    function flipProj(P) {
        const neg = q => [-q[0], -q[1]], negA = a => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i++) o[i] = -a[i]; return o; };
        return {...P, south: true, f: (l, p) => neg(P.f(l, p)), fq: P.fq ? (l, p, o) => { P.fq(l, p, o); o[0] = -o[0]; o[1] = -o[1]; } : undefined,
            inv: (x, y) => P.inv(-x, -y), cut: P.cut ? r => { const pcs = P.cut(r); return pcs === null ? null : pcs.map(a => (a instanceof Float64Array ? negA(a) : negA(Float64Array.from(a)))); } : undefined,
            cutLine: P.cutLine ? a => P.cutLine(a).map(negA) : undefined, outline: P.outline ? () => P.outline().map(neg) : undefined, outlineRings: P.outlineRings ? () => P.outlineRings().map(negA) : undefined};
    }
    /** la projection d'un réglage : « kind » (texte) ou {kind, lon, lat, rot, south} (centre en degrés, rotation du globe en degrés, ⬇ sud en haut) */
    function makeProj(spec, view) {
        const P0 = spec && typeof spec === 'object' ? spec : {kind: spec};
        if (P0.south && P0.kind !== 'usa') { const q = makeProj({...P0, south: false}, view); return q ? flipProj(q) : q; } // 🇺🇸 composite : jamais le sud en haut
        const P = P0; let kind = String(P.kind || 'laea');
        const [w, s, e, n] = view;
        let lam0 = ((w + e) / 2) * RAD, phi0 = clamp((s + n) / 2, -89, 89) * RAD;
        if (Number.isFinite(P.lon)) lam0 = wrap(clamp(P.lon, -180, 180) * RAD);
        if (Number.isFinite(P.lat)) phi0 = clamp(P.lat, -89.9, 89.9) * RAD;
        if (kind === 'lambert93') lam0 = L93.l0;
        // 🎞 d'une projection du monde à l'autre (P.mix = {to, t}) : les deux formules mêlées (d3) ; en attendant d3, celle de départ
        if (P.mix && MORPH.has(kind) && MORPH.has(P.mix.to)) { if (d3Ready()) { const q = ext.projSurprenantes.make('morph', lam0, 0, {from: kind, to: P.mix.to, t: P.mix.t}); if (q) return q; } else loadD3Proj().catch(() => {}); }
        // ✨ une projection de d3 : prête si ses fichiers sont là ; sinon ils arrivent (le dessin d'attente de needBases) et Equal Earth en attendant
        if (D3P.has(kind)) { if (d3Ready()) { const q = ext.projSurprenantes.make(kind, lam0, phi0, P.x || {}); if (q) return q; } else loadD3Proj().catch(() => {}); kind = 'equalearth'; }
        const rc = cutRaw(kind, view, phi0);
        if (rc) return seamProj(rc, lam0);
        const r3 = solidRaw(kind);
        if (r3) return solidProj(r3, lam0, r3.frame0 ? 0 : phi0, GLOBE.has(kind) && Number.isFinite(P.rot) ? clamp(P.rot, -180, 180) * RAD : 0);
        // Lambert azimutale équivalente, centrée sur le cadrage (comme la projection officielle européenne ETRS89-LAEA)
        const sp0 = Math.sin(phi0), cp0 = Math.cos(phi0);
        return {
            f: (l, p) => { const dl = wrap(l - lam0), cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(dl), k = Math.sqrt(2 / Math.max(1e-9, 1 + sp0 * sp + cp0 * cp * cl)); return [k * cp * Math.sin(dl), k * (cp0 * sp - sp0 * cp * cl)]; },
            // la même, sans créer de tableau (des centaines de milliers de points pour les communes)
            fq: (l, p, o) => { let dl = l - lam0; if (dl > MPI || dl < -MPI) dl = wrap(dl); const cp = mcos(p), sp = msin(p), cl = mcos(dl), d = 1 + sp0 * sp + cp0 * cp * cl, k = msqrt(2 / (d > 1e-9 ? d : 1e-9)); o[0] = k * cp * msin(dl); o[1] = k * (cp0 * sp - sp0 * cp * cl); },
            inv: (x, y) => { const r = Math.sqrt(x * x + y * y); if (r < 1e-12) return [lam0, phi0]; const c = 2 * Math.asin(clamp(r / 2, -1, 1)), sc = Math.sin(c), cc = Math.cos(c); return [lam0 + Math.atan2(x * sc, r * cp0 * cc - y * sp0 * sc), Math.asin(clamp(cc * sp0 + y * sc * cp0 / r, -1, 1))]; }};
    }
    // un pays très large loin de l'équateur (Russie) : Lambert conique ; le monde : Equal Earth ; sinon Lambert azimutale
    /** 🗂 un cadre imposé par la carte en couches (o.__frame = {view, proj, w, h, bare}) : chaque couche le suit tel quel */
    const okFrame = F => !!F && typeof F === 'object' && Array.isArray(F.view) && F.view.length === 4 && F.view.every(isF) && F.view[2] > F.view[0] && F.view[3] > F.view[1] && isF(F.w) && isF(F.h) && F.w > 0 && F.h > 0;
    const autoProj = view => view[2] - view[0] > 100 && view[3] - view[1] < 50 && Math.min(Math.abs(view[1]), Math.abs(view[3])) > 30 ? 'lambert' : (view[2] - view[0] > 100 || view[3] - view[1] > 80) ? 'equalearth' : 'laea';
    const isSouth = o => o?.projSouth === true || o?.projSouth === 1 || o?.projSouth === '1' || o?.projSouth === 'sud';
    const optNum = v => { if (v === '' || v == null) return NaN; const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) ? x : NaN; };
    /** 🧭 la projection d'une carte (spec.o) : proj (une clé connue, sinon automatique), centre (projCentre = place | values :
     *  projLon, projLat), rotation du globe (projRot). Sans réglage : la même chose qu'avant (un texte, autoProj). */
    function projOf(o, view) {
        o = o || {};
        if (okFrame(o.__frame)) { // 🗂 carte en couches : la projection commune, et le cadre (vue, largeur, hauteur) qui va avec
            const F = o.__frame, P = F.proj && typeof F.proj === 'object' ? F.proj : {kind: F.proj}, k = PROJ_KEYS.has(P.kind) ? P.kind : autoProj(F.view);
            return {kind: k, lon: isF(P.lon) ? P.lon : NaN, lat: isF(P.lat) ? P.lat : NaN, rot: isF(P.rot) ? P.rot : NaN, explicit: !!P.explicit, south: !!P.south, ...(P.x && typeof P.x === 'object' ? {x: P.x} : {}), __frame: F};
        }
        const chosen = PROJ_KEYS.has(o.proj), kind = chosen ? o.proj : autoProj(view);
        const ctr = o.projCentre === 'place' || o.projCentre === 'values';
        const lon = ctr ? optNum(o.projLon) : NaN, lat = ctr ? optNum(o.projLat) : NaN, rot = GLOBE.has(kind) ? optNum(o.projRot) : NaN;
        const okLon = Number.isFinite(lon) && Math.abs(lon) <= 180, okLat = Number.isFinite(lat) && Math.abs(lat) <= 90, okRot = Number.isFinite(rot) && rot !== 0;
        const south = isSouth(o), x = chosen ? projExtra(o, kind) : null; // ⬇ Sud en haut (o.projSouth) : toutes les projections, tournées de 180° ; ✨ x : lieux, satellite
        const mix = mixOf(o, kind); // 🎞 en route vers une autre projection
        if (!chosen && !okLon && !okLat && !okRot && !south && !mix) return kind;
        return {kind, lon: okLon ? lon : NaN, lat: okLat ? lat : NaN, rot: okRot ? clamp(rot, -180, 180) : NaN, explicit: chosen, south, ...(x ? {x} : {}), ...(mix ? {mix} : {})};
    }
    /** 🇺🇸 les États-Unis entiers, projection et vignettes laissées sur « automatique », sur une carte faite de zones seulement (carte colorée, une image par zone) :
     *  trois cartes en une, l'Alaska et Hawaï en encart, comme les cartes américaines (avant, leurs vignettes cachaient la Californie) */
    const usaOk = () => d3Ready() || (typeof document !== 'undefined' && !!document.head && !store.get(D3_LIB)?.error); // sinon (ses fichiers manquent) : l’Alaska et Hawaï en vignettes
    const autoUsa = o => !!o && mapOf(o) === 'pays' && paysOf(o) === 'US' && !o.frame && !okFrame(o.__frame) && !PROJ_KEYS.has(o.proj) && !o.projTo && !o.projCentre && !isSouth(o) && !o.isles && usaOk();
    const projZones = (o, view) => (autoUsa(o) ? {kind: 'usa', lon: NaN, lat: NaN, rot: NaN, explicit: false, south: false} : projOf(o, view));
    /** le menu des projections, rangé en groupes (textes traduits ici : le menu en groupes n'est pas traduit par la page) */
    const projChoices = () => [[i18n('Automatique'), [['', i18n('Automatique (selon la carte)')]]], ...PROJ_GROUPS.map((g, i) => [i18n(g), PROJS.filter(p => p[2] === i).map(p => [p[0], i18n(p[1])])])];
    /** projection ajustée à une boîte de w × h pixels (le cadrage tient en entier, centré) */
    function fitProj(spec, view, w, hMax, hAuto) {
        // 🗂 un cadre imposé (carte en couches) : la même vue, la même taille pour toutes les couches → les mêmes pixels
        if (spec && typeof spec === 'object' && okFrame(spec.__frame)) { const F = spec.__frame; view = F.view; w = F.w; hMax = F.h; hAuto = false; }
        const S = spec && typeof spec === 'object' ? spec : {kind: spec}, P = makeProj(S, view), pts = [], kind = String(S.kind || 'laea');
        const params = ([S.lon, S.lat, S.rot].some(Number.isFinite) ? `@${[S.lon, S.lat, S.rot].map(v => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : '')).join(',')}` : '') + (S.south ? '~sud' : '') + (D3P.has(kind) && !P.d3 ? '~attente' : '') + (S.x ? '~' + JSON.stringify(S.x) : '') + (S.mix ? `~vers-${S.mix.to}-${S.mix.t}${P.d3 ? '' : '-attente'}` : '');
        for (let i = 0; i <= 24; i++) { const lo = view[0] + (view[2] - view[0]) * i / 24, la = view[1] + (view[3] - view[1]) * i / 24; pts.push([lo, view[1]], [lo, view[3]], [view[0], la], [view[2], la], [lo, (view[1] + view[3]) / 2]); }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, hidden = 0;
        const add = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) { hidden++; return; } x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
        // ✨ une projection de d3 sur le monde entier (ou au centre fixe : Spilhaus, Fuller, Waterman, Lee) : tout le contour de la Terre
        const whole = !!P.d3 && !P.region && (P.fixed || P.own || view[2] - view[0] > 300); // 📐 la trimétrique : cadrée sur la région
        if (whole) P.outline().forEach(q => add(q[0], q[1])); else pts.forEach(([lo, la]) => { const [x, y] = P.f(lo * RAD, la * RAD); add(x, y); });
        // un globe dont une part du cadrage est cachée : le disque entier (sinon on ne verrait qu'un morceau)
        if (hidden && P.outline) P.outline().forEach(q => add(q[0], q[1]));
        if (!Number.isFinite(x0)) { x0 = -1; x1 = 1; y0 = -1; y1 = 1; }
        const bw = Math.max(1e-9, x1 - x0), bh = Math.max(1e-9, y1 - y0);
        const h = hAuto ? clamp(w * bh / bw, w * .3, Math.min(hMax, w * 1.6)) : hMax;
        const k = Math.min(w / bw, h / bh), ox = (w - bw * k) / 2, oy = (h - bh * k) / 2;
        const fq = P.fq || ((l, p, o) => { const r = P.f(l, p); o[0] = r[0]; o[1] = r[1]; });
        const scr = a => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i += 2) { o[i] = ox + (a[i] - x0) * k; o[i + 1] = oy + (y1 - a[i + 1]) * k; } return o; };
        const pathOf = list => list.length ? 'M' + list.map(q => `${r1(ox + (q[0] - x0) * k)} ${r1(oy + (y1 - q[1]) * k)}`).join('L') + 'Z' : '';
        const flatPath = a => { let s = ''; for (let i = 0; i + 1 < a.length; i += 2) s += (i ? 'L' : 'M') + r1(ox + (a[i] - x0) * k) + ' ' + r1(oy + (y1 - a[i + 1]) * k); return s; };
        // ✨ un trait coupé aux interruptions (d3) : ses morceaux en pixels [x, y…] ; sinon null (le tracé point par point, coupé aux sauts)
        const cutLine = P.cutLine ? a => P.cutLine(a).map(scr) : null;
        return {h, k, kind: kind + params, proj: kind, view, explicit: !!S.explicit, globe: !!P.globe, south: !!S.south, d3: !!P.d3,
            cutLine, // [λ, φ, λ, φ…] en degrés → morceaux en pixels
            /** [[λ, φ]…] → « M…L… » (un trait : méridien, parallèle, rivière) qui reprend après une coupure */
            lineD: pts => { if (cutLine) { const a = new Float64Array(pts.length * 2); pts.forEach((q, i) => { a[2 * i] = q[0]; a[2 * i + 1] = q[1]; }); return cutLine(a).map(b => { let s = ''; for (let i = 0; i + 1 < b.length; i += 2) s += (i ? 'L' : 'M') + r1(b[i]) + ' ' + r1(b[i + 1]); return s; }).join(''); }
                const jump = Math.max(w, h) * .55; let d = '', on = false, lx = 0, ly = 0; pts.forEach(([lo, la]) => { const [x0p, y0p] = P.f(lo * RAD, la * RAD); if (!isF(x0p) || !isF(y0p)) { on = false; return; } const x = ox + (x0p - x0) * k, y = oy + (y1 - y0p) * k; if (on && Math.hypot(x - lx, y - ly) > jump) on = false; d += `${on ? 'L' : 'M'}${r1(x)} ${r1(y)}`; on = true; lx = x; ly = y; }); return d; },
            p: (lo, la) => { const [x, y] = P.f(lo * RAD, la * RAD); return [ox + (x - x0) * k, oy + (y1 - y) * k]; },
            q: (lo, la) => { fq(lo * RAD, la * RAD, PQ); PQ[0] = ox + (PQ[0] - x0) * k; PQ[1] = oy + (y1 - PQ[1]) * k; }, // résultat dans PQ
            inv: (px, py) => { const [l, p] = P.inv((px - ox) / k + x0, y1 - (py - oy) / k); if (!Number.isFinite(l) || !Number.isFinite(p)) return [NaN, NaN]; return [clamp(l / RAD, -540, 540), clamp(p / RAD, -90, 90)]; },
            // un contour à couper (ligne opposée au centre, bord du globe) : ses morceaux, en pixels ; null = rien à couper
            cut: P.cut ? r => { const pcs = P.cut(r); return pcs === null ? null : pcs.map(scr); } : null,
            crosses: P.crosses || null,
            outline: P.outlineRings ? () => P.outlineRings().map(a => flatPath(a) + 'Z').join('') : P.outline ? () => pathOf(P.outline()) : null};
    }

    /* ── les tracés en SVG (mémoire des derniers dessins : les mêmes zones ne sont pas recalculées) ── */
    const pathMem = new Map(), PQ = new Float64Array(2);
    function zonePath(z, pr, w, h, cull = true) {
        let d = ''; const jump = Math.max(w, h) * .55, cut = pr.cut;
        for (const poly of z.polys) for (const r of poly) {
            // 🧭 une projection qui coupe (ligne opposée au centre, face cachée du globe) : les morceaux déjà coupés, en pixels
            if (cut) { const pcs = cut(r); if (pcs) { for (const a of pcs) d += piecePath(a, w, h, cull); continue; } }
            let s = '', n = 0, lx = NaN, ly = NaN, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity, off = 0, plo = NaN;
            for (let i = 0; i < r.length; i += 2) {
                // un contour qui passe la ligne des 180° (Russie, Fidji…) : longitudes suivies d'un seul tenant (190° au lieu de -170°)
                if (r[i] - plo > 180) off -= 360; else if (r[i] - plo < -180) off += 360; plo = r[i];
                pr.q(r[i] + off, r[i + 1]); const x = PQ[0], y = PQ[1]; if (!isF(x) || !isF(y)) continue;
                if (n && mabs(x - lx) > jump) { n = -1; break; } // un anneau qui saute d'un bord à l'autre (180°) : pas dessiné
                if (n && mabs(x - lx) < .5 && mabs(y - ly) < .5 && i < r.length - 2) continue;
                s += (n ? 'L' : 'M') + mround(x * 10) / 10 + ' ' + mround(y * 10) / 10; n++; lx = x; ly = y;
                if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
            }
            if (n < 3 || (bx1 - bx0 < .4 && by1 - by0 < .4)) continue;
            if (cull && (bx1 < -20 || by1 < -20 || bx0 > w + 20 || by0 > h + 20)) continue;
            d += s + 'Z';
        }
        return d;
    }
    /** un morceau de contour déjà en pixels [x, y, x, y…] → « M…L…Z » (mêmes arrondis que zonePath) */
    function piecePath(a, w, h, cull) {
        let s = '', n = 0, lx = NaN, ly = NaN, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
        for (let i = 0; i < a.length; i += 2) {
            const x = a[i], y = a[i + 1]; if (!isF(x) || !isF(y)) continue;
            if (n && mabs(x - lx) < .5 && mabs(y - ly) < .5 && i < a.length - 2) continue;
            s += (n ? 'L' : 'M') + mround(x * 10) / 10 + ' ' + mround(y * 10) / 10; n++; lx = x; ly = y;
            if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        }
        if (n < 3 || (bx1 - bx0 < .4 && by1 - by0 < .4)) return '';
        if (cull && (bx1 < -20 || by1 < -20 || bx0 > w + 20 || by0 > h + 20)) return '';
        return s + 'Z';
    }
    function pathsOf(base, pr, w, h, key) {
        const k = `${base.id}|${key}`; let m = pathMem.get(k);
        if (m) { pathMem.delete(k); pathMem.set(k, m); return m; }
        const v = pr.view, mx = (v[2] - v[0]) * .25 + 1, my = (v[3] - v[1]) * .25 + 1, all = v[2] - v[0] > 300 || pr.kind === 'usa'; // 🇺🇸 l'Alaska et Hawaï sont hors du cadrage, mais dans leur encart
        m = base.zones.map(z => (!all && (z.bbox[2] < v[0] - mx || z.bbox[0] > v[2] + mx || z.bbox[3] < v[1] - my || z.bbox[1] > v[3] + my)) ? '' : zonePath(z, pr, w, h));
        pathMem.set(k, m); if (pathMem.size > 32) pathMem.delete(pathMem.keys().next().value); // 🔍 la carte, plus ses vignettes (zooms, îles)
        return m;
    }

    /* ── ce que dessine une carte : fond, cadrage, projection ── */
    const mapOf = o => MAPS[o.map] ? o.map : 'fr';
    const levelsOf = o => mapOf(o) === 'pays' ? paysLevels(paysOf(o)) : MAPS[mapOf(o)].levels;
    /* 🗳 niveaux « automatique selon la date » (France) : le découpage valable l'année choisie (o.decoupageYear), sinon la fin de la
     * période des chiffres pris dans l'app (o.autoYear, mis par fillZones), sinon cette année */
    const AUTO_LV = {circoA: y => (y >= 2012 ? 'circo' : 'circo88'), regA: y => (y >= 2016 ? 'reg' : 'reg15')};
    const yearNum = v => (v === '' || v === null || v === undefined || !isF(Number(v)) ? NaN : Number(v));
    const autoYearOf = o => { const a = yearNum(o?.decoupageYear), b = yearNum(o?.autoYear); return isF(a) ? a : isF(b) ? b : new Date().getFullYear(); };
    const levelOf = o => { const L = levelsOf(o), l = L.find(x => x[0] === o.level) || L[0], f = AUTO_LV[l[0]]; if (!f || mapOf(o) !== 'fr') return l; const r = L.find(x => x[0] === f(autoYearOf(o))); return r ? [l[0], r[1], r[2]] : l; };
    // les niveaux ajoutés (circonscriptions, anciens découpages) : chargés seulement quand on les choisit
    const EXTRA_LV = new Set(['circo', 'circoA', 'regA', 'circo88', 'reg15', 'can14', 'arr14', 'g1789', 'p1789', 'd1789', 'b1789', 'plm']); // (plm : « Marseille » donne la commune, pas « Marseille 2e »)
    const LV_GROUP = {circoA: 1, regA: 1, circo88: 2, reg15: 2, can14: 2, arr14: 2, g1789: 2, p1789: 2, d1789: 2, b1789: 2};
    /** la case « Niveau de détail » de la France, rangée en groupes (this : la case, ses choix éventuellement filtrés par une sorte) */
    function levelGroups() { const G = [[i18n('Aujourd’hui'), []], [i18n('Selon la date'), []], [i18n('Anciens découpages'), []]]; (this.choices || []).forEach(c => G[LV_GROUP[c[0]] || 0][1].push([c[0], i18n(c[1])])); /* noms traduits ici : la liste en groupes ne l'est pas d'elle-même (data-i18n-off) */ return G.filter(g => g[1].length); }
    /** le cadrage d'un pays : pays/index.json, sinon son fond déjà chargé, sinon le monde */
    const paysView = o => { const b = loaded(levelOf(o)[1]); return paysEntry(paysOf(o))?.v || b?.view || (Array.isArray(b?.bbox) ? b.bbox : null) || MAPS.monde.view; };
    const parseView = v => { const a = String(v || '').split(/[\s,;]+/).map(Number); return a.length === 4 && a.every(Number.isFinite) && a[2] > a[0] && a[3] > a[1] ? [clamp(a[0], -180, 180), clamp(a[1], -85, 85), clamp(a[2], -180, 180), clamp(a[3], -85, 85)] : null; };
    function viewOf(o, auto = null) {
        if (okFrame(o?.__frame)) return o.__frame.view.slice(); // 🗂 carte en couches : le cadrage commun
        const M = MAPS[mapOf(o)];
        if (o.frame === 'custom') { const v = parseView(o.view); if (v) return v; }
        if (o.frame === 'zone' && M.zoneBase) { // un département, une province, un canton : sa boîte, avec une marge
            const zb = loaded(M.zoneBase), z = zb && String(o.frameZone ?? '').trim() ? matchZone(zb, o.frameZone) : null;
            if (z) { const b = z.bbox, mx = Math.max(.04, (b[2] - b[0]) * .06), my = Math.max(.03, (b[3] - b[1]) * .06); return [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my]; }
        }
        const f = framesOf(mapOf(o)).find(x => x[0] === o.frame); if (f) return f[2];
        return auto || M.view || paysView(o);
    }
    const baseIdOf = (o, view) => { const id = levelOf(o)[1]; return id === 'monde' ? (view[2] - view[0] > 70 ? 'monde-110m' : 'monde-50m') : id; };
    /** le fond des départements (provinces, cantons) : pour cadrer sur l'un d'eux, et lire « Saint-Martin (Gers) » */
    const zoneBaseOf = o => { const M = MAPS[mapOf(o)]; return M.zoneBase && (o.frame === 'zone' || levelOf(o)[0] === 'com') ? M.zoneBase : ''; };
    const ctxIdOf = (o, baseId, view) => MAPS[mapOf(o)].ctx && o.context !== false && !baseId.startsWith('monde') ? (view[2] - view[0] > 70 ? 'monde-110m' : 'monde-50m') : '';
    /** le fond (et le fond autour) : déjà là, ou un dessin d'attente qui se refera tout seul */
    function needBases(spec, W, ids, zones = false) { // zones : une carte faite de zones seulement (projZones)
        if ((D3P.has(specProjKind(spec?.o)) || MORPH.has(String(spec?.o?.projTo || '')) || (zones && autoUsa(spec?.o))) && !d3Ready()) ids = [...ids, D3_LIB]; // ✨ une projection de d3 : ses fichiers d'abord (dessin d'attente, puis refait)
        try { const more = ext.carteOutils?.needs?.(spec?.o) || []; if (more.length) ids = [...ids, ...more.filter(x => !ids.includes(x))]; } catch (_) {} // 🧰 les outils de la carte (vraie taille, villes)
        try { const more = ext.villesCarte?.needs?.(spec?.o?.mapCities) || []; if (more.length) ids = [...ids, ...more.filter(x => !ids.includes(x))]; } catch (_) {} // 🏙 Villes affichées : les grandes villes, les lieux de la famille
        const miss = ids.filter(id => id && (id === D3_LIB ? !d3Ready() : !loaded(id)));
        if (!miss.length) return null;
        const err = miss.map(id => store.get(id)?.error).find(Boolean);
        if (err) return {h: 80, svg: T(W / 2, 40, `🗺️ ${err}`, {anchor: 'middle', size: 13, fill: '#a33'})};
        miss.forEach(id => (id === D3_LIB ? loadD3Proj() : load(id)).catch(() => {}));
        const tok = 'g' + (++waitSeq); waiting.set(tok, {spec: {...spec}, width: W + 32, needs: miss});
        const h = Math.round(W * .62);
        return {h, svg: `<g data-geo-wait="${tok}"><rect width="${r1(W)}" height="${h}" rx="10" fill="#eef2f6"/>${T(W / 2, h / 2, '🗺️ Chargement du fond de carte…', {anchor: 'middle', size: Math.max(11, W / 40), fill: '#667'})}</g>`};
    }
    const attrOf = (base, ctx) => ctx && ctx.attr && !base.attr.includes(ctx.attr.replace(/^Fond : /, '')) ? `${base.attr} ; ${ctx.attr.replace(/^Fond : /, '')}` : base.attr;
    const unitFor = (v, unit) => Math.abs(v) < 2 ? String(unit).replace(/(\S)s\b/g, '$1') : unit; // « 1 personne », « 6 personnes »
    const PARENT_LINE = '#4a4f57'; // limites des départements par-dessus les communes
    const SEA = '#e3edf6', LAND = '#f1f0ec', LAND_LINE = '#c9c6bd';
    const active0 = o => o?.mapCities?.look === 'lead' && ['chosen', 'big', 'family'].includes(o.mapCities.mode); // 🏙 « une étiquette au bout d'un trait »
    /** le dessin du fond : mer, pays autour, zones (remplies par fillOf), encarts d'outre-mer */
    function drawBase(spec, base, ctx, pr, w, h, fillOf, uid) {
        const o = spec.o || {}, key = `${pr.kind}|${pr.view.join(',')}|${Math.round(w)}x${Math.round(h)}`, bare = !!(o.__frame && o.__frame.bare); // 🗂 une couche : pas de fond (dessiné une fois, dessous)
        // 🗂 Calques → frontières par niveau (zones, pays autour, limites des départements) et couleur de la mer : o.cq (heritage-diagram-calques.js)
        const cqb = k => { const b = o.cq?.bd?.[k]; return b && typeof b === 'object' ? b : {}; }, cqw = (k, d) => { const v = num(cqb(k).w); return v > 0 ? clamp(v, .1, 8) : d; };
        let line = color(cqb('zones').c || o.borderColor, '#ffffff'); const lw = cqw('zones', clamp(num(o.borderWidth) || (base.communes ? .2 : base.lines?.length ? .3 : .8), .1, 6)); // communes, comtés : traits fins
        let svg = `<defs><clipPath id="${uid}c"><rect width="${r1(w)}" height="${r1(h)}"/></clipPath></defs><g clip-path="url(#${uid}c)">`;
        const cadres = pr.kind === 'usa' && pr.outline ? pr.outline().split(/(?=M)/).slice(1).join('') : ''; // 🇺🇸 les deux encarts (Alaska, Hawaï) : un trait fin autour, rien autour du pays
        const rim = pr.kind !== 'usa' && pr.explicit && pr.outline ? pr.outline() : ''; // 🧭 une projection choisie : la mer dans le bord de la Terre (ellipse, cercle du globe)
        const seaC = color(o.cq?.sea || o.seaColor, SEA);
        const oldBg = () => (o.sea !== false ? (rim ? `<path d="${rim}" fill="${seaC}"/>` : `<rect width="${r1(w)}" height="${r1(h)}" fill="${seaC}"/>`) : '') + (ctx ? `<path d="${pathsOf(ctx, pr, w, h, key).join('')}" fill="${color(o.landColor, LAND)}" stroke="${color(cqb('ctx').c, LAND_LINE)}" stroke-width="${cqw('ctx', .6)}" stroke-linejoin="round"/>` : '');
        // 🗺 le fond choisi dans ⚙️ Personnaliser (aucun, couleur, frontières seules, tuiles de l'app, opacité, filtre) : heritage-diagram-fond-carte.js
        let bgx = null; if (!bare) { try { bgx = ext.diagramFondCarte?.under(o, ctx ? () => pathsOf(ctx, pr, w, h, key) : null, pr, w, h, uid, oldBg) || null; } catch (e) { console.error(e); } }
        if (bgx) { svg += bgx.svg; line = bgx.line(line); } else if (!bare) svg += oldBg();
        const paths = pathsOf(base, pr, w, h, key), zones = [];
        const away = pr.away && pr.away.size ? pr.away : null; // 🔍 les zones mises en vignette (Corse, îles, territoires éloignés) : pas sur la grande carte
        base.zones.forEach((z, i) => { if (!paths[i] || (z.outre && !pr.allOutre) || (away && away.has(z))) return; const f = fillOf(z); zones.push({z, d: paths[i], f}); });
        // les zones sans chiffre d'abord, en un seul tracé ; puis chaque zone avec sa couleur et sa bulle
        const plain = bare ? '' : zones.filter(x => !x.f.title).map(x => x.d).join('');
        if (plain) svg += `<path d="${plain}" fill="${bgx && bgx.plainFill !== undefined ? bgx.plainFill : zones.find(x => !x.f.title)?.f.fill || '#e8e8e8'}" stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"/>`;
        // le trait est porté par le groupe (35 000 communes : des mégaoctets de moins à lire pour le navigateur)
        const titled = zones.filter(x => x.f.title);
        // ▦ motifs au lieu des couleurs (⚙️ Personnaliser, impression en noir et blanc) : une couleur → un motif (la légende suit : patternize)
        // 🔍 une vignette (pr.pat) reprend les motifs de la grande carte ; la grande carte les fait pour toutes ses zones, vignettes comprises (pr.patAll)
        const pat = pr.pat !== undefined ? pr.pat : o.patterns && (titled.length || pr.patAll?.length) ? patternsFor(pr.patAll?.length ? pr.patAll : titled.map(x => x.f), uid) : null; if (pat && pr.pat === undefined) svg += pat.defs;
        const fillZ = f => { const id = pat && pat.map.get(String(f.fill).toLowerCase()); return id ? `url(#${id})` : f.fill; };
        if (titled.length) svg += `<g stroke="${pat ? '#222' : line}" stroke-width="${lw}" stroke-linejoin="round">${titled.map(x => `<path class="dgm-z" d="${x.d}" fill="${fillZ(x.f)}"><title>${esc(x.f.title)}</title></path>`).join('')}</g>`;
        if (rim && !bare) svg += `<path d="${rim}" fill="none" stroke="#8a96a3" stroke-width=".8" data-map-rim="1"/>`;
        if (base.lines?.length && o.parentLines !== false) { const ab = pr.awayBoxes || [], d = linesPath(base, pr, w, h, key, !!pr.allOutre, ab.length ? ln => !ab.some(q => ln.bbox[0] >= q[0] - .01 && ln.bbox[2] <= q[2] + .01 && ln.bbox[1] >= q[1] - .01 && ln.bbox[3] <= q[3] + .01) : null); if (d) svg += `<path d="${d}" fill="none" stroke="${color(cqb('parent').c || o.parentC, base.communes ? PARENT_LINE : '#111111')}" stroke-opacity="${base.communes && !o.parentC && !(num(o.parentW) > 0) ? .7 : 1}" stroke-width="${r2(cqw('parent', num(o.parentW) > 0 ? clamp(num(o.parentW), .2, 8) * Math.sqrt(Math.min(1, w / 900)) : clamp((base.communes ? lw * 4 : 1.7) * Math.sqrt(Math.min(1, w / 900)), .4, 3)))}" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`; }
        if (cadres && !bare) svg += `<path d="${cadres}" fill="none" stroke="#8a96a3" stroke-width=".8" data-map-cadres="1"/>`;
        if (!bare && ext.villesCarte) { try { svg += ext.villesCarte.overlayDiagram(o, pr, w, h, active0(o) ? {
            terre: (x, y) => { try { const q = pr.inv?.(x, y); return !!(q && isF(q[0]) && isF(q[1]) && zoneAtPoint(base, q[0], q[1])); } catch (_) { return false; } }, // les étiquettes au bout d'un trait vont là où la carte est vide
            valeur: (lo, la) => { try { const z = zoneAtPoint(base, lo, la), f = z && fillOf(z); return f && isF(f.v) ? fmt(f.v) + (o.unit ? '\u00a0' + String(o.unit).slice(0, 30) : '') : ''; } catch (_) { return ''; } }} : null); } catch (e) { console.error(e); } } // 🏙 Villes affichées (heritage-villes-carte.js : o.mapCities)
        if (!bare && ext.carteOutils) { try { svg += ext.carteOutils.overlay(o, pr, w, h, uid); } catch (e) { console.error(e); } } // 🧰 Tissot, vraie taille, jour et nuit, même latitude (heritage-carte-outils.js)
        if (pr.south && !bare) svg += compassRose(w, h); // ⬇ Sud en haut : la rose des vents montre où est le nord (en bas)
        svg += '</g>';
        return {svg, zones, pat};
    }
    /** 🧭 la rose des vents d'une carte « Sud en haut » : la flèche rouge et le « N » vers le nord (en bas) ; le texte reste droit */
    function compassRose(w, h) {
        const r = clamp(Math.min(w, h) * .035, 11, 22), x = w - r - 10, y = r + 10;
        return `<g data-map-compass="sud" aria-hidden="true"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="1.5"/>`
            + `<path d="M${r1(x)} ${r1(y + r * .72)}L${r1(x + r * .34)} ${r1(y - r * .2)}L${r1(x)} ${r1(y)}L${r1(x - r * .34)} ${r1(y - r * .2)}Z" fill="#c62828"/>`
            + `<text x="${r1(x)}" y="${r1(y - r * .42)}" font-size="${r1(r * .62)}" font-weight="700" text-anchor="middle" dominant-baseline="middle" fill="#111">N</text></g>`;
    }
    /** les limites des départements (provinces, cantons), par-dessus les communes */
    function linesPath(base, pr, w, h, key, outre, filter = null) {
        const k = `${base.id}|L|${key}|${outre ? 1 : 0}`; let d = filter ? null : pathMem.get(k); if (d !== undefined && d !== null) return d;
        const v = pr.view, mx = (v[2] - v[0]) * .05, my = (v[3] - v[1]) * .05, brk = !!pr.cut, jump = Math.max(w, h) * .55; d = '';
        for (const ln of base.lines) {
            if ((ln.outre && !outre) || ln.bbox[2] < v[0] - mx || ln.bbox[0] > v[2] + mx || ln.bbox[3] < v[1] - my || ln.bbox[1] > v[3] + my || (filter && !filter(ln))) continue;
            const a = ln.a; let s = '', n = 0, lx = NaN, ly = NaN;
            if (pr.cutLine) { for (const b of pr.cutLine(a)) { let t = ''; for (let i = 0; i + 1 < b.length; i += 2) t += (i ? 'L' : 'M') + mround(b[i] * 10) / 10 + ' ' + mround(b[i + 1] * 10) / 10; d += t; } continue; } // ✨ coupé aux interruptions (d3)
            for (let i = 0; i < a.length; i += 2) { pr.q(a[i], a[i + 1]); const x = PQ[0], y = PQ[1];
                if (brk && (!isF(x) || !isF(y) || (n && mabs(x - lx) > jump))) { if (n > 1) d += s; s = ''; n = 0; if (!isF(x) || !isF(y)) continue; } // 🧭 face cachée, ligne opposée au centre : le trait reprend plus loin
                if (!isF(x) || !isF(y)) continue; if (n && mabs(x - lx) < .5 && mabs(y - ly) < .5 && i < a.length - 2) continue; s += (n ? 'L' : 'M') + mround(x * 10) / 10 + ' ' + mround(y * 10) / 10; n++; lx = x; ly = y; }
            if (n > 1) d += s;
        }
        if (!filter) { pathMem.set(k, d); if (pathMem.size > 16) pathMem.delete(pathMem.keys().next().value); }
        return d;
    }
    /* ═════════ 🔍 Zooms et îles : les vignettes de la carte colorée ═════════
     * o.zooms = [{t, b: [ouest, sud, est, nord], k?, size: ''|s|m|l|xl, sw?: largeur du cadre (0,06 à 0,9 de la carte), pos: ''|tl|tr|bl|br|free,
     *   at: [x, y] (0 à 1), link, box, hide?}] : les vignettes zoomées (absent : comme avant, « Paris et petite couronne » ou o.idf) ;
     *   sw : un cadre « sur mesure » (glissé, agrandi à la poignée) : sa taille ne bouge plus, quelle que soit sa place ; hide : masqué pour un temps ;
     * o.isles = {hide: [clés], only, pos: ''|left|right|bottom|free, size, order: [clés], at: {clé: [x, y]}, corse: ''|inset} : les îles et
     *   territoires éloignés (outre-mer ; pour un autre pays, ses zones hors de son cadrage : Alaska, Hawaï, Canaries, Açores, Madère…) ;
     *   o.insets === false : tout à sa place, sans vignette.
     * Chaque vignette a le fond de la grande carte (drawBase : mer et terres, couleur, dégradé, papier, nuit, tuiles, quadrillage, filtre,
     * opacité) ; son cadre, son titre et ses traits suivent ce fond (ext.diagramFondCarte.chrome). Réglé dans ⚙️ Personnaliser → 🔍 Zooms et îles. */
    const ZOOM_PRESETS = [['pc', 'Paris et petite couronne', [2.06, 48.66, 2.64, 49.02]], ['idf', 'Île-de-France', [1.42, 48.1, 3.58, 49.26]], ['lyon', 'Lyon et sa métropole', [4.68, 45.6, 5.08, 45.94]],
        ['marseille', 'Marseille', [5.17, 43.16, 5.62, 43.44]], ['lille', 'Lille et sa métropole', [2.82, 50.5, 3.3, 50.8]], ['toulouse', 'Toulouse', [1.24, 43.48, 1.6, 43.72]], ['bordeaux', SENS('Bordeaux', 'bordeaux'), [-0.78, 44.72, -0.4, 45]],
        ['nantes', 'Nantes', [-1.76, 47.1, -1.38, 47.34]], ['strasbourg', 'Strasbourg', [7.6, 48.45, 7.9, 48.7]], ['nice', 'Nice', [7.1, 43.62, 7.4, 43.82]]];
    const IDF = {pc: ZOOM_PRESETS[0], idf: ZOOM_PRESETS[1]};
    const idfOf = o => { const l = levelOf(o)[0], v = o.idf ?? (l === 'reg' ? 'none' : 'pc'); return mapOf(o) === 'fr' && IDF[v] ? v : ''; };
    const ZOOM_SIZES = {s: .18, m: .24, l: .32, xl: .42}, ZPOS = ['', 'tl', 'tr', 'bl', 'br', 'free'], IPOS = ['', 'left', 'right', 'bottom', 'free'], KEY_RX = /^[\w.-]{1,24}$/;
    const r4 = v => Math.round(v * 1e4) / 1e4;
    const fracOk = a => Array.isArray(a) && a.length === 2 && a.every(v => v !== null && v !== '' && isF(Number(v))) ? [r4(clamp(Number(a[0]), 0, 1)), r4(clamp(Number(a[1]), 0, 1))] : null;
    const boxOk = b => { if (!Array.isArray(b) || b.length !== 4) return null; const q = b.map(Number); return q.every(isF) && q[2] > q[0] && q[3] > q[1] && q[2] - q[0] <= 90 && q[3] - q[1] <= 60 && q[0] >= -540 && q[2] <= 540 && q[1] >= -85 && q[3] <= 85 ? q : null; };
    const swOk = v => { const n = Number(v); return v !== null && v !== '' && isF(n) && n > 0 ? r4(clamp(n, .06, .9)) : 0; }; // la largeur d'un cadre sur mesure (fraction de la carte)
    /** les zooms de la carte, bornés (un diagramme importé ne peut rien glisser d'autre) */
    function zoomsOf(o) {
        if (Array.isArray(o.zooms)) return o.zooms.slice(0, 8).map(z => { const b = z && typeof z === 'object' && boxOk(z.b); if (!b) return null;
            return {t: String(z.t ?? '').slice(0, 60), b, k: typeof z.k === 'string' && KEY_RX.test(z.k) ? z.k : '', size: ZOOM_SIZES[z.size] ? z.size : '', sw: swOk(z.sw), pos: ZPOS.includes(z.pos) ? z.pos : '', at: fracOk(z.at), link: z.link !== false, box: z.box !== false, hide: z.hide === true}; }).filter(Boolean);
        const k = idfOf(o); return k ? [{t: '', b: IDF[k][2].slice(), k, size: '', sw: 0, pos: '', at: null, link: true, box: true, hide: false}] : [];
    }
    const zoomTitle = z => z.t || i18n(ZOOM_PRESETS.find(p => p[0] === z.k)?.[1] || 'Zoom');
    /** un zoom tel qu'il est gardé dans le diagramme (les valeurs par défaut ne sont pas écrites) */
    const zoomStore = z => { const s = {t: z.t, b: z.b.map(r4)}; if (z.k) s.k = z.k; if (z.size) s.size = z.size; if (z.sw) s.sw = z.sw; if (z.pos) s.pos = z.pos; if (z.at) s.at = z.at; if (!z.link) s.link = false; if (!z.box) s.box = false; if (z.hide) s.hide = true; return s; };
    /** le réglage des îles, borné */
    function islesCfg(o) {
        const I = o.isles && typeof o.isles === 'object' && !Array.isArray(o.isles) ? o.isles : {}, keys = a => Array.isArray(a) ? a.filter(k => typeof k === 'string' && KEY_RX.test(k)).slice(0, 40) : [];
        const at = {}; if (I.at && typeof I.at === 'object') Object.entries(I.at).slice(0, 40).forEach(([k, v]) => { const f = fracOk(v); if (f && KEY_RX.test(k)) at[k] = f; });
        const sz = Number(I.size);
        return {hide: new Set(keys(I.hide)), only: I.only === true, pos: IPOS.includes(I.pos) ? I.pos : '', size: isF(sz) && sz > 0 ? clamp(sz, .5, 2.5) : 1, order: keys(I.order), at, corse: I.corse === 'inset' ? 'inset' : ''};
    }
    /** les îles en vignettes : la France entière (ou le pays entier), pas dans une carte en couches, pas décochées */
    const islesOn = o => !okFrame(o.__frame) && !o.frame && !!MAPS[mapOf(o)].insets && o.insets !== false;
    const CORSE = [8.3, 41.3, 9.7, 43.1];
    const boxOf = zs => zs.reduce((b, z) => [Math.min(b[0], z.bbox[0]), Math.min(b[1], z.bbox[1]), Math.max(b[2], z.bbox[2]), Math.max(b[3], z.bbox[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    /** une boîte qui passe la ligne de changement de date (Alaska, îles du Pacifique) : les longitudes est ramenées à l'ouest */
    function wrapBox(zs) {
        const b = boxOf(zs); if (b[2] - b[0] <= 180) return b;
        let x0 = Infinity, x1 = -Infinity; zs.forEach(z => z.polys.forEach(p => p.forEach(r => { for (let i = 0; i < r.length; i += 2) { const x = r[i] > 0 ? r[i] - 360 : r[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; } })));
        return isF(x0) && x1 - x0 < 300 ? [x0, b[1], x1, b[3]] : b;
    }
    /** la boîte d'une vignette d'îles : les morceaux qui comptent (pas les îlots perdus loin : îles du nord-ouest d'Hawaï, bout des Aléoutiennes) */
    function isleBox(zs) {
        const P = []; zs.forEach(z => z.polys.forEach(p => { const r = p[0]; if (!r || r.length < 6) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
            for (let i = 0; i < r.length; i += 2) { const x = r[i], y = r[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 < 180) P.push([x0, y0, x1, y1]); }));
        if (!P.length) return wrapBox(zs);
        const area = q => Math.max(1e-6, (q[2] - q[0]) * (q[3] - q[1])), big = P.reduce((a, q) => (area(q) > area(a) ? q : a)), A = area(big), cx = (big[0] + big[2]) / 2;
        return P.filter(q => area(q) >= A * .004).map(q => { const d = (q[0] + q[2]) / 2 - cx > 180 ? -360 : cx - (q[0] + q[2]) / 2 > 180 ? 360 : 0; return [q[0] + d, q[1], q[2] + d, q[3]]; })
            .reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    }
    const ISLE_NAMES = {'ES-GC': 'Îles Canaries', 'ES-TF': 'Îles Canaries'}; // des zones voisines regroupées : leur nom commun
    // les comtés des États-Unis (niveau « Comtés ») : le nom de leur État ou territoire éloigné
    const PARENT_NAMES = {'US-AK': 'Alaska', 'US-HI': 'Hawaï', 'US-PR': 'Porto Rico', 'US-AS': 'Samoa américaines', 'US-GU': 'Guam', 'US-MP': 'Îles Mariannes du Nord', 'US-VI': 'Îles Vierges des États-Unis'};
    /** les îles et territoires éloignés de ce fond : [{k, name, zs, bbox}] (France : l'outre-mer, et la Corse si on la veut en vignette ;
     *  un autre pays : ses zones hors de son cadrage, voisines regroupées) ; dans l'ordre choisi */
    function islandGroups(o, base) {
        const map = mapOf(o), I = islesCfg(o); let out = [];
        if (map === 'fr') {
            const groups = new Map(), byName = new Map(Object.entries(DOM).map(([c, n]) => [fold(n), c]));
            base.zones.forEach(z => { if (!z.outre) return; let k = String(base.communes || base.byParent ? z.parent : z.id); if (!DOM[k]) k = byName.get(fold(z.name)) || k; const g = groups.get(k); if (g) g.push(z); else groups.set(k, [z]); });
            out = [...groups].sort((a, b) => a[0].localeCompare(b[0], 'fr', {numeric: true})).map(([k, zs]) => ({k: KEY_RX.test(k) ? k : 'z' + zs[0].i, name: DOM[k] || zs[0].name, zs, bbox: isleBox(zs)}));
            if (I.corse === 'inset') { const zs = base.zones.filter(z => !z.outre && z.label[0] >= CORSE[0] && z.label[0] <= CORSE[2] && z.label[1] >= CORSE[1] && z.label[1] <= CORSE[3]); if (zs.length) out.unshift({k: 'corse', name: 'Corse', zs, bbox: boxOf(zs), corse: true}); }
        } else if (map === 'pays') {
            const v = paysView(o); if (!v) return [];
            // les zones hors du cadrage, d'abord par zone mère (les comtés de l'Alaska ensemble), puis voisines regroupées (Canaries)
            const byP = levelOf(o)[0] === 'cty', buckets = new Map(); base.zones.filter(z => z.bbox[3] < v[1] || z.bbox[1] > v[3] || z.bbox[2] < v[0] || z.bbox[0] > v[2]).forEach(z => { const k = byP && z.parent ? 'p' + z.parent : 'z' + z.i; const q = buckets.get(k); if (q) q.push(z); else buckets.set(k, [z]); });
            buckets.forEach(zs => {
                const b = wrapBox(zs), g = out.find(G => b[0] < G.bbox[2] + 1.5 && b[2] > G.bbox[0] - 1.5 && b[1] < G.bbox[3] + 1.5 && b[3] > G.bbox[1] - 1.5);
                const named = zs.length > 1 ? PARENT_NAMES[zs[0].parent] || zs[0].parent : zs[0].name;
                if (g) { g.zs.push(...zs); g.bbox = [Math.min(g.bbox[0], b[0]), Math.min(g.bbox[1], b[1]), Math.max(g.bbox[2], b[2]), Math.max(g.bbox[3], b[3])]; g.names.push(named); g.name = ISLE_NAMES[g.k] || g.names.join(' · '); }
                else { const id = zs.length > 1 ? zs[0].parent : zs[0].id; out.push({k: KEY_RX.test(id) ? id : 'z' + zs[0].i, name: named, names: [named], zs: [...zs], bbox: b}); }
            });
            out.forEach(G => { G.bbox = isleBox(G.zs); });
            if (out.length > 12) return []; // un pays aux mille îles : pas de vignettes
        }
        if (I.order.length) { const rank = k => { const i = I.order.indexOf(k); return i < 0 ? 999 : i; }; out.sort((a, b) => rank(a.k) - rank(b.k)); }
        return out;
    }
    const CHROME0 = {panel: '#ffffff', text: '#333333', stroke: '#3a3f45', soft: '#9aa3ad', link: '#3a3f45', halo: '#ffffff', muted: '#555555'};
    /** les couleurs du cadre, du titre et des traits des vignettes, accordées au fond choisi (nuit, papier, couleur…) */
    const chromeOf = o => { try { return ext.diagramFondCarte?.chrome?.(o) || CHROME0; } catch (_) { return CHROME0; } };
    /** où vont les vignettes des îles : 2 colonnes en bas à gauche (comme avant), une colonne à gauche ou à droite, une rangée en bas, ou à la main */
    function placeIsles(list, I, w, h, wide) {
        const s = Math.max(24, Math.min((wide ? Math.min(w * .15, h * .22, 160) : Math.min(w * .1, h * .12, 120)) * I.size, w * .42, h * .45, 260)), gap = Math.max(3, s * .08), fsz = clamp(s / 8, 7, 12), cell = s + gap, n = list.length;
        return list.map((G, i) => {
            let x, y;
            if (I.pos === 'left' || I.pos === 'right') { const per = Math.max(1, Math.floor((h + gap) / cell)), col = Math.floor(i / per), row = i % per, nr = Math.min(per, n - col * per); y = h - (nr - row) * cell + gap; x = I.pos === 'left' ? col * cell : w - s - col * cell; }
            else if (I.pos === 'bottom') { const per = Math.max(1, Math.floor((w * .92 + gap) / cell)), row = Math.floor(i / per), col = i % per; x = col * cell; y = h - (Math.ceil(n / per) - row) * cell + gap; }
            else { const cols = 2, rowsN = Math.ceil(n / cols); x = (i % cols) * cell; y = h - (rowsN - Math.floor(i / cols)) * (cell + fsz) + gap; }
            if (I.pos === 'free' && I.at[G.k]) { x = I.at[G.k][0] * w; y = I.at[G.k][1] * h; }
            return {G, x: clamp(x, 0, Math.max(0, w - s)), y: clamp(y, 0, Math.max(0, h - s)), s, fsz};
        });
    }
    /** « automatique » : la première place où les vignettes ne cachent pas le pays (2 colonnes en bas à gauche comme avant, puis une rangée en bas, la gauche, la droite, et plus petites) ; sinon celle qui en cache le moins */
    function libreIsles(list, I, w, h, wide, base, pr) {
        if (!wide || I.pos || !list.length || !pr?.inv) return I; const loin = new Set(list.flatMap(G => G.zs)), ici = base.zones.filter(z => !loin.has(z) && !(pr.away && pr.away.has(z)));
        const part = q => { let n = 0, k = 0; placeIsles(list, q, w, h, wide).forEach(({x, y, s}) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { k++; const p = pr.inv(x + s * (i + .5) / 5, y + s * (j + .5) / 5); if (p && isF(p[0]) && isF(p[1]) && ici.some(z => inZone(z, p[0], p[1]))) n++; } }); return n / Math.max(1, k); };
        let best = I, bas = Infinity; for (const f of [1, .8, .62]) for (const pos of ['', 'bottom', 'left', 'right']) { const q = {...I, pos, size: I.size * f}, c = part(q); if (c <= .01) return q; if (c < bas - .005) { bas = c; best = q; } } return best;
    }
    /** les vignettes des îles : chacune avec le fond de la carte (drawBase), un titre et un cadre accordés au fond */
    function isleInsets(spec, base, ctx, groups, w, h, fillOf, byZone, uid, pat = null, pr0 = null) {
        const o = spec.o || {}, I = islesCfg(o), th = chromeOf(o), out = {svg: '', boxes: [], geo: []};
        const list = groups.filter(G => !I.hide.has(G.k) && (!I.only || G.zs.some(z => byZone.get(z)?.has)));
        placeIsles(list, libreIsles(list, I, w, h, mapOf(o) === 'pays', base, pr0), w, h, mapOf(o) === 'pays').forEach(({G, x, y, s, fsz}, i) => {
            const cap = fsz * 1.45, mh = Math.max(10, s - cap), b = G.bbox, mx = Math.max(.05, (b[2] - b[0]) * .06), my = Math.max(.05, (b[3] - b[1]) * .06);
            const ipr = fitProj('laea', [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my], s, mh, false); ipr.allOutre = true; ipr.pat = pat;
            const B = drawBase(spec, base, ctx, ipr, s, mh, fillOf, `${uid}k${i}`);
            const nf = Math.max(5, Math.min(fsz, (s - 6) / Math.max(1, textW(G.name, 1)))); // le nom tient dans son cadre (rien de collé au voisin)
            out.svg += `<g data-geo-isle="${esc(G.k)}" data-x="${r1(x)}" data-y="${r1(y)}" transform="translate(${r1(x)} ${r1(y)})"><rect width="${r1(s)}" height="${r1(s)}" rx="3" fill="${th.panel}"/><g transform="translate(0 ${r1(cap)})">${B.svg}</g>`
                + `<rect width="${r1(s)}" height="${r1(s)}" rx="3" fill="none" stroke="${th.soft}" stroke-width=".8"/>${T(s / 2, cap * .55, G.name, {anchor: 'middle', size: nf, fill: th.text})}</g>`;
            out.boxes.push([x, y, s, s]); out.geo.push({x, y: y + cap, w: s, h: mh, pr: ipr});
        });
        return out;
    }
    /** les vignettes zoomées : dans un coin libre (le plus grand possible), dans le coin choisi, là où on l'a glissée, ou sous la carte */
    function zoomInsets(spec, base, ctx, pr, w, h, fillOf, avoid, lf, byZone, uid) {
        const o = spec.o || {}, Z = zoomsOf(o); if (!Z.length) return [];
        const th = chromeOf(o), v = pr.view, out = [], m = 6, rects = avoid.map(([ax, ay, aw, ah]) => [ax - 3, ay - 3, ax + aw + 3, ay + ah + 3]);
        // un coin libre : qui ne cache (presque) rien du pays, ni les autres vignettes, ni la zone agrandie
        const land = base.parentBase && loaded(base.parentBase) || base, mainland = land.zones.filter(z => !z.outre);
        const covered = (x, y, S, H) => { let n = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const [lo, la] = pr.inv(x + S * (i + .5) / 7, y + H * (j + .5) / 7); if (mainland.some(z => inZone(z, lo, la))) n++; } return n / 49; };
        const hits = (x, y, S, H) => rects.filter(r => !(x + S < r[0] || x > r[2] || y + H < r[1] || y > r[3]));
        let belowY = 0;
        Z.forEach((Zm, zi) => {
            if (Zm.hide) return; // 👁 masqué pour un temps (comme un calque) : il reste dans la liste
            const T0 = Zm.b, cx0 = (T0[0] + T0[2]) / 2, cy0 = (T0[1] + T0[3]) / 2;
            if (!(v[0] < cx0 && v[2] > cx0 && v[1] < cy0 && v[3] > cy0)) return; // le cadrage ne montre pas l'endroit zoomé
            const a = pr.p(T0[0], T0[1]), b = pr.p(T0[2], T0[3]); if (![...a, ...b].every(isF)) return;
            const tx0 = Math.min(a[0], b[0]), tx1 = Math.max(a[0], b[0]), ty0 = Math.min(a[1], b[1]), ty1 = Math.max(a[1], b[1]), big = Math.max(1, tx1 - tx0, ty1 - ty0);
            const tgt = [tx0 - 4, ty0 - 4, tx1 + 4, ty1 + 4], onTgt = (x, y, S, H) => !(x + S < tgt[0] || x > tgt[2] || y + H < tgt[1] || y > tgt[3]);
            const sized = S => { const cap = clamp(S / 13, 8, 12), ipr = fitProj('laea', T0, S, S * (Zm.sw ? 1.6 : 1.2), true); return {S, cap, ipr, ih: ipr.h, H: ipr.h + cap * 1.7}; };
            const fixed = ZOOM_SIZES[Zm.size];
            // 🐛 un cadre sur mesure (sw) garde SA taille : avant, une vignette « automatique » glissée prenait la plus grande taille possible
            const sizes = Zm.sw ? [clamp(Zm.sw * w, 40, w)] : fixed ? [Math.max(60, Math.min(w * fixed, h * fixed * 1.4, 480))] : [.27, .24, .21, .18, .15].map(f => Math.min(w * f, h * f * 1.1, 260)).filter(S => S >= 80);
            if (!Zm.sw && (fixed ? sizes[0] / big < 1.2 : Math.min(w * .27, 260) / big < 1.8)) return; // déjà assez grand sur la carte (on zoome dessus)
            const corner = (c, z) => ({tl: [m, m], tr: [w - z.S - m, m], br: [w - z.S - m, h - z.H - m - 14], bl: [m, h - z.H - m]})[c];
            let pick = null;
            if (Zm.pos === 'free' && Zm.at && sizes.length) { const z = sized(sizes[0]); pick = {...z, x: clamp(Zm.at[0] * w, 0, Math.max(0, w - z.S)), y: clamp(Zm.at[1] * h, 0, Math.max(0, h - z.H))}; }
            else if (Zm.pos && Zm.pos !== 'free' && sizes.length) { // le coin choisi : s'il est pris, la vignette se pousse (vers le bas en haut, vers le haut en bas)
                const z = sized(sizes[0]); let [x, y] = corner(Zm.pos, z);
                for (let k = 0; k < 6; k++) { const r = hits(x, y, z.S, z.H); if (!r.length) break; y = Zm.pos[0] === 't' ? Math.max(...r.map(q => q[3])) + 4 : Math.min(...r.map(q => q[1])) - z.H - 4; }
                pick = {...z, x, y: clamp(y, 0, Math.max(0, h - z.H))};
            } else {
                for (const S of sizes) { const z = sized(S); for (const c of ['tl', 'tr', 'br', 'bl']) { const [x, y] = corner(c, z); if (hits(x, y, S, z.H).length || onTgt(x, y, S, z.H)) continue; if (covered(x, y, S, z.H) <= .02) { pick = {...z, x, y}; break; } } if (pick) break; }
            }
            // aucun coin libre (téléphone, carte serrée) : la vignette se met sous la carte, en entier
            if (!pick) { const z = sized(Zm.sw ? Math.min(sizes[0], w - 8) : clamp(w * .62, 150, 260)); if (z.S > w - 8) return; pick = {...z, x: (w - z.S) / 2, y: h + 8 + belowY, below: true}; belowY += z.H + 8; }
            const {x: x0, y: y0, S, cap, ipr, ih, H} = pick; rects.push([x0 - 3, y0 - 3, x0 + S + 3, y0 + H + 3]);
            ipr.allOutre = false; ipr.pat = pr.pat ?? null;
            const B = drawBase(spec, base, ctx, ipr, S, ih, fillOf, `${uid}z${zi}`);
            // étiquettes de la vignette : le nom s'il tient, sinon le numéro (75, 92…), avec le chiffre
            let labs = ''; const placed = [], ilf = clamp(lf * .9, 7, 13), lab = o.labels || 'auto';
            if (lab !== 'none') B.zones.map(x => { const [lx, ly] = ipr.p(x.z.label[0], x.z.label[1]), p0 = ipr.p(x.z.bbox[0], x.z.bbox[1]), p1 = ipr.p(x.z.bbox[2], x.z.bbox[3]); return {z: x.z, f: x.f, lx, ly, area: Math.abs((p1[0] - p0[0]) * (p1[1] - p0[1]))}; })
                .filter(x => x.lx > 2 && x.lx < S - 2 && x.ly > 2 && x.ly < ih - 2 && (!base.communes || lab !== 'auto' || byZone.get(x.z)?.has)).sort((p, q) => q.area - p.area).slice(0, 120).forEach(x => {
                    const e = byZone.get(x.z), fit = t => textW(t, ilf) <= Math.sqrt(x.area) * 1.15;
                    const nm = lab === 'value' ? '' : fit(x.z.name) || lab !== 'auto' ? x.z.name : !base.communes && x.z.id && fit(x.z.id) ? x.z.id : ''; // 75, 92… (pas les codes INSEE)
                    const lines = [nm, (lab === 'value' || lab === 'both' || lab === 'auto') && e?.has ? fmt(e.v) : ''].filter(Boolean); if (!lines.length) return;
                    const tw = Math.max(...lines.map(t => textW(t, ilf))), tht = lines.length * ilf * 1.15, box = [x.lx - tw / 2 - 1, x.ly - tht / 2, x.lx + tw / 2 + 1, x.ly + tht / 2];
                    if (box[0] < 0 || box[2] > S || placed.some(q => !(box[2] < q[0] || box[0] > q[2] || box[3] < q[1] || box[1] > q[3]))) return; placed.push(box);
                    const fc = contrast(x.f.fill), halo = fc === '#ffffff' ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.7)';
                    lines.forEach((t, i) => { labs += T(x.lx, x.ly - tht / 2 + ilf * .58 + i * ilf * 1.15, t, {anchor: 'middle', size: i ? ilf * .92 : ilf, weight: i ? 400 : 600, fill: fc, halo}); });
                });
            const cxp = (tx0 + tx1) / 2, cyp = (ty0 + ty1) / 2, ex = x0 + S / 2 < cxp ? x0 + S : x0, ey = y0 + H / 2 < cyp ? y0 + H : y0, lc = th.link;
            // le cadre de la zone et le trait : un liseré de l'autre couleur dessous, lisibles sur la terre comme sur la mer (fond clair ou nuit)
            const rc = `x="${r1(tx0)}" y="${r1(ty0)}" width="${r1(Math.max(2, tx1 - tx0))}" height="${r1(Math.max(2, ty1 - ty0))}" fill="none" rx="1.5" pointer-events="none"`, ln = `x1="${r1(ex)}" y1="${r1(ey)}" x2="${r1(ex === x0 ? tx0 : tx1)}" y2="${r1(ey === y0 ? ty0 : ty1)}" pointer-events="none"`;
            const mark = (Zm.box ? `<rect ${rc} stroke="${th.halo}" stroke-width="2.6" stroke-opacity=".7"/><rect data-geo-zoombox="${zi}" ${rc} stroke="${lc}" stroke-width=".9"/>` : '')
                + (Zm.link && !pick.below ? `<line ${ln} stroke="${th.halo}" stroke-width="2.2" stroke-opacity=".55"/><line data-geo-zoomlink="${zi}" ${ln} stroke="${lc}" stroke-width=".8" stroke-opacity=".9"/>` : '');
            const title = zoomTitle(Zm), tf = Math.max(6, Math.min(cap, (S - 8) / Math.max(1, textW(title, 1)))), tag = Zm.k === 'pc' || Zm.k === 'idf' ? 'idf' : 'zoom';
            const ins = `<g data-geo-inset="${tag}" data-geo-zoom="${zi}" data-x="${r1(x0)}" data-y="${r1(y0)}" transform="translate(${r1(x0)} ${r1(y0)})"><rect width="${r1(S)}" height="${r1(H)}" rx="4" fill="${th.panel}"/>`
                + `<g transform="translate(0 ${r1(cap * 1.7)})">${B.svg}${labs}</g><rect width="${r1(S)}" height="${r1(H)}" rx="4" fill="none" stroke="${th.stroke}" stroke-width="1"/>${T(S / 2, cap * .95, title, {anchor: 'middle', size: tf, weight: 600, fill: th.text})}</g>`;
            const markG = mark && o.cq ? `<g data-geo-zoommark="${zi}">${mark}</g>` : mark; // 🗂 calques : le cadre et le trait suivent leur zoom (masquer, ordre)
            out.push({svg: pick.below ? ins : markG + ins, mark: pick.below ? markG : '', below: !!pick.below, belowH: pick.below ? y0 - h + H + 4 : 0, box: [x0, y0, S, H], geo: {x: x0, y: y0 + cap * 1.7, w: S, h: ih, pr: ipr}});
        });
        return out;
    }

    /* ═════════ ▦ Motifs au lieu des couleurs (noir et blanc) ═════════
     * Chaque couleur de zone → un motif (points, hachures, quadrillage), plus serré quand le chiffre est plus grand (moyenne des
     * zones de cette couleur ; sinon, plus foncé = plus serré) ; zones sans chiffre : un pointillé très léger ; au plus 9 motifs. */
    const PAT_KINDS = ['dots', 'diag', 'horiz', 'diag2', 'cross', 'vert', 'bigdots', 'diag', 'cross'];
    const lumOf = c => { const [r, g, b] = rgb(c); return (r * 299 + g * 587 + b * 114) / 1000; };
    function patternOf(id, bin, nb, hex, none) {
        const head = (s, rot = 0) => `<pattern id="${id}" data-pat-for="${hex}" data-pat-level="${none ? 'none' : bin}" patternUnits="userSpaceOnUse" width="${s}" height="${s}"${rot ? ` patternTransform="rotate(${rot})"` : ''}><rect width="${s}" height="${s}" fill="#fff"/>`;
        if (none) return head(6) + '<circle cx="3" cy="3" r=".5" fill="#aaa"/></pattern>';
        const d = nb > 1 ? bin / (nb - 1) : .5, s = r2(9 - 5.6 * d), sw = r2(.65 + 1.05 * d), kind = nb > 2 && bin === nb - 1 ? 'cross' : PAT_KINDS[bin % PAT_KINDS.length], m = r2(s / 2);
        const ln = `<line x1="${m}" y1="0" x2="${m}" y2="${s}" stroke="#222" stroke-width="${sw}"/>`;
        if (kind === 'dots' || kind === 'bigdots') return head(s) + `<circle cx="${m}" cy="${m}" r="${r2(sw * (kind === 'bigdots' ? 1.5 : 1.1))}" fill="#222"/></pattern>`;
        if (kind === 'cross') return head(s, 45) + ln + `<line x1="0" y1="${m}" x2="${s}" y2="${m}" stroke="#222" stroke-width="${sw}"/></pattern>`;
        return head(s, {diag: 45, diag2: -45, horiz: 90, vert: 0}[kind]) + ln + '</pattern>';
    }
    /** les motifs des zones : fills = [{fill, v}] → {defs, map: couleur → id} (null s'il n'y a pas de couleur à remplacer) */
    function patternsFor(fills, uid) {
        const by = new Map();
        fills.forEach(f => { const c = hex6(f.fill).toLowerCase(); if (!c) return; const e = by.get(c) || {c, sum: 0, n: 0}; if (isF(f.v)) { e.sum += f.v; e.n++; } by.set(c, e); });
        if (!by.size) return null;
        const list = [...by.values()], withV = list.some(e => e.n), none = withV ? list.filter(e => !e.n) : [], ranked = withV ? list.filter(e => e.n).sort((a, b) => a.sum / a.n - b.sum / b.n) : list.sort((a, b) => lumOf(b.c) - lumOf(a.c));
        const nb = Math.min(9, ranked.length), map = new Map(); let defs = '';
        ranked.forEach((e, i) => { const bin = ranked.length > 9 ? Math.floor(i * 9 / ranked.length) : i, id = `${uid}pt${bin}`; if (!defs.includes(`id="${id}"`)) defs += patternOf(id, bin, nb, e.c, false); map.set(e.c, id); });
        none.forEach((e, i) => { const id = `${uid}pn${i}`; defs += patternOf(id, 0, 1, e.c, true); map.set(e.c, id); });
        return {defs: `<defs>${defs}</defs>`, map};
    }
    /** les mêmes motifs ailleurs (légende, encarts) : dans target, les rectangles et tracés d'une couleur qui a un motif dans source */
    function patternize(target, source = target) {
        const map = new Map(); for (const m of String(source).matchAll(/<pattern id="([^"]+)" data-pat-for="(#[0-9a-f]{6})"/g)) if (!map.has(m[2])) map.set(m[2], m[1]);
        if (!map.size) return target;
        // un attribut écrit deux fois rendrait l'image illisible une fois enregistrée : le trait du motif remplace celui écrit après « fill »
        return String(target).replace(/<(rect|path|circle)\b([^>]*?)\sfill="(#[0-9a-fA-F]{6})"([^>]*)/g, (all, tag, attrs, c, rest) => { const id = map.get(c.toLowerCase()); if (!id || /class="dg-bg"|width="100%"/.test(attrs)) return all; const own = /\sstroke=/.test(attrs);
            return `<${tag}${attrs} fill="url(#${id})" data-pat="1"${own ? rest : ` stroke="#444"${/\sstroke-width=/.test(attrs) ? '' : ' stroke-width=".5"'}${rest.replace(/\sstroke(?:-width)?="[^"]*"/g, '')}`}`; });
    }

    /* ═════════ 〰 Faisceaux (edge bundling) : des flux proches et de même sens rapprochés en câbles ═════════
     * Version simplifiée du « force-directed edge bundling » (Holten et van Wijk, 2009) : chaque flux coupé en points (1, 2, 4, 8,
     * 16), chaque point attiré par les points correspondants des flux compatibles (même direction, longueur voisine, milieux
     * proches) et retenu par ses voisins (ressort) ; les deux bouts ne bougent jamais. strength (0 à 1) : mélange avec la ligne droite.
     * segs = [[x1, y1, x2, y2, poids?]] (pixels) → une ligne brisée [[x, y]…] par flux. */
    function bundleFlows(segs, {strength = 1, compat = .55, max = 220} = {}) {
        const st = clamp(strength, 0, 1), E = segs.map(q => ({a: [q[0], q[1]], b: [q[2], q[3]], w: Math.max(0, Number(q[4]) || 1)}));
        const straight = (e, P) => Array.from({length: P + 2}, (_, k) => [e.a[0] + (e.b[0] - e.a[0]) * k / (P + 1), e.a[1] + (e.b[1] - e.a[1]) * k / (P + 1)]);
        if (!st || E.length < 2) return E.map(e => [e.a.slice(), e.b.slice()]);
        const m = Math.min(E.length, max), len = e => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), pairs = Array.from({length: m}, () => []);
        for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) {
            const p = E[i], q = E[j], lp = len(p), lq = len(q); if (lp < 1 || lq < 1) continue;
            const dot = ((p.b[0] - p.a[0]) * (q.b[0] - q.a[0]) + (p.b[1] - p.a[1]) * (q.b[1] - q.a[1])) / (lp * lq);
            const la = (lp + lq) / 2, cs = 2 / (la / Math.min(lp, lq) + Math.max(lp, lq) / la);
            const dm = Math.hypot((p.a[0] + p.b[0] - q.a[0] - q.b[0]) / 2, (p.a[1] + p.b[1] - q.a[1] - q.b[1]) / 2), cp = la / (la + dm);
            const c = Math.abs(dot) * cs * cp; if (c < compat) continue;
            pairs[i].push([j, c, dot < 0]); pairs[j].push([i, c, dot < 0]);
        }
        let P = 1, pts = E.map(e => straight(e, 1));
        const sub = (pl, P2) => { // la ligne brisée recoupée en P2 points intérieurs réguliers (le long de sa longueur)
            const L = [0]; for (let k = 1; k < pl.length; k++) L.push(L[k - 1] + Math.hypot(pl[k][0] - pl[k - 1][0], pl[k][1] - pl[k - 1][1]));
            const tot = L[L.length - 1] || 1, out = [pl[0].slice()]; let k = 1;
            for (let i = 1; i <= P2; i++) { const t = tot * i / (P2 + 1); while (k < pl.length - 1 && L[k] < t) k++; const f = (t - L[k - 1]) / ((L[k] - L[k - 1]) || 1); out.push([pl[k - 1][0] + (pl[k][0] - pl[k - 1][0]) * f, pl[k - 1][1] + (pl[k][1] - pl[k - 1][1]) * f]); }
            out.push(pl[pl.length - 1].slice()); return out;
        };
        for (const iters of [24, 18, 14, 10, 8]) {
            for (let it = 0; it < iters; it++) {
                const next = pts.map(pl => pl.map(q => q.slice()));
                for (let i = 0; i < m; i++) { const pl = pts[i], pr0 = pairs[i]; if (!pr0.length) continue;
                    for (let k = 1; k <= P; k++) {
                        let sx = 0, sy = 0, sw = 0;
                        for (const [j, c, rev] of pr0) { const q = pts[j][rev ? P + 1 - k : k]; sx += c * q[0]; sy += c * q[1]; sw += c; }
                        const ax = sw ? sx / sw - pl[k][0] : 0, ay = sw ? sy / sw - pl[k][1] : 0, mx = (pl[k - 1][0] + pl[k + 1][0]) / 2 - pl[k][0], my = (pl[k - 1][1] + pl[k + 1][1]) / 2 - pl[k][1];
                        next[i][k][0] += .3 * ax * sw / (sw + .6) + .35 * mx; next[i][k][1] += .3 * ay * sw / (sw + .6) + .35 * my;
                    } }
                pts = next;
            }
            if (P >= 16) break;
            P *= 2; pts = pts.map(pl => sub(pl, P));
        }
        // lissage léger, puis le mélange avec la ligne droite (force), les bouts remis exactement
        pts = pts.map(pl => pl.map((q, k) => (k === 0 || k === pl.length - 1 ? q : [(pl[k - 1][0] + 2 * q[0] + pl[k + 1][0]) / 4, (pl[k - 1][1] + 2 * q[1] + pl[k + 1][1]) / 4])));
        return E.map((e, i) => { const S0 = straight(e, P); if (i >= m) return [e.a.slice(), e.b.slice()]; const pl = pts[i];
            return S0.map((q, k) => (k === 0 ? e.a.slice() : k === S0.length - 1 ? e.b.slice() : [q[0] + st * (pl[k][0] - q[0]), q[1] + st * (pl[k][1] - q[1])])); });
    }
    /** une ligne brisée → un tracé doux (courbes passant par le milieu de chaque côté) */
    function polyPath(pl) {
        if (!pl?.length) return ''; if (pl.length < 3) return `M${r1(pl[0][0])} ${r1(pl[0][1])}L${r1(pl[pl.length - 1][0])} ${r1(pl[pl.length - 1][1])}`;
        let d = `M${r1(pl[0][0])} ${r1(pl[0][1])}`;
        for (let k = 1; k < pl.length - 1; k++) d += `Q${r1(pl[k][0])} ${r1(pl[k][1])} ${r1((pl[k][0] + pl[k + 1][0]) / 2)} ${r1((pl[k][1] + pl[k + 1][1]) / 2)}`;
        return d + `L${r1(pl[pl.length - 1][0])} ${r1(pl[pl.length - 1][1])}`;
    }
    /** la ligne brisée raccourcie de d au bout (la place de la pointe) : {pts, x, y, ux, uy} (ux, uy : le sens du dernier bout) */
    function cutEnd(pl, d) {
        const last = pl[pl.length - 1]; let rest = Math.max(0, d), k = pl.length - 1;
        while (k > 0) { const a = pl[k - 1], b = pl[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= rest || k === 1) { const f = l ? Math.min(1, rest / l) : 0, x = b[0] - (b[0] - a[0]) * f, y = b[1] - (b[1] - a[1]) * f, ux = (last[0] - x) / (Math.hypot(last[0] - x, last[1] - y) || 1), uy = (last[1] - y) / (Math.hypot(last[0] - x, last[1] - y) || 1); return {pts: [...pl.slice(0, k), [x, y]], x, y, ux, uy}; } rest -= l; k--; }
        return {pts: pl.slice(), x: last[0], y: last[1], ux: 1, uy: 0};
    }

    /* ═════════ Couleurs : dégradés et classes ═════════ */
    const RAMPS = {bleus: ['#eef4fb', '#9ecae1', '#2171b5', '#08306b'], verts: ['#f1f9ec', '#a1d99b', '#31a354', '#00441b'], oranges: ['#fff3e6', '#fdae6b', '#e6550d', '#7f2704'], rouges: ['#fff0ec', '#fc9272', '#de2d26', '#67000d'],
        violets: ['#f6f2fa', '#bcbddc', '#756bb1', '#3f007d'], jaunerouge: ['#ffffcc', '#feb24c', '#f03b20', '#800026'], bleurouge: ['#2166ac', '#92c5de', '#f7f7f7', '#f4a582', '#b2182b'], sepia: ['#f7efe0', '#d9bf94', '#a67c45', '#5c3d1e'], gris: ['#f2f2f2', '#bdbdbd', '#737373', '#252525']};
    const rgb = c => { const h = hex6(c) || '#888888'; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const toHex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
    function rampAt(stops, t) { t = clamp(t, 0, 1); const n = stops.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = rgb(stops[i]), b = rgb(stops[i + 1]); return toHex(a.map((v, j) => v + (b[j] - v) * f)); }
    const CLASSES0 = ['#1d4ed8', '#8ec5ff', '#f2c230', '#e87818', '#c92a2a', '#7c3aed', '#198754', '#7c4a24', '#4b5563']; // 🎨 une couleur par classe (o.cl0… o.cl8) : au départ, des couleurs franches
    /** combien de classes demande ce réglage (mes seuils : un de plus que de seuils) */
    const nClasses = o => (o?.method === 'manual' ? clamp(String(o.breaks || '').split(/[;\s]+/).filter(x => /^-?\d[\d.,]*$/.test(x)).length + 1, 2, 9) : clamp(Math.round(num(o?.classes) || 5), 2, 9));
    const rampOf = o => o.ramp === 'classe' ? CLASSES0.slice(0, o.colorMode === 'classes' ? 9 : 4).map((c, i) => hex6(o[`cl${i}`]) || c) : o.ramp === 'perso' ? [hex6(o.lowColor) || '#eef4fb', hex6(o.highColor) || '#08306b'] : RAMPS[o.ramp] || RAMPS.bleus;
    /** 📐 seuils naturels de Jenks (Fisher-Jenks : la somme des écarts au carré dans les classes la plus petite possible) :
     *  n classes → n − 1 seuils (le début de chaque classe après la 1re) ; au-delà de 2 000 valeurs, un échantillon régulier */
    function jenks(vals, k) {
        let s = vals.filter(isF).sort((a, b) => a - b); const uniq = [...new Set(s)];
        k = Math.round(k); if (k < 2 || !s.length) return [];
        if (uniq.length <= k) return uniq.slice(1);
        if (s.length > 2000) { const st = s.length / 2000; s = Array.from({length: 2000}, (_, i) => s[Math.min(s.length - 1, Math.round(i * st))]); s[s.length - 1] = uniq[uniq.length - 1]; }
        const n = s.length, low = Array.from({length: n + 1}, () => new Int32Array(k + 1)), vr = Array.from({length: n + 1}, () => new Float64Array(k + 1).fill(Infinity));
        for (let j = 1; j <= k; j++) { low[1][j] = 1; vr[1][j] = 0; }
        for (let l = 2; l <= n; l++) {
            let s1 = 0, s2 = 0, v = 0;
            for (let m = 1; m <= l; m++) {
                const i3 = l - m + 1, x = s[i3 - 1]; s2 += x * x; s1 += x; v = s2 - s1 * s1 / m; const i4 = i3 - 1;
                if (i4) for (let j = 2; j <= k; j++) { const c = v + vr[i4][j - 1]; if (vr[l][j] >= c) { low[l][j] = i3; vr[l][j] = c; } }
            }
            low[l][1] = 1; vr[l][1] = v;
        }
        const out = []; let kk = n;
        for (let j = k; j >= 2; j--) { const lo = low[kk][j]; out.unshift(s[lo - 1]); kk = lo - 1; if (kk < 1) break; }
        return out.filter((x, i, a) => x > s[0] && a.indexOf(x) === i);
    }
    /** les seuils des classes (n classes → n − 1 seuils) */
    function breaksOf(vals, o) {
        const n = clamp(Math.round(num(o.classes) || 5), 2, 9), s = [...vals].sort((a, b) => a - b), lo = s[0], hi = s[s.length - 1];
        if (o.method === 'manual') { const b = String(o.breaks || '').split(/[;\s]+/).filter(x => /^-?\d[\d.,]*$/.test(x)).map(x => num(x)).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a - b).slice(0, 8); if (b.length) return b; }
        if (o.method === 'jenks' && s.length > n) { const b = jenks(s, n); if (b.length) return b; }
        const ints = s.every(Number.isInteger), nice = v => { if (ints) return Math.ceil(v); const m = Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1)) - 1); return Math.round(v / m) * m; };
        if (o.method === 'equal' || s.length < n) return [...new Set(Array.from({length: n - 1}, (_, i) => nice(lo + (hi - lo) * (i + 1) / n)))].filter(v => v > lo && v <= hi).concat(hi > lo ? [] : [hi]).filter((v, i, x) => x.indexOf(v) === i).slice(0, 8);
        const out = []; for (let i = 1; i < n; i++) { const q = s[Math.min(s.length - 1, Math.floor(s.length * i / n))]; if ((!out.length || q > out[out.length - 1]) && q > lo) out.push(q); }
        return out.length ? out : [lo + (hi - lo) / 2];
    }
    // ↔ couleurs divergentes : au-dessous du centre d'un côté, au-dessus de l'autre, le centre neutre (au milieu de la gamme)
    const DIVERGE = {bleurouge: ['#2166ac', '#67a9cf', '#f7f7f7', '#ef8a62', '#b2182b'], vertviolet: ['#1b7837', '#7fbf7b', '#f7f7f7', '#af8dc3', '#762a83'], brunvert: ['#8c510a', '#d8b365', '#f5f5f5', '#5ab4ac', '#01665e']};
    const CENTRE_WORD = {'': 'la moyenne', median: 'la médiane', value: 'la valeur choisie'};
    function centreOf(vals, o) {
        const s = [...vals].sort((a, b) => a - b), m = s.length;
        if (o.divCentre === 'median') return m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2;
        if (o.divCentre === 'value') { const v = optNum(o.divValue); if (isF(v)) return v; }
        return s.reduce((a, b) => a + b, 0) / (m || 1);
    }
    function scaleOf(vals, o) {
        const stops = rampOf(o), lo = Math.min(...vals), hi = Math.max(...vals);
        if (o.colorMode === 'diverge') {
            const st = DIVERGE[o.divRamp] || DIVERGE.bleurouge, c0 = centreOf(vals, o), c = Math.max(lo, Math.min(hi, c0));
            const pos = v => (v < c ? (c > lo ? .5 * (v - lo) / (c - lo) : .5) : v > c ? (hi > c ? .5 + .5 * (v - c) / (hi - c) : .5) : .5);
            return {classes: false, diverge: true, lo, hi, centre: c, centreRaw: c0, stops: st, pos, color: v => rampAt(st, pos(v))};
        }
        if (o.colorMode === 'classes') {
            const br = breaksOf(vals, o), n = br.length + 1, cols = o.ramp === 'classe' ? stops.slice(0, n) : Array.from({length: n}, (_, i) => rampAt(stops, n === 1 ? 1 : i / (n - 1)));
            return {classes: true, br, cols, lo, hi, color: v => { let i = 0; while (i < br.length && v >= br[i]) i++; return cols[i]; }};
        }
        const log = o.logScale && lo > 0, L = v => log ? Math.log(v) : v, a = L(lo), b = L(hi);
        return {classes: false, lo, hi, log, stops, color: v => rampAt(stops, b > a ? (L(v) - a) / (b - a) : 1)};
    }

    /** les lignes du tableau rattachées aux zones du fond : {byZone: Map(zone → {v, notes}), missing: [noms]} */
    function matchZone(base, raw) {
        if (base?.communes) return matchCommune(base, raw).z;
        const s = String(raw ?? '').trim(); if (!s) return null;
        let z = base.index.get(fold(s)); if (z) return z;
        const numOk = c => base.id !== 'fr-regions' || !/^\d+$/.test(fold(c)); // « Montreuil (93) » : 93 est un département, pas la région n°93
        const par = s.match(/\(([^()]{1,12})\)\s*$/); if (par && numOk(par[1]) && (z = base.index.get(fold(par[1])))) return z;
        const strip = fold(s).replace(/^(departement|dept|dep|region|province|prov|canton|pays|land|comte) (de la |de l |de |du |des |d )?/, '').trim(); if ((z = base.index.get(strip))) return z;
        const first = fold(s.split(',')[0]); if (first && (z = base.index.get(first))) return z;
        const lead = s.match(/^\s*(\d{2,3}|2[ab])\b/i); if (lead && numOk(lead[1]) && (z = base.index.get(fold(lead[1])))) return z;
        return null;
    }
    /** les parents (départements, provinces, cantons) que désigne un indice : « 32 », « Gers », « 32000 », « (Ille-et-Vilaine) » */
    function parentsOf(base, hint) {
        const out = new Set(), h = String(hint ?? '').trim(); if (!h) return out;
        const f = fold(h), pb = base.parentBase ? loaded(base.parentBase) : null;
        if (pb) { const z = matchZone(pb, h); if (z) out.add(z.id); }
        if (base.id === 'fr-communes') {
            if (/^(\d{2}|2[ab]|97\d)$/.test(f)) out.add(f.toUpperCase()); // numéro du département
            else if (/^\d$/.test(f)) out.add('0' + f);
            else if (/^\d{5}$/.test(f)) { if (/^97/.test(f)) out.add(f.slice(0, 3)); else if (/^20/.test(f)) { out.add('2A'); out.add('2B'); } else out.add(f.slice(0, 2)); } // code postal
        }
        if (!out.size) { const up = h.toUpperCase(); if (base.zones.some(z => z.parent === up)) out.add(up); }
        return out;
    }
    /** une commune d'après son code, ou son nom (+ département, province ou canton pour départager les homonymes) :
     *  {z} ou {z: null, why: 'homonymes' | ''} */
    function matchCommune(base, raw, hints = []) {
        const s = String(raw ?? '').trim().slice(0, 120); if (!s) return {z: null, why: ''};
        let z = base.index.get(fold(s)); if (z) return {z};
        const par = s.match(/^(.*?)\s*\(([^()]{1,40})\)\s*$/);
        if (par && (z = base.index.get(fold(par[2])))) return {z};
        // les découpages possibles : « nom », « nom (indice) », « nom, indice », « nom indice »
        const tries = [[s, '']]; if (par) tries.push([par[1], par[2]]);
        const comma = s.split(','); if (comma.length > 1) tries.push([comma[0], comma.slice(1).join(',')]);
        const words = s.replace(/\(.*\)$/, '').trim().split(/\s+/); for (let k = 1; k <= Math.min(3, words.length - 1); k++) tries.push([words.slice(0, -k).join(' '), words.slice(-k).join(' ')]);
        const extra = hints.map(h => String(h ?? '').trim()).filter(Boolean);
        let homonym = false; const named = new Set(); // un nom porté par des communes : pas cherché dans les autres noms (« Montreuil » n'est pas Montreuil-sur-Mer)
        for (const map of [base.byName, base.byAlt]) for (const [name, hint] of tries) {
            const nk = nameKey(name), list = map.get(nk); if (!list?.length || (map === base.byAlt && named.has(nk))) continue;
            if (map === base.byName) named.add(nk);
            const hs = [hint, ...(hint ? [] : extra)].filter(Boolean);
            if (hs.length) {
                for (const hh of hs) { const ps = parentsOf(base, hh); if (!ps.size) continue; const f = list.filter(c => ps.has(c.parent)); if (f.length === 1) return {z: f[0]}; if (f.length > 1) { const cur = f.filter(c => !c.old); if (cur.length === 1) return {z: cur[0]}; homonym = true; } }
                if (hint) continue; // l'indice ne désigne rien : on essaie un autre découpage
            }
            if (list.length === 1) return {z: list[0]};
            const cur = list.filter(c => !c.old); if (cur.length === 1) return {z: cur[0]};
            homonym = true;
        }
        return {z: null, why: homonym ? 'homonymes' : ''};
    }
    /** la zone du fond qui contient un point (une ville choisie dans la liste compte dans son département, sa région…) */
    function zoneAtPoint(base, lon, lat) {
        if (!isF(lon) || !isF(lat)) return null;
        if (base.communes) return zoneAt(base, lon, lat);
        let best = null, area = Infinity;
        for (const z of base.zones) { if (lon < z.bbox[0] || lon > z.bbox[2] || lat < z.bbox[1] || lat > z.bbox[3]) continue; if (inZone(z, lon, lat)) return z; const a = (z.bbox[2] - z.bbox[0]) * (z.bbox[3] - z.bbox[1]); if (a < area) { area = a; best = z; } } // tracé simplifié : la plus petite boîte
        return best;
    }
    /** un lieu choisi dans la liste du champ « Zone » (spec.places : nom écrit → position, sorte) */
    const pickedOf = (spec, label) => { const P = spec?.places && typeof spec.places === 'object' ? spec.places[fold(label)] : null; return P && isF(Number(P.lat)) && isF(Number(P.lon)) && Math.abs(P.lat) <= 90 && Math.abs(P.lon) <= 180 ? P : null; };
    /** une ligne du tableau → sa zone sur ce fond : {z} ou {z: null, why} ; un lieu choisi dans la liste l'emporte (par sa position) */
    function zoneOfRow(spec, base, label) {
        const P = pickedOf(spec, label);
        if (P && !base.communes) { const z = zoneAtPoint(base, Number(P.lon), Number(P.lat)); if (z) return {z, via: P.k || 'lieu'}; }
        const m = base.communes ? matchCommune(base, label) : {z: matchZone(base, label)}; if (m.z) return m;
        if (P) { const z = zoneAtPoint(base, Number(P.lon), Number(P.lat)); if (z) return {z, via: P.k || 'lieu'}; }
        return m;
    }
    function joinRows(spec, base) {
        const byZone = new Map(), missing = [];
        rowsOf(spec, base.communes ? 40000 : 5000).forEach(r => { // une ligne par commune : jusqu'à 40 000
            const label = r.label ?? r.zone; if (String(label ?? '').trim() === '') return;
            const m = zoneOfRow(spec, base, label), z = m.z;
            if (!z) { if (missing.length < 40) { const cb = !base.communes && !m.why ? comFor(base.id) : null, why = m.why || (cb && matchCommune(cb, label).why) || ''; // une ville tapée : homonymes ?
                missing.push(String(label).slice(0, 40) + (why === 'homonymes' ? (base.communes ? ' ' + i18n('(homonymes : précise {what})', {what: i18n(PARENT_WORD[base.id] || base.parentWord || 'le département')}) : ' ' + i18n('(plusieurs villes de ce nom : choisis-en une)')) : '')); } return; }
            const blankV = r.s0 === undefined || r.s0 === null || String(r.s0).trim() === '';
            const e = byZone.get(z) || {v: 0, has: false, notes: []}; if (!blankV) { e.v += num(r.s0); e.has = true; } if (r.note) e.notes.push(String(r.note).slice(0, 120)); byZone.set(z, e);
        });
        [...byZone].forEach(([z, e]) => { if (!e.has && !e.notes.length) byZone.delete(z); });
        return {byZone, missing};
    }

    /* ═════════ 🗺️ Carte colorée par zones ═════════ */
    function choropleth(spec, W, fs) {
        if (levelOf(spec.o || {})[0] === 'par') return parishMap(spec, W, fs); // ⛪ les zones autour des églises (Voronoï)
        const o0 = spec.o || {}, zb = zoneBaseOf(o0); if (zb) { const w0 = needBases(spec, W, [zb]); if (w0) return w0; } // le cadrage peut dépendre d'un département
        const o = o0, view = viewOf(o), P0 = projZones(o, view), usa = mapOf(o) === 'pays' && paysOf(o) === 'US' && (P0.kind || P0) === 'usa', baseId = baseIdOf(o, view), ctxId = usa ? '' : ctxIdOf(o, baseId, view);
        const wait = needBases(spec, W, [baseId, ctxId], true); if (wait) return wait;
        const base = loaded(baseId), ctx = ctxId ? loaded(ctxId) : null, uid = 'dgm' + (++uidSeq);
        const legPos = o.legend === 'none' || o.cq?.L?.legende?.h ? 'none' : o.legend === 'right' ? 'right' : 'bottom';
        const legW = legPos === 'right' ? clamp(W * .24, 110, 220) : 0, w = W - legW - (legW ? fs : 0);
        const pr = fitProj(P0, view, w, clamp(num(o.height) || 2400, 120, 3000), !num(o.height));
        const h = pr.h, unit = o.unit ? ' ' + String(o.unit).slice(0, 30) : '', series = String(spec.series?.[0]?.name || '').slice(0, 60);
        const {byZone, missing} = joinRows(spec, base);
        const vals = [...byZone.values()].filter(e => e.has).map(e => e.v), sc = vals.length ? scaleOf(vals, o.patterns && o.colorMode !== 'classes' ? {...o, colorMode: 'classes'} : o) : null, noData = color(o.noData, '#e4e4e7');
        const hoverAll = o.hoverAll ?? !base.communes; // 35 000 bulles : seulement si on le demande
        const nameOf = z => `${z.name}${z.id && !/^[xr]-/.test(z.id) ? ` (${z.old ? 'ancienne commune, ' : ''}${z.id})` : ''}`;
        const fillOf = z => { const e = byZone.get(z); if (!e) return {fill: noData, title: hoverAll ? i18n('{name} : pas de chiffre', {name: nameOf(z)}) : ''};
            return {fill: e.has && sc ? sc.color(e.v) : noData, title: `${e.has ? `${nameOf(z)} : ${fmt(e.v) + unit}` : i18n('{name} : pas de chiffre', {name: nameOf(z)})}${series && e.has ? ' — ' + series : ''}${e.notes.length ? '\n' + e.notes.join('\n') : ''}`, v: e.has ? e.v : null}; };
        // 🔍 les îles et territoires éloignés en vignettes (France entière, pays entier) ; la Corse aussi si on le veut : plus sur la grande carte
        //    🇺🇸 trois cartes en une : l'Alaska et Hawaï ont déjà leur encart ; les autres territoires (Porto Rico, Guam…) seulement s'ils ont un chiffre
        const isOn = islesOn(o), loins = isOn ? islandGroups(o, base) : [], groups = usa ? loins.filter(G => !G.zs.some(z => /^US-(AK|HI)$/.test(z.id) || /^US-(AK|HI)$/.test(z.parent)) && G.zs.some(z => byZone.get(z)?.has)) : loins;
        pr.allOutre = !isOn || usa; if (groups.length) { pr.away = new Set(groups.flatMap(G => G.zs)); pr.awayBoxes = groups.filter(G => G.corse).map(G => G.bbox); }
        if (o.patterns && groups.length + zoomsOf(o).length) pr.patAll = base.zones.map(z => fillOf(z)).filter(f => f.title); // comme les zones « titrées » de drawBase
        const B = drawBase(spec, base, ctx, pr, w, h, fillOf, uid), th = chromeOf(o); pr.pat = B.pat;
        let svg = `<g data-geo-map="${uid}">${B.svg}`, boxes = [];
        const lab = o.labels || 'auto', lf = clamp(fs * .78 * (num(o.labelSize) || 1), 6, 40), insetGeo = []; let belowSvg = '', below = 0;
        if (groups.length) { const I = isleInsets(usa ? {...spec, o: {...o, isles: {pos: 'right', size: .8, ...(o.isles || {})}}} : spec, base, ctx, groups, w, h, fillOf, byZone, uid, B.pat, pr); svg += I.svg; boxes = I.boxes; insetGeo.push(...I.geo); }
        // les zooms (Paris et petite couronne par défaut) ; 🗂 une couche : pas de vignette (elle ne serait pas à sa place sur la carte commune)
        (okFrame(o.__frame) ? [] : zoomInsets(spec, base, ctx, pr, w, h, fillOf, boxes, lf, byZone, uid)).forEach(Z => {
            if (Z.below) { belowSvg += Z.svg; svg += Z.mark; below = Math.max(below, Z.belowH); } else { svg += Z.svg; boxes = [...boxes, Z.box]; } insetGeo.push(Z.geo); });
        // étiquettes : les plus grandes zones d'abord, sans se chevaucher (communes : seulement celles qui ont un chiffre, en automatique)
        // 🗂 étiquettes : chacune dans son groupe (glissée une à une : o.cq.labs[clé] = [dx, dy]), toutes dans le calque « étiquettes »
        const labOff = o.cq?.labs && typeof o.cq.labs === 'object' ? o.cq.labs : {}; let labSvg = '';
        if (lab !== 'none') {
            const placed = [...boxes.map(([x, y, bw, bh]) => [x, y, x + bw, y + bh])];
            const cand = B.zones.filter(x => (!x.z.outre || pr.allOutre) && (!base.communes || lab !== 'auto' || byZone.get(x.z)?.has)).map(x => { const [lx, ly] = pr.p(x.z.label[0], x.z.label[1]); const bb = [pr.p(x.z.bbox[0], x.z.bbox[1]), pr.p(x.z.bbox[2], x.z.bbox[3])]; return {...x, lx, ly, area: Math.abs((bb[1][0] - bb[0][0]) * (bb[1][1] - bb[0][1]))}; })
                .filter(x => x.lx > 0 && x.lx < w && x.ly > 0 && x.ly < h).sort((a, b) => b.area - a.area).slice(0, 400);
            cand.forEach(x => {
                const e = byZone.get(x.z), hasV = e?.has, lines = [];
                if (lab !== 'value') lines.push(x.z.name);
                if ((lab === 'value' || lab === 'both' || lab === 'auto') && hasV) lines.push(fmt(e.v) + (lab === 'auto' ? '' : unit));
                if (!lines.length) return;
                const tw = Math.max(...lines.map(t => textW(t, lf))), th = lines.length * lf * 1.15;
                if (lab === 'auto' && (tw > Math.sqrt(x.area) * 1.15 || th > Math.sqrt(x.area) * .9)) return;
                const box = [x.lx - tw / 2 - 1, x.ly - th / 2, x.lx + tw / 2 + 1, x.ly + th / 2];
                if (box[0] < 0 || box[2] > w || placed.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return;
                placed.push(box);
                const fc = contrast(x.f.fill), halo = fc === '#ffffff' ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.7)';
                const lk = String(x.z.id || x.z.name || '').slice(0, 60), off = Array.isArray(labOff[lk]) && labOff[lk].length === 2 && labOff[lk].every(isF) ? labOff[lk] : null;
                labSvg += `<g data-cq-lab="${esc(lk)}"${off ? ` transform="translate(${r1(clamp(off[0], -w, w))} ${r1(clamp(off[1], -h, h))})"` : ''}>`;
                lines.forEach((t, i) => { labSvg += T(x.lx, x.ly - th / 2 + lf * .58 + i * lf * 1.15, t, {anchor: 'middle', size: i ? lf * .92 : lf, weight: i ? 400 : 600, fill: fc, halo}); });
                labSvg += '</g>';
            });
        }
        if (labSvg) svg += `<g data-cq="etiq">${labSvg}</g>`;
        svg += `<text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="${th.muted}" fill-opacity=".85">${esc(attrOf(base, ctx))}</text>`;
        svg += `<rect data-geo-hit="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        // légende
        let legH = 0, leg = '';
        if (legPos !== 'none' && sc) {
            const title = [series, o.unit && !fold(series).includes(fold(o.unit)) && !fold(o.unit).includes(fold(series)) ? `(${String(o.unit).slice(0, 30)})` : ''].filter(Boolean).join(' ');
            const hasNo = B.zones.some(x => !byZone.get(x.z)?.has);
            if (sc.classes) {
                const items = sc.cols.map((c, i) => ({c, t: i === 0 ? i18n('moins de {a}', {a: fmt(sc.br[0])}) : i === sc.cols.length - 1 ? i18n('{a} et plus', {a: fmt(sc.br[i - 1])}) : i18n('de {a} à moins de {b}', {a: fmt(sc.br[i - 1]), b: fmt(sc.br[i])})}));
                const mots = String(o.legWords || '').split(/[;\n]/).map(x => x.trim().slice(0, 60)); if (mots.some(Boolean)) items.forEach((it, i) => { if (mots[i]) it.t = o.legNums === false ? mots[i] : `${mots[i]} (${it.t})`; }); // ✎ mes mots dans la légende
                if (hasNo) items.push({c: noData, t: 'pas de chiffre'});
                if (legPos === 'right') { let y = 0; if (title) { leg += T(0, fs * .7, title, {size: fs * .9, weight: 600}); y = fs * 1.6; } items.forEach(it => { leg += `<rect x="0" y="${r1(y)}" width="${r1(fs * 1.4)}" height="${r1(fs)}" rx="2" fill="${it.c}" stroke="#0002"/>` + T(fs * 1.8, y + fs / 2, it.t, {size: fs * .85}); y += fs * 1.55; }); legH = y; }
                else { let x = 0, y = title ? fs * 1.6 : 0; if (title) leg += T(0, fs * .7, title, {size: fs * .9, weight: 600}); items.forEach(it => { const iw = fs * 1.9 + textW(it.t, fs * .85) + fs; if (x > 0 && x + iw > W) { x = 0; y += fs * 1.6; } leg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(fs * 1.4)}" height="${r1(fs)}" rx="2" fill="${it.c}" stroke="#0002"/>` + T(x + fs * 1.8, y + fs / 2, it.t, {size: fs * .85}); x += iw; }); legH = y + fs * 1.4; }
            } else {
                const gid = uid + 'g', bw = legPos === 'right' ? fs * 1.3 : Math.min(W * .6, 360), bh = legPos === 'right' ? Math.min(h * .6, 260) : fs * 1.1;
                const stops = sc.stops.map((c, i) => `<stop offset="${r2(i / (sc.stops.length - 1) * 100)}%" stop-color="${c}"/>`).join('');
                const ticks = DR.ticks ? DR.ticks(sc.lo, sc.hi, 4).ticks.filter(t => t >= sc.lo - 1e-9 && t <= sc.hi + 1e-9) : [sc.lo, sc.hi];
                const half = (a, b) => { const v = (a + b) / 2, m = Math.pow(10, Math.floor(Math.log10(Math.abs(b - a) || 1)) - 1); return Math.round(v / m) * m; }; // ↔ divergentes : les deux bouts, le centre, le milieu de chaque côté
                const tv = sc.diverge ? [...new Set([sc.lo, ...(bw > 260 ? [half(sc.lo, sc.centre)] : []), sc.centre, ...(bw > 260 ? [half(sc.centre, sc.hi)] : []), sc.hi])] : [...new Set([sc.lo, ...ticks, sc.hi])].slice(0, 7), pos = v => sc.pos ? sc.pos(v) : sc.hi > sc.lo ? (sc.log ? (Math.log(v) - Math.log(sc.lo)) / (Math.log(sc.hi) - Math.log(sc.lo)) : (v - sc.lo) / (sc.hi - sc.lo)) : 1;
                if (legPos === 'right') {
                    leg += `<defs><linearGradient id="${gid}" x1="0" y1="1" x2="0" y2="0">${stops}</linearGradient></defs>`; let y0 = 0; if (title) { leg += T(0, fs * .7, title, {size: fs * .9, weight: 600}); y0 = fs * 1.6; }
                    leg += `<rect x="0" y="${r1(y0)}" width="${r1(bw)}" height="${r1(bh)}" fill="url(#${gid})" stroke="#0002"/>`;
                    tv.forEach(v => { const y = y0 + bh * (1 - pos(v)); leg += `<line x1="${r1(bw)}" x2="${r1(bw + 4)}" y1="${r1(y)}" y2="${r1(y)}" stroke="currentColor" stroke-opacity=".5"/>` + T(bw + 7, y, fmt(v), {size: fs * .8}); });
                    legH = y0 + bh; if (sc.diverge) { const yc = y0 + bh * .5; leg += `<path d="M${r1(bw + 1)} ${r1(yc)}l6 -4v8z" fill="currentColor" data-div-centre="${r2(sc.centre)}"/>` + T(0, legH + fs * .9, i18n('Au centre : {what}, {v}', {what: i18n(CENTRE_WORD[o.divCentre === 'median' || o.divCentre === 'value' ? o.divCentre : '']), v: fmt(sc.centre)}), {size: fs * .74, fill: '#555'}); legH += fs * 1.5; } if (hasNo) { leg += `<rect x="0" y="${r1(legH + fs * .8)}" width="${r1(bw)}" height="${r1(fs)}" fill="${noData}" stroke="#0002"/>` + T(bw + 7, legH + fs * 1.3, i18n('pas de chiffre'), {size: fs * .8}); legH += fs * 2; }
                } else {
                    leg += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient></defs>`; const x0 = (W - bw) / 2; let y0 = 0;
                    if (title) { leg += T(W / 2, fs * .7, title, {size: fs * .9, weight: 600, anchor: 'middle'}); y0 = fs * 1.6; }
                    leg += `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(bw)}" height="${r1(bh)}" fill="url(#${gid})" stroke="#0002"/>`;
                    tv.forEach(v => { const x = x0 + bw * pos(v); leg += `<line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(y0 + bh)}" y2="${r1(y0 + bh + 4)}" stroke="currentColor" stroke-opacity=".5"/>` + T(x, y0 + bh + fs * .95, fmt(v), {size: fs * .8, anchor: 'middle'}); });
                    legH = y0 + bh + fs * 1.6;
                    if (hasNo) { leg += `<rect x="${r1(x0 + bw + fs)}" y="${r1(y0)}" width="${r1(fs * 1.3)}" height="${r1(bh)}" fill="${noData}" stroke="#0002"/>` + T(x0 + bw + fs * 2.6, y0 + bh / 2, i18n('pas de chiffre'), {size: fs * .8}); }
                    if (sc.diverge) { const xc = x0 + bw * .5; leg += `<path d="M${r1(xc)} ${r1(y0 - 1)}l-4 -6h8z" fill="currentColor" data-div-centre="${r2(sc.centre)}"/>` + T(W / 2, legH + fs * .4, i18n('Au centre (couleur neutre) : {what}, {v}', {what: i18n(CENTRE_WORD[o.divCentre === 'median' || o.divCentre === 'value' ? o.divCentre : '']), v: fmt(sc.centre)}), {size: fs * .78, anchor: 'middle', fill: '#555'}); legH += fs * 1.2; }
                }
            }
        }
        let out = svg + belowSvg, H = h + below;
        if (leg) { if (legPos === 'right') out += `<g data-cq="legende" transform="translate(${r1(w + fs)} ${r1(Math.max(0, h / 2 - legH / 2))})">${leg}</g>`; else { out += `<g data-cq="legende" transform="translate(0 ${r1(h + below + fs * .9)})">${leg}</g>`; H = h + below + fs * .9 + legH; } }
        if (missing.length && o.showMissing !== false) { out += T(0, H + fs * .9, i18n('⚠ Pas trouvé sur ce fond : {list}', {list: missing.slice(0, 12).join(', ') + (missing.length > 12 ? '…' : '')}), {size: fs * .78, fill: '#a5552a'}); H += fs * 1.6; }
        if (!rowsOf(spec).length) { out += T(w / 2, h / 2, 'Ajoute des zones et leurs chiffres (onglet Données ou « Depuis l’app »).', {anchor: 'middle', size: fs, fill: '#555', halo: '#ffffffcc'}); }
        return {h: H, svg: out, geo: {uid, pr, w, h, insets: insetGeo}};
    }

    /* ═════════ ⛪ Carte colorée par zones, niveau « Paroisses » : une zone autour de chaque église (diagramme de Voronoï) ═════════
     * Chaque ligne du tableau est une paroisse, placée par sa position (choisie dans la liste, prise dans l'app, ou « Nom 45.2, 1.7 ») ;
     * sa zone = les points plus proches de son église que de toute autre ; les zones s'arrêtent au bord des terres, ou au
     * département choisi (« Zoomer sur un département… » : seules ses paroisses sont gardées). */
    /** la cellule de Voronoï de chaque site (pixels) : le cadre coupé par les demi-plans « plus près de i que de j » */
    function voronoi(pts, w, h) {
        const clip = (poly, ax, ay, bx, by) => { // garde le côté de i (a) de la médiatrice de [a, b]
            const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, side = (x, y) => (x - mx) * dx + (y - my) * dy, out = [];
            for (let k = 0; k < poly.length; k++) { const [x1, y1] = poly[k], [x2, y2] = poly[(k + 1) % poly.length], s1 = side(x1, y1), s2 = side(x2, y2);
                if (s1 <= 0) out.push([x1, y1]); if ((s1 < 0 && s2 > 0) || (s1 > 0 && s2 < 0)) { const t = s1 / (s1 - s2); out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); } }
            return out; };
        return pts.map((a, i) => { let poly = [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]];
            // les voisins les plus proches d'abord : la cellule rétrécit vite ; un site au-delà de 2 × le rayon de la cellule ne peut plus la couper
            const near = pts.map((b, j) => [j, (b.x - a.x) ** 2 + (b.y - a.y) ** 2]).filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]);
            for (const [j, d2] of near) { const r = Math.max(...poly.map(([x, y]) => (x - a.x) ** 2 + (y - a.y) ** 2)); if (d2 > 4 * r) break; if (d2 < 1e-6) continue; poly = clip(poly, a.x, a.y, pts[j].x, pts[j].y); if (poly.length < 3) break; }
            return poly; });
    }
    const coordIn = s => { const m = String(s ?? '').match(/(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*\)?\s*$/); if (!m) return null; const la = num(m[1]), lo = num(m[2]); return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [lo, la, String(s).replace(/\(?\s*-?\d{1,2}(?:[.,]\d+)?\s*[,;\s]\s*-?\d{1,3}(?:[.,]\d+)?\s*\)?\s*$/, '').trim() || String(s)] : null; };
    /** les paroisses du tableau : {name, lon, lat, v, has, notes} (sans position : dans « missing ») */
    function parishesOf(spec) {
        const agg = new Map(), missing = [];
        rowsOf(spec, 3000).forEach(r => { const label = String(r.label ?? r.zone ?? '').trim(); if (!label) return;
            const P = pickedOf(spec, label), c = P ? [Number(P.lon), Number(P.lat), label] : coordIn(label); if (!c) { if (missing.length < 40) missing.push(label.slice(0, 40)); return; }
            const k = fold(c[2]), e = agg.get(k) || {name: c[2], lon: c[0], lat: c[1], v: 0, has: false, notes: []}; const blank = r.s0 === undefined || r.s0 === null || String(r.s0).trim() === '';
            if (!blank) { e.v += num(r.s0); e.has = true; } if (r.note) e.notes.push(String(r.note).slice(0, 120)); agg.set(k, e); });
        return {list: [...agg.values()].slice(0, 1500), missing};
    }
    const cutT = (t, max, f) => { t = String(t); if (textW(t, f) <= max) return t; const n = Math.max(2, Math.ceil(max / f / .27) + 2); if (t.length > n) t = t.slice(0, n); while (t.length > 1 && textW(t + '…', f) > max) t = t.slice(0, -1); return t + '…'; };
    function parishMap(spec, W, fs) {
        const o = spec.o || {}, need0 = needBases(spec, W, ['fr-departements', 'monde-50m']); if (need0) return need0;
        const deps = loaded('fr-departements'), uid = 'dgm' + (++uidSeq), F = parishesOf(spec);
        const zone = o.frame === 'zone' && String(o.frameZone ?? '').trim() ? matchZone(deps, o.frameZone) : null;
        let list = zone ? F.list.filter(p => inZone(zone, p.lon, p.lat)) : F.list;
        let auto = null; // cadrage tout seul : les églises et une marge (au moins 3 km)
        if (!o.frame && o.fit !== false && list.length) { const lo = list.map(p => p.lon), la = list.map(p => p.lat), x0 = Math.min(...lo), x1 = Math.max(...lo), y0 = Math.min(...la), y1 = Math.max(...la), mx = Math.max(.04, (x1 - x0) * .12), my = Math.max(.03, (y1 - y0) * .12); auto = [x0 - mx, y0 - my, x1 + mx, y1 + my]; }
        const view = viewOf(o, auto || MAPS.fr.view);
        const legPos = o.legend === 'none' ? 'none' : 'bottom', w = W;
        const pr = fitProj(projOf(o, view), view, w, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)), h = pr.h; pr.allOutre = true;
        const ctx = loaded('monde-50m'), B = drawBase({...spec, o: {...o, borderColor: o.borderColor || '#ffffff'}}, deps, ctx, pr, w, h, () => ({fill: color(o.noData, '#e4e4e7'), title: ''}), uid);
        const pts = list.map(p => { const [x, y] = pr.p(p.lon, p.lat); return {...p, x, y}; }).filter(p => isF(p.x) && isF(p.y) && p.x > -w && p.x < 2 * w && p.y > -h && p.y < 2 * h);
        const cells = voronoi(pts, w, h), vals = pts.filter(p => p.has).map(p => p.v), sc = vals.length ? scaleOf(vals, o) : null, noData = color(o.noData, '#e4e4e7');
        // la découpe : le département choisi, sinon toutes les terres (les départements)
        const clipD = zone ? zonePath(zone, pr, w, h, false) : B.zones.map(x => x.d).join('');
        const line = color(o.borderColor, '#ffffff'), lw = clamp(num(o.borderWidth) || .8, .1, 6), unit = o.unit ? ' ' + String(o.unit).slice(0, 30) : '';
        let svg = `<g data-geo-map="${uid}">${B.svg}<defs><clipPath id="${uid}v"><path d="${clipD}"/></clipPath></defs><g clip-path="url(#${uid}c)"><g clip-path="url(#${uid}v)" stroke="${line}" stroke-width="${r2(lw)}" stroke-linejoin="round">`;
        pts.forEach((p, i) => { const c = cells[i]; if (!c || c.length < 3) return; p.area = Math.abs(c.reduce((s, [x, y], k) => { const [x2, y2] = c[(k + 1) % c.length]; return s + x * y2 - x2 * y; }, 0) / 2);
            p.cx = c.reduce((s, q) => s + q[0], 0) / c.length; p.cy = c.reduce((s, q) => s + q[1], 0) / c.length;
            svg += `<path class="dgm-z" d="M${c.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z" fill="${p.has && sc ? sc.color(p.v) : noData}"><title>${esc(`${p.name} : ${p.has ? fmt(p.v) + unit : i18n('pas de chiffre')}${p.notes.length ? '\n' + p.notes.join('\n') : ''}`)}</title></path>`; });
        svg += '</g>';
        // les limites des départements par-dessus, puis les églises
        if (o.parentLines !== false) svg += `<path d="${B.zones.map(x => x.d).join('')}" fill="none" stroke="${PARENT_LINE}" stroke-opacity=".55" stroke-width="${r2(clamp(lw * 1.4, .5, 3))}" stroke-linejoin="round" pointer-events="none"/>`;
        if (o.churches !== false) pts.forEach(p => { if (p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h) svg += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r2(clamp(fs * .18, 1.5, 4))}" fill="#1d1d1f" fill-opacity=".75" pointer-events="none"/>`; });
        // les noms (et chiffres) des paroisses : les plus grandes zones d'abord, sans se chevaucher
        const lab = o.labels || 'auto', lf = clamp(fs * .72 * (num(o.labelSize) || 1), 6, 40), placed = [];
        if (lab !== 'none') pts.filter(p => p.area && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h).sort((a, b) => b.area - a.area).slice(0, 400).forEach(p => {
            const lines = []; if (lab !== 'value') lines.push(p.name); if ((lab === 'value' || lab === 'both' || lab === 'auto') && p.has) lines.push(fmt(p.v) + (lab === 'auto' ? '' : unit)); if (!lines.length) return;
            const tw = Math.max(...lines.map(t => textW(t, lf))), th = lines.length * lf * 1.15; if (lab === 'auto' && (tw > Math.sqrt(p.area) * 1.4 || th > Math.sqrt(p.area))) return;
            const y0 = p.y + lf * .9, box = [p.x - tw / 2, y0 - lf * .6, p.x + tw / 2, y0 + th - lf * .5];
            if (box[0] < 0 || box[2] > w || placed.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return; placed.push(box);
            const fc = contrast(p.has && sc ? sc.color(p.v) : noData), halo = fc === '#ffffff' ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.7)';
            lines.forEach((t, i) => { svg += T(p.x, y0 + i * lf * 1.15, t, {anchor: 'middle', size: i ? lf * .92 : lf, weight: i ? 400 : 600, fill: fc, halo}); }); });
        svg += `</g><text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(attrOf(deps, ctx))}</text><rect data-geo-hit="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        let H = h;
        if (legPos !== 'none' && sc) { // la légende : les classes, ou le dégradé et quatre chiffres
            const title = [String(spec.series?.[0]?.name || '').slice(0, 60), o.unit ? `(${String(o.unit).slice(0, 30)})` : ''].filter(Boolean).join(' ');
            let leg = '', x = 0, y = title ? fs * 1.6 : 0; if (title) leg += T(0, fs * .7, title, {size: fs * .9, weight: 600});
            const items = sc.classes ? sc.cols.map((c, i) => ({c, t: i === 0 ? i18n('moins de {a}', {a: fmt(sc.br[0])}) : i === sc.cols.length - 1 ? i18n('{a} et plus', {a: fmt(sc.br[i - 1])}) : i18n('de {a} à moins de {b}', {a: fmt(sc.br[i - 1]), b: fmt(sc.br[i])})}))
                : [0, 1 / 3, 2 / 3, 1].map(t => { const v = sc.lo + (sc.hi - sc.lo) * t; return {c: sc.color(v), t: fmt(Math.round(v * 10) / 10)}; });
            if (pts.some(p => !p.has)) items.push({c: noData, t: i18n('pas de chiffre')});
            items.forEach(it => { const iw = fs * 1.9 + textW(it.t, fs * .85) + fs; if (x > 0 && x + iw > W) { x = 0; y += fs * 1.6; } leg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(fs * 1.4)}" height="${r1(fs)}" rx="2" fill="${it.c}" stroke="#0002"/>` + T(x + fs * 1.8, y + fs / 2, it.t, {size: fs * .85}); x += iw; });
            svg += `<g transform="translate(0 ${r1(h + fs * .9)})">${leg}</g>`; H = h + fs * .9 + y + fs * 1.4;
        }
        if (F.missing.length && o.showMissing !== false) { svg += T(0, H + fs * .9, cutT(i18n('⚠ Paroisses sans position : {list} — choisis-les dans la liste (onglet Données) ou écris « Nom 45.27, 1.77 »', {list: F.missing.slice(0, 10).join(', ') + (F.missing.length > 10 ? '…' : '')}), W, fs * .78), {size: fs * .78, fill: '#a5552a'}); H += fs * 1.6; }
        if (!pts.length) svg += T(w / 2, h / 2, i18n('Ajoute des paroisses (une ville de la liste, ou « Depuis l’app ») et leurs chiffres.'), {anchor: 'middle', size: fs, fill: '#555', halo: '#ffffffcc'});
        return {h: H, svg, geo: {uid, pr, w, h}, desc: i18n('Zones des paroisses : {n}.', {n: pl(pts.length, 'paroisse')})};
    }

    /* ═════════ 🧭 Carte des migrations ═════════ */
    /** un lieu → [lon, lat, nom] : coordonnées tapées, lieux choisis (spec.places), ou centre d'une zone du fond */
    function placeOf(spec, name, bases) {
        const s = String(name ?? '').trim(); if (!s) return null;
        const m = s.match(/(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*\)?\s*$/);
        if (m) { const la = num(m[1]), lo = num(m[2]); if (Math.abs(la) <= 90 && Math.abs(lo) <= 180) return [lo, la, s.replace(/\(?\s*-?\d{1,2}(?:[.,]\d+)?\s*[,;\s]\s*-?\d{1,3}(?:[.,]\d+)?\s*\)?\s*$/, '').trim() || s]; }
        const P = spec.places && typeof spec.places === 'object' ? spec.places[fold(s)] : null;
        if (P && Number.isFinite(Number(P.lat)) && Number.isFinite(Number(P.lon)) && Math.abs(P.lat) <= 90 && Math.abs(P.lon) <= 180) return [Number(P.lon), Number(P.lat), s];
        for (const b of bases) { const z = b && matchZone(b, s); if (z) return [z.label[0], z.label[1], s]; }
        return null;
    }
    function flowsOf(spec, bases) {
        const agg = new Map(), unknown = new Set(), pts = new Map();
        const hub = fold(spec.o?.hub || ''), hubDir = spec.o?.hubDir || ''; // ✳️ carte en étoile : seulement les liens d'un lieu
        rowsOf(spec).forEach(r => {
            const v = Math.max(0, num(r.value)); if (!v) return;
            if (hub) { const a = fold(r.from) === hub || fold(String(r.from ?? '').replace(/\s*\(.*$/, '')) === hub, b = fold(r.to) === hub || fold(String(r.to ?? '').replace(/\s*\(.*$/, '')) === hub; if (hubDir === 'in' ? !b : hubDir === 'out' ? !a : !(a || b)) return; }
            const a = placeOf(spec, r.from, bases), b = placeOf(spec, r.to, bases);
            if (!a && String(r.from ?? '').trim()) unknown.add(String(r.from).slice(0, 40)); if (!b && String(r.to ?? '').trim()) unknown.add(String(r.to).slice(0, 40));
            if (!a || !b) return; const ka = fold(a[2]), kb = fold(b[2]); if (ka === kb) return;
            const k = ka + '>' + kb, e = agg.get(k) || {a, b, v: 0, color: ''}; e.v += v; if (hex6(r.color)) e.color = r.color; agg.set(k, e);
            [[ka, a], [kb, b]].forEach(([kk, p]) => { const q = pts.get(kk) || {p, out: 0, in: 0}; pts.set(kk, q); }); pts.get(ka).out += v; pts.get(kb).in += v;
        });
        return {flows: [...agg.values()].sort((x, y) => y.v - x.v).slice(0, 500), points: [...pts.values()].slice(0, 2000), unknown: [...unknown]};
    }
    /** le cadrage qui montre tous les lieux (avec une marge), sinon celui de la carte */
    /** un cadrage serré (carte en étoile : quelques villages voisins) : 15 % de marge, au moins 5 km */
    function tightView(points) {
        if (!points.length) return null;
        const lo = points.map(x => x.p[0]), la = points.map(x => x.p[1]), w = Math.min(...lo), e = Math.max(...lo), s = Math.min(...la), n = Math.max(...la), dx = Math.max(.07, (e - w) * .15), dy = Math.max(.05, (n - s) * .15);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)];
    }
    function fitView(points, o) {
        if (!points.length) return null;
        let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; points.forEach(({p}) => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        const dx = Math.max(1.2, (e - w) * .18), dy = Math.max(.8, (n - s) * .18);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)];
    }
    function flowmap(spec, W, fs) {
        const o = spec.o || {}, M = MAPS[mapOf(o)], zb = zoneBaseOf(o); if (zb) { const w0 = needBases(spec, W, [zb]); if (w0) return w0; }
        // le fond et le fond autour sont nécessaires avant même de placer les lieux (les zones servent de lieux)
        const pre = viewOf(o), baseId0 = baseIdOf(o, pre), ctx0 = mapOf(o) === 'monde' || mapOf(o) === 'eu' ? 'monde-50m' : ctxIdOf(o, baseId0, pre);
        const wait0 = needBases(spec, W, [baseId0, ctx0, 'monde-110m']); if (wait0) return wait0;
        const bases = [loaded(baseId0), ctx0 ? loaded(ctx0) : null, loaded('monde-110m')].filter(Boolean);
        const F = flowsOf(spec, bases), auto = (!o.frame || o.frame === '') && o.fit !== false ? (String(o.hub || '').trim() ? tightView(F.points) : fitView(F.points, o)) : null; // ✳️ en étoile : au plus près des lieux
        let view = viewOf(o, auto || M.view);
        const baseId = baseIdOf(o, view), ctxId = ctxIdOf(o, baseId, view);
        const wait = needBases(spec, W, [baseId, ctxId]); if (wait) return wait;
        const base = loaded(baseId), ctx = ctxId ? loaded(ctxId) : null, uid = 'dgm' + (++uidSeq);
        const w = W, pr = fitProj(projOf(o, view), view, w, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)), h = pr.h;
        pr.allOutre = true;
        const zoneFill = color(o.zoneColor, LAND), B = drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, w, h, () => ({fill: zoneFill, title: ''}), uid);
        let svg = `<g data-geo-map="${uid}">${B.svg}<g clip-path="url(#${uid}c)">`;
        const max = Math.max(1, ...F.flows.map(f => f.v)), maxW = clamp(num(o.maxWidth) || 14, 1, 60), minW = clamp(num(o.minWidth) || 1.2, .3, maxW), curve = clamp(num(o.curve ?? 25), 0, 80) / 100;
        const base0 = color(o.flowColor, '#c0392b'), pal = DR.PALETTES[o.palette] || DR.PALETTES.vive, unit = String(o.unit || 'personnes').slice(0, 30), opa = clamp(num(o.opacity) || 75, 10, 100) / 100;
        const originIdx = new Map(); F.flows.forEach(f => { const k = fold(f.a[2]); if (!originIdx.has(k)) originIdx.set(k, originIdx.size); });
        const destIdx = new Map(); F.flows.forEach(f => { const k = fold(f.b[2]); if (!destIdx.has(k)) destIdx.set(k, destIdx.size); });
        const colOf = f => hex6(f.color) || (o.colorBy === 'origin' ? pal[originIdx.get(fold(f.a[2])) % pal.length] : o.colorBy === 'dest' ? pal[destIdx.get(fold(f.b[2])) % pal.length] : base0);
        // 〰 faisceaux : les flux proches et dans le même sens regroupés en câbles (o.bundle : force, 0 = sans)
        const bund = clamp(num(o.bundle), 0, 100) / 100, BF = bund > 0 ? (() => { const segs = [], at = new Map(); F.flows.forEach((f, i) => { const a = pr.p(f.a[0], f.a[1]), b = pr.p(f.b[0], f.b[1]); if ([...a, ...b].every(Number.isFinite) && Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1) { at.set(i, segs.length); segs.push([a[0], a[1], b[0], b[1], f.v]); } }); const P = bundleFlows(segs, {strength: bund}); return i => (at.has(i) ? P[at.get(i)] : null); })() : null;
        // les plus gros flux d'abord : les petits restent visibles par-dessus
        F.flows.forEach((f, fi) => {
            const [x1, y1] = pr.p(f.a[0], f.a[1]), [x2, y2] = pr.p(f.b[0], f.b[1]); if (![x1, y1, x2, y2].every(Number.isFinite)) return;
            const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 1) return;
            const sw = Math.max(minW, maxW * f.v / max), cx = (x1 + x2) / 2 - dy * curve, cy = (y1 + y2) / 2 + dx * curve, c = colOf(f);
            const head = o.arrows === false ? 0 : Math.min(len * .45, Math.max(6, sw * 2.2)), t1 = clamp(1 - head / (len * 1.05), .05, 1);
            const bp = BF && BF(fi);
            if (bp) { // le câble : la ligne du faisceau, raccourcie de la pointe, puis la pointe dans le sens du dernier bout
                const cut = cutEnd(bp, head * 1.05), tip0 = `${f.a[2]} → ${f.b[2]} : ${fmt(f.v)} ${unitFor(f.v, unit)}`;
                svg += `<g class="dgm-f" data-bundled="1"><title>${esc(tip0)}</title><path d="${polyPath(cut.pts)}" fill="none" stroke="${c}" stroke-opacity="${r2(opa)}" stroke-width="${r2(sw)}" stroke-linecap="round" stroke-linejoin="round"/>`;
                if (head) { const hw = Math.max(sw * 1.1, head * .55), ex = cut.x, ey = cut.y, ux = cut.ux, uy = cut.uy; svg += `<path d="M${r1(x2)} ${r1(y2)}L${r1(ex - uy * hw)} ${r1(ey + ux * hw)}L${r1(ex + uy * hw)} ${r1(ey - ux * hw)}Z" fill="${c}" fill-opacity="${r2(Math.min(1, opa + .1))}"/>`; }
                svg += '</g>'; return;
            }
            const q = t => [(1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2];
            const [ex, ey] = q(t1), [qx, qy] = [(1 - t1) * x1 + t1 * cx, (1 - t1) * y1 + t1 * cy]; // point de contrôle de la courbe raccourcie (de Casteljau)
            const tip = `${f.a[2]} → ${f.b[2]} : ${fmt(f.v)} ${unitFor(f.v, unit)}`;
            svg += `<g class="dgm-f"><title>${esc(tip)}</title><path d="M${r1(x1)} ${r1(y1)}Q${r1(qx)} ${r1(qy)} ${r1(ex)} ${r1(ey)}" fill="none" stroke="${c}" stroke-opacity="${r2(opa)}" stroke-width="${r2(sw)}" stroke-linecap="round"/>`;
            if (head) { const tx = x2 - ex, ty = y2 - ey, tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl, hw = Math.max(sw * 1.1, head * .55);
                svg += `<path d="M${r1(x2)} ${r1(y2)}L${r1(ex - uy * hw)} ${r1(ey + ux * hw)}L${r1(ex + uy * hw)} ${r1(ey - ux * hw)}Z" fill="${c}" fill-opacity="${r2(Math.min(1, opa + .1))}"/>`; }
            svg += '</g>';
        });
        // les lieux : un rond (plus gros quand plus de monde part ou arrive) et leur nom
        const maxP = Math.max(1, ...F.points.map(p => p.in + p.out)), placed = [], lf = clamp(fs * .8 * (num(o.labelSize) || 1), 6, 40), dotC = color(o.dotColor, '#1d1d1f');
        const pts = F.points.map(p => { const [x, y] = pr.p(p.p[0], p.p[1]); return {...p, x, y, r: o.dots === false ? 0 : 2 + Math.sqrt((p.in + p.out) / maxP) * clamp(num(o.dotSize) || 7, 1, 30)}; }).filter(p => Number.isFinite(p.x) && p.x >= -5 && p.x <= w + 5 && p.y >= -5 && p.y <= h + 5).sort((a, b) => (b.in + b.out) - (a.in + a.out));
        pts.forEach(p => { if (p.r) svg += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(p.r)}" fill="#ffffff" stroke="${dotC}" stroke-width="1.2"><title>${esc(`${p.p[2]} : ${plural(p.out, 'départ')}, ${plural(p.in, 'arrivée ici', 'arrivées ici')}`)}</title></circle>`; });
        if (o.placeLabels !== 'none') pts.forEach((p, i) => {
            if (i >= (o.placeLabels === 'big' ? 12 : 150) || placed.length > 120) return; // au plus 150 noms essayés : rien ne fige
            const t = p.p[2], tw = textW(t, lf); let bx = p.x + p.r + 3, anchor = 'start'; if (bx + tw > w - 2) { bx = p.x - p.r - 3; anchor = 'end'; }
            const box = anchor === 'start' ? [bx, p.y - lf * .6, bx + tw, p.y + lf * .6] : [bx - tw, p.y - lf * .6, bx, p.y + lf * .6];
            if (placed.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return; placed.push(box);
            svg += T(bx, p.y, t, {size: lf, anchor, weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'});
        });
        svg += `</g><text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(attrOf(base, ctx))}</text><rect data-geo-hit="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        let H = h;
        if (o.legend !== 'none' && F.flows.length) { // trois épaisseurs et leur nombre
            const vals = [...new Set([max, Math.round(max / 2), Math.max(1, Math.round(max / 6))])].filter(v => v > 0);
            let x = 0, leg = '', y = Math.max(fs * .9, maxW / 2 + 1);
            vals.forEach(v => { const sw = Math.max(minW, maxW * v / max); leg += `<line x1="${r1(x + sw / 2)}" x2="${r1(x + fs * 3 + sw / 2)}" y1="${r1(y)}" y2="${r1(y)}" stroke="${base0}" stroke-opacity="${r2(opa)}" stroke-width="${r2(sw)}" stroke-linecap="round"/>` + T(x + fs * 3 + sw + 6, y, `${fmt(v)} ${unitFor(v, unit)}`, {size: fs * .85}); x += fs * 3 + sw + 6 + textW(`${fmt(v)} ${unitFor(v, unit)}`, fs * .85) + fs * 1.4; });
            svg += `<g transform="translate(${r1(Math.max(0, (W - x) / 2))} ${r1(h + fs * .6)})">${leg}</g>`; H += y * 2 + fs * .8;
        }
        if (F.unknown.length && o.showMissing !== false) { svg += T(0, H + fs * .7, i18n('⚠ Lieux sans position : {list} — « Depuis l’app » → Lieux', {list: F.unknown.slice(0, 10).join(', ') + (F.unknown.length > 10 ? '…' : '')}), {size: fs * .78, fill: '#a5552a'}); H += fs * 1.5; }
        if (!F.flows.length) svg += T(w / 2, h / 2, 'Ajoute des flux : départ, arrivée, combien.', {anchor: 'middle', size: fs, fill: '#555', halo: '#ffffffcc'});
        return {h: H, svg, geo: {uid, pr, w, h}};
    }

    /* ═════════ ⚪ Carte à symboles proportionnels : un rond par lieu (ou par zone), sa surface suit le chiffre ═════════ */
    /** les ronds : [lon, lat, nom, valeur, notes] ; par zone (département…) quand o.byZone, au centre de la zone */
    function bubblesOf(spec, bases, base) {
        const agg = new Map(), unknown = [];
        rowsOf(spec).forEach(r => {
            const label = String(r.label ?? '').trim(), v = num(r.s0); if (!label || !(v > 0)) return;
            const p = placeOf(spec, label, bases); if (!p) { if (unknown.length < 40) unknown.push(label.slice(0, 40)); return; }
            let key = fold(p[2]), at = p;
            if (spec.o?.byZone && base) { const z = base.zones.find(zz => inZone(zz, p[0], p[1])) || matchZone(base, label); if (z) { key = 'z:' + z.i; at = [z.label[0], z.label[1], z.name]; } }
            const e = agg.get(key) || {p: at, v: 0, notes: [], n: 0}; e.v += v; e.n++; if (r.note) e.notes.push(String(r.note).slice(0, 80)); agg.set(key, e);
        });
        return {pts: [...agg.values()].sort((a, b) => b.v - a.v).slice(0, 3000), unknown};
    }
    function bubblemap(spec, W, fs) {
        const o = spec.o || {}, M = MAPS[mapOf(o)], zb = zoneBaseOf(o); if (zb) { const w0 = needBases(spec, W, [zb]); if (w0) return w0; }
        const pre = viewOf(o), baseId0 = baseIdOf(o, pre), ctx0 = mapOf(o) === 'monde' || mapOf(o) === 'eu' ? 'monde-50m' : ctxIdOf(o, baseId0, pre);
        const wait0 = needBases(spec, W, [baseId0, ctx0, 'monde-110m']); if (wait0) return wait0;
        const bases = [loaded(baseId0), ctx0 ? loaded(ctx0) : null, loaded('monde-110m')].filter(Boolean);
        const B0 = bubblesOf(spec, bases, loaded(baseId0)), auto = (!o.frame || o.frame === '') && o.fit !== false ? fitView(B0.pts, o) : null;
        const view = viewOf(o, auto || M.view), baseId = baseIdOf(o, view), ctxId = ctxIdOf(o, baseId, view);
        const wait = needBases(spec, W, [baseId, ctxId]); if (wait) return wait;
        const base = loaded(baseId), ctx = ctxId ? loaded(ctxId) : null, uid = 'dgm' + (++uidSeq);
        const F = baseId === baseId0 ? B0 : bubblesOf(spec, bases, base);
        const w = W, pr = fitProj(projOf(o, view), view, w, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)), h = pr.h; pr.allOutre = true;
        const zoneFill = color(o.zoneColor, LAND), Bd = drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, w, h, () => ({fill: zoneFill, title: ''}), uid);
        const max = Math.max(1, ...F.pts.map(p => p.v)), maxR = clamp(num(o.maxRadius) || Math.min(w, h) * .07, 3, 200), unit = String(o.unit || '').slice(0, 30), c0 = color(o.bubbleColor, '#e15759'), opa = clamp(num(o.opacity) || 60, 10, 100) / 100;
        const rad = v => Math.max(1.5, maxR * Math.sqrt(v / max));
        let svg = `<g data-geo-map="${uid}">${Bd.svg}<g clip-path="url(#${uid}c)">`;
        const pts = F.pts.map(p => { const [x, y] = pr.p(p.p[0], p.p[1]); return {...p, x, y, r: rad(p.v)}; }).filter(p => Number.isFinite(p.x) && p.x > -p.r && p.x < w + p.r && p.y > -p.r && p.y < h + p.r);
        pts.forEach(p => { svg += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(p.r)}" fill="${c0}" fill-opacity="${r2(opa)}" stroke="#ffffff" stroke-width="1" class="dgm-b"><title>${esc(`${p.p[2]} : ${fmt(p.v)}${unit ? ' ' + unitFor(p.v, unit) : ''}${p.notes.length ? '\n' + p.notes.slice(0, 6).join('\n') : ''}`)}</title></circle>`; });
        const placed = [], lf = clamp(fs * .78 * (num(o.labelSize) || 1), 6, 40);
        if (o.placeLabels !== 'none') pts.slice(0, o.placeLabels === 'all' ? 200 : 15).forEach(p => {
            const t = o.valueLabels === false ? p.p[2] : `${p.p[2]} ${fmt(p.v)}`, tw = textW(t, lf), box = [p.x - tw / 2, p.y - lf * .6, p.x + tw / 2, p.y + lf * .6];
            if (placed.some(b => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return; placed.push(box);
            svg += T(p.x, p.y, t, {size: lf, anchor: 'middle', weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        svg += `</g><text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(attrOf(base, ctx))}</text><rect data-geo-hit="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        let H = h;
        if (o.legend !== 'none' && pts.length) { // ronds emboîtés : trois valeurs rondes
            const nice = v => { const m = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(k => k * m).filter(x => x <= v).pop() || v; };
            const vals = [...new Set([nice(max), nice(max / 4), nice(max / 16)])].filter(v => v >= 1 || max < 1).slice(0, 3), R0 = rad(vals[0]), cx = R0 + 4, by = h + fs * .8 + R0 * 2;
            let leg = '';
            // les chiffres gardent leur place, ou descendent un peu : sur un petit écran, ils se touchaient
            const lsz = fs * .82, mots = vals.map(v => `${fmt(v)}${unit ? ' ' + unitFor(v, unit) : ''}`); let ly = -Infinity, large = 0;
            vals.forEach((v, i) => { const r = rad(v), yv = by - 2 * r; ly = Math.max(yv, ly + lsz * 1.25); large = Math.max(large, textW(mots[i], lsz)); leg += `<circle cx="${r1(cx)}" cy="${r1(by - r)}" r="${r1(r)}" fill="none" stroke="#55606e" stroke-width="1"/><polyline points="${r1(cx)},${r1(yv)} ${r1(cx + R0 + 3)},${r1(yv)} ${r1(cx + R0 + 10)},${r1(ly)}" fill="none" stroke="#55606e" stroke-dasharray="2 2" stroke-width=".8"/>` + T(cx + R0 + 14, ly, mots[i], {size: lsz}); });
            let bas = Math.max(by, ly);
            const title = String(spec.series?.[0]?.name || o.legendTitle || '').slice(0, 60); if (title) { const ts = fs * .9, tx = Math.max(cx + R0 * 2 + fs * 5, cx + R0 + 14 + large + fs * 1.2), cote = tx + textW(title, ts) <= w; if (!cote) bas += ts * 1.7; leg += cote ? T(tx, by - R0, title, {size: ts, weight: 600}) : T(4, bas, title, {size: ts, weight: 600}); }
            svg += `<g data-dgm-legend="">${leg}</g>`; H = bas + fs * .6;
        }
        if (F.unknown.length && o.showMissing !== false) { svg += T(0, H + fs * .7, i18n('⚠ Lieux sans position : {list} — tape « Nom 48.11, -1.68 » ou « Depuis l’app »', {list: F.unknown.slice(0, 10).join(', ') + (F.unknown.length > 10 ? '…' : '')}), {size: fs * .78, fill: '#a5552a'}); H += fs * 1.5; }
        if (!F.pts.length) svg += T(w / 2, h / 2, 'Ajoute des lieux (ou des zones) et leurs chiffres.', {anchor: 'middle', size: fs, fill: '#555', halo: '#ffffffcc'});
        return {h: H, svg, geo: {uid, pr, w, h}, desc: i18n('Carte à symboles proportionnels : {n} ronds, le plus gros vaut {max}.', {n: pts.length, max: fmt(max)})};
    }

    /* ═════════ Réglages, exemples ═════════ */
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    /** 🌍 les listes de niveaux possibles d'un pays (une case « Niveau de détail » par liste) */
    const PAYS_COMBOS = () => { const m = new Map(); ['ZZ', 'US', ...PAYS_REG, ...PAYS_NUTS, ...Object.keys(PAYS_LV)].forEach(cc => [false, true].forEach(com => { const L = paysLevels(cc, com); if (L.length > 1) m.set(keyOfLevels(L), L); })); return [...m]; }; // 🏘 avec ou sans les communes installées
    /** 🌍 la case « Pays » : les raccourcis, puis tous les pays (pays/index.json) ; q : le texte cherché */
    function paysGroups(s, q = '') {
        const cur = paysOf(s?.o), k = fold(q), hit = c => { if (!k) return true; const e = paysEntry(c); return fold(paysName(c)).includes(k) || c.toLowerCase() === k || !!e?.a?.some(a => a.includes(k)); };
        if (!paysIdx) paysIndex().catch(() => {});
        const short = PAYS_SHORT.filter(c => c === cur || hit(c)), all = (paysIdx || []).map(x => x.c).filter(c => c === cur || hit(c)); // « Tous les pays » : vraiment tous, raccourcis compris (on y cherche par ordre alphabétique)
        if (!paysIdx && !PAYS_SHORT.includes(cur)) all.push(cur);
        return [[i18n('Raccourcis'), short.map(c => [c, paysName(c)])], ...(all.length ? [[i18n('Tous les pays'), all.map(c => [c, paysName(c)])]] : [])].filter(g => g[1].length);
    }
    // la case de recherche au-dessus de la liste des pays (heritage-diagrams.js : select avec « search ») : la liste se resserre ; Entrée choisit le premier
    if (typeof document !== 'undefined') {
        const fill = inp => { const sel = (inp.closest('label') || inp.parentElement)?.querySelector('select[data-opt="country"]'); /* la case est parfois habillée (.ui-search) */ if (!sel) return null; const cur = sel.value;
            sel.innerHTML = paysGroups({o: {country: cur}}, inp.value).map(([gl, ch]) => `<optgroup label="${esc(gl)}">${ch.map(([c, n]) => `<option value="${esc(c)}"${c === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join(''); return sel; };
        document.addEventListener('input', e => { const inp = e.target.closest?.('[data-opt-filter="country"]'); if (!inp) return; fill(inp); paysIndex().then(() => fill(inp)).catch(() => {}); });
        document.addEventListener('keydown', e => { const inp = e.target.closest?.('[data-opt-filter="country"]'); if (!inp || e.key !== 'Enter') return; e.preventDefault(); const sel = fill(inp); if (!sel) return;
            const k = fold(inp.value), first = [...sel.options].find(op => !k || fold(op.textContent).includes(k) || op.value.toLowerCase() === k) || sel.options[0]; if (!first || first.value === sel.value) return; sel.value = first.value; sel.dispatchEvent(new Event('input', {bubbles: true})); sel.dispatchEvent(new Event('change', {bubbles: true})); });
    }
    /** la phrase d'une projection sous son menu : « ✓ … · ✗ … » en couleurs (les ✨ Surprenantes), sinon ce qu'elle garde juste */
    function projHintHtml(k) {
        const p = PROJS.find(x => x[0] === k); if (!p) return '';
        const t = i18n(p[3]), m = t.match(/^✓\s*(.+?)\s*·\s*✗\s*(.+)$/);
        return `<small class="ui-hint h-prj-pc">${PROJ_TAGS[k] ? `<b>${esc(i18n(PROJ_TAGS[k]))}</b> — ` : ''}${m ? `<b class="h-prj-ok">✓</b> ${esc(m[1])} · <b class="h-prj-ko">✗</b> ${esc(m[2])}` : esc(t)}</small>`;
    }
    const mapOpts = ({parishes = false} = {}) => [ // parishes : le niveau « Paroisses » (carte colorée par zones seulement)
        C('map', 'Carte', 'select', {choices: Object.entries(MAPS).map(([k, m]) => [k, m.label]), def: 'fr'}),
        C('country', 'Pays', 'select', {def: 'DE', search: 'Chercher un pays…', groups: paysGroups, choices: PAYS_SHORT.map(c => [c, PAYS_FR[c]]), when: s => mapOf(s.o || {}) === 'pays'}),
        ...PAYS_COMBOS().map(([key, L]) => C('level', 'Niveau de détail', 'select', {choices: L.map(([l, , n]) => [l, n]), when: s => mapOf(s.o || {}) === 'pays' && paysKey(paysOf(s.o)) === key})),
        C('cmw', '', 'html', {html: s => CMW()?.offerHtml?.(paysOf(s.o)) || '', when: s => mapOf(s.o || {}) === 'pays'}), // 🏘 « ⤓ Télécharger les communes de… (≈ X Mo) » / installées · 🗑
        C('frame', 'Partie de la carte (cadrage)', 'select', {choices: [['', 'Le pays entier'], ['custom', '✋ Mon cadrage (souris ou cadre tracé)']], when: s => mapOf(s.o || {}) === 'pays'}),
        ...Object.entries(MAPS).filter(([k, m]) => k !== 'pays' && m.levels.length > 1).map(([k, m]) => C('level', 'Niveau de détail', 'select', {choices: m.levels.filter(([l]) => parishes || l !== 'par').map(([l, , n]) => [l, n]), ...(k === 'fr' ? {groups: levelGroups} : {}), when: s => mapOf(s.o || {}) === k})),
        C('decoupageYear', 'Année (choisit le découpage ; vide = la fin de la période des chiffres)', 'number', {min: 1700, max: 2100, when: s => mapOf(s.o || {}) === 'fr' && !!AUTO_LV[s.o?.level]}),
        ...Object.keys(MAPS).filter(k => k !== 'pays').map(k => C('frame', 'Partie de la carte (cadrage)', 'select', {choices: [['', k === 'fr' ? 'France entière' : k === 'monde' ? 'Le monde entier' : k === 'lu' ? 'Luxembourg entier' : `${MAPS[k].label} entière`], ...framesOf(k).map(([f, n]) => [f, n]),
            ...(MAPS[k].zoneWord ? [['zone', `📍 Zoomer sur ${MAPS[k].zoneWord[0]}…`]] : []), ['custom', '✋ Mon cadrage (souris ou cadre tracé)']], when: s => mapOf(s.o || {}) === k})),
        ...Object.entries(MAPS).filter(([, m]) => m.zoneWord).map(([k, m]) => C('frameZone', `${m.zoneWord[1]} (nom ou numéro : ${m.zoneWord[3]})`, 'text', {when: s => mapOf(s.o || {}) === k && s.o?.frame === 'zone'})),
        C('view', 'Mon cadrage : ouest, sud, est, nord (degrés)', 'text', {when: s => s.o?.frame === 'custom'}),
        C('proj', 'Projection', 'select', {choices: [['', 'Automatique'], ...PROJS.map(p => [p[0], p[1]])], groups: projChoices}), // 🧭 rangées en groupes ; aussi dans ⚙️ Personnaliser → 🧭 Projection (heritage-diagram-projections.js)
        C('projHint', '', 'html', {html: s => projHintHtml(s.o?.proj)}), // ✓ ce qu'elle fait bien · ✗ ce qu'elle fait mal (les ✨ Surprenantes), ou ce qu'elle garde juste
        C('projSouth', 'Orientation', 'select', {choices: [['', '⬆ Nord en haut'], ['1', '⬇ Sud en haut']]}), // ⬇ toutes les projections, tournées de 180° ; une rose des vents montre le nord
        C('projSouthHint', '', 'html', {html: s => `<small class="ui-hint h-prj-pc">${isSouth(s.o) ? `<b class="h-prj-ok">✓</b> ${esc(i18n('un autre regard sur le monde, comme certaines cartes anciennes'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('déroutant au premier coup d’œil ; les textes restent droits'))}` : `<b class="h-prj-ok">✓</b> ${esc(i18n('la carte comme on a l’habitude de la lire'))} · <b class="h-prj-ko">✗</b> ${esc(i18n('une habitude, pas une vérité : la Terre n’a pas de haut'))}`}</small>`}),
        C('insets', 'Outre-mer en encarts', 'check', {def: true, when: s => mapOf(s.o || {}) === 'fr' && !s.o?.frame}), // 🔍 et ⚙️ Personnaliser → Zooms et îles (o.isles, o.zooms)
        ...[['pc', l => l !== 'reg' && l !== 'par'], ['none', l => l === 'reg']].map(([def, ok]) => C('idf', 'Encart zoomé sur l’Île-de-France', 'select', {choices: [['none', 'Aucun'], ['pc', 'Paris et petite couronne'], ['idf', 'Toute l’Île-de-France']], def, when: s => mapOf(s.o || {}) === 'fr' && ok(levelOf(s.o || {})[0]) && !Array.isArray(s.o?.zooms)})), // 🔍 des zooms choisis : ils remplacent ce menu
        ...Object.entries(MAPS).filter(([, m]) => m.zoneWord).map(([k, m]) => C('parentLines', `Limites ${m.zoneWord[2]} par-dessus les communes`, 'check', {def: true, when: s => mapOf(s.o || {}) === k && levelOf(s.o || {})[0] === 'com'})),
        C('parentLines', 'Limites des États par-dessus les comtés', 'check', {def: true, when: s => mapOf(s.o || {}) === 'pays' && levelOf(s.o || {})[0] === 'cty'}),
        C('parentW', 'Épaisseur des limites par-dessus', 'range', {min: .4, max: 8, step: .1, def: 1.7, when: s => ['com', 'cty'].includes(levelOf(s.o || {})[0]) && s.o?.parentLines !== false}),
        C('parentC', 'Couleur des limites par-dessus', 'color', {def: '#111111', when: s => ['com', 'cty'].includes(levelOf(s.o || {})[0]) && s.o?.parentLines !== false}),
        C('context', 'Pays voisins en gris', 'check', {def: true, when: s => !!MAPS[mapOf(s.o || {})].ctx}),
        C('sea', 'Mer en couleur', 'check', {def: true}), C('seaColor', 'Couleur de la mer', 'color', {def: SEA, when: s => s.o?.sea !== false}),
        C('height', 'Hauteur du dessin (px, vide = selon la carte)', 'number', {min: 120, max: 3000})];
    const CHORO_OPTS = [...mapOpts({parishes: true}),
        C('churches', 'Un point à chaque église', 'check', {def: true, when: s => levelOf(s.o || {})[0] === 'par'}), C('parentLines', 'Limites des départements par-dessus les paroisses', 'check', {def: true, when: s => levelOf(s.o || {})[0] === 'par'}),
        C('fit', 'Cadrer tout seul sur les paroisses', 'check', {def: true, when: s => levelOf(s.o || {})[0] === 'par' && !s.o?.frame}),
        C('colorMode', 'Couleurs', 'select', {choices: [['', 'Dégradé continu'], ['classes', 'Par classes (tranches)'], ['diverge', 'Couleurs divergentes (au-dessous / au-dessus d’un centre)']]}),
        C('divCentre', 'Le centre (couleur neutre)', 'select', {choices: [['', 'La moyenne'], ['median', 'La médiane'], ['value', 'Une valeur que je tape…']], when: s => s.o?.colorMode === 'diverge'}),
        C('divValue', 'Valeur du centre', 'number', {when: s => s.o?.colorMode === 'diverge' && s.o?.divCentre === 'value'}),
        C('divRamp', 'Couleurs de part et d’autre', 'select', {choices: [['', 'Bleu (au-dessous) ↔ rouge (au-dessus)'], ['vertviolet', 'Vert ↔ violet'], ['brunvert', 'Brun ↔ bleu-vert']], when: s => s.o?.colorMode === 'diverge'}),
        C('ramp', 'Gamme de couleurs', 'select', {when: s => s.o?.colorMode !== 'diverge', choices: [['', 'Bleus'], ['verts', 'Verts'], ['oranges', 'Oranges'], ['rouges', 'Rouges'], ['violets', 'Violets'], ['jaunerouge', 'Du jaune au rouge'], ['bleurouge', 'Du bleu au rouge (écarts)'], ['sepia', 'Sépia (ancien)'], ['gris', 'Gris'], ['perso', 'Mes deux couleurs…'], ['classe', 'Une couleur par classe…']]}),
        ...CLASSES0.map((c, i) => C(`cl${i}`, `Couleur de la classe ${i + 1}`, 'color', {def: c, when: s => s.o?.ramp === 'classe' && s.o?.colorMode !== 'diverge' && i < (s.o?.colorMode === 'classes' ? nClasses(s.o) : 4)})),
        C('lowColor', 'Couleur des petits chiffres', 'color', {def: '#eef4fb', when: s => s.o?.ramp === 'perso'}), C('highColor', 'Couleur des grands chiffres', 'color', {def: '#08306b', when: s => s.o?.ramp === 'perso'}),
        C('classes', 'Nombre de classes', 'range', {min: 2, max: 9, def: 5, when: s => s.o?.colorMode === 'classes'}),
        C('method', 'Découpage des classes', 'select', {choices: [['', 'Autant de zones dans chaque classe (quantiles)'], ['equal', 'Classes de même largeur'], ['jenks', 'Seuils naturels (Jenks)'], ['manual', 'Mes seuils…']], when: s => s.o?.colorMode === 'classes'}),
        C('breaks', 'Mes seuils (ex. 5; 10; 50)', 'text', {when: s => s.o?.colorMode === 'classes' && s.o?.method === 'manual'}),
        C('legWords', 'Mes mots dans la légende, un par classe (ex. luge; manteau; pull)', 'text', {when: s => s.o?.colorMode === 'classes'}), C('legNums', 'Garder aussi les chiffres à côté de mes mots', 'check', {def: true, when: s => s.o?.colorMode === 'classes' && !!String(s.o?.legWords || '').trim()}),
        C('logScale', 'Échelle logarithmique (très grands écarts)', 'check', {when: s => !s.o?.colorMode}),
        C('noData', 'Couleur des zones sans chiffre', 'color', {def: '#e4e4e7'}), C('borderColor', 'Couleur des limites', 'color', {def: '#ffffff'}),
        C('borderWidth', 'Épaisseur des limites', 'range', {min: .1, max: 4, step: .1, def: .8, when: s => !['com', 'cty'].includes(levelOf(s.o || {})[0])}), C('borderWidth', 'Épaisseur des limites des comtés', 'range', {min: .1, max: 3, step: .05, def: .3, when: s => levelOf(s.o || {})[0] === 'cty'}), C('borderWidth', 'Épaisseur des limites des communes', 'range', {min: .1, max: 2, step: .05, def: .2, when: s => levelOf(s.o || {})[0] === 'com'}),
        C('labels', 'Étiquettes', 'select', {choices: [['', 'Automatiques (là où il y a la place)'], ['name', 'Noms des zones'], ['value', 'Chiffres'], ['both', 'Noms et chiffres'], ['none', 'Aucune']]}),
        C('labelSize', 'Taille des étiquettes', 'range', {min: .5, max: 2.5, step: .1, def: 1}), C('unit', 'Unité (ex. : naissances, %)'),
        C('hoverAll', 'Bulle aussi sur les zones sans chiffre', 'check', {def: true, when: s => levelOf(s.o || {})[0] !== 'com'}), C('hoverAll', 'Bulle aussi sur les communes sans chiffre (plus lent)', 'check', {def: false, when: s => levelOf(s.o || {})[0] === 'com'}), C('showMissing', 'Signaler les lignes pas trouvées sur la carte', 'check', {def: true})];
    const FLOW_OPTS = [...mapOpts(), C('fit', 'Cadrer tout seul sur les lieux', 'check', {def: true, when: s => !s.o?.frame}),
        C('hub', 'Carte en étoile : seulement les liens de ce lieu (vide = tous les flux)'), C('hubDir', 'Liens montrés', 'select', {choices: [['', 'Ceux qui arrivent et ceux qui partent'], ['in', 'Seulement ceux qui arrivent'], ['out', 'Seulement ceux qui partent']], when: s => !!String(s.o?.hub || '').trim()}),
        C('maxWidth', 'Épaisseur du plus gros flux', 'range', {min: 2, max: 50, def: 14}), C('minWidth', 'Épaisseur du plus petit flux', 'range', {min: .3, max: 10, step: .1, def: 1.2}),
        C('curve', 'Courbure des flèches', 'range', {unit: '%', min: 0, max: 60, def: 25, when: s => !(num(s.o?.bundle) > 0)}), C('bundle', 'Faisceaux : regrouper les flux proches en câbles (force)', 'range', {unit: '%', min: 0, max: 100, step: 5, def: 0}), C('arrows', 'Pointes de flèche', 'check', {def: true}), C('opacity', 'Opacité des flèches', 'range', {unit: '%', min: 10, max: 100, def: 75}),
        C('colorBy', 'Couleur des flèches', 'select', {choices: [['', 'Une seule couleur'], ['origin', 'Selon le lieu de départ'], ['dest', 'Selon le lieu d’arrivée']]}), C('flowColor', 'Couleur (une seule)', 'color', {def: '#c0392b', when: s => !s.o?.colorBy}),
        C('dots', 'Ronds sur les lieux', 'check', {def: true}), C('dotSize', 'Taille des ronds', 'range', {min: 1, max: 30, def: 7}), C('dotColor', 'Couleur du tour des ronds', 'color', {def: '#1d1d1f'}),
        C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Tous (sans se chevaucher)'], ['big', 'Les 12 plus importants'], ['none', 'Aucun']]}), C('labelSize', 'Taille des noms', 'range', {min: .5, max: 2.5, step: .1, def: 1}),
        C('zoneColor', 'Couleur des terres', 'color', {def: LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'}), C('unit', 'Unité (ex. : personnes)'), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true})];
    const BUBBLE_OPTS = [...mapOpts(), C('fit', 'Cadrer tout seul sur les lieux', 'check', {def: true, when: s => !s.o?.frame}), C('byZone', 'Regrouper par zone (un rond au centre de chaque zone du fond)', 'check'),
        C('maxRadius', 'Rayon du plus gros rond (px, vide = auto)', 'number', {min: 3, max: 200}), C('bubbleColor', 'Couleur des ronds', 'color', {def: '#e15759'}), C('opacity', 'Opacité des ronds', 'range', {unit: '%', min: 10, max: 100, def: 60}),
        C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les 15 plus gros (sans se chevaucher)'], ['all', 'Tous (sans se chevaucher)'], ['none', 'Aucun']]}), C('valueLabels', 'Chiffre à côté du nom', 'check', {def: true}), C('labelSize', 'Taille des noms', 'range', {min: .5, max: 2.5, step: .1, def: 1}),
        C('zoneColor', 'Couleur des terres', 'color', {def: LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'}), C('unit', 'Unité (ex. : naissances)'), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true})];
    const BUBBLE_SAMPLE = () => ({o: {title: i18n('Où sont nés mes ancêtres'), subtitle: i18n('un rond par commune'), map: 'fr', level: 'dep', unit: i18n('naissances')}, series: [{name: i18n('Naissances')}],
        places: Object.fromEntries(Object.entries(CITY).map(([n, [lat, lon]]) => [fold(n), {lat, lon, n}])),
        rows: [['Rennes', 46], ['Vitré', 28], ['Fougères', 17], ['Nantes', 12], ['Laval', 9], ['Saint-Brieuc', 7], ['Paris', 6], ['Brest', 3], ['Le Havre', 2], ['Lyon', 1]].map(([label, s0]) => ({label, s0}))});
    const CHORO_SAMPLE = () => ({o: {title: i18n('Où sont nés mes ancêtres'), subtitle: i18n('naissances par département'), map: 'fr', level: 'dep', unit: i18n('naissances'), colorMode: 'classes', classes: 5, ramp: 'oranges', labels: ''},
        series: [{name: 'Naissances'}], rows: [['Ille-et-Vilaine', 42], ['Côtes-d’Armor', 25], ['Morbihan', 18], ['Loire-Atlantique', 15], ['Finistère', 12], ['Paris', 11], ['Mayenne', 9], ['Manche', 7], ['Maine-et-Loire', 6], ['Calvados', 3], ['Sarthe', 4], ['Gironde', 3], ['Rhône', 2], ['Bouches-du-Rhône', 2], ['Nord', 1], ['Guadeloupe', 1]].map(([label, s0]) => ({label, s0}))});
    const CITY = {Rennes: [48.1147, -1.6794], Paris: [48.8566, 2.3522], Nantes: [47.2184, -1.5536], 'Vitré': [48.1236, -1.2094], 'Saint-Brieuc': [48.5136, -2.7653], Brest: [48.3904, -4.4861], 'Le Havre': [49.4944, .1079], 'Fougères': [48.3525, -1.1986], Laval: [48.0707, -.7734], Lyon: [45.764, 4.8357]};
    const FLOW_SAMPLE = () => ({o: {title: i18n('Les migrations de la famille'), subtitle: i18n('du lieu de naissance au lieu de décès'), map: 'fr', level: 'dep', unit: i18n('personnes')},
        places: Object.fromEntries(Object.entries(CITY).map(([n, [lat, lon]]) => [fold(n), {lat, lon, n}])),
        rows: [['Vitré', 'Rennes', 15], ['Rennes', 'Paris', 12], ['Rennes', 'Nantes', 8], ['Saint-Brieuc', 'Rennes', 6], ['Fougères', 'Rennes', 5], ['Nantes', 'Paris', 5], ['Laval', 'Paris', 4], ['Brest', 'Le Havre', 3], ['Rennes', 'Lyon', 2]].map(([from, to, value]) => ({from, to, value}))});

    /* ═════════ Les chiffres pris dans l'app (api diagram_geo) ═════════ */
    // « Quoi » : [groupe, [[sorte, nom]]] ; « Une sorte d'événement… » ouvre une seconde liste (les sortes de la base)
    const SRC_GROUPS = [['Événements', [['births', 'Naissances (ou baptêmes)'], ['deaths', 'Décès (ou sépultures)'], ['marriages', 'Mariages'], ['all', 'Naissances, mariages et décès'], ['baptisms', 'Baptêmes seuls'], ['burials', 'Sépultures seules'],
            ['residences', 'Résidences'], ['census', 'Recensements (personnes recensées)'], ['occupations', 'Métiers (lieux où on les exerçait)'], ['departures', 'Départs (nés ici, morts ailleurs)'], ['arrivals', 'Arrivées (nés ailleurs, morts ici)']]],
        ['Personnes', [['people', 'Personnes différentes'], ['surnames', 'Familles (patronymes différents)']]],
        ['Valeurs', [['age_death', 'Âge moyen au décès (en années)']]],
        ['Autres', [['sourced', 'Actes trouvés (événements avec une source ou un document)'], ['type', 'Une sorte d’événement…']]]];
    const SRC_ZONES = SRC_GROUPS.flatMap(g => g[1]);
    /** les sortes d'événements de la base (pour « Une sorte d'événement… ») : les plus utilisées d'abord, puis par nom */
    let TYPES = null; // lues sur le serveur (api diagram_geo&list=types : nombre d'événements qui ont un lieu), sinon celles de l'app
    const loadTypes = () => TYPES ? Promise.resolve(TYPES) : A().api('diagram_geo', {list: 'types'}).then(r => (TYPES = Array.isArray(r?.types) ? r.types : null) || []).catch(() => []);
    const eventTypes = () => (TYPES || A()?.state?.bootstrap?.eventTypes || []).filter(t => t && Number(t.id) > 0 && Number(t.is_active ?? 1) !== 0)
        .map(t => ({id: Number(t.id), label: String(t.label || ''), scope: t.scope, n: Number(t.usage_count) || 0, ic: A()?.typeGlyph ? A().typeGlyph(t.icon, t.gedcom_tag) : '◆'}))
        .sort((a, b) => (b.n > 0) - (a.n > 0) || a.label.localeCompare(b.label, 'fr', {sensitivity: 'base'}));
    const srcLabel = q => q.what === 'type' ? (eventTypes().find(t => t.id === Number(q.type))?.label || 'Une sorte d’événement') : (SRC_ZONES.find(x => x[0] === q.what)?.[1] || SRC_FLOWS.find(x => x[0] === q.what)?.[1] || window.LCNDA_EXT?.diagramAppOpts?.mLabel?.(q.what) || '');
    /** le catalogue commun « Ce qu'on compte » (heritage-diagram-options.js), après les choix de la carte : lu par lib/diagram_appcount.php (dac_geo) */
    const catalog = (bub, cur) => { const D = window.LCNDA_EXT?.diagramAppOpts; if (!D?.mGroups) return '';
        const g = D.mGroups({units: bub ? ['count', 'avg', 'median', 'share'] : null, only: m => D.isMeasure(m[0]) && !SRC_ZONES.some(x => x[0] === m[0]) && !['surname', 'firstname', 'trade', 'gen', 'sector'].includes(m[4])});
        return g.map(([name, items]) => `<optgroup label="${esc(i18n('Plus de choix') + ' · ' + name)}">${items.map(([k, l]) => `<option value="${esc(k)}" ${cur === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</optgroup>`).join(''); };
    const SRC_FLOWS = [['birth_death', 'Lieu de naissance → lieu de décès'], ['birth_marriage', 'Lieu de naissance → lieu du mariage'], ['generation', 'D’une génération à l’autre (naissance du parent → de l’enfant)']];
    const geoMem = new Map();
    function fetchGeo(q) {
        const key = JSON.stringify(q) + (window.LCNDA_EXT?.criteriaPanelKey?.() || ''), hit = geoMem.get(key); // + les critères d'un panneau (ajoutés à la demande)
        if (hit && Date.now() - hit.t < 60000) return hit.p.then(d => window.LCNDA_EXT?.criteriaMarkUsed ? window.LCNDA_EXT.criteriaMarkUsed(d) : d);
        const p = A().api('diagram_geo', q).catch(e => { geoMem.delete(key); throw e; }); geoMem.set(key, {t: Date.now(), p}); if (geoMem.size > 20) geoMem.delete(geoMem.keys().next().value);
        return p;
    }
    function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
    const inZone = (z, x, y) => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3] && z.polys.some(p => inRing(x, y, p[0]) && !p.slice(1).some(hh => inRing(x, y, hh)));
    /** la zone d'un lieu de la base : par ses coordonnées, sinon par son département, sa région ou son pays */
    /** la commune sous un point : grille de 0,1° (35 000 communes, des milliers de lieux) */
    function zoneAt(base, x, y) {
        if (!base.grid) { const g = new Map(); base.zones.forEach(z => { for (let i = Math.floor(z.bbox[0] * 10); i <= Math.floor(z.bbox[2] * 10); i++) for (let j = Math.floor(z.bbox[1] * 10); j <= Math.floor(z.bbox[3] * 10); j++) { const k = i + ':' + j, l = g.get(k); if (l) l.push(z); else g.set(k, [z]); } }); base.grid = g; }
        return (base.grid.get(Math.floor(x * 10) + ':' + Math.floor(y * 10)) || []).find(z => inZone(z, x, y)) || null;
    }
    /** la commune d'un lieu de la base : code INSEE (ou officiel), puis nom + département, province ou canton, puis coordonnées */
    function communeOfPlace(base, pl, why) {
        const code = String(pl.insee ?? '').trim(); let z = code ? base.index.get(fold(code)) : null; if (z) return z;
        const hasXY = pl.lat !== null && pl.lon !== null && Number.isFinite(pl.lat) && Number.isFinite(pl.lon), at = hasXY ? zoneAt(base, pl.lon, pl.lat) : null;
        const ctry = fold(pl.country), here = !ctry || base.country.includes(ctry);
        const m = here && pl.name ? matchCommune(base, pl.name, [pl.code, pl.county, pl.state]) : {z: null, why: ''};
        if (m.z && (!at || m.z === at)) return m.z;
        if (m.z && at) { const b = m.z.bbox, d = .02; return pl.lon >= b[0] - d && pl.lon <= b[2] + d && pl.lat >= b[1] - d && pl.lat <= b[3] + d ? m.z : at; } // limite simplifiée : le nom l'emporte s'il est tout près
        if (at) return at;
        if (why && m.why) why.why = m.why;
        return null;
    }
    function zoneOfPlace(base, pl, why) {
        if (base.communes) return communeOfPlace(base, pl, why);
        if (base.id === 'fr-arrondissements-plm') { // « Paris 12e », 75112 ou 75012 d'abord ; « Paris » tout court n'est dans aucun arrondissement (son point est au centre)
            for (const k of [pl.insee, pl.name, pl.code]) { const z = k && matchZone(base, k); if (z) return z; }
            if (/^(paris|lyon|marseille)$/.test(fold(String(pl.name ?? '').split(',')[0]))) return null;
        }
        if (pl.lat !== null && pl.lon !== null && Number.isFinite(pl.lat) && Number.isFinite(pl.lon)) { const z = base.zones.find(zz => inZone(zz, pl.lon, pl.lat)); if (z) return z; }
        if (base.country.length && String(pl.country ?? '').trim() && !base.country.includes(fold(pl.country))) return null; // un lieu d'un autre pays : pas cherché par son nom
        for (const k of [pl.county && pl.state ? `${pl.county}, ${pl.state}` : '', pl.code, pl.county, pl.state, pl.country]) { const z = k && matchZone(base, k); if (z) return z; }
        return null;
    }
    const zoneLabel = (base, z) => base.dupNames.has(fold(z.name)) ? `${z.name} (${base.id === 'us-comtes' && z.parent ? z.parent.replace(/^US-/, '') : z.id})` : z.name; // « Washington (OR) »
    async function fillZones(spec, q) {
        if (spec.o && AUTO_LV[spec.o.level]) { const y = [q?.to, q?.from].map(yearNum).find(isF); if (y) spec.o.autoYear = y; else delete spec.o.autoYear; } // 🗳 « selon la date » : la fin de la période
        const o = spec.o || {}, view = viewOf(o), base = await load(baseIdOf(o, view)), r = await fetchGeo(q);
        const sums = new Map(); let lost = 0, lostN = 0; const lostNames = [];
        if (base.parentBase) await load(base.parentBase).catch(() => {}); // pour lire « Gers », « Liège »… à côté du nom
        // un nombre : additionné ; une moyenne (âge au décès) : pondérée par le nombre de personnes ; des personnes (ou patronymes) différentes : réunies par zone
        const avg = !!r.avg, distinct = !!r.distinct;
        (r.places || []).slice(0, 6000).forEach(pl => { const n = Number(pl.n) || 0, w = avg ? Number(pl.w) || 0 : 1; if (!n || !w) return; const why = {}; const z = zoneOfPlace(base, pl, why); if (!z) { lost++; lostN += n; if (lostNames.length < 8) lostNames.push(pl.name + (why.why === 'homonymes' ? ' (homonymes)' : '')); return; }
            const e = sums.get(z) || {n: 0, w: 0, k: distinct ? new Set() : null}; e.n += avg ? n * w : n; e.w += w; if (e.k) (pl.k || []).forEach(x => e.k.add(x)); sums.set(z, e); });
        const val = e => avg ? Math.round(e.n / e.w * 10) / 10 : e.k ? e.k.size : e.n;
        spec.rows = [...sums].map(([z, e]) => [z, val(e), e.w]).sort((a, b) => b[1] - a[1]).map(([z, n, w]) => ({label: zoneLabel(base, z), s0: n, ...(avg ? {note: pl(w, 'personne')} : {})}));
        const name = q.what === 'type' ? (r.type?.label || srcLabel(q)) : srcLabel(q) || 'Nombre';
        spec.series = [{...(spec.series?.[0] || {}), name: name.replace(/ \(.*\)$/, '').replace(/…$/, '')}];
        spec.o = spec.o || {}; if (avg) spec.o.unit = r.unit || 'ans'; else if (spec.o.unit === 'ans') spec.o.unit = '';
        return {zones: sums.size, places: (r.places || []).length, lost, lostN, lostNames, avg, people: avg ? [...sums.values()].reduce((t, e) => t + e.w, 0) : 0};
    }
    async function fillFlows(spec, q) {
        const r = await fetchGeo(q), byId = new Map((r.places || []).map(p => [p.id, p]));
        const names = new Map(); (r.places || []).forEach(p => { const f = fold(p.name); names.set(f, (names.get(f) || 0) + 1); });
        const label = p => names.get(fold(p.name)) > 1 && (p.county || p.state || p.code) ? `${p.name} (${p.county || p.state || p.code})` : p.name;
        const places = {}; let lost = 0;
        spec.rows = (r.pairs || []).slice(0, 500).map(([a, b, n]) => { const A0 = byId.get(a), B0 = byId.get(b); if (!A0 || !B0) return null; [A0, B0].forEach(p => { if (p.lat !== null && p.lon !== null) places[fold(label(p))] = {lat: p.lat, lon: p.lon, n: label(p)}; else lost++; }); return {from: label(A0), to: label(B0), value: n}; }).filter(Boolean);
        spec.places = {...(spec.places || {}), ...places};
        return {flows: spec.rows.length, lost};
    }
    /** ⚪ un rond par lieu de la base (coordonnées gardées dans spec.places ; sans coordonnées : le nom cherché sur le fond) */
    async function fillBubbles(spec, q) {
        const r = await fetchGeo(q), names = new Map(); (r.places || []).forEach(p => { const f = fold(p.name); names.set(f, (names.get(f) || 0) + 1); });
        const label = p => names.get(fold(p.name)) > 1 && (p.county || p.state || p.code) ? `${p.name} (${p.county || p.state || p.code})` : p.name;
        // comme fillZones : âge moyen = moyenne pondérée par le nombre de personnes ; personnes ou patronymes différents : chacun une fois par lieu
        const avg = !!r.avg, distinct = !!r.distinct, sums = new Map(), places = {}; let lost = 0;
        (r.places || []).slice(0, 6000).forEach(p => { const n = Number(p.n) || 0, w = avg ? Number(p.w) || 0 : 1; if (!n || !w || !String(p.name || '').trim()) return; const l = String(label(p)).slice(0, 80);
            const e = sums.get(l) || {n: 0, w: 0, k: distinct ? new Set() : null}; e.n += avg ? n * w : n; e.w += w; if (e.k) (p.k || []).forEach(x => e.k.add(x)); sums.set(l, e); if (p.lat !== null && p.lon !== null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) places[fold(l)] = {lat: Number(p.lat), lon: Number(p.lon), n: l}; else lost++; });
        const val = e => avg ? Math.round(e.n / e.w * 10) / 10 : e.k ? e.k.size : e.n;
        spec.rows = [...sums].map(([l, e]) => [l, val(e), e.w]).sort((a, b) => b[1] - a[1]).map(([l, n, w]) => ({label: l, s0: n, ...(avg ? {note: pl(w, 'personne')} : {})}));
        spec.places = places; spec.o = spec.o || {}; if (avg) spec.o.unit = r.unit || 'ans'; else if (spec.o.unit === 'ans') spec.o.unit = '';
        spec.series = [{...(spec.series?.[0] || {}), name: (srcLabel(q) || 'Nombre').replace(/ \(.*\)$/, '').replace(/…$/, '')}];
        return {points: spec.rows.length, lost};
    }
    /** ✳️ la carte en étoile : les liens d'un lieu (conjoints venus, enfants partis, émigrés), une couleur par sorte de lien */
    const STAR_COLORS = {in: '#4e79a7', out: '#f28e2b', emig: '#e15759'};
    async function fillStar(spec, q, hub, links) {
        const extra = Object.fromEntries(Object.entries(q).filter(([k]) => k.startsWith('dg_') || k === 'rules' || k === 'match'));
        const r = await A().api('diagram_lot_c', {...extra, what: 'star', place: Number(hub.id), links: links.join(','), ...(window.LCNDA_EXT?.diagramLiving?.() || {})}), byId = new Map((r.places || []).map(p => [p.id, p]));
        const names = new Map(); (r.places || []).forEach(p => { const f = fold(p.name); names.set(f, (names.get(f) || 0) + 1); });
        const label = p => String(names.get(fold(p.name)) > 1 && (p.county || p.country) ? `${p.name} (${p.county || p.country})` : p.name).slice(0, 80);
        const places = {}; let lost = 0;
        spec.rows = (r.flows || []).map(f => { const a = byId.get(f.a), b = byId.get(f.b); if (!a || !b) return null; [a, b].forEach(p => { if (p.lat !== null && p.lon !== null && Number.isFinite(Number(p.lat))) places[fold(label(p))] = {lat: Number(p.lat), lon: Number(p.lon), n: label(p)}; else lost++; });
            return {from: label(a), to: label(b), value: Number(f.n) || 0, color: STAR_COLORS[f.kind] || ''}; }).filter(Boolean);
        spec.places = {...(spec.places || {}), ...places};
        const hubP = byId.get(Number(hub.id)), hl = hubP ? label(hubP) : String(r.hub?.name || hub.title || '').slice(0, 80);
        spec.o = {...(spec.o || {}), hub: hl, hubDir: '', title: i18n('Les liens de {name}', {name: hl}), subtitle: [links.includes('in') && i18n('bleu : conjoints venus'), links.includes('out') && i18n('orange : enfants partis'), links.includes('emig') && i18n('rouge : émigrés')].filter(Boolean).join(' · ')};
        return {flows: spec.rows.length, lost};
    }
    /** ⛪ niveau « Paroisses » : une ligne par paroisse (place_parishes, sinon le lieu lui-même), sa position dans spec.places (api diagram_lot_c) */
    async function fillParishes(spec, q) {
        const count = ['births', 'baptisms', 'deaths', 'burials', 'marriages', 'all', 'sourced'].includes(q.what) ? q.what : q.what === 'people' || q.what === 'surnames' ? 'people' : 'events';
        const extra = Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'what' && k !== 'type'));
        const r = await A().api('diagram_lot_c', {...extra, what: 'parishes', count, ...(window.LCNDA_EXT?.diagramLiving?.() || {})}), sites = Array.isArray(r?.sites) ? r.sites : [];
        const n = new Map(); sites.forEach(x => { const f = fold(x.name); n.set(f, (n.get(f) || 0) + 1); });
        const places = {}, rows = sites.map(x => { const label = String(n.get(fold(x.name)) > 1 && x.county ? `${x.name} (${x.county})` : x.name).slice(0, 80);
            places[fold(label)] = {lat: Number(x.lat), lon: Number(x.lon), n: label, k: 'par'};
            const others = (x.places || []).filter(pn => fold(pn) !== fold(x.name)); return {label, s0: Number(x.n) || 0, ...(others.length ? {note: i18n('Lieux : {list}', {list: others.slice(0, 8).join(', ')})} : {})}; });
        spec.rows = rows; spec.places = places;
        spec.series = [{...(spec.series?.[0] || {}), name: (srcLabel(q) || 'Nombre').replace(/ \(.*\)$/, '').replace(/…$/, '')}];
        spec.o = spec.o || {}; if (spec.o.unit === 'ans') spec.o.unit = '';
        return {parishes: rows.length, mapped: Number(r?.mapped) || 0};
    }
    /** chiffres « tenus à jour » : spec.live = {key: 'geo:<sorte>:<ancêtres 0|1>:<de>:<à>[:<sorte d'événement>]', label} (la fin, seulement pour « type » : les anciennes clés restent bonnes) */
    const parseLive = key => { const m = String(key || '').match(/^geo:([a-z_]+):([01]):(-?\d*):(-?\d*)(?::(\d{1,9}))?$/); if (!m || (![...SRC_ZONES, ...SRC_FLOWS].some(x => x[0] === m[1]) && !window.LCNDA_EXT?.diagramAppOpts?.isMeasure?.(m[1]))) return null; if ((m[1] === 'type') !== !!m[5]) return null;
        const q = {what: m[1]}; if (m[2] === '1') q.ancestors = 1; if (m[3] !== '') q.from = Number(m[3]); if (m[4] !== '') q.to = Number(m[4]); if (m[5]) q.type = Number(m[5]); return q; };
    const liveKey = q => `geo:${q.what}:${q.ancestors ? 1 : 0}:${q.from ?? ''}:${q.to ?? ''}${q.what === 'type' ? ':' + (Number(q.type) || 0) : ''}`;

    /** avant le dessin : le fond (et le fond autour) chargés, les chiffres tenus à jour relus */
    async function resolve(spec) {
        if (mapOf(spec?.o || {}) === 'pays') await paysIndex().catch(() => {}); // 🌍 la liste des pays : cadrage, niveaux
        const s = JSON.parse(JSON.stringify(spec || {})), o = s.o || {}, q0 = parseLive(s.live?.key), q = q0 && s.live?.dg && typeof s.live.dg === 'object' ? {...q0, ...Object.fromEntries(Object.entries(s.live.dg).filter(([k, v]) => /^dg_[a-z]+$/.test(k) && (typeof v === 'string' || typeof v === 'number') && String(v).length <= 4000))} : q0; // dg : le groupe de personnes gardé avec « Tenir à jour »
        if (q) { try { if (s.kind === 'flowmap') await fillFlows(s, q); else if (s.kind === 'bubblemap') await fillMany(s, q, fillBubbles); else if (levelOf(o)[0] === 'par') await fillParishes(s, q); else await fillMany(s, q, fillZones); } catch (_) {} } // ＋ plusieurs données gardées (o.mMore)
        if (MAPS[mapOf(o)].zoneBase) await load(MAPS[mapOf(o)].zoneBase).catch(() => {}); // cadrage sur un département, « nom (département) »
        const view = viewOf(o), ids = [baseIdOf(o, view), ctxIdOf(o, baseIdOf(o, view), view)];
        const pts = s.kind === 'flowmap' || s.kind === 'bubblemap';
        if (pts) ids.push('monde-110m', mapOf(o) === 'monde' || mapOf(o) === 'eu' ? 'monde-50m' : '');
        await Promise.all([...ids.filter(Boolean).map(id => load(id).catch(() => {})), !d3Ready() && (D3P.has(specProjKind(o)) || (s.kind === 'choropleth' && autoUsa(o))) ? loadD3Proj().catch(() => {}) : null]);
        if (pts) { // le cadrage automatique peut demander un autre fond (plus détaillé, ou le monde)
            const bases = ids.filter(Boolean).map(loaded).filter(Boolean), F = s.kind === 'flowmap' ? flowsOf(s, bases).points : bubblesOf(s, bases, loaded(baseIdOf(o, view))).pts, v2 = (!o.frame && o.fit !== false && fitView(F, o)) || view;
            await Promise.all([baseIdOf(o, v2), ctxIdOf(o, baseIdOf(o, v2), v2)].filter(Boolean).map(id => load(id).catch(() => {})));
        }
        return s;
    }

    /** 🌍 la carte qui va à des points [lon, lat] : celle de leur pays (≥ 75 % des points), l'Europe, sinon null (la carte par défaut) */
    async function mapForPoints(pts) {
        const P = (Array.isArray(pts) ? pts : []).filter(p => isF(p?.[0]) && isF(p?.[1])).slice(0, 3000); if (!P.length) return null;
        const [w] = await Promise.all([load('monde-110m'), paysIndex().catch(() => null)]);
        const n = new Map(); let eu = 0; P.forEach(([lo, la]) => { const z = zoneAtPoint(w, lo, la); if (!z) return; n.set(z.id, (n.get(z.id) || 0) + 1); if (z.parent === 'EU') eu++; });
        const [cc, k] = [...n].sort((a, b) => b[1] - a[1])[0] || [];
        if (cc && k >= P.length * .75) { const m = {FR: 'fr', BE: 'be', CH: 'ch', LU: 'lu'}[cc]; if (m) return {map: m}; if (paysEntry(cc)) return {map: 'pays', country: cc}; }
        return eu >= P.length * .75 ? {map: 'eu'} : null;
    }

    /* ═════════ Dans l'éditeur : le cadrage à la souris ═════════ */
    const geoReg = new Map(); // uid → {pr, w, h} (pour retrouver les degrés sous la souris)
    function remember(fn) { return (spec, W, fs) => { const out = fn(spec, W, fs); if (spec?.o?.patterns && out?.svg && out.svg.includes('data-pat-for=')) out.svg = patternize(out.svg); if (out.geo) { geoReg.set(out.geo.uid, out.geo); if (geoReg.size > 60) geoReg.delete(geoReg.keys().next().value); } return out; }; }
    let spinN = 0; // (deux cartes ouvertes à la fois : chaque barre a sa propre phrase d'aide)
    function afterDraw(prev, api) {
        prev._dgmApi = api;
        let bar = prev.parentElement?.querySelector(':scope > .dgm-bar');
        if (!bar && prev.parentElement) {
            spinN++; bar = document.createElement('div'); bar.className = 'dgm-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Cadrage de la carte');
            bar.innerHTML = `<span class="dgm-bar-t">🗺 Cadrage</span><button type="button" class="icon-button small" data-dgm="in" title="Zoomer" aria-label="Zoomer">＋</button><button type="button" class="icon-button small" data-dgm="out" title="Dézoomer" aria-label="Dézoomer">−</button><button type="button" class="button small secondary" data-dgm="box" aria-pressed="false" title="Tracer un cadre sur la carte (ou Maj + glisser)">▭ Tracer un cadre</button><button type="button" class="button small secondary" data-dgm="reset" title="Revenir au cadrage de départ">↺ Remettre comme au départ</button><button type="button" class="button small secondary" data-dgm="spin" aria-pressed="false" aria-describedby="dgm-spin-h${spinN}" title="Glisser fait tourner le monde (le centre de la projection) au lieu de déplacer la carte">🌐 Faire tourner le monde</button><button type="button" class="button small secondary" data-dgm="recentre" hidden>↺ Recentrer</button>${kioskOn() ? '' : '<button type="button" class="button small secondary" data-dgm="villes" title="Choisir les villes écrites sur la carte">🏙 Villes affichées…</button>'}<small class="muted dgm-bar-h">Molette : zoomer · glisser : déplacer · Maj + glisser : tracer un cadre</small><small class="muted dgm-bar-spin" id="dgm-spin-h${spinN}" hidden>Glisse la carte pour faire tourner le monde ; au clavier : les flèches sur le bouton « 🌐 » (15° à chaque fois). ✓ très naturel · ✗ on peut se perdre : « ↺ Recentrer » revient au centre automatique.</small>`;
            prev.before(bar);
            bar.addEventListener('click', e => { const b = e.target.closest('[data-dgm]'); if (!b) return; const a = prev._dgmApi; if (!a) return;
                if (b.dataset.dgm === 'reset') return a.set({frame: '', view: ''});
                if (b.dataset.dgm === 'villes') return ext.villesCarte?.openDiagram?.(a, prev); // 🏙 heritage-villes-carte.js
                if (b.dataset.dgm === 'box') { prev._dgmBox = !prev._dgmBox; b.setAttribute('aria-pressed', String(!!prev._dgmBox)); b.classList.toggle('is-active', !!prev._dgmBox); return; }
                if (b.dataset.dgm === 'spin') { prev._dgmSpin = !prev._dgmSpin; b.setAttribute('aria-pressed', String(!!prev._dgmSpin)); b.classList.toggle('is-active', !!prev._dgmSpin); spinBar(prev); return; }
                if (b.dataset.dgm === 'recentre') { if (kioskOn()) return; const o0 = a.spec?.()?.o || {}, before = {projCentre: o0.projCentre, projLon: o0.projLon, projLat: o0.projLat, projPlace: o0.projPlace};
                    a.set({projCentre: '', projLon: '', projLat: '', projPlace: ''}); A()?.undoToast?.(i18n('Monde recentré'), {undo: () => a.set(before)}); return; }
                const g = geoOf(prev); if (!g) return; zoomAt(prev, g, g.w / 2, g.h / 2, b.dataset.dgm === 'in' ? 1.25 : 1 / 1.25); });
            // 🌐 au clavier : les flèches sur le bouton « Faire tourner le monde » (15° à chaque fois ; avec le sud en haut, le sens suit l'écran)
            bar.addEventListener('keydown', e => { if (!e.target.closest?.('[data-dgm="spin"]') || !prev._dgmSpin) return; const dx = {ArrowRight: 1, ArrowLeft: -1}[e.key] || 0, dy = {ArrowDown: 1, ArrowUp: -1}[e.key] || 0; if (!dx && !dy) return;
                e.preventDefault(); const a = prev._dgmApi, g = geoOf(prev); if (!a || !g || kioskOn()) return; spinBy(a, g, dx * 15, dy * 15); });
            new MutationObserver(() => { bar.hidden = !prev.querySelector('[data-geo-map]'); srcNote(prev); }).observe(prev, {childList: true});
        }
        if (bar) bar.hidden = !prev.querySelector('[data-geo-map]');
        spinBar(prev);
        if (prev._dgmTsFocus) { prev._dgmTsFocus = false; prev.querySelector('[data-ts-shape]')?.focus?.({preventScroll: true}); } // 🗺 le pays garde le focus après un pas au clavier
        srcNote(prev);
        zoomHandles(prev); zoomMinis(prev); // 🔍 les poignées ◢ des zooms sur l'aperçu, les petits aperçus du panneau
        if (prev._dgmBound) return; prev._dgmBound = true;
        try { new ResizeObserver(() => zoomHandles(prev)).observe(prev); } catch (_) {}
        // ◢ au clavier : flèches = taille du cadre (même échelle) ; Alt + flèches = le contenu grandit avec
        // 🗺 la vraie taille au clavier : les flèches sur le pays le déplacent de 5° (le sens suit l'écran, sud en haut compris)
        prev.addEventListener('keydown', e => { const el = e.target.closest?.('[data-ts-shape]'); if (!el || kioskOn() || !prev._dgmApi) return; const dx = {ArrowRight: 1, ArrowLeft: -1}[e.key] || 0, dy = {ArrowDown: 1, ArrowUp: -1}[e.key] || 0; if (!dx && !dy) return;
            e.preventDefault(); const g = geoOf(prev), s = g?.pr?.south ? -1 : 1; prev._dgmTsFocus = true; ext.carteOutils?.moveTrueSize(prev._dgmApi, Number(el.dataset.tsLon) + dx * 5 * s, Number(el.dataset.tsLat) - dy * 5 * s); });
        prev.addEventListener('keydown', e => { const zh = e.target.closest?.('.dgm-zh'); if (!zh) return; const dx = {ArrowRight: 1, ArrowLeft: -1}[e.key] || 0, dy = {ArrowDown: 1, ArrowUp: -1}[e.key] || 0; if (!dx && !dy) return;
            e.preventDefault(); const i = Number(zh.dataset.dgmZh), d = zoomDrawn(prev, i); if (!d) return; prev._dgmZhFocus = i; zoomResize(prev, i, d, d.S * .06 * (dx || (e.altKey ? dy : 0)), d.H * .06 * (e.altKey ? 0 : dy), e.altKey); });
        let drag = null, wheelT = 0, wheelK = 1, wheelAt = null;
        const pt = (g, e) => { const r = g.hit.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * g.w, (e.clientY - r.top) / r.height * g.h, r]; };
        // un point de l'encart de l'Île-de-France → le même lieu sur la grande carte (la molette zoome là où l'on montre)
        const toMain = (g, [x, y]) => { const i = (g.insets || []).find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h); if (!i) return [x, y]; const [lo, la] = i.pr.inv(x - i.x, y - i.y); return g.pr.p(lo, la); };
        // 👆 un clic sur un élément posé sur la carte (point, lieu à placer, fiche, métier…) doit lui arriver : le pointeur n'est capturé
        // qu'après un vrai déplacement (plus de 3 px), et le clic qui suit un glisser est avalé
        const TAP = 'a,button,input,select,textarea,[role="button"],[tabindex],.cpr-c,.cq-miss,[data-cpr-person],[data-cq-person],[data-cq-trade],[data-cq-i],[data-cq-crisis-open],[data-p9-install],[data-c2-pids],[data-c2-pid],[data-c2-step]';
        let noClickUntil = 0;
        prev.addEventListener('click', e => { if (Date.now() < noClickUntil) { noClickUntil = 0; e.stopPropagation(); e.preventDefault(); } }, true);
        prev.addEventListener('dragstart', e => { if (drag) e.preventDefault(); });
        prev.addEventListener('pointerdown', e => {
            const g = geoOf(prev); noClickUntil = 0;
            const zh = e.target.closest?.('.dgm-zh'); // ◢ la poignée d'un zoom : on change la taille de son cadre
            if (zh && g && e.button === 0 && prev._dgmApi && !kioskOn()) { const d0 = zoomDrawn(prev, Number(zh.dataset.dgmZh)); if (!d0) return; e.preventDefault(); drag = {g, x0: e.clientX, y0: e.clientY, zh: {i: Number(zh.dataset.dgmZh), d: d0, el: zh}, moved: false, id: e.pointerId}; return; }
            if (!g || e.button !== 0 || !e.target.closest?.('[data-geo-map]')) return;
            const tsEl = !kioskOn() && prev._dgmApi && !e.shiftKey && !prev._dgmBox ? e.target.closest('[data-ts-shape]') : null; // 🗺 la vraie taille : on glisse le pays
            if (tsEl) { e.preventDefault(); const [x0, y0] = pt(g, e); drag = {g, x: x0, y: y0, x0: e.clientX, y0: e.clientY, ts: tsEl, moved: false, id: e.pointerId}; return; }
            const box = e.shiftKey || !!prev._dgmBox || !!prev._dgmZoomBox; let ins = !box && !kioskOn() && prev._dgmApi ? e.target.closest('[data-geo-zoom],[data-geo-isle]') : null; // 🔍 une vignette : on la glisse
            // 🔍 Alt (ou Ctrl, ⌘) + glisser DANS un zoom : on déplace son fond, pas son cadre
            const pan = ins && ins.dataset.geoZoom !== undefined && (e.altKey || e.ctrlKey || e.metaKey) ? zoomDrawn(prev, Number(ins.dataset.geoZoom)) : null; if (pan) ins = null;
            const [x, y] = pt(g, e); drag = {g, x, y, x0: e.clientX, y0: e.clientY, box, zbox: prev._dgmZoomBox || false, ins: ins ? {el: ins, x: Number(ins.dataset.x) || 0, y: Number(ins.dataset.y) || 0} : null, pan, moved: false, id: e.pointerId};
            if (!e.target.closest(TAP)) e.preventDefault(); // pas de texte sélectionné en glissant ; un élément cliquable garde son clic et son focus
        });
        prev.addEventListener('pointermove', e => {
            if (!drag) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
            if (!drag.moved) { if (!(e.buttons & 1)) { drag = null; return; } if (Math.abs(dx) + Math.abs(dy) <= 3) return; drag.moved = true; try { prev.setPointerCapture(drag.id); } catch (_) {} try { window.getSelection?.()?.removeAllRanges(); } catch (_) {} }
            if (drag.box) { let r = prev.querySelector('.dgm-rubber'); if (!r) { r = document.createElement('div'); r.className = 'dgm-rubber'; prev.appendChild(r); } const pr0 = prev.getBoundingClientRect();
                Object.assign(r.style, {left: Math.min(e.clientX, drag.x0) - pr0.left + prev.scrollLeft + 'px', top: Math.min(e.clientY, drag.y0) - pr0.top + prev.scrollTop + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px'}); }
            else if (drag.ts) { const k = drag.g.w / (drag.g.hit.getBoundingClientRect().width || drag.g.w); drag.ts.setAttribute('transform', `translate(${r1(dx * k)} ${r1(dy * k)})`); }
            else if (drag.zh) { const z = drag.zh, k = z.d.k; rubberAt(prev, z.d, z.d.x, z.d.y, Math.max(40, z.d.S + dx * k), Math.max(30, z.d.H + (e.altKey ? dx * k * z.d.H / z.d.S : dy * k))); }
            else if (drag.pan) { const P = drag.pan, k = P.k; if (!P.wrap) { const c = P.el.querySelector(':scope > g > g[clip-path]'); if (c) { P.wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g'); P.wrap.append(...c.childNodes); c.appendChild(P.wrap); } } P.wrap?.setAttribute('transform', `translate(${r1(dx * k)} ${r1(dy * k)})`); }
            else if (drag.ins) { const k = drag.g.w / (drag.g.hit.getBoundingClientRect().width || drag.g.w); drag.ins.el.setAttribute('transform', `translate(${r1(drag.ins.x + dx * k)} ${r1(drag.ins.y + dy * k)})`); prev.querySelectorAll(':scope > .dgm-zh').forEach(b => { b.hidden = true; }); }
            else drag.g.el.style.transform = `translate(${dx}px, ${dy}px)`;
        });
        const end = e => {
            if (!drag) return; const d = drag; drag = null; prev.querySelector('.dgm-rubber')?.remove();
            if (!d.moved) { d.g.el.style.transform = ''; return; }
            noClickUntil = Date.now() + 400; // le clic qui suit un glisser n'ouvre rien
            const api2 = prev._dgmApi; if (!api2) return;
            if (d.zh) return zoomResize(prev, d.zh.i, d.zh.d, (e.clientX - d.x0) * d.zh.d.k, (e.clientY - d.y0) * d.zh.d.k, e.altKey);
            if (d.pan) return zoomPan(prev, Number(d.pan.el.dataset.geoZoom), d.pan, (e.clientX - d.x0) * d.pan.k, (e.clientY - d.y0) * d.pan.k);
            const [x, y] = pt(d.g, e);
            if (d.ts) { const c = d.g.pr.p(Number(d.ts.dataset.tsLon), Number(d.ts.dataset.tsLat)), to = d.g.pr.inv(c[0] + x - d.x, c[1] + y - d.y); // 🗺 le pays posé là où on l'a lâché
                if (!to.every(Number.isFinite)) { d.ts.removeAttribute('transform'); return; } return ext.carteOutils?.moveTrueSize(api2, to[0], to[1]); }
            if (d.ins) { // 🔍 une vignette posée à la main : sa place en fraction de la carte
                const k = d.g.w / (d.g.hit.getBoundingClientRect().width || d.g.w), at = fracOk([(d.ins.x + (e.clientX - d.x0) * k) / d.g.w, (d.ins.y + (e.clientY - d.y0) * k) / d.g.h]), zi = d.ins.el.dataset.geoZoom, key = d.ins.el.dataset.geoIsle; if (!at) return;
                // 🐛 un zoom glissé garde sa taille : celle qu'il a à l'écran devient la sienne (sw), sinon « à la main » reprenait la plus grande taille automatique
                if (zi !== undefined) { const dz = zoomDrawn(prev, Number(zi)); return editZI(api2, o => { const z = o.zooms[Number(zi)]; if (z) { freezeZoom(z, dz); z.pos = 'free'; z.at = at; } }, i18n('Zoom déplacé')); }
                const all = {}; prev.querySelectorAll('[data-geo-map] [data-geo-isle]').forEach(g2 => { const f = drawnAt(prev, `[data-geo-isle="${CSS.escape(g2.dataset.geoIsle)}"]`); if (f) all[g2.dataset.geoIsle] = f; });
                return editZI(api2, o => { o.isles.pos = 'free'; o.isles.at = {...(o.isles.at || {}), ...all, [key]: at}; }, i18n('Îles déplacées'));
            }
            if (d.box) { const a = d.g.pr.inv(Math.min(x, d.x), Math.max(y, d.y)), b = d.g.pr.inv(Math.max(x, d.x), Math.min(y, d.y)); if (Math.abs(x - d.x) < 8 || Math.abs(y - d.y) < 8 || ![...a, ...b].every(Number.isFinite)) return;
                if (d.zbox) { prev._dgmZoomBox = false; prev.closest('.h-dg-dlg')?.querySelectorAll('[data-dzi-trace],[data-dzi-recrop]').forEach(t => { t.setAttribute('aria-pressed', 'false'); t.classList.remove('is-active'); }); // 🔍 le cadre d'un nouveau zoom
                    const bb = boxOk([a[0], a[1], b[0], b[1]].map(r4)); if (!bb) return;
                    if (typeof d.zbox === 'object') { const i = d.zbox.i, dz = zoomDrawn(prev, i); return editZI(api2, o => { const z = o.zooms[i]; if (z) { freezeZoom(z, dz); z.b = bb; } }, i18n('Zoom recadré')); } // ▭ Recadrer : la même vignette, une autre zone
                    addZoom(api2, bb, i18n('Zoom {n}', {n: zoomsOf(api2.spec().o || {}).length + 1})); return; }
                setView(api2, [a[0], a[1], b[0], b[1]]);
                prev._dgmBox = false; prev.parentElement?.querySelector('[data-dgm="box"]')?.classList.remove('is-active'); return; }
            if (prev._dgmSpin && !kioskOn()) { d.g.el.style.transform = ''; return spinBy(api2, d.g, null, null, x - d.x, y - d.y); } // 🌐 glisser fait tourner le monde
            const v = d.g.pr.view, c0 = d.g.pr.inv(d.g.w / 2, d.g.h / 2), c1 = d.g.pr.inv(d.g.w / 2 - (x - d.x), d.g.h / 2 - (y - d.y));
            if (![...c0, ...c1].every(Number.isFinite)) { d.g.el.style.transform = ''; return; } // 🧭 hors de la Terre (bord du globe)
            setView(api2, [v[0] + c1[0] - c0[0], v[1] + c1[1] - c0[1], v[2] + c1[0] - c0[0], v[3] + c1[1] - c0[1]]);
        };
        prev.addEventListener('pointerup', end); prev.addEventListener('pointercancel', () => { drag?.ts?.removeAttribute('transform'); if (drag?.ins) drag.ins.el.setAttribute('transform', `translate(${drag.ins.x} ${drag.ins.y})`); drag?.pan?.wrap?.removeAttribute('transform'); if (drag) drag.g.el.style.transform = ''; drag = null; prev.querySelector('.dgm-rubber')?.remove(); zoomHandles(prev); });
        prev.addEventListener('wheel', e => {
            const g = geoOf(prev); if (!g || !e.target.closest?.('[data-geo-map]')) return; e.preventDefault();
            const [x, y] = toMain(g, pt(g, e)); wheelAt = wheelAt || [x, y, g]; wheelK *= e.deltaY < 0 ? 1.15 : 1 / 1.15; wheelK = clamp(wheelK, 1 / 12, 40);
            g.el.style.transformOrigin = `${wheelAt[0] / g.w * 100}% ${wheelAt[1] / g.h * 100}%`; g.el.style.transform = `scale(${wheelK})`;
            clearTimeout(wheelT); wheelT = setTimeout(() => { const [wx, wy, wg] = wheelAt, k = wheelK; wheelAt = null; wheelK = 1; zoomAt(prev, wg, wx, wy, k); }, 260);
        }, {passive: false});
    }
    /** sous l'aperçu : la source du fond de carte, avec un lien vers sa licence (↗) — le dessin, lui, la rappelle en petit */
    const SRC_LINKS = [[/Natural Earth/, 'Natural Earth', 'https://www.naturalearthdata.com/about/terms-of-use/'], [/EuroGeographics|GISCO/, 'Eurostat GISCO, © EuroGeographics', 'https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units'],
        [/Census/, 'U.S. Census Bureau', 'https://www.census.gov/geographies/mapping-files/time-series/geo/carto-boundary-file.html'], [/IGN Admin|INSEE/, 'IGN Admin Express (Licence Ouverte)', 'https://geoservices.ign.fr/adminexpress'],
        [/OpenStreetMap/, '© OpenStreetMap (ODbL)', 'https://www.openstreetmap.org/copyright'], [/swisstopo/, '© swisstopo', 'https://www.swisstopo.admin.ch/fr/conditions-d-utilisation-des-geodonnees-ogd'], [/IGN-NGI|Statbel/, 'Statbel (CC BY 4.0)', 'https://creativecommons.org/licenses/by/4.0/'], [/ACT Luxembourg/, 'ACT Luxembourg (CC0)', 'https://data.public.lu/'],
        [/data\.gouv\.fr/, 'data.gouv.fr : contours des circonscriptions législatives (Licence Ouverte 2.0)', 'https://www.data.gouv.fr/fr/datasets/contours-geographiques-des-circonscriptions-legislatives/'],
        [/législatives 2007/, 'Ministère de l’Intérieur : législatives 2007 par bureau de vote (Licence Ouverte)', 'https://www.data.gouv.fr/fr/datasets/elections-legislatives-2007-resultats-par-bureaux-de-vote/'],
        [/COG 2014/, 'INSEE : Code officiel géographique 2014 (Licence Ouverte)', 'https://www.insee.fr/fr/information/2560563'], [/Ancien Régime/, 'Atlas d’Ancien Régime (CC BY-SA 4.0)', 'https://github.com/t-fressin/atlas-ancien-regime']];
    function srcNote(prev) {
        const t = [...(prev.querySelectorAll('[data-geo-map] text') || [])].map(x => x.textContent || '').find(x => /^Fond : /.test(x)) || '';
        let [el, ...plus] = [...(prev.parentElement?.children || [])].filter(e => e.classList.contains('dgm-src')); plus.forEach(e => e.remove()); // « 👁 Aperçu » peut s’être glissé entre les deux
        const hits = SRC_LINKS.filter(([rx]) => rx.test(t));
        if (!hits.length) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement('p'); el.className = 'dgm-src'; prev.after(el); }
        const html = `${esc(i18n('Source du fond de carte :'))} ${hits.map(([, n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗</a>`).join(' · ')}`;
        if (el.innerHTML !== html) el.innerHTML = html;
    }
    function geoOf(prev) { const el = prev.querySelector('[data-geo-map]'); const g = el && geoReg.get(el.getAttribute('data-geo-map')); const hit = el?.querySelector('[data-geo-hit]'); return g && hit ? {...g, el, hit} : null; }
    function zoomAt(prev, g, x, y, k) {
        const api = prev._dgmApi; if (!api) return;
        const [lo, la] = g.pr.inv(x, y), v = g.pr.view; if (!Number.isFinite(lo) || !Number.isFinite(la)) { g.el.style.transform = ''; return; }
        setView(api, [lo - (lo - v[0]) / k, la - (la - v[1]) / k, lo + (v[2] - lo) / k, la + (v[3] - la) / k]);
    }
    /** 🌐 la barre du mode « Faire tourner le monde » : l'aide visible et « ↺ Recentrer » (quand un centre est choisi) */
    function spinBar(prev) {
        const bar = prev.parentElement?.querySelector(':scope > .dgm-bar'); if (!bar) return; const o = prev._dgmApi?.spec?.()?.o || {};
        const h = bar.querySelector('.dgm-bar-spin'), r = bar.querySelector('[data-dgm="recentre"]');
        if (h) h.hidden = !prev._dgmSpin; if (r) r.hidden = !(o.projCentre === 'values' || o.projCentre === 'place');
    }
    /** 🌐 faire tourner : le centre de la projection suit la souris (dxp, dyp en pixels : le point qui était là vient au centre) ou les flèches (degrés) */
    function spinBy(api, g, dLon, dLat, dxp = 0, dyp = 0) {
        const o = api.spec?.()?.o || {}, pr = g.pr, v = pr.view, south = !!pr.south;
        const cur = [Number.isFinite(optNum(o.projLon)) && (o.projCentre === 'values' || o.projCentre === 'place') ? optNum(o.projLon) : (v[0] + v[2]) / 2, Number.isFinite(optNum(o.projLat)) && (o.projCentre === 'values' || o.projCentre === 'place') ? optNum(o.projLat) : (v[1] + v[3]) / 2];
        if (dLon === null) {
            const c0 = pr.inv(g.w / 2, g.h / 2), c1 = pr.inv(g.w / 2 - dxp, g.h / 2 - dyp);
            if ([...c0, ...c1].every(Number.isFinite)) { dLon = c1[0] - c0[0]; dLat = c1[1] - c0[1]; }
            else { const k = (v[2] - v[0]) / g.w; dLon = -dxp * k * (south ? -1 : 1); dLat = dyp * k * (south ? -1 : 1); } // hors de la Terre : à vue d'œil
        } else if (south) { dLon = -dLon; dLat = -dLat; }
        else dLat = -dLat; // flèche vers le haut : on regarde plus au nord
        const lon = Math.round((((cur[0] + dLon) % 360 + 540) % 360 - 180) * 100) / 100, lat = Math.round(clamp(cur[1] + dLat, -80, 80) * 100) / 100;
        const before = {projCentre: o.projCentre, projLon: o.projLon, projLat: o.projLat, projPlace: o.projPlace};
        api.set({projCentre: 'values', projLon: lon, projLat: lat, projPlace: ''});
        if (!spinBy.t) spinBy.first = before; // plusieurs pas d'affilée (flèches) : « ↶ Annuler » revient d'avant le premier
        clearTimeout(spinBy.t); spinBy.t = setTimeout(() => { const b0 = spinBy.first; spinBy.t = 0; A()?.undoToast?.(i18n('Monde tourné : centre {lat} N, {lon} E', {lat: String(lat).replace('.', ','), lon: String(lon).replace('.', ',')}), {undo: () => api.set(b0)}); }, 400);
    }
    function setView(api, v) {
        let [w, s, e, n] = v; if (e - w < .05) { const c = (w + e) / 2; w = c - .025; e = c + .025; } if (n - s < .05) { const c = (s + n) / 2; s = c - .025; n = c + .025; }
        if (e - w > 360) { w = -180; e = 180; } if (w < -180) { e += -180 - w; w = -180; } if (e > 180) { w -= e - 180; e = 180; }
        s = clamp(s, -85, 85); n = clamp(n, -85, 85); if (n - s < .05) n = Math.min(85, s + .05);
        api.set({frame: 'custom', view: [w, s, e, n].map(x => Math.round(x * 1000) / 1000).join(', ')});
    }

    /* ═════════ 🔍 Un zoom sur l'aperçu : sa place, sa taille, son fond ═════════
     * Glisser = déplacer le cadre (même taille) ; ◢ poignée = la taille du cadre (même échelle ; Alt : le contenu grandit avec) ;
     * Alt (Ctrl, ⌘) + glisser dedans = déplacer le fond. Tout passe par editZI (↶ ↷ de l'éditeur, enregistré, ↶ Annuler). */
    /** la vignette dessinée d'un zoom : place et taille (unités de la carte), sa projection, k = unités de la carte par pixel d'écran */
    function zoomDrawn(prev, i) {
        const g = prev && geoOf(prev), el = prev?.querySelector(`svg [data-geo-zoom="${i}"]`); if (!g || !el) return null;
        const rc = el.querySelector(':scope > rect'), x = Number(el.dataset.x) || 0, y = Number(el.dataset.y) || 0, S = Number(rc?.getAttribute('width')) || 0, H = Number(rc?.getAttribute('height')) || 0;
        if (!(S > 0 && H > 0)) return null;
        const hr = g.hit.getBoundingClientRect(), geo = (g.insets || []).find(q => Math.abs(q.x - x) < .6 && Math.abs(q.w - S) < .6 && q.y >= y - .6) || null;
        return {el, g, x, y, S, H, w: g.w, h: g.h, geo, k: g.w / (hr.width || g.w)};
    }
    /** ce qu'on voit devient le réglage : la taille du cadre (sw) et, s'il était placé tout seul (ou si on le glisse), sa place */
    function freezeZoom(z, d, place = false) {
        if (!z || !d) return;
        if (place || !z.pos || (z.pos === 'free' && !fracOk(z.at))) { z.pos = 'free'; z.at = fracOk([d.x / d.w, d.y / d.h]) || [.02, .02]; }
        if (swOk(z.sw) || ZOOM_SIZES[z.size]) return;
        z.sw = swOk(d.S / d.w);
        // le contenu était bridé en hauteur (1,2 × la largeur au plus avant) : la zone montrée s'élargit d'autant, rien ne bouge à l'écran
        const b = boxOk(z.b); if (!b) return; const nat = fitProj('laea', b, 100, 1000, true).h / 100;
        if (nat > 1.2 + 1e-3) { const c = (b[0] + b[2]) / 2, hw = (b[2] - b[0]) / 2 * nat / 1.2, nb = boxOk([c - hw, b[1], c + hw, b[3]].map(r4)); if (nb) z.b = nb; }
    }
    /** ◢ la taille du cadre : dxu, dyu en unités de la carte ; scale = le contenu grandit avec (sinon même échelle : on voit plus large) */
    function zoomResize(prev, i, d, dxu, dyu, scale, quiet = false) {
        const api = prev?._dgmApi; if (!api || !d) return;
        const S2 = clamp(d.S + dxu, 40, d.w * .9), ih = d.geo?.h || d.H * .85, ih2 = Math.max(20, ih + dyu);
        editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, d); delete z.size; z.sw = swOk(S2 / d.w);
            if (scale) return; const b = boxOk(z.b); if (!b) return;
            const nb = boxOk([b[0], b[3] - (b[3] - b[1]) * ih2 / ih, b[0] + (b[2] - b[0]) * S2 / d.S, b[3]].map(r4)); if (nb) z.b = nb; }, quiet ? '' : i18n('Taille du zoom changée'));
    }
    /** Alt + glisser dans un zoom : le fond suit la souris */
    function zoomPan(prev, i, d, dxu, dyu) {
        const api = prev?._dgmApi, G = d?.geo; if (!api || !G) return;
        const a = G.pr.inv(G.w / 2, G.h / 2), b = G.pr.inv(G.w / 2 - dxu, G.h / 2 - dyu); if (![...a, ...b].every(isF)) return;
        editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, d); const q = z.b, nb = boxOk([q[0] + b[0] - a[0], q[1] + b[1] - a[1], q[2] + b[0] - a[0], q[3] + b[1] - a[1]].map(r4)); if (nb) z.b = nb; }, i18n('Fond du zoom déplacé'));
    }
    /** le contenu d'un zoom : f > 1 = zoomer (on voit moins large), f < 1 = dézoomer ; [dx, dy] = déplacer d'une fraction de la zone (est, nord) */
    function zoomShift(b, f = 1, dx = 0, dy = 0) {
        const cx = (b[0] + b[2]) / 2 + (b[2] - b[0]) * dx, cy = (b[1] + b[3]) / 2 + (b[3] - b[1]) * dy, hw = Math.max(.004, (b[2] - b[0]) / 2 / f), hh = Math.max(.003, (b[3] - b[1]) / 2 / f);
        return boxOk([cx - hw, clamp(cy - hh, -85, 85), cx + hw, clamp(cy + hh, -85, 85)].map(r4));
    }
    /** le pointillé qui montre la future taille pendant qu'on tire la poignée */
    function rubberAt(prev, d, x, y, w, h) {
        let r = prev.querySelector('.dgm-rubber'); if (!r) { r = document.createElement('div'); r.className = 'dgm-rubber'; prev.appendChild(r); }
        const p = prev.getBoundingClientRect(), hr = d.g.hit.getBoundingClientRect(), k = hr.width / d.w;
        Object.assign(r.style, {left: `${hr.left - p.left + prev.scrollLeft + x * k}px`, top: `${hr.top - p.top + prev.scrollTop + y * k}px`, width: `${w * k}px`, height: `${h * k}px`});
    }
    /** ◢ une poignée au coin de chaque zoom (un bouton : au clavier, les flèches) */
    function zoomHandles(prev) {
        if (!prev?.isConnected) return;
        const api = prev._dgmApi, g = geoOf(prev), old = new Map([...prev.querySelectorAll(':scope > .dgm-zh')].map(b => [b.dataset.dgmZh, b]));
        const keep = new Set();
        if (api && g && !kioskOn()) {
            const p = prev.getBoundingClientRect(), hr = g.hit.getBoundingClientRect(), k = hr.width / g.w, Z = zoomsOf(api.spec()?.o || {});
            if (hr.width) prev.querySelectorAll('svg [data-geo-zoom]').forEach(el => {
                const i = el.dataset.geoZoom, rc = el.querySelector(':scope > rect'); if (!rc || !Z[Number(i)]) return;
                const x = (Number(el.dataset.x) || 0) + Number(rc.getAttribute('width')), y = (Number(el.dataset.y) || 0) + Number(rc.getAttribute('height'));
                let b = old.get(i); if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'dgm-zh'; b.dataset.dgmZh = i; b.innerHTML = '<span aria-hidden="true">◢</span>'; prev.appendChild(b); }
                const lab = i18n('Taille du cadre « {name} » : glisse cette poignée ou utilise les flèches (Alt : le contenu grandit avec)', {name: zoomTitle(Z[Number(i)])});
                if (b.getAttribute('aria-label') !== lab) { b.setAttribute('aria-label', lab); b.title = lab; }
                b.hidden = false; b.style.left = `${r1(hr.left - p.left + prev.scrollLeft + x * k - 18)}px`; b.style.top = `${r1(hr.top - p.top + prev.scrollTop + y * k - 18)}px`; keep.add(i);
            });
        }
        old.forEach((b, i) => { if (!keep.has(i)) b.remove(); });
        if (prev._dgmZhFocus !== undefined) { const f = prev.querySelector(`:scope > .dgm-zh[data-dgm-zh="${prev._dgmZhFocus}"]`); if (f) { f.focus({preventScroll: true}); prev._dgmZhFocus = undefined; } }
    }
    /** 👁 les petits aperçus du panneau « Zooms et îles » : une copie de chaque vignette dessinée */
    function zoomMinis(prev) {
        const dlg = prev?.closest?.('.h-dg-dlg'); if (!dlg) return;
        dlg.querySelectorAll('[data-dzi-pv]').forEach(sv => {
            const el = prev.querySelector(`svg [data-geo-zoom="${sv.dataset.dziPv}"]`), rc = el?.querySelector(':scope > rect'), box = sv.closest('.h-dzi-pvw');
            if (!el || !rc) { sv.replaceChildren(); box?.classList.add('is-empty'); return; }
            const c = el.cloneNode(true); [...c.attributes].forEach(a => { if (a.name === 'transform' || a.name.startsWith('data-')) c.removeAttribute(a.name); });
            c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); c.querySelectorAll('title').forEach(n => n.remove()); // les définitions (découpe, motifs) : celles de l'aperçu
            sv.setAttribute('viewBox', `0 0 ${rc.getAttribute('width')} ${rc.getAttribute('height')}`); sv.replaceChildren(c); box?.classList.remove('is-empty');
        });
    }
    /* ☆ Mes modèles de zoom : gardés dans les réglages (genealogie-diagram-zoom-modeles, partagés avec les défauts du site) ;
     * un modèle = la zone (b), la taille et la place du cadre (en fraction de la carte), le titre, le trait et le cadre. */
    const ZT_KEY = 'genealogie-diagram-zoom-modeles', ZT_MAX = 40;
    const tplOk = x => { if (!x || typeof x !== 'object' || !/^[a-z0-9]{1,16}$/.test(String(x.id ?? ''))) return null; const z = zoomsOf({zooms: [x]})[0]; if (!z) return null; z.hide = false; return {id: String(x.id), ...zoomStore(z)}; };
    function zoomTemplates() { try { const j = JSON.parse(localStorage.getItem(ZT_KEY) || 'null'); return (Array.isArray(j?.list) ? j.list : []).map(tplOk).filter(Boolean).slice(0, ZT_MAX); } catch (_) { return []; } }
    function writeZoomTemplates(list) { try { localStorage.setItem(ZT_KEY, JSON.stringify({v: 1, list: list.map(tplOk).filter(Boolean).slice(0, ZT_MAX)})); return true; } catch (_) { return false; } }
    const backZoomTemplates = (from, to) => { const U = window.LCNDA_UI; writeZoomTemplates(U?.undoOnly ? U.undoOnly(zoomTemplates(), from, to) : to); }; // ↶ ce modèle-là seulement : ceux gardés ou retirés depuis restent

    /* ═════════ 🔍 ⚙️ Personnaliser → Zooms et îles (carte colorée par zones) ═════════
     * La liste des zooms (titre, taille, position, trait, cadre ; retirer), en ajouter un (nom d'un lieu dans la case de recherche des zones,
     * zone toute prête, cadre tracé sur l'aperçu) ; les îles (une case chacune, Corse, seulement celles qui ont des chiffres, position, taille,
     * ordre). Les vignettes se glissent aussi à la souris sur l'aperçu (afterDraw). Chaque changement : ↶ Annuler (et ↶ de l'éditeur). */
    const kioskOn = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const ZSIZE_L = [['', 'Automatique'], ['s', 'Petite'], ['m', 'Moyenne'], ['l', 'Grande'], ['xl', 'Très grande']];
    const ZPOS_L = [['', 'Automatique (un coin libre)'], ['tl', 'En haut à gauche'], ['tr', 'En haut à droite'], ['bl', 'En bas à gauche'], ['br', 'En bas à droite'], ['free', 'À la main (glisse la vignette sur l’aperçu)']];
    const IPOS_L = [['', 'En bas à gauche (deux colonnes)'], ['left', 'Une colonne à gauche'], ['right', 'Une colonne à droite'], ['bottom', 'Une rangée en bas'], ['free', 'À la main (glisse les vignettes sur l’aperçu)']];
    const ZI_KEYS = ['zooms', 'isles', 'insets'];
    /** changer les zooms ou les îles (panneau, glisser sur l'aperçu) : les zooms d'avant deviennent une liste, ↶ Annuler dans le message */
    function editZI(api, fn, msg) {
        if (kioskOn() || !api?.spec) return;
        const s = api.spec(); s.o = s.o || {}; const before = JSON.stringify(Object.fromEntries(ZI_KEYS.map(k => [k, s.o[k] === undefined ? null : s.o[k]])));
        s.o.zooms = zoomsOf(s.o).map(zoomStore); // les zooms d'avant (Paris et petite couronne) deviennent une liste ; rien d'invalide ne reste
        s.o.isles = {...(s.o.isles && typeof s.o.isles === 'object' && !Array.isArray(s.o.isles) ? s.o.isles : {})};
        fn(s.o);
        const I = s.o.isles; Object.keys(I).forEach(k => { const v = I[k]; if (v === undefined || v === '' || v === false || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) delete I[k]; });
        if (I.size === 1) delete I.size; if (!Object.keys(I).length) delete s.o.isles;
        api.changed(); api.repaintPerso?.();
        if (msg) A()?.undoToast?.(msg, {undo: () => { const o2 = api.spec().o = api.spec().o || {}, b = JSON.parse(before); ZI_KEYS.forEach(k => { if (b[k] === null) delete o2[k]; else o2[k] = b[k]; }); api.changed(); api.repaintPerso?.(); }});
    }
    /** une zone (ville, département, région…) → la boîte d'un zoom, avec une marge */
    function zoneBox(z) {
        const b = z.bbox, mx = Math.max(.03, (b[2] - b[0]) * .15), my = Math.max(.02, (b[3] - b[1]) * .15), q = [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my];
        const cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2, hw = Math.max(.12, (q[2] - q[0]) / 2), hh = Math.max(.08, (q[3] - q[1]) / 2); // une petite ville : au moins une douzaine de kilomètres
        return [cx - hw, cy - hh, cx + hw, cy + hh].map(r4);
    }
    const addZoom = (api, b, t, k = '', more = null) => editZI(api, o => { if (o.zooms.length >= 8) return; o.zooms.push({...(more || {}), t: String(t).slice(0, 60), b, ...(k ? {k} : {})}); }, i18n('Zoom ajouté : {name}', {name: String(t).slice(0, 60)}));
    /** la place d'une vignette dessinée sur l'aperçu, en fraction de la carte */
    function drawnAt(prev, sel) {
        const g = prev?.querySelector(sel), hit = prev?.querySelector('[data-geo-map] [data-geo-hit]'); if (!g || !hit) return null;
        const w = Number(hit.getAttribute('width')), h = Number(hit.getAttribute('height')); if (!(w > 0 && h > 0)) return null;
        return fracOk([Number(g.dataset.x) / w, Number(g.dataset.y) / h]);
    }
    const previewOf = el => el.closest?.('.h-dg-dlg')?.querySelector('[data-dg-preview]') || document.querySelector('.h-dg-dlg [data-dg-preview]');
    /** le pas des boutons des zooms (←↑↓→, ＋−, O N S E) : fin, moyen (par défaut) ou grand ; Maj + clic : encore plus fin */
    const ZSTEP = {fin: {mv: .005, k: 1.05, pan: .03}, moyen: {mv: .015, k: 1.12, pan: .08}, grand: {mv: .04, k: 1.3, pan: .2}};
    const ZSTEPS = [['fin', 'Petits pas'], ['moyen', 'Pas moyens'], ['grand', 'Grands pas']];
    let zStep = 'moyen'; try { const v = sessionStorage.getItem('lcnda-dzi-pas'); if (ZSTEP[v]) zStep = v; } catch (_) {}
    function ziHtml(s) {
        const o = s.o || {}, ro = kioskOn() ? ' disabled' : '', Z = zoomsOf(o), map = mapOf(o), t = x => esc(i18n(x)), TPL = zoomTemplates();
        const opt = (v, l, cur) => `<option value="${esc(v)}"${String(cur ?? '') === v ? ' selected' : ''}>${t(l)}</option>`;
        const btn = (attr, label, txt, extra = '') => `<button type="button" class="icon-button small" ${attr} aria-label="${esc(label)}" title="${esc(label)}"${extra || ro}>${txt}</button>`;
        const zrow = (z, i) => { const L = x => i18n(x, {name: zoomTitle(z)});
            return `<li class="h-dzi-z${z.hide ? ' is-hidden' : ''}" data-zi="${i}">
            <div class="h-dzi-zhead">${btn(`data-dzi-eye aria-pressed="${z.hide ? 'false' : 'true'}"`, L(z.hide ? 'Montrer « {name} »' : 'Masquer « {name} » pour un temps'), z.hide ? '<span aria-hidden="true">◌</span>' : '<span aria-hidden="true">👁</span>')}<input type="text" data-dzi-z="t" value="${esc(zoomTitle(z))}" maxlength="60" aria-label="${t('Titre du zoom')}"${ro}><button type="button" class="icon-button small" data-dzi-del="${i}" aria-label="${t('Retirer ce zoom')}" title="${t('Retirer ce zoom')}"${ro}>×</button></div>
            <div class="h-dzi-pvw" data-empty="${t(z.hide ? 'Masqué' : 'Pas visible sur ce cadrage')}"><svg class="h-dzi-pv" data-dzi-pv="${i}" role="img" aria-label="${esc(L('Aperçu de « {name} »'))}"></svg></div>
            <div class="h-dzi-ctl" role="group" aria-label="${t('Le cadre (sur la carte)')}"><span class="h-dzi-ctl-t">${t('Le cadre')}</span>
                ${btn('data-dzi-mv="w"', i18n('Cadre vers la gauche'), '←')}${btn('data-dzi-mv="n"', i18n('Cadre vers le haut'), '↑')}${btn('data-dzi-mv="s"', i18n('Cadre vers le bas'), '↓')}${btn('data-dzi-mv="e"', i18n('Cadre vers la droite'), '→')}
                <span class="h-dzi-sep" aria-hidden="true"></span>${btn('data-dzi-bs="-"', i18n('Cadre plus petit (même échelle)'), '−')}${btn('data-dzi-bs="+"', i18n('Cadre plus grand (même échelle)'), '＋')}</div>
            <div class="h-dzi-ctl" role="group" aria-label="${t('Ce que montre le zoom')}"><span class="h-dzi-ctl-t">${t('Le contenu')}</span>
                ${btn('data-dzi-zm="in"', i18n('Zoomer dans le cadre'), '＋')}${btn('data-dzi-zm="out"', i18n('Dézoomer dans le cadre'), '−')}
                <span class="h-dzi-sep" aria-hidden="true"></span>${btn('data-dzi-pan="w"', i18n('Montrer plus à l’ouest'), esc(i18n('O', {ctx: 'boussole'})))}${btn('data-dzi-pan="n"', i18n('Montrer plus au nord'), esc(i18n('N', {ctx: 'boussole'})))}${btn('data-dzi-pan="s"', i18n('Montrer plus au sud'), esc(i18n('S', {ctx: 'boussole'})))}${btn('data-dzi-pan="e"', i18n('Montrer plus à l’est'), esc(i18n('E', {ctx: 'boussole'})))}
                <button type="button" class="button small secondary" data-dzi-recrop aria-pressed="false" title="${t('Tracer la nouvelle zone sur la grande carte')}"${ro}>▭ ${t('Recadrer')}</button></div>
            <label class="h-dgp-row"><span>${t('Taille')}</span><select data-dzi-z="size"${ro}>${ZSIZE_L.map(([v, l]) => opt(v, l, z.sw ? 'custom' : z.size)).join('')}${z.sw ? opt('custom', 'Sur mesure', 'custom') : ''}</select></label>
            <label class="h-dgp-row"><span>${t('Position')}</span><select data-dzi-z="pos"${ro}>${ZPOS_L.map(([v, l]) => opt(v, l, z.pos)).join('')}</select></label>
            ${z.pos === 'free' ? `<span class="h-dgp-row"><span>${t('Place (en % de la carte)')}</span><span class="h-dzi-xy"><label>${t('depuis la gauche')} <input type="number" min="0" max="100" step="1" inputmode="numeric" data-dzi-z="ax" value="${Math.round((z.at?.[0] ?? 0) * 100)}"${ro}></label><label>${t('depuis le haut')} <input type="number" min="0" max="100" step="1" inputmode="numeric" data-dzi-z="ay" value="${Math.round((z.at?.[1] ?? 0) * 100)}"${ro}></label></span></span>` : ''}
            <label class="ui-toggle"><input type="checkbox" data-dzi-z="link"${z.link ? ' checked' : ''}${ro}><i></i>${t('Un trait relie la vignette à l’endroit zoomé')}</label>
            <label class="ui-toggle"><input type="checkbox" data-dzi-z="box"${z.box ? ' checked' : ''}${ro}><i></i>${t('Un cadre montre la zone sur la carte')}</label>
            <p class="h-dzi-acts"><button type="button" class="button small secondary" data-dzi-tpl-save${ro}>☆ ${t('Enregistrer comme modèle')}</button></p></li>`; };
        const full = Z.length >= 8;
        const stepSel = `<label class="h-dgp-row h-dzi-step"><span>${t('Pas des boutons')}</span><select data-dzi-step>${ZSTEPS.map(([v, l]) => opt(v, l, zStep)).join('')}</select></label>`;
        let html = `<div class="h-dzi" data-dzi><h5 class="h-dzi-h">${t('Les zooms')}</h5>
            ${Z.length ? `<p class="ui-hint h-dzi-how">${t('Sur l’aperçu : glisse un zoom pour le déplacer (sa taille ne change pas), tire sa poignée ◢ pour changer la taille du cadre (Alt : le contenu grandit avec), Alt + glisser dedans pour déplacer le fond.')}</p>${stepSel}<ul class="h-dzi-list">${Z.map(zrow).join('')}</ul>` : `<div class="empty-line"><span class="empty-line-ico">🔍</span><span class="empty-line-text">${t('Aucun zoom : ajoute-en un ci-dessous.')}</span></div>`}
            <div class="h-dzi-add"><p class="h-dzi-sub">${t('＋ Ajouter un zoom')}${full ? ` <small class="muted">${t('(8 au plus)')}</small>` : ''}</p>
            <label class="h-dgp-row"><span>${t('Par un nom de lieu')}</span><input type="text" data-dzi-search placeholder="${t('Marseille, Rhône, 13…')}" aria-label="${t('Chercher un lieu à zoomer')}"${ro || (full ? ' disabled' : '')}></label>
            ${map === 'fr' ? `<label class="h-dgp-row"><span>${t('Une zone toute prête')}</span><select data-dzi-preset${ro || (full ? ' disabled' : '')}><option value="">${t('Choisir…')}</option>${ZOOM_PRESETS.map(([k, l]) => `<option value="${k}">${t(l)}</option>`).join('')}</select></label>` : ''}
            <p class="h-dzi-acts"><button type="button" class="button small secondary" data-dzi-trace aria-pressed="false"${ro || (full ? ' disabled' : '')}>▭ ${t('Tracer un cadre sur l’aperçu')}</button></p>
            <div class="h-dzi-tpls"><p class="h-dzi-sub">☆ ${t('Mes modèles')}</p>${TPL.length ? `<ul class="h-dzi-tpl-list">${TPL.map(m => `<li><button type="button" class="button small secondary" data-dzi-tpl-use="${esc(m.id)}" title="${esc(i18n('Ajouter ce zoom à la carte'))}"${ro || (full ? ' disabled' : '')}>＋ ${esc(zoomTitle(m))}</button><button type="button" class="icon-button small" data-dzi-tpl-del="${esc(m.id)}" aria-label="${esc(i18n('Supprimer le modèle « {name} »', {name: zoomTitle(m)}))}" title="${t('Supprimer ce modèle')}"${ro}>×</button></li>`).join('')}</ul>` : `<small class="muted">${t('Aucun modèle : « ☆ Enregistrer comme modèle » sous un zoom le garde pour toutes tes cartes.')}</small>`}</div></div>`;
        if (MAPS[map].insets) {
            html += `<h5 class="h-dzi-h">${t(map === 'fr' ? 'Les îles et l’outre-mer' : 'Les territoires éloignés')}</h5>`;
            const base = loaded(baseIdOf(o, viewOf(o)));
            if (!base) { html += `<p class="muted">${t('Chargement du fond de carte…')}</p>`; load(baseIdOf(o, viewOf(o))).then(() => document.querySelector('.h-dg-dlg [data-dg-preview]')?._dgmApi?.repaintPerso?.()).catch(() => {}); }
            else if (o.frame) html += `<p class="ui-hint">${t('Les îles sont en vignettes seulement sur la carte entière (Réglages → Partie de la carte).')}</p>`;
            else {
                const I = islesCfg(o), G = islandGroups(o, base), on = o.insets !== false;
                html += `<label class="ui-toggle"><input type="checkbox" data-dzi-i="on"${on ? ' checked' : ''}${ro}><i></i>${t('Montrer les îles en vignettes (sinon, à leur vraie place)')}</label>`;
                if (on) {
                    const rows = G.map((g, i) => `<li class="h-dzi-isle" data-dzi-key="${esc(g.k)}">${g.corse ? `<span class="h-dzi-iname">🏝 ${esc(g.name)}</span>` : `<label class="checkbox-line"><input type="checkbox" data-dzi-show="${esc(g.k)}"${I.hide.has(g.k) ? '' : ' checked'}${ro}> ${esc(g.name)}</label>`}
                        <span class="h-dzi-ord"><button type="button" class="icon-button small" data-dzi-up="${esc(g.k)}" aria-label="${esc(i18n('Monter {name}', {name: g.name}))}" title="${t('Monter')}"${i === 0 ? ' disabled' : ro}>↑</button><button type="button" class="icon-button small" data-dzi-down="${esc(g.k)}" aria-label="${esc(i18n('Descendre {name}', {name: g.name}))}" title="${t('Descendre')}"${i === G.length - 1 ? ' disabled' : ro}>↓</button></span></li>`).join('');
                    html += G.length ? `<ul class="h-dzi-isles">${rows}</ul>` : `<p class="muted">${t('Ce fond de carte n’a pas d’île ni de territoire éloigné.')}</p>`;
                    if (map === 'fr') html += `<label class="h-dgp-row"><span>${t('La Corse')}</span><select data-dzi-i="corse"${ro}>${opt('', 'À sa place', I.corse)}${opt('inset', 'En vignette', I.corse)}</select></label>`;
                    html += `<label class="ui-toggle"><input type="checkbox" data-dzi-i="only"${I.only ? ' checked' : ''}${ro}><i></i>${t('Montrer seulement les îles qui ont des chiffres')}</label>
                        <label class="h-dgp-row"><span>${t('Où les mettre')}</span><select data-dzi-i="pos"${ro}>${IPOS_L.map(([v, l]) => opt(v, l, I.pos)).join('')}</select></label>
                        <label class="h-dgp-row"><span>${t('Taille des vignettes')}</span><span class="h-fdc-op"><input type="range" min="0.5" max="2.5" step="0.1" data-dzi-i="size" value="${I.size}"${ro}><output>${Math.round(I.size * 100)} %</output></span></label>`;
                    if (map === 'fr') html += `<p class="ui-hint">${t('Saint-Pierre-et-Miquelon, Saint-Barthélemy, Saint-Martin, Wallis-et-Futuna, la Polynésie française et la Nouvelle-Calédonie ne sont pas dans les fonds des départements, régions et communes : ils n’ont pas de vignette.')}</p>`;
                }
            }
        }
        return html + '</div>';
    }
    function ziBind(el, api, sig) {
        const zi = t => Number(t.closest('[data-zi]')?.dataset.zi), zMsg = i18n('Zoom changé'), iMsg = i18n('Îles changées');
        setTimeout(() => zoomMinis(previewOf(el)), 0); // les petits aperçus : la vignette déjà dessinée
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-dzi]') || t.matches('[data-dzi-search]')) return;
            if (t.matches('[data-dzi-z]')) { const i = zi(t), k = t.dataset.dziZ; return editZI(api, o => { const z = o.zooms[i]; if (!z) return;
                if (k === 't') z.t = t.value.trim().slice(0, 60);
                else if (k === 'size') { if (t.value === 'custom') return; delete z.sw; if (ZOOM_SIZES[t.value]) z.size = t.value; else delete z.size; }
                else if (k === 'pos') { // « à la main » : la vignette reste où elle est, de la même taille
                    if (t.value === 'free') { const d = zoomDrawn(previewOf(el), i); if (d) freezeZoom(z, d, true); else { z.pos = 'free'; if (!z.at) z.at = [.02, .02]; } }
                    else if (ZPOS.includes(t.value) && t.value) z.pos = t.value; else delete z.pos; }
                else if (k === 'ax' || k === 'ay') { const a = fracOk(z.at) || [0, 0]; a[k === 'ax' ? 0 : 1] = r4(clamp(num(t.value) / 100, 0, 1)); z.at = a; }
                else if (k === 'link' || k === 'box') { if (t.checked) delete z[k]; else z[k] = false; } }, k === 't' ? '' : zMsg); }
            if (t.matches('[data-dzi-preset]')) { const P = ZOOM_PRESETS.find(p => p[0] === t.value); if (P) addZoom(api, P[2].slice(), i18n(P[1]), P[0]); return; }
            if (t.matches('[data-dzi-show]')) { const k = t.dataset.dziShow; return editZI(api, o => { const h = new Set(Array.isArray(o.isles.hide) ? o.isles.hide : []); if (t.checked) h.delete(k); else h.add(k); o.isles.hide = [...h]; }, iMsg); }
            if (t.matches('[data-dzi-i]')) { const k = t.dataset.dziI; return editZI(api, o => {
                if (k === 'on') { if (t.checked) delete o.insets; else o.insets = false; }
                else if (k === 'only') o.isles.only = t.checked;
                else if (k === 'corse') o.isles.corse = t.value === 'inset' ? 'inset' : '';
                else if (k === 'size') o.isles.size = r4(clamp(num(t.value), .5, 2.5));
                else if (k === 'pos') { o.isles.pos = IPOS.includes(t.value) ? t.value : ''; if (t.value === 'free') { const at = {}, prev = previewOf(el); prev?.querySelectorAll('[data-geo-isle]').forEach(g => { const f = drawnAt(prev, `[data-geo-isle="${CSS.escape(g.dataset.geoIsle)}"]`); if (f) at[g.dataset.geoIsle] = f; }); o.isles.at = {...at, ...(o.isles.at || {})}; } }
            }, iMsg); }
        }, sig);
        el.addEventListener('change', e => { if (e.target.matches?.('[data-dzi-step]')) { zStep = ZSTEP[e.target.value] ? e.target.value : 'moyen'; try { sessionStorage.setItem('lcnda-dzi-pas', zStep); } catch (_) {} } }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-dzi-i="size"]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${Math.round(num(t.value) * 100)} %`; } }, sig);
        // après un bouton d'un zoom, le panneau est redessiné : la main revient au même bouton
        const repaint = () => (api.repaintPerso || previewOf(el)?._dgmApi?.repaintPerso)?.(); // ☆ les modèles ne changent pas le diagramme : le panneau seul
        const refocus = (i, sel) => setTimeout(() => el.querySelector(`[data-zi="${i}"] ${sel}:not([disabled])`)?.focus(), 0);
        el.addEventListener('click', e => {
            const d = e.target.closest?.('[data-dzi-del]'); if (d && el.contains(d)) return editZI(api, o => { o.zooms.splice(Number(d.dataset.dziDel), 1); }, i18n('Zoom retiré'));
            const zb = e.target.closest?.('[data-dzi-eye],[data-dzi-mv],[data-dzi-bs],[data-dzi-zm],[data-dzi-pan],[data-dzi-recrop],[data-dzi-tpl-save]');
            if (zb && el.contains(zb) && zb.closest('[data-zi]')) {
                const i = zi(zb), prev = previewOf(el), dz = zoomDrawn(prev, i), D = zb.dataset, Zs = zoomsOf(api.spec().o || {}), cur = Zs[i]; if (!cur) return;
                if (D.dziEye !== undefined) { editZI(api, o => { const z = o.zooms[i]; if (z) { if (z.hide) delete z.hide; else z.hide = true; } }, ''); return refocus(i, '[data-dzi-eye]'); }
                if (D.dziMv) { const [dx, dy] = {w: [-1, 0], e: [1, 0], n: [0, -1], s: [0, 1]}[D.dziMv] || [0, 0]; // le cadre : 2 % de la carte à chaque fois
                    editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, dz, true); const a = fracOk(z.at) || [.02, .02], st = ZSTEP[zStep].mv * (e.shiftKey ? .25 : 1); z.at = fracOk([a[0] + dx * st, a[1] + dy * st]); }, ''); return refocus(i, `[data-dzi-mv="${D.dziMv}"]`); }
                if (D.dziBs) { const k = 1 + (ZSTEP[zStep].k - 1) * (e.shiftKey ? .4 : 1), f = D.dziBs === '+' ? k : 1 / k; // le cadre grandit, l'échelle reste : on voit plus large
                    editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, dz); if (!swOk(z.sw)) z.sw = swOk(dz ? dz.S / dz.w : ZOOM_SIZES[z.size] || .24); delete z.size;
                        const sw = swOk(z.sw * f); if (!sw || sw === z.sw) return; const g = sw / z.sw; z.sw = sw; const nb = zoomShift(z.b, 1 / g); if (nb) z.b = nb; }, ''); return refocus(i, `[data-dzi-bs="${D.dziBs}"]`); }
                if (D.dziZm) { editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, dz); const k = 1 + (ZSTEP[zStep].k - 1) * (e.shiftKey ? .4 : 1), nb = zoomShift(z.b, D.dziZm === 'in' ? k : 1 / k); if (nb) z.b = nb; }, ''); return refocus(i, `[data-dzi-zm="${D.dziZm}"]`); }
                if (D.dziPan) { const st = ZSTEP[zStep].pan * (e.shiftKey ? .25 : 1), [dx, dy] = {w: [-st, 0], e: [st, 0], n: [0, st], s: [0, -st]}[D.dziPan] || [0, 0];
                    editZI(api, o => { const z = o.zooms[i]; if (!z) return; freezeZoom(z, dz); const nb = zoomShift(z.b, 1, dx, dy); if (nb) z.b = nb; }, ''); return refocus(i, `[data-dzi-pan="${D.dziPan}"]`); }
                if (D.dziRecrop !== undefined) { if (!prev) return; const on = !(prev._dgmZoomBox && prev._dgmZoomBox.i === i); prev._dgmZoomBox = on ? {i} : false; prev._dgmBox = false;
                    el.querySelectorAll('[data-dzi-trace],[data-dzi-recrop]').forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-active'); }); zb.setAttribute('aria-pressed', String(on)); zb.classList.toggle('is-active', on);
                    if (on) A()?.toast?.(i18n('Trace la nouvelle zone de « {name} » sur la grande carte : appuie, glisse, lâche.', {name: zoomTitle(cur)})); return; }
                if (D.dziTplSave !== undefined) { // ☆ le zoom tel qu'on le voit : sa zone, la taille et la place de son cadre (en fraction de la carte), son titre, son style
                    const z = {...zoomStore(cur)}; if (dz) freezeZoom(z, dz, true); delete z.hide; const m = tplOk({...z, t: zoomTitle(cur), id: Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6)}); if (!m) return;
                    const before = zoomTemplates(); if (!writeZoomTemplates([...before, m].slice(-ZT_MAX))) return A()?.toast?.(i18n('Modèle non enregistré (plus de place).')); const now = zoomTemplates();
                    repaint(); refocus(i, '[data-dzi-tpl-save]');
                    return A()?.undoToast?.(i18n('Modèle enregistré : {name}', {name: zoomTitle(m)}), {undo: () => { backZoomTemplates(now, before); repaint(); }}); }
            }
            const tu = e.target.closest?.('[data-dzi-tpl-use]'); if (tu && el.contains(tu)) { const m = zoomTemplates().find(x => x.id === tu.dataset.dziTplUse); if (!m) return;
                const {id, t: tt, b, k, ...more} = m; return addZoom(api, b.slice(), tt || zoomTitle(m), k || '', more); }
            const td = e.target.closest?.('[data-dzi-tpl-del]'); if (td && el.contains(td)) { const before = zoomTemplates(), m = before.find(x => x.id === td.dataset.dziTplDel); if (!m) return;
                writeZoomTemplates(before.filter(x => x !== m)); repaint(); const now = zoomTemplates();
                return A()?.undoToast?.(i18n('Modèle supprimé : {name}', {name: zoomTitle(m)}), {undo: () => { backZoomTemplates(now, before); repaint(); }}); }
            const mv = e.target.closest?.('[data-dzi-up],[data-dzi-down]');
            if (mv && el.contains(mv)) { const keys = [...el.querySelectorAll('[data-dzi-key]')].map(x => x.dataset.dziKey), k = mv.dataset.dziUp ?? mv.dataset.dziDown, i = keys.indexOf(k), j = i + (mv.dataset.dziUp !== undefined ? -1 : 1);
                if (i < 0 || j < 0 || j >= keys.length) return; [keys[i], keys[j]] = [keys[j], keys[i]];
                editZI(api, o => { o.isles.order = keys; }, iMsg);
                setTimeout(() => el.querySelector(`[data-dzi-key="${CSS.escape(k)}"] [data-dzi-${mv.dataset.dziUp !== undefined ? 'up' : 'down'}]:not([disabled])`)?.focus(), 0); return; }
            const tr = e.target.closest?.('[data-dzi-trace]');
            if (tr && el.contains(tr)) { const prev = previewOf(el); if (!prev) return; prev._dgmZoomBox = !prev._dgmZoomBox; prev._dgmBox = false; tr.setAttribute('aria-pressed', String(prev._dgmZoomBox)); tr.classList.toggle('is-active', prev._dgmZoomBox);
                if (prev._dgmZoomBox) A()?.toast?.(i18n('Trace le cadre du zoom sur l’aperçu : appuie, glisse, lâche.')); }
        }, sig);
        // la case de recherche des zones (la même liste que l'onglet Données : villes, départements, régions…)
        el.addEventListener('focusin', e => { const inp = e.target; if (!inp.matches?.('[data-dzi-search]')) return;
            zoneField(inp, {spec: () => api.spec(), pick: it => { if (it?.z?.bbox) addZoom(api, zoneBox(it.z), it.z.name); }}); }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'zooms-iles', title: `🔍 ${i18n('Zooms et îles')}`, when: s => s?.kind === 'choropleth' && levelOf(s.o || {})[0] !== 'par' && !okFrame(s.o?.__frame),
        hint: i18n('Des vignettes agrandies (Paris, Marseille, un département…) et les îles à part. Glisse-les sur l’aperçu pour les placer à la main. Elles ont le même fond que la carte.'),
        html: ziHtml, bind: ziBind,
    });

    /* ═════════ L'onglet « Depuis l'app » ═════════ */
    const typeOptions = sel => eventTypes().map(t => `<option value="${t.id}" ${Number(sel) === t.id ? 'selected' : ''}>${esc(t.ic)} ${esc(t.label)}${t.scope === 'family' ? ' ' + i18n('(famille)') : ''}${t.n ? ` — ${t.n}` : ' — ' + i18n('pas encore utilisée')}</option>`).join('') || `<option value="">${i18n('Chargement des sortes d’événements…')}</option>`;
    /* ─── ＋ Plusieurs données (règle de l'interface) : chaque donnée lue à part (fetchGeo), réunie par zone ou par lieu, un calcul
     * par zone (A ÷ B, A − B, ‰…, le moteur commun DGO.combine) ; « Donnée montrée » (o.mShow) choisit la colonne dessinée (s0),
     * les autres restent dans r.vals (un changement de donnée montrée ne relit rien). o.mMore : la liste, relue avec « Tenir à jour ». ─── */
    const DGOx = () => window.LCNDA_EXT?.diagramAppOpts || null;
    function showRows(s, show) {
        const names = Array.isArray(s.o?.mNames) ? s.o.mNames : []; if (names.length < 2) return s;
        const i = Math.max(0, Math.min(names.length - 1, Math.round(Number(show)) || 0)); s.o.mShow = i;
        s.rows = rowsOf(s).map(r => (Array.isArray(r.vals) ? {...r, s0: r.vals[i] === null || r.vals[i] === undefined ? '' : r.vals[i]} : r));
        s.series = [{...(s.series?.[0] || {}), name: String(names[i] || '')}];
        return s;
    }
    async function fillMany(s, q, fill) {
        const D = DGOx(), more0 = Array.isArray(s.o?.mMore) ? s.o.mMore : [], more = D && more0.length ? D.norm({what: 'persons', more: more0}).more : [];
        const rep = await fill(s, q);
        if (!more.length) { if (s.o) { delete s.o.mNames; delete s.o.mShow; } return rep; }
        const keyOf = r => r.label, fin = v => (Number.isFinite(num(v)) ? num(v) : null), results = [{rows: rowsOf(s).map(r => ({label: keyOf(r), value: fin(r.s0)}))}], names = [String(s.series?.[0]?.name || srcLabel(q))];
        const notes = new Map(rowsOf(s).filter(r => r.note).map(r => [r.label, r.note]));
        for (const m of more) {
            if (m.op) { names.push(''); continue; }
            const c = JSON.parse(JSON.stringify(s)), q2 = {...q, what: m.what}; delete q2.type; if (String(m.what).startsWith('saved:')) Object.assign(q2, D.savedParams(m.what));
            try { await fill(c, q2); } catch (_) { c.rows = []; }
            results.push({rows: rowsOf(c).map(r => ({label: keyOf(r), value: fin(r.s0)}))}); names.push(String(m.label || c.series?.[0]?.name || D.mLabel(m.what)));
            if (c.places) s.places = {...(s.places || {}), ...c.places};
        }
        const comb = D.combine(results, more, names), lastCalc = more.map(m => !!m.op).lastIndexOf(true);
        s.o = s.o || {}; s.o.mNames = comb.series.map(String);
        s.rows = comb.rows.map(r => ({label: r.label, s0: '', vals: r.values.map(v => (v === null || !Number.isFinite(Number(v)) ? null : Number(v))), ...(notes.get(r.label) ? {note: notes.get(r.label)} : {})}));
        showRows(s, Number.isFinite(Number(s.o.mShow)) && s.o.mShow !== '' ? s.o.mShow : lastCalc >= 0 ? lastCalc + 1 : 0); // un calcul : c'est lui qu'on montre d'abord
        return {...rep, zones: rep.zones ?? s.rows.length, points: rep.points ?? s.rows.length};
    }
    function appPane(box, api) {
        const put = s => (api.set || api.apply)(s);
        const spec = api.spec(), flows = spec.kind === 'flowmap', bub = spec.kind === 'bubblemap', srcs = flows ? SRC_FLOWS : SRC_ZONES, cur = parseLive(spec.live?.key) || {};
        const P = window.LCNDA_PICKER;
        box.innerHTML = `<h4>📍 ${flows ? i18n('Les migrations de ton arbre') : i18n('Les lieux de ton arbre')}</h4>
            <p class="muted">${bub ? 'Chaque lieu de ta base devient un rond, plus gros quand plus de personnes y sont nées (mariées, décédées). Les lieux avec des coordonnées sont placés exactement ; les autres sont cherchés par leur nom sur la carte. Le tableau est remplacé.' : flows ? 'Chaque personne relie deux lieux de ta base (ceux qui ont des coordonnées, ou une zone de la carte reconnue). Le tableau est remplacé.' : 'Chaque lieu de ta base est rattaché à sa zone (d’après ses coordonnées, sinon son département, sa région ou son pays ; pour les communes : son code INSEE, puis son nom et son département), puis les zones sont comptées. Le tableau est remplacé.'}</p>${!flows && !bub ? `<p class="muted">${esc(i18n('⛪ Au niveau « Paroisses » (Réglages → Niveau de détail) : une zone autour de chaque église, d’après les paroisses d’Ancien Régime de tes lieux ; un lieu sans paroisse compte pour lui-même.'))}</p>` : ''}
            <div class="dgm-form"><label>${esc(i18n('Ce qu’on compte'))}<select data-dgm-what>${flows ? srcs.map(([k, l]) => `<option value="${k}" ${cur.what === k ? 'selected' : ''}>${esc(l)}</option>`).join('') + `<option value="star">${esc(i18n('✳️ Tous les liens d’un lieu (carte en étoile)'))}</option>`
                : SRC_GROUPS.map(([g, items]) => `<optgroup label="${esc(g)}">${items.map(([k, l]) => `<option value="${k}" ${cur.what === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</optgroup>`).join('') + catalog(bub, cur.what)}</select></label>
            ${flows ? `<div data-dgm-starbox hidden><span class="pk-lab">${esc(i18n('Le village'))}</span><div data-dgm-hub>${P.pickerField({name: '', hiddenName: false, kind: 'place', inline: true})}</div>
                ${[['in', 'Conjoints venus s’y marier'], ['out', 'Enfants partis (nés ici, morts ou mariés ailleurs)'], ['emig', 'Émigrés (morts dans un autre pays)']].map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-dgm-link="${k}" checked> ${esc(i18n(l))}</label>`).join('')}</div>` : ''}
            ${flows ? '' : `<label data-dgm-typebox ${cur.what === 'type' ? '' : 'hidden'}>Quelle sorte d’événement<select data-dgm-type>${typeOptions(cur.type)}</select></label>`}
            ${!flows && DGOx() ? `<div data-dgm-more>${DGOx().html({...DGOx().DEF, what: cur.what && DGOx().isMeasure(cur.what) ? cur.what : 'births', more: spec.o?.mMore || []}, {fields: ['more'], kind: spec.kind})}</div>` : ''}
            ${!flows && (spec.o?.mNames || []).length > 1 ? `<label>${esc(i18n('Donnée montrée'))}<select data-dgm-show>${spec.o.mNames.map((n, i) => `<option value="${i}" ${Number(spec.o.mShow || 0) === i ? 'selected' : ''}>${esc(String.fromCharCode(65 + i))} · ${esc(n)}</option>`).join('')}</select></label>` : ''}
            <label class="checkbox-line"><input type="checkbox" data-dgm-anc ${cur.ancestors ? 'checked' : ''}> Seulement mes ancêtres (lignée Sosa)</label>
            <span class="dgm-period"><label>De l’année<input type="number" inputmode="numeric" data-dgm-from value="${esc(cur.from ?? '')}" placeholder="ex. 1700" min="-3000" max="3000"></label><label>à l’année<input type="number" inputmode="numeric" data-dgm-to value="${esc(cur.to ?? '')}" placeholder="ex. 1900" min="-3000" max="3000"></label></span>
            <label class="checkbox-line"><input type="checkbox" data-dgm-live ${spec.live?.key && cur.what ? 'checked' : ''}> 🔄 Tenir à jour (relire l’arbre à chaque affichage)</label>
            <button type="button" class="button small" data-dgm-go>Prendre ces chiffres</button><p class="dgm-msg" data-dgm-msg role="status"></p></div>
            ${flows ? `<h4>＋ Ajouter un flux</h4><div class="dgm-form dgm-addflow"><span class="pk-lab">Départ</span><div data-dgm-pa>${P.pickerField({name: '', hiddenName: false, kind: 'place', inline: true})}</div><span class="pk-lab">Arrivée</span><div data-dgm-pb>${P.pickerField({name: '', hiddenName: false, kind: 'place', inline: true})}</div><label>Combien<input type="number" inputmode="decimal" min="0" value="1" data-dgm-n></label><button type="button" class="button small" data-dgm-addflow>＋ Ajouter ce flux</button></div>
            <h4>📍 Les lieux du tableau</h4><p class="muted">Un lieu sans position (⚠) : choisis-le dans ta base ou dans les communes et villes du monde, ou tape ses coordonnées dans le tableau (« Rennes 48.11, -1.68 »).</p><div data-dgm-places></div><button type="button" class="button small secondary" data-dgm-find>🔍 Retrouver les lieux sans position</button>` : ''}`;
        const msg = t => { box.querySelector('[data-dgm-msg]').textContent = t; };
        const moreBox = box.querySelector('[data-dgm-more] [data-dgo-box]'); if (moreBox) DGOx().bind(moreBox, {cfg: {fields: ['more'], kind: spec.kind}});
        box.querySelector('[data-dgm-show]')?.addEventListener('change', e => { const s = api.spec(); put(showRows(s, e.target.value)); }); // « Donnée montrée » : rien à relire
        if (!flows) loadTypes().then(() => { const sel = box.querySelector('[data-dgm-type]'); if (sel && box.isConnected) { const v = sel.value || cur.type; sel.innerHTML = typeOptions(v); } });
        box.querySelector('[data-dgm-what]').addEventListener('change', e => { const tb = box.querySelector('[data-dgm-typebox]'); if (tb) tb.hidden = e.target.value !== 'type'; const sb = box.querySelector('[data-dgm-starbox]'); if (sb) sb.hidden = e.target.value !== 'star'; });
        box.querySelector('[data-dgm-hub]')?.addEventListener('picker-change', e => { box._hub = e.detail?.item || null; });
        const query = () => { const q = {what: box.querySelector('[data-dgm-what]').value}; if (q.what.startsWith('saved:')) Object.assign(q, window.LCNDA_EXT?.diagramAppOpts?.savedParams?.(q.what) || {}); if (q.what === 'type') q.type = Number(box.querySelector('[data-dgm-type]')?.value) || 0; if (box.querySelector('[data-dgm-anc]').checked) q.ancestors = 1; const f = box.querySelector('[data-dgm-from]').value.trim(), t = box.querySelector('[data-dgm-to]').value.trim(); if (/^-?\d{1,4}$/.test(f)) q.from = Number(f); if (/^-?\d{1,4}$/.test(t)) q.to = Number(t); return {...q, ...(window.LCNDA_EXT?.diagramAppOpts?.extra() || {})}; }; // + le groupe de personnes commun (heritage-diagram-options.js)
        box.querySelector('[data-dgm-go]').addEventListener('click', async e => {
            const b = e.currentTarget, q = query(); if (q.what === 'type' && !q.type) return msg('Choisis d’abord une sorte d’événement.');
            if (q.what === 'star') { // ✳️ la carte en étoile : les liens d'un lieu (api diagram_lot_c)
                const hub = box._hub, links = [...box.querySelectorAll('[data-dgm-link]')].filter(x => x.checked).map(x => x.dataset.dgmLink);
                if (!hub?.id) return msg(i18n('Choisis d’abord le village.')); if (!links.length) return msg(i18n('Coche au moins une sorte de lien.'));
                b.disabled = true; msg('⏳ ' + i18n('Lecture de l’arbre…'));
                try { const s = api.spec(), rep = await fillStar(s, q, hub, links); delete s.live;
                    msg(rep.flows ? '✓ ' + i18n('{n} pris dans l’arbre.', {n: i18n('{n} flux', {n: rep.flows, ctx: 'migration'})}) + (rep.lost ? ' ' + i18n('{n} : voir « Les lieux du tableau ».', {n: pl(rep.lost, 'lieu sans coordonnées', 'lieux sans coordonnées')}) : '') : i18n('Aucun lien trouvé pour ce lieu (naissance, mariage ou décès ailleurs).'));
                    put(s); paintPlaces?.(); } catch (err) { msg('⛔ ' + (err.message || 'Lecture impossible.')); } finally { b.disabled = false; }
                return;
            }
            b.disabled = true; msg('⏳ Lecture de l’arbre…');
            try {
                const s = api.spec(), prevLabel = box._lastLabel || s.live?.label || '', label = srcLabel(q).replace(/…$/, '') + (q.ancestors ? ' ' + i18n('(mes ancêtres)') : '') + (q.from || q.to ? ` ${q.from ?? '…'}–${q.to ?? '…'}` : '');
                const par = !flows && !bub && levelOf(s.o || {})[0] === 'par'; // ⛪ niveau « Paroisses »
                if (moreBox) { const mm = DGOx().read(moreBox).more || []; if (mm.length) s.o.mMore = mm; else delete s.o.mMore; delete s.o.mShow; }
                const rep = flows ? await fillFlows(s, q) : bub ? await fillMany(s, q, fillBubbles) : par ? await fillParishes(s, q) : await fillMany(s, q, fillZones);
                if (box.querySelector('[data-dgm-live]').checked) { const dg = Object.fromEntries(Object.entries(q).filter(([k]) => k.startsWith('dg_'))); s.live = {key: liveKey(q), label, ...(Object.keys(dg).length ? {dg} : {})}; } else delete s.live;
                const smp = (flows ? FLOW_SAMPLE() : bub ? BUBBLE_SAMPLE() : CHORO_SAMPLE()).o; if (!s.o.title || s.o.title === smp.title || (prevLabel && s.o.title === prevLabel)) s.o.title = label; box._lastLabel = label; if (s.o.subtitle === smp.subtitle) s.o.subtitle = ''; if (s.o.unit === smp.unit && !flows) s.o.unit = '';
                if (bub) msg(rep.points ? '✓ ' + i18n('{n} pris dans l’arbre.', {n: pl(rep.points, 'lieu')}) + (rep.lost ? ' ' + i18n(rep.lost > 1 ? '{n} : cherchés par leur nom sur la carte.' : '{n} : cherché par leur nom sur la carte.', {n: pl(rep.lost, 'lieu sans coordonnées', 'lieux sans coordonnées')}) : '') : i18n('Aucun lieu dans ton arbre pour ce choix.'));
                else if (flows) { if (!rep.flows) { msg(i18n('Aucun déplacement trouvé (il faut deux lieux différents pour une même personne).')); } else msg('✓ ' + i18n('{n} pris dans l’arbre.', {n: i18n('{n} flux', {n: rep.flows, ctx: 'migration'})}) + (rep.lost ? ' ' + i18n('{n} : voir « Les lieux du tableau ».', {n: pl(rep.lost, 'lieu sans coordonnées', 'lieux sans coordonnées')}) : '')); }
                else if (par) msg(rep.parishes ? '✓ ' + i18n('{n} prises dans l’arbre ({m} lieux rattachés à une paroisse d’Ancien Régime, les autres comptent pour eux-mêmes).', {n: pl(rep.parishes, 'paroisse'), m: rep.mapped}) : i18n('Aucun lieu avec des coordonnées pour ce choix : place d’abord tes lieux sur la carte.'));
                else msg(rep.zones ? '✓ ' + (rep.avg ? i18n('{n} à {z} (âge moyen sur {p} ; la carte montre des années, pas un nombre).', {n: pl(rep.places - rep.lost, 'lieu rattaché', 'lieux rattachés'), z: pl(rep.zones, 'zone'), p: pl(rep.people, 'personne')}) : i18n('{n} à {z}.', {n: pl(rep.places - rep.lost, 'lieu rattaché', 'lieux rattachés'), z: pl(rep.zones, 'zone')})) + (rep.lost ? ' ' + i18n('{n} hors de cette carte ou sans position ({list}).', {n: pl(rep.lost, 'lieu', 'lieux'), list: rep.lostNames.join(', ') + (rep.lost > rep.lostNames.length ? '…' : '')}) : '') : i18n('Aucun lieu de ton arbre ne tombe sur cette carte : change de carte ou de niveau dans Réglages.'));
                put(s);
            } catch (err) { msg('⛔ ' + (err.message || 'Lecture impossible.')); } finally { b.disabled = false; }
        });
        if (!flows) return;
        const paintPlaces = async () => {
            const s = api.spec(), o = s.o || {}, list = box.querySelector('[data-dgm-places]');
            const ids = [baseIdOf(o, viewOf(o)), 'monde-110m']; await Promise.all(ids.map(id => load(id).catch(() => {}))); const bases = ids.map(loaded).filter(Boolean);
            const names = [...new Set(rowsOf(s).flatMap(r => [r.from, r.to]).map(x => String(x ?? '').trim()).filter(Boolean))].slice(0, 200);
            list.innerHTML = names.length ? `<ul class="dgm-places">${names.map((n, i) => { const p = placeOf(s, n, bases); return `<li data-i="${i}"><span class="dgm-pl-n">${p ? '📍' : '⚠️'} ${esc(n)}</span>${p ? `<small class="muted">${r2(p[1])}, ${r2(p[0])}</small>` : `<span class="dgm-pl-pk" data-dgm-pk="${esc(n)}">${window.LCNDA_PICKER.pickerField({name: '', hiddenName: false, kind: 'place', inline: true, placeholder: i18n('Où est « {name} » ?', {name: n.slice(0, 30)})})}</span>`}</li>`; }).join('')}</ul>` : `<p class="muted">${i18n('Le tableau n’a pas encore de lieux.')}</p>`;
        };
        const setPlace = (s, name, it) => { const lat = Number(it?.lat), lon = Number(it?.lon); if (it?.lat === null || it?.lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) { A().toast('Ce lieu n’a pas de coordonnées : choisis-en un autre, ou tape ses coordonnées dans le tableau.', 'error'); return false; } s.places = {...(s.places || {}), [fold(name)]: {lat, lon, n: String(it.title || name).slice(0, 80)}}; return true; };
        box.querySelector('[data-dgm-places]').addEventListener('picker-change', e => { const host = e.target.closest('[data-dgm-pk]'); const it = e.detail?.item; if (!host || !it) return; const s = api.spec(); if (setPlace(s, host.dataset.dgmPk, it)) { put(s); paintPlaces(); } });
        box.querySelector('[data-dgm-find]').addEventListener('click', async e => {
            const b = e.currentTarget; b.disabled = true; let found = 0;
            try { const s = api.spec(), o = s.o || {}, bases = [baseIdOf(o, viewOf(o)), 'monde-110m'].map(loaded).filter(Boolean);
                const miss = [...new Set(rowsOf(s).flatMap(r => [r.from, r.to]).map(x => String(x ?? '').trim()).filter(n => n && !placeOf(s, n, bases)))].slice(0, 40);
                for (const n of miss) { try { const r = await A().api('picker_search', {kind: 'place', q: n.replace(/\(.*\)$/, '').trim(), limit: 5}); const it = (r.groups || []).flatMap(g => g.items || []).find(x => Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lon)) && x.lat !== null); if (it) { s.places = {...(s.places || {}), [fold(n)]: {lat: Number(it.lat), lon: Number(it.lon), n: String(it.title || n).slice(0, 80)}}; found++; } } catch (_) {} }
                A().toast(found ? i18n('{n} : vérifie-les sur la carte.', {n: pl(found, 'lieu retrouvé', 'lieux retrouvés')}) : i18n('Aucun lieu retrouvé : choisis-les un par un.')); if (found) put(s); paintPlaces();
            } finally { b.disabled = false; }
        });
        box.querySelector('[data-dgm-addflow]').addEventListener('click', () => {
            const a = box._pa, b = box._pb;
            if (!a || !b) return A().toast('Choisis le lieu de départ et le lieu d’arrivée.', 'error');
            const n = Math.max(0, num(box.querySelector('[data-dgm-n]').value)) || 1, s = api.spec();
            if (!setPlace(s, a.title, a) || !setPlace(s, b.title, b)) return;
            s.rows = [...rowsOf(s), {from: String(a.title).slice(0, 80), to: String(b.title).slice(0, 80), value: n}]; delete s.live;
            [box.querySelector('[data-dgm-pa] .pk'), box.querySelector('[data-dgm-pb] .pk')].forEach(f => { try { window.LCNDA_PICKER.pickerSet(f, null); } catch (_) {} }); box._pa = box._pb = null;
            put(s); paintPlaces(); A().toast('Flux ajouté.');
        });
        box.querySelector('[data-dgm-pa]').addEventListener('picker-change', e => { box._pa = e.detail?.item || null; });
        box.querySelector('[data-dgm-pb]').addEventListener('picker-change', e => { box._pb = e.detail?.item || null; });
        paintPlaces();
    }

    // l'onglet « Depuis l'app » de l'éditeur (kind.fromApp : html, puis bind avec {spec, apply, set})
    const FROM_APP = {html: () => '<div class="h-dg-app dgm-app" data-dgm-app></div>', bind: (pane, api) => { const box = pane.querySelector('[data-dgm-app]'); if (box) appPane(box, api); }};

    /* ═════════ Le champ « Zone » du tableau : une liste de choix au fil de la frappe ═════════
     * Mélange les zones de la carte à chaque niveau (départements, régions, provinces, cantons, pays, NUTS…) et, pour la
     * France, la Belgique, la Suisse et le Luxembourg, les communes (fichier chargé à la demande, dès 2 lettres).
     * Choisir écrit une valeur sans ambiguïté (« Montreuil (93) », « Ille-et-Vilaine », « BE-46030 »…) ; une ville (ou une
     * zone plus fine que le niveau de la carte) est retenue avec sa position (spec.places) : elle compte dans son
     * département, sa région… tant que la carte n'est pas au niveau des communes. Pastille orange : ligne ambiguë ou inconnue. */
    // niveau → [mot, finesse (0 = commune), « son … », « leur … », un/une]
    const LV = {circo: ['circonscription', .9, 'sa circonscription', 'leur circonscription', 'une circonscription'], circoA: ['circonscription', .9, 'sa circonscription', 'leur circonscription', 'une circonscription'], circo88: ['circonscription', .9, 'sa circonscription', 'leur circonscription', 'une circonscription'], can14: ['canton', .7, 'son canton', 'leur canton', 'un canton'],
        com: ['ville', 0, 'sa commune', 'leur commune', 'une ville'], par: ['paroisse', 0, 'sa paroisse', 'leur paroisse', 'une paroisse'], dep: ['département', 1, 'son département', 'leur département', 'un département'], prov: ['province', 1, 'sa province', 'leur province', 'une province'],
        cant: ['canton', 1, 'son canton', 'leur canton', 'un canton'], nuts2: ['région', 1, 'sa région', 'leur région', 'une région'], reg: ['région', 2, 'sa région', 'leur région', 'une région'],
        nuts1: ['grande région', 2, 'sa grande région', 'leur grande région', 'une grande région'], adm1: ['région', 1, 'sa région', 'leur région', 'une région'], nuts3: ['zone', .8, 'sa zone', 'leur zone', 'une zone'], cty: ['comté', .5, 'son comté', 'leur comté', 'un comté'], pays: ['pays', 3, 'son pays', 'leur pays', 'un pays'], cont: ['continent', 4, 'son continent', 'leur continent', 'un continent']};
    const levelWord = (map, lv) => { const w = map === 'ch' && lv === 'reg' ? LV.nuts1 : LV[lv] || ['zone', 1, 'sa zone', 'leur zone', 'une zone']; return [i18n(w[0], {ctx: 'niveau'}), w[1], i18n(w[2]), i18n(w[3]), i18n(w[4])]; };
    const ICON = lv => lv === 'com' ? '🏘' : lv === 'pays' || lv === 'cont' ? '🌍' : '🏛';
    /** les niveaux de la carte choisie, avec leur fond ; here = le niveau dessiné, com = celui des communes (ou null) */
    function zoneCtx(spec) {
        const o = spec.o || {}, map = mapOf(o), M = MAPS[map], cur = levelOf(o)[0];
        const levels = levelsOf(o).map(([lv, id, name]) => ({lv, id: lv === cur ? baseIdOf(o, viewOf(o)) : id === 'monde' ? 'monde-110m' : id, name, word: levelWord(map, lv), cur: lv === cur}))
            .filter(L => L.cur || (!EXTRA_LV.has(L.lv) && L.lv !== 'par')); // 🗳 circonscriptions, anciens découpages : ni chargés ni proposés tant que la carte n'est pas à ce niveau ; ⛪ « paroisse » n'a pas de zones à elle (le fond des départements) : pas proposée ailleurs
        return {o, map, M, levels, here: levels.find(l => l.cur), com: levels.find(l => l.lv === 'com') || null};
    }
    /** la ville (communes) de la carte qui contient ce fond, si son fichier est déjà chargé */
    const comFor = id => { for (const M of Object.values(MAPS)) { if (!M.levels.some(l => l[1] === id)) continue; const c = M.levels.find(l => l[0] === 'com'); if (c) return loaded(c[1]); } return null; };
    const suggIndex = b => b.sugg || (b.sugg = b.zones.map(z => ({z, k: nameKey(z.name), a: z.alt.filter(a => !/^\d/.test(a)).map(a => [nameKey(a), a]), c: fold(z.id).replace(/ /g, '')})));
    const parentZone = (C, it) => { // le département (province, canton…) d'une commune, la région d'un département…
        const ids = it.L.lv === 'com' ? [C.M.zoneBase] : C.levels.filter(l => l.word[1] > it.L.word[1] && l.lv !== 'com').map(l => l.id).concat(['continents']);
        for (const id of ids) { const b = id && loaded(id), p = b && b.zones.find(z => z.id === it.z.parent); if (p) return p; } return null; };
    /** ce qu'on écrit dans la case : la plus courte valeur qui retrouve cette zone (ou cette commune) sans ambiguïté */
    function valueOf(C, it, pz) {
        const {b, z} = it;
        if (!b.communes) { for (const v of [z.name, `${z.name} (${z.id})`]) if (matchZone(b, v) === z) return v; return z.id; }
        const tok = b.id === 'fr-communes' ? z.parent : b.id === 'ch-communes' ? (pz?.alt.find(a => /^[A-Z]{2}$/.test(a)) || pz?.name) : pz?.name || z.parent;
        for (const v of [z.name, tok && `${z.name} (${tok})`]) if (v && matchCommune(b, v).z === z) return v;
        return (b.pfx || '') + z.id;
    }
    /** les propositions pour un texte tapé : [{value, title, meta, kind, icon, L, b, z, remember, coarse}] */
    function zoneSuggest(spec, q, max = 14) {
        const C = zoneCtx(spec), qk = nameKey(q), qc = fold(q).replace(/ /g, ''); if (!qk) return [];
        // « Saint-Martin 32 », « Montreuil (62) » : le nom, puis le département (province, canton) qui départage
        const hm = String(q).match(/^(.+?)[\s,(]+([^\s,()]+)\)?\s*$/), head = hm ? nameKey(hm[1]) : '', cb = C.com && loaded(C.com.id), hp = hm && cb ? parentsOf(cb, hm[2]) : new Set();
        const sc = (k, x) => k === x ? 0 : k.startsWith(x) ? 1 : k.includes(' ' + x) ? 2 : 9, out = [];
        for (const L of C.levels) {
            if (C.here.lv === 'par' && L.lv !== 'com') continue; // ⛪ une paroisse : seulement les communes (pour sa position)
            const b = loaded(L.id); if (!b || (b.communes && qk.length < 2)) continue;
            for (const e of suggIndex(b)) {
                let s = sc(e.k, qk), alt = '';
                if (s > 0) for (const [ak, a] of e.a) { const s2 = sc(ak, qk) + .5; if (s2 < s) { s = s2; alt = a; } }
                if (e.c && (e.c === qc ? 0 : /\d/.test(qc) && (qc.length >= 3 || !b.communes) && e.c.startsWith(qc) ? 1.5 : 9) < s) { s = e.c === qc ? 0 : 1.5; alt = ''; }
                if (s > 2.5 && b.communes && hp.size && hp.has(e.z.parent) && sc(e.k, head) < 9) s = sc(e.k, head) - .2; // le nom et son département
                if (s < 9) out.push({L, b, z: e.z, s, alt, tier: L.cur ? 0 : b.communes ? 2 : 1});
            }
        }
        out.sort((x, y) => x.s - y.s || x.tier - y.tier || (x.z.old ? 1 : 0) - (y.z.old ? 1 : 0) || x.z.name.length - y.z.name.length || x.z.name.localeCompare(y.z.name, 'fr') || x.z.parent.localeCompare(y.z.parent, 'fr', {numeric: true}));
        return out.slice(0, max).map(it => {
            const pz = parentZone(C, it), value = valueOf(C, it, pz), com = it.L.lv === 'com', coarse = !com && it.L.word[1] > C.here.word[1];
            const ppz = com && pz && C.map === 'fr' ? loaded('fr-regions')?.zones.find(z => z.id === pz.parent) : null;
            const meta = com ? [pz?.name, ppz?.name, it.alt ? i18n('aussi « {name} »', {name: it.alt}) : ''].filter(Boolean).join(' · ')
                : [it.z.id && !/^x-/.test(it.z.id) && fold(it.z.id) !== fold(it.z.name) ? it.z.id : '', pz?.name, it.alt ? i18n('aussi « {name} »', {name: it.alt}) : '', coarse ? i18n('autre niveau : « {name} »', {name: i18n(it.L.name)}) : ''].filter(Boolean).join(' · ');
            return {value, title: com ? (value === (it.b.pfx || '') + it.z.id ? `${it.z.name} — ${value}` : value) : it.z.name, meta, kind: com && it.z.old ? i18n('ancienne commune') : it.L.word[0], icon: ICON(it.L.lv), L: it.L, b: it.b, z: it.z, cur: it.L.cur, coarse, remember: com || (!it.L.cur && !coarse)};
        });
    }
    /** une ville (ou une zone plus fine) choisie : sa position, pour la compter dans sa zone à tous les niveaux */
    function rememberPick(spec, value, it) {
        spec.places = {...(spec.places && typeof spec.places === 'object' ? spec.places : {})};
        spec.places[fold(value)] = {lat: Math.round(it.z.label[1] * 1e5) / 1e5, lon: Math.round(it.z.label[0] * 1e5) / 1e5, n: String(value).slice(0, 80), k: it.L.lv};
        prunePlaces(spec);
    }
    /** les positions retenues qui ne servent plus à aucune ligne s'en vont */
    function prunePlaces(spec) {
        if (!spec.places || typeof spec.places !== 'object') return;
        const used = new Set(rowsOf(spec, 40000).map(r => fold(r.label ?? r.zone)));
        Object.keys(spec.places).forEach(k => { if (!used.has(k)) delete spec.places[k]; }); if (!Object.keys(spec.places).length) delete spec.places;
    }
    const homonymsMsg = (b, s) => { const head = String(s).replace(/\(.*\)\s*$/, '').split(',')[0].trim(), n = (b.byName.get(nameKey(head)) || []).filter(z => !z.old).length;
        return n > 1 ? i18n('Plusieurs villes s’appellent {name} ({n}) : choisis-en une dans la liste.', {name: head, n}) : i18n('Plusieurs villes s’appellent {name} : choisis-en une dans la liste.', {name: head}); };
    /** l'état d'une ligne : {ok} ; {auto} (une ville, ou une zone plus fine, à retenir) ; {why, msg} (homonymes, autre niveau, inconnue) */
    function rowStatus(spec, raw) {
        const C = zoneCtx(spec), base = loaded(C.here.id), s = String(raw ?? '').trim();
        if (!s || !base) return {ok: true};
        if (C.here.lv === 'par') { // ⛪ une paroisse : il lui faut une position (choisie dans la liste, prise dans l'app, ou écrite)
            if (pickedOf(spec, s) || coordIn(s)) return {ok: true};
            const cp = C.com && loaded(C.com.id), mc = cp ? matchCommune(cp, s) : {z: null};
            if (mc.z) return {auto: {L: C.com, b: cp, z: mc.z}};
            return {why: 'inconnu', msg: i18n('Paroisse sans position : choisis sa commune dans la liste, ou écris « Nom 45.27, 1.77 ».'), pending: !!(C.com && !cp)};
        }
        const m = zoneOfRow(spec, base, s); if (m.z) return {ok: true, z: m.z, via: m.via};
        const cb = C.com && loaded(C.com.id);
        if (base.communes && m.why === 'homonymes') return {why: 'homonymes', msg: homonymsMsg(base, s)};
        // une zone d'un autre niveau (le nom exact d'une zone l'emporte sur une commune du même nom : « Bretagne »)
        for (const L of C.levels) {
            if (L.cur || L.lv === 'com') continue; const b = loaded(L.id), z = b && matchZone(b, s); if (!z) continue;
            if (L.word[1] < C.here.word[1]) return {auto: {L, b, z}}; // plus fin que la carte : compte dans sa zone
            return {why: 'niveau', msg: i18n('{name} est {a}, mais la carte montre le niveau « {level} » : choisis {b} dans la liste, ou change le niveau de détail (Réglages).', {name: z.name, a: L.word[4], level: i18n(C.here.name), b: C.here.word[4]})};
        }
        if (cb && !base.communes) { const mc = matchCommune(cb, s); if (mc.z) return {auto: {L: C.com, b: cb, z: mc.z}}; if (mc.why === 'homonymes') return {why: 'homonymes', msg: homonymsMsg(cb, s)}; }
        return {why: 'inconnu', msg: `Pas trouvé sur cette carte : vérifie l’orthographe, ou choisis dans la liste.`, pending: !!(C.com && !cb && /[a-z]{2}/i.test(fold(s)))};
    }
    /** les pastilles orange (lignes ambiguës ou inconnues) et la phrase « N villes comptent dans leur département » */
    async function refreshZoneCells(pane, api) {
        const spec = api.spec(); if (spec.kind !== 'choropleth') return;
        const C = zoneCtx(spec);
        await Promise.all([...C.levels.filter(L => L.lv !== 'com' || L.cur).map(L => L.id), C.M.zoneBase].filter(Boolean).map(id => load(id).catch(() => {})));
        if (api.spec() !== spec) return;
        let changed = false, pending = false, viaCom = 0;
        pane.querySelectorAll('input[data-dgm-zone]').forEach(inp => {
            let st = rowStatus(spec, inp.value);
            if (st.auto) { rememberPick(spec, inp.value.trim(), st.auto); changed = true; st = rowStatus(spec, inp.value); } // une ville tapée à la main : retenue comme si on l'avait choisie
            if (st.via === 'com' && C.here.lv !== 'com') viaCom++;
            if (st.pending) pending = true;
            const dot = inp.parentElement.querySelector('[data-dgm-dot]'); if (!dot) return;
            dot.hidden = !st.why; inp.classList.toggle('dgm-zbad', !!st.why);
            if (st.why) { dot.title = st.msg; dot.setAttribute('aria-label', st.msg); dot.dataset.why = st.why; }
        });
        const hint = pane.querySelector('[data-dgm-zhint]');
        if (hint) { hint.hidden = !viaCom; if (viaCom) hint.innerHTML = '🏘 ' + esc(i18n(viaCom > 1 ? '{n} villes comptent dans {where} sur cette carte (niveau « {level} »).' : '1 ville compte dans {where} sur cette carte (niveau « {level} »).', {n: viaCom, where: viaCom > 1 ? C.here.word[3] : C.here.word[2], level: i18n(C.here.name)})) + (C.com ? ` <button type="button" class="link-button" data-dgm-tocom>${i18n('Colorer les villes elles-mêmes')}</button>` : ''); }
        if (changed) api.changed();
        if (pending && C.com && !store.get(C.com.id)?.error) load(C.com.id).then(() => { if (pane.isConnected) refreshZoneCells(pane, api); }).catch(() => {});
    }
    /* la liste qui s'ouvre sous la case : celle de la case commune de l'app (app-picker.js, picker.css) — « N lieux trouvés · ↑ ↓ Entrée »,
       groupes, repère des villes, symbole des zones, lettres tapées surlignées, étiquette de sorte ; fixée à la fenêtre (le tableau défile dans sa boîte) */
    let AC = null, acSeq = 0, escAt = 0;
    const PKR = () => (typeof window !== 'undefined' && window.LCNDA_PICKER?.pickerRender) || null;
    function acClose() { if (!AC) return; AC.input.setAttribute('aria-expanded', 'false'); AC.input.removeAttribute('aria-activedescendant'); AC.el.remove(); AC = null; }
    function acPlace() {
        if (!AC) return; if (!AC.input.isConnected) return acClose();
        const r = AC.input.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = Math.min(vw - 16, Math.max(r.width, 360));
        const left = clamp(r.left, 8, Math.max(8, vw - w - 8)), below = vh - r.bottom, up = below < 280 && r.top > below, list = AC.el.querySelector('.pk-list');
        Object.assign(AC.el.style, {left: left + 'px', width: w + 'px', top: up ? '' : (r.bottom + 6) + 'px', bottom: up ? (vh - r.top + 6) + 'px' : ''});
        list.style.maxHeight = Math.max(160, Math.min(460, (up ? r.top : below) - 16)) + 'px'; list.classList.toggle('pk-up', up); // comme la case commune : vers le haut si la place manque
    }
    const hl = (t, q) => { const i = String(t).toLowerCase().indexOf(String(q).trim().toLowerCase()); return i < 0 || !String(q).trim() ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + String(q).trim().length)) + '</mark>' + esc(t.slice(i + String(q).trim().length)); };
    const acMark = (t, q, min) => PKR()?.mark ? PKR().mark(t, q, min) : min ? esc(t) : hl(t, q);
    /** le symbole de gauche, comme la case commune : le repère des lieux pour une ville, le symbole de la sorte (🏛 🌍) pour une zone */
    const acSym = it => it.L.lv === 'com' ? (PKR()?.sym?.({kind: 'place', group: 'map'}) || '<span class="pk-ic pin ref" aria-hidden="true"><span>○</span></span>') : `<span class="pk-ic" aria-hidden="true">${esc(it.icon)}</span>`;
    const acFound = n => PKR()?.found?.(n, 'place') || `${n} ${n > 1 ? 'lieux trouvés' : 'lieu trouvé'}`;
    function acRender(input, items, {loading, C, q}, ctx) {
        const host = input.closest('dialog') || document.body;
        if (!AC || AC.input !== input) { acClose(); const el = document.createElement('div'); el.className = 'pk dgm-ac'; el.innerHTML = '<div class="pk-list is-static"></div>'; host.appendChild(el);
            el.addEventListener('mousedown', e => e.preventDefault()); // la case garde la main
            el.addEventListener('click', e => { const it = e.target.closest('[data-i]'); if (it) acPick(Number(it.dataset.i)); const b = e.target.closest('[data-dgm-tocom]'); if (b) AC?.ctx.toCom?.(); });
            AC = {el, input, items: [], on: 0}; input.setAttribute('aria-expanded', 'true'); }
        // par sorte, comme les groupes de la case commune : le niveau de la carte d'abord, puis les autres niveaux, puis les villes
        const groups = [];
        items.forEach(it => { let g = groups.find(x => x.L === it.L); if (!g) groups.push(g = {L: it.L, items: [], t: it.L.cur ? 0 : it.L.lv === 'com' ? 2 : 1}); g.items.push(it); });
        groups.sort((a, b) => a.t - b.t); items = groups.flatMap(g => g.items);
        AC.on = !items.length ? -1 : AC.q !== q || AC.on < 0 ? 0 : Math.min(AC.on, items.length - 1); AC.items = items; AC.q = q; AC.C = C; AC.ctx = ctx; // nouveau texte : le premier choix
        const lid = 'dgm-ac-' + (input.dataset.r || input.dataset.dgmAcId || 0), hasCom = items.some(it => it.L.lv === 'com'), qq = String(q).replace(/\s*[(,].*$/, '');
        let i = 0;
        const body = groups.map(g => `<div class="pk-grp${g.t ? ' gray' : ''}" role="presentation">${esc(i18n(g.L.name))}</div>` + g.items.map(it => { const n = i++, on = n === AC.on, title = acMark(it.title, qq), hit = title.includes('<mark>');
            return `<div class="pk-item pk-row${on ? ' on' : ''}" role="option" id="${lid}-${n}" data-i="${n}" data-row="${n}" aria-selected="${on}">${acSym(it)}<div class="pk-txt"><div class="pk-name">${title}</div>${it.meta ? `<div class="pk-meta">${hit ? esc(it.meta) : acMark(it.meta, qq, 3)}</div>` : ''}</div><span class="pk-badge2${it.cur ? ' blue' : ''}">${esc(it.kind)}</span></div>`; }).join('')).join('');
        AC.el.querySelector('.pk-list').innerHTML = (items.length ? `<div class="pk-head"><span>${esc(acFound(items.length))}</span><span>↑ ↓ ${i18n('Entrée')}</span></div>` : '')
            + `<div class="pk-scroll" role="listbox" id="${lid}" aria-label="${esc(i18n('Zones proposées'))}">${body}${!items.length && !loading ? `<div class="pk-empty">${i18n('{none} pour « {q} ». Vérifie l’orthographe', {none: esc(i18n('Aucun lieu')), q: esc(q)})}.</div>` : ''}</div>`
            + (loading ? `<div class="pk-loading" data-dgm-acload><span class="pk-spin"></span> ${esc(i18n('chargement des communes…'))}</div>` : '')
            + (hasCom && C.here.lv !== 'com' && ctx.toCom ? `<div class="pk-hint">${esc(i18n('Une ville compte dans {where} sur cette carte.', {where: C.here.word[2]}))} <button type="button" class="link-button" data-dgm-tocom>${esc(i18n('Colorer les villes elles-mêmes'))}</button></div>` : '');
        input.setAttribute('aria-controls', lid); if (AC.on >= 0) input.setAttribute('aria-activedescendant', `${lid}-${AC.on}`); else input.removeAttribute('aria-activedescendant');
        acPlace();
    }
    async function acOpen(input, ctx) {
        const q = input.value.trim(), spec = ctx.spec(), tok = ++acSeq; if (!q) return acClose();
        const C = zoneCtx(spec);
        await Promise.all([...C.levels.filter(L => L.lv !== 'com').map(L => L.id), C.M.zoneBase, C.map === 'fr' ? 'fr-regions' : ''].filter(Boolean).map(id => load(id).catch(() => {})));
        if (tok !== acSeq || document.activeElement !== input) return;
        const wantCom = !ctx.here && !!C.com && (/[a-z]{2}/.test(fold(q)) || /^\d{3,}/.test(q)), loading = wantCom && !loaded(C.com.id) && !store.get(C.com.id)?.error;
        if (loading) load(C.com.id).then(() => { if (AC?.input === input && document.activeElement === input) acOpen(input, ctx); ctx.loaded?.(); }).catch(() => { if (AC?.input === input) acOpen(input, ctx); });
        let items = zoneSuggest(spec, q); if (ctx.here) items = items.filter(it => it.L.cur); // ctx.here : seulement les zones dessinées (un drapeau par zone)
        acRender(input, items, {loading, C, q}, ctx);
    }
    function acMove(d) { if (!AC?.items.length) return; AC.on = (AC.on + d + AC.items.length) % AC.items.length; AC.el.querySelectorAll('.pk-item').forEach((el, i) => { el.classList.toggle('on', i === AC.on); el.setAttribute('aria-selected', String(i === AC.on)); if (i === AC.on) el.scrollIntoView({block: 'nearest'}); }); AC.input.setAttribute('aria-activedescendant', `${AC.input.getAttribute('aria-controls')}-${AC.on}`); }
    let picking = false, zonePane = null;
    function acPick(i, next = false) { const it = AC?.items[i]; if (!it) return; const input = AC.input, ctx = AC.ctx; acClose(); ctx.pick(it, input, next); }
    /** les touches de la case, comme la case commune : ↑ ↓ choisir, Entrée valider, Échap fermer (la liste, pas l'éditeur), Tab partir */
    function acKey(e, inp, ctx) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (AC?.input === inp) acMove(e.key === 'ArrowDown' ? 1 : -1); else acOpen(inp, ctx); }
        else if (e.key === 'Enter' && AC?.input === inp && AC.on >= 0) { e.preventDefault(); acPick(AC.on, true); }
        else if (e.key === 'Escape' && AC?.input === inp) { e.preventDefault(); e.stopPropagation(); escAt = Date.now(); acClose(); }
        else if (e.key === 'Tab') acClose();
    }
    const acKeepDialog = dlg => { if (!dlg || dlg._dgmAcEsc) return; dlg._dgmAcEsc = true; dlg.addEventListener('cancel', e => { if (Date.now() - escAt < 300) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); };
    const acAttrs = inp => { inp.setAttribute('autocomplete', 'off'); inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-expanded', 'false'); };
    /** une case « zone » ailleurs (🚩 un drapeau par zone…) : la même liste ; opts = {spec: () => spec, pick(it, input), here: seulement le niveau dessiné} */
    let acN = 0;
    function zoneField(inp, opts) {
        if (!inp || inp._dgmAc) return; inp._dgmAc = true; inp.dataset.dgmAcId = 'z' + (++acN); acAttrs(inp);
        const ctx = {spec: opts.spec, here: !!opts.here, pick: (it, input) => { input.value = it.value; input.dispatchEvent(new Event('change', {bubbles: true})); opts.pick?.(it, input); }};
        inp.addEventListener('input', () => acOpen(inp, ctx));
        inp.addEventListener('keydown', e => acKey(e, inp, ctx));
        inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp && AC?.input === inp) acClose(); }, 150));
        inp.addEventListener('focus', () => acKeepDialog(inp.closest('dialog')));
    }
    /** ＋ Toutes les zones de la carte : une ligne déjà nommée par zone qui n’est pas encore dans le tableau (3 142 comtés des États-Unis, 101 départements…), à remplir ou à coller depuis un tableur */
    async function toutesZones(pane, api) {
        const spec = api.spec(), o = spec.o || {}, M = MAPS[mapOf(o)], b = await load(baseIdOf(o, viewOf(o))).catch(() => null), zb = M.zoneBase ? await load(M.zoneBase).catch(() => null) : null; if (!b || api.spec() !== spec) return;
        const usa = b.id === 'us-comtes', fz = o.frame === 'zone' && zb ? matchZone(zb, o.frameZone) : null, v = o.frame && o.frame !== 'zone' ? viewOf(o) : null, C = zoneCtx(spec);
        const Z = b.zones.filter(z => !z.old && !(usa && PARENT_NAMES[z.parent] && !/^US-(AK|HI)$/.test(z.parent)) && (!fz || z.parent === fz.id) && (!v || (z.label[0] >= v[0] && z.label[0] <= v[2] && z.label[1] >= v[1] && z.label[1] <= v[3])));
        if (Z.length > 5000) return A()?.toast?.(i18n('Cette carte a {n} zones, c’est trop pour un tableau : choisis d’abord une partie de la carte (« Partie de la carte », dans les réglages).', {n: fmt(Z.length)}), 'warning');
        const rows = spec.rows = (Array.isArray(spec.rows) ? spec.rows : []), avant = [...rows], vus = new Set(rowsOf(spec).map(r => zoneOfRow(spec, b, r.label ?? r.zone).z).filter(Boolean));
        const nom = z => { const n = usa ? `${z.name} (${z.parent.replace(/^US-/, '')})` : ''; return n && matchZone(b, n) === z ? n : valueOf(C, {b, z, L: C.here}, b.communes ? parentZone(C, {L: C.here, b, z}) : null); }, clef = z => (usa ? `${z.parent}|${z.name}` : /^\d[\dAB]\d?$/.test(z.id) ? z.id : fold(z.name));
        const plus = Z.filter(z => !vus.has(z)).map(z => [clef(z), z]).sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([, z]) => ({label: nom(z), s0: ''}));
        if (!plus.length) return A()?.toast?.(i18n('Toutes les zones de la carte sont déjà dans le tableau.'));
        const refaire = l => { spec.rows = l; api.changed(); (pane.closest('dialog, .modal') || document).querySelector('[data-dg-tab="data"]')?.click(); };
        refaire([...rows.filter(r => r && Object.values(r).some(x => String(x ?? '').trim())), ...plus]); A()?.undoToast?.(plus.length > 1 ? i18n('{n} zones ajoutées au tableau : écris leurs chiffres, ou colle une colonne depuis un tableur.', {n: fmt(plus.length)}) : i18n('1 zone ajoutée au tableau.'), {undo: () => refaire(avant)});
    }
    function toCommunes() { if (!zonePane) return; const api = zonePane._dgmZApi; acClose(); api.set({level: 'com'}); setTimeout(() => refreshZoneCells(zonePane, api), 0); A()?.toast?.('Niveau « Communes » : chaque ville a sa couleur.'); }
    /** l'onglet Données de la carte colorée : chaque case « Zone » devient un champ à propositions */
    function dataPane(pane, api) {
        acClose();
        if (api.spec().kind !== 'choropleth') return;
        pane._dgmZApi = api; zonePane = pane;
        const sec = pane.querySelector('[data-grid="0"]'); if (!sec) return;
        sec.querySelectorAll('input[data-k="label"]').forEach(inp => {
            Object.assign(inp.dataset, {dgmZone: '1'}); acAttrs(inp);
            if (!inp.placeholder) inp.placeholder = 'Tape un nom ou un code…';
            const td = inp.parentElement; td.classList.add('dgm-zcell'); td.insertAdjacentHTML('beforeend', '<button type="button" class="dgm-zdot" data-dgm-dot hidden></button>');
        });
        sec.querySelector('.h-dg-tablewrap')?.insertAdjacentHTML('beforebegin', '<p class="dgm-zhint" data-dgm-zhint hidden></p>');
        if (levelOf(api.spec().o || {})[0] !== 'par') sec.querySelector('[data-dg-add]')?.insertAdjacentHTML('afterend', `<button type="button" class="button small secondary" data-dgm-toutes title="${esc(i18n('Une ligne par zone, déjà nommée : il reste à écrire les chiffres, ou à les coller depuis un tableur'))}">＋ ${esc(i18n('Toutes les zones de la carte'))}</button>`);
        if (!pane._dgmZBound) {
            pane._dgmZBound = true;
            pane._dgmZCtx = {spec: () => pane._dgmZApi.spec(), loaded: () => refreshZoneCells(pane, pane._dgmZApi), toCom: toCommunes,
                pick: (it, input, next) => { const a = pane._dgmZApi, spec = a.spec();
                    picking = true; input.value = it.value; input.dispatchEvent(new Event('input', {bubbles: true})); picking = false; // le tableau (et le dessin) suivent
                    if (it.remember) rememberPick(spec, it.value, it); else prunePlaces(spec);
                    a.changed(); refreshZoneCells(pane, a);
                    if (next) input.closest('tr')?.querySelector('input.is-num')?.focus(); }};
            const zin = e => e.target?.matches?.('input[data-dgm-zone]') && pane._dgmZApi?.spec().kind === 'choropleth' ? e.target : null;
            pane.addEventListener('input', e => { const inp = zin(e); if (inp && !picking) acOpen(inp, pane._dgmZCtx); });
            pane.addEventListener('keydown', e => { const inp = zin(e); if (inp) acKey(e, inp, pane._dgmZCtx); });
            pane.addEventListener('focusout', e => { const inp = zin(e); if (!inp) return; setTimeout(() => { if (document.activeElement === inp) return; if (AC?.input === inp) acClose(); if (pane.isConnected) refreshZoneCells(pane, pane._dgmZApi); }, 150); });
            pane.addEventListener('click', e => {
                const dot = e.target.closest('[data-dgm-dot]'); if (dot) { const inp = dot.parentElement.querySelector('input[data-dgm-zone]'); if (inp) { inp.focus(); acOpen(inp, pane._dgmZCtx); } return; }
                if (e.target.closest('[data-dgm-tocom]')) toCommunes();
                if (e.target.closest('[data-dgm-toutes]')) toutesZones(pane, pane._dgmZApi);
            });
            pane.addEventListener('scroll', acPlace, true); if (window.LCNDA_PERF?.tantQue) window.LCNDA_PERF.tantQue(pane, window, 'resize', () => acPlace()); else window.addEventListener('resize', acPlace);
            // Échap ferme la liste, pas l'éditeur
            acKeepDialog(pane.closest('dialog'));
        }
        refreshZoneCells(pane, api);
    }

    /* ═════════ L'enregistrement des deux sortes ═════════ */
    const KINDS = {
        choropleth: {icon: '🗺️', label: 'Carte colorée par zones (départements, régions, pays…)', group: 'Cartes', render: remember(choropleth), noLegend: true,
            grids: [{key: 'rows', label: 'Les zones et leurs chiffres', series: 1, cols: [C('label', 'Zone (nom ou code : 35, FRH03, BE, Vaud…)'), C('note', 'Note (dans la bulle)')]}],
            options: CHORO_OPTS, sample: CHORO_SAMPLE, resolve, afterDraw, fromApp: FROM_APP, dataPane,
            describe: spec => i18n('Carte colorée : {n} zones ({map}, {level}).', {n: rowsOf(spec).length, map: mapOf(spec.o || {}) === 'pays' ? paysName(paysOf(spec.o)) : i18n(MAPS[mapOf(spec.o || {})].label), level: i18n(levelOf(spec.o || {})[2]).toLowerCase()})},
        flowmap: {icon: '🧭', label: 'Carte des migrations (flèches d’un lieu à un autre)', group: 'Cartes', render: remember(flowmap), noLegend: true,
            grids: [{key: 'rows', label: 'Les flux (départ → arrivée)', cols: [C('from', 'Départ (lieu)'), C('to', 'Arrivée (lieu)'), C('value', 'Combien', 'number'), C('color', 'Couleur', 'color')]}],
            options: FLOW_OPTS, sample: FLOW_SAMPLE, resolve, afterDraw, fromApp: FROM_APP,
            describe: spec => i18n('Carte des migrations : {n} flux.', {n: rowsOf(spec).length})},
        bubblemap: {icon: '⚪', label: 'Carte à symboles proportionnels (ronds par lieu)', group: 'Cartes', render: remember(bubblemap), noLegend: true,
            grids: [{key: 'rows', label: 'Les lieux (ou zones) et leurs chiffres', series: 1, cols: [C('label', 'Lieu ou zone (« Rennes », « Rennes 48.11, -1.68 », « 35 »…)'), C('note', 'Note (dans la bulle)')]}],
            options: BUBBLE_OPTS, sample: BUBBLE_SAMPLE, resolve, afterDraw, fromApp: FROM_APP,
            describe: spec => i18n('Carte à symboles proportionnels : {n} lieux.', {n: rowsOf(spec).length})},
    };
    for (const [k, kind] of Object.entries(KINDS)) { if (!DR.KINDS[k]) DR.KINDS[k] = kind; }
    ext.diagramCartes = {forget, MAPS, paysIndex, paysLevels, paysName, paysOf, fileOf, mapForPoints, paysList: () => (paysIdx ? paysIdx.map(x => [x.c, x.n, x.a || []]) : PAYS_SHORT.map(c => [c, PAYS_FR[c], []])), FRAMES_WORLD, FRAMES_FR, load, loaded, decode, makeProj, fitProj, matchZone, matchCommune, joinRows, zoneOfRow, zoneSuggest, zoneField, rowStatus, rememberPick, zoneOfPlace, placeOf, flowsOf, breaksOf, scaleOf, resolve, parseLive, liveKey, inZone, idfOf, SRC_GROUPS, bubblesOf,
        // pour les cartes de heritage-diagram-cartes2.js (points, hexagones, cartogramme, carte qui raconte) : mêmes fonds, mêmes projections
        // 🗂 carte en couches, ▦ motifs, 📐 Jenks, 〰 faisceaux (heritage-diagram-couches.js, cartes-plus4.js) ; pending() : les fonds en cours de chargement
        okFrame, jenks, centreOf, DIVERGE, patternsFor, patternize, bundleFlows, polyPath, cutEnd, pending: () => Promise.allSettled([...store.values()].filter(x => x.promise).map(x => x.promise)),
        zoomsOf, zoomStore, islesCfg, islandGroups, ZOOM_PRESETS, zoomTemplates, writeZoomTemplates, ZT_KEY, // 🔍 zooms et îles ; ☆ mes modèles de zoom
        mapOf, levelOf, viewOf, baseIdOf, ctxIdOf, needBases, drawBase, attrOf, autoProj, projOf, projZones, linesPath, geoOf, PROJS, PROJ_GROUPS, PROJ_TAGS, PROJ_VARS, PROJ_ALIASES, projFind, WAGNER_PARAMS, D3P, D3X, projExtra, MORPH, mixOf, morphParam, loadD3Proj, d3Ready, projHintHtml, flipProj, compassRose, isSouth, GLOBE, lambert93, lambert93inv, projChoices, fitView, mapOpts, remember, afterDraw, fillZones, communeOfPlace, zoneAt, RAMPS, rampAt, SEA, LAND, FROM_APP};
    ext.diagramCartes.zoomTitle = zoomTitle; // 🗂 les noms des zooms dans les Calques (heritage-diagram-calques.js)
})();
