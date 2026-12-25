/* LCNDA — 🌊 « Fleuves et bassins », dans Diagrammes → Nouveau diagramme → 🗺 Cartes, et un calque de Carte libre
 * (maquette validée : docs/design/projections-fleuves.html).
 *  Chaque rivière prend la couleur de son grand bassin (ou une seule couleur, ou une couleur selon sa taille) ; son trait grossit avec
 *  sa taille. Les lieux de la famille (naissances, mariages, décès) se posent dessus. À côté :
 *   « 👪 Ma famille par bassin » : les événements comptés par bassin du lieu (contour du bassin, sinon la rivière la plus proche) ;
 *   « 🚣 Les métiers de l'eau » : bateliers, mariniers, flotteurs, pêcheurs, passeurs, lavandières, meuniers… trouvés dans les
 *     professions de la base (la liste « river_jobs » d'assets/data/metiers-sites.json, celle des Métiers et rivières), posés sur
 *     la rivière la plus proche de leur lieu.
 *  Les rivières (données ouvertes seulement, jamais rien sur les personnes) :
 *   · France : BD TOPAGE® (IGN, OFB) par le Sandre, Licence Ouverte 2.0 — le grand pack « tl-fleuves_fr » (six bassins) ;
 *   · Monde : Natural Earth 1:10 m, domaine public — le grand pack « tl-fleuves_monde » (un bassin = un réseau de rivières) ;
 *     les deux fabriqués par .github/workflows/fleuves-bassins.yml (scripts/fleuves-bassins/build.py), installés à la demande
 *     (📦 Installer, app-grands-packs.js ; lot L, version « telech-l-donnees »), puis servis à assets/data/<pack>.json.gz ;
 *   · ailleurs, pays par pays : OpenStreetMap, « © les contributeurs d’OpenStreetMap », ODbL 1.0 — les grands packs
 *     « tl-fleuves_osm_<pays> » (le monde entier : la table MONDE ci-dessous, scripts/fleuves-bassins/lots.txt), même fabrique (« quoi : osm », scripts/fleuves-bassins/osm.py) ;
 *     bases dérivées, publiées elles aussi sous ODbL 1.0 ; plusieurs pays installés se dessinent ensemble (échelle « Ma région / un pays ») ;
 *     les pays de la famille proposés d'abord (api gp_fleuves_family : calculé sur la base locale, sans vivants ni fiches confidentielles) ;
 *     le dessin reste en SVG (export, 📐 atelier) : seulement les cours d'eau du cadre, la classe minimale selon l'étendue montrée
 *     (les ruisseaux seulement de près), les points à moins d'un demi-pixel sautés ; les canaux en tirets ;
 *   · en attendant : une esquisse dessinée à la main (les grands fleuves de France, à peu près), dite comme telle sur la carte.
 *   (EU-Hydro, Copernicus : pas repris — sa licence n'a pas été vérifiée comme ouverte.)
 *  Les lieux et les métiers : api cartes_plus7 (events) et cartes_plus2 (trades), filtrés côté serveur : jamais un vivant ni une
 *  fiche confidentielle. Rien ne part sur Internet. Mode consultation et invités du wifi : on regarde seulement (pas d'installation).
 *  Réglages : spec.o (simples d'abord, puis « ⚙️ Réglages avancés ▸ ») ; les derniers choix d'allure dans « genealogie-carte-fleuves ».
 *  Essai : tests/test-projections-fleuves.js. API : LCNDA_EXT.diagramFleuves = {core, sample, ESQUISSE, BASINS, riversOf, KIND}
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    /* 🌍 Le reste du monde (scripts/fleuves-bassins/lots.txt) : par continent, code → [nom, poids estimé du pack en octets, cadre o,s,e,n].
     * Un groupe de pays (un seul extrait chez Geofabrik) = un seul pack. Lu aussi par app-grands-packs.js (nom, poids, liste). */
    const MONDE = {
        af: {eg: ['Égypte', 2000000, [24.7,21.9,36.9,31.7]], ly: ['Libye', 520000, [9.3,19.4,25.2,33.2]], mr: ['Mauritanie', 320000, [-17.1,14.7,-4.8,27.3]],
            ml: ['Mali', 1200000, [-12.3,10.1,4.3,25]], bf: ['Burkina Faso', 1200000, [-5.6,9.4,2.4,15.1]], ne: ['Niger', 1000000, [0.1,11.6,16,23.6]],
            td: ['Tchad', 1200000, [13.4,7.4,24,23.5]], ci: ['Côte d’Ivoire', 1300000, [-8.7,4.3,-2.5,10.8]], gn: ['Guinée', 1200000, [-15.1,7.2,-7.6,12.7]],
            bj: ['Bénin', 910000, [0.7,6.2,3.9,12.4]], tg: ['Togo', 780000, [-0.1,6,1.8,11.2]], gw: ['Guinée-Bissau', 200000, [-16.8,10.9,-13.7,12.7]],
            sl: ['Sierra Leone', 780000, [-13.3,6.9,-10.2,10]], lr: ['Liberia', 650000, [-11.6,4.3,-7.3,8.6]], cv: ['Cap-Vert', 130000, [-25.4,14.8,-22.6,17.1]],
            gh: ['Ghana', 1300000, [-3.3,4.7,1.2,11.2]], ng: ['Nigeria', 7800000, [2.6,4.2,14.7,13.9]], cm: ['Cameroun', 2600000, [8.5,1.6,16.2,13.1]],
            cf: ['République centrafricaine', 910000, [14.4,2.2,27.5,11]], ga: ['Gabon', 320000, [8.7,-4,14.5,2.3]], cg: ['Congo-Brazzaville', 520000, [11.1,-5.1,18.7,3.7]],
            cd: ['Congo (RDC)', 5200000, [12.2,-13.4,31.3,5.4]], gq: ['Guinée équatoriale', 100000, [8.4,1,11.4,3.8]], st: ['Sao Tomé-et-Principe', 50000, [6.4,0.1,7.5,1.6]],
            rw: ['Rwanda', 1000000, [28.8,-2.9,30.9,-1]], bi: ['Burundi', 780000, [29,-4.5,30.8,-2.3]], dj: ['Djibouti', 100000, [41.7,10.9,43.5,12.8]],
            km: ['Comores', 100000, [43.2,-12.4,44.6,-11.4]], mu: ['Maurice', 200000, [57.3,-20.5,57.8,-19.9]], sc: ['Seychelles', 50000, [55.5,-4.7,55.6,-4.6]],
            re: ['La Réunion', 460000, [55.2,-21.4,55.9,-20.8]], yt: ['Mayotte', 130000, [45,-13.1,45.3,-12.6]], et: ['Éthiopie', 2000000, [33,3.4,48,14.9]],
            er: ['Érythrée', 160000, [36.4,12.3,43.2,18.1]], so: ['Somalie', 1600000, [40.9,-1.7,51.4,12]], sd: ['Soudan', 2000000, [21.8,8.6,38.7,22]],
            ss: ['Soudan du Sud', 1300000, [24.1,3.4,35.3,12.3]], ke: ['Kenya', 3900000, [33.9,-4.7,41.9,5.5]], ug: ['Ouganda', 4600000, [29.5,-1.4,35,4.3]],
            tz: ['Tanzanie', 8400000, [29.3,-11.8,40.5,-1]], mz: ['Mozambique', 3200000, [30.2,-26.9,40.9,-10.4]], mw: ['Malawi', 2200000, [32.6,-17.2,35.9,-9.4]],
            zm: ['Zambie', 3600000, [21.9,-18.1,33.7,-8.1]], zw: ['Zimbabwe', 1300000, [25.2,-22.5,33.1,-15.6]], bw: ['Botswana', 910000, [19.9,-26.9,29.4,-17.7]],
            na: ['Namibie', 650000, [11.7,-29,25.3,-16.9]], za: ['Afrique du Sud et Lesotho', 5800000, [16.4,-34.9,32.9,-22.1]], sz: ['Eswatini', 200000, [30.7,-27.4,32.2,-25.7]],
            ao: ['Angola', 1300000, [11.7,-18.1,24.1,-4.4]], sh: ['Sainte-Hélène', 50000, [-14.5,-40.4,-5.6,-7.8]], ic: ['Îles Canaries', 650000, [-18.2,27.6,-13.3,29.5]]},
        as: {sy: ['Syrie', 1200000, [35.7,32.3,42.4,37.3]], jo: ['Jordanie', 520000, [34.9,29.1,39.3,33.4]], il: ['Israël et Palestine', 1700000, [34.2,29.4,35.9,33.4]],
            iq: ['Irak', 1600000, [38.7,29,48.6,37.4]], sa: ['Pays du Golfe (Arabie saoudite, Émirats, Koweït, Bahreïn, Qatar, Oman)', 3400000, [34.5,16.3,59.9,32.2]],
            ye: ['Yémen', 650000, [42.5,12.3,54.6,19]], ir: ['Iran', 3200000, [44,25.1,63.4,39.8]], kh: ['Cambodge', 650000, [102.3,10.4,107.7,14.8]],
            la: ['Laos', 650000, [100.1,13.9,107.7,22.5]], th: ['Thaïlande', 4600000, [97.4,5.6,105.7,20.5]], mm: ['Myanmar (Birmanie)', 2000000, [92.1,9.9,101.2,28.6]],
            my: ['Malaisie, Singapour et Brunei', 3900000, [99.6,0.8,119.3,7.4]], id: ['Indonésie', 21000000, [95.2,-11,141,5.9]], ph: ['Philippines', 6500000, [117,5,126.6,20.8]],
            tl: ['Timor oriental', 200000, [124,-9.6,127.3,-8.1]], in: ['Inde', 20000000, [68.1,6.7,97.4,35.5]], pk: ['Pakistan', 2000000, [60.8,23.8,77.1,37.1]],
            af: ['Afghanistan', 2000000, [60.4,29.3,74.9,38.5]], bd: ['Bangladesh', 4600000, [88,20.7,92.7,26.6]], np: ['Népal', 2000000, [80,26.3,88.2,30.4]],
            bt: ['Bhoutan', 260000, [88.7,26.7,92.1,28.4]], lk: ['Sri Lanka', 1300000, [79.7,5.9,81.9,9.9]], mv: ['Maldives', 50000, [73.4,3.2,73.6,4.2]],
            kz: ['Kazakhstan', 2600000, [46.6,40.6,87.4,55.4]], kg: ['Kirghizstan', 650000, [69.2,39.2,80.3,43.3]], uz: ['Ouzbékistan', 2000000, [55.9,37.1,73.2,45.6]],
            tj: ['Tadjikistan', 520000, [67.3,36.6,75.2,41.1]], tm: ['Turkménistan', 320000, [52.4,35.1,66.7,42.8]], mn: ['Mongolie', 650000, [87.7,41.5,119.9,52.2]],
            cn: ['Chine', 18000000, [73.6,18.2,134.8,53.6]], jp: ['Japon', 30000000, [123.8,24.2,145.9,45.6]], kr: ['Corée du Sud', 3200000, [126.1,33.2,131,38.7]],
            kp: ['Corée du Nord', 650000, [124.3,37.7,130.7,43]], tw: ['Taïwan', 3900000, [118.4,21.9,122,25.3]]},
        eu: {gg: ['Jersey et Guernesey', 78000, [-2.7,49.1,-1.9,49.8]]},
        na: {gp: ['Guadeloupe', 320000, [-61.85,15.8,-60.95,16.55]], mq: ['Martinique', 260000, [-61.25,14.35,-60.8,14.9]],
            ht: ['Haïti et République dominicaine', 1200000, [-74.5,17.4,-68.3,20.1]], cu: ['Cuba', 650000, [-84.9,19.8,-74.1,23.2]], jm: ['Jamaïque', 130000, [-78.3,17.7,-76.2,18.6]],
            bs: ['Bahamas', 130000, [-78.8,20.9,-72.9,27]], bz: ['Belize', 130000, [-89.3,15.8,-87.8,18.5]], gt: ['Guatemala', 520000, [-92.3,13.7,-88.2,17.9]],
            hn: ['Honduras', 520000, [-89.4,12.9,-83.1,16.5]], sv: ['Salvador', 260000, [-90.2,13.1,-87.7,14.5]], ni: ['Nicaragua', 520000, [-87.7,10.7,-83.1,15]],
            cr: ['Costa Rica', 520000, [-86,8,-82.5,11.2]], pa: ['Panama', 390000, [-83.1,7.2,-77.2,9.6]], gl: ['Groenland', 520000, [-72.8,59.8,-11.4,83.6]]},
        sa: {gf: ['Guyane', 130000, [-54.7,2.1,-51.6,5.8]], co: ['Colombie', 3900000, [-79.1,-4.3,-66.8,12.5]], ve: ['Venezuela', 1300000, [-73.4,0.6,-59.8,12.2]],
            pe: ['Pérou', 2600000, [-81.4,-18.4,-68.6,0]], ec: ['Équateur', 1600000, [-91.7,-5,-75.2,1.5]], bo: ['Bolivie', 2000000, [-69.7,-22.9,-57.5,-9.7]],
            py: ['Paraguay', 650000, [-62.7,-27.6,-54.2,-19.2]], uy: ['Uruguay', 520000, [-58.5,-35,-53.1,-30.1]], gy: ['Guyana', 130000, [-61.4,1.2,-56.4,8.6]],
            sr: ['Suriname', 160000, [-58.1,1.8,-53.9,6]], fk: ['Îles Malouines', 50000, [-61.5,-52.5,-57.6,-50.9]]},
        oc: {nz: ['Nouvelle-Zélande', 4600000, [166,-47.5,179,-34]], pg: ['Papouasie-Nouvelle-Guinée', 520000, [140.8,-11.6,156,-1.5]],
            nc: ['Nouvelle-Calédonie', 260000, [159.9,-22.7,168.2,-19.3]], pf: ['Polynésie française', 130000, [-154.8,-28,-134.3,-7.8]],
            wf: ['Wallis-et-Futuna', 50000, [-178.3,-14.4,-176,-13.1]], fj: ['Fidji', 200000, [176.8,-19.3,180,-16]], sb: ['Îles Salomon', 100000, [155.8,-11.8,167,-6.6]],
            vu: ['Vanuatu', 78000, [166.5,-20.2,169.9,-13.9]], ws: ['Samoa', 50000, [-172.8,-14.1,-171.4,-13.4]], as: ['Samoa américaines, Guam et Mariannes', 50000, [-171,-14.6,-168,-11]],
            to: ['Tonga', 50000, [-176,-22,-173.5,-15.5]], ki: ['Kiribati', 50000, [169,-5,180,5]], ck: ['Îles Cook', 50000, [-166,-22,-157,-8.9]],
            nu: ['Niue', 50000, [-170,-19.2,-169.7,-18.9]], tk: ['Tokelau', 50000, [-172.6,-9.5,-171,-8.5]], tv: ['Tuvalu', 50000, [176,-10.8,179.9,-5.6]],
            nr: ['Nauru', 50000, [166.8,-0.6,167,-0.4]], pw: ['Palaos', 50000, [131,2.8,134.8,8.2]], fm: ['Micronésie', 50000, [138,1,163.1,10.1]],
            mh: ['Îles Marshall', 50000, [160,4.5,172.5,14.8]], pn: ['Îles Pitcairn', 50000, [-130.8,-25.1,-124.7,-23.9]]},
    };
    /** les codes sans pack à eux → le pack qui les contient */
    const INCLUS = {sm: 'it', va: 'it', gm: 'sn', do: 'ht', sg: 'my', bn: 'my', ps: 'il', ae: 'sa', bh: 'sa', kw: 'sa', om: 'sa', qa: 'sa', ls: 'za', je: 'gg', eh: 'ma', hk: 'cn', mo: 'cn', gu: 'as', mp: 'as'};
    // les packs d’avant : leur continent (les autres sont en Europe)
    const CONT_AVANT = {dz: 'af', ma: 'af', tn: 'af', mg: 'af', sn: 'af', lb: 'as', vn: 'as', ca: 'na', us: 'na', mx: 'na', ar: 'sa', cl: 'sa', br: 'sa', au: 'oc'};
    const CONTINENTS = {af: 'Afrique', na: 'Amérique du Nord', sa: 'Amérique du Sud', as: 'Asie', eu: 'Europe', oc: 'Océanie'};
    const NEUFS = {}; Object.entries(MONDE).forEach(([k, l]) => Object.entries(l).forEach(([cc, v]) => { NEUFS[cc] = {nom: v[0], poids: v[1], box: v[2], cont: k}; }));
    const GROUPES = ['il', 'my', 'sa', 'za', 'gg', 'ht', 'as'];
    const tr = k => root.LCNDA_I18N?.t?.(k) ?? k;
    let dn = null;
    /** le nom d’un pays dans la langue de l’app (un nouveau pays seul : la liste du navigateur ; un groupe : notre phrase) */
    const paysNom = (cc, fr) => {
        const n = NEUFS[cc], lang = root.LCNDA_I18N?.lang || 'fr';
        if (!n || lang === 'fr' || GROUPES.includes(cc)) return tr(fr || n?.nom || cc.toUpperCase());
        try { if (!dn || dn.lang !== lang) dn = {lang, of: new Intl.DisplayNames([lang, 'fr'], {type: 'region'})}; return dn.of.of(cc.toUpperCase()) || n.nom; } catch (_) { return n.nom; }
    };
    ext.fleuvesMonde = {neufs: NEUFS, inclus: INCLUS, continents: CONTINENTS, nom: paysNom, contDe: cc => NEUFS[cc]?.cont || CONT_AVANT[cc] || 'eu'};
    const P2 = ext.diagramCartesPlus2, LD = ext.diagramLoinDe; if (!P2 || !LD?.kit) return;
    const {T, esc, num, clamp, r1, r2, str, C, pl, fold, bindGo, i18n, A, DR, GC, color, REC} = P2.H;
    const fmt = n => Number(n || 0).toLocaleString('fr-FR');
    const LS_KEY = 'genealogie-carte-fleuves', KIND = 'fleuves', RAD = Math.PI / 180;
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const PACK = {fr: 'tl-fleuves_fr', monde: 'tl-fleuves_monde'}, FR_BOX = [-5.2, 41.3, 9.6, 51.15];
    /* 🗺 OpenStreetMap, un pack par pays (tl-fleuves_osm_<pays>) : le nom et le cadre [o, s, e, n] de chaque pays (la Russie : sa partie d'Europe) ;
     *  le poids estimé : ext.grandsPacks.approx (app-grands-packs.js, FLEUVES_OSM) */
    const OSM = {be: ['Belgique', [2.5, 49.5, 6.4, 51.5]], ch: ['Suisse', [5.9, 45.8, 10.5, 47.8]], lu: ['Luxembourg', [5.7, 49.4, 6.5, 50.2]], it: ['Italie', [6.6, 36.6, 18.5, 47.1]],
        es: ['Espagne', [-9.4, 35.9, 3.4, 43.8]], de: ['Allemagne', [5.9, 47.3, 15, 55.1]], pt: ['Portugal', [-9.6, 36.9, -6.2, 42.2]], nl: ['Pays-Bas', [3.3, 50.7, 7.2, 53.6]],
        gb: ['Royaume-Uni', [-8.2, 49.9, 1.8, 60.9]], ie: ['Irlande', [-10.5, 51.4, -5.4, 55.4]], pl: ['Pologne', [14.1, 49, 24.2, 54.9]], at: ['Autriche', [9.5, 46.4, 17.2, 49]],
        cz: ['Tchéquie', [12.1, 48.5, 18.9, 51.1]], hu: ['Hongrie', [16.1, 45.7, 22.9, 48.6]], ro: ['Roumanie', [20.2, 43.6, 29.7, 48.3]], ua: ['Ukraine', [22.1, 44.4, 40.2, 52.4]],
        gr: ['Grèce', [19.4, 34.8, 28.3, 41.8]], tr: ['Turquie', [26, 35.8, 44.8, 42.1]], al: ['Albanie', [19.2, 39.6, 21.1, 42.7]], ad: ['Andorre', [1.4, 42.4, 1.8, 42.7]],
        by: ['Biélorussie', [23.1, 51.2, 32.8, 56.2]], ba: ['Bosnie-Herzégovine', [15.7, 42.5, 19.7, 45.3]], bg: ['Bulgarie', [22.3, 41.2, 28.7, 44.3]], hr: ['Croatie', [13.4, 42.3, 19.5, 46.6]],
        cy: ['Chypre', [32.2, 34.5, 34.7, 35.8]], dk: ['Danemark', [8, 54.5, 15.2, 57.8]], ee: ['Estonie', [21.7, 57.5, 28.3, 59.7]], fo: ['Îles Féroé', [-7.7, 61.3, -6.2, 62.5]],
        fi: ['Finlande', [20.5, 59.7, 31.6, 70.1]], is: ['Islande', [-24.6, 63.3, -13.4, 66.6]], im: ['Île de Man', [-4.85, 54, -4.3, 54.45]], xk: ['Kosovo', [20, 41.8, 21.8, 43.3]],
        lv: ['Lettonie', [20.9, 55.6, 28.3, 58.1]], li: ['Liechtenstein', [9.45, 47.04, 9.65, 47.28]], lt: ['Lituanie', [20.9, 53.9, 26.9, 56.5]], mt: ['Malte', [14.1, 35.8, 14.6, 36.1]],
        md: ['Moldavie', [26.6, 45.4, 30.2, 48.5]], mc: ['Monaco', [7.4, 43.72, 7.45, 43.76]], me: ['Monténégro', [18.4, 41.8, 20.4, 43.6]], mk: ['Macédoine du Nord', [20.4, 40.8, 23.1, 42.4]],
        no: ['Norvège', [4.5, 57.9, 31.2, 71.2]], rs: ['Serbie', [18.8, 42.2, 23.1, 46.2]], sk: ['Slovaquie', [16.8, 47.7, 22.6, 49.7]], si: ['Slovénie', [13.3, 45.4, 16.6, 46.9]],
        se: ['Suède', [10.9, 55.3, 24.2, 69.1]], ge: ['Géorgie', [40, 41, 46.8, 43.6]], am: ['Arménie', [43.4, 38.8, 46.6, 41.3]], az: ['Azerbaïdjan', [44.7, 38.4, 50.4, 41.9]],
        ru: ['Russie d’Europe', [19.6, 41.1, 66, 70]], dz: ['Algérie', [-8.7, 19, 12, 37.1]], ma: ['Maroc', [-13.2, 27.6, -1, 35.9]], tn: ['Tunisie', [7.5, 30.2, 11.6, 37.4]],
        lb: ['Liban', [35.1, 33.05, 36.65, 34.7]], vn: ['Viêt Nam', [102.1, 8.4, 109.5, 23.4]], sn: ['Sénégal et Gambie', [-17.6, 12.3, -11.3, 16.7]], mg: ['Madagascar', [43.2, -25.7, 50.5, -11.9]],
        ca: ['Canada', [-141, 41.7, -52.6, 70]], us: ['États-Unis', [-125, 24.5, -66.9, 49.4]], ar: ['Argentine', [-73.6, -55.1, -53.6, -21.8]], cl: ['Chili', [-75.7, -56, -66.4, -17.5]],
        mx: ['Mexique', [-117.2, 14.5, -86.7, 32.7]], br: ['Brésil', [-74, -33.8, -34.8, 5.3]], au: ['Australie', [113, -43.7, 153.7, -10.6]]};
    Object.entries(NEUFS).forEach(([cc, n]) => { OSM[cc] = [n.nom, n.box]; });
    const OSM_ALIAS = INCLUS; // Saint-Marin, le Vatican : dans le pack de l'Italie ; la Gambie : avec le Sénégal…
    const OSM_ID = cc => 'tl-fleuves_osm_' + cc;
    const boxHit = (a, b) => !!a && !!b && a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    const inBox = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];

    /* ═════════ Les six grands bassins de France (couleurs de la maquette) et l'esquisse ═════════ */
    const BASINS = {lb: ['Loire-Bretagne', '#5ec8f0'], sn: ['Seine-Normandie', '#f2c14e'], rm: ['Rhône-Méditerranée et Corse', '#f07c5e'], ag: ['Adour-Garonne', '#7be07b'], rh: ['Rhin-Meuse', '#c49bff'], ap: ['Artois-Picardie', '#ff8fc7']};
    const WORLD_PAL = ['#5ec8f0', '#f2c14e', '#f07c5e', '#7be07b', '#c49bff', '#ff8fc7', '#4fd1c5', '#f6ad55', '#a3bffa', '#fbb6ce', '#9ae6b4', '#e9d8a6'];
    /** l'esquisse : les grands fleuves de France dessinés à la main (à peu près), [bassin, taille 1-5, nom, [lon, lat, …]] */
    const ESQ = [
        ['lb', 5, 'la Loire', [4.22, 44.84, 4.05, 45.5, 4.07, 46.04, 3.98, 46.48, 3.16, 46.99, 2.9, 47.4, 2.4, 47.7, 1.9, 47.9, 1.33, 47.59, .69, 47.39, -.08, 47.26, -.55, 47.38, -1.55, 47.21, -2.2, 47.27]],
        ['lb', 4, 'l’Allier', [3.8, 44.6, 3.4, 45.2, 3.25, 45.8, 3.4, 46.5, 3.13, 46.96]], ['lb', 3, 'la Vienne', [1.9, 45.7, 1.26, 45.83, .7, 46.3, .55, 46.8, .2, 47.2]],
        ['lb', 3, 'le Cher', [2.5, 46, 2.6, 46.5, 2, 47.2, 1.3, 47.3, .6, 47.35]], ['lb', 2, 'la Vilaine', [-1.1, 48.1, -1.68, 48.11, -1.9, 47.65, -2.45, 47.5]], ['lb', 2, 'la Mayenne', [-.6, 48.4, -.4, 47.9, -.55, 47.45]],
        ['sn', 5, 'la Seine', [4.75, 47.5, 4.6, 47.85, 4.06, 48.3, 3.3, 48.4, 2.65, 48.5, 2.35, 48.85, 2.05, 48.98, 1.6, 49.08, 1.1, 49.44, .6, 49.38, .1, 49.47]], ['sn', 4, 'la Marne', [5.3, 47.85, 5.1, 48.3, 4.36, 48.96, 3.4, 49, 2.45, 48.82]],
        ['sn', 3, 'l’Oise', [4.2, 49.9, 3.3, 49.6, 2.85, 49.4, 2.1, 49.05]], ['sn', 3, 'l’Yonne', [3.9, 47.1, 3.56, 47.8, 3.28, 48.2, 2.95, 48.38]], ['sn', 2, 'l’Orne', [.3, 48.5, .3, 48.9, -.2, 49.28]],
        ['rm', 5, 'le Rhône', [6.15, 46.2, 5.8, 45.9, 4.83, 45.75, 4.85, 45, 4.75, 44.4, 4.8, 43.95, 4.63, 43.68, 4.7, 43.35]], ['rm', 4, 'la Saône', [6, 48, 5.4, 47.4, 4.87, 46.78, 4.84, 46.3, 4.83, 45.75]],
        ['rm', 4, 'l’Isère', [6.95, 45.45, 6.4, 45.5, 5.72, 45.19, 5.3, 45.1, 4.87, 44.98]], ['rm', 4, 'la Durance', [6.65, 44.9, 6.1, 44.55, 5.95, 44.1, 5.6, 43.75, 5, 43.85, 4.8, 43.92]], ['rm', 2, 'le Gard', [3.6, 44.1, 4, 43.75, 4.25, 43.5]],
        ['ag', 5, 'la Garonne', [.7, 42.85, 1, 43.2, 1.44, 43.6, .9, 44.05, .3, 44.3, -.57, 44.84, -.75, 45.1, -1.05, 45.55]], ['ag', 4, 'la Dordogne', [2.8, 45.55, 2.3, 45.1, 1.6, 44.88, .48, 44.85, -.25, 44.9, -.6, 45]],
        ['ag', 3, 'le Lot', [3.5, 44.5, 2.6, 44.55, 1.44, 44.45, .4, 44.35]], ['ag', 3, 'le Tarn', [3.7, 44.3, 2.9, 44.1, 2.15, 43.93, 1.35, 44, 1.1, 44.1]], ['ag', 4, 'l’Adour', [.15, 42.9, .15, 43.4, -.4, 43.75, -1.05, 43.7, -1.5, 43.52]],
        ['ag', 3, 'la Charente', [.5, 45.9, .15, 46.1, .15, 45.65, -.3, 45.7, -.95, 45.95]],
        ['ag', 2, 'la Vézère', [1.95, 45.65, 1.6, 45.35, 1.45, 45.13, 1.1, 45, .88, 44.88]], ['ag', 2, 'la Corrèze', [1.98, 45.48, 1.77, 45.27, 1.6, 45.17, 1.45, 45.13]],
        ['rh', 5, 'le Rhin', [7.6, 47.58, 7.6, 48, 7.8, 48.58, 8.2, 48.98]], ['rh', 4, 'la Moselle', [6.85, 47.9, 6.2, 48.7, 6.18, 49.12, 6.35, 49.47]], ['rh', 4, 'la Meuse', [5.6, 48, 5.4, 48.65, 5.38, 49.16, 4.75, 49.77, 4.8, 50.15]],
        ['ap', 3, 'la Somme', [3.3, 49.85, 2.3, 49.9, 1.65, 50.18]], ['ap', 3, 'l’Escaut', [3.3, 49.95, 3.4, 50.4, 3.6, 50.6]]];
    const ESQUISSE = {src: 'esquisse', basins: Object.fromEntries(Object.entries(BASINS).map(([k, [n]]) => [k, {name: n}])), rows: ESQ.map(([b, c, n, a]) => [b, c, n, [a]])};
    const SRC = {
        fr: {label: 'Rivières : BD TOPAGE® (IGN, OFB), Sandre — Licence Ouverte 2.0', url: 'https://www.sandre.eaufrance.fr/'},
        monde: {label: 'Rivières : Natural Earth — domaine public', url: 'https://www.naturalearthdata.com/about/terms-of-use/'},
        osm: {label: 'Rivières : © les contributeurs d’OpenStreetMap — ODbL 1.0', url: 'https://www.openstreetmap.org/copyright', lic: 'https://opendatacommons.org/licenses/odbl/1-0/'},
        esquisse: {label: 'Rivières : esquisse dessinée à la main, à peu près (installe la BD TOPAGE pour la vraie carte)', url: ''},
    };

    /* ═════════ Les calculs (aussi pour les essais : ext.diagramFleuves.core) ═════════ */
    const hav = (lon1, lat1, lon2, lat2) => { const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a))); };
    const inRing = (x, y, r) => { let ins = false; for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) { const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi) ins = !ins; } return ins; };
    const inPolys = (x, y, P) => (P || []).some(p => p?.[0] && inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h)));
    const IDX = new WeakMap();
    /** l'index des points des rivières, en cases de 0,1° : [lon, lat, rang de la rivière] */
    function indexOf(R) {
        if (IDX.has(R)) return IDX.get(R);
        const cells = new Map();
        R.rows.forEach((row, i) => row[3].forEach(a => { for (let k = 0; k + 1 < a.length; k += 2) { const key = `${Math.floor(a[k] * 10)},${Math.floor(a[k + 1] * 10)}`; let c = cells.get(key); if (!c) cells.set(key, c = []); c.push(a[k], a[k + 1], i); } }));
        IDX.set(R, cells); return cells;
    }
    /** la rivière la plus proche (à moins de maxKm) : {i, name, basin, km} ou null */
    function nearestRiver(R, lon, lat, maxKm = 15) {
        const cells = indexOf(R), rc = Math.ceil(maxKm / 11) + 1, cx = Math.floor(lon * 10), cy = Math.floor(lat * 10); let best = null;
        for (let dx = -rc; dx <= rc; dx++) for (let dy = -rc; dy <= rc; dy++) { const c = cells.get(`${cx + dx},${cy + dy}`); if (!c) continue;
            for (let k = 0; k < c.length; k += 3) { const d = hav(lon, lat, c[k], c[k + 1]); if (d <= maxKm && (!best || d < best.km || (Math.abs(d - best.km) < .3 && R.rows[c[k + 2]][1] > R.rows[best.i][1]))) best = {i: c[k + 2], km: d}; } }
        if (!best) return null; const row = R.rows[best.i]; return {i: best.i, name: row[2] || '', basin: row[0], km: best.km};
    }
    /** le bassin d'un lieu : le contour (pack France), sinon la rivière la plus proche (40 km au plus) */
    function basinOf(R, lon, lat) {
        for (const [k, b] of Object.entries(R.basins || {})) if (b?.poly && inPolys(lon, lat, b.poly)) return k;
        return nearestRiver(R, lon, lat, 40)?.basin || '';
    }
    /** les événements par bassin : {clé: {n, b, m, d}} (+ « » : hors des bassins) */
    function famByBasin(R, fam) {
        const out = {}; fam.forEach(p => { const k = basinOf(R, p.lon, p.lat), e = out[k] || (out[k] = {n: 0, b: 0, m: 0, d: 0}); e.b += p.b; e.m += p.m; e.d += p.d; e.n += p.b + p.m + p.d; }); return out;
    }
    // un lieu : {lon, lat, name, b, m, d} (la grille « Les lieux de la famille ») ; aussi [lon, lat, nom, b, m, d]
    const famOf = spec => (Array.isArray(spec.fam) ? spec.fam : []).map(r => (Array.isArray(r) ? {lon: r[0], lat: r[1], name: r[2], b: r[3], m: r[4], d: r[5]} : r && typeof r === 'object' ? r : null))
        .map(r => r && {lon: String(r.lon ?? '').trim() === '' ? NaN : num(r.lon), lat: String(r.lat ?? '').trim() === '' ? NaN : num(r.lat), name: str(r.name, 80), b: Math.max(0, num(r.b) || 0), m: Math.max(0, num(r.m) || 0), d: Math.max(0, num(r.d) || 0)})
        .filter(p => p && Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !(p.lon === 0 && p.lat === 0)).slice(0, 6000);
    const jobsOf = spec => (Array.isArray(spec.jobs) ? spec.jobs : []).map(r => Array.isArray(r) ? {job: str(r[0], 60), who: str(r[1], 80), lon: Number(r[2]), lat: Number(r[3]), place: str(r[4], 80)} : null)
        .filter(j => j && j.job && Number.isFinite(j.lon) && Number.isFinite(j.lat)).slice(0, 2000);
    const core = {hav, inRing, inPolys, nearestRiver, basinOf, famByBasin, famOf, jobsOf};

    /* ═════════ Les packs (installés à la demande) : lus une fois, le dessin se refait tout seul ═════════ */
    const DATA = new Map(), waiting = new Map(); let wseq = 0;
    function redraw() {
        clearTimeout(redraw.t); redraw.t = setTimeout(() => {
            if (typeof document === 'undefined') return;
            document.querySelectorAll('[data-fb-wait]').forEach(el => { const tok = el.getAttribute('data-fb-wait'), w = waiting.get(tok), sv = el.closest('svg'); if (!w || !sv?.parentNode) return; waiting.delete(tok); try { sv.outerHTML = DR.svg(w.spec, w.width); } catch (_) {} });
        }, 30);
    }
    function want(key, loader) {
        const hit = DATA.get(key); if (hit && 'data' in hit) return hit.data; if (hit) return undefined;
        const promise = Promise.resolve().then(loader).then(d => { DATA.set(key, {data: d}); redraw(); return d; }).catch(e => { DATA.set(key, {data: null, error: String(e?.message || e)}); redraw(); return null; });
        DATA.set(key, {promise}); return undefined;
    }
    async function readMaybeGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    /** un pack lu et vérifié → {src, basins, rows, built, licence, source, url} */
    function normPack(j, scope) {
        if (!j || j.kind !== 'fleuves' || !Array.isArray(j.rows)) throw new Error(i18n('Ce pack de rivières est illisible.'));
        // 🗺 OpenStreetMap : les clés des bassins prennent le code du pays devant (beo0, deo3…), pour réunir plusieurs pays sans mélange
        const cc = scope === 'osm' && /^[a-z]{2}$/.test(String(j.country || '')) ? String(j.country) : '', pre = k => cc + k;
        const basins = {}; Object.entries(j.basins && typeof j.basins === 'object' ? j.basins : {}).forEach(([k, b]) => { if (/^[a-z0-9]{1,6}$/.test(k) && b && typeof b === 'object') basins[pre(k)] = {name: str(b.name, 80), km: Number(b.km) || 0, ...(Array.isArray(b.poly) ? {poly: b.poly} : {})}; });
        const rows = j.rows.filter(r => Array.isArray(r) && basins[pre(String(r[0]))] !== undefined && Array.isArray(r[3]))
            .map(r => [pre(String(r[0])), clamp(Math.round(Number(r[1]) || 1), 1, 5), str(r[2], 80), r[3].filter(a => Array.isArray(a) && a.length >= 4), ['r', 'c', 's'].includes(r[4]) ? r[4] : 'r', scope]);
        const bb = Array.isArray(j.bbox) && j.bbox.length === 4 && j.bbox.every(Number.isFinite) ? j.bbox.map(Number) : null;
        return {src: scope, cc, basins, rows, built: str(j.built, 10), licence: str(j.licence, 120), source: str(j.source, 160), url: /^https:\/\//.test(String(j.url || '')) ? String(j.url).slice(0, 200) : '',
            ...(bb ? {bbox: bb} : {}), ...(scope === 'osm' ? {streams: j.streams !== false} : {})};
    }
    const installedList = () => want('inst', async () => (ext.grandsPacks?.installed ? await ext.grandsPacks.installed(/^tl-fleuves_/) : []));
    const packOf = scope => want('pack:' + scope, async () => {
        if (typeof fetch === 'undefined') return null;
        const r = await fetch(`assets/data/${PACK[scope]}.json.gz`, {credentials: 'same-origin'}); if (!r.ok) return null;
        return normPack(await readMaybeGz(r), scope);
    });
    const osmPack = cc => want('pack:osm_' + cc, async () => {
        if (typeof fetch === 'undefined' || !/^[a-z]{2}$/.test(cc)) return null;
        const r = await fetch(`assets/data/${OSM_ID(cc)}.json.gz`, {credentials: 'same-origin'}); if (!r.ok) return null;
        return normPack(await readMaybeGz(r), 'osm');
    });
    /** les pays de la famille (le serveur, sur la base locale : jamais un vivant ni une fiche confidentielle ; rien pour les invités) */
    const famCountries = () => want('famcc', async () => { if (kiosk() || !A()?.api) return []; const r = await A().api('gp_fleuves_family');
        return (Array.isArray(r?.countries) ? r.countries : []).map(x => String(x?.cc || '').toLowerCase()).filter(cc => /^[a-z]{2}$/.test(cc)); });
    const MIX = new Map();
    root.addEventListener?.('lcnda:installs-changed', () => { [...DATA.keys()].forEach(k => { if (k === 'inst' || k.startsWith('pack:')) DATA.delete(k); }); MIX.clear(); });
    /** les pays installés (OpenStreetMap) */
    const osmInstalled = inst => Object.keys(OSM).filter(cc => (inst || []).includes(OSM_ID(cc)));
    /** plusieurs packs réunis (France ou monde, puis les pays OpenStreetMap) : un seul jeu de rivières, gardé tant que ce sont les mêmes packs */
    function mix(base, osm) {
        const key = [base?.src || '', ...osm.map(p => p.cc)].join(','), hit = MIX.get(key);
        if (hit && hit.base === base && hit.osm.length === osm.length && hit.osm.every((p, i) => p === osm[i])) return hit.R;
        const boxes = osm.map(p => p.bbox || OSM[p.cc]?.[1]).filter(Boolean);
        // Natural Earth sous un pays OpenStreetMap : retiré (le même fleuve deux fois) ; BD TOPAGE : gardée (la France)
        const baseRows = !base ? [] : base.src === 'monde' ? base.rows.filter(r => { const b = boxOfRow(r), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return !boxes.some(bx => inBox(bx, x, y)); }) : base.rows;
        const R = {src: base ? 'mix' : 'osm', parts: [...(base ? [base] : []), ...osm], basins: Object.assign({}, base?.basins || {}, ...osm.map(p => p.basins)),
            rows: [...baseRows.map(r => (r.length >= 6 ? r : [...r, 'r', base.src])), ...osm.flatMap(p => p.rows)].sort((a, b) => b[1] - a[1]),
            built: [base?.built, ...osm.map(p => p.built)].filter(Boolean).sort().pop() || '', licence: [...new Set([base?.licence, ...osm.map(p => p.licence)].filter(Boolean))].join(' ; '), osm: osm.map(p => p.cc)};
        MIX.set(key, {base, osm, R}); if (MIX.size > 20) MIX.delete(MIX.keys().next().value); return R;
    }
    /** les rivières pour cette échelle (et ce cadre, pour les pays OpenStreetMap) : {R, wait?, missing: [packs à installer]} */
    function riversOf(scale, box = null) {
        const inst = installedList(); if (inst === undefined) return {wait: true};
        const has = id => (inst || []).includes(id), missing = [];
        const pick = scope => { if (!has(PACK[scope])) { missing.push(PACK[scope]); return null; } const p = packOf(scope); return p === undefined ? 'wait' : p; };
        const frHit = !box || boxHit(FR_BOX, box); let base;
        if (scale === 'monde' || (scale === 'region' && !frHit)) { const m = pick('monde'); if (m === 'wait') return {wait: true}; base = m || ESQUISSE; }
        else { const f = pick('fr'); if (f === 'wait') return {wait: true};
            if (f) base = f; else { const m = has(PACK.monde) ? packOf('monde') : null; if (m === undefined) return {wait: true}; base = m || ESQUISSE; } } // la France sans la BD TOPAGE : Natural Earth s'il est là
        if (scale !== 'region') return {R: base, missing};
        // 🗺 Ma région / un pays : les pays OpenStreetMap installés qui touchent le cadre, réunis avec le reste
        const ccs = osmInstalled(inst).filter(cc => !box || boxHit(OSM[cc][1], box)); if (!ccs.length) return {R: base, missing};
        const packs = ccs.map(osmPack); if (packs.some(p => p === undefined)) return {wait: true};
        const ok = packs.filter(Boolean); if (!ok.length) return {R: base, missing};
        const keep = base !== ESQUISSE ? base : (box && LD.kit.inFrance(box) ? base : null); // l'esquisse seulement si l'on regarde la France
        return {R: mix(keep, ok), missing};
    }
    /** attendre ce qui se lit encore (les packs, les pays de la famille), puis la réponse */
    async function settle(fn) { for (let i = 0; i < 6; i++) { const r = fn(); if (!r?.wait) return r; await Promise.all([...DATA.values()].map(v => v.promise).filter(Boolean)); } return fn(); }

    /* ═════════ Le dessin ═════════ */
    const WORLD_BOX = [-180, -58, 180, 84];
    const BG = {nuit: {sea: '#0b1020', land: '#141b30', line: '#3a4668', ink: '#ffffff', mute: '#aab0c0', halo: '#0b1020'}, papier: {sea: '#e9e1cf', land: '#f6f0e1', line: '#c9bda0', ink: '#1d1d1f', mute: '#5b5546', halo: '#f6f0e1'}};
    const basinColor = (o, R, k) => {
        if (BASINS[k]) return o.basinCols === 'perso' ? color(o['c_' + k], BASINS[k][1]) : BASINS[k][1];
        const keys = Object.keys(R.basins || {}), i = keys.indexOf(k); return WORLD_PAL[(i < 0 ? 0 : i) % WORLD_PAL.length];
    };
    const SIZE_RAMP = ['#b7e3f5', '#7cc6ec', '#3d9bd8', '#1f6fb5', '#123f7a'];
    const WIDTH = [.35, .6, 1, 1.7, 2.6];
    const boxOf = (o, fam) => {
        if (o.scale === 'monde') return WORLD_BOX;
        if (o.scale === 'region' && o.pays === 'fr') return FR_BOX;
        if (o.scale === 'region' && OSM[o.pays]) return LD.kit.padBox(OSM[o.pays][1], .03); // 🗺 un pays choisi
        if (o.scale === 'region' && fam.length) { const L = LD.kit.bboxOf(fam.map(p => [p.lon, p.lat])); if (L) return LD.kit.padBox(L, .25); }
        return FR_BOX;
    };
    /** un trait [lon, lat, …] projeté : coupé aux interruptions (projections surprenantes), sans saut d'un bord à l'autre */
    function lineD(pr, a, w) {
        if (pr.lineD) { const pts = []; for (let k = 0; k + 1 < a.length; k += 2) pts.push([a[k], a[k + 1]]); return pr.lineD(pts); }
        let d = '', px = NaN, py = NaN; const last = a.length - 2;
        for (let k = 0; k + 1 < a.length; k += 2) { const [x, y] = pr.p(a[k], a[k + 1]); if (!Number.isFinite(x) || !Number.isFinite(y)) { px = NaN; continue; }
            if (k && k < last && Number.isFinite(px) && Math.abs(x - px) < .5 && Math.abs(y - py) < .5) continue; // moins d'un demi-pixel : sauté (plus rapide, même dessin)
            d += (Number.isFinite(px) && Math.abs(x - px) < w / 2 ? 'L' : 'M') + r1(x) + ' ' + r1(y); px = x; py = y; }
        return d;
    }
    const rowBox = new WeakMap();
    const boxOfRow = row => { let b = rowBox.get(row); if (b) return b; b = [Infinity, Infinity, -Infinity, -Infinity]; row[3].forEach(a => { for (let k = 0; k + 1 < a.length; k += 2) { if (a[k] < b[0]) b[0] = a[k]; if (a[k] > b[2]) b[2] = a[k]; if (a[k + 1] < b[1]) b[1] = a[k + 1]; if (a[k + 1] > b[3]) b[3] = a[k + 1]; } }); rowBox.set(row, b); return b; };
    function waitSvg(spec, W, msg) {
        const tok = 'fbw' + (++wseq); waiting.set(tok, {spec: JSON.parse(JSON.stringify(spec)), width: W + 32}); if (waiting.size > 100) waiting.delete(waiting.keys().next().value);
        const h = Math.round(W * .62);
        return {h, svg: `<g data-fb-wait="${tok}"><rect width="${r1(W)}" height="${h}" fill="#0b1020"/>${T(W / 2, h / 2, msg, {anchor: 'middle', size: Math.max(11, W / 40), fill: '#aab0c0'})}</g>`};
    }

    function fleuves(spec, W, fs) {
        const o = spec.o || {}, fam = famOf(spec), jobs = jobsOf(spec), scale = ['region', 'monde'].includes(o.scale) ? o.scale : 'fr';
        const box = boxOf({...o, scale}, fam), inFr = LD.kit.inFrance(box);
        const RV = riversOf(scale, box); if (RV.wait) return waitSvg(spec, W, i18n('Je lis les rivières…'));
        const R = RV.R;
        const bg = BG[o.riverBg] || (o.riverBg === 'fond' ? null : BG.nuit), th = bg || {ink: '#1d1d1f', mute: '#555555', halo: '#ffffffcc'};
        const o2 = {...o, map: scale === 'monde' || !inFr ? 'monde' : 'fr', frame: '', insets: false, ...(bg ? {sea: true, seaColor: bg.sea, zoneColor: bg.land, landColor: bg.land, borderColor: bg.line} : {})};
        const F = LD.kit.frame({...spec, o: o2}, W, box); if (F.wait) return F.wait;
        const {pr, w, h} = F, k = clamp(w / 640, .6, 2.4);
        // les rivières : les grandes (ou jusqu'aux ruisseaux), dans le cadre, regroupées par couleur et épaisseur (un tracé par groupe)
        const view = pr.view || box, groups = new Map(), drawn = new Set(), minOf = minClsOf(o, scale, view); let n = 0;
        for (const row of R.rows) {
            if (row[1] < minOf(row[5] || R.src)) continue; const b = boxOfRow(row); if (b[2] < view[0] || b[0] > view[2] || b[3] < view[1] || b[1] > view[3]) continue;
            const col = o.colors === 'one' ? color(o.cOne, '#5ec8f0') : o.colors === 'size' ? SIZE_RAMP[row[1] - 1] : basinColor(o, R, row[0]), canal = row[4] === 'c';
            const key = col + '|' + row[1] + (canal ? '|c' : ''); let g = groups.get(key); if (!g) groups.set(key, g = {col, cls: row[1], canal, d: ''});
            drawn.add(row[0]); row[3].forEach(a => { g.d += lineD(pr, a, w); }); if (++n >= 60000) break;
        }
        let svg = `<g data-c2-total="${fam.length}" data-fb-src="${esc(R.src)}" data-fb-rivers="${n}"${R.osm?.length ? ` data-fb-osm="${esc(R.osm.join(','))}"` : ''}></g>` + F.open + '<g class="fb-rivers" fill="none" stroke-linecap="round" stroke-linejoin="round">';
        // le trait grossit avec la taille ; les canaux : en tirets
        [...groups.values()].sort((a, b) => a.cls - b.cls).forEach(g => { const sw = WIDTH[g.cls - 1] * k * (R.src === 'esquisse' ? 1.6 : 1);
            if (g.d) svg += `<path d="${g.d}" stroke="${esc(g.col)}" stroke-width="${r2(sw)}" stroke-opacity=".95"${g.canal ? ` stroke-dasharray="${r2(sw * 4)} ${r2(sw * 2)}"` : ''}/>`; });
        svg += '</g>';
        // les lieux de la famille, par-dessus (le rond grossit avec le nombre d'événements)
        if (o.showFam !== false && fam.length) {
            const mx = Math.max(1, ...fam.map(p => p.b + p.m + p.d)), top = fam.slice().sort((a, b) => (b.b + b.m + b.d) - (a.b + a.m + a.d)).slice(0, clamp(Math.round(num(o.labelsN) || 8), 0, 30)); let dots = '', labs = '';
            fam.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x) || x < -5 || y < -5 || x > w + 5 || y > h + 5) return; const nn = p.b + p.m + p.d, r = clamp(2.2 * k + Math.sqrt(nn / mx) * 5 * k, 2, 14);
                dots += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${esc(color(o.famColor, '#ffffff'))}" stroke="#0b1020" stroke-width="${r2(1.2 * k)}"><title>${esc(p.name)} — ${esc(i18n('{b} naissances, {m} mariages, {d} décès', {b: fmt(p.b), m: fmt(p.m), d: fmt(p.d)}))}</title></circle>`; });
            top.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x) || x < 0 || y < 0 || x > w || y > h) return; labs += T(x + 7 * k, y + 4 * k, p.name, {size: clamp(fs * .8 * k, 8, 15), weight: 700, fill: bg ? th.ink : '#111111', halo: bg ? th.halo : '#ffffff'}); });
            svg += `<g class="fb-fam">${dots}${labs}</g>`;
        }
        svg += F.close;
        if (R.src === 'esquisse') svg += T(6, h - 8, i18n('Aperçu dessiné à la main, à peu près.'), {size: clamp(fs * .7, 8, 12), fill: '#ffffff', halo: '#000000aa'});
        // la légende des bassins
        let y = h + 10; const basinKeys = R.src === 'monde' ? Object.keys(R.basins).slice(0, 10)
            : R.parts ? [...drawn].filter(b => R.basins[b]).sort((a, b) => (BASINS[b] ? 1e9 : R.basins[b].km || 0) - (BASINS[a] ? 1e9 : R.basins[a].km || 0)).slice(0, 10)
            : Object.keys(BASINS).filter(b => R.basins[b]);
        const leg = o.colors === 'one' ? [[color(o.cOne, '#5ec8f0'), i18n('Rivières')]] : o.colors === 'size' ? [[SIZE_RAMP[4], i18n('Grands fleuves')], [SIZE_RAMP[2], i18n('Rivières moyennes')], [SIZE_RAMP[0], i18n('Petits cours d’eau')]]
            : basinKeys.map(b => [basinColor(o, R, b), i18n(R.basins[b]?.name || BASINS[b]?.[0] || b) || i18n('Bassin sans nom')]);
        let lx = 0; const ls = clamp(fs * .82, 9, 13), panelInk = 'currentColor';
        leg.forEach(([c, l]) => { const tw = l.length * ls * .56 + 26; if (lx + tw > w) { lx = 0; y += ls * 1.7; } svg += `<rect x="${r1(lx)}" y="${r1(y)}" width="16" height="${r1(ls * .7)}" fill="${esc(c)}" stroke="#111111" stroke-width=".8"/>` + T(lx + 21, y + ls * .7, l, {size: ls, fill: panelInk}); lx += tw; });
        y += ls * 2.2;
        // 👪 Ma famille par bassin
        const byB = famByBasin(R, fam), bars = Object.entries(byB).filter(([b, e]) => b && e.n > 0).sort((a, b) => b[1].n - a[1].n).slice(0, 12), out = byB['']?.n || 0;
        if (o.showPanel !== false) {
            svg += T(0, y + fs, '👪 ' + i18n('Ma famille par bassin'), {size: clamp(fs * 1.05, 11, 17), weight: 700, fill: panelInk}); y += fs * 1.9;
            svg += T(0, y, i18n('Naissances, mariages et décès, comptés par bassin du lieu.'), {size: clamp(fs * .78, 9, 12), fill: panelInk}); y += fs * .9;
            const mxN = Math.max(1, ...bars.map(b => b[1].n)), lw = Math.min(w * .42, 210), bw = Math.max(40, w - lw - 70);
            if (!bars.length) { svg += T(0, y + fs, i18n(fam.length ? 'Aucun lieu de la famille près de ces rivières.' : 'Prends les lieux de la famille dans « Depuis l’app ».'), {size: clamp(fs * .85, 9, 13), fill: panelInk}); y += fs * 1.8; }
            bars.forEach(([b, e]) => { const nm = R.basins[b]?.name || BASINS[b]?.[0] || b, c = o.colors === 'one' ? color(o.cOne, '#5ec8f0') : basinColor(o, R, b), bh = clamp(fs * 1.05, 11, 18);
                svg += `<g data-fb-basin="${esc(b)}" data-fb-n="${e.n}">` + T(0, y + bh * .8, str(i18n(nm), 34), {size: clamp(fs * .85, 9, 13), fill: panelInk})
                    + `<rect x="${r1(lw)}" y="${r1(y)}" width="${r1(Math.max(2, bw * e.n / mxN))}" height="${r1(bh)}" fill="${esc(c)}" stroke="#111111" stroke-width=".8"/>`
                    + T(lw + Math.max(2, bw * e.n / mxN) + 5, y + bh * .8, fmt(e.n), {size: clamp(fs * .85, 9, 13), weight: 700, fill: panelInk}) + '</g>'; y += bh + 5; });
            if (out) { svg += T(0, y + fs * .9, i18n('Hors des bassins montrés : {n}', {n: fmt(out)}), {size: clamp(fs * .78, 9, 12), fill: panelInk}); y += fs * 1.4; }
            y += fs * .8;
        }
        // 🚣 Les métiers de l'eau
        if (o.showJobs !== false && jobs.length) {
            svg += T(0, y + fs, '🚣 ' + i18n('Les métiers de l’eau'), {size: clamp(fs * 1.05, 11, 17), weight: 700, fill: panelInk}); y += fs * 1.9;
            const rows = jobs.slice(0, clamp(Math.round(num(o.jobsN) || 12), 3, 40)), c1 = 0, c2 = w * .3, c3 = w * .64, ts = clamp(fs * .8, 9, 12);
            svg += [[c1, 'Métier'], [c2, 'Qui'], [c3, 'Rivière']].map(([x, l]) => T(x, y + ts, i18n(l), {size: ts, weight: 700, fill: panelInk})).join(''); y += ts * 1.7;
            rows.forEach(j => { const nr = nearestRiver(R, j.lon, j.lat, 15), riv = nr?.name ? `${nr.name}${nr.km >= 1 ? ` (${fmt(Math.round(nr.km))} km)` : ''}` : i18n('— (pas de rivière à moins de 15 km)');
                svg += `<g data-fb-job="1">${T(c1, y + ts, str(j.job, 26), {size: ts, fill: panelInk})}${T(c2, y + ts, str(j.who, 30), {size: ts, fill: panelInk})}${T(c3, y + ts, str(riv, Math.max(12, Math.floor((w - c3) / (ts * .55)))), {size: ts, fill: panelInk})}</g>`; y += ts * 1.55; });
            if (jobs.length > rows.length) { svg += T(0, y + ts, i18n('… et {n} autres', {n: fmt(jobs.length - rows.length)}), {size: ts, fill: panelInk}); y += ts * 1.6; }
            y += fs * .6;
        }
        // les sources (les liens ↗ sont sous l'aperçu)
        // (l'attribution d'OpenStreetMap et la licence ODbL : écrites DANS le dessin, donc dans chaque export et dans l'atelier)
        const srcTxt = srcsOf(R).map(x => i18n(x.label)).join(' · '); svg += T(0, y + fs * .8, srcTxt + (R.built ? ` (${R.built})` : '') + ' · ' + GC.attrOf(F.base, F.ctx), {size: clamp(fs * .65, 8, 11), fill: panelInk}); y += fs * 1.5;
        const desc = i18n('Fleuves et bassins : {n} cours d’eau, {f} lieux de la famille.', {n: fmt(n), f: fmt(fam.length)});
        return {h: Math.ceil(y), svg: `<g class="fb-map" data-fb-scale="${scale}" data-fb-bg="${esc(o.riverBg || 'nuit')}">${svg}</g>`, geo: F.geo, legend: [], desc};
    }

    /** les sources d'un jeu de rivières (plusieurs une fois réunies) */
    const srcsOf = R => [...new Set((R?.parts || [R]).map(p => p?.src || 'esquisse'))].map(k => SRC[k] || SRC.esquisse);
    /** la plus petite classe dessinée, selon la source et l'étendue montrée (OpenStreetMap : les ruisseaux seulement de près) */
    function minClsOf(o, scale, view) {
        const span = Math.max(Math.abs(view[2] - view[0]), Math.abs(view[3] - view[1]) * 1.4), zoom = span > 25 ? 4 : span > 10 ? 3 : span > 2.5 ? 2 : 1;
        return src => (o.detail === 'all' ? 1 : src === 'fr' ? (scale === 'region' ? 2 : 3) : src === 'monde' ? (scale === 'monde' ? 3 : 2) : src === 'osm' ? zoom : 1);
    }

    /* ═════════ Avant de dessiner : les fonds de carte ; après : les sources ↗, 📦 Installer, 📐 l'atelier ═════════ */
    async function resolve(spec) {
        const s = JSON.parse(JSON.stringify(spec || {}));
        await Promise.all(['monde-110m', 'monde-50m', 'fr-departements'].map(id => GC.load(id).catch(() => {})));
        const scale = s.o?.scale === 'monde' ? 'monde' : s.o?.scale === 'region' ? 'region' : 'fr';
        if (scale === 'region') famCountries();
        await settle(() => riversOf(scale, boxOf({...(s.o || {}), scale}, famOf(s))));
        await DATA.get('famcc')?.promise;
        return s;
    }
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18a-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.l18aLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : DR.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }
    const link = (l, u) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(i18n(l))} ↗</a>` : esc(i18n(l)));
    /** les pays de la famille, du plus fréquent au moins fréquent : le serveur (base locale) d'abord, puis les lieux de la carte (cadres des pays) */
    function famCcOf(spec) {
        const out = [], add = cc => { cc = OSM_ALIAS[cc] || cc; if ((OSM[cc] || cc === 'fr') && !out.includes(cc)) out.push(cc); };
        (DATA.get('famcc')?.data || []).forEach(add);
        // (sans le serveur : le plus petit cadre de pays qui contient le lieu — approché, la France n'y est pas)
        const n = new Map(); famOf(spec).forEach(p => {
            const hit = Object.keys(OSM).filter(cc => inBox(OSM[cc][1], p.lon, p.lat)).sort((a, b) => { const A_ = OSM[a][1], B_ = OSM[b][1]; return (A_[2] - A_[0]) * (A_[3] - A_[1]) - (B_[2] - B_[0]) * (B_[3] - B_[1]); })[0];
            if (hit) n.set(hit, (n.get(hit) || 0) + p.b + p.m + p.d + 1); });
        [...n.entries()].sort((a, b) => b[1] - a[1]).forEach(([cc]) => add(cc));
        return out;
    }
    /** la recherche gardée quand le dessin se refait (les listes ouvertes, l’app s’en souvient déjà : app-ui.js) */
    const VUE = {q: ''};
    /** 🗺 les rivières de chaque pays (OpenStreetMap) : les pays de la famille d'abord, avec « 📦 Installer (≈ N Mo) » ; les autres repliés,
     *  rangés par continent, avec une recherche. Rien n’est lu sur Internet avant un clic. */
    function osmOfferHtml(spec) {
        const GP = ext.grandsPacks; if (kiosk() || !GP?.offerHtml) return '';
        const inst = DATA.get('inst')?.data || [], fam = famCcOf(spec).filter(cc => OSM[cc]), name = cc => paysNom(cc, OSM[cc][0]);
        // (pour la recherche : les noms des pays réunis dans un groupe, « Gambie », « Qatar »…)
        const regionNom = k => { try { return new Intl.DisplayNames([root.LCNDA_I18N?.lang || 'fr', 'fr'], {type: 'region'}).of(k.toUpperCase()); } catch (_) { return k; } };
        const noms = cc => fold([name(cc), OSM[cc][0], ...Object.keys(INCLUS).filter(k => INCLUS[k] === cc).map(regionNom)].join(' '));
        const item = (cc, pc) => `<li data-fb-osm-cc="${cc}" data-fb-k="${esc(noms(cc))}"><b>${esc(name(cc))}</b> ${inst.includes(OSM_ID(cc)) ? `<span class="ui-badge">✓ ${esc(i18n('installé'))}</span>` : `<span data-fb-off="${cc}">${GP.offerHtml([OSM_ID(cc)])}</span>`}${pc ? pcLine('toutes les rivières du pays', 'fichier plus gros') : ''}</li>`;
        const rest = Object.keys(OSM).filter(cc => !fam.includes(cc)).sort((a, b) => name(a).localeCompare(name(b), root.LCNDA_I18N?.lang || 'fr'));
        const conts = Object.entries(CONTINENTS).map(([k, label]) => ({k, label: i18n(label), list: rest.filter(cc => ext.fleuvesMonde.contDe(cc) === k)}))
            .filter(c => c.list.length).sort((a, b) => a.label.localeCompare(b.label));
        return `<div class="fb-offer fb-osm" data-fb-osm-offer><b>🗺 ${esc(i18n('Les rivières de chaque pays (OpenStreetMap)'))}</b>`
            + (famCcOf(spec).includes('fr') ? `<p class="muted"><small>${esc(i18n('La France garde la BD TOPAGE (plus précise).'))}</small></p>` : '')
            + (fam.length ? `<p class="muted">${esc(i18n('Les pays de ta famille d’abord :'))}</p><ul class="fb-osm-list">${fam.map(cc => item(cc, true)).join('')}</ul>` : '')
            + `<details class="fb-osm-more"${VUE.q ? ' open' : ''}><summary>🌍 ${esc(i18n('Autres pays ({n}) ▸', {n: rest.length}))}</summary>${pcLine('toutes les rivières du pays', 'fichier plus gros')}`
            + `<div class="fb-osm-tools"><input type="search" data-fb-osm-q value="${esc(VUE.q)}" placeholder="${esc(i18n('Chercher un pays…'))}" aria-label="${esc(i18n('Chercher un pays…'))}">`
            + `<button type="button" class="button small secondary" data-fb-osm-ready>🔎 ${esc(i18n('Voir lesquels sont prêts'))}</button></div>`
            + conts.map(c => `<details class="fb-osm-cont" data-fb-cont="${c.k}"><summary>${esc(c.label)} (${c.list.length})</summary>`
                + `<p class="fb-osm-all"><button type="button" class="button small secondary" data-fb-osm-all="${c.k}"></button></p><ul class="fb-osm-list">${c.list.map(cc => item(cc, false)).join('')}</ul></details>`).join('')
            + `<p class="muted" data-fb-osm-none hidden>${esc(i18n('Aucun résultat.'))}</p></details>`
            + `<p class="muted"><small>${link('© les contributeurs d’OpenStreetMap', SRC.osm.url)} · ${link('ODbL 1.0', SRC.osm.lic)} — ${esc(i18n('base dérivée, publiée sous la même licence ; plusieurs pays installés se dessinent ensemble.'))}</small></p></div>`;
    }
    /** ce qui se met à jour sans redessiner : les pays pas encore fabriqués (si le sommaire a été lu), « Tout ce continent », la recherche */
    function paintOffer(host) {
        const box = host?.querySelector?.('[data-fb-osm-offer]'), GP = ext.grandsPacks; if (!box || !GP) return;
        const known = GP.known?.() || null, inst = DATA.get('inst')?.data || [];
        if (known) box.querySelectorAll('[data-fb-off]').forEach(el => {
            const id = OSM_ID(el.dataset.fbOff);
            el.innerHTML = known.packs?.[id] ? GP.offerHtml([id]) : `<span class="muted">${esc(i18n('Pas encore en ligne'))}</span>`;
        });
        box.querySelectorAll('[data-fb-osm-all]').forEach(b => {
            const ids = [...b.closest('[data-fb-cont]').querySelectorAll('li[data-fb-osm-cc]')].map(li => OSM_ID(li.dataset.fbOsmCc))
                .filter(id => !inst.includes(id) && (!known || known.packs?.[id]));
            const size = ids.reduce((n, id) => n + (known?.packs?.[id]?.size || GP.approx(id)), 0);
            b.hidden = !ids.length; b.dataset.fbIds = ids.join(',');
            b.textContent = '📦 ' + i18n('Tout ce continent (≈ {s})', {s: GP.fmtSize(size)});
        });
        const q = fold(VUE.q).trim(); let any = false;
        box.querySelectorAll('[data-fb-cont]').forEach(d => {
            let hit = 0;
            d.querySelectorAll('li[data-fb-osm-cc]').forEach(li => { const ok = !q || li.dataset.fbK.includes(q); li.hidden = !ok; if (ok) hit++; });
            d.hidden = !hit; any = any || !!hit;
            // en cherchant, les continents qui ont un résultat s’ouvrent ; la recherche effacée, ils reviennent comme avant
            if (q) { d.dataset.fbAvant ??= d.open ? '1' : ''; d.open = !!hit; } else if (d.dataset.fbAvant !== undefined) { d.open = !!d.dataset.fbAvant; delete d.dataset.fbAvant; }
        });
        const none = box.querySelector('[data-fb-osm-none]'); if (none) none.hidden = any;
    }
    if (typeof root.document?.addEventListener === 'function') {
        const D = root.document;
        D.addEventListener('input', e => { const i = e.target?.closest?.('[data-fb-osm-q]'); if (!i) return; e.stopPropagation(); VUE.q = i.value; paintOffer(i.closest('[data-fb-note]')); }, true);
        D.addEventListener('change', e => { if (e.target?.closest?.('[data-fb-osm-q]')) e.stopPropagation(); }, true);
        D.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target?.closest?.('[data-fb-osm-q]')) e.preventDefault(); }, true); // Entrée n’enregistre pas le diagramme
        D.addEventListener('click', e => {
            const b = e.target?.closest?.('[data-fb-osm-ready], [data-fb-osm-all]'), GP = ext.grandsPacks; if (!b || !GP) return;
            e.preventDefault(); const host = b.closest('[data-fb-note]'); b.disabled = true;
            (b.dataset.fbOsmAll ? GP.installReady(String(b.dataset.fbIds || '').split(',').filter(Boolean)) : GP.check()).then(() => { if (host?.isConnected) paintOffer(host); })
                .finally(() => { if (b.isConnected) b.disabled = false; });
        });
    }
    function noteHtml(spec) {
        const o = spec.o || {}, scale = o.scale === 'monde' ? 'monde' : o.scale === 'region' ? 'region' : 'fr', RV = riversOf(scale, boxOf({...o, scale}, famOf(spec))), R = RV.R;
        const parts = R?.parts || (R ? [R] : []), srcs = srcsOf(R);
        const offer = !kiosk() && RV.missing?.length && ext.grandsPacks?.offerHtml ? ext.grandsPacks.offerHtml(RV.missing.filter(id => scale === 'monde' ? id === PACK.monde : true).slice(0, 1)) : '';
        const lic = parts.map(p => p.src !== 'esquisse' && p.licence ? p.licence : '').filter(Boolean), osm = parts.some(p => p.src === 'osm');
        return `<p class="fb-src">${srcs.map(x => link(x.label, x.url)).join(' · ')}${lic.length ? ` · ${esc([...new Set(lic)].join(' ; '))}` : ''}${osm ? ` · ${link('ODbL 1.0', SRC.osm.lic)}` : ''}${!R || R.src === 'esquisse' ? ` · ${esc(i18n('Les vraies données :'))} ${link('BD TOPAGE® (IGN, OFB), Sandre — Licence Ouverte 2.0', SRC.fr.url)} · ${link('Natural Earth — domaine public', SRC.monde.url)} · ${link('© les contributeurs d’OpenStreetMap', SRC.osm.url)}` : ''}</p>`
            + (offer ? `<p class="fb-offer"><b>${esc(i18n(scale === 'monde' ? 'Les grands fleuves du monde (Natural Earth)' : 'Les vraies rivières de France (BD TOPAGE, six bassins)'))}</b> — ${esc(i18n(R?.src === 'esquisse' ? 'en attendant, une esquisse à la main.' : 'en attendant, les grands fleuves de Natural Earth.'))} ${offer}</p>` : '')
            + (scale === 'region' ? osmOfferHtml(spec) : '');
    }
    function afterDraw(prev, api) {
        P2.H.afterDraw(prev, api);
        try { if (api?.spec?.()?.kind !== KIND) return; layoutButton(prev, api);
            const host = prev?.parentElement; if (host) { host.querySelector(':scope > [data-fb-note]')?.remove(); const d = document.createElement('div'); d.className = 'fb-note'; d.dataset.fbNote = '1'; d.innerHTML = noteHtml(api.spec()); prev.after(d); paintOffer(d);
                // 🗺 les pays de la famille pas encore lus (base locale) : la note est refaite dès qu'ils le sont
                if (api.spec().o?.scale === 'region' && !kiosk() && !('data' in (DATA.get('famcc') || {}))) { famCountries(); DATA.get('famcc')?.promise?.then(() => { if (d.isConnected) { d.innerHTML = noteHtml(api.spec()); paintOffer(d); } }); } }
        } catch (_) {}
        if (kiosk()) return; // 💾 les derniers choix d'allure, pour les prochaines cartes
        try { const o = api.spec().o || {}, keep = {}; STYLE_KEYS.forEach(k => { if (o[k] !== undefined && o[k] !== '') keep[k] = o[k]; }); localStorage.setItem(LS_KEY, JSON.stringify(keep)); } catch (_) {}
    }
    const STYLE_KEYS = ['colors', 'cOne', 'detail', 'basinCols', 'riverBg', 'scale', 'pays', 'showFam', 'famColor', 'showPanel', 'showJobs', ...Object.keys(BASINS).map(k => 'c_' + k)];
    const saved = () => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };

    /* ═════════ « Depuis l'app » : les lieux de la famille et les métiers de l'eau (jamais un vivant ni une fiche confidentielle) ═════════ */
    let JOBS = null;
    const waterJobs = () => (JOBS ||= fetch('assets/data/metiers-sites.json', {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : {})).then(j => (Array.isArray(j?.river_jobs) ? j.river_jobs : [])).catch(() => []));
    const tagKind = t => (/^(BIRT|CHR|BAPM)$/.test(t) ? 'b' : /^(MARR|MARB|MARC|ENGA)$/.test(t) ? 'm' : /^(DEAT|BURI|CREM)$/.test(t) ? 'd' : '');
    // « Graphique » (heritage-diagram-graphique.js) : des points de départ tout prêts qui règlent ces deux choix
    const FB_EV = [['births,marriages,deaths', 'Naissances, mariages et décès'], ['births', 'Naissances seulement'], ['marriages', 'Mariages seulement'], ['deaths', 'Décès seulement']];
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS && !G.PANELS[KIND]) G.PANELS[KIND] = [
        [i18n('Toute la famille au bord de l’eau, avec les métiers de l’eau'), {'[data-fb-ev]': 'births,marriages,deaths', '[data-fb-jobs]': true}],
        [i18n('Où la famille est née, sans les métiers'), {'[data-fb-ev]': 'births', '[data-fb-jobs]': false}],
        [i18n('Où la famille s’est mariée'), {'[data-fb-ev]': 'marriages', '[data-fb-jobs]': false}],
        [i18n('Où la famille est morte, avec les métiers de l’eau'), {'[data-fb-ev]': 'deaths', '[data-fb-jobs]': true}]]; };
    async function famRows(ev = 'births,marriages,deaths') {
        if (!FB_EV.some(([v]) => v === ev)) ev = FB_EV[0][0];
        const r = await A().api('cartes_plus7', {what: 'events', ev}); if (r?.error) throw new Error(r.error);
        const by = new Map();
        (r.rows || []).forEach(([, plc, , tag]) => { const p = r.places?.[plc], kd = tagKind(String(tag)); if (!kd || !p || !Number.isFinite(Number(p[2])) || !Number.isFinite(Number(p[3]))) return;
            const e = by.get(plc) || {name: String(p[0] || '').slice(0, 80), lat: Math.round(Number(p[2]) * 1e4) / 1e4, lon: Math.round(Number(p[3]) * 1e4) / 1e4, b: 0, m: 0, d: 0}; e[kd]++; by.set(plc, e); });
        return [...by.values()];
    }
    async function jobRows() {
        const [list, r] = await Promise.all([waterJobs(), A().api('cartes_plus2', {what: 'trades'})]); if (r?.error) throw new Error(r.error);
        const words = new Map(); list.forEach(g => (g.jobs || []).forEach(j => words.set(fold(String(j)), g.id)));
        const out = [];
        (r.rows || []).forEach(([pid, plc, year, key]) => { const nm = String(r.names?.[key] || key || ''), f = fold(nm), hit = words.get(f) || [...words.keys()].find(w => w.length > 4 && f.startsWith(w + ' ')); if (!hit) return;
            const p = r.places?.[plc]; if (!p || !Number.isFinite(Number(p[2])) || !Number.isFinite(Number(p[3]))) return;
            out.push([nm.slice(0, 60), String(r.people?.[pid] || '').slice(0, 80) + (year ? ` (${year})` : ''), Math.round(Number(p[3]) * 1e4) / 1e4, Math.round(Number(p[2]) * 1e4) / 1e4, String(p[0] || '').slice(0, 80)]); });
        return out.slice(0, 2000);
    }
    const fromApp = {
        html: () => `<div class="h-dg-app cq-app fb-app"><h4>🌊 ${esc(i18n('Ma famille au bord de l’eau'))}</h4><p class="muted">${esc(i18n('Les lieux des naissances, mariages et décès, et les métiers de l’eau trouvés dans les professions. Rien ne part sur Internet ; jamais un vivant ni une fiche confidentielle.'))}</p>
            <div class="c2-form"><label>${esc(i18n('Lieux de la famille'))}<select data-fb-ev>${FB_EV.map(([v, l]) => `<option value="${v}">${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="ui-check"><input type="checkbox" data-fb-jobs checked> ${esc(i18n('🚣 Les métiers de l’eau'))}</label>
            <button type="button" class="button small" data-cq-go>${esc(i18n('Prendre ces données'))}</button><p class="muted cq-hint">${esc(i18n('Rien n’est pris tant que tu ne cliques pas.'))}</p><p class="c2-msg" data-cq-msg role="status"></p></div></div>`,
        bind: (box, io) => bindGo(box, async () => {
            const ev = box.querySelector('[data-fb-ev]')?.value || FB_EV[0][0], wantJobs = box.querySelector('[data-fb-jobs]')?.checked !== false;
            const [fam, jobs] = await Promise.all([famRows(ev), wantJobs ? jobRows().catch(() => []) : []]);
            if (!fam.length) throw new Error(i18n('Aucun lieu avec une position pour ce choix.'));
            const s = io.spec(); s.fam = fam; s.jobs = jobs; io.apply(s);
            return `${pl(fam.length, 'lieu', 'lieux')} · ${pl(jobs.length, 'métier de l’eau', 'métiers de l’eau')}`;
        }),
    };

    /* ═════════ L'exemple (familles inventées : MAZAUD, LACOMBE, DURAND, VALOMBRE) ═════════ */
    function sample() {
        const fam = [['Bergerac', .48, 44.85, 9, 3, 6], ['Cahors', 1.44, 44.45, 7, 2, 5], ['Angers', -.55, 47.47, 12, 4, 9], ['Nevers', 3.16, 46.99, 6, 3, 4], ['Rouen', 1.1, 49.44, 5, 2, 3],
            ['Paris', 2.35, 48.85, 4, 2, 2], ['Arles', 4.63, 43.68, 3, 1, 3], ['Lyon', 4.83, 45.75, 2, 1, 2], ['Nantes', -1.55, 47.21, 3, 1, 2], ['Clamecy', 3.52, 47.46, 2, 1, 1]].map(([name, lon, lat, b, m, d]) => ({name, lat, lon, b, m, d}));
        const jobs = [['Batelier', 'Jean MAZAUD (1788)', .48, 44.85, 'Bergerac'], ['Gabarier', 'Pierre LACOMBE (1812)', 1.44, 44.45, 'Cahors'], ['Marinier', 'Louis DURAND (1840)', -.55, 47.47, 'Angers'],
            ['Flotteur', 'Étienne VALOMBRE (1795)', 3.52, 47.46, 'Clamecy'], ['Lavandière', 'Marie MAZAUD (1861)', 1.1, 49.44, 'Rouen']];
        return {o: {...saved()}, fam, jobs};
    }

    /* ═════════ Les réglages : simples d'abord, puis ⚙️ Réglages avancés ▸ ═════════ */
    const pcLine = (a, b) => `<small class="ui-hint fb-pc">✓ ${esc(i18n(a))} · ✗ ${esc(i18n(b))}</small>`;
    const PC = (k, map, def = '') => C(k + 'Pc', '', 'html', {src: false, html: s => { let v = s.o?.[k]; if (v === undefined || v === '' || v === null) v = def; if (typeof v === 'boolean') v = v ? '1' : '0'; const x = map[String(v)] || map[String(def)]; return x ? pcLine(x[0], x[1]) : ''; }});
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const advd = list => list.map(x => ({...x, when: s => !!s.o?.adv && (!x.when || x.when(s))}));
    const PROJ_KEYS = ['proj', 'projHint', 'projSouth', 'projSouthHint'];
    const OPTIONS = [REC,
        C('colors', 'Couleurs', 'select', {choices: [['', 'Par bassin'], ['one', 'Une seule couleur'], ['size', 'Par taille']]}),
        PC('colors', {'': ['on voit d’un coup d’œil de quel côté de la ligne de partage des eaux on vivait', 'six couleurs à lire'], one: ['sobre, les lieux de la famille ressortent', 'les bassins ne se distinguent plus'], size: ['les grands fleuves sautent aux yeux', 'les bassins ne se distinguent plus']}),
        C('cOne', 'Couleur des rivières', 'color', {def: '#5ec8f0', when: s => s.o?.colors === 'one'}),
        C('showFam', 'Montrer les lieux de la famille', 'check', {def: true}), PC('showFam', {1: ['on voit où la famille vivait au bord de l’eau', 'les ronds cachent un peu les petites rivières'], 0: ['les rivières seules, comme une affiche', 'la famille n’apparaît plus sur la carte']}, true),
        ADV,
        ...advd([C('detail', 'Rivières montrées', 'select', {choices: [['', 'Les grandes (fleuves et affluents)'], ['all', 'Jusqu’aux ruisseaux (plus lent)']]}),
            PC('detail', {'': ['lisible, rapide', 'les petits ruisseaux du village manquent'], all: ['jusqu’au ruisseau du moulin', 'plus lent, très chargé à l’échelle de la France']}),
            C('basinCols', 'Couleur de chaque bassin', 'select', {choices: [['', 'Palette de l’app'], ['perso', 'Choisir…']], when: s => !s.o?.colors}),
            ...Object.entries(BASINS).map(([k, [n, c]]) => C('c_' + k, n, 'color', {def: c, when: s => !s.o?.colors && s.o?.basinCols === 'perso'})),
            C('riverBg', 'Fond', 'select', {choices: [['', 'Nuit'], ['papier', 'Papier'], ['fond', 'Fond de carte au choix (⚙️ Personnaliser → 🗺 Fond)']]}),
            PC('riverBg', {'': ['les couleurs des rivières brillent', 'gourmand en encre à l’impression'], papier: ['doux, se prête à l’impression', 'les rivières claires ressortent moins'], fond: ['le fond que tu as choisi pour tes cartes', 'les rivières claires peuvent se perdre sur un fond clair']}),
            C('scale', 'Échelle', 'select', {choices: [['', 'France'], ['region', 'Ma région / un pays'], ['monde', 'Monde (grands bassins)']]}),
            PC('scale', {'': ['les six grands bassins', 'la famille partie au loin n’y est pas'], region: ['les rivières du coin, jusqu’aux affluents', 'les bassins voisins coupés au bord'], monde: ['les grands bassins de la Terre', 'seulement les grands fleuves']}),
            // 🗺 un pays (ses rivières OpenStreetMap une fois installées ; la France : BD TOPAGE)
            C('pays', 'Pays', 'select', {choices: [['', 'Autour des lieux de la famille'], ['fr', 'France'], ...Object.entries(OSM).map(([cc, v]) => [cc, [paysNom(cc, v[0]), v[1]]]).sort((a, b) => a[1][0].localeCompare(b[1][0], 'fr')).map(([cc, [nm]]) => [cc, nm])], when: s => s.o?.scale === 'region'}),
            C('famColor', 'Couleur des lieux de la famille', 'color', {def: '#ffffff', when: s => s.o?.showFam !== false}),
            C('labelsN', 'Noms de lieux écrits', 'range', {min: 0, max: 30, step: 1, def: 8, when: s => s.o?.showFam !== false}),
            C('showPanel', '👪 Ma famille par bassin', 'check', {def: true}), C('showJobs', '🚣 Les métiers de l’eau', 'check', {def: true}),
            C('jobsN', 'Métiers montrés', 'range', {min: 3, max: 40, step: 1, def: 12, when: s => s.o?.showJobs !== false}),
            ...(GC.mapOpts?.() || []).filter(x => PROJ_KEYS.includes(x.k))])];

    P2.add(KIND, {icon: '🌊', label: 'Fleuves et bassins', render: GC.remember(fleuves), noLegend: true, resolve, afterDraw, multi: false, multiWhy: 'Une seule carte des rivières à la fois.',
        grids: [{key: 'fam', label: 'Les lieux de la famille', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number', {ph: '44.85'}), C('lon', 'Longitude', 'number', {ph: '0.48'}), C('b', 'Naissances', 'number'), C('m', 'Mariages', 'number'), C('d', 'Décès', 'number')]}],
        options: OPTIONS, sample, fromApp, describe: spec => i18n('Fleuves et bassins : {n}.', {n: pl(famOf(spec).length, 'lieu de la famille', 'lieux de la famille')})});
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);

    /* ═════════ 🗺 Carte libre : le calque « 🌊 Fleuves et bassins » (lignes colorées par bassin, épaisseur selon la taille) ═════════ */
    const SOURCE_KEY = 'fleuves_bassins';
    /** les rivières du cadre : la France (BD TOPAGE), sinon Natural Earth, et les pays OpenStreetMap installés qui touchent le cadre */
    async function readyRivers(scope, box = null) {
        const RV = await settle(() => riversOf(scope === 'monde' ? 'monde' : 'region', box));
        return RV?.R || ESQUISSE;
    }
    const clSource = {label: '🌊 Fleuves et bassins', group: 'Fonds de carte', kind: 'lines', bbox: false, needsNet: false,
        attribution: 'BD TOPAGE® (IGN, OFB), Sandre ; Natural Earth ; © les contributeurs d’OpenStreetMap', licence: 'Licence Ouverte 2.0 ; domaine public ; ODbL 1.0', url: 'https://www.sandre.eaufrance.fr/',
        help: 'Les rivières colorées par grand bassin ; la vraie carte une fois la BD TOPAGE installée (📦), et ailleurs les rivières OpenStreetMap de chaque pays installé.',
        load: async ctx => {
            const p = ctx?.params || {}, b = ctx?.bbox || ctx?.spec?.view?.bbox || FR_BOX, scope = p.scope === 'monde' ? 'monde' : 'region', R = await readyRivers(scope, b);
            const span = Math.max(Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1]) * 1.4), zoom = span > 25 ? 4 : span > 10 ? 3 : span > 2.5 ? 2 : 1; // OpenStreetMap : les ruisseaux seulement de près
            const minOf = src => (p.detail === 'all' || src === 'esquisse' ? 1 : src === 'osm' ? zoom : 2), feats = [];
            for (const row of R.rows) { if (row[1] < minOf(row[5] || R.src)) continue; const rb = boxOfRow(row); if (rb[2] < b[0] || rb[0] > b[2] || rb[3] < b[1] || rb[1] > b[3]) continue;
                const lines = row[3].map(a => { const c = []; for (let k = 0; k + 1 < a.length; k += 2) c.push([a[k], a[k + 1]]); return c; }).filter(c => c.length >= 2); if (!lines.length) continue;
                feats.push({type: 'Feature', geometry: lines.length === 1 ? {type: 'LineString', coordinates: lines[0]} : {type: 'MultiLineString', coordinates: lines},
                    properties: {name: row[2], basin: row[0], basinName: R.basins[row[0]]?.name || BASINS[row[0]]?.[0] || '', rank: row[1] >= 4 ? 3 : row[1] >= 3 ? 2 : 1, color: basinColor({}, R, row[0])}}); if (feats.length >= 40000) break; }
            const srcs = srcsOf(R), osm = srcs.includes(SRC.osm);
            return {type: 'FeatureCollection', features: feats, attribution: srcs.map(x => i18n(x.label)).join(' · '), licence: R.licence || '', url: (osm ? SRC.osm.url : srcs[0]?.url) || '',
                ...(R.src === 'esquisse' ? {notice: {kind: 'offline', text: i18n('Esquisse à la main : installe la BD TOPAGE (Diagrammes → 🌊 Fleuves et bassins → 📦 Installer) pour les vraies rivières.')}} : {})};
        }};
    const clStyler = (L, feats) => {
        if (L?.source !== SOURCE_KEY) return null;
        const seen = new Map(); feats.forEach(f => { const p = f.properties || {}; if (p.basin && !seen.has(p.basin)) seen.set(p.basin, [p.color, p.basinName]); });
        return {fill: f => f.properties?.color || '', title: f => [f.properties?.name, f.properties?.basinName].filter(Boolean).join(' — '),
            legend: [...seen.values()].slice(0, 12).map(([c, n]) => ({kind: 'line', label: n || i18n('Bassin'), color: c, stroke: c, sw: 2}))};
    };
    function registerCl() {
        const CL = ext.carteLibre; if (!CL?.registerSource) return false; if (registerCl.done) return true; registerCl.done = true;
        if (!CL.sources?.[SOURCE_KEY]) CL.registerSource(SOURCE_KEY, clSource);
        CL.addHook?.('styler', clStyler); return true;
    }
    if (!registerCl() && typeof document !== 'undefined') { document.addEventListener('lcnda:carte-libre-ready', registerCl); root.addEventListener?.('load', registerCl); setTimeout(registerCl, 300); }

    if (typeof document !== 'undefined') {
        const css = `.fb-note{margin:6px 0 0;overflow-wrap:anywhere}.fb-note .fb-src{font-size:.85em;margin:0 0 4px}.fb-note .fb-offer{border:2px solid var(--ink,#111);border-radius:0;padding:6px 8px;background:var(--white,#fff);box-shadow:3px 3px 0 var(--blue,#2b59c3);max-width:100%;margin:6px 0;box-sizing:border-box}
.fb-osm-list{list-style:none;margin:4px 0;padding:0;display:flex;flex-direction:column;gap:4px}.fb-osm-list li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0}.fb-osm-list li .fb-pc{flex-basis:100%}
.fb-osm-more>summary{cursor:pointer;font-weight:700;margin:4px 0}.fb-osm-more .fb-osm-list{max-height:16em;overflow:auto}
.fb-osm-tools{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.fb-osm-tools input{flex:1 1 14em;min-width:0;border-radius:0}
.fb-osm-cont{margin:4px 0;border-top:1px solid var(--line-color,#111);padding-top:4px}.fb-osm-cont>summary{cursor:pointer;font-weight:700}.fb-osm-all{margin:8px 0}
.fb-pc{display:block}`;
        const put = () => { if (document.getElementById('fb-css') || !document.head) return; const st = document.createElement('style'); st.id = 'fb-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    ext.diagramFleuves = {core, sample, ESQUISSE, BASINS, riversOf, normPack, fleuves, KIND, SOURCE_KEY, clSource, PACK, OSM, OSM_ID, famCcOf, osmOfferHtml, mix, minClsOf};
})();
