'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Deux cartes de plus, vague 9 (assets/js/heritage-diagram-cartes-plus9.js, lib/cartes_plus9.php) :
 *     node tests/test-diagramme-cartes-plus9.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus9.js)
 *  1. Bac à sable (vm) : 🥾 lecture de chaque format (GPX, KML, KMZ stocké et compressé, GeoJSON, TCX, FIT, IGC, NMEA, OziExplorer
 *     .plt/.wpt, OSM, WKT, CSV ; TSV, historique Google Records / Semantic / Timeline, photo JPEG avec EXIF, coordonnées collées :
 *     DMS, DDM, « N45 16.2 E1 46.5 », décimales, liens Google Maps, geo:, Plus Code) → nombres de points et coordonnées ; format
 *     reconnu au contenu (pas à l'extension) ; distance (haversine) à 0,5 % près d'une valeur connue ; D+ / D− d'un profil construit ;
 *     durée et vitesse ; Douglas–Peucker garde les deux bouts, ≤ 5 000 points, les heures des points gardés ; DMS → décimal exact ;
 *     noms piégés échappés ; fichiers trop gros, abîmés, vides refusés avec un message clair ; le dessin (tracé, départ, arrivée,
 *     bornes, profil, dégradé, repère relié à une personne) ; 🚩 le bon drapeau par zone dans les trois façons (pays d'origine le
 *     plus fréquent, drapeau de chaque zone avec un pack inventé, à la main), égalité, 2e drapeau dans un coin, clipPath, images
 *     data: dans le SVG (export), drapeau non installé listé ; le fond de ⚙️ Personnaliser passe par drawBase ; textes traduits ;
 *  2. serveur (base neuve, familles inventées) : cartes_plus9 (origines, itinéraire d'une vie, lieux) sans vivant ni fiche
 *     confidentielle ; des Italiens à New York → 🇮🇹 sur l'État de New York ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les deux vignettes dans la galerie (Cartes), « Graphique »
 *     (≥ 2 départs), import d'un GPX par le champ fichier → tracé et profil d'altitude ; drapeaux depuis l'app ; export SVG valide ;
 *     pas de défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILE = 'assets/js/heritage-diagram-cartes-plus9.js';
const KINDS = ['flagmap', 'gpstrack'];
const LABELS = {flagmap: 'Carte aux drapeaux', gpstrack: 'Parcours GPS'};
const SECRET = /Claire MAZAUD|Paul DURAND|Anne VIALLE|Dublin/;
const J = x => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);

/* ═════ Les fichiers d'essai (inventés) ═════ */
const MER = [[45.0, 100, 0], [45.1, 150, 600], [45.2, 120, 1200], [45.3, 200, 1800]]; // sur le méridien 1,77° E : 0,3° = 33,358 km ; D+ 130, D− 30 ; 30 min
const KM_MER = .3 * Math.PI / 180 * 6371;
const T0 = Date.UTC(2024, 5, 12, 8, 0, 0), iso = s => new Date(T0 + s * 1000).toISOString().replace('.000', '');
const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="essai" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>Essai</name></metadata>
  <wpt lat="45.3118" lon="1.7521"><ele>450</ele><name>Maison natale</name><desc>La maison de l’ancêtre</desc></wpt>
  <wpt lat="45.27" lon="1.77"><name>&lt;script&gt;alert(1)&lt;/script&gt;</name></wpt>
  <trk><name>Le long du méridien &amp; retour</name><trkseg>
${MER.map(([la, e, s]) => `    <trkpt lat="${la}" lon="1.77"><ele>${e}</ele><time>${iso(s)}</time></trkpt>`).join('\n')}
  </trkseg></trk>
</gpx>`;
const GPX10 = `<?xml version="1.0"?><gpx version="1.0" creator="vieux"><trk><name>GPX 1.0</name><trkseg><trkpt lat="45.1" lon="1.7"><ele>10</ele></trkpt><trkpt lat="45.2" lon="1.8"/><trkpt lat="999" lon="1.8"/></trkseg></trk><rte><rtept lat="45" lon="1"/><rtept lat="45.5" lon="1.5"/></rte></gpx>`;
const KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document>
  <Placemark><name>Chemin</name><LineString><coordinates>1.768,45.2694,215 1.760,45.29,300
     1.7521,45.3118,450</coordinates></LineString></Placemark>
  <Placemark><name>Le moulin</name><Point><coordinates>1.7622,45.2905,380</coordinates></Point></Placemark>
  <Placemark><name>Trace gx</name><gx:Track><when>2024-06-12T08:00:00Z</when><when>2024-06-12T09:00:00Z</when><gx:coord>1.70 45.10 100</gx:coord><gx:coord>1.80 45.20 200</gx:coord></gx:Track></Placemark>
</Document></kml>`;
const GEOJSON = JSON.stringify({type: 'FeatureCollection', features: [
    {type: 'Feature', properties: {name: 'Ligne', coordTimes: [iso(0), iso(60), iso(120), iso(180)]}, geometry: {type: 'LineString', coordinates: [[1.7, 45.0, 10], [1.71, 45.01, 12], [1.72, 45.02, 14], [1.73, 45.03, 16]]}},
    {type: 'Feature', properties: {name: 'Deux bouts'}, geometry: {type: 'MultiLineString', coordinates: [[[2, 46], [2.1, 46.1]], [[2.2, 46.2], [2.3, 46.3], [2.4, 46.4]]]}},
    {type: 'Feature', properties: {name: 'Un point'}, geometry: {type: 'Point', coordinates: [1.75, 45.31]}},
    {type: 'Feature', properties: {name: 'Hors bornes'}, geometry: {type: 'Point', coordinates: [500, 45]}}]});
const CSV = 'latitude;longitude;altitude (m);heure;nom\n45,2694;1,7680;215;12/06/2024 08:00;Départ\n45,2900;1,7600;300;12/06/2024 08:30;\n45,3118;1,7521;450;12/06/2024 09:10;Arrivée\n';
const TSV = 'lat\tlon\tele\n45.1\t1.7\t100\n45.2\t1.8\t110\n';
const CSV_PLAIN = '45.1,1.7,100,2024-06-12T08:00:00Z\n45.2,1.8,120,2024-06-12T08:10:00Z\n45.3,1.9,90,2024-06-12T08:20:00Z\n';
const TCX = `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>2024-06-12T08:00:00Z</Id><Lap><Track>
${[[45.1, 1.7, 100, 0], [45.11, 1.71, 105, 60], [45.12, 1.72, 110, 120]].map(([la, lo, e, s]) => `<Trackpoint><Time>${iso(s)}</Time><Position><LatitudeDegrees>${la}</LatitudeDegrees><LongitudeDegrees>${lo}</LongitudeDegrees></Position><AltitudeMeters>${e}</AltitudeMeters></Trackpoint>`).join('')}
<Trackpoint><Time>${iso(180)}</Time><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
const IGC = 'AXCT001 Essai\r\nHFDTE120624\r\nHFPLTPILOTINCHARGE: Jean MAZAUD\r\nB0800004516200N00146100EA0050000600\r\nB0801004516500N00146400EA0052000620\r\nB0802004517000N00146900EA0054000650\r\nLXXX fin\r\n';
const nmeaSum = s => { let c = 0; for (const ch of s) c ^= ch.charCodeAt(0); return `$${s}*${c.toString(16).toUpperCase().padStart(2, '0')}`; };
const NMEA = [nmeaSum('GPRMC,080000.00,A,4516.164,N,00146.080,E,0.0,0.0,120624,,,A'), nmeaSum('GPGGA,080000.00,4516.164,N,00146.080,E,1,08,0.9,215.0,M,49.0,M,,'),
    nmeaSum('GPGGA,080010.00,4516.300,N,00146.000,E,1,08,0.9,220.5,M,49.0,M,,'), '$GPGGA,080020.00,4516.400,N,00146.000,E,1,08,0.9,999,M,49.0,M,,*00', nmeaSum('GNGGA,080030.00,4516.500,N,00145.900,E,1,08,0.9,230.0,M,49.0,M,,')].join('\r\n');
const PLT = 'OziExplorer Track Point File Version 2.1\r\nWGS 84\r\nAltitude is in Feet\r\nReserved 3\r\n0,2,255,Ma trace Ozi,0,0,2,8421376\r\n3\r\n  45.2694,   1.7680,1, 705.4,45455.3333333, 12-Jun-24, 08:00:00\r\n  45.2900,   1.7600,0, 984.3,45455.3541667, 12-Jun-24, 08:30:00\r\n  45.3118,   1.7521,1,-777,45455.375, 12-Jun-24, 09:00:00\r\n';
const OZIWPT = 'OziExplorer Waypoint File Version 1.1\r\nWGS 84\r\nReserved 2\r\nReserved 3\r\n1,Moulin,45.2905,1.7622,45455.3333,0,1,3,0,65535,Le vieux moulin,0,0,0,1247,6,0,17\r\n';
const OSM = `<?xml version="1.0"?><osm version="0.6"><node id="1" lat="45.2694" lon="1.768"/><node id="2" lat="45.29" lon="1.76"/><node id="3" lat="45.3118" lon="1.7521"/><node id="9" lat="45.2905" lon="1.7622"><tag k="name" v="Moulin"/></node><way id="5"><nd ref="1"/><nd ref="2"/><nd ref="3"/><tag k="name" v="Chemin des Mazaud"/></way></osm>`;
const WKT = 'LINESTRING (1.768 45.2694, 1.76 45.29, 1.7521 45.3118)\nPOINT (1.7622 45.2905)';
const RECORDS = JSON.stringify({locations: [{latitudeE7: 452694000, longitudeE7: 17680000, timestamp: iso(0)}, {latitudeE7: 452900000, longitudeE7: 17600000, timestampMs: String(T0 + 600000)}, {latitudeE7: 453118000, longitudeE7: 17521000, timestamp: iso(1200), altitude: 450}]});
const SEMANTIC = JSON.stringify({timelineObjects: [{activitySegment: {startLocation: {latitudeE7: 452694000, longitudeE7: 17680000}, endLocation: {latitudeE7: 453118000, longitudeE7: 17521000}, duration: {startTimestamp: iso(0), endTimestamp: iso(1800)},
    simplifiedRawPath: {points: [{latE7: 452694000, lngE7: 17680000, timestamp: iso(0)}, {latE7: 452900000, lngE7: 17600000, timestamp: iso(900)}, {latE7: 453118000, lngE7: 17521000, timestamp: iso(1800)}]}}},
    {placeVisit: {location: {latitudeE7: 453118000, longitudeE7: 17521000, name: 'Maison de Naves'}, duration: {startTimestamp: iso(1800)}}}]});
const TIMELINE = JSON.stringify({semanticSegments: [{startTime: iso(0), timelinePath: [{point: '45.2694°, 1.768°', time: iso(0)}, {point: '45.29°, 1.76°', time: iso(600)}]}, {startTime: iso(900), visit: {topCandidate: {semanticType: 'HOME', placeLocation: {latLng: '45.3118°, 1.7521°'}}}}]});
/** un fichier FIT : en-tête, définition « record » (20), 3 points, définition « course_point » (32), un point nommé, en-tête compressé */
function fitFile() {
    const b = [], u8 = v => b.push(v & 255), u16 = v => { u8(v); u8(v >> 8); }, u32 = v => { u16(v & 0xffff); u16((v >>> 16) & 0xffff); }, s32 = v => u32(v >>> 0);
    const semi = d => Math.round(d * 2147483648 / 180), ts = s => Math.round((T0 / 1000) - 631065600 + s);
    u8(0x40); u8(0); u8(0); u16(20); u8(4); [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [2, 2, 0x84]].forEach(f => f.forEach(u8));
    [[45.1, 1.7, 100, 0], [45.2, 1.8, 120, 60], [45.3, 1.9, 140, 120]].forEach(([la, lo, e, s]) => { u8(0x00); u32(ts(s)); s32(semi(la)); s32(semi(lo)); u16((e + 500) * 5); });
    u8(0x00); u32(ts(130)); s32(0x7FFFFFFF); s32(0x7FFFFFFF); u16(0xFFFF); // un point sans position : écarté
    u8(0x41); u8(0); u8(0); u16(32); u8(3); [[2, 4, 0x85], [3, 4, 0x85], [6, 8, 0x07]].forEach(f => f.forEach(u8));
    u8(0x01); s32(semi(45.25)); s32(semi(1.85)); [...Buffer.from('Col\0\0\0\0\0')].forEach(u8);
    const data = Buffer.from(b), h = Buffer.alloc(14); h[0] = 14; h[1] = 0x20; h.writeUInt16LE(2132, 2); h.writeUInt32LE(data.length, 4); h.write('.FIT', 8, 'latin1');
    return Buffer.concat([h, data, Buffer.from([0, 0])]);
}
/** une photo JPEG minimale avec sa position EXIF (45°16′12″ N, 1°46′05″ E, 350 m, prise le 12 juin 2024 à 10:15:30) */
function jpegWithGps(lat = [45, 16, 12], lon = [1, 46, 5], when = '2024:06:12 10:15:30') {
    const T = [], w16 = v => T.push(v & 255, (v >> 8) & 255), w32 = v => { w16(v & 0xffff); w16((v >>> 16) & 0xffff); };
    // TIFF petit-boutiste : IFD0 (2 entrées) à 8, GPS IFD, Exif IFD, puis les valeurs
    const ifd0 = 8, gps = ifd0 + 2 + 2 * 12 + 4, gpsN = 6, exif = gps + 2 + gpsN * 12 + 4, vals = exif + 2 + 12 + 4;
    T.push(0x49, 0x49); w16(42); w32(ifd0);
    w16(2); w16(0x8769); w16(4); w32(1); w32(exif); w16(0x8825); w16(4); w32(1); w32(gps); w32(0);
    const rat = [], ratAt = arr => { const at = vals + rat.length * 8; arr.forEach(x => rat.push(x)); return at; };
    const la = ratAt([[lat[0], 1], [lat[1], 1], [lat[2], 1]]), lo = ratAt([[lon[0], 1], [lon[1], 1], [lon[2], 1]]), al = ratAt([[3500, 10]]), dt = vals + rat.length * 8;
    w16(gpsN); w16(1); w16(2); w32(2); T.push(78, 0, 0, 0); w16(2); w16(5); w32(3); w32(la); w16(3); w16(2); w32(2); T.push(69, 0, 0, 0); w16(4); w16(5); w32(3); w32(lo); w16(5); w16(1); w32(1); T.push(0, 0, 0, 0); w16(6); w16(5); w32(1); w32(al); w32(0);
    w16(1); w16(0x9003); w16(2); w32(20); w32(dt); w32(0);
    rat.forEach(([n, d]) => { w32(n); w32(d); }); [...Buffer.from(when + '\0')].forEach(c => T.push(c));
    const app1 = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), Buffer.from(T)]), len = app1.length + 2;
    return Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE1, len >> 8, len & 255]), app1, Buffer.from([0xFF, 0xD9])]);
}
/** une archive KMZ (zip) : le KML stocké tel quel ou compressé (deflate) */
function kmz(text, deflate) {
    const data = Buffer.from(text), body = deflate ? zlib.deflateRawSync(data) : data, name = Buffer.from('doc.kml'), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(deflate ? 8 : 0, 8); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
    return Buffer.concat([h, name, body]);
}

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
    fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
vm.createContext(sb);
const PACK_SVG = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="#bf0a30"/><rect width="1" height="2" fill="#002868"/></svg>').toString('base64');
sb.window.LCNDA_EXT = {enquetePhotoGalleries: {load: async () => ({rows: [ // un pack de drapeaux inventé : le Texas et la Louisiane, un drapeau ancien, une ville
    {id: 'Q1-0', q: 'Q1', name: 'Drapeau du Texas', place: 'Texas', cc: 'us', cat: 'region', from: 1839, to: null, src: PACK_SVG},
    {id: 'Q2-1', q: 'Q2', name: 'Flag of Louisiana', place: '', cc: 'us', cat: 'region', from: 2010, to: null, src: PACK_SVG},
    {id: 'Q2-2', q: 'Q2', name: 'Flag of Louisiana', place: '', cc: 'us', cat: 'historique', from: 1912, to: 2006, src: PACK_SVG},
    {id: 'Q3-3', q: 'Q3', name: 'Drapeau de Valombre', place: 'Valombre', cc: 'us', cat: 'ville', from: null, to: null, src: PACK_SVG},
    {id: 'fi-fr', name: 'France', src: 'assets/vendor/flag-icons/4x3/fr.svg'}]})}};
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-profil-altitude.js', 'heritage-diagram-cartes-plus9.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P9 = ext.diagramCartesPlus9, G = P9.G9, F9 = P9.F9, K = R.KINDS;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m[1]);
const zoneFlags = svg => Object.fromEntries(attrs(svg, /<g class="p9-flag" ([^>]*)>/g).map(a => [a.match(/data-p9-zone="([^"]*)"/)[1], a.match(/data-p9-flag="([^"]*)"/)[1]]));
const parse = (x, n = '') => G.parse(typeof x === 'string' ? x : new Uint8Array(x), n);
const npts = r => r.tracks.map(tr => tr.segs.map(s => s.length));
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const rejects = async (p, re, msg) => { let e = null; try { await p; } catch (x) { e = x; } assert.ok(e, msg + ' : pas refusé'); assert.match(String(e.message), re, msg); };

const sandbox = async () => {
    await t('les deux sortes sont rangées dans Graphiques → Cartes (exemple, réglages, « Depuis l’app », source, export noté)', () => {
        for (const k of KINDS) {
            const kind = K[k]; assert.ok(kind, k); assert.equal(kind.group, 'Cartes', k); assert.ok(kind.label.startsWith(LABELS[k]), kind.label);
            assert.ok(kind.options.length >= 8 && kind.options[0].k === 'rec', k + ' : réglages, l’option conseillée en tête');
            assert.ok(kind.fromApp?.html && kind.fromApp?.bind, k); assert.ok(kind.logExport, k);
            const s = kind.sample(); assert.match(s.o.source, /Exemple inventé/); assert.ok(P9.PRESETS[k].length >= 2, k + ' : au moins deux points de départ « Graphique »');
        }
    });

    /* ── 🥾 la lecture des fichiers ── */
    await t('GPX 1.1 : trace (ele, time) et repères ; GPX 1.0 et itinéraire (rte) ; point hors bornes écarté', async () => {
        const r = await parse(GPX, 'essai.gpx'); assert.equal(r.format, 'gpx'); deq(npts(r), [[4]]); assert.equal(r.wpts.length, 2);
        assert.equal(r.tracks[0].name, 'Le long du méridien & retour'); deq(r.tracks[0].segs[0][3], [1.77, 45.3, 200, T0 + 1800000]);
        assert.equal(r.wpts[0].name, 'Maison natale'); assert.equal(r.wpts[0].ele, 450); assert.equal(r.wpts[1].name, '<script>alert(1)</script>', 'le nom lu tel quel (échappé au dessin)');
        const r0 = await parse(GPX10, 'vieux.txt'); assert.equal(r0.format, 'gpx', 'reconnu au contenu, pas à l’extension'); deq(npts(r0), [[2], [2]]);
    });
    await t('distance (haversine) à 0,5 % près, D+ / D− d’un profil construit, durée et vitesse', async () => {
        const r = await parse(GPX), st = G.statsOf(r.tracks[0].segs);
        assert.ok(Math.abs(st.km - KM_MER) / KM_MER < .005, `${st.km} km au lieu de ${KM_MER}`);
        const paris = [2.3522, 48.8566], londres = [-0.1278, 51.5074]; assert.ok(Math.abs(G.hav(paris, londres) - 343.5) / 343.5 < .005, 'Paris – Londres ≈ 343,5 km : ' + G.hav(paris, londres));
        assert.equal(st.up, 130); assert.equal(st.down, 30); deq(G.climb([100, 150, 120, 200]), {up: 130, down: 30}); deq(G.climb([100, 101, 100, 102, 100]), {up: 0, down: 0}, 'le bruit de moins de 3 m ne compte pas');
        assert.equal(st.dur, 30 * 60000, '30 minutes'); near(st.speed, KM_MER * 2, .05, 'km/h');
    });
    await t('KML (LineString, Point, gx:Track) et KMZ (stocké et compressé)', async () => {
        const r = await parse(KML, 'a.kml'); assert.equal(r.format, 'kml'); deq(npts(r), [[3], [2]]); assert.equal(r.wpts.length, 1); assert.equal(r.wpts[0].name, 'Le moulin');
        deq(r.tracks[0].segs[0][2], [1.7521, 45.3118, 450, null]); assert.equal(r.tracks[1].segs[0][1][3], T0 + 3600000, 'gx:Track : l’heure de chaque point');
        for (const d of [false, true]) { const z = await parse(kmz(KML, d), 'a.kmz'); assert.equal(z.format, 'kmz'); deq(npts(z), [[3], [2]], 'KMZ ' + (d ? 'compressé' : 'stocké')); }
    });
    await t('GeoJSON (LineString avec heures, MultiLineString, Point ; hors bornes écarté)', async () => {
        const r = await parse(GEOJSON, 'x.json'); assert.equal(r.format, 'json'); deq(npts(r), [[4], [2, 3]]); assert.equal(r.wpts.length, 1);
        assert.equal(r.tracks[0].segs[0][3][3], T0 + 180000); assert.equal(G.statsOf(r.tracks[0].segs).dur, 180000);
    });
    await t('CSV (point-virgule, virgule décimale, en-têtes français), TSV, CSV sans en-tête', async () => {
        const r = await parse(CSV, 'trace.csv'); assert.equal(r.format, 'csv'); deq(npts(r), [[3]]); deq(r.tracks[0].segs[0][0], [1.768, 45.2694, 215, Date.UTC(2024, 5, 12, 8, 0)]);
        const t2 = await parse(TSV, 'b.tsv'); deq(npts(t2), [[2]]); assert.equal(t2.tracks[0].segs[0][1][2], 110);
        const t3 = await parse(CSV_PLAIN, 'sans.csv'); deq(npts(t3), [[3]]); assert.equal(t3.tracks[0].segs[0][2][2], 90); assert.equal(t3.tracks[0].segs[0][2][3], Date.UTC(2024, 5, 12, 8, 20));
        const w = await parse('nom;lat;lon\nÉglise;45.27;1.76\nMoulin;45.29;1.76\n', 'lieux.csv'); assert.equal(w.wpts.length, 2, 'tous nommés, sans heure : des repères'); assert.equal(w.tracks.length, 0);
    });
    await t('TCX, FIT (binaire), IGC, NMEA (somme de contrôle), OziExplorer .plt / .wpt, OSM, WKT', async () => {
        const tc = await parse(TCX, 'run.tcx'); assert.equal(tc.format, 'tcx'); deq(npts(tc), [[3]]); assert.equal(tc.tracks[0].segs[0][2][2], 110);
        const fi = await parse(fitFile(), 'sortie.bin'); assert.equal(fi.format, 'fit'); deq(npts(fi), [[3]]); const p = fi.tracks[0].segs[0][1];
        near(p[1], 45.2, 1e-6, 'FIT latitude'); near(p[0], 1.8, 1e-6, 'FIT longitude'); assert.equal(p[2], 120); assert.equal(p[3], T0 + 60000); assert.equal(fi.wpts[0].name, 'Col'); near(fi.wpts[0].lat, 45.25, 1e-6, 'course_point');
        const ig = await parse(IGC, 'vol.igc'); assert.equal(ig.format, 'igc'); deq(npts(ig), [[3]]); near(ig.tracks[0].segs[0][0][1], 45 + 16.2 / 60, 1e-9, 'IGC latitude'); near(ig.tracks[0].segs[0][0][0], 1 + 46.1 / 60, 1e-9, 'IGC longitude');
        assert.equal(ig.tracks[0].segs[0][0][2], 600, 'altitude GPS'); assert.equal(ig.tracks[0].segs[0][2][3], Date.UTC(2024, 5, 12, 8, 2)); assert.match(ig.tracks[0].name, /Jean MAZAUD/);
        const nm = await parse(NMEA, 'gps.log'); assert.equal(nm.format, 'nmea'); deq(npts(nm), [[3]], 'la phrase à la mauvaise somme de contrôle écartée'); near(nm.tracks[0].segs[0][0][1], 45 + 16.164 / 60, 1e-9, 'NMEA'); assert.equal(nm.tracks[0].segs[0][0][2], 215); assert.equal(nm.tracks[0].segs[0][0][3], Date.UTC(2024, 5, 12, 8, 0, 0)); assert.equal(nm.tracks[0].segs[0][2][3], Date.UTC(2024, 5, 12, 8, 0, 30), 'la date de RMC');
        const pl = await parse(PLT, 'a.plt'); assert.equal(pl.format, 'ozi'); deq(npts(pl), [[2, 1]], 'une coupure (1) : un nouveau morceau'); assert.equal(pl.tracks[0].name, 'Ma trace Ozi'); near(pl.tracks[0].segs[0][0][2], 215, .1, 'pieds → m'); assert.equal(pl.tracks[0].segs[1][0][2], null, '-777 : pas d’altitude');
        const ow = await parse(OZIWPT, 'a.wpt'); assert.equal(ow.wpts.length, 1); assert.equal(ow.wpts[0].name, 'Moulin'); near(ow.wpts[0].ele, 380.1, .1, 'Ozi wpt altitude');
        const os2 = await parse(OSM, 'a.osm'); assert.equal(os2.format, 'osm'); deq(npts(os2), [[3]]); assert.equal(os2.tracks[0].name, 'Chemin des Mazaud'); assert.equal(os2.wpts[0].name, 'Moulin');
        const wk = await parse(WKT, 'a.wkt'); assert.equal(wk.format, 'wkt'); deq(npts(wk), [[3]]); deq([wk.wpts[0].lat, wk.wpts[0].lon], [45.2905, 1.7622]);
    });
    await t('historique des positions Google (Records.json, Semantic Location History, Timeline.json du téléphone)', async () => {
        const a = await parse(RECORDS, 'Records.json'); assert.equal(a.format, 'takeout'); deq(npts(a), [[3]]); assert.equal(a.tracks[0].segs[0][1][3], T0 + 600000);
        const b = await parse(SEMANTIC, '2024_JUNE.json'); deq(npts(b), [[3]]); assert.equal(b.wpts[0].name, 'Maison de Naves');
        const c = await parse(TIMELINE, 'Timeline.json'); deq(npts(c), [[2]]); assert.equal(c.wpts.length, 1); near(c.wpts[0].lat, 45.3118, 1e-9, 'visite');
    });
    await t('photo JPEG : la position EXIF (DMS → décimal), l’altitude, la date ; plusieurs photos → un parcours dans l’ordre des dates', async () => {
        const r = await parse(jpegWithGps(), 'IMG_0001.jpg'); assert.equal(r.format, 'jpeg'); const w = r.wpts[0];
        near(w.lat, 45 + 16 / 60 + 12 / 3600, 1e-9, 'latitude'); near(w.lon, 1 + 46 / 60 + 5 / 3600, 1e-9, 'longitude'); assert.equal(w.ele, 350); assert.equal(w.t, Date.UTC(2024, 5, 12, 10, 15, 30)); assert.equal(w.name, 'IMG_0001.jpg');
        const r2 = await parse(jpegWithGps([45, 20, 0], [1, 50, 0], '2024:06:12 09:00:00'), 'IMG_0000.jpg');
        const list = G.photosToTrack([r, r2]); const tr = list.find(x => x.tracks.length); deq(npts(tr), [[2]]); near(tr.tracks[0].segs[0][0][1], 45 + 20 / 60, 1e-9, 'la plus ancienne d’abord');
        await rejects(parse(Buffer.from([0xFF, 0xD8, 0xFF, 0xD9]), 'vide.jpg'), /pas de position GPS/, 'photo sans position');
    });
    await t('coordonnées collées : DMS → décimal exact, DDM, N45 16.2 E1 46.5, décimales, Ouest, liens Google Maps, geo:, Plus Code', async () => {
        const c = G.coordOf;
        deq(J(c('45°16′N 1°46′E')), {lat: 45 + 16 / 60, lon: 1 + 46 / 60, ele: null, name: ''});
        deq([c('45°16′12″N 1°46′05″E').lat, c('45°16′12″N 1°46′05″E').lon], [45 + 16 / 60 + 12 / 3600, 1 + 46 / 60 + 5 / 3600]);
        deq([c("45°16'12\"N, 1°46'05\"E").lat, c("45°16'12\"N, 1°46'05\"E").lon], [45 + 16 / 60 + 12 / 3600, 1 + 46 / 60 + 5 / 3600], 'apostrophes droites');
        deq([c('45°16.2′N 1°46.5′E').lat, c('45°16.2′N 1°46.5′E').lon], [45 + 16.2 / 60, 1 + 46.5 / 60]);
        deq([c('N45 16.2 E1 46.5').lat, c('N45 16.2 E1 46.5').lon], [45 + 16.2 / 60, 1 + 46.5 / 60]);
        deq([c('40°26′46″S 79°58′56″O').lat, c('40°26′46″S 79°58′56″O').lon], [-(40 + 26 / 60 + 46 / 3600), -(79 + 58 / 60 + 56 / 3600)], 'Sud, Ouest (O)');
        deq(J(c('Maison natale 45.2694, 1.7680')), {lat: 45.2694, lon: 1.768, ele: null, name: 'Maison natale'});
        deq([c('-33.8688 151.2093').lat, c('-33.8688 151.2093').lon], [-33.8688, 151.2093]); deq([c('45,2694 1,768').lat, c('45,2694 1,768').lon], [45.2694, 1.768], 'virgule décimale');
        deq([c('https://www.google.com/maps/@45.2694,1.768,15z').lat, c('https://www.google.com/maps/@45.2694,1.768,15z').lon], [45.2694, 1.768]);
        deq([c('https://maps.google.com/?q=45.27,1.77').lat, c('https://maps.google.com/?q=45.27,1.77').lon], [45.27, 1.77]);
        deq([c('https://www.google.com/maps/place/Tulle/@45.2,1.7,13z/data=!3d45.2694!4d1.768').lat, c('https://www.google.com/maps/place/Tulle/@45.2,1.7,13z/data=!3d45.2694!4d1.768').lon], [45.2694, 1.768], 'le lieu (!3d !4d), pas le centre de la vue');
        deq(J(c('geo:45.31,1.75,400')), {lat: 45.31, lon: 1.75, ele: 400, name: ''});
        const pc = c('8FW4V75V+8Q'); near(pc.lat, 48.8583, .0005, 'Plus Code (tour Eiffel)'); near(pc.lon, 2.2945, .0005, 'Plus Code');
        assert.equal(c('95°10′N 1°E'), null, 'latitude impossible'); assert.equal(c('45°75′N 1°E'), null, 'minutes impossibles'); assert.equal(c('bonjour'), null);
        const r = await parse('Départ 45.2694, 1.768\n45.27, 1.77\n45.28, 1.78\n45.29, 1.79\nn’importe quoi', 'colle.txt'); assert.equal(r.format, 'text'); deq(npts(r), [[3]]); assert.equal(r.wpts.length, 1); assert.equal(r.skipped, 1);
    });
    await t('refus clairs : trop gros, vide, abîmé, sans position, JSON qui n’est pas du GeoJSON ; diagramme trop gros', async () => {
        await rejects(parse(new Uint8Array(G.FILE_MAX + 1), 'gros.gpx'), /trop gros \(plus de 20 Mo\)/, 'trop gros');
        await rejects(parse('', 'vide.gpx'), /vide/, 'vide');
        await rejects(parse('<gpx><trk><trkseg><trkpt lat="999" lon="1"/><trkpt lat="91" lon="1"/></trkseg></trk></gpx>', 'x.gpx'), /Aucune position/, 'hors bornes');
        await rejects(parse('{"type": "Feature", ', 'x.json'), /abîmé/, 'JSON abîmé');
        await rejects(parse('{"truc": 1}', 'x.json'), /ni du GeoJSON/, 'JSON inconnu');
        const bad = fitFile(); bad[14] = 0x05; // un message de données sans définition
        await rejects(parse(bad, 'x.fit'), /FIT illisible|abîmé/, 'FIT abîmé');
        await rejects(parse(Buffer.from('PK\x03\x04' + 'x'.repeat(40)), 'x.kmz'), /KML|KMZ|abîmé/, 'KMZ sans KML');
        const big = {name: 'long', segs: [Array.from({length: 4999}, (_, i) => [1 + i * 1e-4, 45 + Math.sin(i) * 1e-3, 100.5, T0 + i * 1000])]};
        assert.throws(() => G.addParsed({}, Array.from({length: 12}, () => ({tracks: [big], wpts: []}))), /trop pour un seul diagramme/, 'trop de points pour un diagramme');
    });
    await t('Douglas–Peucker : les deux bouts gardés, ≤ 5 000 points, les heures des points gardés', () => {
        let x = 1.7, y = 45.2; const pts = Array.from({length: 20000}, (_, i) => { x += Math.cos(i / 50) * 2e-5 + (i % 7) * 1e-6; y += Math.sin(i / 70) * 2e-5; return [x, y, 100 + Math.sin(i / 100) * 50, T0 + i * 1000]; });
        const [s] = G.simplify([pts]); assert.ok(s.length <= 5000 && s.length > 100, 'nombre de points : ' + s.length);
        assert.equal(s[0], pts[0]); assert.equal(s[s.length - 1], pts[pts.length - 1]); assert.ok(s.every(p => p[3] === T0 + pts.indexOf(p) * 1000), 'les heures des points gardés');
        const packed = G.packTrack({name: 'long', segs: [pts]}, 0); assert.ok(packed.n <= 5000); assert.equal(packed.n0, 20000); assert.equal(packed.segs[0][packed.segs[0].length - 1][3], 19999, 'secondes depuis le départ');
        const back = G.unpack(packed, 0); assert.ok(Math.abs(back.st.km - G.statsOf([pts]).km) < .01, 'la distance calculée avant simplification est gardée');
    });
    await t('🥾 le dessin : tracé, départ ●, arrivée ⚑, bornes, repères, profil d’altitude, dégradé ; noms échappés ; repère relié à une personne', async () => {
        const r = await parse(GPX), s = G.addParsed({o: {map: 'fr'}}, [r]); s.rows[0].pid = 7; s.rows[0].who = 'Jean MAZAUD';
        const svg = await draw('gpstrack', s);
        has(svg, /data-geo-map/); has(svg, /data-p9-track="0"/); has(svg, /data-p9-start="0"/); has(svg, /data-p9-end="0"/); has(svg, /data-p9-profile="1"/);
        assert.ok(attrs(svg, /data-p9-km="([\d.]+)"/g).length >= 3, 'des bornes kilométriques'); assert.equal(attrs(svg, /data-p9-wpt="(\d+)"/g).length, 2);
        has(svg, /data-cq-person="7"/); has(svg, /👤 Maison natale/);
        assert.ok(!/<script>alert/.test(svg)); has(svg, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/); has(svg, /Le long du méridien &amp; retour/);
        has(svg, /33,4 km · D\+ 130 m · D− 30 m · durée 30 min · 66,7 km\/h de moyenne · 12 juin 2024/);
        const ele = await draw('gpstrack', {...s, o: {...s.o, colorBy: 'ele'}}); has(ele, /data-p9-grad="ele"/); assert.ok(new Set(attrs(ele, /data-p9-track="0" d="[^"]*" stroke="(#[0-9a-f]{6})"/g)).size >= 3, 'plusieurs teintes');
        const spd = await draw('gpstrack', {...s, o: {...s.o, colorBy: 'speed'}}); has(spd, /data-p9-grad="speed"/);
        const none = await draw('gpstrack', {...s, o: {...s.o, mapBg: 'none', proj: 'mercator'}}); has(none, /data-map-bg="none"/, 'le fond de ⚙️ Personnaliser passe par drawBase');
        assert.ok(!/data-geo-wait|data-p9-wait/.test(none));
        const s0 = K.gpstrack.sample(); const sv = await draw('gpstrack', s0); has(sv, /data-p9-profile/); has(sv, /Maison natale de Jean MAZAUD/);
    });
    await t('🧭 l’itinéraire d’une vie et 📍 les lieux de la famille (réponses de l’app → parcours et repères)', async () => {
        const life = {id: 3, name: 'Jean MAZAUD', steps: [['BIRT', '1850', 1850, '1850-03-02', 1], ['RESI', '1875', 1875, '', 2], ['MARR', '1880', 1880, '', 2], ['DEAT', '1920', 1920, '', 3]],
            places: {1: ['Naves', 45.3118, 1.7521, 'France', '', ''], 2: ['Tulle', 45.2694, 1.768, 'France', '', ''], 3: ['Paris', 48.8566, 2.3522, 'France', '', '']}};
        const s = G.lifeToSpec({}, life, false); deq(J(s.tracks[0].segs[0].map(p => [p[0], p[1]])), [[1.7521, 45.3118], [1.768, 45.2694], [2.3522, 48.8566]], 'un point par lieu, dans l’ordre');
        assert.equal(s.tracks[0].kind, 'life'); assert.equal(s.rows.length, 4); assert.equal(s.rows[0].pid, 3);
        const svg = await draw('gpstrack', s); has(svg, /3 lieux/); has(svg, /1850–1920/); assert.ok(!/data-p9-profile/.test(svg));
        const pl = G.placesToSpec({}, {rows: [[1, 5, 1800, 1900], [2, 2, null, null]], places: {1: ['Naves', 45.3118, 1.7521, 'France', '', ''], 2: ['Tulle', 45.2694, 1.768, 'France', '', '']}}, false);
        assert.equal(pl.rows.length, 2); assert.equal(pl.o.coords, 'dec'); const sp = await draw('gpstrack', pl); has(sp, /45,3118° N · 1,7521° E/);
    });

    /* ── 🚩 la carte aux drapeaux ── */
    const US = {map: 'pays', country: 'US', level: 'adm1'};
    await t('🚩 pays d’origine le plus fréquent : des Italiens à New York → 🇮🇹, égalité, le 2e dans un coin, sans ceux nés dans le pays même', async () => {
        const rows = [...Array(4)].map((_, i) => ({name: 'P' + i, origin: 'Italie', label: 'New York 40.7128, -74.006'})).concat([{name: 'Q', origin: 'Irlande', label: 'New York 40.7128, -74.006'}, {name: 'R', origin: 'IE', label: 'Boston 42.36, -71.06'},
            {name: 'S', origin: 'États-Unis', label: 'Boston 42.36, -71.06'}, {name: 'U', origin: 'France', label: 'San Antonio 29.42, -98.49'}, {name: 'V', origin: 'Portugal', label: 'San Antonio 29.42, -98.49'}, {name: 'W', origin: '', born: 'Naples 40.85, 14.27', label: 'Chicago 41.88, -87.63'}]);
        const svg = await draw('flagmap', {o: US, rows}), Z = zoneFlags(svg);
        assert.equal(Z['US-NY'], 'fi:it'); assert.equal(Z['US-MA'], 'fi:ie', 'le natif des États-Unis ne compte pas'); assert.equal(Z['US-IL'], 'fi:it', 'le pays d’après le lieu de naissance (Naples)'); assert.equal(Z['US-TX'], 'fi:fr', 'égalité : par ordre alphabétique');
        has(svg, /data-p9-zone="US-TX" data-p9-tie="1"/); has(svg, /data-p9-second="fi:ie"/, 'le 2e à New York dans un coin'); has(svg, /data-p9-second="fi:pt"/);
        assert.equal(Z['US-NV'], undefined, 'personne : la zone reste unie');
        has(svg, /<clipPath id="[^"]+"><path d="M[^"]+" clip-rule="evenodd"\/><\/clipPath>/); has(svg, /clip-path="url\(#p9f\d+z\d+\)"/);
        has(svg, /<symbol id="[^"]+" viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice"><image href="data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+"/, 'les images dans le dessin (export)');
        assert.ok(!/href="(?!#|data:image\/)/.test(svg), 'aucune image prise ailleurs');
        has(svg, /Drapeaux présents/); has(svg, /data-p9-item="fi:it"/); has(svg, /Italie · 2 zones, 5 personnes/);
        const nat = await draw('flagmap', {o: {...US, native: true}, rows}); assert.equal(zoneFlags(nat)['US-MA'], 'fi:us', 'avec les natifs : égalité 1–1, États-Unis avant Irlande (ordre alphabétique)');
        const no2 = await draw('flagmap', {o: {...US, second: false}, rows}); assert.ok(!/data-p9-second="fi:ie"/.test(no2)); has(no2, /data-p9-second="fi:pt"/, 'une égalité garde ses deux drapeaux');
        const world = await draw('flagmap', {o: {map: 'monde'}, rows: [{name: 'A', origin: 'Italie', label: 'Paris 48.85, 2.35'}, {name: 'B', origin: 'Espagne', label: 'Buenos Aires -34.6, -58.38'}, {name: 'C', origin: 'Italie', label: 'Buenos Aires -34.6, -58.38'}, {name: 'D', origin: 'Italie', label: 'Buenos Aires -34.6, -58.38'}]});
        deq([zoneFlags(world).FR, zoneFlags(world).AR], ['fi:it', 'fi:it'], 'pays du monde');
    });
    await t('🚩 le drapeau de chaque zone : pays (flag-icons), États (pack inventé : Texas, Louisiane), « drapeau non installé » listé', async () => {
        const world = await draw('flagmap', {o: {map: 'eu', level: 'pays', mode: 'own'}}), Z = zoneFlags(world);
        assert.equal(Z.FR, 'fi:fr'); assert.equal(Z.DE, 'fi:de'); assert.equal(Z.IT, 'fi:it');
        const us = await draw('flagmap', {o: {...US, mode: 'own'}}), U = zoneFlags(us);
        assert.equal(U['US-TX'], 'q:Q1', 'Texas : par le nom du lieu'); assert.equal(U['US-LA'], 'q:Q2', 'Louisiane : « Flag of Louisiana » (nom anglais de la zone)'); assert.equal(Object.keys(U).length, 2);
        has(us, /Drapeau non installé : [^<]*Washington/); has(us, /data-p9-install="1"/); has(us, /📦 Installer/);
        has(us, /<image href="data:image\/svg\+xml;base64,/);
        assert.equal(F9.keysOf('Drapeau de l’État du Texas').includes('texas'), true); assert.equal(F9.keysOf('Flag of the State of Ohio').includes('ohio'), true);
    });
    await t('🚩 à la main : code, nom de pays, élément d’un pack ; drapeau inconnu listé ; zone inconnue signalée', async () => {
        const svg = await draw('flagmap', {o: {...US, mode: 'hand'}, hand: [{zone: 'Texas', flag: 'mx'}, {zone: 'Ohio', flag: 'Hongrie'}, {zone: 'Louisiane', flag: 'Q2'}, {zone: 'Maine', flag: 'gb-sct'}, {zone: 'Iowa', flag: 'zzz-inconnu'}, {zone: 'Atlantide', flag: 'fr'}]});
        deq(zoneFlags(svg), {'US-TX': 'fi:mx', 'US-OH': 'fi:hu', 'US-LA': 'q:Q2', 'US-ME': 'fi:gb-sct'});
        has(svg, /Iowa \(zzz-inconnu\)/); has(svg, /Pas trouvé sur cette carte : Atlantide/);
    });
    await t('🚩 les textes venus des données sont échappés ; rien en attente ; le fond de ⚙️ Personnaliser s’applique', async () => {
        const svg = await draw('flagmap', {o: {...US, mapBg: 'none'}, rows: [{name: '<b>x</b>', origin: 'Italie', label: '"><script>x</script> 40.71, -74.0'}]});
        assert.ok(!/<script>x|<b>x/.test(svg)); has(svg, /data-map-bg="none"/); assert.ok(!/data-geo-wait|data-p9-wait/.test(svg));
        const ex = await draw('flagmap', K.flagmap.sample()); assert.ok(Object.keys(zoneFlags(ex)).length >= 10, 'l’exemple'); assert.equal(zoneFlags(ex)['US-NY'], 'fi:it');
    });

    await t('🎞 Studio d’animation : « Avancée du parcours » et « Les drapeaux qui arrivent » (apply pur, rendus différents, repère qui avance)', async () => {
        const PG = K.gpstrack.animParams.find(x => x.key === 'progress'); assert.ok(PG && PG.min === 0 && PG.max === 1 && !PG.auto, 'progress, sans avance seule');
        const s0 = K.gpstrack.sample(), before = JSON.stringify(s0), a = PG.apply(s0, .3); assert.equal(JSON.stringify(s0), before, 'apply ne touche pas le diagramme'); assert.equal(a.o.__progress, .3); assert.notEqual(a, s0);
        const plain = await draw('gpstrack', s0), p3 = await draw('gpstrack', PG.apply(s0, .3)), p7 = await draw('gpstrack', PG.apply(s0, .7));
        assert.ok(!/data-p9-tip/.test(plain), 'sans réglage : le dessin d’avant'); assert.ok(/data-p9-end="0"/.test(plain));
        assert.notEqual(p3, p7); const tipOf = sv => { const m = sv.match(/data-p9-tip="0" data-x="([\d.-]+)" data-y="([\d.-]+)"/); return m && [+m[1], +m[2]]; };
        const t3 = tipOf(p3), t7 = tipOf(p7); assert.ok(t3 && t7, 'un repère au bout'); assert.ok(Math.hypot(t3[0] - t7[0], t3[1] - t7[1]) > 20, 'le repère avance');
        assert.ok(!/data-p9-end="0"/.test(p3), 'pas encore d’arrivée'); assert.ok(/data-p9-pcursor="0"/.test(p3), 'le profil montre l’avancée'); assert.ok(/>\d{2}:\d{2}</.test(p3), 'l’heure au bout');
        const len = sv => attrs(sv, /data-p9-track="0" d="([^"]*)"/g).join('').length; assert.ok(len(p3) < len(p7) && len(p7) < len(plain) + 50, 'le tracé s’allonge');
        const r = await parse(GPX), noT = G.addParsed({o: {map: 'fr'}}, [{...r, tracks: r.tracks.map(tr => ({...tr, segs: tr.segs.map(sg => sg.map(q => [q[0], q[1], q[2], null]))}))}]);
        const half = await draw('gpstrack', PG.apply(noT, .5)), tp = tipOf(half); assert.ok(tp, 'sans heures : à la distance');
        const FS = K.flagmap.animParams.find(x => x.key === 'flagSize'), RV = K.flagmap.animParams.find(x => x.key === '__reveal'); assert.ok(FS && FS.min === .5 && FS.max === 3 && !FS.apply, 'flagSize (forme courte)');
        const f0 = K.flagmap.sample(), fb = JSON.stringify(f0); RV.apply(f0, .5); assert.equal(JSON.stringify(f0), fb);
        const r0 = await draw('flagmap', RV.apply(f0, 0)), r1 = await draw('flagmap', RV.apply(f0, 1)), rh = await draw('flagmap', RV.apply(f0, .5)), full = await draw('flagmap', f0);
        const nf = sv => Object.keys(zoneFlags(sv)).length; assert.equal(nf(r0), 0, '0 : aucun drapeau'); assert.equal(nf(r1), nf(full), '1 : tous'); assert.ok(nf(rh) > 0 && nf(rh) < nf(r1), 'à moitié');
        const hand = {o: {...US, mode: 'hand'}, hand: [{zone: 'Texas', flag: 'mx'}, {zone: 'Ohio', flag: 'hu'}, {zone: 'Iowa', flag: 'de'}]};
        deq(Object.keys(zoneFlags(await draw('flagmap', RV.apply(hand, .34)))), ['US-IA'], 'à la main : par ordre alphabétique');
        const big = await draw('flagmap', {...f0, o: {...f0.o, flagSize: 2}}); assert.notEqual(big, full, 'la taille des petits drapeaux change le dessin');
        for (const sv of [plain, p3, full, r1]) assert.ok(!/<image[^>]*?href="(?!data:|media\/|api\.php)/.test(sv), 'images : data: seulement');
    });
    await t('rien n’est écrit, rien ne part en ligne (lecture seule)', () => {
        const js = src(FILE); assert.doesNotMatch(js, /method:\s*['"]POST|_write'|fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon/);
        assert.doesNotMatch(src('lib/cartes_plus9.php'), /INSERT|UPDATE |DELETE |file_get_contents\(\s*['"]https?:|curl_/);
    });
    await t('textes traduits dans les 7 premières langues (i18n-extract)', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            X.tCalls(path.join(appRoot, FILE)).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(path.join(appRoot, FILE)).forEach(x => { if (!has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); });
            deq([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 40).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/diagramme-cartes-plus9.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 60)));
    });
    await t('chargé par l’app (index.php après la dernière vague, ?v=), données par api.php, export noté', () => {
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus9\.js\?v=\d+/);
        const last = Math.max(...[...idx.matchAll(/heritage-diagram-cartes-plus(\d*)\.js/g)].filter(m => Number(m[1] || 1) < 9).map(m => m.index)); assert.ok(idx.indexOf('heritage-diagram-cartes-plus9.js') > last, 'après les autres vagues');
        assert.match(src('api.php'), /'cartes_plus9' =>/); assert.match(src('lib/verrou.php'), /'flagmap', 'gpstrack'/); assert.match(src('assets/js/app-verrou.js'), /map_gpstrack:/);
    });
};

/* ═════ 2 et 3. Serveur, navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,state,country,latitude,longitude) VALUES
 (1,'Naples','Campanie','Italie',40.8518,14.2681),(2,'New York','New York','États-Unis',40.7128,-74.006),(3,'Tulle','Corrèze','France',45.2694,1.768),(4,'Naves','Corrèze','France',45.3118,1.7521),
 (5,'Dublin','','Irlande',53.3498,-6.2603),(6,'Boston','Massachusetts','États-Unis',42.3601,-71.0589),(7,'Le Puy perdu','','France',NULL,NULL),(8,'Brooklyn','New York','États-Unis',40.6782,-73.9442)");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Pietro','LACOMBE','male','deceased',0,0],[3,'Maria','LACOMBE','female','deceased',0,0],[4,'Antoine','DURAND','male','deceased',0,0],
  [20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(2,21,22)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','2 mars 1850',1850,'1850-03-02',4],[2,'person',1,null,'RESI','1875',1875,'1875',3],[3,'person',1,null,'DEAT','1920',1920,'1920',7],[4,'person',1,null,'BURI','1920',1920,'1920',3],
  [5,'person',2,null,'BIRT','1870',1870,'1870',1],[6,'person',2,null,'DEAT','1930',1930,'1930',2],[7,'person',3,null,'BIRT','1872',1872,'1872',1],[8,'family',null,1,'MARR','1895',1895,'1895',8],
  [9,'person',4,null,'BIRT','1880',1880,'1880',3],[10,'person',4,null,'DEAT','1950',1950,'1950',2],
  [11,'person',20,null,'BIRT','1990',1990,'1990',5],[12,'person',20,null,'RESI','2010',2010,'2010',6],[13,'person',21,null,'BIRT','1850',1850,'1850',5],[14,'person',21,null,'DEAT','1900',1900,'1900',6],
  [15,'person',22,null,'BIRT','1950',1950,'1950',5],[16,'family',null,2,'MARR','1975',1975,'1975',6]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
echo 'ok';`;
const GPX_FILE = GPX;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cp9-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async q => (await fetch(`${base}api.php?action=cartes_plus9&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
    const gpxPath = path.join(dir, 'parcours.gpx'); fs.writeFileSync(gpxPath, GPX_FILE);
    try {
        await t('serveur 🚩 origines : naissance et lieux de vie ; jamais un vivant ni une fiche confidentielle ; des Italiens à New York → 🇮🇹', async () => {
            const r = await get({what: 'origins'}); const by = new Map(r.rows.map(x => [x[0], x]));
            deq([...by.keys()].sort(), [1, 2, 3, 4]); assert.equal(by.get(2)[1], 1, 'né à Naples'); deq([...by.get(2)[2]].sort(), [2, 8], 'mort à New York, marié à Brooklyn');
            assert.doesNotMatch(JSON.stringify(r), SECRET, 'ni vivante ni fiche confidentielle (ni leurs lieux)'); assert.equal(r.places[1][3], 'Italie');
            assert.equal((await get({what: 'nope'})).error, 'Demande inconnue.');
            const s = F9.originsToSpec({o: {map: 'pays', country: 'US', level: 'adm1'}}, r); const svg = await draw('flagmap', s), Z = zoneFlags(svg);
            assert.equal(Z['US-NY'], 'fi:it', 'les Italiens de New York'); assert.equal(Object.keys(Z).length, 1); assert.doesNotMatch(svg, SECRET);
        });
        await t('serveur 🧭 itinéraire d’une vie (ordre des dates) et 📍 lieux de la famille ; personne vivante refusée', async () => {
            const r = await get({what: 'life', root: 1}); deq(r.steps.map(x => x[0]), ['BIRT', 'RESI', 'DEAT', 'BURI']); assert.equal(r.name, 'Jean MAZAUD'); assert.equal(r.places[7][1], null, 'lieu sans position');
            assert.match((await get({what: 'life', root: 20})).error, /vivante ou confidentielle/); assert.match((await get({what: 'life', root: 21})).error, /vivante ou confidentielle/);
            const s = G.lifeToSpec({}, r, false); assert.equal(s.tracks[0].segs[0].length, 2, 'Naves → Tulle (le lieu sans position écarté)');
            const pl = await get({what: 'places'}); assert.ok(pl.rows.length >= 4); assert.ok(!pl.rows.some(x => [5, 6].includes(x[0])), 'les lieux des seuls vivants et fiches confidentielles : jamais'); assert.equal(pl.unplaced, 1);
            assert.match((await get({what: 'person', id: 22})).error, /vivante ou confidentielle/); assert.equal((await get({what: 'person', id: 1})).name, 'Jean MAZAUD'); assert.equal((await get({what: 'place', id: 4})).name, 'Naves');
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, clair', {viewport: {width: 390, height: 844}}, false], ['1440 px, sombre', {viewport: {width: 1440, height: 900}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus9 && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramGraphique, null, {timeout: 30000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                await t(`galerie « Nouveau diagramme » : les deux cartes dans Cartes, vignettes dessinées (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait], dialog.h-dg-gallery [data-p9-wait]'), null, {timeout: 40000});
                    const tiles = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                    for (const k of KINDS) { const tl = tiles.find(x => x.text.includes(LABELS[k])); assert.ok(tl, k + ' dans la galerie'); assert.ok(tl.map, k + ' : vignette dessinée'); assert.equal(tl.group, 'Cartes', k); }
                    await noSide(); await closeAll(p);
                });
                await t(`🥾 import d’un GPX par le champ fichier → tracé et profil d’altitude ; « Graphique » ≥ 2 départs (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'gpstrack'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000}); await noSide(); await shot(p, `gpstrack-exemple-${tag}`);
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-p9-file]', {state: 'attached'});
                    assert.ok(await p.$$eval('[data-dgg] option', x => x.length) >= 3, '« Graphique » : au moins deux départs');
                    await p.setInputFiles('[data-p9-file]', gpxPath);
                    await p.waitForFunction(() => { const h = document.querySelector('[data-dg-preview]')?.innerHTML || ''; return h.includes('data-p9-profile') && h.includes('Le long du méridien'); }, null, {timeout: 30000})
                        .catch(async () => { throw new Error('pas de tracé : ' + (await p.evaluate(() => (document.querySelector('[data-cq-msg]')?.textContent || '') + ' | ' + (document.querySelector('[data-dg-preview]')?.textContent || '').slice(0, 300)))); });
                    const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); has(svg, /data-p9-track="0"/); has(svg, /D\+ 130 m/); assert.ok(!/<script>alert/.test(svg));
                    await noSide(); await shot(p, `gpstrack-gpx-${tag}`);
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq="src"]'); await p.selectOption('[data-cq="src"]', 'life'); await p.click('[data-cq-go]');
                    await p.waitForFunction(() => (document.querySelector('[data-dg-preview]')?.innerHTML || '').includes('Itinéraire de Jean MAZAUD'), null, {timeout: 20000}); await shot(p, `gpstrack-vie-${tag}`);
                    await closeAll(p);
                });
                await t(`🚩 exemple, puis « Depuis l’app » : les Italiens de New York ; « Graphique » ≥ 2 départs (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'flagmap'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-p9-flag]', {timeout: 40000, state: 'attached'}); await noSide(); await shot(p, `flagmap-exemple-${tag}`);
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                    assert.ok(await p.$$eval('[data-dgg] option', x => x.length) >= 3, '« Graphique » : au moins deux départs');
                    await p.click('[data-cq-go]');
                    await p.waitForFunction(() => { const h = document.querySelector('[data-dg-preview]')?.innerHTML || ''; return /data-p9-zone="US-NY"/.test(h) && !h.includes('data-p9-wait'); }, null, {timeout: 30000})
                        .catch(async () => { throw new Error('attendu New York : ' + (await p.evaluate(() => (document.querySelector('[data-cq-msg]')?.textContent || '') + ' | ' + (document.querySelector('[data-dg-preview]')?.textContent || '').slice(0, 300)))); });
                    const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); has(svg, /data-p9-flag="fi:it" data-p9-zone="US-NY"/); assert.doesNotMatch(svg, SECRET);
                    await noSide(); await shot(p, `flagmap-app-${tag}`); await closeAll(p);
                });
                await t(`les deux cartes : SVG valides qui s’ouvrent comme une image, drapeaux en data: (export) (${label})`, async () => {
                    const bad = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = [];
                        for (const k of kinds) { const sp = {kind: k, ...R.KINDS[k].sample()}, svg = R.svg(await R.KINDS[k].resolve(sp), 900);
                            if (!/data-geo-map/.test(svg)) out.push(k + ' : pas de carte'); if (/data-geo-wait|data-p9-wait/.test(svg)) out.push(k + ' : en attente');
                            if (k === 'flagmap' && !/<image href="data:image\//.test(svg)) out.push(k + ' : drapeaux pas dans le dessin');
                            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' : XML');
                            if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' : image'); }
                        return out; }, KINDS);
                    deq(bad, []);
                });
                await t(`aucune erreur JavaScript (${label})`, () => { deq(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.P9_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Cartes vague 9 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
