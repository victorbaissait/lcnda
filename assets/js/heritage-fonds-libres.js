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
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const link = (url, label) => `${window.LCNDA_UI.extLink(url, label)}`;
    const READ = '2026-11-25';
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
        {key: 'emodnet_bathy', cat: 'calques', label: 'Profondeur des mers d’Europe (EMODnet, à superposer)', overlay: true, where: 'Mers et océans autour de l’Europe', preview: [43, 5, 6], read: '2026-12-18', tested: false,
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
    const CATS = [
        {id: 'calques', label: 'Couches à superposer (mode Superposition)'},
        {id: 'libres_fr', label: 'France — IGN et BRGM en plus (Licence Ouverte)'},
        {id: 'libres_europe', label: 'Europe — fonds libres'},
        {id: 'libres_ch', label: 'Suisse — swisstopo (géodonnées gratuites)'},
        {id: 'libres_no', label: 'Norvège — Kartverket (CC BY 4.0)'},
        {id: 'libres_jp', label: 'Japon — GSI (tuiles du GSI)'},
        {id: 'libres_nl', label: 'Pays-Bas — PDOK (CC BY 4.0)'},
        {id: 'libres_de', label: 'Allemagne — basemap.de (CC BY 4.0)'},
        {id: 'libres_monde', label: 'Monde et thèmes — géologie, occupation du sol, Afrique'},
    ];
    // déjà dans l'app : on ne fait qu'ajouter leur attribution et leur licence (lues aussi le 2026-11-25)
    const EXISTING = [
        {keys: ['swisstopo_dufour', 'swisstopo_siegfried', 'swisstopo'], label: 'Swisstopo — Carte Dufour, Carte Siegfried, carte nationale', where: 'Suisse',
            attr: '© swisstopo', licence: 'Géodonnées gratuites de swisstopo (OGD) : usage libre, même commercial, en citant la source', licenceUrl: 'https://www.swisstopo.admin.ch/fr/conditions-geodonnees', source: 'https://www.geo.admin.ch/fr/conditions-generales-dutilisation-fsdi', sourceLabel: 'geo.admin.ch — conditions d’utilisation'},
        {keys: ['nls_6inch', 'nls_natgrid', 'nls_25inch', 'nls_1inch', 'gsgs3906', 'london_1940s'], label: 'Cartes anciennes de la National Library of Scotland', where: 'Écosse, Angleterre, Pays de Galles',
            attr: 'Cartes : National Library of Scotland (CC BY)', licence: 'CC BY (calques géoréférencés de la NLS) ; attribution à la NLS avec un lien', licenceUrl: 'https://www.nls.uk/copyright', source: 'https://maps.nls.uk/', sourceLabel: 'maps.nls.uk'},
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
        {label: 'David Rumsey Map Collection — cartes anciennes du monde', url: 'https://www.davidrumsey.com/', why: 'licence non commerciale (CC BY-NC-SA) : pas assez libre pour un fond, lien seulement'},
        {label: 'LINZ Basemaps — Nouvelle-Zélande', url: 'https://basemaps.linz.govt.nz/', why: 'données en CC BY 4.0, mais les tuiles demandent une clé : pas ajouté'},
        {label: 'Lantmäteriet — cartes de la Suède', url: 'https://www.lantmateriet.se/en/geodata/geodata-products/product-list/topographic-web-map-view-service/', why: 'données ouvertes, mais il faut un compte et une clé pour les tuiles : pas ajouté'},
        {label: 'Maanmittauslaitos — cartes de la Finlande', url: 'https://www.maanmittauslaitos.fi/en/maps-and-spatial-data/datasets-and-interfaces/general-information-about-interface-services', why: 'données ouvertes, mais les tuiles demandent une clé (api-key) : pas ajouté'},
        {label: 'Dataforsyningen — cartes du Danemark', url: 'https://dataforsyningen.dk/', why: 'données ouvertes, mais il faut un compte et un jeton (token) : pas ajouté'},
        {label: 'Cartes prussiennes et carte Tranchot de Rhénanie-du-Nord-Westphalie (Geobasis NRW)', url: 'https://www.bezreg-koeln.nrw.de/geobasis-nrw', why: 'licence libre (dl-de/zero-2-0), mais le service ne répondait pas pendant l’ajout : couches et projection pas vérifiées, lien seulement'},
        {label: 'Communauté valencienne — photos aériennes anciennes (ICV)', url: 'https://idev.gva.es/servicios-web', why: 'le service de tuiles marche en Web Mercator, mais aucune licence n’est indiquée dans sa fiche : lien seulement'},
        {label: 'Argenmap — carte de l’Argentine (IGN Argentine)', url: 'https://www.ign.gob.ar/', why: 'le service de tuiles marche en Web Mercator, mais sa licence n’a pas été trouvée (d’autres cartes de l’IGN sont non commerciales) : lien seulement'},
        {label: 'OpenSeaMap — balises et phares en mer', url: 'https://map.openseamap.org/', why: 'adresse des tuiles connue (code officiel), mais leurs conditions d’usage des tuiles n’ont pas pu être lues : lien seulement'},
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

    /* ───── branchement dans le registre commun ───── */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.mapBackgrounds = ext.mapBackgrounds || {};
    FONDS.forEach(f => { ext.mapBackgrounds[f.key] = {label: f.label, url: f.url, overlay: !!f.overlay, preview: f.preview}; }); // preview : où centrer la vignette du choix des fonds (app-icones.js)
    ext.tileCategories = ext.tileCategories || [];
    CATS.forEach(c => { if (!ext.tileCategories.some(x => x.id === c.id)) ext.tileCategories.push({id: c.id, label: c.label, items: FONDS.filter(f => f.cat === c.id).map(f => [f.key, f.label])}); });
    // l'Espagne et la NASA : dans les catégories de l'app du même nom (app.js y ajoute les fonds qui manquent)
    ['ign_es', 'nasa', 'usgs'].forEach(id => { const items = FONDS.filter(f => f.cat === id).map(f => [f.key, f.label]); const c = ext.tileCategories.find(x => x.id === id); if (c) items.forEach(it => { if (!c.items.some(([k]) => k === it[0])) c.items.push(it); }); else ext.tileCategories.push({id, label: id, items}); });
    ext.tileHiddenByDefault = () => (esriShown() ? [] : ESRI_KEYS);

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
        if (f) return [typeof f.attr === 'function' ? f.attr() : f.attr, f.attrUrl || f.source, false];
        return OTHER_ATTR[id] || null;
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
        const row = f => `<tr data-lfc-row="${esc(f.key)}"><td><b>${esc(T(f.label))}</b><br><small class="muted">${esc(T(f.where))} · ${esc(T('menu « {c} »', {c: T(catLabel(f.cat))}))}${f.overlay ? ' · ' + esc(T('à choisir en mode Superposition, transparence réglable')) : ''}${f.read ? '<br>' + esc(f.tested ? T('Licence lue et tuiles essayées le {d}', {d: f.read}) : T('Licence lue le {d} ; tuiles pas encore essayées (service pas joignable pendant l’ajout)', {d: f.read})) : ''}</small></td>
            <td><small>${esc(typeof f.attr === 'function' ? f.attr() : f.attr)}</small></td><td>${link(f.licenceUrl, T(f.licence))}</td><td>${link(f.source, '↗ ' + T('source'))}<br><small class="muted">${esc(f.sourceLabel || '')}</small></td>
            <td><button type="button" class="button small secondary" data-lfc-preview="${esc(f.key)}">👁 ${esc(T('Aperçu'))}</button><span class="lfc-prev" data-lfc-prev="${esc(f.key)}"></span></td></tr>`;
        const ex = e => `<tr><td><b>${esc(T(e.label))}</b><br><small class="muted">${esc(T(e.where))} · ${esc(T('déjà dans l’app'))}</small></td><td><small>${esc(e.attr)}</small></td><td>${link(e.licenceUrl, T(e.licence))}</td><td>${link(e.source, '↗ ' + T('source'))}<br><small class="muted">${esc(e.sourceLabel)}</small></td><td></td></tr>`;
        const on = esriShown();
        return `<section class="maintenance-panel lfc-panel" data-lfc-panel><h3>🗺 ${esc(T('Fonds de carte libres'))}</h3>
            <p class="muted">${esc(T('Ces fonds sont dans tous les menus « Fond » (Carte, Superposition, cartes des diagrammes, carte vectorielle, fiche d’un lieu…). L’attribution de chaque fond est écrite sur la carte. Les couches « à superposer » se choisissent en mode Superposition de la Carte, avec la transparence réglable.'))}</p>
            <div class="lfc-esri"><label class="checkbox-line"><input type="checkbox" data-lfc-esri ${on ? 'checked' : ''}><span><b>${esc(T('Montrer les fonds Esri dans les menus'))}</b><br>
                <small class="lfc-warn">⚠️ ${esc(T('Conditions d’utilisation d’Esri : usage limité, pas une carte libre.'))} ${link(ESRI_TERMS, '↗ ' + T('leurs conditions'))}</small><br>
                <small class="muted">${esc(T('Masqués au départ. Un fond Esri déjà choisi reste choisi, avec cet avertissement sur la carte. Équivalents libres pour les photos vues du ciel : « Orthophotos actuelles HD IGN » (France), « Photos aériennes 2000-2005 / 2006-2010 » (IGN), « Orthophotos PNOA » (Espagne), « Blue Marble » et « Landsat » (NASA, monde).'))}</small></span></label></div>
            <h4>${esc(T('À propos des données'))}</h4><p class="muted">${esc(T('Licences lues le {d} sur la page officielle de chaque source (ou dans la fiche de métadonnées du service). Seules les tuiles affichées sont demandées, jamais en masse ; aucun nom ni aucune personne n’est envoyé.', {d: READ}))}</p>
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
                box.innerHTML = `<img class="lfc-thumb" alt="${esc(T('Aperçu : {n}', {n: T(f.label)}))}" referrerpolicy="no-referrer" src="${esc(url)}"><small class="muted">${esc(typeof f.attr === 'function' ? f.attr() : f.attr)}</small>`;
                return;
            }
            // « Fonds de cartes » enregistré avec un fond Esri coché : on montre Esri (sinon il resterait caché)
            const sv = e.target.closest?.('[data-order-save="tile-layers"]');
            if (sv && !esriShown()) {
                const checked = [...document.querySelectorAll('#tile-cat-order .order-row')].some(r => ESRI_KEYS.includes(r.dataset.orderKey) && r.querySelector('.order-visible input')?.checked);
                if (checked) setEsriShown(true);
            }
        }, true);
        document.addEventListener('change', e => {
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
.lfc-attr a,.map-caption a{color:inherit}.lfc-warn,.lfc-warn a{color:#8a4b00;font-weight:600}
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

    ext.fondsLibres = {FONDS, CATS, EXISTING, ESRI_KEYS, ESRI_TERMS, LINKS_ONLY, attributionOf, sourcesOf, esriShown, setEsriShown, about, scan, panelHtml, registerOuChercher};
    if (typeof module === 'object' && module.exports) module.exports = ext.fondsLibres;
})(typeof window !== 'undefined' ? window : globalThis);
