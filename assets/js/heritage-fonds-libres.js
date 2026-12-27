/**
 * LCNDA — 🗺 Fonds de carte libres (en plus de ceux de l'app), choisis par l'utilisateur, licences lues le 2026-11-25 (fonds du monde en plus : le 2026-12-18).
 * Chaque fond : un nom, un aperçu (Réglages), l'attribution exacte écrite SUR la carte, sa licence et « ↗ source » dans
 * Réglages → Cartes et fonds de carte → « Fonds de carte libres » (À propos des données). Ils arrivent dans TOUS les menus
 * « Fond » (Carte, Superposition, cartes des diagrammes, carte vectorielle, fiche lieu, photos…) par le registre commun d'app.js :
 *   window.LCNDA_EXT.mapBackgrounds = {clé: {label, url(z,x,y), …}}   (adresse d'une tuile, '' = fond de secours)
 *   window.LCNDA_EXT.tileCategories = [{id, label, items:[[clé, nom]]}]
 *   window.LCNDA_EXT.tileHiddenByDefault() → les fonds masqués au départ (Esri : pas une carte libre)
 *   window.LCNDA_EXT.fondsLibres = {FONDS, ESRI_KEYS, attributionOf, sourcesOf, esriShown, setEsriShown, about}
 * Esri (server.arcgisonline.com) : gardé en option, MASQUÉ au départ (« genealogie-fonds-esri » = '1' pour le montrer) ;
 * un fond Esri déjà choisi reste choisi (le menu garde toujours le fond en cours) avec l'avertissement sur la carte.
 * Hors ligne : la carte du monde Natural Earth (domaine public) est dessinée sous les communes (lib/offline_map.php).
 * Rien n'est envoyé d'autre que les tuiles de carte habituelles (aucun nom, aucune personne). Pas de téléchargement en masse :
 * seulement les tuiles affichées (et une tuile d'aperçu, quand on clique « 👁 Aperçu »).
 * Essai : tests/test-fonds-carte-libres.js
 */
(function (root) {
    'use strict';
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const link = (url, label) => `${window.LCNDA_UI.extLink(url, label)}`;
    /* 🌐 un crédit ou une note de source dans la langue de l'app : seuls les mots qui décrivent changent (« courbes de niveau », « fiche du service »,
     * « pas pour la navigation »…) ; le nom du producteur, le © et le nom officiel de la licence restent exacts. Morceau par morceau (entre « · ») ;
     * les crédits fabriqués (une carte, une année) ont une forme. Traductions : assets/i18n/src/lieu-podcasts-fonds.tsv */
    const CREDIT_FORMS = [[/^carte (.+) \(EduGéo\)$/, 'carte {n} (EduGéo)'], [/^photographie aérienne (.+) \(EduGéo\)$/, 'photographie aérienne {n} (EduGéo)'], [/^photos aériennes (.+)$/, 'photos aériennes {n}'],
        [/^BD CARTO® État-major \(niveau (\d)\)$/, 'BD CARTO® État-major (niveau {n})'], [/^Imagerie (NASA .+) — services GIBS de la NASA \(ESDIS\)$/, 'Imagerie {n} — services GIBS de la NASA (ESDIS)']];
    const creditPart = s => {
        const all = T(s); if (all !== s) return all;
        const ign = s.match(/^(© IGN — Géoplateforme, )(.+)$/); if (ign) return ign[1] + creditPart(ign[2]);
        for (const [re, k] of CREDIT_FORMS) { const m = s.match(re); if (m) return T(k, {n: m[1]}); }
        return s;
    };
    const credit = v => { const s = String((typeof v === 'function' ? v() : v) ?? ''), all = T(s); return all !== s ? all : s.split(' · ').map(creditPart).join(' · '); };
    const READ = '2026-11-25';
    const jourLu = d => root.LCNDA_I18N?.fmtDate?.(d, {day: 'numeric', month: 'long', year: 'numeric'}) || d;
    const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // tuile vide (couche à superposer hors de sa zone)

    /* ───── adresses ───── */
    const lonOf = (x, z) => (x + 0.5) / 2 ** z * 360 - 180;
    const latOf = (y, z) => { const n = Math.PI - 2 * Math.PI * (y + 0.5) / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)); };
    const inBox = (x, y, z, [w, s, e, n]) => { const lo = lonOf(x, z), la = latOf(y, z); return lo >= w && lo <= e && la >= s && la <= n; };
    /** une tuile WMTS de la Géoplateforme (data.geopf.fr), d'après sa fiche GetCapabilities (couche, style, jeu de tuiles, format) */
    const geopf = (layer, style, tms, fmt, z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=${style}&TILEMATRIXSET=${tms}&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}&FORMAT=${fmt}`;
    /** le cadre d'une tuile en Web Mercator (EPSG:3857), pour un WMS */
    const bbox3857 = (z, x, y) => { const R = 20037508.342789244, s = 2 * R / 2 ** z; return [-R + x * s, R - (y + 1) * s, -R + (x + 1) * s, R - y * s].map(v => v.toFixed(2)).join(','); };
    const FR = [-5.5, 41.2, 9.8, 51.3], ES = [-9.6, 35.8, 4.4, 43.9], AT = [8.78, 46.35, 17.19, 49.04];
    // 🌍 fonds du monde ajoutés le 2026-12-18 : leurs zones (le centre de la tuile doit y être, sinon le fond de secours)
    const CH = [5.9, 45.75, 10.55, 47.85], NO = [4.0, 57.9, 31.5, 71.3], JP = [122.9, 20.4, 154.0, 45.6], CAT = [-0.2, 40.45, 3.4, 42.9], US = [-171, 18, -65, 72];
    const PARIS_EM10 = [1.8, 48.38, 2.8, 49.52];
    // 🌍 ajoutés ensuite (le 2026-12-18, deuxième passage) : Pays-Bas, Allemagne, mers d'Europe (zone du modèle EMODnet)
    const NL = [3.2, 50.7, 7.3, 53.6], DE = [5.8, 47.2, 15.1, 55.1], EMOD = [-36, 15, 43, 85];
    // essais du 2026-12-18 (services ouverts au bac à sable) : Andalousie, Europe (CORINE), Afrique (Digital Earth Africa)
    const ANDA = [-7.6, 35.9, -1.6, 38.8], EUR = [-32, 27, 45, 72], AFR = [-26, -36, 64, 38];
    /** le numéro de zoom sur deux chiffres (« 06 »), comme les TileMatrix de PDOK et de basemap.de dans leur GetCapabilities */
    const p2 = z => String(z).padStart(2, '0');
    /** une image WMS 1.3.0 de 256 px en EPSG:3857 pour la tuile z/x/y */
    const wms13 = (base, layers, fmt, z, x, y, extra = '') => `${base}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${layers}&STYLES=${extra}&CRS=EPSG:3857&BBOX=${bbox3857(z, x, y)}&WIDTH=256&HEIGHT=256&FORMAT=${fmt}`;
    /** une couche à superposer : vide hors de sa zone ou de ses zooms */
    const ov = (ok, url) => (ok ? url : BLANK);

    /* ───── les fonds (licence lue sur la page officielle ou dans la fiche de métadonnées du service, le 2026-11-25) ───── */
    const LO = {licence: 'Licence Ouverte / Open Licence 2.0 (Etalab)', licenceUrl: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/'};
    // 🌍 licences des fonds du monde (d'après les pages officielles, consultées le 2026-12-18 par une recherche : ces sites n'étaient pas joignables directement)
    const SWISS = {attrUrl: 'https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices', licence: 'Géodonnées gratuites de swisstopo (OGD swisstopo) : usage libre, même commercial, en citant « © swisstopo »',
        licenceUrl: 'https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices', source: 'https://www.swisstopo.admin.ch/en/free-geodata-ogd', sourceLabel: 'swisstopo — géodonnées gratuites (OGD)'};
    const KARTVERKET = {attrUrl: 'https://kartverket.no/en/api-and-data/terms-of-use', licence: 'CC BY 4.0 (Kartverket)', licenceUrl: 'https://kartverket.no/en/api-and-data/terms-of-use',
        source: 'https://kartverket.no/en/on-land/kart/bygge-inn-kart-pa-nett', sourceLabel: 'kartverket.no — intégrer les cartes (service remplacé vers janvier 2027)'};
    const IGNES = {attrUrl: 'https://www.ign.es/web/politica-datos', licence: 'CC BY 4.0 (IGN España)', licenceUrl: 'https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf'};
    const USGS = {attrUrl: 'https://www.usgs.gov/programs/national-geospatial-program/national-map', licence: 'Domaine public (gouvernement fédéral des États-Unis)', licenceUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
        source: 'https://apps.nationalmap.gov/services/', sourceLabel: 'The National Map — services'};
    const GSI = {attrUrl: 'https://maps.gsi.go.jp/development/ichiran.html', licence: 'Conditions du GSI (国土地理院コンテンツ利用規約) : affichage en direct libre, en citant la source',
        licenceUrl: 'https://www.gsi.go.jp/LAW/2930-qa.html', source: 'https://maps.gsi.go.jp/development/ichiran.html', sourceLabel: 'maps.gsi.go.jp — 地理院タイル一覧'};
    // deuxième passage du 2026-12-18 : adresses lues dans la documentation officielle publiée par chaque service sur GitHub
    // (PDOK/nlmaps, gsi-cyberjapan/gsimaps, nasa-gibs/gibs-web-examples et gibs-api-docs, EMODnet/Web-Service-Documentation)
    // ou sur sa page officielle (basemap.de, basemap.at) ; licences d'après data.overheid.nl, basemap.de, EMODnet
    const PDOK = {attrUrl: 'https://www.kadaster.nl/', licence: 'CC BY 4.0 (Kadaster, open data des Pays-Bas)', licenceUrl: 'https://data.overheid.nl/dataset/48457-brt-achtergrondkaart',
        source: 'https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0?request=GetCapabilities&service=WMTS', sourceLabel: 'PDOK — GetCapabilities du service (et PDOK/nlmaps)'};
    const BMDE = {attrUrl: 'https://basemap.de/en/web_raster/', licence: 'CC BY 4.0 (GeoBasis-DE / BKG, basemap.de)', licenceUrl: 'https://sgx.geodatenzentrum.de/public/gdz/lizenz/deu/nutzungsbedingungen_basemapde.pdf',
        source: 'https://basemap.de/en/web_raster/', sourceLabel: 'basemap.de — web raster'};
    const GSI_OLD = {source: 'https://github.com/gsi-cyberjapan/gsimaps/blob/master/layers_txt/layers1.txt', sourceLabel: 'GSI — liste officielle des couches (gsimaps, 年代別の写真)'};
    const FONDS = [
        {key: 'ign_relief', cat: 'calques', label: 'Relief ombré (IGN, à superposer)', overlay: true, where: 'France et outre-mer', preview: [45.9, 6.9, 10],
            url: (z, x, y) => z > 15 ? BLANK : geopf('ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', 'estompage_grayscale', 'PM_0_15', 'image/png', z, x, y),
            attr: '© IGN — Géoplateforme, estompage (BD ALTI®) · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ALTI', sourceLabel: 'cartes.gouv.fr — BD ALTI® (estompage)'},
        {key: 'ign_limites', cat: 'calques', label: 'Limites des communes et départements (IGN, à superposer)', overlay: true, where: 'France et outre-mer', preview: [45.75, 4.85, 10],
            url: (z, x, y) => z < 6 || z > 16 ? BLANK : geopf('LIMITES_ADMINISTRATIVES_EXPRESS.LATEST', 'normal', 'PM_6_16', 'image/png', z, x, y),
            attr: '© IGN — Géoplateforme, ADMIN EXPRESS · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_ADMIN-EXPRESS', sourceLabel: 'cartes.gouv.fr — ADMIN EXPRESS'},
        {key: 'orm_rail', cat: 'calques', label: 'Chemins de fer (OpenRailwayMap, à superposer)', overlay: true, where: 'Monde', preview: [48.85, 2.35, 10],
            url: (z, x, y) => z > 19 ? BLANK : `https://tiles.openrailwaymap.org/standard/${z}/${x}/${y}.png`,
            attr: 'Données © contributeurs OpenStreetMap (ODbL) · style © OpenRailwayMap (CC BY-SA)', licence: 'Données : ODbL 1.0 (OpenStreetMap) ; style des tuiles : CC BY-SA. Usage : application gratuite et publique, pas de téléchargement en masse.',
            licenceUrl: 'https://wiki.openstreetmap.org/wiki/OpenRailwayMap/API', source: 'https://www.openrailwaymap.org/', sourceLabel: 'openrailwaymap.org'},
        {key: 'ign_ortho_2000', cat: 'libres_fr', label: 'Photos aériennes 2000-2005 (IGN)', where: 'France et outre-mer', preview: [48.85, 2.35, 13],
            url: (z, x, y) => z < 6 || z > 18 ? '' : geopf('ORTHOIMAGERY.ORTHOPHOTOS2000-2005', 'normal', 'PM_6_18', 'image/jpeg', z, x, y),
            attr: '© IGN — Géoplateforme, BD ORTHO® 2000-2005 · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO', sourceLabel: 'cartes.gouv.fr — BD ORTHO®'},
        {key: 'ign_ortho_2006', cat: 'libres_fr', label: 'Photos aériennes 2006-2010 (IGN)', where: 'France et outre-mer', preview: [48.85, 2.35, 13],
            url: (z, x, y) => z < 6 || z > 18 ? '' : geopf('ORTHOIMAGERY.ORTHOPHOTOS2006-2010', 'normal', 'PM_6_18', 'image/jpeg', z, x, y),
            attr: '© IGN — Géoplateforme, BD ORTHO® 2006-2010 · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO', sourceLabel: 'cartes.gouv.fr — BD ORTHO®'},
        {key: 'brgm_geol', cat: 'libres_fr', label: 'Carte géologique (BRGM)', where: 'France', preview: [45.75, 4.85, 11],
            // au 1/1 000 000 de loin, au 1/250 000 entre 9 et 11, au 1/50 000 de près (zoom 15 au plus)
            url: (z, x, y) => z <= 8 ? geopf('BRGM_SCAN_F_GEOL1M', 'normal', 'PM_0_11', 'image/jpeg', z, x, y) : z <= 11 ? geopf('BRGM_SCAN_F_GEOL250', 'normal', 'PM_0_14', 'image/jpeg', z, x, y)
                : z <= 15 ? geopf('BRGM_SCAN_D_GEOL50', 'normal', 'PM_0_15', 'image/jpeg', z, x, y) : '',
            attr: '© BRGM — cartes géologiques (Géoplateforme) · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/BRGM_CARTES-GEOLOGIQUES', sourceLabel: 'cartes.gouv.fr — Cartes géologiques du BRGM'},
        {key: 'topplus', cat: 'libres_europe', label: 'TopPlusOpen (Allemagne et Europe, BKG)', where: 'Allemagne (détaillée), Europe et monde', preview: [50.94, 6.96, 11],
            url: (z, x, y) => z > 18 ? '' : `https://sgx.geodatenzentrum.de/wmts_topplus_open/tile/1.0.0/web/default/WEBMERCATOR/${z}/${y}/${x}.png`,
            attr: () => `© BKG (${new Date().getFullYear()}) dl-de/by-2-0 · Datenquellen : sgx.geodatenzentrum.de`, attrUrl: 'https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_topplusopen.html',
            licence: 'Datenlizenz Deutschland – Namensnennung – 2.0 (dl-de/by-2-0)', licenceUrl: 'https://www.govdata.de/dl-de/by-2-0',
            source: 'https://sg.geodatenzentrum.de/web_public/gdz/lizenz/deu/nutzungsbedingungen_topplusopen.pdf', sourceLabel: 'BKG — conditions d’utilisation de TopPlusOpen'},
        {key: 'basemap_at', cat: 'libres_europe', label: 'basemap.at (Autriche)', where: 'Autriche', preview: [48.21, 16.37, 12],
            url: (z, x, y) => z > 19 || !inBox(x, y, z, AT) ? '' : `https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/${z}/${y}/${x}.png`,
            attr: 'Datenquelle : basemap.at (CC BY 4.0)', attrUrl: 'https://basemap.at/', licence: 'CC BY 4.0 (Open Government Data Österreich)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
            source: 'https://basemap.at/', sourceLabel: 'basemap.at'},
        {key: 'ign_es_minutas', cat: 'ign_es', label: 'Minutes cartographiques (Espagne, 1870-1950, IGN)', where: 'Espagne', preview: [40.42, -3.70, 12],
            url: (z, x, y) => z < 6 || !inBox(x, y, z, ES) ? '' : `https://www.ign.es/wms/minutas-cartograficas?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=Minutas&STYLES=&CRS=EPSG:3857&BBOX=${bbox3857(z, x, y)}&WIDTH=256&HEIGHT=256&FORMAT=image/png`,
            attr: '© Instituto Geográfico Nacional de España — CC BY 4.0 ign.es', attrUrl: 'https://www.ign.es/web/politica-datos', licence: 'CC BY 4.0 (IGN España)', licenceUrl: 'https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf',
            source: 'https://www.idee.es/csw-inspire-idee/static/api/records/spaignwms_primera-edicion-mtn', sourceLabel: 'IDEE — fiche du service des minutes du MTN'},
        {key: 'nasa_bluemarble', cat: 'nasa', label: 'Blue Marble — relief et fonds marins (NASA)', where: 'Monde (zoom 8 au plus)', preview: [46, 2, 4],
            url: (z, x, y) => z > 8 ? '' : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpg`,
            attr: 'Imagerie NASA Blue Marble — services GIBS de la NASA (ESDIS) · domaine public', attrUrl: 'https://www.earthdata.nasa.gov/gibs',
            licence: 'Domaine public (données de la NASA, sans restriction d’usage ; citation demandée)', licenceUrl: 'https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api',
            source: 'https://www.earthdata.nasa.gov/gibs', sourceLabel: 'NASA Earthdata — GIBS'},
        /* ───── 🌍 ajoutés le 2026-12-18 (read : licence lue ; tested : tuiles vraiment demandées au service ce jour-là) ───── */
        // France : couches lues dans le GetCapabilities de la Géoplateforme ; licence dans la fiche CSW de chaque donnée (« Licence Ouverte »)
        {key: 'ign_ortho_1965', cat: 'libres_fr', label: 'Photos aériennes 1965-1980 (IGN)', where: 'France et outre-mer', preview: [45.76, 4.84, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 3 || z > 18 ? '' : geopf('ORTHOIMAGERY.ORTHOPHOTOS.1965-1980', 'BDORTHOHISTORIQUE', 'PM_3_18', 'image/png', z, x, y),
            attr: '© IGN — Géoplateforme, BD ORTHO® Historique 1965-1980 · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO-HISTO', sourceLabel: 'cartes.gouv.fr — BD ORTHO® Historique'},
        {key: 'ign_ortho_2011', cat: 'libres_fr', label: 'Photos aériennes 2011-2015 (IGN)', where: 'France et outre-mer', preview: [48.85, 2.35, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 18 ? '' : geopf('ORTHOIMAGERY.ORTHOPHOTOS2011-2015', 'normal', 'PM_6_18', 'image/jpeg', z, x, y),
            attr: '© IGN — Géoplateforme, BD ORTHO® 2011-2015 · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO', sourceLabel: 'cartes.gouv.fr — BD ORTHO®'},
        {key: 'ign_ortho_2016', cat: 'libres_fr', label: 'Photos aériennes 2016-2020 (IGN)', where: 'France et outre-mer', preview: [48.85, 2.35, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 ? '' : geopf('ORTHOIMAGERY.ORTHOPHOTOS2016-2020', 'normal', 'PM_6_19', 'image/jpeg', z, x, y),
            attr: '© IGN — Géoplateforme, BD ORTHO® 2016-2020 · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO', sourceLabel: 'cartes.gouv.fr — BD ORTHO®'},
        {key: 'ign_em10', cat: 'libres_fr', label: 'État-major des environs de Paris au 1:10 000 (1818-1824, IGN)', where: 'Paris et ses environs', preview: [48.86, 2.32, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 16 || !inBox(x, y, z, PARIS_EM10) ? '' : geopf('GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR10', 'normal', 'PM_6_16', 'image/jpeg', z, x, y),
            attr: '© IGN — Géoplateforme, carte de l’état-major des environs de Paris (SCAN EM 10K) · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_SCAN-EM-10K', sourceLabel: 'cartes.gouv.fr — SCAN EM 10K'},
        {key: 'ign_lidar', cat: 'calques', label: 'Relief très précis LiDAR HD (IGN, à superposer)', overlay: true, where: 'France (zones déjà relevées)', preview: [45.9, 6.87, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z <= 18, geopf('IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', 'normal', 'PM_0_18', 'image/png', z, x, y)),
            attr: '© IGN — Géoplateforme, estompage du MNT LiDAR HD · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_MNT-LIDAR-HD', sourceLabel: 'cartes.gouv.fr — MNT LiDAR HD'},
        {key: 'ign_courbes', cat: 'calques', label: 'Courbes de niveau (IGN, à superposer)', overlay: true, where: 'France et outre-mer', preview: [45.9, 6.87, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z >= 6 && z <= 18, geopf('ELEVATION.CONTOUR.LINE', 'normal', 'PM_6_18', 'image/png', z, x, y)),
            attr: '© IGN — Géoplateforme, courbes de niveau · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_COURBES-DE-NIVEAU', sourceLabel: 'cartes.gouv.fr — Courbes de niveau'},
        {key: 'ign_forets', cat: 'calques', label: 'Forêts anciennes, déjà là vers 1850 (IGN, à superposer)', overlay: true, where: 'France métropolitaine', preview: [48.4, 2.7, 11], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z >= 6 && z <= 16, geopf('IGNF_FORETS-ANCIENNES', 'normal', 'PM_6_16', 'image/png', z, x, y)),
            attr: '© IGN — Géoplateforme, BD FORÊTS ANCIENNES · Licence Ouverte 2.0', ...LO, source: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-FORETS-ANCIENNES', sourceLabel: 'cartes.gouv.fr — Forêts anciennes'},
        // Suisse : adresse XYZ de docs.geo.admin.ch (« 1.0.0/{couche}/{style}/{temps}/3857/{z}/{x}/{y}.{ext} », jpeg pour swissimage et pixelkarte-*)
        {key: 'swisstopo_image', cat: 'libres_ch', label: 'SWISSIMAGE — photos aériennes (Suisse, swisstopo)', where: 'Suisse', preview: [46.95, 7.45, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 8 || z > 20 || !inBox(x, y, z, CH) ? '' : `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg`,
            attr: '© swisstopo', ...SWISS},
        {key: 'swisstopo_gris', cat: 'libres_ch', label: 'Carte nationale en gris (Suisse, swisstopo)', where: 'Suisse', preview: [46.95, 7.45, 11], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 8 || z > 17 || !inBox(x, y, z, CH) ? '' : `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/${z}/${x}/${y}.jpeg`,
            attr: '© swisstopo', ...SWISS},
        // Autriche : même service que « basemap.at » (couche bmapgrau du GetCapabilities de mapsneu.wien.gv.at)
        {key: 'basemap_at_gris', cat: 'libres_europe', label: 'basemap.at en gris (Autriche)', where: 'Autriche', preview: [48.21, 16.37, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 19 || !inBox(x, y, z, AT) ? '' : `https://mapsneu.wien.gv.at/basemap/bmapgrau/normal/google3857/${z}/${y}/${x}.png`,
            attr: 'Datenquelle : basemap.at (CC BY 4.0)', attrUrl: 'https://basemap.at/', licence: 'CC BY 4.0 (Open Government Data Österreich)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
            source: 'https://basemap.at/', sourceLabel: 'basemap.at'},
        // Catalogne : exemple d'adresse REST du « Base Map Service » de l'ICGC (…/topografic/MON3857NW/12/2079/1518.png = z/x/y)
        {key: 'icgc_topo', cat: 'libres_europe', label: 'Carte topographique de Catalogne (ICGC)', where: 'Catalogne', preview: [41.39, 2.17, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 18 || !inBox(x, y, z, CAT) ? '' : `https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts/topografic/MON3857NW/${z}/${x}/${y}.png`,
            attr: '© Institut Cartogràfic i Geològic de Catalunya (ICGC), CC BY 4.0 · hors de Catalogne : © OpenMapTiles © contributeurs OpenStreetMap (ODbL)',
            licence: 'CC BY 4.0 (ICGC, en Catalogne) ; hors de Catalogne : ODbL (OpenStreetMap)', licenceUrl: 'https://www.icgc.cat/en/Geoinformation-and-Maps/Base-Map-Service',
            source: 'https://www.icgc.cat/en/Geoinformation-and-Maps/Base-Map-Service', sourceLabel: 'icgc.cat — Base Map Service'},
        // Norvège : adresse du guide officiel « Innbygging av kart » de Kartverket (le service doit être remplacé vers janvier 2027)
        {key: 'kartverket_topo', cat: 'libres_no', label: 'Carte topographique de Norvège (Kartverket)', where: 'Norvège', preview: [59.91, 10.75, 11], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 18 || !inBox(x, y, z, NO) ? '' : `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/${z}/${y}/${x}.png`,
            attr: '© Kartverket (CC BY 4.0)', ...KARTVERKET},
        {key: 'kartverket_gris', cat: 'libres_no', label: 'Carte de Norvège en gris (Kartverket)', where: 'Norvège', preview: [59.91, 10.75, 11], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 18 || !inBox(x, y, z, NO) ? '' : `https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/${z}/${y}/${x}.png`,
            attr: '© Kartverket (CC BY 4.0)', ...KARTVERKET},
        // Espagne : même service que les autres fonds IGN España de l'app (WMTS, jeu de tuiles GoogleMapsCompatible)
        {key: 'ign_es_base', cat: 'ign_es', label: 'IGN Base — carte actuelle (Espagne, IGN)', where: 'Espagne', preview: [40.42, -3.70, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 19 || !inBox(x, y, z, ES) ? '' : `https://www.ign.es/wmts/ign-base?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=IGNBaseTodo&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/png`,
            attr: '© Instituto Geográfico Nacional de España — CC BY 4.0 ign.es', ...IGNES, source: 'https://www.ign.es/web/ign/portal/ide-api-google', sourceLabel: 'ign.es — services de cartes'},
        {key: 'ign_es_mtn', cat: 'ign_es', label: 'Carte topographique MTN actuelle (Espagne, IGN)', where: 'Espagne', preview: [40.42, -3.70, 11], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 18 || !inBox(x, y, z, ES) ? '' : `https://www.ign.es/wmts/mapa-raster?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=MTN&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`,
            attr: '© Instituto Geográfico Nacional de España — CC BY 4.0 ign.es', ...IGNES, source: 'https://www.ign.es/web/ign/portal/ide-api-google', sourceLabel: 'ign.es — services de cartes'},
        // États-Unis : services en cache de The National Map (même adresse « /MapServer/tile/z/y/x » que USGS Topo dans l'app)
        // (« USGSImageryTopo » n'existe plus dans la liste des services de The National Map, essayée le 2026-12-18 : remplacé par le relief ombré)
        {key: 'usgs_relief', cat: 'usgs', label: 'Relief ombré des États-Unis (USGS)', where: 'États-Unis', preview: [39.74, -104.99, 9], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 16 || !inBox(x, y, z, US) ? '' : `https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/${z}/${y}/${x}`,
            attr: 'USGS The National Map : 3D Elevation Program, GMTED2010 · domaine public', ...USGS},
        {key: 'usgs_hydro', cat: 'calques', label: 'Rivières et lacs des États-Unis (USGS, à superposer)', overlay: true, where: 'États-Unis', preview: [38.6, -90.2, 9], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z <= 16 && inBox(x, y, z, US), `https://basemap.nationalmap.gov/arcgis/rest/services/USGSHydroCached/MapServer/tile/${z}/${y}/${x}`),
            attr: 'USGS The National Map, National Hydrography Dataset · domaine public', ...USGS},
        // Japon : tuiles du GSI (地理院タイル一覧 et 地理院タイルについて) ; affichage en direct : la source citée suffit, sans demande
        {key: 'gsi_std', cat: 'libres_jp', label: 'Carte standard du Japon (GSI)', where: 'Japon', preview: [35.68, 139.76, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 5 || z > 18 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/std/${z}/${x}/${y}.png`,
            attr: '出典：国土地理院（地理院タイル） · Source : GSI Japon', ...GSI},
        {key: 'gsi_photo', cat: 'libres_jp', label: 'Photos aériennes récentes du Japon (GSI)', where: 'Japon', preview: [35.68, 139.76, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 9 || z > 18 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`,
            attr: '出典：国土地理院（地理院タイル、全国最新写真・全国ランドサットモザイク） · Source : GSI Japon', ...GSI},
        /* ───── 🌍 deuxième passage du 2026-12-18 ───── */
        // Pays-Bas : ResourceURL du GetCapabilities de PDOK (…/kadaster/brt-achtergrondkaart/wmts/v2_0/{couche}/EPSG:3857/{TileMatrix « 00 »…« 19 »}/{x}/{y}.png ; AccessConstraints : none)
        {key: 'pdok_brt', cat: 'libres_nl', label: 'Carte des Pays-Bas (BRT-Achtergrondkaart, PDOK)', where: 'Pays-Bas', preview: [52.37, 4.89, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/standaard/EPSG:3857/${p2(z)}/${x}/${y}.png`,
            attr: 'Kaartgegevens © Kadaster (CC BY 4.0) · PDOK', ...PDOK},
        {key: 'pdok_brt_grijs', cat: 'libres_nl', label: 'Carte des Pays-Bas en gris (PDOK)', where: 'Pays-Bas', preview: [52.37, 4.89, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/${p2(z)}/${x}/${y}.png`,
            attr: 'Kaartgegevens © Kadaster (CC BY 4.0) · PDOK', ...PDOK},
        {key: 'pdok_brt_pastel', cat: 'libres_nl', label: 'Carte des Pays-Bas en pastel (PDOK)', where: 'Pays-Bas', preview: [52.37, 4.89, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/pastel/EPSG:3857/${p2(z)}/${x}/${y}.png`,
            attr: 'Kaartgegevens © Kadaster (CC BY 4.0) · PDOK', ...PDOK},
        {key: 'pdok_brt_water', cat: 'libres_nl', label: 'Carte des Pays-Bas — l’eau en avant (PDOK)', where: 'Pays-Bas', preview: [52.37, 4.89, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/water/EPSG:3857/${p2(z)}/${x}/${y}.png`,
            attr: 'Kaartgegevens © Kadaster (CC BY 4.0) · PDOK', ...PDOK},
        {key: 'pdok_luchtfoto', cat: 'libres_nl', label: 'Photos aériennes actuelles des Pays-Bas (PDOK)', where: 'Pays-Bas', preview: [52.37, 4.89, 15], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_ortho25/EPSG:3857/${p2(z)}/${x}/${y}.jpeg`,
            attr: 'Luchtfoto © Beeldmateriaal Nederland (CC BY 4.0) · PDOK', ...PDOK, licence: 'CC BY 4.0 (Beeldmateriaal Nederland, open data des Pays-Bas)',
            licenceUrl: 'https://data.overheid.nl/en/dataset/54436-luchtfoto-beeldmateriaal-2024-25cm-rgb-open-data'},
        // Allemagne : basemap.de, jeu de tuiles GLOBAL_WEBMERCATOR (ResourceURL du GetCapabilities ; Fees : CC BY 4.0, AccessConstraints : aucune)
        {key: 'basemapde', cat: 'libres_de', label: 'basemap.de — carte de l’Allemagne (AdV / BKG)', where: 'Allemagne', preview: [52.52, 13.40, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 5 || z > 18 || !inBox(x, y, z, DE) ? '' : `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/${p2(z)}/${y}/${x}.png`,
            attr: () => `© GeoBasis-DE / BKG (${new Date().getFullYear()}) CC BY 4.0 · basemap.de`, ...BMDE},
        {key: 'basemapde_grau', cat: 'libres_de', label: 'basemap.de en gris (Allemagne)', where: 'Allemagne', preview: [52.52, 13.40, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 5 || z > 18 || !inBox(x, y, z, DE) ? '' : `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_grau/default/GLOBAL_WEBMERCATOR/${p2(z)}/${y}/${x}.png`,
            attr: () => `© GeoBasis-DE / BKG (${new Date().getFullYear()}) CC BY 4.0 · basemap.de`, ...BMDE},
        // Autriche : même service que « basemap.at » (couches bmaporthofoto30cm et bmapgelaende en jpeg, bmapoverlay en png, d'après son GetCapabilities)
        {key: 'basemap_at_ortho', cat: 'libres_europe', label: 'basemap.at — photos aériennes (Autriche)', where: 'Autriche', preview: [48.21, 16.37, 15], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 19 || !inBox(x, y, z, AT) ? '' : `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg`,
            attr: 'Datenquelle : basemap.at (CC BY 4.0)', attrUrl: 'https://basemap.at/', licence: 'CC BY 4.0 (Open Government Data Österreich)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
            source: 'https://basemap.at/', sourceLabel: 'basemap.at'},
        {key: 'basemap_at_relief', cat: 'libres_europe', label: 'basemap.at — relief en gris (Autriche)', where: 'Autriche', preview: [47.27, 11.39, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 17 || !inBox(x, y, z, AT) ? '' : `https://mapsneu.wien.gv.at/basemap/bmapgelaende/grau/google3857/${z}/${y}/${x}.jpeg`,
            attr: 'Datenquelle : basemap.at (CC BY 4.0)', attrUrl: 'https://basemap.at/', licence: 'CC BY 4.0 (Open Government Data Österreich)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
            source: 'https://basemap.at/', sourceLabel: 'basemap.at'},
        {key: 'basemap_at_noms', cat: 'calques', label: 'Noms et routes d’Autriche (basemap.at, à superposer)', overlay: true, where: 'Autriche', preview: [48.21, 16.37, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z <= 19 && inBox(x, y, z, AT), `https://mapsneu.wien.gv.at/basemap/bmapoverlay/normal/google3857/${z}/${y}/${x}.png`),
            attr: 'Datenquelle : basemap.at (CC BY 4.0)', attrUrl: 'https://basemap.at/', licence: 'CC BY 4.0 (Open Government Data Österreich)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
            source: 'https://basemap.at/', sourceLabel: 'basemap.at'},
        // Japon : couches du GSI d'après sa liste officielle (gsimaps : layers0.txt, layers1.txt ; 淡色地図 = carte pâle, 年代別の写真 = photos par époque),
        // servies par cyberjapandata.gsi.go.jp comme les autres tuiles du GSI (essayé : zooms 10 à 17 ; rien de net en dessous, 404 au-dessus)
        {key: 'gsi_pale', cat: 'libres_jp', label: 'Carte pâle du Japon (GSI)', where: 'Japon', preview: [35.68, 139.76, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 5 || z > 18 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/pale/${z}/${x}/${y}.png`,
            attr: '出典：国土地理院（地理院タイル、淡色地図） · Source : GSI Japon', ...GSI},
        {key: 'gsi_photo_1974', cat: 'libres_jp', label: 'Photos aériennes du Japon 1974-1978 (GSI)', where: 'Japon (zones photographiées)', preview: [35.68, 139.76, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 10 || z > 17 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/gazo1/${z}/${x}/${y}.jpg`,
            attr: '出典：国土地理院（空中写真 1974年～1978年） · Source : GSI Japon', ...GSI, ...GSI_OLD},
        {key: 'gsi_photo_1961', cat: 'libres_jp', label: 'Photos aériennes du Japon 1961-1969 (GSI)', where: 'Japon (zones photographiées)', preview: [35.68, 139.76, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 10 || z > 17 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/ort_old10/${z}/${x}/${y}.png`,
            attr: '出典：国土地理院（空中写真 1961年～1969年） · Source : GSI Japon', ...GSI, ...GSI_OLD},
        {key: 'gsi_photo_1945', cat: 'libres_jp', label: 'Photos aériennes du Japon 1945-1950 (GSI)', where: 'Japon (zones photographiées)', preview: [35.68, 139.76, 14], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 10 || z > 17 || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/ort_USA10/${z}/${x}/${y}.png`,
            attr: '出典：国土地理院（空中写真 1945年～1950年、米軍撮影） · Source : GSI Japon', ...GSI, ...GSI_OLD},
        // NASA GIBS : ResourceURL du GetCapabilities EPSG:3857 (sans date pour les couches fixes ; Black Marble : date 2016-01-01, la seule)
        {key: 'nasa_citylights', cat: 'nasa', label: 'La Terre la nuit — lumières des villes 2012 (NASA)', where: 'Monde (zoom 8 au plus)', preview: [48, 5, 4], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 8 ? '' : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`,
            attr: 'Imagerie NASA (VIIRS, lumières des villes 2012) — services GIBS de la NASA (ESDIS) · domaine public', attrUrl: 'https://www.earthdata.nasa.gov/gibs',
            licence: 'Domaine public (données de la NASA, sans restriction d’usage ; citation demandée)', licenceUrl: 'https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md#data-use-guidance-and-acknowledgements',
            source: 'https://github.com/nasa-gibs/gibs-web-examples', sourceLabel: 'NASA GIBS — exemples officiels'},
        {key: 'nasa_blackmarble', cat: 'nasa', label: 'Black Marble — la Terre la nuit 2016 (NASA)', where: 'Monde (zoom 8 au plus)', preview: [48, 5, 4], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 8 ? '' : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`,
            attr: 'Imagerie NASA Black Marble (VIIRS, 2016) — services GIBS de la NASA (ESDIS) · domaine public', attrUrl: 'https://www.earthdata.nasa.gov/gibs',
            licence: 'Domaine public (données de la NASA, sans restriction d’usage ; citation demandée)', licenceUrl: 'https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md#data-use-guidance-and-acknowledgements',
            source: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml', sourceLabel: 'NASA GIBS — GetCapabilities EPSG:3857'},
        {key: 'nasa_bluemarble_ng', cat: 'nasa', label: 'Blue Marble — couleurs naturelles (NASA)', where: 'Monde (zoom 8 au plus)', preview: [46, 2, 4], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 8 ? '' : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`,
            attr: 'Imagerie NASA Blue Marble Next Generation — services GIBS de la NASA (ESDIS) · domaine public', attrUrl: 'https://www.earthdata.nasa.gov/gibs',
            licence: 'Domaine public (données de la NASA, sans restriction d’usage ; citation demandée)', licenceUrl: 'https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md#data-use-guidance-and-acknowledgements',
            source: 'https://github.com/nasa-gibs/gibs-web-examples', sourceLabel: 'NASA GIBS — exemples officiels'},
        // Mers d'Europe : WMS d'EMODnet Bathymetry, comme l'exemple GetMap de sa documentation (emodnet:mean_multicolour, EPSG:3857)
        {key: 'emodnet_bathy', cat: 'calques', label: 'Profondeur des mers d’Europe (EMODnet, à superposer)', overlay: true, where: 'Mers et océans autour de l’Europe', preview: [43, 5, 6], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z <= 14 && inBox(x, y, z, EMOD), `https://ows.emodnet-bathymetry.eu/wms?service=WMS&request=GetMap&version=1.1.1&layers=emodnet:mean_multicolour&styles=&format=image/png&transparent=true&width=256&height=256&srs=EPSG:3857&bbox=${bbox3857(z, x, y)}`),
            attr: 'EMODnet Bathymetry Consortium — EMODnet Digital Bathymetry (DTM) · CC BY 4.0 · pas pour la navigation', attrUrl: 'https://emodnet.ec.europa.eu/en/bathymetry',
            licence: 'CC BY 4.0 (EMODnet, Union européenne)', licenceUrl: 'https://emodnet.ec.europa.eu/en/terms-use-emodnet-online-services-data-and-data-products',
            source: 'https://github.com/EMODnet/Web-Service-Documentation', sourceLabel: 'EMODnet — documentation des services web'},
        /* ───── essayés le 2026-12-18 (GetCapabilities lu : EPSG:3857, nom exact de la couche, AccessConstraints/Fees ; une tuile demandée) ───── */
        // Suisse : « Voyage dans le temps » de swisstopo (ch.swisstopo.zeitreihen, dates 1844-2021 dans le GetCapabilities) et relief ombré swissALTI3D
        {key: 'swisstopo_1900', cat: 'libres_ch', label: 'Carte de la Suisse vers 1900 (swisstopo, voyage dans le temps)', where: 'Suisse', preview: [46.95, 7.45, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 18 || !inBox(x, y, z, CH) ? '' : `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.zeitreihen/default/19001231/3857/${z}/${x}/${y}.png`,
            attr: '© swisstopo', ...SWISS},
        {key: 'swisstopo_1950', cat: 'libres_ch', label: 'Carte de la Suisse vers 1950 (swisstopo, voyage dans le temps)', where: 'Suisse', preview: [46.95, 7.45, 12], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 18 || !inBox(x, y, z, CH) ? '' : `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.zeitreihen/default/19501231/3857/${z}/${x}/${y}.png`,
            attr: '© swisstopo', ...SWISS},
        {key: 'swisstopo_relief', cat: 'calques', label: 'Relief ombré de la Suisse (swisstopo, à superposer)', overlay: true, where: 'Suisse', preview: [46.6, 8.0, 10], read: '2026-12-18', tested: true,
            url: (z, x, y) => ov(z <= 18 && inBox(x, y, z, CH), `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissalti3d-reliefschattierung/default/current/3857/${z}/${x}/${y}.png`),
            attr: '© swisstopo', ...SWISS},
        // Espagne : photos aériennes anciennes de l'IGN (WMS pnoa-historico ; AccessConstraints « CC BY 4.0 scne.es », Fees « No se aplican condiciones »)
        {key: 'ign_es_1956', cat: 'ign_es', label: 'Photos aériennes 1956-1957, « vol américain » (Espagne, IGN)', where: 'Espagne', preview: [40.42, -3.70, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, ES) ? '' : wms13('https://www.ign.es/wms/pnoa-historico', 'AMS_1956-1957', 'image/jpeg', z, x, y),
            attr: 'PNOA histórico (vuelo americano serie B, 1956-1957) cedido por © Instituto Geográfico Nacional de España — CC BY 4.0', ...IGNES,
            source: 'https://www.ign.es/wms/pnoa-historico?request=GetCapabilities&service=WMS', sourceLabel: 'IGN — GetCapabilities du WMS pnoa-historico'},
        {key: 'ign_es_1973', cat: 'ign_es', label: 'Photos aériennes 1973-1986, vol interministériel (Espagne, IGN)', where: 'Espagne', preview: [40.42, -3.70, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, ES) ? '' : wms13('https://www.ign.es/wms/pnoa-historico', 'Interministerial_1973-1986', 'image/jpeg', z, x, y),
            attr: 'PNOA histórico (vuelo interministerial 1973-1986) cedido por © Instituto Geográfico Nacional de España — CC BY 4.0', ...IGNES,
            source: 'https://www.ign.es/wms/pnoa-historico?request=GetCapabilities&service=WMS', sourceLabel: 'IGN — GetCapabilities du WMS pnoa-historico'},
        {key: 'ign_es_1981', cat: 'ign_es', label: 'Photos aériennes 1981-1986, vol national (Espagne, IGN)', where: 'Espagne', preview: [40.42, -3.70, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, ES) ? '' : wms13('https://www.ign.es/wms/pnoa-historico', 'Nacional_1981-1986', 'image/jpeg', z, x, y),
            attr: 'PNOA histórico (vuelo nacional 1981-1986) cedido por © Instituto Geográfico Nacional de España — CC BY 4.0', ...IGNES,
            source: 'https://www.ign.es/wms/pnoa-historico?request=GetCapabilities&service=WMS', sourceLabel: 'IGN — GetCapabilities du WMS pnoa-historico'},
        // Andalousie : WMS de l'IECA (Fees : CC BY 4.0 « incluso con finalidad comercial citando la autoría »)
        {key: 'anda_1956', cat: 'ign_es', label: 'Andalousie — photos aériennes 1956-1957 (IECA)', where: 'Andalousie', preview: [37.39, -5.99, 13], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 7 || z > 18 || !inBox(x, y, z, ANDA) ? '' : wms13('https://www.ideandalucia.es/wms/ortofoto_1956-1957', 'ortofotografia_1956-1957_pancromatico', 'image/jpeg', z, x, y),
            attr: 'Ortofotografía de Andalucía 1956-1957 © Instituto de Estadística y Cartografía de Andalucía (IECA), Junta de Andalucía — CC BY 4.0', attrUrl: 'https://www.juntadeandalucia.es/institutodeestadisticaycartografia/',
            licence: 'CC BY 4.0 (IECA, Junta de Andalucía)', licenceUrl: 'https://www.juntadeandalucia.es/institutodeestadisticaycartografia/ieagen/avisoLegal/index.htm',
            source: 'https://www.ideandalucia.es/wms/ortofoto_1956-1957?request=GetCapabilities&service=WMS', sourceLabel: 'IDEAndalucía — GetCapabilities du WMS'},
        // Monde et thèmes : géologie (Macrostrat), occupation du sol (CORINE, Agence européenne de l'environnement), Afrique vue du ciel (Digital Earth Africa)
        {key: 'macrostrat', cat: 'libres_monde', label: 'Carte géologique du monde (Macrostrat)', where: 'Monde (détail variable selon les pays)', preview: [45.75, 4.85, 6], read: '2026-12-18', tested: true,
            url: (z, x, y) => z > 16 ? '' : `https://tiles.macrostrat.org/carto/${z}/${x}/${y}.png`,
            attr: '© Macrostrat (CC BY 4.0) et les auteurs des cartes géologiques sources', attrUrl: 'https://macrostrat.org/api/v2/defs/sources',
            licence: 'CC BY 4.0 (Macrostrat, en citant aussi les cartes sources)', licenceUrl: 'https://tiles.macrostrat.org/#terms',
            source: 'https://tiles.macrostrat.org/', sourceLabel: 'tiles.macrostrat.org — couche « carto »'},
        {key: 'corine_2018', cat: 'libres_monde', label: 'Occupation du sol en Europe 2018 (CORINE Land Cover)', where: 'Europe', preview: [45.75, 4.85, 9], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 4 || z > 16 || !inBox(x, y, z, EUR) ? '' : wms13('https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC2018_WM/MapServer/WMSServer', '12,13', 'image/png', z, x, y),
            attr: '© Union européenne, Copernicus Land Monitoring Service, Agence européenne pour l’environnement (EEA) — CORINE Land Cover 2018', attrUrl: 'https://land.copernicus.eu/en/products/corine-land-cover',
            licence: 'Données Copernicus : accès libre et gratuit, même commercial, en citant la source (EEA)', licenceUrl: 'https://land.copernicus.eu/en/data-policy',
            source: 'https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC2018_WM/MapServer/WMSServer?request=GetCapabilities&service=WMS', sourceLabel: 'EEA — GetCapabilities CLC2018 (Web Mercator)'},
        {key: 'corine_1990', cat: 'libres_monde', label: 'Occupation du sol en Europe 1990 (CORINE Land Cover)', where: 'Europe (pays relevés en 1990)', preview: [45.75, 4.85, 9], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 4 || z > 16 || !inBox(x, y, z, EUR) ? '' : wms13('https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC1990_WM/MapServer/WMSServer', 'Corine_Land_Cover_1990_raster17001,Corine_Land_Cover_1990_vector1555', 'image/png', z, x, y),
            attr: '© Union européenne, Copernicus Land Monitoring Service, Agence européenne pour l’environnement (EEA) — CORINE Land Cover 1990', attrUrl: 'https://land.copernicus.eu/en/products/corine-land-cover',
            licence: 'Données Copernicus : accès libre et gratuit, même commercial, en citant la source (EEA)', licenceUrl: 'https://land.copernicus.eu/en/data-policy',
            source: 'https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC1990_WM/MapServer/WMSServer?request=GetCapabilities&service=WMS', sourceLabel: 'EEA — GetCapabilities CLC1990 (Web Mercator)'},
        {key: 'dea_geomad', cat: 'libres_monde', label: 'L’Afrique vue du ciel (Digital Earth Africa, Sentinel-2)', where: 'Afrique', preview: [-1.29, 36.82, 9], read: '2026-12-18', tested: true,
            url: (z, x, y) => z < 4 || z > 16 || !inBox(x, y, z, AFR) ? '' : wms13('https://ows.digitalearth.africa/wms', 'gm_s2_annual', 'image/png', z, x, y, 'simple_rgb'),
            attr: '© Digital Earth Africa (CC BY 4.0) — contient des données Copernicus Sentinel-2', attrUrl: 'https://www.digitalearthafrica.org/',
            licence: 'CC BY 4.0 (Digital Earth Africa, GeoMAD)', licenceUrl: 'https://registry.opendata.aws/deafrica-geomad/',
            source: 'https://ows.digitalearth.africa/wms?request=GetCapabilities&service=WMS&version=1.3.0', sourceLabel: 'Digital Earth Africa — GetCapabilities (gm_s2_annual)'},
    ];
    /* ───── 🌍 troisième passage du 2026-12-18 : pour chaque service, GetCapabilities lu (EPSG:3857, nom exact de la couche,
       AccessConstraints/Fees), licence lue (fiche du service, data.gouv.fr, hri.fi…), puis une vraie tuile demandée ; « re » : l'adresse
       qui reconnaît la source pour l'attribution écrite sur la carte ───── */
    const D3 = '2026-12-18';
    // une année de photos IGN : un endroit photographié cette année-là, pour l'aperçu
    const ORTHO_YEAR_PREVIEW = {2000: [48.85, 2.35, 12], 2001: [48.11, -1.68, 12], 2002: [43.6, 1.44, 12], 2003: [48.85, 2.35, 12], 2004: [44.84, -0.58, 12], 2005: [49.18, -0.37, 12], 2006: [43.6, 1.44, 12], 2007: [48.58, 7.75, 12], 2008: [48.85, 2.35, 12], 2009: [44.84, -0.58, 12], 2010: [43.6, 1.44, 12], 2011: [48.85, 2.35, 12], 2012: [44.84, -0.58, 12], 2013: [43.6, 1.44, 12], 2014: [48.85, 2.35, 12], 2015: [44.84, -0.58, 12], 2016: [43.6, 1.44, 12], 2017: [48.85, 2.35, 12], 2018: [48.85, 2.35, 12], 2019: [43.6, 1.44, 12], 2020: [45.76, 4.84, 12], 2021: [48.85, 2.35, 12], 2022: [43.6, 1.44, 12], 2023: [45.76, 4.84, 12], 2024: [48.85, 2.35, 12]};
    const add = (cat, key, label, where, preview, url, lic, extra = {}) => FONDS.push({key, cat, label, where, preview, read: D3, tested: true, url, ...lic, ...extra});
    const rx = s => new RegExp(s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
    /** une image WMS 1.1.1 (SRS=) de 256 px en EPSG:3857, comme le demande le GetCapabilities de la Bavière */
    const wms11 = (base, layers, fmt, z, x, y) => `${base}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=${layers}&STYLES=&SRS=EPSG:3857&BBOX=${bbox3857(z, x, y)}&WIDTH=256&HEIGHT=256&FORMAT=${fmt}`;
    /** une image d'un service ArcGIS (« export » d'un MapServer, « exportImage » d'un ImageServer) en EPSG:3857 */
    const agsImg = (base, op, fmt, z, x, y) => `${base}/${op}?bbox=${bbox3857(z, x, y)}&bboxSR=3857&imageSR=3857&size=256,256&format=${fmt}&f=image`;
    const GEOPF_CAPS = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetCapabilities';
    /** l'IGN : toutes ses données sont sous Licence Ouverte 2.0 depuis 2021 (le service ne demande ni clé ni compte : Fees « none ») */
    const IGNL = (what, extra = {}) => ({attr: `© IGN — Géoplateforme, ${what} · Licence Ouverte 2.0`, attrUrl: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/', ...LO, source: GEOPF_CAPS, sourceLabel: 'Géoplateforme — GetCapabilities WMTS (couche lue le 2026-12-18)', ...extra});
    /** une couche IGN : vide (couche à superposer) ou fond de secours hors de sa zone et de ses zooms */
    const ignLayer = (layer, style, tms, fmt, zmin, zmax, box, overlay) => (z, x, y) => { const ok = z >= zmin && z <= zmax && (!box || (Array.isArray(box[0]) ? box.some(b => inBox(x, y, z, b)) : inBox(x, y, z, box))); return overlay ? ov(ok, geopf(layer, style, tms, fmt, z, x, y)) : (ok ? geopf(layer, style, tms, fmt, z, x, y) : ''); };
    const ign = (cat, key, label, where, preview, [layer, style, tms, fmt, zmin, zmax, box], what, extra = {}) =>
        add(cat, key, label, where, preview, ignLayer(layer, style, tms, fmt, zmin, zmax, box, !!extra.overlay), IGNL(what), {re: new RegExp(`LAYER=${layer.replace(/[.]/g, '\\.')}&`), ...extra});
    // zones (le centre de la tuile doit y être)
    const BER = [13.04, 52.33, 13.8, 52.69], SN = [11.85, 50.15, 15.05, 51.7], BY = [8.97, 47.27, 13.84, 50.57], NRW = [5.85, 50.32, 9.47, 52.54], RUHR = [6.4, 51.2, 7.9, 51.75];
    const ZH = [8.35, 47.15, 8.99, 47.7], QC = [-80, 44.9, -57, 63], UY = [-58.5, -35.1, -53, -30], UK = [-8.7, 49.8, 1.9, 60.9], HEL = [24.78, 60.1, 25.27, 60.3];
    const BRU = [4.24, 50.76, 4.49, 50.92], STMK = [13.5, 46.6, 16.2, 47.85], WIEN = [16.18, 48.11, 16.58, 48.33], DC = [-77.12, 38.79, -76.91, 38.995], AUS = [112, -44, 154, -9];
    const LYON = [4.65, 45.55, 5.1, 45.95], V84 = [4.6, 43.65, 5.8, 44.45], RENNES = [-1.99, 47.92, -1.37, 48.33], BZH = [-5.2, 47.2, -1, 48.95], CALV = [-1.2, 48.75, 0.45, 49.45];
    // France et outre-mer (large, pour que les tuiles du bord, aux petits zooms, aient leur centre dedans)
    const FR_OM = [[-8.5, 39.5, 12.5, 53], [-64.5, 12.5, -58, 19], [-57.5, 0, -49, 9], [52.5, -24.5, 58.5, -18], [43, -15, 47.5, -10.5], [-59, 44.5, -53.5, 49]];
    const GUY = [-54.7, 2, -51.5, 6], PARIS1906 = [1.6, 48.5, 3, 49.2], VIRVEE = [-0.49, 44.9, -0.35, 45.0], NOAA_US = [-180, 13, -60, 72];

    // ── France : Géoplateforme de l'IGN (couches et jeux de tuiles d'après son GetCapabilities ; licence : Licence Ouverte 2.0)
    ign('libres_fr', 'ign_ortho_1980', 'Photos aériennes 1980-1995 (IGN)', 'France (départements déjà numérisés)', [47.2, -1.55, 13], ['ORTHOIMAGERY.ORTHOPHOTOS.1980-1995', 'BDORTHOHISTORIQUE', 'PM_3_18', 'image/png', 3, 18], 'BD ORTHO® Historique 1980-1995');
    ign('libres_fr', 'ign_ortho_2021', 'Photos aériennes 2021-2023 (IGN)', 'France et outre-mer', [48.85, 2.35, 13], ['ORTHOIMAGERY.ORTHOPHOTOS2021-2023', 'normal', 'PM_6_19', 'image/jpeg', 6, 19], 'BD ORTHO® 2021-2023');
    // une année de photos à la fois (2000 → 2024) : seuls les départements photographiés cette année-là
    [[2000, 'PM_6_18'], [2001, 'PM_6_18'], [2002, 'PM_6_18'], [2003, 'PM_6_18'], [2004, 'PM_6_18'], [2005, 'PM_6_18'], [2006, 'PM_6_18'], [2007, 'PM_6_18'], [2008, 'PM_6_18'], [2009, 'PM_6_18'], [2010, 'PM_6_18'], [2011, 'PM_6_18'], [2012, 'PM_6_18'],
        [2013, 'PM_0_18'], [2014, 'PM_0_18'], [2015, 'PM_0_18'], [2016, 'PM_0_18'], [2017, 'PM_0_18'], [2018, 'PM_0_18'], [2019, 'PM_6_18'], [2020, 'PM_6_19'], [2021, 'PM_6_19'], [2022, 'PM_6_19'], [2023, 'PM_6_19'], [2024, 'PM_6_19']]
        .forEach(([yr, tms]) => ign('libres_fr', `ign_ortho_y${yr}`, `Photos aériennes de ${yr} (IGN, une seule année)`, 'France (départements photographiés cette année-là)', ORTHO_YEAR_PREVIEW[yr] || [48.85, 2.35, 12],
            [`ORTHOIMAGERY.ORTHOPHOTOS${yr}`, 'normal', tms, 'image/jpeg', +tms.split('_')[1], +tms.split('_')[2]], `BD ORTHO® ${yr}`));
    ign('libres_fr', 'ign_coast2000', 'Photos aériennes du littoral en 2000 (IGN, Ortholittorale)', 'Côtes de la Manche, de la mer du Nord et de l’Atlantique', [46.16, -1.15, 13], ['ORTHOIMAGERY.ORTHOPHOTOS.COAST2000', 'normal', 'PM_6_18', 'image/png', 6, 18], 'Ortholittorale 2000');
    ign('libres_fr', 'ign_scanreg', 'Carte régionale au 1:250 000 (IGN, SCAN Régional)', 'France', [45.75, 4.85, 10], ['IGNF_CARTES_SCAN-REGIONAL', 'SCANREG', 'PM_0_12', 'image/jpeg', 0, 12], 'SCAN Régional®');
    ign('libres_fr', 'ign_scan1000', 'Carte de France au 1:1 000 000 (IGN, SCAN 1000)', 'France', [48.8, 2.3, 8], ['IGNF_CARTES_SCAN-1000', 'SCAN1000', 'PM_0_10', 'image/jpeg', 0, 10], 'SCAN 1000®');
    ign('libres_fr', 'ign_altitudes', 'Altitudes en couleurs (IGN, BD ALTI)', 'France et outre-mer', [45.9, 6.9, 10], ['ELEVATION.SLOPES', 'normal', 'PM_6_14', 'image/jpeg', 6, 14], 'BD ALTI® (altitudes en couleurs)');
    ign('libres_fr', 'ign_paris1906', 'Carte des environs de Paris en 1906 (IGN, type 1900)', 'Paris et ses environs', [48.86, 2.34, 13], ['GEOGRAPHICALGRIDSYSTEMS.1900TYPEMAPS', 'normal', 'PM_10_15', 'image/jpeg', 10, 15, PARIS1906], 'carte des environs de Paris, 1906');
    ign('libres_fr', 'ign_bonne_guyane', 'Carte de la Guyane par Bonne (1780, IGN)', 'Guyane', [4.9, -52.3, 8], ['GEOGRAPHICALGRIDSYSTEMS.BONNE', 'normal', 'PM_0_10', 'image/jpeg', 0, 10, GUY], 'carte de la Guyane de Rigobert Bonne, 1780');
    // couches à superposer
    ign('calques', 'ign_crue1910', 'Crue de la Seine de 1910 — plus hautes eaux (IGN, à superposer)', 'Bassin de la Seine', [48.85, 2.35, 12], ['NATURALRISKZONES.1910FLOODEDWATERSHEDS', 'normal', 'PM_6_16', 'image/png', 6, 16], 'plus hautes eaux connues, crue de 1910 (DRIEAT)', {overlay: true});
    ign('calques', 'ign_histolitt', 'Trait de côte Histolitt (IGN-SHOM, à superposer)', 'Côtes de France et d’outre-mer', [47.3, -2.5, 11], ['ELEVATION.LEVEL0', 'normal', 'PM_6_18', 'image/png', 6, 18], 'trait de côte Histolitt® (IGN-SHOM)', {overlay: true});
    ign('calques', 'ign_noms', 'Noms de lieux seuls (IGN, à superposer)', 'France et outre-mer', [45.75, 4.85, 14], ['GEOGRAPHICALNAMES.NAMES', 'normal', 'PM_6_18', 'image/png', 6, 18], 'toponymes (BD TOPO®)', {overlay: true});
    ign('calques', 'ign_rail', 'Voies ferrées seules (IGN, à superposer)', 'France et outre-mer', [45.75, 4.85, 11], ['TRANSPORTNETWORKS.RAILWAYS', 'normal', 'PM_6_18', 'image/png', 6, 18], 'voies ferrées (BD TOPO®)', {overlay: true});
    ign('calques', 'ign_cadastre_2008', 'Plan cadastral de 2008-2013 (IGN, à superposer)', 'France', [45.76, 4.84, 16], ['CADASTRALPARCELS.HISTO.2008-2013.PARCELS', 'bdparcellaire', 'PM_0_20', 'image/png', 13, 20], 'BD PARCELLAIRE® 2008-2013 (DGFiP)', {overlay: true});
    ign('calques', 'ign_em_occ3', 'Occupation du sol vers 1850 (IGN, BD CARTO État-major, à superposer)', 'France métropolitaine', [48.4, 2.7, 11], ['BDCARTO_ETAT-MAJOR.NIVEAU3', 'normal', 'PM_6_16', 'image/png', 6, 16], 'BD CARTO® État-major (niveau 3)', {overlay: true});
    ign('calques', 'ign_em_occ4', 'Occupation du sol vers 1850, détaillée (IGN, BD CARTO État-major, à superposer)', 'France métropolitaine', [48.4, 2.7, 12], ['BDCARTO_ETAT-MAJOR.NIVEAU4', 'normal', 'PM_6_16', 'image/png', 6, 16], 'BD CARTO® État-major (niveau 4)', {overlay: true});
    ign('calques', 'ign_foret_v1', 'Forêts 1987-2004 (IGN, BD Forêt v1, à superposer)', 'France métropolitaine', [48.4, 2.7, 12], ['LANDCOVER.FORESTINVENTORY.V1', 'normal', 'PM_6_16', 'image/png', 6, 16], 'BD Forêt® version 1', {overlay: true});
    ign('calques', 'ign_foret_v2', 'Forêts 2007-2018 (IGN, BD Forêt v2, à superposer)', 'France métropolitaine', [48.4, 2.7, 12], ['LANDCOVER.FORESTINVENTORY.V2', 'normal', 'PM_6_16', 'image/png', 6, 16], 'BD Forêt® version 2', {overlay: true});
    ign('calques', 'insee_avant1945', 'Part des logements construits avant 1945 (INSEE, à superposer)', 'France métropolitaine', [45.76, 4.84, 12], ['INSEE.FILOSOFI.PART.LOGEMENTS.AVANT.1945.SECRET', 'INSEE', 'PM_6_16', 'image/png', 6, 16], 'carreaux Filosofi de l’INSEE', {overlay: true});
    for (let yr = 2017; yr <= 2026; yr++) ign('calques', `ign_communes_${yr}`, `Limites des communes en ${yr} (IGN, à superposer)`, 'France et outre-mer', [48.1, -1.68, 11], [`ADMINEXPRESS-COG.${yr}`, yr <= 2021 ? 'ADMINEXPRESS-COG' : 'normal', 'PM_6_16', 'image/png', 6, 16, FR_OM], `ADMIN EXPRESS COG ${yr}`, {overlay: true});
    // Grande Guerre (cartes de l'IGN, anciennement EduGéo)
    [['ign_front1914', 'GEOGRAPHICALGRIDSYSTEMS.1914_11_15_ARRAS_VERDUN_BELFORT_fronts_600K', 'PM_6_10', 'Front du 15 novembre 1914, d’Arras à Belfort (IGN)', [49.3, 4.5, 8], [0.87, 47.34, 8.89, 51.29]],
        ['ign_verdun_fronts', 'GEOGRAPHICALGRIDSYSTEMS.VERDUN_ENVIRONS_fronts_50K_21-26fevr1916', 'PM_6_14', 'Verdun : fronts français du 21 au 26 février 1916 (IGN)', [49.22, 5.35, 12], [4.98, 49.08, 5.65, 49.38]],
        ['ign_verdun_offensives', 'GEOGRAPHICALGRIDSYSTEMS.VERDUN_ENVIRONS_NORD_fronts_offensves_50K', 'PM_6_14', 'Verdun : offensives de février 1916 à août 1917 (IGN)', [49.22, 5.35, 12], [4.99, 49.08, 5.66, 49.42]],
        ['ign_verdun_voies', 'GEOGRAPHICALGRIDSYSTEMS.VERDUN_ENVIRONS_SUD_NORD_com_group_80K', 'PM_6_13', 'Verdun : voies de communication en novembre 1916 (IGN)', [49.2, 5.4, 11], [4.79, 48.94, 6, 49.52]],
        ['ign_verdun_nord_fronts', 'GEOGRAPHICALGRIDSYSTEMS.EDUGEO.VERDUN_NORD_fronts_francais_20K', 'PM_6_16', 'Verdun nord : fronts français en février 1916 (IGN)', [49.24, 5.43, 13], [5.29, 49.16, 5.59, 49.31]],
        ['ign_verdun_nord_defense', 'GEOGRAPHICALGRIDSYSTEMS.EDUGEO.VERDUN_NORD_organisations_defensives_20K', 'PM_6_16', 'Verdun nord : organisations défensives en février 1916 (IGN)', [49.24, 5.43, 13], [5.28, 49.16, 5.59, 49.31]],
        ['ign_meuse_1916', 'GEOGRAPHICALGRIDSYSTEMS.EDUGEO.Positions_20K_avr1916', 'PM_6_16', 'Organisation défensive sur la Meuse en avril 1916 (IGN)', [49.2, 5.35, 13], [5.11, 49.13, 5.59, 49.28]],
        ['ign_douaumont_1916', 'GEOGRAPHICALGRIDSYSTEMS.EDUGEO.Douaumont1916', 'PM_6_17', 'Douaumont et ses environs en avril 1916 (IGN)', [49.2, 5.44, 14], [5.38, 49.15, 5.5, 49.24]],
        ['ign_mort_homme_1916', 'GEOGRAPHICALGRIDSYSTEMS.EDUGEO.Le-Mort-Homme-et-ses-environs-avril-1916', 'PM_6_17', 'Le Mort-Homme et ses environs en avril 1916 (IGN)', [49.23, 5.26, 14], [5.2, 49.19, 5.32, 49.27]],
        ['ign_fort_douaumont', 'GEOGRAPHICALGRIDSYSTEMS.DOUAUMONT_FORT_positions_5K_18mai1916', 'PM_6_17', 'Fort de Douaumont le 18 mai 1916 (IGN)', [49.215, 5.44, 16], [5.42, 49.2, 5.46, 49.23]]]
        .forEach(([key, layer, tms, label, preview, box]) => ign('libres_fr_villes', key, label, 'Verdun et le front de 1914-1918', preview, [layer, 'normal', tms, 'image/png', 6, +tms.split('_')[2], box], 'carte de la Grande Guerre (anciennement EduGéo)'));
    // cartes et photos anciennes de villes (EduGéo de l'IGN) : C = carte, P = photo ; emprise lue dans le GetCapabilities
    [
        'C|AJACCIO1976|Ajaccio|1976|8.507,41.6654,9.13252,42.0381|16',
        'C|BELFORT-MONTBELLIARD1973|Belfort-Montbéliard|1973|6.50535,47.3676,7.25597,47.8735|16',
        'C|BERRY-SUD1952|Berry (sud)|1952|1.00082,46.168,1.75144,46.6854|16',
        'C|BETHUNE1956|Béthune|1956|2.37696,50.17,3.37778,50.6484|16',
        'C|BIARRITZ1979|Biarritz|1979|-1.87654,43.1433,-1.25103,43.6885|16',
        'C|BOURG-ST-MAURICE1974|Bourg-Saint-Maurice|1974|6.50535,45.3827,7.13087,45.7331|16',
        'C|CAEN1969|Caen|1969|-0.875721,49.035,-0.125103,49.4434|16',
        'C|CAP-DAGDE1971|Cap d’Agde|1971|3.00247,43.1433,3.62799,43.5073|16',
        'C|CLERMONT-FERRAND1966|Clermont-Ferrand|1966|2.75227,45.6457,3.37778,45.9944|16',
        'C|CREIL-SUD-PICARDIE1979|Creil (sud de la Picardie)|1979|2.25185,49.035,3.12757,49.6058|16',
        'C|DIJON1962|Dijon|1962|4.75391,46.9422,5.37943,47.5368|16',
        'C|GRENOBLE1965|Grenoble|1965|5.50453,44.9416,6.13005,45.3827|16',
        'C|GRENOBLE1976|Grenoble|1976|5.50453,45.0301,6.25515,45.4705|16',
        'C|GRENOBLE1991|Grenoble|1991|5.50453,44.9416,6.13005,45.3827|16',
        'C|GUADELOUPE1955|Guadeloupe|1955|-61.6758,16.1695,-61.3005,16.6495|16',
        'C|GUYANE1958|Guyane|1958|-54.4198,5.12238,-53.419,5.99398|16',
        'C|LA-REUNION1980|La Réunion|1980|55.0453,-21.4954,55.6708,-20.6783|16',
        'C|LA-ROCHELLE-ROCHEFORT1959|La Rochelle-Rochefort|1959|-1.37613,45.7331,-0.750618,46.4273|16',
        'C|LE-HAVRE1975|Le Havre|1975|-0.125103,49.2805,0.500412,49.6868|16',
        'C|LE-HAVRE1979|Le Havre|1979|-0.125103,49.2805,0.625515,49.6868|16',
        'C|LIMOGES1966|Limoges|1966|1.00082,45.6457,1.50124,45.9944|16',
        'C|LYON1947|Lyon|1947|4.50371,45.4705,5.37943,46.0813|16',
        'C|LYON1980|Lyon|1980|4.62881,45.4705,5.12922,45.9944|16',
        'C|LYON1985|Lyon|1985|4.62881,45.5582,5.12922,45.9944|16',
        'C|MARNE-LA-VALLEE1966|Marne-la-Vallée|1966|2.37696,48.7059,3.12757,49.035|16',
        'C|MARNE-LA-VALLEE1978|Marne-la-Vallée|1978|2.37696,48.7059,2.75227,49.035|16',
        'C|MARNE-LA-VALLEE1987|Marne-la-Vallée|1987|2.37696,48.7059,3.12757,49.035|16',
        'C|MARSEILLE-MARTIGUES1947|Marseille-Martigues|1947|4.50371,43.052,5.62963,43.6885|16',
        'C|MARSEILLE-MARTIGUES1980|Marseille-Martigues|1980|5.00412,43.052,5.62963,43.5073|16',
        'C|MARSEILLE-MARTIGUES1986|Marseille-Martigues|1986|4.87902,43.052,5.62963,43.6885|16',
        'C|METZ-NANCY1983|Metz-Nancy|1983|5.75474,48.4576,6.50535,49.362|16',
        'C|NANTES1972|Nantes|1972|-2.50206,47.0276,-1.25103,47.4522|16',
        'C|PARIS1964|Paris|1964|2.00165,48.7884,2.50206,49.117|16',
        'C|PARIS1979|Paris|1979|2.00165,48.7059,2.62716,49.035|16',
        'C|REIMS1974|Reims|1974|3.75309,49.035,4.50371,49.4434|16',
        'C|ROISSY1973|Roissy|1973|2.25185,48.8707,2.75227,49.117|16',
        'C|ROISSY1978|Roissy|1978|2.25185,48.8707,2.75227,49.2805|16',
        'C|STRASBOURG1956|Strasbourg|1956|7.25597,48.2081,8.13169,48.7884|16',
        'C|STRASBOURG1978|Strasbourg|1978|7.25597,48.1246,8.00659,48.8707|16',
        'C|TOULON-HYERES1976|Toulon-Hyères|1976|5.62963,42.8689,6.38025,43.2345|16',
        'C|TOULOUSE1948|Toulouse|1948|1.12593,43.4165,1.75144,43.7789|16',
        'C|VANNES-GOLFE-DU-MORBIHAN1960|Vannes (golfe du Morbihan)|1960|-3.37778,47.3676,-2.50206,47.8735|16',
        'C|VANNES-GOLFE-DU-MORBIHAN1971|Vannes (golfe du Morbihan)|1971|-3.37778,47.3676,-2.50206,47.8735|16',
        'C|VERSAILLES1979|Versailles|1979|1.87654,48.5405,2.50206,49.035|16',
        'P|AJACCIO1975|Ajaccio|1975|8.65713,41.8334,8.98239,42.0846|16',
        'P|AJACCIO1990|Ajaccio|1990|8.64462,41.7868,8.98239,42.0939|16',
        'P|BELFORT-MONTBELLIARD1951|Belfort-Montbéliard|1951|6.69301,47.4607,6.96824,47.6801|16',
        'P|BERRY-SUD1950|Berry (sud)|1950|1.23852,46.3669,1.48873,46.4531|16',
        'P|BERRY-SUD1970|Berry (sud)|1970|1.01333,46.6081,1.42617,46.7283|16',
        'P|BETHUNE1963|Béthune|1963|2.62716,50.3939,2.95243,50.5054|16',
        'P|BETHUNE1964|Béthune|1964|2.83984,50.33,3.29021,50.4098|16',
        'P|BETHUNE1988|Béthune|1988|2.5521,50.322,3.24017,50.4895|16',
        'P|BIARRITZ1977|Biarritz|1977|-1.8265,43.3165,-1.18848,43.7157|16',
        'P|BIARRTITZ1979|Biarritz|1979|-1.13844,43.6795,-0.975803,43.7609|16',
        'P|BOURG-ST-MAURICE1956|Bourg-Saint-Maurice|1956|6.61795,45.4793,6.85564,45.6282|16',
        'P|CAEN1991|Caen|1991|-0.975803,49.035,0.0250206,49.4109|16',
        'P|CAP-D-AGDE1968|Cap d’Agde|1968|3.02749,43.1889,3.60297,43.3984|16',
        'P|CAP-DAGE1981|Cap d’Agde|1981|3.01498,43.1889,3.66552,43.3984|16',
        'P|CLERMONT-FERRAND1965|Clermont-Ferrand|1965|2.82733,45.7156,3.29021,45.9596|16',
        'P|CLERMONT-FERRAND1985|Clermont-Ferrand|1985|2.88988,45.7069,3.2777,45.9423|16',
        'P|CREIL-SUD-PICARDIE1975|Creil (sud de la Picardie)|1975|2.25185,49.076,2.96494,49.5085|16',
        'P|DIJON1971|Dijon|1971|4.87902,47.1893,5.24181,47.3676|16',
        'P|GRENOBLE1966|Grenoble|1966|5.61712,45.0655,5.94239,45.286|16',
        'P|GRENOBLE1989|Grenoble|1989|5.54206,45.0566,5.96741,45.3387|16',
        'P|GUADELOUPE1984|Guadeloupe|1984|-61.7633,15.9411,-61.4756,16.3376|16',
        'P|GUYANE1955|Guyane|1955|-54.1321,5.384,-53.5065,5.79487|16',
        'P|LA-REUNION1961|La Réunion|1961|55.258,-21.3906,55.5833,-20.8538|16',
        'P|LA-REUNION1980|La Réunion|1980|55.1579,-21.4372,55.6583,-20.7836|16',
        'P|LA-REUNION1989|La Réunion|1989|55.2079,-21.4022,55.7334,-20.8538|16',
        'P|LA-ROCHELLE-ROCHEFORT1973|La Rochelle-Rochefort|1973|-1.37613,46.0726,-1.03835,46.2286|16',
        'P|LE-HAVRE1955|Le Havre|1955|0.0500412,49.4597,0.387819,49.5409|16',
        'P|LE-HAVRE1964|Le Havre|1964|0.0500412,49.4434,0.375309,49.622|16',
        'P|LIMOGES1974|Limoges|1974|1.00082,45.7069,1.42617,45.9596|16',
        'P|LYON1965|Lyon|1965|4.71638,45.5494,5.07918,45.8987|18',
        'P|LYON1984|Lyon|1984|4.70387,45.7069,5.17926,45.8726|16',
        'P|LYON1988|Lyon|1988|4.62881,45.5319,5.12922,45.9161|16',
        'P|MARNE-LA-VALLEE1965|Marne-la-Vallée|1965|2.40198,48.846,2.93992,48.9858|16',
        'P|MARNE-LA-VALLEE1977|Marne-la-Vallée|1977|2.48955,48.8131,2.92741,48.9694|16',
        'P|MARNE-LA-VALLEE1987|Marne-la-Vallée|1987|2.47704,48.8625,2.92741,48.9447|16',
        'P|MARSEILLE-MARTIGUES1969|Marseille-Martigues|1969|5.20428,43.1798,5.69219,43.3984|16',
        'P|MARSEILLE-MARTIGUES1980|Marseille-Martigues|1980|4.67885,43.3165,5.29186,43.5708|16',
        'P|MARSEILLE-MARTIGUES1987|Marseille-Martigues|1987|4.65383,43.3165,5.1042,43.5708|16',
        'P|MARSEILLE-MARTIGUES1988|Marseille-Martigues|1988|4.91655,43.3711,5.39194,43.5708|16',
        'P|MARTINIQUE1988|Martinique|1988|-61.1378,14.3713,-60.8251,14.7104|16',
        'P|METZ-NANCY1982|Metz-Nancy|1982|5.9549,48.5902,6.43029,49.3376|18',
        'P|NANTES1971|Nantes|1971|-2.27687,47.1042,-1.40115,47.3591|16',
        'P|PARIS1949|Paris|1949|2.20181,48.7636,2.52708,48.9529|18',
        'P|PARIS1965|Paris|1965|2.02667,48.846,2.48955,48.9858|16',
        'P|REIMS1963|Reims|1963|3.95325,49.117,4.21597,49.2968|16',
        'P|REIMS1973|Reims|1973|3.95325,49.1252,4.22848,49.2886|16',
        'P|REIMS1988|Reims|1988|3.91572,49.1252,4.2535,49.2805|16',
        'P|ROISSY1965|Roissy|1965|2.35194,48.9036,2.70222,49.0432|18',
        'P|ROISSY1987|Roissy|1987|2.45202,48.9447,2.65218,49.035|18',
        'P|STRASBOURG1975|Strasbourg|1975|7.31852,48.4078,7.93153,48.6563|16',
        'P|STRASBOURG1985|Strasbourg|1985|7.46865,48.3995,7.894,48.6232|16',
        'P|TOULON-HYERES1972|Toulon-Hyères|1972|5.74223,42.9696,6.33021,43.2163|16',
        'P|TOULOUSE1954|Toulouse|1954|1.23852,43.5618,1.55128,43.7247|16',
        'P|VANNES-GOLFE-DU-MORBIHAN1970|Vannes (golfe du Morbihan)|1970|-3.20264,47.4607,-2.62716,47.7138|18',
        'P|VERSAILLES1965|Versailles|1965|1.98914,48.6067,2.32692,48.8789|18',
        'P|VERSAILLES1989|Versailles|1989|1.87654,48.6315,2.33943,48.8789|16'
    ].map(s => s.split('|')).forEach(([t, lid, place, yr, bb, zmax]) => {
        const box = bb.split(',').map(Number), map = t === 'C', layer = `${map ? 'GEOGRAPHICALGRIDSYSTEMS' : 'ORTHOIMAGERY'}.EDUGEO.${lid}`;
        ign('libres_fr_villes', `edugeo_${map ? 'c' : 'p'}_${lid.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, map ? `Carte IGN ${deNom(place)} en ${yr} (EduGéo)` : `Photo aérienne IGN ${deNom(place)} en ${yr} (EduGéo)`, `${place} et environs`,
            [(box[1] + box[3]) / 2, (box[0] + box[2]) / 2, map ? 12 : 13], [layer, 'normal', `PM_6_${zmax}`, 'image/png', 6, +zmax, box], `${map ? 'carte' : 'photographie aérienne'} ${place} ${yr} (EduGéo)`);
    });
    // départements (photos de l'IGN, fiches data.gouv.fr en Licence Ouverte)
    [1947, 1955, 1972, 1984, 1991].forEach(yr => ign('libres_fr_villes', `calvados_${yr}`, `Calvados — photos aériennes de ${yr} (IGN)`, 'Calvados', [49.18, -0.37, 13], [`orthophoto_${yr}_calvados`, 'transparent', 'PM_0_18', 'image/png', 6, 18, CALV], `BD ORTHO® Historique ${yr} — Département du Calvados`));
    [1973, 1996].forEach(yr => ign('libres_fr_villes', `vaucluse_${yr}`, `Vaucluse — photos aériennes de ${yr} (IGN)`, 'Vaucluse', [43.95, 4.81, 13], [`VAUCLUSE-${yr}-ORTHO`, 'normal', 'PM_0_18', 'image/png', 6, 18, V84], `photos aériennes ${yr} — Département de Vaucluse`));
    [[1945, 'PM_0_17'], [1956, 'PM_0_17'], [1976, 'PM_0_18'], [1984, 'PM_0_17']].forEach(([yr, tms]) => ign('libres_fr_villes', `virvee_${yr}`, `Marais de la Virvée (Gironde) — photos de ${yr} (IGN)`, 'Marais de la Virvée (Gironde)', [44.95, -0.42, 14], [`PVA_IGN_zone-marais-de-Virvee_${yr}`, 'BDORTHOHISTORIQUE', tms, 'image/png', 6, +tms.split('_')[2], VIRVEE], `photos aériennes ${yr}`));
    // aperçus : un endroit où la couche a des images (le centre de son emprise n'en a pas toujours)
    const PREVIEW_AT = {edugeo_c_nantes1972: [47.22, -1.55, 12], edugeo_p_la_reunion1961: [-20.88, 55.45, 13], edugeo_p_la_reunion1989: [-20.88, 55.45, 13], edugeo_p_metz_nancy1982: [49.12, 6.18, 13]};
    FONDS.forEach(f => { if (PREVIEW_AT[f.key]) f.preview = PREVIEW_AT[f.key]; });
    // France, villes et régions : services de la Région, des départements et des métropoles (fiches data.gouv.fr / GéoBretagne lues)
    add('libres_fr_villes', 'napo_vaucluse', 'Vaucluse — cadastre napoléonien (Département de Vaucluse)', 'Vaucluse', [43.95, 4.81, 15],
        (z, x, y) => z < 12 || z > 20 || !inBox(x, y, z, V84) ? '' : wms13('https://imageries.datasud.fr/napo', 'napo84', 'image/jpeg', z, x, y),
        {attr: 'Cadastre napoléonien © Département de Vaucluse — Archives départementales, via DataSud · Licence Ouverte 2.0', attrUrl: 'https://www.datasud.fr/', ...LO,
            source: 'https://imageries.datasud.fr/napo?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'DataSud — GetCapabilities du WMS « napo »'}, {re: /imageries\.datasud\.fr\/napo/});
    add('libres_fr_villes', 'napo_rennes', 'Rennes — cadastre napoléonien (Ville de Rennes)', 'Rennes', [48.111, -1.68, 15],
        (z, x, y) => z < 12 || z > 20 || !inBox(x, y, z, RENNES) ? '' : wms13('https://geobretagne.fr/geoserver/geobretagne/wms', 'cad_nap_plan', 'image/jpeg', z, x, y),
        {attr: 'Cadastre napoléonien © Ville de Rennes — Archives de Rennes, via GéoBretagne · ODbL 1.0', attrUrl: 'https://geobretagne.fr/geonetwork/srv/api/records/41b9053e-89a9-4cef-b315-1458efe38c54',
            licence: 'ODbL 1.0 (Ville de Rennes, fiche GéoBretagne)', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
            source: 'https://geobretagne.fr/geonetwork/srv/api/records/41b9053e-89a9-4cef-b315-1458efe38c54', sourceLabel: 'GéoBretagne — fiche du plan napoléonien de Rennes'}, {re: /geobretagne\.fr\/geoserver\/geobretagne\/wms.*cad_nap_plan/});
    add('calques', 'napo_bzh_assemblage', 'Bretagne — tableaux d’assemblage du cadastre napoléonien (Région Bretagne, à superposer)', 'Bretagne', [48.11, -2.7, 10],
        (z, x, y) => ov(z >= 8 && z <= 18 && inBox(x, y, z, BZH), wms13('https://ows.region-bretagne.fr/geoserver/rb/wms', 'assemblage_cadastre_napoleonien', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'),
        {attr: 'Cadastre napoléonien (tableaux d’assemblage) © Région Bretagne et Archives départementales · Licence Ouverte 2.0', attrUrl: 'https://geobretagne.fr/geonetwork/srv/api/records/b4080a88-798d-4533-9582-ec9a985d8102', ...LO,
            source: 'https://geobretagne.fr/geonetwork/srv/api/records/b4080a88-798d-4533-9582-ec9a985d8102', sourceLabel: 'GéoBretagne — fiche des tableaux d’assemblage'}, {overlay: true, re: /ows\.region-bretagne\.fr\//});
    add('libres_fr_villes', 'lyon_2009', 'Métropole de Lyon — photo aérienne 2009', 'Métropole de Lyon', [45.76, 4.835, 15],
        (z, x, y) => z < 10 || z > 20 || !inBox(x, y, z, LYON) ? '' : `https://imagerie.data.grandlyon.com/all/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ortho_2009&STYLE=raster&TILEMATRIXSET=EPSG:900913&TILEMATRIX=EPSG:900913:${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`,
        {attr: 'Orthophotographie 2009 © Métropole de Lyon — data.grandlyon.com · Licence Ouverte 2.0', attrUrl: 'https://data.grandlyon.com/', ...LO,
            source: 'https://imagerie.data.grandlyon.com/all/wmts?SERVICE=WMTS&REQUEST=GetCapabilities', sourceLabel: 'data.grandlyon.com — GetCapabilities WMTS'}, {re: /imagerie\.data\.grandlyon\.com\//});

    // Allemagne : Berlin (dl-de/zero), Saxe (dl-de/by), Bavière (CC BY 4.0), Rhénanie-du-Nord-Westphalie (dl-de/zero ; photos 1951-1959 : dl-de/by), Ruhr
    const ZERO = {licence: 'Datenlizenz Deutschland – Zero – 2.0 (dl-de/zero-2-0) : usage libre, même commercial', licenceUrl: 'https://www.govdata.de/dl-de/zero-2-0'};
    const DLBY = {licence: 'Datenlizenz Deutschland – Namensnennung – 2.0 (dl-de/by-2-0) : usage libre, même commercial, en citant la source', licenceUrl: 'https://www.govdata.de/dl-de/by-2-0'};
    const CCBY = {licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/'};
    [['berlin_1928', 'luftbild_1928_04', 'c_luftbilder_1928_04_raster', 'Berlin — photos aériennes de 1928', 'image/jpeg'], ['berlin_1938', 'luftbild_1938_04', 'c_luftbilder_1938_04_raster', 'Berlin — photos aériennes de 1938', 'image/jpeg'],
        ['berlin_1953', 'luftbild_1953_22', 'c_luftbilder_1953_22_raster', 'Berlin — photos aériennes de 1953', 'image/jpeg'], ['berlin_1989', 'berlinermauer', 'e_luftbilder1989', 'Berlin — photos aériennes de 1989 (le Mur)', 'image/jpeg'],
        ['berlin_straube', 'straubeplan', 'straubeplan', 'Berlin — plan Straube (1910)', 'image/png'], ['berlin_hobrecht', 'hobrechtplan', 'hobrechtplan', 'Berlin — plan Hobrecht (1862)', 'image/png'],
        ['berlin_geol', 'geolkarte_1874_1937', 'geolkarte_1874_1937', 'Berlin — carte géologique (1874-1937)', 'image/png'], ['berlin_k5', 'k5_farbe', 'k5_farbe', 'Berlin — carte de la ville au 1:5 000 (K5, actuelle)', 'image/png']]
        .forEach(([key, svc, layers, label, fmt]) => add('libres_de', key, label, 'Berlin', [52.516, 13.377, 15],
            (z, x, y) => z < 10 || z > 20 || !inBox(x, y, z, BER) ? '' : wms13(`https://gdi.berlin.de/services/wms/${svc}`, layers, fmt, z, x, y),
            {attr: `Geoportal Berlin / ${svc} — dl-de/zero-2-0`, attrUrl: 'https://www.berlin.de/sen/sbw/stadtdaten/geoportal/', ...ZERO,
                source: `https://gdi.berlin.de/services/wms/${svc}?REQUEST=GetCapabilities&SERVICE=WMS`, sourceLabel: 'Geoportal Berlin — GetCapabilities (Fees : dl-de/zero-2-0)'}, {re: new RegExp(`gdi\\.berlin\\.de/services/wms/${svc}\\?.*LAYERS=${layers}&`)}));
    add('calques', 'berlin_mauer', 'Berlin — tracé du Mur (à superposer)', 'Berlin', [52.516, 13.377, 14],
        (z, x, y) => ov(z >= 10 && z <= 20 && inBox(x, y, z, BER), wms13('https://gdi.berlin.de/services/wms/berlinermauer', 'a_grenzmauer,b_hinterlandmauer,c_politischegrenze,d_grenzstreifen', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'),
        {attr: 'Geoportal Berlin / Berliner Mauer — dl-de/zero-2-0', attrUrl: 'https://www.berlin.de/sen/sbw/stadtdaten/geoportal/', ...ZERO,
            source: 'https://gdi.berlin.de/services/wms/berlinermauer?REQUEST=GetCapabilities&SERVICE=WMS', sourceLabel: 'Geoportal Berlin — GetCapabilities'}, {overlay: true, re: /gdi\.berlin\.de\/services\/wms\/berlinermauer\?.*LAYERS=a_grenzmauer/});
    const SNL = (what) => ({attr: `© GeoSN (${what}), dl-de/by-2-0`, attrUrl: 'https://www.geodaten.sachsen.de/', ...DLBY, source: 'https://geoportal.sachsen.de/nutzungsbedingungen.html', sourceLabel: 'Geoportal Sachsen — conditions (dl-de/by-2-0, gratuit)'});
    [['sachsen_mtb', 'wms_geosn_hist', 'messtischblatt_vor_1945', 'Saxe — cartes topographiques d’avant 1945 (Messtischblatt)', 'image/png', 'Messtischblatt'],
        ['sachsen_ddr', 'wms_geosn_hist', 'tk25_ddr_ausgabe_staat', 'Saxe — cartes topographiques de la RDA (TK25)', 'image/png', 'TK25 DDR'],
        ['sachsen_tk1990', 'wms_geosn_hist', 'tk25_ab_1990', 'Saxe — cartes topographiques depuis 1990 (TK25)', 'image/png', 'TK25 ab 1990'],
        ['sachsen_dop', 'wms_geosn_dop-rgb', 'sn_dop_020', 'Saxe — photos aériennes actuelles', 'image/jpeg', 'DOP'],
        ['sachsen_webatlas', 'wms_geosn_webatlas-sn', 'Vegetation,Siedlung,Gewaesser,Verkehr,Administrative_Einheiten,Beschriftung', 'Saxe — carte actuelle (WebAtlasSN)', 'image/png', 'WebAtlasSN']]
        .forEach(([key, svc, layers, label, fmt, what]) => add('libres_de', key, label, 'Saxe', [51.05, 13.74, 14],
            (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, SN) ? '' : wms13(`https://geodienste.sachsen.de/${svc}/guest`, layers, fmt, z, x, y), SNL(what), {re: new RegExp(`geodienste\\.sachsen\\.de/${svc}/guest\\?.*LAYERS=${layers.split(',')[0]}`)}));
    add('calques', 'sachsen_relief', 'Saxe — relief ombré (GeoSN, à superposer)', 'Saxe', [50.9, 13.3, 12],
        (z, x, y) => ov(z >= 8 && z <= 19 && inBox(x, y, z, SN), wms13('https://geodienste.sachsen.de/wms_geosn_hoehe/guest', 'relief_standard', 'image/png', z, x, y)), SNL('Relief'), {overlay: true, re: /geodienste\.sachsen\.de\/wms_geosn_hoehe\//});
    const BYL = {attr: '© Bayerische Vermessungsverwaltung – www.geodaten.bayern.de (CC BY 4.0)', attrUrl: 'https://geodaten.bayern.de/opengeodata/', ...CCBY,
        source: 'https://geodaten.bayern.de/opengeodata/', sourceLabel: 'OpenData Bayern — GetCapabilities (AccessConstraints : CC BY 4.0, gratuit)'};
    const byWms = (path, layers, fmt) => (z, x, y) => wms11(`https://geoservices.bayern.de/od/wms/${path}`, layers, fmt, z, x, y);
    add('libres_de', 'bayern_topo', 'Bavière — cartes topographiques officielles (1:500 000 → 1:25 000)', 'Bavière', [48.137, 11.575, 14],
        (z, x, y) => z < 7 || z > 18 || !inBox(x, y, z, BY) ? '' : (z <= 11 ? byWms('dtk/v1/dtk500', 'by_dtk500', 'image/png') : z === 12 ? byWms('dtk/v1/dtk100', 'by_dtk100', 'image/png') : z === 13 ? byWms('dtk/v1/dtk50', 'by_dtk50', 'image/png') : z <= 15 ? byWms('dtk/v1/dtk25', 'by_dtk25', 'image/png') : byWms('dtk/v1/dok', 'by_dok', 'image/png'))(z, x, y),
        BYL, {re: /geoservices\.bayern\.de\/od\/wms\/dtk\//});
    add('libres_de', 'bayern_dop', 'Bavière — photos aériennes actuelles (20 cm)', 'Bavière', [48.137, 11.575, 16],
        (z, x, y) => z < 10 || z > 20 || !inBox(x, y, z, BY) ? '' : wms11('https://geoservices.bayern.de/od/wms/dop/v1/dop20', 'by_dop20c', 'image/jpeg', z, x, y), BYL, {re: /geoservices\.bayern\.de\/od\/wms\/dop\//});
    add('libres_de', 'bayern_hist', 'Bavière — photos aériennes historiques (2003-2005)', 'Bavière', [48.137, 11.575, 15],
        (z, x, y) => z < 10 || z > 20 || !inBox(x, y, z, BY) ? '' : wms11('https://geoservices.bayern.de/od/wms/histdop/v1/histdop', 'by_dop_2003_h,by_dop_2004_h,by_dop_2005_h', 'image/jpeg', z, x, y), BYL, {re: /geoservices\.bayern\.de\/od\/wms\/histdop\//});
    add('calques', 'bayern_relief', 'Bavière — relief ombré (à superposer)', 'Bavière', [47.6, 11.0, 12],
        (z, x, y) => ov(z >= 7 && z <= 18 && inBox(x, y, z, BY), wms11('https://geoservices.bayern.de/od/wms/dgm/v1/relief', 'by_relief_schraeglicht', 'image/png', z, x, y)), BYL, {overlay: true, re: /geoservices\.bayern\.de\/od\/wms\/dgm\/v1\/relief/});
    add('calques', 'bayern_hl', 'Bavière — courbes de niveau (à superposer)', 'Bavière', [47.6, 11.0, 15],
        (z, x, y) => ov(z >= 13 && z <= 19 && inBox(x, y, z, BY), wms11('https://geoservices.bayern.de/od/wms/dgm/v1/hl', 'by_hl_b', 'image/png', z, x, y)), BYL, {overlay: true, re: /geoservices\.bayern\.de\/od\/wms\/dgm\/v1\/hl/});
    const NRWL = (what, by) => ({attr: by ? `Geobasis NRW, Hansa Luftbild AG, Landesarchiv NRW (RW 0230) — ${what}, dl-de/by-2-0` : `© Geobasis NRW — ${what}, dl-de/zero-2-0`, attrUrl: 'https://www.bezreg-koeln.nrw.de/geobasis-nrw', ...(by ? DLBY : ZERO),
        source: 'https://www.wms.nrw.de/geobasis/', sourceLabel: 'Geobasis NRW — GetCapabilities (Fees : licence GovData)'});
    [['nrw_tranchot', 'wms_nw_tranchot', 'nw_tranchot', 'Rhénanie-du-Nord-Westphalie — carte Tranchot (1801-1828)', 'image/png', 12, 'Tranchot'],
        ['nrw_uraufnahme', 'wms_nw_uraufnahme', 'nw_uraufnahme_rw', 'Rhénanie-du-Nord-Westphalie — Uraufnahme prussienne (1836-1850)', 'image/png', 14, 'Uraufnahme'],
        ['nrw_neuaufnahme', 'wms_nw_neuaufnahme', 'nw_neuaufnahme', 'Rhénanie-du-Nord-Westphalie — Neuaufnahme prussienne (1891-1912)', 'image/png', 12, 'Neuaufnahme'],
        ['nrw_tk1936', 'wms_nw_tk25_1936-1945', 'nw_tk25_1936-1945', 'Rhénanie-du-Nord-Westphalie — cartes topographiques 1936-1945', 'image/png', 15, 'TK25 1936-1945'],
        ['nrw_dtk', 'wms_nw_dtk', 'nw_dtk_col', 'Rhénanie-du-Nord-Westphalie — cartes topographiques actuelles', 'image/png', 9, 'DTK']]
        .forEach(([key, svc, layers, label, fmt, zmin, what]) => add('libres_de', key, label, 'Rhénanie-du-Nord-Westphalie', [50.94, 6.96, Math.max(zmin, 13)],
            (z, x, y) => z < zmin || z > 19 || !inBox(x, y, z, NRW) ? '' : wms13(`https://www.wms.nrw.de/geobasis/${svc}`, layers, fmt, z, x, y), NRWL(what), {re: new RegExp(`www\\.wms\\.nrw\\.de/geobasis/${svc}\\?`)}));
    add('libres_de', 'nrw_1950', 'Rhénanie-du-Nord-Westphalie — photos aériennes des années 1950', 'Rhénanie-du-Nord-Westphalie', [50.94, 6.96, 14],
        (z, x, y) => z < 12 || z > 19 || !inBox(x, y, z, NRW) ? '' : wms13('https://www.wms.nrw.de/geobasis/wms_nw_hist_dop', 'nw_hist_dop_1951,nw_hist_dop_1952,nw_hist_dop_1953,nw_hist_dop_1954,nw_hist_dop_1955,nw_hist_dop_1956,nw_hist_dop_1957,nw_hist_dop_1958,nw_hist_dop_1959', 'image/jpeg', z, x, y),
        NRWL('Orthophotos 1951-1959', true), {re: /www\.wms\.nrw\.de\/geobasis\/wms_nw_hist_dop\?/});
    add('calques', 'nrw_relief', 'Rhénanie-du-Nord-Westphalie — relief ombré (à superposer)', 'Rhénanie-du-Nord-Westphalie', [51.2, 8.2, 12],
        (z, x, y) => ov(z >= 9 && z <= 19 && inBox(x, y, z, NRW), wms13('https://www.wms.nrw.de/geobasis/wms_nw_dgm-schummerung', 'nw_dgm-schummerung_pan', 'image/png', z, x, y)), NRWL('DGM Schummerung'), {overlay: true, re: /www\.wms\.nrw\.de\/geobasis\/wms_nw_dgm-schummerung/});
    add('libres_de', 'ruhr_1926', 'Ruhr — photos aériennes de 1926 (Regionalverband Ruhr)', 'Région de la Ruhr', [51.45, 7.01, 14],
        (z, x, y) => z < 11 || z > 19 || !inBox(x, y, z, RUHR) ? '' : wms13('https://geodaten.metropoleruhr.de/lubi/lubi_1926', 'lubi_1926', 'image/jpeg', z, x, y),
        {attr: 'Luftbilder 1926 © Regionalverband Ruhr — dl-de/by-2-0', attrUrl: 'https://www.rvr.ruhr/', ...DLBY, source: 'https://geodaten.metropoleruhr.de/lubi/lubi_1926?REQUEST=GetCapabilities&SERVICE=WMS', sourceLabel: 'Regionalverband Ruhr — GetCapabilities (dl-de/by-2-0)'},
        {re: /geodaten\.metropoleruhr\.de\/lubi\//});

    // Suisse : canton de Zurich et autres couches de swisstopo (GetCapabilities : dates lues)
    add('libres_ch', 'zh_wild', 'Canton de Zurich — carte Wild (vers 1850)', 'Canton de Zurich', [47.37, 8.54, 13],
        (z, x, y) => z < 9 || z > 18 || !inBox(x, y, z, ZH) ? '' : wms13('https://wms.zh.ch/WildkarteZHWMS', 'wild', 'image/png', z, x, y),
        {attr: '© GIS-ZH, Kanton Zürich', attrUrl: 'https://www.zh.ch/de/planen-bauen/geoinformation.html', licence: 'Open Government Data du canton de Zurich : usage libre, même commercial, en citant la source', licenceUrl: 'https://www.zh.ch/de/politik-staat/statistik-daten/datenkatalog.html',
            source: 'https://wms.zh.ch/WildkarteZHWMS?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'GIS-ZH — GetCapabilities (Fees : none)'}, {re: /wms\.zh\.ch\/WildkarteZHWMS/});
    const swiss = (key, label, layer, time, ext, preview, overlay) => add(overlay ? 'calques' : 'libres_ch', key, label, 'Suisse', preview,
        overlay ? (z, x, y) => ov(z <= 18 && inBox(x, y, z, CH), `https://wmts.geo.admin.ch/1.0.0/${layer}/default/${time}/3857/${z}/${x}/${y}.${ext}`)
            : (z, x, y) => z > 18 || !inBox(x, y, z, CH) ? '' : `https://wmts.geo.admin.ch/1.0.0/${layer}/default/${time}/3857/${z}/${x}/${y}.${ext}`,
        {attr: '© swisstopo', ...SWISS}, {overlay: !!overlay, re: new RegExp(`wmts\\.geo\\.admin\\.ch/1\\.0\\.0/${layer.replace(/\./g, '\\.')}/default/${time}/`)});
    swiss('swisstopo_1925', 'Carte de la Suisse vers 1925 (swisstopo, voyage dans le temps)', 'ch.swisstopo.zeitreihen', '19251231', 'png', [46.95, 7.45, 12]);
    swiss('swisstopo_1975', 'Carte de la Suisse vers 1975 (swisstopo, voyage dans le temps)', 'ch.swisstopo.zeitreihen', '19751231', 'png', [46.95, 7.45, 12]);
    swiss('swisstopo_photo1946', 'Suisse — photos aériennes de 1946 (swisstopo, SWISSIMAGE HIST)', 'ch.swisstopo.swissimage-product_1946', '1946', 'jpeg', [46.95, 7.45, 14]);
    swiss('swisstopo_photo1960', 'Suisse — photos aériennes vers 1960 (swisstopo, SWISSIMAGE HIST)', 'ch.swisstopo.swissimage-product', '1960', 'jpeg', [46.95, 7.45, 14]);
    swiss('swisstopo_photo1980', 'Suisse — photos aériennes vers 1980 (swisstopo, SWISSIMAGE HIST)', 'ch.swisstopo.swissimage-product', '1980', 'jpeg', [46.95, 7.45, 14]);
    swiss('swisstopo_geol', 'Carte géologique de la Suisse (swisstopo)', 'ch.swisstopo.geologie-geologische_karte', 'current', 'png', [46.8, 8.2, 9]);
    swiss('swisstopo_lk10', 'Carte nationale au 1:10 000 (swisstopo)', 'ch.swisstopo.landeskarte-farbe-10', 'current', 'png', [46.95, 7.45, 16]);

    // Europe : Vienne, Helsinki, Bruxelles, Styrie, OSM Belgique, Catalogne (ICGC), EMODnet, BGS (Royaume-Uni), terrestris
    const WIENL = {attr: 'Stadt Wien – data.wien.gv.at (CC BY 4.0)', attrUrl: 'https://www.data.gv.at/', ...CCBY, source: 'https://mapsneu.wien.gv.at/wmts/1.0.0/WMTSCapabilities.xml', sourceLabel: 'Stadt Wien — GetCapabilities WMTS'};
    [1938, 1956, 1961, 1971, 1976, 1981, 1986, 1992].forEach(yr => add('libres_europe', `wien_${yr}`, `Vienne — photos aériennes de ${yr}`, 'Vienne (Autriche)', [48.208, 16.372, 15],
        (z, x, y) => z < 10 || z > 19 || !inBox(x, y, z, WIEN) ? '' : `https://mapsneu.wien.gv.at/wmts/lb${yr}/grau/google3857/${z}/${y}/${x}.jpeg`, WIENL, {re: new RegExp(`mapsneu\\.wien\\.gv\\.at/wmts/lb${yr}/`)}));
    add('libres_europe', 'wien_fmzk', 'Vienne — plan de la ville (Flächen-Mehrzweckkarte)', 'Vienne (Autriche)', [48.208, 16.372, 16],
        (z, x, y) => z < 10 || z > 20 || !inBox(x, y, z, WIEN) ? '' : `https://mapsneu.wien.gv.at/wmts/fmzk/pastell/google3857/${z}/${y}/${x}.jpeg`, WIENL, {re: /mapsneu\.wien\.gv\.at\/wmts\/fmzk\//});
    add('calques', 'wien_noms', 'Vienne — noms des rues (à superposer)', 'Vienne (Autriche)', [48.208, 16.372, 16],
        (z, x, y) => ov(z >= 10 && z <= 20 && inBox(x, y, z, WIEN), `https://mapsneu.wien.gv.at/wmts/beschriftung/normal/google3857/${z}/${y}/${x}.png`), WIENL, {overlay: true, re: /mapsneu\.wien\.gv\.at\/wmts\/beschriftung\//});
    const HELL = {attr: '© Helsingin kaupunki, kaupunkimittauspalvelut (CC BY 4.0)', attrUrl: 'https://hri.fi/', ...CCBY, source: 'https://kartta.hel.fi/ws/geoserver/avoindata/wms?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Helsinki — GetCapabilities (licence : hri.fi, CC BY 4.0)'};
    [1932, 1943, 1950, 1954, 1956, 1961, 1964, 1969, 1976].forEach(yr => add('libres_europe', `hel_${yr}`, `Helsinki — photos aériennes de ${yr}`, 'Helsinki (Finlande)', [60.17, 24.94, 14],
        (z, x, y) => z < 10 || z > 19 || !inBox(x, y, z, HEL) ? '' : wms13('https://kartta.hel.fi/ws/geoserver/avoindata/wms', `avoindata:Ortoilmakuva_${yr}`, 'image/jpeg', z, x, y), HELL, {re: new RegExp(`kartta\\.hel\\.fi/.*LAYERS=avoindata:Ortoilmakuva_${yr}&`)}));
    [['hel_map1909', 'Kartta_Helsingin_kaupungista_ja_sen_alueista_1909', 1909], ['hel_map1917', 'Helsingin_kaupunki_1917_1918', '1917-1918'], ['hel_map1925', 'Helsingin_kaupungin_kartta_1925', 1925],
        ['hel_map1940', 'Helsinki_1940', 1940], ['hel_map1952', 'Helsingin_matkailijakartta_1952', 1952]]
        .forEach(([key, layer, yr]) => add('libres_europe', key, `Helsinki — plan de la ville de ${yr}`, 'Helsinki (Finlande)', [60.17, 24.94, 14],
            (z, x, y) => z < 10 || z > 19 || !inBox(x, y, z, HEL) ? '' : wms13('https://kartta.hel.fi/ws/geoserver/avoindata/wms', `avoindata:${layer}`, 'image/png', z, x, y), HELL, {re: new RegExp(`kartta\\.hel\\.fi/.*LAYERS=avoindata:${layer}&`)}));
    [['bru_1930', 'Ortho1930-35', '1930-1935'], ['bru_1953', 'Ortho1953', '1953'], ['bru_1961', 'Ortho1961', '1961'], ['bru_1971', 'Ortho1971', '1971'], ['bru_1977', 'Ortho1977', '1977'], ['bru_1987', 'Ortho1987', '1987'], ['bru_1996', 'Ortho1996', '1996']]
        .forEach(([key, layer, yr]) => add('libres_europe', key, `Bruxelles — photos aériennes de ${yr} (Bruciel)`, 'Région de Bruxelles-Capitale', [50.846, 4.352, 15],
            (z, x, y) => z < 11 || z > 20 || !inBox(x, y, z, BRU) ? '' : wms13('https://geoservices-grid.irisnet.be/geoserver/Bruciel/ows', layer, 'image/jpeg', z, x, y),
            {attr: 'Bruciel © urban.brussels (CC BY 4.0)', attrUrl: 'https://bruciel.brussels/', ...CCBY, source: 'https://geoservices-grid.irisnet.be/geoserver/Bruciel/ows?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Bruciel — GetCapabilities (Fees : CC BY 4.0)'},
            {re: new RegExp(`geoservices-grid\\.irisnet\\.be/geoserver/Bruciel/.*LAYERS=${layer}&`)}));
    add('libres_europe', 'stmk_kataster', 'Styrie — cadastre franciscéen (vers 1820-1830)', 'Styrie (Autriche)', [47.07, 15.44, 14],
        (z, x, y) => z < 10 || z > 19 || !inBox(x, y, z, STMK) ? '' : wms13('https://gis.stmk.gv.at/image/services/OGD_RDATA/FranziszeischerKataster/ImageServer/WMSServer', 'FranziszeischerKataster', 'image/jpeg', z, x, y),
        {attr: 'Franziszeischer Kataster © Land Steiermark — data.gv.at (CC BY 4.0)', attrUrl: 'https://www.data.gv.at/', licence: 'CC BY 4.0 (Land Steiermark, open data)', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/deed.de',
            source: 'https://gis.stmk.gv.at/image/services/OGD_RDATA/FranziszeischerKataster/ImageServer/WMSServer?request=GetCapabilities&service=WMS', sourceLabel: 'Land Steiermark — GetCapabilities'}, {re: /gis\.stmk\.gv\.at\//});
    const OSMBE = {attr: '© contributeurs OpenStreetMap · tuiles OpenStreetMap Belgique / Champs-Libres', attrUrl: 'https://tile.openstreetmap.be/', licence: 'ODbL (données OpenStreetMap) ; tuiles offertes par OpenStreetMap Belgique en citant OpenStreetMap et Champs-Libres',
        licenceUrl: 'https://www.openstreetmap.org/copyright', source: 'https://tile.openstreetmap.be/', sourceLabel: 'tile.openstreetmap.be — conditions d’usage'};
    add('libres_europe', 'osmbe_fr', 'OpenStreetMap Belgique — noms en français', 'Monde (style belge)', [50.846, 4.352, 13], (z, x, y) => z > 19 ? '' : `https://tile.openstreetmap.be/osmbe-fr/${z}/${x}/${y}.png`, OSMBE, {re: /tile\.openstreetmap\.be\/osmbe-fr\//});
    add('libres_europe', 'osmbe_nl', 'OpenStreetMap Belgique — noms en néerlandais', 'Monde (style belge)', [51.05, 3.72, 13], (z, x, y) => z > 19 ? '' : `https://tile.openstreetmap.be/osmbe-nl/${z}/${x}/${y}.png`, OSMBE, {re: /tile\.openstreetmap\.be\/osmbe-nl\//});
    const ICGCL = {attr: '© Institut Cartogràfic i Geològic de Catalunya (ICGC) — CC BY 4.0', attrUrl: 'https://www.icgc.cat/', licence: 'CC BY 4.0 (ICGC)', licenceUrl: 'https://www.icgc.cat/ca/Avis-legal',
        source: 'https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms?REQUEST=GetCapabilities&SERVICE=WMS', sourceLabel: 'ICGC — GetCapabilities orto-territorial'};
    ['1945-1946', '1956-1957', '1970-1977', '1983-1989'].forEach(yr => add('libres_europe', `icgc_${yr.slice(0, 4)}`, `Catalogne — photos aériennes ${yr} (ICGC)`, 'Catalogne', [41.39, 2.17, 14],
        (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, CAT) ? '' : wms13('https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms', `ortofoto_blanc_i_negre_${yr}`, 'image/jpeg', z, x, y), ICGCL, {re: new RegExp(`orto-territorial/wms\\?.*LAYERS=ortofoto_blanc_i_negre_${yr}&`)}));
    const EMODL = {licence: 'CC BY 4.0 (EMODnet, Union européenne)', licenceUrl: 'https://emodnet.ec.europa.eu/en/terms-use-emodnet-online-services-data-and-data-products'};
    add('libres_monde', 'emodnet_base', 'Mers d’Europe — carte des fonds marins (EMODnet)', 'Mers et océans autour de l’Europe', [43, 5, 6],
        (z, x, y) => z > 12 ? '' : `https://tiles.emodnet-bathymetry.eu/2020/baselayer/web_mercator/${z}/${x}/${y}.png`,
        {attr: 'EMODnet Bathymetry Consortium — EMODnet Digital Bathymetry · CC BY 4.0 · pas pour la navigation', attrUrl: 'https://emodnet.ec.europa.eu/en/bathymetry', ...EMODL, source: 'https://tiles.emodnet-bathymetry.eu/', sourceLabel: 'EMODnet — tuiles (WMTS)'}, {re: /tiles\.emodnet-bathymetry\.eu\/2020\/baselayer\//});
    add('libres_monde', 'emodnet_atlas', 'Mers d’Europe — profondeurs en couleurs (EMODnet)', 'Mers et océans autour de l’Europe', [43, 5, 6],
        (z, x, y) => z > 12 ? '' : `https://tiles.emodnet-bathymetry.eu/latest/mean_atlas_land/web_mercator/${z}/${x}/${y}.png`,
        {attr: 'EMODnet Bathymetry Consortium — EMODnet Digital Bathymetry · CC BY 4.0 · pas pour la navigation', attrUrl: 'https://emodnet.ec.europa.eu/en/bathymetry', ...EMODL, source: 'https://tiles.emodnet-bathymetry.eu/', sourceLabel: 'EMODnet — tuiles (WMTS)'}, {re: /tiles\.emodnet-bathymetry\.eu\/latest\//});
    add('calques', 'emodnet_cotes', 'Recul et avancée des côtes d’Europe (EMODnet Geology, à superposer)', 'Côtes d’Europe', [51.3, 3.2, 9],
        (z, x, y) => ov(z >= 5 && z <= 16 && inBox(x, y, z, EMOD), wms13('https://drive.emodnet-geology.eu/geoserver/tno/wms', 'coastal_migration_satellite', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'),
        {attr: 'EMODnet Geology — coastal migration (satellite) · CC BY 4.0', attrUrl: 'https://emodnet.ec.europa.eu/en/geology', ...EMODL, source: 'https://drive.emodnet-geology.eu/geoserver/tno/wms?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'EMODnet Geology — GetCapabilities'},
        {overlay: true, re: /drive\.emodnet-geology\.eu\//});
    const BGSL = {attr: 'Contains British Geological Survey materials © UKRI — Open Government Licence', attrUrl: 'https://www.bgs.ac.uk/', licence: 'Open Government Licence v3.0 (OGL, British Geological Survey) : usage libre, même commercial',
        licenceUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', source: 'https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms?service=WMS&request=GetCapabilities', sourceLabel: 'BGS — GetCapabilities (1:625 000)'};
    add('libres_europe', 'bgs_bedrock', 'Royaume-Uni — carte géologique au 1:625 000 (BGS)', 'Grande-Bretagne', [52.5, -1.5, 8],
        (z, x, y) => z < 5 || z > 15 || !inBox(x, y, z, UK) ? '' : wms13('https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms', 'GBR_BGS_625k_BLS', 'image/png', z, x, y), BGSL, {re: /ogc\.bgs\.ac\.uk\/.*LAYERS=GBR_BGS_625k_BLS/});
    add('calques', 'bgs_superficial', 'Royaume-Uni — dépôts superficiels (BGS, à superposer)', 'Grande-Bretagne', [52.5, -1.5, 8],
        (z, x, y) => ov(z >= 5 && z <= 15 && inBox(x, y, z, UK), wms13('https://ogc.bgs.ac.uk/cgi-bin/BGS_Bedrock_and_Superficial_Geology/wms', 'GBR_BGS_625k_SLS', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'), BGSL, {overlay: true, re: /ogc\.bgs\.ac\.uk\/.*LAYERS=GBR_BGS_625k_SLS/});
    const TERRL = {attr: '© terrestris · données © contributeurs OpenStreetMap, SRTM (NASA), GEBCO, Natural Earth', attrUrl: 'https://www.terrestris.de/en/openstreetmap-wms/', licence: 'ODbL (données OpenStreetMap) ; service WMS gratuit de terrestris (Fees : none), en citant les sources',
        licenceUrl: 'https://www.openstreetmap.org/copyright', source: 'https://ows.terrestris.de/osm/service?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'terrestris — GetCapabilities'};
    const terr = layers => (z, x, y) => wms13('https://ows.terrestris.de/osm/service', layers, 'image/png', z, x, y);
    add('libres_monde', 'terrestris_osm', 'OpenStreetMap — style terrestris (WMS)', 'Monde', [50.73, 7.1, 12], (z, x, y) => z > 19 ? '' : terr('OSM-WMS')(z, x, y), TERRL, {re: /ows\.terrestris\.de\/.*LAYERS=OSM-WMS&/});
    add('libres_monde', 'terrestris_topo', 'Carte topographique du monde (terrestris, SRTM + OSM)', 'Monde', [45.9, 6.9, 10], (z, x, y) => z > 19 ? '' : terr('TOPO-WMS')(z, x, y), TERRL, {re: /ows\.terrestris\.de\/.*LAYERS=TOPO-WMS&/});
    add('calques', 'terrestris_overlay', 'Routes et noms OpenStreetMap (terrestris, à superposer)', 'Monde', [45.75, 4.85, 12], (z, x, y) => ov(z <= 19, terr('OSM-Overlay-WMS')(z, x, y) + '&TRANSPARENT=TRUE'), TERRL, {overlay: true, re: /ows\.terrestris\.de\/.*LAYERS=OSM-Overlay-WMS&/});
    add('calques', 'terrestris_relief', 'Relief ombré du monde (terrestris, SRTM 30 m, à superposer)', 'Monde', [45.9, 6.9, 10], (z, x, y) => ov(z <= 17, terr('SRTM30-Hillshade')(z, x, y)), TERRL, {overlay: true, re: /ows\.terrestris\.de\/.*LAYERS=SRTM30-Hillshade&/});

    // Pays-Bas, Espagne, Norvège, Japon : autres couches des services déjà utilisés
    add('libres_nl', 'pdok_2016', 'Pays-Bas — photos aériennes 2016 (PDOK)', 'Pays-Bas', [52.37, 4.9, 15],
        (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, NL) ? '' : `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/2016_ortho25/EPSG:3857/${p2(z)}/${x}/${y}.jpeg`,
        {attr: 'Luchtfoto 2016 © Beeldmateriaal Nederland (PDOK) — CC BY 4.0', ...PDOK, source: 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?request=GetCapabilities&service=WMTS', sourceLabel: 'PDOK — GetCapabilities luchtfotorgb'}, {re: /service\.pdok\.nl\/hwh\/luchtfotorgb\/wmts\/v1_0\/2016_ortho25\//});
    add('calques', 'pdok_ahn', 'Pays-Bas — altitudes du sol (AHN, à superposer)', 'Pays-Bas', [52.1, 5.1, 12],
        (z, x, y) => ov(z >= 6 && z <= 19 && inBox(x, y, z, NL), wms13('https://service.pdok.nl/rws/ahn/wms/v1_0', 'dtm_05m', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'),
        {attr: 'AHN © Rijkswaterstaat (PDOK) — CC0', attrUrl: 'https://www.ahn.nl/', licence: 'CC0 1.0 (Actueel Hoogtebestand Nederland, domaine public)', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
            source: 'https://service.pdok.nl/rws/ahn/wms/v1_0?request=GetCapabilities&service=WMS', sourceLabel: 'PDOK — GetCapabilities AHN'}, {overlay: true, re: /service\.pdok\.nl\/rws\/ahn\//});
    [['ign_es_mtn25', 'primera-edicion-mtn', 'MTN25', 'Espagne — carte au 1:25 000, première édition (IGN)', 'Primera edición del MTN25'],
        ['ign_es_catastrones', 'primera-edicion-mtn', 'catastrones', 'Espagne — cadastres anciens des « catastrones » (IGN)', 'Catastrones'],
        ['ign_es_1997', 'pnoa-historico', 'OLISTAT', 'Photos aériennes 1997-1998, vol OLISTAT (Espagne, IGN)', 'vuelo OLISTAT 1997-1998'],
        ['ign_es_sigpac', 'pnoa-historico', 'SIGPAC', 'Photos aériennes 1997-2003, vol SIGPAC (Espagne, IGN)', 'vuelo SIGPAC 1997-2003']]
        .forEach(([key, svc, layer, label, what]) => add('ign_es', key, label, 'Espagne', [40.42, -3.70, 13],
            (z, x, y) => z < 6 || z > 19 || !inBox(x, y, z, ES) ? '' : wms13(`https://www.ign.es/wms/${svc}`, layer, 'image/jpeg', z, x, y),
            {attr: `${what} cedido por © Instituto Geográfico Nacional de España — CC BY 4.0`, ...IGNES, source: `https://www.ign.es/wms/${svc}?request=GetCapabilities&service=WMS`, sourceLabel: `IGN — GetCapabilities du WMS ${svc}`},
            {re: new RegExp(`www\\.ign\\.es/wms/${svc}\\?.*LAYERS=${layer}&`)}));
    add('libres_no', 'kartverket_raster', 'Norvège — carte topographique classique (Kartverket, raster)', 'Norvège', [59.91, 10.75, 12],
        (z, x, y) => z > 18 || !inBox(x, y, z, NO) ? '' : `https://cache.kartverket.no/v1/wmts/1.0.0/toporaster/default/webmercator/${z}/${y}/${x}.png`, {attr: '© Kartverket', ...KARTVERKET}, {re: /cache\.kartverket\.no\/v1\/wmts\/1\.0\.0\/toporaster\//});
    add('libres_no', 'kartverket_sjo', 'Norvège — cartes marines (Kartverket)', 'Côtes de Norvège', [59.91, 10.75, 11],
        (z, x, y) => z > 18 || !inBox(x, y, z, NO) ? '' : `https://cache.kartverket.no/v1/wmts/1.0.0/sjokartraster/default/webmercator/${z}/${y}/${x}.png`, {attr: '© Kartverket', ...KARTVERKET}, {re: /cache\.kartverket\.no\/v1\/wmts\/1\.0\.0\/sjokartraster\//});
    const gsi = (key, label, id, ext, zmin, zmax, preview, overlay, what) => add(overlay ? 'calques' : 'libres_jp', key, label, 'Japon', preview,
        overlay ? (z, x, y) => ov(z >= zmin && z <= zmax && inBox(x, y, z, JP), `https://cyberjapandata.gsi.go.jp/xyz/${id}/${z}/${x}/${y}.${ext}`)
            : (z, x, y) => z < zmin || z > zmax || !inBox(x, y, z, JP) ? '' : `https://cyberjapandata.gsi.go.jp/xyz/${id}/${z}/${x}/${y}.${ext}`,
        {attr: `出典：国土地理院（地理院タイル・${what}）`, ...GSI}, {overlay: !!overlay, re: new RegExp(`cyberjapandata\\.gsi\\.go\\.jp/xyz/${id}/`)});
    gsi('gsi_relief', 'Japon — altitudes en couleurs (GSI)', 'relief', 'png', 5, 15, [35.36, 138.73, 10], false, '色別標高図');
    gsi('gsi_english', 'Japon — carte en anglais (GSI)', 'english', 'png', 5, 11, [35.68, 139.76, 9], false, 'English');
    gsi('gsi_photo_1979', 'Japon — photos aériennes 1979-1983 (GSI)', 'gazo2', 'jpg', 10, 17, [35.68, 139.76, 14], false, '空中写真 1979〜1983年');
    gsi('gsi_photo_1988', 'Japon — photos aériennes 1988-1990 (GSI)', 'gazo4', 'jpg', 10, 17, [35.68, 139.76, 14], false, '空中写真 1988〜1990年');
    gsi('gsi_photo_1936', 'Japon — photos aériennes 1936-1942 (GSI)', 'ort_riku10', 'png', 13, 18, [35.68, 139.76, 15], false, '空中写真 1936〜1942年頃');
    gsi('gsi_hillshade', 'Japon — relief ombré (GSI, à superposer)', 'hillshademap', 'png', 2, 16, [35.36, 138.73, 10], true, '陰影起伏図');

    // NASA GIBS : autres couches fixes du GetCapabilities EPSG:3857
    const NASAL = (what) => ({attr: `Imagerie NASA (${what}) — services GIBS de la NASA (ESDIS) · domaine public`, attrUrl: 'https://www.earthdata.nasa.gov/gibs',
        licence: 'Domaine public (données de la NASA, sans restriction d’usage ; citation demandée)', licenceUrl: 'https://github.com/nasa-gibs/gibs-api-docs/blob/main/docs/index.md#data-use-guidance-and-acknowledgements',
        source: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml', sourceLabel: 'NASA GIBS — GetCapabilities EPSG:3857'});
    const gibs = (key, label, layer, time, lvl, ext, preview, what, overlay, where) => add(overlay ? 'calques' : 'nasa', key, label, where || `Monde (zoom ${lvl} au plus)`, preview,
        overlay ? (z, x, y) => ov(z <= lvl, `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${time ? time + '/' : ''}GoogleMapsCompatible_Level${lvl}/${z}/${y}/${x}.${ext}`)
            : (z, x, y) => z > lvl ? '' : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${time ? time + '/' : ''}GoogleMapsCompatible_Level${lvl}/${z}/${y}/${x}.${ext}`,
        NASAL(what), {overlay: !!overlay, re: new RegExp(`gibs\\.earthdata\\.nasa\\.gov/.*/${layer}/default/${time ? time + '/' : ''}`)});
    gibs('nasa_weld_1985', 'Landsat/WELD — la Terre vue du ciel en 1985 (NASA)', 'Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual', '1985-12-01', 12, 'jpeg', [39.74, -104.99, 9], 'Landsat WELD 1985');
    gibs('nasa_weld_1990', 'Landsat/WELD — la Terre vue du ciel en 1990 (NASA)', 'Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual', '1990-12-01', 12, 'jpeg', [39.74, -104.99, 9], 'Landsat WELD 1990');
    gibs('nasa_aster_grey', 'Relief du monde en gris (NASA, ASTER GDEM)', 'ASTER_GDEM_Greyscale_Shaded_Relief', '', 12, 'jpeg', [45.9, 6.9, 8], 'ASTER GDEM');
    gibs('nasa_aster_color', 'Relief du monde en couleurs (NASA, ASTER GDEM)', 'ASTER_GDEM_Color_Shaded_Relief', '', 12, 'jpeg', [45.9, 6.9, 8], 'ASTER GDEM');
    gibs('nasa_bm_relief', 'Blue Marble — relief ombré (NASA)', 'BlueMarble_ShadedRelief', '', 8, 'jpeg', [46, 2, 4], 'Blue Marble Shaded Relief');
    [2000, 2005, 2010, 2015, 2020].forEach(yr => gibs(`nasa_pop_${yr}`, `Densité de population en ${yr} (NASA SEDAC, à superposer)`, `GPW_Population_Density_${yr}`, '', 7, 'png', [48.85, 2.35, 5], `SEDAC GPW v4, ${yr}`, true, 'Monde (zoom 7 au plus)'));
    gibs('nasa_urban_1995', 'Villes et agglomérations vers 1995 (NASA SEDAC GRUMP, à superposer)', 'GRUMP_Urban_Extents_Grid_1995', '', 7, 'png', [48.85, 2.35, 5], 'SEDAC GRUMP 1995', true, 'Monde (zoom 7 au plus)');
    ['1970-1980', '1980-1990', '1990-2000'].forEach(p => gibs(`nasa_migr_${p.slice(0, 4)}`, `Migrations nettes ${p} (NASA SEDAC, à superposer)`, `Estimated_Net_Migration_${p}`, '', 7, 'png', [48.85, 2.35, 5], `SEDAC, migrations ${p}`, true, 'Monde (zoom 7 au plus)'));
    gibs('nasa_coast', 'Traits de côte du monde (NASA, à superposer)', 'Coastlines_15m', '', 13, 'png', [47.3, -2.5, 6], 'Coastlines 15m', true, 'Monde');

    // Amériques et Océanie : Québec, Uruguay, Washington DC, États-Unis (USGS, Census, NOAA), Australie
    add('libres_ameriques', 'qc_topo', 'Québec — cartes topographiques officielles (1:1 000 000 → 1:20 000)', 'Québec', [46.81, -71.21, 13],
        (z, x, y) => { if (z < 4 || z > 17 || !inBox(x, y, z, QC)) return ''; const l = z <= 8 ? 'BDGA-1M_Carte_Generale_Couleur_Estompage' : z <= 11 ? 'BDTA-250K' : z === 12 ? 'BDAT-100K' : 'BDTQ-20K';
            return `https://servicesmatriciels.mern.gouv.qc.ca/erdas-iws/ogc/wmts/Cartes_Images/${l}/default/GoogleMapsCompatibleExt2:epsg:3857/${z}/${y}/${x}.jpg`; },
        {attr: '© Gouvernement du Québec — Données Québec (CC BY 4.0)', attrUrl: 'https://www.donneesquebec.ca/', licence: 'CC BY 4.0 (Données Québec)', licenceUrl: 'https://www.donneesquebec.ca/licence/',
            source: 'https://servicesmatriciels.mern.gouv.qc.ca/erdas-iws/ogc/wmts/Cartes_Images?service=WMTS&request=GetCapabilities', sourceLabel: 'Québec (MRNF) — GetCapabilities WMTS'}, {re: /servicesmatriciels\.mern\.gouv\.qc\.ca\//});
    const UYL = {attr: '© Infraestructura de Datos Espaciales (IDE) — Presidencia de la República Oriental del Uruguay', attrUrl: 'https://www.gub.uy/infraestructura-datos-espaciales/',
        licence: 'Licence de données ouvertes de l’Uruguay (usage libre, même commercial, en citant la source)', licenceUrl: 'https://www.gub.uy/infraestructura-datos-espaciales/terminos-y-condiciones-de-uso',
        source: 'https://mapas.ide.uy/geoserver-raster/ortofotos/ows?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'IDE Uruguay — GetCapabilities (Fees : none)'};
    add('libres_ameriques', 'uy_1966', 'Uruguay — photos aériennes de 1966', 'Uruguay', [-34.9, -56.16, 14],
        (z, x, y) => z < 7 || z > 18 || !inBox(x, y, z, UY) ? '' : wms13('https://mapas.ide.uy/geoserver-raster/ortofotos/ows', 'ortofoto_1966', 'image/jpeg', z, x, y), UYL, {re: /mapas\.ide\.uy\/.*LAYERS=ortofoto_1966&/});
    add('libres_ameriques', 'uy_actuel', 'Uruguay — photos aériennes nationales 2017-2018', 'Uruguay', [-34.9, -56.16, 15],
        (z, x, y) => z < 7 || z > 19 || !inBox(x, y, z, UY) ? '' : wms13('https://mapas.ide.uy/geoserver-raster/ortofotos/ows', 'ortofoto_nacional', 'image/jpeg', z, x, y), UYL, {re: /mapas\.ide\.uy\/.*LAYERS=ortofoto_nacional&/});
    add('libres_ameriques', 'dc_1927', 'Washington DC — photos aériennes de 1927', 'Washington DC (États-Unis)', [38.897, -77.036, 15],
        (z, x, y) => z < 11 || z > 19 || !inBox(x, y, z, DC) ? '' : agsImg('https://imagery.dcgis.dc.gov/dcgis/rest/services/Ortho/Ortho_1927/ImageServer', 'exportImage', 'jpgpng', z, x, y),
        {attr: 'Ortho 1927 © District of Columbia — Open Data DC (CC BY 4.0)', attrUrl: 'https://opendata.dc.gov/', ...CCBY, source: 'https://imagery.dcgis.dc.gov/dcgis/rest/services/Ortho/Ortho_1927/ImageServer?f=pjson', sourceLabel: 'DC GIS — fiche du service (licenseInfo : CC BY 4.0)'},
        {re: /imagery\.dcgis\.dc\.gov\//});
    add('usgs', 'usgs_naip', 'États-Unis — photos aériennes NAIP (USGS, récentes)', 'États-Unis', [39.10, -94.58, 15],
        (z, x, y) => z < 12 || z > 19 || !inBox(x, y, z, US) ? '' : agsImg('https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer', 'exportImage', 'jpgpng', z, x, y),
        {attr: 'USGS The National Map — NAIP Plus (USDA) · domaine public', ...USGS, source: 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer?f=pjson', sourceLabel: 'The National Map — USGSNAIPPlus'}, {re: /imagery\.nationalmap\.gov\//});
    add('calques', 'tiger_2010', 'États-Unis — comtés et États en 2010 (Census, à superposer)', 'États-Unis', [39.74, -104.99, 8],
        (z, x, y) => ov(z >= 5 && z <= 14 && inBox(x, y, z, US), wms13('https://tigerweb.geo.census.gov/arcgis/services/TIGERweb/tigerWMS_Census2010/MapServer/WMSServer', '3,1,0', 'image/png', z, x, y) + '&TRANSPARENT=TRUE'),
        {attr: 'U.S. Census Bureau — TIGERweb (recensement 2010) · domaine public', attrUrl: 'https://tigerweb.geo.census.gov/', licence: 'Domaine public (gouvernement fédéral des États-Unis)', licenceUrl: 'https://www.census.gov/about/policies/open-gov/open-data.html',
            source: 'https://tigerweb.geo.census.gov/arcgis/services/TIGERweb/tigerWMS_Census2010/MapServer/WMSServer?request=GetCapabilities&service=WMS', sourceLabel: 'TIGERweb — GetCapabilities'}, {overlay: true, re: /tigerweb\.geo\.census\.gov\//});
    add('libres_ameriques', 'noaa_charts', 'États-Unis — cartes marines (NOAA, pas pour la navigation)', 'Côtes et lacs des États-Unis', [40.6, -74.0, 11],
        (z, x, y) => z < 4 || z > 18 || !inBox(x, y, z, NOAA_US) ? '' : `https://gis.charttools.noaa.gov/arcgis/rest/services/MarineChart_Services/NOAACharts/MapServer/tile/${z - 2}/${y}/${x}`,
        {attr: 'NOAA Office of Coast Survey — cartes marines · domaine public · pas pour la navigation', attrUrl: 'https://nauticalcharts.noaa.gov/', licence: 'Domaine public (gouvernement fédéral des États-Unis)', licenceUrl: 'https://www.noaa.gov/disclaimer',
            source: 'https://gis.charttools.noaa.gov/arcgis/rest/services/MarineChart_Services/NOAACharts/MapServer?f=pjson', sourceLabel: 'NOAA — fiche du service (niveaux de zoom décalés de 2)'}, {re: /gis\.charttools\.noaa\.gov\//});
    add('libres_ameriques', 'ga_base', 'Australie — carte nationale (Geoscience Australia)', 'Australie', [-33.87, 151.21, 9],
        (z, x, y) => z > 13 || !inBox(x, y, z, AUS) ? '' : `https://services.ga.gov.au/gis/rest/services/NationalBaseMap/MapServer/tile/${z}/${y}/${x}`,
        {attr: '© Commonwealth of Australia (Geoscience Australia) — CC BY 4.0', attrUrl: 'https://www.ga.gov.au/', licence: 'CC BY 4.0 (Geoscience Australia)', licenceUrl: 'https://www.ga.gov.au/copyright',
            source: 'https://services.ga.gov.au/gis/rest/services/NationalBaseMap/MapServer?f=pjson', sourceLabel: 'Geoscience Australia — fiche du service (copyrightText : CC BY 4.0)'}, {re: /services\.ga\.gov\.au\//});
    // cinquième liste du 2026-12-18 : Suède, Islande, province de Turin, Taïwan, Mexique (GetCapabilities lus, une tuile essayée)
    const SE = [10.5, 55.2, 24.2, 69.1], IS = [-24.6, 63.2, -13.3, 66.6], TO = [6.61, 44.57, 8.18, 45.74], TW = [119.3, 21.8, 122.1, 25.4], MX = [-118.5, 14.4, -86.6, 32.8];
    const SEL = {attr: '© Lantmäteriet (CC0) — service : Länsstyrelsen', attrUrl: 'https://lantmateriet.se/en/geodata/geodata-products/open-data', licence: 'CC0 (données ouvertes de Lantmäteriet) ; service des Länsstyrelser : copie et diffusion libres en citant Länsstyrelsen',
        licenceUrl: 'https://lantmateriet.se/en/geodata/geodata-products/open-data', source: 'https://www.lansstyrelsen.se/nationellt-innehall/om-oss/vara-tjanster/oppna-data.html', sourceLabel: 'Länsstyrelsen — données ouvertes (service ImageServer, export en Web Mercator)'};
    add('libres_europe', 'se_generalstab', 'Suède — carte de l’état-major (Generalstabskartan, 1859-1979)', 'Suède', [59.33, 18.07, 12],
        (z, x, y) => z < 6 || z > 17 || !inBox(x, y, z, SE) ? '' : agsImg('https://ext-geodata-raster.lansstyrelsen.se/arcgis/rest/services/RasterNationellt/lst_ext_generalstabskartan/ImageServer', 'exportImage', 'jpgpng', z, x, y), SEL, {re: /lansstyrelsen\.se\/.*lst_ext_generalstabskartan\//});
    add('libres_europe', 'se_ekonomiska', 'Suède — carte économique avec les fermes (Ekonomiska kartan, 1935-1978)', 'Suède', [59.86, 17.64, 14],
        (z, x, y) => z < 10 || z > 18 || !inBox(x, y, z, SE) ? '' : agsImg('https://ext-geodata-raster.lansstyrelsen.se/arcgis/rest/services/RasterNationellt/lst_ext_ekonomiska_kartan/ImageServer', 'exportImage', 'jpgpng', z, x, y), SEL, {re: /lansstyrelsen\.se\/.*lst_ext_ekonomiska_kartan\//});
    const ISL = {attr: '© Náttúrufræðistofnun Íslands (ex-Landmælingar Íslands) — CC BY 4.0', attrUrl: 'https://www.natt.is/en/resources/open-data', licence: 'CC BY 4.0 (Náttúrufræðistofnun Íslands, données ouvertes)', licenceUrl: 'https://www.natt.is/en/resources/open-data',
        source: 'https://gis.natt.is/mapcache/web-mercator/wms?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Náttúrufræðistofnun — GetCapabilities (mapcache Web Mercator)'};
    [['is_dana', 'LMI_raster:Atlas_50', 'Islande — cartes de l’état-major danois au 1:50 000 (1900-1940)', 12], ['is_atlas', 'LMI_raster:atlas', 'Islande — atlas au 1:100 000 (cartes danoises anciennes)', 10], ['is_ams', 'AMS', 'Islande — cartes de l’Army Map Service au 1:50 000', 12]]
        .forEach(([key, layer, label, pz]) => add('libres_europe', key, label, 'Islande', [64.14, -21.94, pz],
            (z, x, y) => z < 5 || z > 16 || !inBox(x, y, z, IS) ? '' : wms11('https://gis.natt.is/mapcache/web-mercator/wms', layer, 'image/png', z, x, y), ISL, {re: new RegExp(`gis\\.natt\\.is\\/.*LAYERS=${layer}&`)}));
    add('libres_europe', 'torino_igm1934', 'Province de Turin — carte IGM au 1:25 000 (1922-1934)', 'Province de Turin (Italie)', [45.07, 7.69, 13],
        (z, x, y) => z < 9 || z > 17 || !inBox(x, y, z, TO) ? '' : wms11('https://geomap.reteunitaria.piemonte.it/mapproxy/service', 'pvto_igm25_1934', 'image/png', z, x, y),
        {attr: 'Carta IGM impianto storico 1922-1934 © Città metropolitana di Torino — CC BY 4.0', attrUrl: 'https://www.cittametropolitana.torino.it/', ...CCBY,
            source: 'https://geomap.reteunitaria.piemonte.it/WEBCAT/CAPABILITIES/wms_pvto_igm25_1934.xml', sourceLabel: 'Geoportale Piemonte — GetCapabilities (fiche INSPIRE : CC BY 4.0)'}, {re: /geomap\.reteunitaria\.piemonte\.it\/.*LAYERS=pvto_igm25_1934&/});
    add('libres_monde', 'tw_emap', 'Taïwan — carte générale (NLSC, données ouvertes)', 'Taïwan', [25.04, 121.51, 12],
        (z, x, y) => z < 7 || z > 15 || !inBox(x, y, z, TW) ? '' : `https://wmts.nlsc.gov.tw/wmts/EMAP5_OPENDATA/default/EPSG:3857/${z}/${y}/${x}`,
        {attr: '© National Land Surveying and Mapping Center (NLSC), Taïwan — Open Government Data License 1.0', attrUrl: 'https://maps.nlsc.gov.tw/', licence: 'Open Government Data License, version 1.0 (Taïwan, compatible CC BY 4.0)', licenceUrl: 'https://data.gov.tw/license',
            source: 'https://wmts.nlsc.gov.tw/wmts?SERVICE=WMTS&REQUEST=GetCapabilities', sourceLabel: 'NLSC — GetCapabilities WMTS (couche EMAP5_OPENDATA)'}, {re: /wmts\.nlsc\.gov\.tw\//});
    const MXL = {attr: 'Fuente: INEGI — Mapa Digital de México', attrUrl: 'https://www.inegi.org.mx/', licence: 'Termes de libre usage de l’INEGI : copier, diffuser et adapter, en citant « Fuente: INEGI »', licenceUrl: 'https://www.inegi.org.mx/inegi/terminos.html',
        source: 'https://gaia.inegi.org.mx/NLB/tunnel/wms/wms61?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'INEGI — GetCapabilities (Fees : none)'};
    add('libres_ameriques', 'mx_orto', 'Mexique — photos aériennes au 1:10 000 (INEGI)', 'Mexique', [19.43, -99.13, 15],
        (z, x, y) => z < 8 || z > 18 || !inBox(x, y, z, MX) ? '' : wms13('https://gaia.inegi.org.mx/NLB/tunnel/wms/wms61', 'Ortofotos', 'image/jpeg', z, x, y), MXL, {re: /gaia\.inegi\.org\.mx\/.*LAYERS=Ortofotos&/});
    add('libres_ameriques', 'mx_relief', 'Mexique — relief en couleurs (INEGI)', 'Mexique', [19.43, -99.13, 8],
        (z, x, y) => z < 4 || z > 14 || !inBox(x, y, z, MX) ? '' : wms13('https://gaia.inegi.org.mx/NLB/tunnel/wms/wms61', 'Hipsografico', 'image/png', z, x, y), MXL, {re: /gaia\.inegi\.org\.mx\/.*LAYERS=Hipsografico&/});
    // sixième liste du 2026-12-18 : Norvège (cartes des amt), Luxembourg 1967, Flandre 1971 et 1979-1990, Nimègue (GetCapabilities lus, une tuile essayée)
    const LUX = [5.72, 49.43, 6.55, 50.19], VL = [2.53, 50.68, 5.92, 51.52];
    add('libres_no', 'no_amt', 'Norvège — cartes des amt (comtés), 1826-1917 (Kartverket)', 'Norvège', [59.91, 10.75, 11],
        (z, x, y) => z < 5 || z > 15 || !inBox(x, y, z, NO) ? '' : wms13('https://wms.geonorge.no/skwms1/wms.historiskekart', 'amt1', 'image/png', z, x, y),
        {attr: '© Kartverket — cartes historiques des amt', ...KARTVERKET, source: 'https://wms.geonorge.no/skwms1/wms.historiskekart?request=GetCapabilities&service=WMS', sourceLabel: 'Kartverket — GetCapabilities (couche amt1)'}, {re: /wms\.geonorge\.no\/skwms1\/wms\.historiskekart/});
    add('libres_europe', 'lu_1967', 'Luxembourg — photos aériennes de 1967', 'Luxembourg', [49.61, 6.13, 13],
        (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, LUX) ? '' : wms13('https://wms.inspire.geoportail.lu/geoserver/oi/wms', 'OI_OrthoimageCoverage_RGB_1967', 'image/jpeg', z, x, y),
        {attr: '© Administration du cadastre et de la topographie (ACT), Luxembourg — CC0', attrUrl: 'https://act.public.lu/', licence: 'CC0 1.0 (domaine public, data.public.lu)', licenceUrl: 'https://data.public.lu/en/datasets/inspire-annex-ii-theme-orthoimagery-orthoimagecoverage-1967/',
            source: 'https://wms.inspire.geoportail.lu/geoserver/oi/wms?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Géoportail Luxembourg — GetCapabilities INSPIRE (No fees, no restrictions)'}, {re: /wms\.inspire\.geoportail\.lu\/.*OI_OrthoimageCoverage_RGB_1967/});
    const VLL = {attr: 'Bron: Orthofotomozaïek Vlaanderen, Digitaal Vlaanderen', attrUrl: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/luchtopnamen/kleinschalige-zomerluchtopnamen',
        licence: 'Gebruiksrecht des services géographiques de Digitaal Vlaanderen : gratuit pour tous, données ouvertes de Flandre, en citant la source', licenceUrl: 'https://www.vlaanderen.be/digitaal-vlaanderen/onze-diensten-en-platformen/geografische-webdiensten/gebruiksrecht-en-privacyverklaring-geografische-webdiensten',
        source: 'https://geo.api.vlaanderen.be/OKZ/wmts?SERVICE=WMTS&REQUEST=GetCapabilities', sourceLabel: 'Digitaal Vlaanderen — GetCapabilities WMTS OKZ (GoogleMapsVL)'};
    [['vl_1971', 'okzpan71vl', 'Flandre — photos aériennes de 1971 (noir et blanc)'], ['vl_1979', 'okzrgb79_90vl', 'Flandre — photos aériennes en couleurs 1979-1990']]
        .forEach(([key, layer, label]) => add('libres_europe', key, label, 'Flandre (Belgique)', [51.05, 3.72, 13],
            (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, VL) ? '' : `https://geo.api.vlaanderen.be/OKZ/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=${layer}&STYLE=&FORMAT=image/png&TILEMATRIXSET=GoogleMapsVL&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
            VLL, {re: new RegExp(`geo\\.api\\.vlaanderen\\.be/OKZ/.*LAYER=${layer}&`)}));
    // Nimègue : le GetCapabilities n'annonce que EPSG:28992 et 4326, mais le serveur rend bien les tuiles en EPSG:3857 (essayé pour chaque carte)
    [['1639', 'plan de Van Geelkercken', [5.854, 51.84, 5.877, 51.853]], ['1850', 'carte topographique', [5.752, 51.805, 5.892, 51.868]], ['1871', 'carte des eaux', [5.812, 51.839, 5.929, 51.891]],
        ['1879', 'carte', [5.754, 51.788, 5.969, 51.881]], ['1897a', 'plan de la ville', [5.846, 51.834, 5.885, 51.854]], ['1897b', 'plan de la ville', [5.84, 51.828, 5.89, 51.855]],
        ['1908', 'plan de Thieme', [5.843, 51.821, 5.886, 51.856]], ['1910', 'carte topographique', [5.753, 51.776, 5.902, 51.89]], ['1925', 'plan de la ville', [5.831, 51.818, 5.903, 51.856]],
        ['1927', 'plan de Geurts', [5.796, 51.799, 5.917, 51.863]], ['1930', 'carte topographique', [5.752, 51.775, 5.901, 51.89]], ['1938', 'plan de Deckers', [5.794, 51.795, 5.918, 51.867]],
        ['1950', 'plan de Van Diehlen', [5.708, 51.719, 5.994, 51.868]], ['1957', 'carte topographique', [5.748, 51.757, 5.897, 51.927]], ['1967', 'carte topographique', [5.748, 51.758, 5.897, 51.926]],
        ['1977', 'carte topographique', [5.749, 51.758, 5.897, 51.926]]]
        .forEach(([yr, what, box]) => add('libres_nl', `nij_${yr}`, `Nimègue — ${what}, ${yr.replace(/^(\d+)([ab])$/, '$1 ($2)')}`, 'Nimègue (Pays-Bas)', [51.8465, 5.8645, 14],
            (z, x, y) => z < 11 || z > 19 || !inBox(x, y, z, box) ? '' : wms13('https://services.nijmegen.nl/geoservices/wms/extern_Historie_raster', `${yr}.ecw`, 'image/png', z, x, y),
            {attr: `Historische kaart ${yr} © Gemeente Nijmegen — CC BY 4.0`, attrUrl: 'https://www.nijmegen.nl/', ...CCBY, licenceUrl: 'https://data.overheid.nl/dataset/odn-historische-kaart-1957--topogr--kaart-',
                source: 'https://services.nijmegen.nl/geoservices/wms/extern_Historie_raster?SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Gemeente Nijmegen — GetCapabilities (fiches data.overheid.nl : CC BY 4.0)'},
            {re: new RegExp(`services\\.nijmegen\\.nl/.*LAYERS=${yr}\\.ecw&`)}));
    // septième liste du 2026-12-18 : Haut-Adige, Toscane (CASTORE), Émilie-Romagne 1853, Wallonie (fiches de licence lues, une tuile essayée)
    const BZ = [10.37, 46.17, 12.53, 47.14], TOS = [9.55, 42.16, 12.48, 44.51], ER = [8.96, 43.54, 13.12, 45.23], WAL = [2.65, 49.42, 6.66, 51.12];
    const BZL = {attr: 'Provincia autonoma di Bolzano – Alto Adige / Autonome Provinz Bozen – Südtirol (CC0)', attrUrl: 'https://geoservices.buergernetz.bz.it/',
        licence: 'CC0 1.0 (Province autonome de Bolzano : « Im Allgemeinen unterliegt die Nutzung der Daten der Lizenz CC0 »)', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        source: 'https://geonetwork1.civis.bz.it/geonetwork/srv/api/records/p_bz:Cadastre-Historical', sourceLabel: 'Géocatalogue du Haut-Adige — fiche du service (licence CC0)'};
    const bzTile = layer => (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, BZ) ? '' : `https://geoservices.buergernetz.bz.it/mapproxy/root/wmts/${layer}/EPSG_3857/${String(z).padStart(2, '0')}/${x}/${y}.png`;
    add('libres_europe', 'bz_1858', 'Haut-Adige — cadastre franciscéen de 1858', 'Haut-Adige (Italie)', [46.498, 11.354, 16], bzTile('p_bz-Cadastre-Historical:Cadastre1858-Map'), BZL, {re: /buergernetz\.bz\.it\/.*Cadastre1858-Map\//});
    [['bz_1982', 'Aerial-1982-1985-BW', '1982-1985'], ['bz_1989', 'Aerial-1989-1990-RGB', '1989-1990'], ['bz_1992', 'Aerial-1992-1997-BW', '1992-1997'], ['bz_1999', 'Aerial-1999-RGB', '1999'], ['bz_2003', 'Aerial-2003-BW', '2003']]
        .forEach(([key, layer, yr]) => add('libres_europe', key, `Haut-Adige — photos aériennes ${yr}`, 'Haut-Adige (Italie)', [46.498, 11.354, 14], bzTile(`p_bz-Orthoimagery:${layer}`),
            {...BZL, source: 'https://geonetwork1.civis.bz.it/geonetwork/srv/api/records/p_bz:Orthoimagery', sourceLabel: 'Géocatalogue du Haut-Adige — fiche des orthophotos (licence CC0)'}, {re: new RegExp(`buergernetz\\.bz\\.it/.*Orthoimagery:${layer}/`)}));
    const TOSL = {attr: 'Regione Toscana — Progetto CASTORE (Archivi di Stato toscani)', attrUrl: 'https://www.regione.toscana.it/castore',
        licence: 'Regione Toscana : « Nessuna condizione applicabile » (aucune condition d’usage), service sous licence Creative Commons', licenceUrl: 'https://www502.regione.toscana.it/geonetwork/srv/eng/csw?service=CSW&version=2.0.2&request=GetRecordById&outputSchema=http://www.isotc211.org/2005/gmd&elementSetName=full&id=r_toscan:1c69c93d-339f-423f-bedd-300d2dd6c824',
        source: 'https://www502.regione.toscana.it/wmsraster/com.rt.wms.RTmap/wms?map=wmscastore&SERVICE=WMS&REQUEST=GetCapabilities', sourceLabel: 'Regione Toscana — GetCapabilities CASTORE (Fees : none)'};
    const castore = (layers, zmin, zmax) => (z, x, y) => z < zmin || z > zmax || !inBox(x, y, z, TOS) ? '' : wms13('https://www502.regione.toscana.it/wmsraster/com.rt.wms.RTmap/wms?map=wmscastore', layers, 'image/png', z, x, y).replace('?map=wmscastore?', '?map=wmscastore&');
    add('libres_europe', 'tos_catasto', 'Toscane — cadastre léopoldin et cadastres d’avant 1860 (CASTORE)', 'Toscane (Italie)', [43.7696, 11.2558, 15], castore('r_toscan_cst_riempimento_raster,r_toscan_cst_fogli', 15, 19), TOSL, {re: /regione\.toscana\.it\/.*map=wmscastore.*LAYERS=r_toscan_cst_riempimento_raster,r_toscan_cst_fogli&/});
    add('libres_europe', 'tos_inghirami', 'Toscane — carte géométrique d’Inghirami (1830)', 'Toscane (Italie)', [43.7696, 11.2558, 10], castore('r_toscan_cst_inghirami', 7, 14), TOSL, {re: /regione\.toscana\.it\/.*map=wmscastore.*LAYERS=r_toscan_cst_inghirami&/});
    add('libres_europe', 'er_1853', 'Émilie-Romagne — carte autrichienne de 1828-1853', 'Émilie-Romagne (Italie)', [44.646, 10.925, 13],
        (z, x, y) => z < 8 || z > 16 || !inBox(x, y, z, ER) ? '' : wms13('https://servizigis.regione.emilia-romagna.it/wms/carta_storica_regionale_1853', 'carta_storica_regionale_1853', 'image/png', z, x, y) + '&TRANSPARENT=FALSE&BGCOLOR=0xFFFFFF',
        {attr: 'Carta Storica Regionale © Regione Emilia-Romagna — CC BY 4.0', attrUrl: 'https://geoportale.regione.emilia-romagna.it/', ...CCBY, licenceUrl: 'https://geoportale.regione.emilia-romagna.it/catalogo/dati-cartografici/cartografia-di-base/cartografia-storica/layer',
            source: 'https://geoportale.regione.emilia-romagna.it/servizi/servizi-ogc/elenco-capabilities-dei-servizi-wms/cartografia-di-base/service-25', sourceLabel: 'Géoportail Émilie-Romagne — fiche de la carte et du service (CC BY 4.0)'}, {re: /servizigis\.regione\.emilia-romagna\.it\/wms\/carta_storica_regionale_1853/});
    [['wa_1971', 'ORTHO_1971', 'Wallonie — photos aériennes de 1971', 'https://metawal.wallonie.be/geonetwork/srv/api/records/3059d00d-9666-4a90-b606-88bbd861dd83'],
        ['wa_1994', 'ORTHO_1994_2000', 'Wallonie — photos aériennes 1994-2000', 'https://metawal.wallonie.be/geonetwork/srv/api/records/7dcee71f-9117-49d2-a9c2-695b1590c0a6']]
        .forEach(([key, svc, label, rec]) => add('libres_europe', key, label, 'Wallonie (Belgique)', [50.633, 5.57, 14],
            (z, x, y) => z < 8 || z > 19 || !inBox(x, y, z, WAL) ? '' : wms13(`https://geoservices.wallonie.be/arcgis/services/IMAGERIE/${svc}/MapServer/WMSServer`, '0', 'image/jpeg', z, x, y),
            {attr: '© Service public de Wallonie (SPW)', attrUrl: 'https://geoportail.wallonie.be/',
                licence: 'SPW : données gratuites « pour toute finalité », publication permise via un service web (CPU Type C)' + (key === 'wa_1994' ? ' ; fiche INSPIRE : CC BY 4.0' : ''), licenceUrl: rec,
                source: `https://geoservices.wallonie.be/arcgis/services/IMAGERIE/${svc}/MapServer/WMSServer?SERVICE=WMS&REQUEST=GetCapabilities`, sourceLabel: 'SPW — GetCapabilities et fiche Metawal'}, {re: new RegExp(`geoservices\\.wallonie\\.be/.*IMAGERIE/${svc}/`)}));
    Object.assign(PREVIEW_AT, {berlin_1938: [52.55, 13.3, 14], hel_1954: [60.24, 24.95, 13], hel_1961: [60.27, 25.15, 13]});
    FONDS.forEach(f => { if (PREVIEW_AT[f.key]) f.preview = PREVIEW_AT[f.key]; });
    const CATS = [
        {id: 'calques', label: 'Couches à superposer (mode Superposition)'},
        {id: 'libres_fr', label: 'France — IGN et BRGM en plus (Licence Ouverte)'},
        {id: 'libres_fr_villes', label: 'France — villes et régions (photos et cartes anciennes)'},
        {id: 'libres_europe', label: 'Europe — fonds libres'},
        {id: 'libres_ch', label: 'Suisse — swisstopo et canton de Zurich (géodonnées gratuites)'},
        {id: 'libres_no', label: 'Norvège — Kartverket (CC BY 4.0)'},
        {id: 'libres_jp', label: 'Japon — GSI (tuiles du GSI)'},
        {id: 'libres_nl', label: 'Pays-Bas — PDOK et Nimègue (CC BY 4.0)'},
        {id: 'libres_de', label: 'Allemagne — basemap.de et Länder (licences libres)'},
        {id: 'libres_ameriques', label: 'Amériques et Océanie — États-Unis, Québec, Mexique, Uruguay, Australie'},
        {id: 'libres_monde', label: 'Monde et thèmes — relief, géologie, mers, occupation du sol, Afrique'},
    ];
    // déjà dans l'app : on ne fait qu'ajouter leur attribution et leur licence (lues aussi le 2026-11-25)
    const EXISTING = [
        {keys: ['swisstopo_dufour', 'swisstopo_siegfried', 'swisstopo'], label: 'Swisstopo — Carte Dufour, Carte Siegfried, carte nationale', where: 'Suisse',
            attr: '© swisstopo', licence: 'Géodonnées gratuites de swisstopo (OGD) : usage libre, même commercial, en citant la source', licenceUrl: 'https://www.swisstopo.admin.ch/fr/conditions-geodonnees', source: 'https://www.geo.admin.ch/fr/conditions-generales-dutilisation-fsdi', sourceLabel: 'geo.admin.ch — conditions d’utilisation'},
        {keys: ['nls_6inch', 'nls_natgrid', 'nls_25inch', 'nls_1inch', 'gsgs3906', 'london_1940s'], label: 'Cartes anciennes de la National Library of Scotland', where: 'Écosse, Angleterre, Pays de Galles',
            attr: 'Cartes : National Library of Scotland — usage dans une application à confirmer auprès de la NLS', licence: 'À confirmer : la NLS demande qu’on lui confirme d’abord l’usage de ses tuiles dans une application (geo@nls.uk) ; masquées au départ', licenceUrl: 'https://geo.nls.uk/maps/api/', source: 'https://maps.nls.uk/', sourceLabel: 'maps.nls.uk'},
        {keys: ['usgs_topo', 'usgs_imagery'], label: 'USGS — The National Map (topographie et images actuelles)', where: 'États-Unis',
            attr: 'USGS The National Map · domaine public', licence: 'Domaine public (gouvernement fédéral des États-Unis)', licenceUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits', source: 'https://www.usgs.gov/programs/national-geospatial-program/national-map', sourceLabel: 'usgs.gov — The National Map'},
        {keys: ['offline'], label: 'Hors ligne : carte du monde Natural Earth + contours des communes', where: 'Monde, sans Internet',
            attr: 'Made with Natural Earth (domaine public) · communes : contours de ta base', licence: 'Domaine public (Natural Earth 4.1.0, 1:50 m, via world-atlas 2.0.2, licence ISC)', licenceUrl: 'https://www.naturalearthdata.com/about/terms-of-use/', source: 'https://www.naturalearthdata.com/', sourceLabel: 'naturalearthdata.com'},
    ];
    const ESRI_KEYS = ['light', 'minimal', 'roads', 'dark', 'satellite', 'esri_topo', 'esri_street', 'esri_ocean', 'esri_natgeo', 'esri_physical', 'esri_relief'];
    const ESRI_TERMS = 'https://www.esri.com/en-us/legal/terms/full-master-agreement';
    // refusés comme fonds (licence pas assez claire, service non officiel ou adresse invérifiable) : un lien seulement
    const LINKS_ONLY = [
        {label: 'Topotijdreis — 200 ans de cartes des Pays-Bas (Kadaster)', url: 'https://www.topotijdreis.nl/', why: 'aucune licence ouverte trouvée pour ces tuiles (servies par Esri/ArcGIS Online) : lien seulement'},
        {label: 'Geoportail Luxembourg — cartes et photos anciennes', url: 'https://map.geoportail.lu/', why: 'le service « opendata » est en CC0, mais aucune licence n’est indiquée pour les cartes anciennes (fiches du géocatalogue sans licence) : lien seulement'},
        {label: 'USGS topoView — cartes topographiques anciennes des États-Unis (1884-2006)', url: 'https://ngmdb.usgs.gov/topoview/', why: 'domaine public, mais pas de service de tuiles officiel de l’USGS (celui qui existe est hébergé par Esri) : lien seulement'},
        {label: 'Sentinel-2 cloudless (EOX)', url: 'https://s2maps.eu/', why: 'l’image 2016 est en CC BY 4.0, mais le service de tuiles d’EOX n’est gratuit que pour un usage non commercial et le nom de la couche 2016 n’a pas pu être vérifié : pas ajouté'},
        {label: 'Mémoire des hommes — cartes anciennes du Service historique de la Défense', url: 'https://www.memoiredeshommes.defense.gouv.fr/territoires-expeditions/cartographie-francaise/atlas-geographique/cartes-locales-regionales-et-generales', why: 'réutilisation par un contrat de licence à signer (gratuit sans données personnelles, ou payant), pas une licence ouverte : lien seulement'},
        {label: 'David Rumsey Map Collection — cartes anciennes du monde', url: 'https://www.davidrumsey.com/', why: 'licence non commerciale (CC BY-NC-SA) : pas assez libre pour un fond, lien seulement'},
        {label: 'LINZ Basemaps — Nouvelle-Zélande', url: 'https://basemaps.linz.govt.nz/', why: 'données en CC BY 4.0, mais les tuiles demandent une clé : pas ajouté'},
        {label: 'Lantmäteriet — cartes de la Suède', url: 'https://www.lantmateriet.se/en/geodata/geodata-products/product-list/topographic-web-map-view-service/', why: 'données ouvertes, mais il faut un compte et une clé pour les tuiles : pas ajouté'},
        {label: 'Maanmittauslaitos — cartes de la Finlande', url: 'https://www.maanmittauslaitos.fi/en/maps-and-spatial-data/datasets-and-interfaces/general-information-about-interface-services', why: 'données ouvertes, mais les tuiles demandent une clé (api-key) : pas ajouté'},
        {label: 'Dataforsyningen — cartes du Danemark', url: 'https://dataforsyningen.dk/', why: 'données ouvertes, mais il faut un compte et un jeton (token) : pas ajouté'},
        {label: 'Communauté valencienne — photos aériennes anciennes (ICV)', url: 'https://idev.gva.es/servicios-web', why: 'le service de tuiles marche en Web Mercator, mais aucune licence n’est indiquée dans sa fiche : lien seulement'},
        {label: 'Argenmap — carte de l’Argentine (IGN Argentine)', url: 'https://www.ign.gob.ar/', why: 'le service de tuiles marche en Web Mercator, mais sa licence n’a pas été trouvée (d’autres cartes de l’IGN sont non commerciales) : lien seulement'},
        {label: 'OpenSeaMap — balises et phares en mer', url: 'https://map.openseamap.org/', why: 'adresse des tuiles connue (code officiel), mais leurs conditions d’usage des tuiles n’ont pas pu être lues : lien seulement'},
        // essayés le 2026-12-18 (troisième passage) et pas ajoutés
        {label: 'Wikimedia Maps', url: 'https://foundation.wikimedia.org/wiki/Policy:Maps_Terms_of_Use', why: 'leurs conditions interdisent l’usage par des services extérieurs à Wikimedia : le fond « Wikimedia » montre maintenant OpenStreetMap et il est masqué au départ'},
        {label: 'OneMap — cartes de Singapour', url: 'https://www.onemap.gov.sg/', why: 'il faut s’inscrire pour utiliser les tuiles : pas ajouté'},
        {label: 'Cartes de Hong Kong (Lands Department)', url: 'https://portal.csdi.gov.hk/', why: 'leur logo doit être affiché sur la carte : pas ajouté'},
        {label: 'Sarre et Hesse — photos aériennes anciennes', url: 'https://geoportal.saarland.de/', why: 'pas de projection Web Mercator dans leurs services : pas ajouté'},
        {label: 'Lettonie — cartes anciennes (LĢIA)', url: 'https://www.lgia.gov.lv/', why: 'il faut un compte : pas ajouté'},
        {label: 'Toscane — photos aériennes anciennes (OFC, 1954-1996)', url: 'https://www502.regione.toscana.it/geoscopio/', why: 'licence contradictoire : CC BY dans les fiches, CC BY-NC-ND sur l’ancienne page de la Région : pas ajouté'},
        {label: 'SLUB Dresde — cartes anciennes', url: 'https://www.deutschefotothek.de/', why: 'une carte à la fois, sans licence pour des tuiles : lien seulement'},
        {label: 'Canton de Zurich — autres cartes anciennes', url: 'https://maps.zh.ch/', why: 'ces cartes sont sous droit de swisstopo, pas en données libres : seule la carte Wild est ajoutée'},
        {label: 'Corse — plans terriers (IGN)', url: 'https://www.geoportail.gouv.fr/', why: 'données de la Collectivité de Corse, sans licence propre indiquée : pas ajouté'},
        {label: 'Cartes marines du SHOM', url: 'https://data.shom.fr/', why: 'service soumis à abonnement : pas ajouté'},
        {label: 'Images satellite SPOT et Pléiades (IGN)', url: 'https://www.geoportail.gouv.fr/', why: 'licence Dinamis pas assez claire pour une app : pas ajouté'},
        {label: 'Brest métropole — photos aériennes 1929-1999', url: 'https://geo.brest-metropole.fr/', why: 'seulement en Lambert-93, pas en Web Mercator : pas ajouté'},
        {label: 'New York — photos aériennes anciennes (NYC)', url: 'https://maps.nyc.gov/', why: 'le service a déménagé vers un portail qui demande une clé : pas ajouté'},
        {label: 'Vicmap — cartes de l’État de Victoria (Australie)', url: 'https://base.maps.vic.gov.au/', why: 'licence payante : pas ajouté'},
        {label: 'Nouvelle-Galles du Sud et Queensland — photos aériennes anciennes', url: 'https://portal.spatial.nsw.gov.au/', why: 'licence pas indiquée, ou service bientôt fermé (Queensland) : pas ajouté'},
        {label: 'Canada — photos aériennes anciennes (NAPL)', url: 'https://natural-resources.canada.ca/', why: 'le service marche, mais sa licence n’a pas pu être lue (site open.canada.ca inaccessible) : pas ajouté'},
        {label: 'Utrecht et Berne — photos et plans anciens', url: 'https://www.bern.ch/', why: 'les services marchent, mais leur licence n’a pas pu être lue : pas ajouté'},
        {label: 'Bogotá — cartes anciennes', url: 'https://www.ideca.gov.co/', why: 'licence non commerciale : pas ajouté'},
        {label: 'Atlas DARE — l’Empire romain (Université de Göteborg)', url: 'https://dh.gu.se/dare/', why: 'licence des tuiles pas indiquée sur une page officielle : lien seulement'},
        {label: 'ESA WorldCover — occupation du sol du monde', url: 'https://esa-worldcover.org/', why: 'service de tuiles injoignable pendant l’ajout : pas ajouté'},
        {label: 'Irlande — cartes Ordnance Survey au 6 pouces (National Library of Scotland)', url: 'https://maps.nls.uk/geo/explore/', why: 'tuiles joignables, mais la licence de cette série n’a pas pu être lue (page protégée par une vérification) : pas ajouté'},
        {label: 'Croatie — carte de base HOK et cartes topographiques (DGU)', url: 'https://geoportal.dgu.hr/', why: 'les tuiles marchent, mais aucune licence ouverte n’est écrite pour ces services : pas ajouté'},
        {label: 'Pologne — photos aériennes d’archive (Geoportal)', url: 'https://www.geoportal.gov.pl/', why: 'pas de projection Web Mercator dans le service : pas ajouté'},
        {label: 'Italie — Lombardie et IGM national (PCN)', url: 'https://www.pcn.minambiente.it/', why: 'licence pas prouvée pour ces couches, ou pas de Web Mercator : pas ajouté'},
        {label: 'Lettonie et Slovénie — cartes anciennes et cadastre franciscéen', url: 'https://www.e-prostor.gov.si/', why: 'photos LĢIA seulement en projection lettone, sans Web Mercator ; carte de l’armée lettone : licence pas publiée ; Slovénie : service injoignable : pas ajouté'},
        {label: 'Lille, Asturies, Catastro, Cologne — autres services essayés', url: 'https://www.data.gouv.fr/', why: 'service inaccessible, sans tuiles anciennes ou sans Web Mercator : pas ajouté'},
        {label: 'Vorarlberg — cadastre franciscéen de 1857 et cartes anciennes (VoGIS)', url: 'https://vorarlberg.at/web/land-vorarlberg/contentdetailseite/-/asset_publisher/qA6AJ38txu0k/content/vogis', why: 'conditions officielles : usage personnel seulement (nur für den Eigengebrauch), publication soumise à un accord signé'},
        {label: 'Wallonie — cartes de Ferraris et de Vandermaelen (WalOnMap)', url: 'https://geoportail.wallonie.be/', why: 'usage non commercial seulement et pas de publication par un service web (fiches Metawal)'},
        {label: 'Minnesota — cartes topographiques et photos aériennes anciennes (MnGeo)', url: 'https://mn.gov/mngeo/gis-data-and-maps/web-map-services/mngeo-image-service/', why: 'les tuiles marchent, mais aucune licence ni mention « domaine public » n’est écrite (seulement « Constraints : None ») : pas ajouté'},
        {label: 'São Paulo — plan SARA de 1930 et photos de 1940 et 1954 (GeoSampa)', url: 'https://geosampa.prefeitura.sp.gov.br/', why: 'images sur un serveur pas encore autorisé et page de licence illisible : pas ajouté'},
    ];

    /* ───── esri : masqué au départ ───── */
    const ESRI_KEY = 'genealogie-fonds-esri';
    const esriShown = () => { try { return localStorage.getItem(ESRI_KEY) === '1'; } catch (_) { return false; } };
    function setEsriShown(on) {
        const before = {flag: (() => { try { return localStorage.getItem(ESRI_KEY); } catch (_) { return null; } })(), hidden: (() => { try { return localStorage.getItem('genealogie-tile-hidden'); } catch (_) { return null; } })()};
        try {
            localStorage.setItem(ESRI_KEY, on ? '1' : '0');
            if (on) { const h = JSON.parse(localStorage.getItem('genealogie-tile-hidden') || '[]'); if (Array.isArray(h)) localStorage.setItem('genealogie-tile-hidden', JSON.stringify(h.filter(k => !ESRI_KEYS.includes(k)))); }
        } catch (_) {}
        return () => { try { before.flag === null ? localStorage.removeItem(ESRI_KEY) : localStorage.setItem(ESRI_KEY, before.flag); before.hidden === null ? localStorage.removeItem('genealogie-tile-hidden') : localStorage.setItem('genealogie-tile-hidden', before.hidden); } catch (_) {} };
    }

    /* ───── NLS : masqué au départ, usage à confirmer (la NLS demande qu'on lui confirme l'usage de ses tuiles dans une application) ───── */
    const NLS_KEYS = ['nls_6inch', 'nls_natgrid', 'nls_25inch', 'nls_1inch', 'gsgs3906', 'london_1940s'];
    const NLS_TERMS = 'https://geo.nls.uk/maps/api/';
    const NLS_KEY = 'genealogie-fonds-nls';
    const nlsShown = () => { try { return localStorage.getItem(NLS_KEY) === '1'; } catch (_) { return false; } };
    function setNlsShown(on) {
        const before = {flag: (() => { try { return localStorage.getItem(NLS_KEY); } catch (_) { return null; } })(), hidden: (() => { try { return localStorage.getItem('genealogie-tile-hidden'); } catch (_) { return null; } })()};
        try {
            localStorage.setItem(NLS_KEY, on ? '1' : '0');
            if (on) { const h = JSON.parse(localStorage.getItem('genealogie-tile-hidden') || '[]'); if (Array.isArray(h)) localStorage.setItem('genealogie-tile-hidden', JSON.stringify(h.filter(k => !NLS_KEYS.includes(k)))); }
        } catch (_) {}
        return () => { try { before.flag === null ? localStorage.removeItem(NLS_KEY) : localStorage.setItem(NLS_KEY, before.flag); before.hidden === null ? localStorage.removeItem('genealogie-tile-hidden') : localStorage.setItem('genealogie-tile-hidden', before.hidden); } catch (_) {} };
    }

    /* ───── branchement dans le registre commun ───── */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.mapBackgrounds = ext.mapBackgrounds || {};
    FONDS.forEach(f => { ext.mapBackgrounds[f.key] = {label: f.label, url: f.url, overlay: !!f.overlay, preview: f.preview}; }); // preview : où centrer la vignette du choix des fonds (app-icones.js)
    ext.tileCategories = ext.tileCategories || [];
    CATS.forEach(c => { if (!ext.tileCategories.some(x => x.id === c.id)) ext.tileCategories.push({id: c.id, label: c.label, items: FONDS.filter(f => f.cat === c.id).map(f => [f.key, f.label])}); });
    // l'Espagne et la NASA : dans les catégories de l'app du même nom (app.js y ajoute les fonds qui manquent)
    ['ign_es', 'nasa', 'usgs'].forEach(id => { const items = FONDS.filter(f => f.cat === id).map(f => [f.key, f.label]); const c = ext.tileCategories.find(x => x.id === id); if (c) items.forEach(it => { if (!c.items.some(([k]) => k === it[0])) c.items.push(it); }); else ext.tileCategories.push({id, label: id, items}); });
    // Wikimedia Maps : leurs conditions (Maps Terms of Use) n'autorisent pas les services extérieurs à Wikimedia ; le fond
    // « wikimedia » déjà choisi montre donc la carte OpenStreetMap standard, et il est masqué au départ dans les menus
    ext.mapBackgrounds.wikimedia = {label: 'OpenStreetMap (à la place de Wikimedia Maps)', url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`};
    ext.tileHiddenByDefault = () => [...(esriShown() ? [] : ESRI_KEYS), ...(nlsShown() ? [] : NLS_KEYS), 'wikimedia'];

    /* ───── attribution d'après l'adresse des tuiles ───── */
    const SOURCES = [
        [/data\.geopf\.fr\/wmts\?.*LAYER=BRGM_/, 'brgm_geol'], [/LAYER=IGNF_LIDAR-HD_MNT_/, 'ign_lidar'], [/LAYER=ELEVATION\.CONTOUR\.LINE&/, 'ign_courbes'], [/LAYER=IGNF_FORETS-ANCIENNES&/, 'ign_forets'],
        [/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS\.1965-1980&/, 'ign_ortho_1965'], [/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS2011-2015&/, 'ign_ortho_2011'], [/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS2016-2020&/, 'ign_ortho_2016'], [/LAYER=GEOGRAPHICALGRIDSYSTEMS\.ETATMAJOR10&/, 'ign_em10'],
        [/service\.pdok\.nl\/hwh\/luchtfotorgb\//, 'pdok_luchtfoto'], [/service\.pdok\.nl\//, 'pdok_brt'], [/sgx\.geodatenzentrum\.de\/wmts_basemapde\//, 'basemapde'],
        [/mapsneu\.wien\.gv\.at\/basemap\/bmaporthofoto30cm\//, 'basemap_at_ortho'], [/cyberjapandata\.gsi\.go\.jp\/xyz\/gazo1\//, 'gsi_photo_1974'], [/cyberjapandata\.gsi\.go\.jp\/xyz\/ort_old10\//, 'gsi_photo_1961'],
        [/cyberjapandata\.gsi\.go\.jp\/xyz\/ort_USA10\//, 'gsi_photo_1945'], [/cyberjapandata\.gsi\.go\.jp\/xyz\/pale\//, 'gsi_pale'], [/gibs\.earthdata\.nasa\.gov\/.*VIIRS_CityLights/, 'nasa_citylights'],
        [/gibs\.earthdata\.nasa\.gov\/.*BlueMarble_NextGeneration/, 'nasa_bluemarble_ng'], [/ows\.emodnet-bathymetry\.eu\//, 'emodnet_bathy'],
        [/gibs\.earthdata\.nasa\.gov\/.*VIIRS_Black_Marble/, 'nasa_blackmarble'], [/mapsneu\.wien\.gv\.at\/basemap\/bmapgelaende\//, 'basemap_at_relief'], [/mapsneu\.wien\.gv\.at\/basemap\/bmapoverlay\//, 'basemap_at_noms'],
        [/wmts\.geo\.admin\.ch\/.*zeitreihen\/default\/1900/, 'swisstopo_1900'], [/wmts\.geo\.admin\.ch\/.*zeitreihen\/default\/1950/, 'swisstopo_1950'], [/wmts\.geo\.admin\.ch\/.*swissalti3d-reliefschattierung/, 'swisstopo_relief'],
        [/www\.ign\.es\/wms\/pnoa-historico.*LAYERS=AMS_/, 'ign_es_1956'], [/www\.ign\.es\/wms\/pnoa-historico.*LAYERS=Interministerial_/, 'ign_es_1973'], [/www\.ign\.es\/wms\/pnoa-historico.*LAYERS=Nacional_/, 'ign_es_1981'],
        [/www\.ideandalucia\.es\/wms\/ortofoto_1956/, 'anda_1956'], [/tiles\.macrostrat\.org\//, 'macrostrat'], [/discomap\.eea\.europa\.eu\/.*CLC2018/, 'corine_2018'], [/discomap\.eea\.europa\.eu\/.*CLC1990/, 'corine_1990'],
        [/ows\.digitalearth\.africa\//, 'dea_geomad'], [/basemap\.nationalmap\.gov\/.*USGSShadedReliefOnly/, 'usgs_relief'],
        [/cache\.kartverket\.no\//, 'kartverket_topo'], [/geoserveis\.icgc\.cat\//, 'icgc_topo'], [/cyberjapandata\.gsi\.go\.jp\/xyz\/seamlessphoto\//, 'gsi_photo'], [/cyberjapandata\.gsi\.go\.jp\//, 'gsi_std'],
        [/basemap\.nationalmap\.gov\/.*USGSHydroCached/, 'usgs_hydro'], [/LAYER=ELEVATION\.ELEVATIONGRIDCOVERAGE\.SHADOW/, 'ign_relief'], [/LAYER=LIMITES_ADMINISTRATIVES/, 'ign_limites'],
        [/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS2000-2005/, 'ign_ortho_2000'], [/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS2006-2010/, 'ign_ortho_2006'],
        [/data\.geopf\.fr\//, 'ign'], [/server\.arcgisonline\.com\//, 'esri'], [/sgx\.geodatenzentrum\.de\/wmts_topplus_open/, 'topplus'], [/mapsneu\.wien\.gv\.at\/basemap\//, 'basemap_at'],
        [/www\.ign\.es\/wms\/minutas-cartograficas/, 'ign_es_minutas'], [/www\.ign\.es\//, 'ign_es'], [/tiles\.openrailwaymap\.org\//, 'orm_rail'], [/gibs\.earthdata\.nasa\.gov\/.*BlueMarble/, 'nasa_bluemarble'],
        [/gibs\.earthdata\.nasa\.gov\//, 'nasa'], [/wmts\.geo\.admin\.ch\//, 'swisstopo'], [/mapseries-tilesets\.s3\.amazonaws\.com\//, 'nls'], [/basemap\.nationalmap\.gov\//, 'usgs'],
        [/action=offline_tile/, 'offline'], [/opentopomap\.org\//, 'otm'], [/(^|\/\/)([a-c]\.)?tile[^/]*\.openstreetmap\.(org|fr|de)\/|openhistoricalmap\.org\//, 'osm'],
    ];
    FONDS.forEach(f => { if (f.re) SOURCES.unshift([f.re, f.key]); }); // les adresses précises des fonds ajoutés passent avant les adresses générales
    const OTHER_ATTR = {
        ign: ['© IGN — Géoplateforme · Licence Ouverte 2.0', 'https://cartes.gouv.fr/cgu'],
        esri: ['© Esri et ses fournisseurs — conditions d’utilisation d’Esri : usage limité, pas une carte libre', ESRI_TERMS, true],
        ign_es: ['© Instituto Geográfico Nacional de España — CC BY 4.0 ign.es', 'https://www.ign.es/web/politica-datos'],
        nasa: ['Imagerie NASA — services GIBS (ESDIS) · domaine public', 'https://www.earthdata.nasa.gov/gibs'],
        swisstopo: ['© swisstopo', 'https://www.swisstopo.admin.ch/fr/conditions-geodonnees'],
        nls: ['Cartes : National Library of Scotland (CC BY)', 'https://maps.nls.uk/'],
        usgs: ['USGS The National Map · domaine public', 'https://www.usgs.gov/programs/national-geospatial-program/national-map'],
        offline: ['Made with Natural Earth (domaine public) · communes : contours de ta base', 'https://www.naturalearthdata.com/'],
        otm: ['© contributeurs OpenStreetMap · SRTM · style © OpenTopoMap (CC BY-SA)', 'https://opentopomap.org/about'],
        osm: ['© contributeurs OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
    };
    /** l'attribution d'une source : [texte, lien, avertissement?] */
    function attributionOf(id) {
        const f = FONDS.find(x => x.key === id);
        if (f) return [credit(f.attr), f.attrUrl || f.source, false];
        const o = OTHER_ATTR[id]; return o ? [credit(o[0]), ...o.slice(1)] : null;
    }
    /** les sources d'une liste d'adresses de tuiles (dans l'ordre, sans doublon) */
    function sourcesOf(urls) {
        const out = [];
        (urls || []).forEach(u => { const hit = SOURCES.find(([re]) => re.test(String(u || ''))); if (hit && !out.includes(hit[1])) out.push(hit[1]); });
        return out;
    }
    const attrHtml = ids => ids.map(id => { const a = attributionOf(id); if (!a) return ''; return a[2] ? `<span class="lfc-warn">⚠️ ${link(a[1], a[0] + ' ↗')}</span>` : link(a[1], a[0]); }).filter(Boolean).join(' · ');

    // sur chaque carte : l'attribution exacte des fonds affichés (la légende de la Carte, sinon une petite ligne en bas à droite)
    let scanTimer = 0;
    function scan() {
        scanTimer = 0; if (!root.document) return;
        const byHost = new Map();
        document.querySelectorAll('img[src]').forEach(img => {
            const src = img.getAttribute('src') || ''; if (!/^https:\/\/|action=offline_tile/.test(src)) return;
            const box = img.parentElement; if (!box) return;
            const host = box.closest('.map-stage') || (box.matches('.map-tiles, [class*="tiles"]') ? box.parentElement : box);
            if (!host || host.closest('.uft-dlg, .lfc-panel')) return;
            if (!byHost.has(host)) byHost.set(host, []); byHost.get(host).push(src);
        });
        byHost.forEach((urls, host) => {
            const ids = sourcesOf(urls); if (!ids.length) return;
            const key = ids.join('|'), cap = host.querySelector(':scope > .map-caption');
            if (cap) {
                if (cap.dataset.lfc === key) return;
                if (!cap.dataset.lfcOrig) cap.dataset.lfcOrig = cap.innerHTML;
                cap.innerHTML = attrHtml(ids) + (navigator.onLine === false ? '' : ` · ${esc(T('connexion requise pour les tuiles'))}`); cap.dataset.lfc = key; cap.dataset.lfcSources = key; return;
            }
            if (ids.every(id => id === 'osm')) return; // les cartes de l'app citent déjà OpenStreetMap
            let el = host.querySelector(':scope > .lfc-attr');
            if (!el) { if (getComputedStyle(host).position === 'static') return; el = document.createElement('div'); el.className = 'lfc-attr'; host.appendChild(el); }
            if (el.dataset.lfc === key) return; el.innerHTML = attrHtml(ids); el.dataset.lfc = key; el.dataset.lfcSources = key;
        });
    }
    const later = () => { if (!scanTimer) scanTimer = setTimeout(scan, 250); };

    /* ───── Réglages → Cartes et fonds de carte : « Fonds de carte libres » ───── */
    const sampleTile = ([lat, lon, z]) => { const n = 2 ** z, x = Math.floor((lon + 180) / 360 * n), r = lat * Math.PI / 180; return {z, x, y: Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)}; };
    const catLabel = id => (CATS.find(c => c.id === id) || {ign_es: {label: 'Espagne (IGN España)'}, nasa: {label: 'NASA (satellite)'}, usgs: {label: 'États-Unis (USGS)'}}[id] || {label: id}).label;
    function panelHtml() {
        const row = f => `<tr data-lfc-row="${esc(f.key)}"><td><b>${esc(T(f.label))}</b><br><small class="muted">${esc(T(f.where))} · ${esc(T('menu « {c} »', {c: T(catLabel(f.cat))}))}${f.overlay ? ' · ' + esc(T('à choisir en mode Superposition, transparence réglable')) : ''}${f.read ? '<br>' + esc(f.tested ? T('Licence lue et tuiles essayées le {d}', {d: jourLu(f.read)}) : T('Licence lue le {d} ; tuiles pas encore essayées (service pas joignable pendant l’ajout)', {d: jourLu(f.read)})) : ''}</small></td>
            <td><small>${esc(credit(f.attr))}</small></td><td>${link(f.licenceUrl, T(f.licence))}</td><td>${link(f.source, '↗ ' + T('source'))}<br><small class="muted">${esc(credit(f.sourceLabel))}</small></td>
            <td><button type="button" class="button small secondary" data-lfc-preview="${esc(f.key)}">👁 ${esc(T('Aperçu'))}</button><span class="lfc-prev" data-lfc-prev="${esc(f.key)}"></span></td></tr>`;
        const ex = e => `<tr><td><b>${esc(T(e.label))}</b><br><small class="muted">${esc(T(e.where))} · ${esc(T('déjà dans l’app'))}</small></td><td><small>${esc(credit(e.attr))}</small></td><td>${link(e.licenceUrl, T(e.licence))}</td><td>${link(e.source, '↗ ' + T('source'))}<br><small class="muted">${esc(credit(e.sourceLabel))}</small></td><td></td></tr>`;
        const on = esriShown();
        return `<section class="maintenance-panel lfc-panel" data-lfc-panel><h3>🗺 ${esc(T('Fonds de carte libres'))}</h3>
            <p class="muted">${esc(T('Ces fonds sont dans tous les menus « Fond » (Carte, Superposition, cartes des diagrammes, carte vectorielle, fiche d’un lieu…). L’attribution de chaque fond est écrite sur la carte. Les couches « à superposer » se choisissent en mode Superposition de la Carte, avec la transparence réglable.'))}</p>
            <div class="lfc-esri"><label class="checkbox-line"><input type="checkbox" data-lfc-esri ${on ? 'checked' : ''}><span><b>${esc(T('Montrer les fonds Esri dans les menus'))}</b><br>
                <small class="lfc-warn">⚠️ ${esc(T('Conditions d’utilisation d’Esri : usage limité, pas une carte libre.'))} ${link(ESRI_TERMS, '↗ ' + T('leurs conditions'))}</small><br>
                <small class="muted">${esc(T('Masqués au départ. Un fond Esri déjà choisi reste choisi, avec cet avertissement sur la carte. Équivalents libres pour les photos vues du ciel : « Orthophotos actuelles HD IGN » (France), « Photos aériennes 2000-2005 / 2006-2010 » (IGN), « Orthophotos PNOA » (Espagne), « Blue Marble » et « Landsat » (NASA, monde).'))}</small></span></label></div>
            <div class="lfc-esri"><label class="checkbox-line"><input type="checkbox" data-lfc-nls ${nlsShown() ? 'checked' : ''}><span><b>${esc(T('Montrer les cartes anciennes d’Écosse (NLS) dans les menus'))}</b><br>
                <small class="lfc-warn">⚠️ ${esc(T('Usage à confirmer : la National Library of Scotland demande qu’on lui confirme d’abord l’usage de ses tuiles dans une application.'))} ${link(NLS_TERMS, '↗ ' + T('leurs conditions'))}</small><br>
                <small class="muted">${esc(T('Masquées au départ, en attendant sa réponse. Une carte NLS déjà choisie reste choisie.'))}</small></span></label></div>
            <h4>${esc(T('À propos des données'))}</h4><p class="muted">${esc(T('Licences lues le {d} sur la page officielle de chaque source (ou dans la fiche de métadonnées du service). Seules les tuiles affichées sont demandées, jamais en masse ; aucun nom ni aucune personne n’est envoyé.', {d: jourLu(READ)}))}</p>
            <div class="cplus-scroll"><table class="data-table lfc-table"><thead><tr><th>${esc(T('Fond'))}</th><th>${esc(T('Attribution sur la carte'))}</th><th>${esc(T('Licence'))}</th><th>${esc(T('Source'))}</th><th>${esc(T('Aperçu'))}</th></tr></thead>
            <tbody>${FONDS.map(row).join('')}${EXISTING.map(ex).join('')}</tbody></table></div>
            <h4>${esc(T('Pas ajoutés comme fonds (seulement un lien)'))}</h4><ul class="hist-ul">${LINKS_ONLY.map(l => `<li>${link(l.url, T(l.label))}<br><small class="muted">${esc(T(l.why))}</small></li>`).join('')}</ul>
            <p class="muted">${esc(T('Sans Internet, les cartes passent toutes seules au fond « Hors ligne » : la carte du monde Natural Earth (domaine public, livrée avec l’app, 0,4 Mo) et les contours des communes de ta base.'))}</p></section>`;
    }
    function injectPanel() {
        if (!root.document) return;
        const ed = document.querySelector('.tile-layer-editor'); if (!ed || ed.parentElement?.querySelector(':scope > [data-lfc-panel]')) return;
        ed.insertAdjacentHTML('afterend', panelHtml());
    }
    function A() { return root.LCNDA_APP || {}; }
        function refreshMaps() { try { const st = A().state; if (st && st.module === 'carte') A().setModule?.('carte', false); } catch (_) {} }

    if (root.document) {
        document.addEventListener('click', e => {
            const pv = e.target.closest?.('[data-lfc-preview]');
            if (pv) {
                const f = FONDS.find(x => x.key === pv.dataset.lfcPreview), box = document.querySelector(`[data-lfc-prev="${CSS.escape(pv.dataset.lfcPreview)}"]`); if (!f || !box) return;
                const {z, x, y} = sampleTile(f.preview), url = (A().mapTileUrl || ((b, zz, xx, yy) => f.url(zz, xx, yy)))(f.key, z, x, y);
                box.innerHTML = `<img class="lfc-thumb" alt="${esc(T('Aperçu : {n}', {n: T(f.label)}))}" referrerpolicy="no-referrer" src="${esc(url)}"><small class="muted">${esc(credit(f.attr))}</small>`;
                return;
            }
            // « Fonds de cartes » enregistré avec un fond Esri coché : on montre Esri (sinon il resterait caché)
            const sv = e.target.closest?.('[data-order-save="tile-layers"]');
            if (sv && !esriShown()) {
                const checked = [...document.querySelectorAll('#tile-cat-order .order-row')].some(r => ESRI_KEYS.includes(r.dataset.orderKey) && r.querySelector('.order-visible input')?.checked);
                if (checked) setEsriShown(true);
            }
            if (sv && !nlsShown()) {
                const checked = [...document.querySelectorAll('#tile-cat-order .order-row')].some(r => NLS_KEYS.includes(r.dataset.orderKey) && r.querySelector('.order-visible input')?.checked);
                if (checked) setNlsShown(true);
            }
        }, true);
        document.addEventListener('change', e => {
            const nb = e.target.closest?.('[data-lfc-nls]');
            if (nb) {
                const on = nb.checked, undo = setNlsShown(on);
                const redo = () => { try { A().renderDesignTools?.(); } catch (_) {} refreshMaps(); };
                A().undoToast?.(on ? T('Cartes anciennes d’Écosse (NLS) montrées dans les menus (usage à confirmer).') : T('Cartes anciennes d’Écosse (NLS) masquées dans les menus.'), {icon: '🗺', undo: () => { undo(); redo(); }});
                setTimeout(redo, 0);
                return;
            }
            const cb = e.target.closest?.('[data-lfc-esri]'); if (!cb) return;
            const on = cb.checked, undo = setEsriShown(on);
            const redo = () => { try { A().renderDesignTools?.(); } catch (_) {} refreshMaps(); };
            A().undoToast?.(on ? T('Fonds Esri montrés dans les menus (pas des cartes libres).') : T('Fonds Esri masqués dans les menus.'), {icon: '🗺', undo: () => { undo(); redo(); }});
            setTimeout(redo, 0);
        });
        const mo = new MutationObserver(muts => {
            if (muts.some(m => m.type === 'childList' && [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('.tile-layer-editor') || n.querySelector?.('.tile-layer-editor'))))) injectPanel();
            later();
        });
        const start = () => { mo.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['src']}); injectPanel(); later(); };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, {once: true});
        root.addEventListener?.('offline', later); root.addEventListener?.('online', later);
        if (!document.getElementById('lfc-css')) {
            const st = document.createElement('style'); st.id = 'lfc-css'; st.textContent = `
.lfc-attr{position:absolute;right:4px;bottom:4px;z-index:7;max-width:calc(100% - 8px);box-sizing:border-box;font:11px/1.3 system-ui,sans-serif;background:rgba(255,255,255,.82);color:#333;padding:4px 6px;border-radius:3px;pointer-events:auto;text-align:right}
.lfc-attr a,.map-caption a{color:inherit}.lfc-warn,.lfc-warn a{color:#8a4b00;font-weight:600}:root[data-theme="dark"] :is(.lfc-warn,.lfc-warn a){color:#ffb74d}
.lfc-panel{grid-column:1/-1}.lfc-panel .lfc-esri{border:2px solid var(--line,#c9ced8);padding:8px 10px;margin:8px 0}.lfc-table td{vertical-align:top}.lfc-thumb{display:block;width:96px;height:96px;border:1px solid var(--line,#c9ced8);margin-top:4px;background:#e6ecf0}
`; document.head.appendChild(st);
        }
    }
    function about() { return {read: READ, fonds: FONDS.map(({key, label, licence, licenceUrl, source, attr}) => ({key, label, licence, licenceUrl, source, attr: typeof attr === 'function' ? attr() : attr})), existing: EXISTING, linksOnly: LINKS_ONLY, esri: {keys: ESRI_KEYS, terms: ESRI_TERMS}}; }

    /* ───── « Où chercher » : les cartes qui ne sont qu'en lien ───── */
    function registerOuChercher() {
        const M = root.LCNDA_OUC_MONDE; if (!M || !Array.isArray(M.SITES)) return false;
        const add = s => { if (!M.SITES.some(x => x.key === s.key)) M.SITES.push(s); };
        if (!M.SITES.some(x => x.key === 'l10v_topotijdreis')) add({key: 'lfc_topotijdreis', icon: '🗺', group: 'Monde', label: T('Topotijdreis — 200 ans de cartes des Pays-Bas (Kadaster)'), cats: ['cartes'], period: [1815, 2025], access: 'online', url: () => 'https://www.topotijdreis.nl/',
            rel: {countries: ['nl'], from: 1815, to: 2025, base: 0.4, why: () => T('Les cartes topographiques des Pays-Bas année par année depuis 1815')}});
        add({key: 'lfc_geoportail_lu', icon: '🗺', group: 'Monde', label: T('Geoportail Luxembourg — cartes et photos anciennes'), cats: ['cartes'], period: [1770, 2025], access: 'online', url: () => 'https://map.geoportail.lu/',
            rel: {countries: ['lu'], from: 1770, to: 2025, base: 0.4, why: () => T('Les cartes topographiques et photos aériennes anciennes du Luxembourg, sur le géoportail officiel')}});
        add({key: 'lfc_usgs_topoview', icon: '🗺', group: 'Monde', label: T('USGS topoView — cartes topographiques anciennes des États-Unis'), cats: ['cartes'], period: [1884, 2006], access: 'online', url: () => 'https://ngmdb.usgs.gov/topoview/',
            rel: {countries: ['us'], from: 1880, to: 2006, base: 0.4, why: () => T('Toutes les éditions des cartes topographiques de l’USGS depuis 1884 (domaine public)')}});
        return true;
    }
    if (!registerOuChercher() && root.document) document.addEventListener('DOMContentLoaded', registerOuChercher, {once: true});

    ext.fondsLibres = {FONDS, CATS, EXISTING, ESRI_KEYS, ESRI_TERMS, NLS_KEYS, NLS_TERMS, nlsShown, setNlsShown, LINKS_ONLY, attributionOf, sourcesOf, esriShown, setEsriShown, about, scan, panelHtml, registerOuChercher};
    if (typeof module === 'object' && module.exports) module.exports = ext.fondsLibres;
})(typeof window !== 'undefined' ? window : globalThis);
