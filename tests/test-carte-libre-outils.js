'use strict';
/**
 * 🖌 Carte à dessiner — vague 2 : outils, « ➕ Ajouter des données », calendriers (assets/js/heritage-carte-libre-outils.js) :
 *     node tests/test-carte-libre-outils.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : lecture des fichiers créés par l'essai (GeoJSON, GeoJSON en Lambert-93, GPX, KML, KMZ, Shapefile .zip,
 *    CSV latitude / longitude, CSV au code INSEE rattaché aux communes, XLSX, tableau collé), refus propres (DOCTYPE, .xls, trop gros,
 *    pas de position), plusieurs fichiers d'un coup (un calque chacun, « réunir » si mêmes colonnes), poids borné ; dessin : couleurs par
 *    valeur (tranches calculées, légende toute seule), catégories, taille selon une valeur, étiquettes, filtres, zones de communes,
 *    texte échappé ; outils : zone à X km (cercle juste), réunir (les traits communs disparaissent), découper (cadre / zone), temps
 *    (curseur, cumul / fenêtre, année dans le calendrier, note du passage au grégorien, sorte « cartelibre » pour le Studio) ;
 *    calendriers de l'app (julien, hébraïque, républicain, double date, telle qu'écrite) ; sources « ma généalogie » (vivantes masquées,
 *    métier, personnes / lieux) et « données de l'app » (moteur de listes, pas installée → message).
 * 2. Navigateur (Playwright) : ➕ Ajouter des données → 4 fichiers glissés d'un coup → 4 calques ; zones colorées par valeur ;
 *    📏 zone autour d'un lieu de la famille ; ⏳ curseur du temps ; 📅 calendrier ; 390 px sombre sans débordement ; aucune erreur.
 * Captures (×2) : $CL_SHOTS ou le dossier « carte-libre/vague2-outils » du brouillon de la session.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.CL_SHOTS || '';
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ── les petits fichiers de l'essai ── */
const enc = s => new TextEncoder().encode(s);
const GEOJSON = JSON.stringify({type: 'FeatureCollection', features: [
    {type: 'Feature', geometry: {type: 'Point', coordinates: [1.26, 45.83]}, properties: {nom: 'Moulin de Valombre', annee: 1780, valeur: 12, note: '<img src=x onerror=alert(1)>'}},
    {type: 'Feature', geometry: {type: 'Point', coordinates: [1.40, 45.90]}, properties: {nom: 'Forge LACOMBE', annee: 1850, valeur: 40}},
    {type: 'Feature', geometry: {type: 'LineString', coordinates: [[1.2, 45.8], [1.3, 45.85], [1.35, 45.9]]}, properties: {nom: 'Chemin', valeur: 3}},
    {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.1, 45.7], [1.2, 45.7], [1.2, 45.75], [1.1, 45.7]]]}, properties: {nom: 'Pré', valeur: 7}},
    {type: 'Feature', geometry: null, properties: {nom: 'Sans forme'}}]});
const L93 = JSON.stringify({type: 'FeatureCollection', crs: {type: 'name', properties: {name: 'urn:ogc:def:crs:EPSG::2154'}}, features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [700000, 6600000]}, properties: {nom: 'Origine'}}]});
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="essai" xmlns="http://www.topografix.com/GPX/1/1"><wpt lat="45.83" lon="1.26"><name>Croix DURAND</name><ele>310</ele><time>1999-05-01T10:00:00Z</time></wpt>
<trk><name>Balade VALOMBRE</name><trkseg><trkpt lat="45.80" lon="1.20"><time>2001-06-02T08:00:00Z</time></trkpt><trkpt lat="45.81" lon="1.22"/><trkpt lat="45.82" lon="1.25"/></trkseg></trk></gpx>`;
const KML = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Église de Saint-Lacombe</name><description><![CDATA[<b>XIIe</b> siècle]]></description><TimeStamp><when>1150</when></TimeStamp><ExtendedData><Data name="style"><value>roman</value></Data></ExtendedData><Point><coordinates>1.40,45.90,0</coordinates></Point></Placemark>
<Placemark><name>Parc MAZAUD</name><Polygon><outerBoundaryIs><LinearRing><coordinates>1.30,45.78 1.34,45.78 1.34,45.80 1.30,45.80 1.30,45.78</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
const CSV_LL = 'nom;latitude;longitude;date;valeur\nMoulin;45,83;1,26;1700-03-01;5\nForge;45,90;1,40;1752-09-01;9\nSans place;;;1800;1\n';
const CSV_INSEE = 'code_insee,commune,naissances\n87085,Valombre,120\n87086,Saint-Lacombe,30\n87085,Valombre,5\n99999,Inconnue,1\n';
const DOCTYPE_KML = '<?xml version="1.0"?><!DOCTYPE kml [<!ENTITY x SYSTEM "file:///etc/passwd">]><kml><Placemark><name>&x;</name></Placemark></kml>';
/** un Shapefile minuscule : 2 points + 1 polygone avec un trou, et sa table .dbf */
function shapefile() {
    const recs = [];
    const pt = (x, y) => { const b = Buffer.alloc(20); b.writeInt32LE(1, 0); b.writeDoubleLE(x, 4); b.writeDoubleLE(y, 12); return b; };
    const poly = rings => { const pts = rings.flat(), b = Buffer.alloc(44 + rings.length * 4 + pts.length * 16); b.writeInt32LE(5, 0); b.writeInt32LE(rings.length, 36); b.writeInt32LE(pts.length, 40); let k = 0;
        rings.forEach((r, i) => { b.writeInt32LE(k, 44 + i * 4); k += r.length; }); pts.forEach((p, i) => { b.writeDoubleLE(p[0], 44 + rings.length * 4 + i * 16); b.writeDoubleLE(p[1], 52 + rings.length * 4 + i * 16); }); return b; };
    recs.push(pt(1.26, 45.83), pt(1.4, 45.9), poly([[[1, 45], [1, 46], [2, 46], [2, 45], [1, 45]], [[1.2, 45.2], [1.4, 45.2], [1.4, 45.4], [1.2, 45.4], [1.2, 45.2]]]));
    const body = Buffer.concat(recs.map((c, i) => { const h = Buffer.alloc(8); h.writeInt32BE(i + 1, 0); h.writeInt32BE(c.length / 2, 4); return Buffer.concat([h, c]); }));
    const head = Buffer.alloc(100); head.writeInt32BE(9994, 0); head.writeInt32BE((100 + body.length) / 2, 24); head.writeInt32LE(1000, 28); head.writeInt32LE(5, 32);
    const fields = [['NOM', 'C', 20], ['POP', 'N', 8]], rl = 1 + 28, hl = 32 + fields.length * 32 + 1, rows = [['Valombre', 120], ['Saint-Lacombe', 30], ['Bois MAZAUD', 0]];
    const dbf = Buffer.alloc(hl + rows.length * rl + 1, 0x20); dbf.fill(0, 0, hl); dbf[0] = 3; dbf.writeUInt32LE(rows.length, 4); dbf.writeUInt16LE(hl, 8); dbf.writeUInt16LE(rl, 10);
    fields.forEach(([nm, ty, ln], i) => { dbf.write(nm, 32 + i * 32, 'latin1'); dbf[32 + i * 32 + 11] = ty.charCodeAt(0); dbf[32 + i * 32 + 16] = ln; }); dbf[hl - 1] = 0x0d;
    rows.forEach((r, i) => { const p = hl + i * rl; dbf[p] = 0x20; dbf.write(r[0].padEnd(20), p + 1, 'latin1'); dbf.write(String(r[1]).padStart(8), p + 21, 'latin1'); }); dbf[dbf.length - 1] = 0x1a;
    return [{name: 'lieux.shp', data: new Uint8Array(Buffer.concat([head, body]))}, {name: 'lieux.dbf', data: new Uint8Array(dbf)}, {name: 'lieux.prj', data: enc('GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984"]]')}, {name: 'lieux.cpg', data: enc('ISO-8859-1')}];
}
/** deux communes fictives côte à côte (même découpage que le fond de l'app : sommets communs exacts) */
const COMMUNES = {zones: [
    {i: 0, id: '87085', name: 'Valombre', label: [1.25, 45.85], polys: [[[1.2, 45.8, 1.3, 45.8, 1.3, 45.9, 1.2, 45.9, 1.2, 45.8]]]},
    {i: 1, id: '87086', name: 'Saint-Lacombe', label: [1.35, 45.85], polys: [[[1.3, 45.8, 1.4, 45.8, 1.4, 45.9, 1.3, 45.9, 1.3, 45.8]]]}]};
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fakeCartes = {load: async () => COMMUNES, matchZone: (b, raw) => { const r = String(raw).replace(/\s*\(.*\)$/, ''); return b.zones.find(z => z.id === r || fold(z.name) === fold(r)) || null; }};

/* ── 1. Bac à sable ── */
const apiCalls = [];
const FAKE_MAP = [
    {id: 1, is_private: 0, year: 1880, date_text: '12 mars 1880', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26, country: 'France'},
    {id: 2, is_private: 0, year: 1905, date_text: '1905', type_label: 'Mariage', gedcom_tag: 'MARR', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26, country: 'France'},
    {id: 3, is_private: 0, year: 1930, date_text: '1930', type_label: 'Décès', gedcom_tag: 'DEAT', person_id: 12, first_name: 'Rose', last_name: 'LACOMBE', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4, country: 'France'},
    {id: 4, is_private: 0, year: 1890, date_text: '1890', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 14, first_name: 'Paul', last_name: 'DURAND', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4, country: 'France'}];
// les calendriers de l'app : le vrai code d'app.js (converterCalendarOptions … jusqu'à defaultCalendarSetting), sans rien recopier
const appSrc = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8');
const calCtx = {escapeHtml: s => String(s), console, Intl, document: {querySelectorAll: () => []}}; vm.createContext(calCtx);
const CAL = vm.runInContext(appSrc.slice(appSrc.indexOf('const calendarTypeOptions='), appSrc.indexOf('function defaultCalendarSetting(')) + '\n;({converterCalendarOptions,calendarYmdToJdn,formatCalendarByType,gregorianToJdn,jdnToGregorian,jdnToJulian})', calCtx);
const SHEET = require(path.join(appRoot, 'assets/js/app-tableur-engine.js'));
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder};
const occCalls = [];
const LISTES = [{id: 'moulins', icon: '⚙', label: 'Moulins', group: 'Patrimoine', source: 'Inventaire fictif', sourceUrl: 'https://example.org/moulins', geo: r => [r.lat, r.lon], fields: [{key: 'nom', label: 'Nom', type: 'text'}, {key: 'an', label: 'Année', type: 'number'}], cardTitle: r => r.nom},
    {id: 'chateaux', icon: '🏰', label: 'Châteaux', group: 'Patrimoine', source: 'Autre', geo: r => [r.lat, r.lon], fields: [{key: 'nom', label: 'Nom', type: 'text'}]}];
sb.window.LCNDA_SHEET = SHEET;
sb.window.LCNDA_APP = {...CAL, state: {bootstrap: {occupations: [{name: 'tisserand'}, {name: 'meunier'}]}},
    api: async (action, q) => { apiCalls.push([action, q]);
        if (action === 'map') return {points: q.tag === 'CENS' ? [] : FAKE_MAP};
        if (action === 'cl_hidden') return {hidden: String(q.ids).split(',').map(Number).filter(i => i === 12)}; // Rose LACOMBE : « peut-être vivante »
        if (action === 'list' && q.type === 'occupations') { occCalls.push(q.occ_name); return {total: 1, people: q.occ_name === 'tisserand' ? [{id: 14}] : []}; }
        return {}; }};
sb.window.LCNDA_EXT = {diagramCartes: fakeCartes, dataListsEngine: {
    list: () => LISTES, blank: () => ({q: '', crit: [], period: null, near: null}), installState: async d => (d.id === 'chateaux' ? {ok: false, err: 'Pas installée.'} : {ok: true}),
    viewDef: d => d, geoOf: (d, r) => d.geo(r), periodOf: (d, r) => (r.an ? [r.an, r.an] : null),
    fetchPage: async (d, st) => { sb.lastSt = st; const all = [{nom: 'Moulin MAZAUD', an: 1750, lat: 45.83, lon: 1.26}, {nom: 'Moulin DURAND', an: 1820, lat: 45.9, lon: 1.4}, {nom: 'Sans lieu', an: 1800}]; return {rows: all, total: 3, all}; }}};
sb.window.LCNDA_I18N = require('../assets/js/app-i18n.js'); // les phrases passent par le moteur de l'app (« 1 événement », « 2 événements »)
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, O = ext.carteLibreOutils;
const J = v => JSON.parse(JSON.stringify(v));
const layerSvg = (svg, id) => { const i = svg.indexOf(`<g data-cl-layer="${id}"`); assert.ok(i >= 0, `calque ${id} dessiné`); let d = 0, k = i; const re = /<g\b|<\/g>/g; re.lastIndex = i; let m; while ((m = re.exec(svg))) { d += m[0] === '</g>' ? -1 : 1; if (!d) { k = m.index + 4; break; } } return svg.slice(i, k); };
const specWith = (layers, extra = {}) => C.normalize({title: 'Essai', view: {bbox: [1.0, 45.6, 1.6, 46.0]}, layers, ...extra});
const readAll = async files => { const out = []; for (const [nm, data] of files) out.push(...(await O.readFile(nm, typeof data === 'string' ? enc(data) : data)).map(r => ({...r, name: r.name || nm}))); return out; };

const deq = (a, b, m) => assert.deepEqual(J(a), b, m); // les tableaux du bac à sable viennent d'un autre « royaume » JavaScript
const sandbox = async () => {
    await t('enregistrement : 4 outils + « Ajouter des données », 2 sources, crochets du moteur, bouton sous les calques', () => {
        for (const k of ['clo-zone', 'clo-reunir', 'clo-decouper', 'clo-temps', 'clo-ajout']) assert.equal(typeof C.tools[k]?.run, 'function', k);
        for (const k of ['clo-genea', 'clo-liste']) assert.equal(typeof C.sources[k]?.load, 'function', k);
        for (const k of ['filter', 'styler', 'overlay', 'prepare', 'panel', 'draw']) assert.ok(C.hooks[k].length >= 1, k);
        assert.ok(C.hooks.layerAction.some(a => a.key === 'clo-add')); for (const k of ['clo-add', 'clo-repr', 'clo-unclip', 'clo-play', 'clo-studio', 'clo-timeoff']) assert.equal(typeof C.hooks.command[k], 'function', k);
        const js = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre-outils.js'), 'utf8');
        assert.doesNotMatch(js, /\beval\(|new Function\(|innerHTML\s*=\s*[^`'"]*\b(text|raw|name)\b\s*;/, 'pas d’eval ; pas de texte brut en HTML');
        assert.doesNotMatch(js, /fetch\(\s*['"`]https?:/, 'rien n’est lu sur Internet');
    });
    await t('fichiers : GeoJSON (texte échappé au dessin), Lambert-93 converti, GPX, KML, KMZ, Shapefile .zip (trou gardé, .dbf en latin-1)', async () => {
        const [g] = await O.readFile('lieux.geojson', enc(GEOJSON)); assert.equal(g.format, 'GeoJSON'); assert.equal(g.fc.features.length, 4, 'l’entité sans forme est laissée');
        assert.equal(g.fc.features[3].geometry.coordinates[0].length, 4, 'anneau fermé');
        const [l] = await O.readFile('l93.geojson', enc(L93)); assert.equal(l.crs, 'Lambert-93'); const c = l.fc.features[0].geometry.coordinates; assert.ok(Math.abs(c[0] - 3) < 1e-6 && Math.abs(c[1] - 46.5) < 1e-6, String(c));
        const back = O.lambert93ToWgs84(652469, 6862035); assert.ok(Math.abs(back[0] - 2.35) < .01 && Math.abs(back[1] - 48.853) < .01, `Lambert-93 (Paris) : ${back}`);
        const [x] = await O.readFile('balade.gpx', enc(GPX)); assert.equal(x.format, 'GPX'); deq(x.fc.features.map(f => f.geometry.type), ['Point', 'LineString']);
        assert.equal(x.fc.features[0].properties.name, 'Croix DURAND'); assert.equal(x.fc.features[0].properties.altitude, 310); assert.equal(x.fc.features[1].properties.date, '2001-06-02');
        const [k] = await O.readFile('eglises.kml', enc(KML)); assert.equal(k.fc.features.length, 2); const p0 = k.fc.features[0].properties;
        assert.equal(p0.name, 'Église de Saint-Lacombe'); assert.equal(p0.style, 'roman'); assert.equal(p0.date, '1150'); assert.doesNotMatch(p0.description, /<b>/, 'le HTML de la description est retiré');
        const kmz = new Uint8Array(await (await SHEET.makeZip([{name: 'doc.kml', data: enc(KML)}])).arrayBuffer()); const [kz] = await O.readFile('eglises.kmz', kmz); assert.equal(kz.format, 'KMZ'); assert.equal(kz.fc.features.length, 2);
        const shz = new Uint8Array(await (await SHEET.makeZip(shapefile())).arrayBuffer()); const [s] = await O.readFile('lieux.zip', shz);
        assert.equal(s.format, 'Shapefile'); deq(s.fc.features.map(f => f.geometry.type), ['Point', 'Point', 'Polygon']); assert.equal(s.fc.features[2].geometry.coordinates.length, 2, 'le trou est gardé');
        assert.equal(s.fc.features[1].properties.NOM, 'Saint-Lacombe'); assert.equal(s.fc.features[0].properties.POP, 120);
    });
    await t('tableaux : CSV latitude / longitude (virgule décimale, date julienne convertie), CSV au code INSEE → communes, XLSX, collé', async () => {
        const [c] = await O.readFile('lieux.csv', enc(CSV_LL)); assert.ok(c.table); const cols = O.guessCols(c.table.head); assert.equal(cols.lat, 1); assert.equal(cols.lon, 2); assert.equal(cols.date, 3);
        const r = await O.tableToFC(c.table, cols, {cal: 'julian'}); assert.equal(r.fc.features.length, 2); deq(J(r.miss), [4]);
        deq(J(r.fc.features[0].geometry.coordinates), [1.26, 45.83]); assert.equal(r.fc.features[0].properties._date, '1700-03-12', 'julien → grégorien'); assert.equal(r.fc.features[0].properties._dateText, '1700-03-01', 'la date telle qu’écrite');
        const rp = await O.tableToFC(c.table, cols, {cal: 'pays', country: 'Angleterre'}); assert.equal(rp.fc.features[1].properties._date, '1752-09-12', 'Angleterre : julien jusqu’en 1752');
        const rf = await O.tableToFC(c.table, cols, {cal: 'pays', country: 'France'}); assert.equal(rf.fc.features[0].properties._date, '1700-03-01', 'France : déjà grégorien en 1700');
        const [i] = await O.readFile('naissances.csv', enc(CSV_INSEE)); const ri = await O.tableToFC(i.table); assert.equal(ri.mode, 'zone'); assert.equal(ri.fc.features.length, 3); deq(J(ri.miss), [5]);
        assert.equal(ri.fc.features[0].properties._zone, '87085'); assert.equal(ri.fc.features[0].properties.naissances, 120);
        const wb = SHEET.newWorkbook(); wb.sheets[0].cells = SHEET.rowsToCells([['nom', 'lat', 'lon', 'valeur'], ['Moulin', 45.83, 1.26, 4], ['Forge', 45.9, 1.4, 8]]);
        const xl = new Uint8Array(await (await SHEET.toXlsx(wb)).arrayBuffer()); const [x] = await O.readFile('table.xlsx', xl); assert.equal(x.format, 'XLSX'); const rx = await O.tableToFC(x.table); assert.equal(rx.fc.features.length, 2);
        const pt = O.pasteTable('commune\tvaleur\nValombre\t3\nSaint-Lacombe\t4'); const rc = await O.tableToFC(pt); assert.equal(rc.mode, 'zone'); assert.equal(rc.fc.features.length, 2);
        await assert.rejects(O.tableToFC(O.parseTable([['a', 'b'], ['1', '2']])), /Aucune colonne de position/);
    });
    await t('lecture sûre : DOCTYPE / ENTITY refusés, .xls et .shp seuls expliqués, trop gros refusé, page web refusée, JSON qui n’est pas du GeoJSON', async () => {
        await assert.rejects(O.readFile('piege.kml', enc(DOCTYPE_KML)));
        await assert.rejects(O.readFile('vieux.xls', enc('xx')), /\.xls/); await assert.rejects(O.readFile('seul.shp', enc('xx')), /\.zip/);
        await assert.rejects(O.readFile('page.html', enc('<html><body>x</body></html>')), /page web/);
        await assert.rejects(O.readFile('rien.json', enc('{"a": 1}')), /GeoJSON/);
        const big = new Uint8Array(61 * 1048576); await assert.rejects(O.readFile('gros.csv', big), /trop gros/i);
        const props = O.parseGeoJSON(JSON.stringify({type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: Object.fromEntries([...Array(80)].map((_, i) => [`c${i}`, 'x'.repeat(900)]).concat([['_zone', 'pirate']]))})).fc.features[0].properties;
        assert.ok(Object.keys(props).length <= 40); assert.ok(Object.values(props).every(v => String(v).length === 900), 'un texte de 900 signes reste entier'); assert.equal(props._zone, undefined, 'les champs « _ » restent à l’app');
        const long = n => enc(JSON.stringify({type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: {name: 'MAZAUD', note: 'x'.repeat(n)}}]}));
        const [r1] = await O.readFile('n.geojson', long(20000)), [r2] = await O.readFile('n.geojson', long(20001)); assert.equal(r1.fc.features[0].properties.note.length, 20000); assert.ok(!r1.lost?.length); assert.equal(r2.fc.features[0].properties.note.length, 20000); assert.match(r2.lost.join(), /1 texte de plus de .* coupé/, 'coupé : dit');
        const [k] = await O.readFile('n.kml', enc(`<kml><Placemark><name>MAZAUD</name><description>${'y'.repeat(5000)}</description><Point><coordinates>1,45</coordinates></Point></Placemark></kml>`)); assert.equal(k.fc.features[0].properties.description.length, 5000, 'description KML entière');
        const tb = O.parseTable([['nom', 'lat', 'lon', 'note'], ['LACOMBE', '45', '1', 'z'.repeat(20005)]]); assert.equal(tb.cut, 1); assert.match((await O.tableToFC(tb, O.guessCols(tb.head))).lost.join(), /coupé/);
        const lourd = O.fitBudget({type: 'FeatureCollection', features: [...Array(20)].map((_, i) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: {name: 'L' + i, note: 'x'.repeat(9000)}}))}, 50000); assert.equal(lourd.shortened, 20); assert.equal(lourd.dropped, 0, 'on raccourcit les textes avant de laisser des lignes');
    });
    await t('formes venues d’un autre lecteur (GeoPackage, GML, flux…) : le même tamis, 200 colonnes au plus, et ce qui est laissé est dit', async () => {
        const F0 = (geometry, properties) => ({type: 'Feature', geometry, properties}), wide = n => Object.fromEntries([...Array(n)].map((_, i) => [`c${i}`, i])), P1 = {type: 'Point', coordinates: [1, 45, 320]};
        const c = O.cleanFC({features: [F0(P1, {...wide(150), _zone: 'pirate', note: 'x'.repeat(20001), vide: null}), F0({type: 'Polygon', coordinates: [[[1, 45], [1, NaN]]]}, {}), F0({type: 'GeometryCollection', geometries: [P1, {type: 'LineString', coordinates: [[1, 45], [2, 46]]}]}, {nom: 'LACOMBE'}), null]});
        assert.equal(c.fc.features.length, 3, 'une forme abîmée est laissée ; un groupe de formes est séparé'); const p = c.fc.features[0].properties; assert.equal(Object.keys(p).length, 152); assert.equal(p._zone, undefined); assert.equal(p.x_zone, 'pirate'); assert.equal(p.note.length, 20000); assert.equal(c.lost.length, 1); deq(c.fc.features[0].geometry.coordinates, [1, 45]); assert.notEqual(c.fc.features[1].properties, c.fc.features[2].properties);
        const w = O.cleanFC({features: [F0(P1, wide(230))]}); assert.equal(Object.keys(w.fc.features[0].properties).length, 200); assert.match(w.lost.join(), /200 au plus.*c200/); const s = O.noteCols(() => O.parseGeoJSON(JSON.stringify(F0(P1, wide(60)))), 50); assert.equal(Object.keys(s.fc.features[0].properties).length, 50); assert.match(s.lost.join(), /50 au plus/); assert.equal(Object.keys(O.parseGeoJSON(JSON.stringify(F0(P1, wide(60)))).fc.features[0].properties).length, 40, 'ailleurs, rien ne change');
    });
    await t('plusieurs fichiers d’un coup : un calque chacun (nom, couleur, source affichée), « réunir » si mêmes colonnes, poids borné', async () => {
        const rs = await readAll([['lieux.geojson', GEOJSON], ['balade.gpx', GPX], ['eglises.kml', KML]]);
        const Ls = O.buildLayers(rs); assert.equal(Ls.length, 3); deq(Ls.map(L => L.name), ['lieux', 'balade', 'eglises']);
        assert.equal(new Set(Ls.map(L => L.style.fill || L.style.color || L.style.stroke)).size, 3, 'une couleur chacun');
        assert.ok(Ls.every(L => L.type === 'source' && !L.source && L.data.features.length && /Fichier/.test(L.data.attribution) && L.meta.origin === 'fichier'));
        const two = await readAll([['a.geojson', GEOJSON], ['b.geojson', GEOJSON]]); const m = O.buildLayers(two, {merge: true}); assert.equal(m.length, 1); assert.equal(m[0].data.features.length, 8); assert.equal(m[0].data.features[5].properties._fichier, 'b');
        const heavy = {type: 'FeatureCollection', features: [...Array(300)].map((_, i) => ({type: 'Feature', geometry: {type: 'LineString', coordinates: [...Array(400)].map((__, k) => [1 + k * 1e-4 + Math.sin(k) * 1e-6, 45 + i * 1e-3])}, properties: {n: i}}))};
        const fit = O.fitBudget(heavy, 300000); assert.ok(fit.size <= 300000, `${fit.size}`); assert.ok(fit.simplified > 0);
        const s = specWith(Ls); const svg = C.renderSync(s); assert.doesNotMatch(svg, /NaN|undefined/); for (const L of Ls) layerSvg(svg, L.id);
        assert.doesNotMatch(svg, /<img src=x/, 'le texte des fichiers est échappé'); assert.match(svg, /Fichier : lieux/);
    });
    await t('dessin : couleur par valeur (tranches calculées, légende toute seule), catégories, taille selon une valeur, étiquettes, filtres', async () => {
        const [g] = O.buildLayers(await readAll([['lieux.geojson', GEOJSON]]));
        g.style = {...g.style, valueBy: 'valeur', classes: 3}; let svg = C.renderSync(specWith([g]));
        assert.match(svg, />lieux — valeur</, 'titre de légende'); assert.match(svg, />jusqu’à 7</); assert.match(svg, />10 à 40</);
        const colOf = nm => (layerSvg(svg, g.id).match(new RegExp(`<title>${nm}[^<]*</title><circle[^>]* fill="(#[0-9a-f]{6})"`)) || [])[1]; assert.ok(colOf('Forge LACOMBE')); assert.match(layerSvg(svg, g.id), /<path d="M[^"]*Z" fill="#[0-9a-f]{6}"[^>]*><title>Pré/);
        assert.notEqual(colOf('Forge LACOMBE'), (layerSvg(svg, g.id).match(/<path d="M[^"]*Z" fill="(#[0-9a-f]{6})"[^>]*><title>Pré/) || [])[1], 'deux tranches, deux couleurs');
        g.style = {...g.style, valueBy: 'nom', classes: 3}; svg = C.renderSync(specWith([g])); assert.match(svg, />Forge LACOMBE</);
        g.style = {...g.style, valueBy: '', sizeBy: 'valeur', maxSize: 20, labels: true, labelField: 'annee'}; svg = C.renderSync(specWith([g])); assert.match(layerSvg(svg, g.id), />1780</, 'étiquette = le champ choisi');
        const rs = [...layerSvg(svg, g.id).matchAll(/<circle[^>]* r="([\d.]+)"/g)].map(m => +m[1]); assert.ok(Math.max(...rs) > Math.min(...rs) * 1.5, `tailles ${rs}`);
        g.where = [{key: 'valeur', op: 'gte', value: '10'}]; svg = C.renderSync(specWith([g])); const ls = layerSvg(svg, g.id); assert.match(ls, /Forge LACOMBE/); assert.doesNotMatch(ls, /Chemin/);
    });
    await t('zones de communes : lignes au code INSEE → contours, plusieurs lignes d’une commune additionnées, couleurs par valeur', async () => {
        const [i] = await O.readFile('naissances.csv', enc(CSV_INSEE)); const r = await O.tableToFC(i.table); const [L] = O.buildLayers([{name: 'naissances', format: 'CSV', fc: r.fc, zone: true}]);
        assert.equal(L.style.asZones, true); L.style.valueBy = 'naissances'; O._set({communes: COMMUNES});
        const s = specWith([L]); await C.collect(s); const svg = C.renderSync(s), ls = layerSvg(svg, L.id);
        assert.equal((ls.match(/<path/g) || []).length, 2, 'deux contours de communes'); assert.match(ls, /Valombre/); assert.match(ls, /125/, '120 + 5');
        const fills = [...ls.matchAll(/<path[^>]* fill="(#[0-9a-f]{6})"/g)].map(m => m[1]); assert.equal(new Set(fills).size, 2, 'deux couleurs');
    });
    await t('outils : zone à X km (cercle juste), réunir (les traits communs disparaissent, voisines), découper (cadre exact, zone)', async () => {
        const g = O.circle([1.26, 45.83], 10); const ring = g.coordinates[0]; assert.ok(ring.every(c => Math.abs(O.kmBetween([1.26, 45.83], c) - 10) < .02));
        const geoms = COMMUNES.zones.map(z => ({type: 'Polygon', coordinates: z.polys[0].map(r => { const o = []; for (let k = 0; k < r.length; k += 2) o.push([r[k], r[k + 1]]); return o; })}));
        const d = O.dissolve(geoms); assert.equal(d.type, 'Polygon'); assert.equal(d.coordinates.length, 1); assert.ok(!d.coordinates[0].some(c => c[0] === 1.3 && c[1] > 45.8 && c[1] < 45.9), 'le trait commun a disparu');
        const xs = d.coordinates[0].map(c => c[0]); assert.equal(Math.min(...xs), 1.2); assert.equal(Math.max(...xs), 1.4);
        const fsx = geoms.map(gg => ({type: 'Feature', geometry: gg, properties: {}})); assert.equal(O.neighbours(fsx, [fsx[0]]).length, 1);
        const fc = {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.26, 45.83]}, properties: {}}, {type: 'Feature', geometry: {type: 'Point', coordinates: [1.9, 45.83]}, properties: {}}, {type: 'Feature', geometry: geoms[0], properties: {}}]};
        assert.equal(O.clipFC(fc, {zone: [g.coordinates]}).features.length, 2); assert.equal(O.clipFC(fc, {zone: [g.coordinates], keep: 'outside'}).features.length, 1);
        const cut = O.clipFC(fc, {bbox: [1.25, 45.82, 1.5, 45.85]}); assert.equal(cut.features.length, 2); const xs2 = cut.features[1].geometry.coordinates[0].map(c => c[0]); assert.equal(Math.min(...xs2), 1.25, 'coupé net au cadre');
        // au dessin : un calque découpé par la zone d'un autre (réversible : la découpe est un réglage du calque)
        const zone = {id: 'z1', type: 'source', name: 'Zone', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: g, properties: {}}]}, style: {}};
        const pts = {id: 'p1', type: 'source', name: 'Pts', data: fc, style: {role: 'none'}, clip: {zone: 'z1', keep: 'inside'}};
        const svg = C.renderSync(specWith([zone, pts])); assert.equal((layerSvg(svg, 'p1').match(/<circle|<path/g) || []).length, 2);
    });
    await t('temps : curseur cumul / fenêtre, année dans le calendrier choisi, note ↗ du passage au grégorien, sorte « cartelibre » pour le Studio', async () => {
        const [c] = await O.readFile('lieux.csv', enc(CSV_LL)); const r = await O.tableToFC(c.table, undefined, {cal: 'julian'}); const [L] = O.buildLayers([{name: 'dates', format: 'CSV', fc: r.fc}]);
        L.data.features[1].properties._country = 'Angleterre';
        let s = specWith([L]); deq(J(O.yearsRange(s, {})), [1700, 1752]);
        s = await C.tools['clo-temps'].run(J(s), {tool: null}); assert.equal(s.time.on, true); assert.equal(s.time.from, 1700); assert.equal(s.time.to, 1752);
        s.time.at = 1720; let svg = C.renderSync(s); assert.equal((layerSvg(svg, L.id).match(/<circle|<path/g) || []).length, 1, 'cumul : 1700 seulement'); assert.match(svg, /data-clo-year="1720"/);
        assert.match(svg, /Royaume-Uni et colonies : julien jusqu’en 1752/); assert.match(svg, /France : julien jusqu’en 1582|Wikipédia/);
        s.time = {...s.time, at: 1760, mode: 'window', window: 10}; svg = C.renderSync(s); assert.equal((layerSvg(svg, L.id).match(/<circle|<path/g) || []).length, 1, 'fenêtre de 10 ans : 1752 seulement');
        s.calendar = {cal: 'republican', double: true}; s.time.at = 1795; svg = C.renderSync(s); assert.match(svg, /1795 · an 3 \(républicain\)/, 'année républicaine');
        const K = ext.diagramRender.KINDS.cartelibre; deq(J(K.time.range(s)), [1700, 1752]); assert.equal(K.time.at(s, 1730).time.at, 1730);
        const off = await C.tools['clo-temps'].run(J(s), {tool: null}); assert.equal(off.time.on, false);
    });
    await t('calendriers de l’app : julien, hébraïque, républicain, double date, telle qu’écrite ; bulles et étiquettes dans le calendrier', async () => {
        assert.ok(O.calendars().length >= 20, 'tous les calendriers du convertisseur');
        const d = {y: 1700, m: 3, d: 12, text: '1er mars 1700 (vieux style)'};
        assert.equal(O.fmtDate(d), '12 mars 1700'); assert.equal(O.fmtDate(d, {cal: 'julian'}), '1er mars 1700');
        assert.equal(O.fmtDate(d, {cal: 'gregorian', double: true}), '12 mars 1700 / 1er mars 1700 (julien)');
        assert.match(O.fmtDate(d, {cal: 'hebrew'}), /Adar 5460/); assert.equal(O.fmtDate(d, {asWritten: true}), '1er mars 1700 (vieux style)');
        assert.match(O.fmtDate({y: 1794, m: 1, d: 1}, {cal: 'republican'}), /nivôse an 2$/i); assert.equal(O.yearLabel(1700), '1700');
        assert.equal(O.switchOf('Angleterre').first[0], 1752); assert.equal(O.switchOf('Russie').first[0], 1918); assert.equal(O.switchOf('GR').first[0], 1923); assert.equal(O.switchOf('France').first.join('-'), '1582-12-20');
        assert.equal(O.readDate('01/03/1700', 'julian').d, 12); assert.equal(O.readDate('3 frimaire an XII').y, 1803, 'républicain lu par le lecteur des actes');
        const L = {id: 'k', type: 'source', name: 'K', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.26, 45.83]}, properties: {name: 'Moulin', _year: 1700, _date: '1700-03-12', _dateText: '1700-03-01'}}]}, style: {role: 'none', calendar: 'julian'}, meta: {origin: 'fichier', fields: [{key: '_date', label: 'Date', type: 'date'}]}};
        const svg = C.renderSync(specWith([L])); assert.match(svg, /<title>Moulin · 1er mars 1700<\/title>/);
    });
    await t('sources : ma généalogie (vivantes masquées, métier, personnes, lieux) et données de l’app (filtres, pas installée → message)', async () => {
        const ev = await C.sources['clo-genea'].load({params: {what: 'events'}, spec: specWith([])}); assert.equal(ev.features.length, 3, 'Rose LACOMBE masquée'); assert.ok(apiCalls.some(([a]) => a === 'cl_hidden'));
        assert.ok(ev.features.every(f => f.properties._year && f.properties.name)); assert.equal(ev.features[0].properties._dateText, '12 mars 1880');
        const occ = await C.sources['clo-genea'].load({params: {what: 'events', occupation: 'tisser'}, spec: specWith([])}); deq(occ.features.map(f => f.properties.person_id), [14]); assert.ok(occCalls.includes('tisserand'));
        const ps = await C.sources['clo-genea'].load({params: {what: 'persons'}, spec: specWith([])}); assert.equal(ps.features.length, 2); assert.equal(ps.features.find(f => f.properties.person_id === 11).properties._year, 1880, 'à la naissance');
        const pl = await C.sources['clo-genea'].load({params: {what: 'places'}, spec: specWith([])}); assert.equal(pl.features.length, 2); assert.equal(pl.features.find(f => f.properties.name === 'Valombre').properties.evenements, 2);
        const li = await C.sources['clo-liste'].load({params: {id: 'moulins', yearFrom: 1700, yearTo: 1900, near: {lat: 45.83, lon: 1.26, km: 25}}, spec: specWith([])});
        assert.equal(li.features.length, 2); assert.equal(li.attribution, 'Inventaire fictif'); assert.equal(li.features[0].properties.name, 'Moulin MAZAUD'); assert.equal(li.features[0].properties._year, 1750);
        deq(J(sb.lastSt.near), {lat: 45.83, lon: 1.26, km: 25, title: ''}); assert.equal(sb.lastSt.period.from, 1700);
        const no = await C.sources['clo-liste'].load({params: {id: 'chateaux'}, spec: specWith([])}); assert.equal(no.features.length, 0); assert.match(no.notice.text, /Pas installée/);
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1860 + $k * 7], ["DEAT", 1920 + $k * 3], ["RESI", 1890 + $k * 4]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;
// le CSV du navigateur : de vrais codes INSEE (Limoges, Tulle, Brive-la-Gaillarde), rattachés au fond des communes de l'app
const CSV_REAL = 'code_insee;commune;naissances\n87085;Limoges;300\n19272;Tulle;80\n19031;Brive-la-Gaillarde;150\n';

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-clo-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const files = path.join(dir, 'fichiers'); fs.mkdirSync(files);
    for (const [nm, txt] of [['moulins.geojson', GEOJSON], ['balade.gpx', GPX], ['eglises.kml', KML], ['naissances.csv', CSV_REAL]]) fs.writeFileSync(path.join(files, nm), txt);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({deviceScaleFactor: 2, acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreOutils && window.LCNDA_EXT?.diagramRender?.KINDS?.cartelibre, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const loaded = p => until(p, () => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, 'données chargées', 40000);
    const menuPick = async (p, label) => { await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText(label, {exact: false}).first().click(); };
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        await p.evaluate(() => { window.LCNDA_EXT.carteLibre.open({title: 'Les moulins de Valombre', view: {bbox: [0.9, 45.0, 2.0, 46.0]}, layers: []}); }); await toolOpen(p); await loaded(p);
        await t('navigateur : ➕ Ajouter des données → 4 fichiers d’un coup (GeoJSON, GPX, KML, CSV au code INSEE) → 4 calques', async () => {
            await p.click('.cl-tool .cl-layacts [data-cl-cmd="clo-add"]'); await p.waitForSelector('dialog.clo-dlg[open]');
            assert.equal(await p.locator('dialog.clo-dlg [data-clo-tab]').count(), 3);
            await shot(p, '01-ajouter-genealogie');
            await p.click('dialog.clo-dlg [data-clo-tab="fichier"]');
            await p.setInputFiles('dialog.clo-dlg [data-clo-files]', ['moulins.geojson', 'balade.gpx', 'eglises.kml', 'naissances.csv'].map(f => path.join(files, f)));
            await until(p, () => document.querySelectorAll('dialog.clo-dlg .clo-files > li').length === 4, null, '4 fichiers lus');
            await until(p, () => /3 lignes rattachées/.test(document.querySelector('dialog.clo-dlg .clo-files').textContent), null, 'communes rattachées', 40000);
            const txt = await p.textContent('dialog.clo-dlg .clo-files'); assert.match(txt, /GeoJSON/); assert.match(txt, /GPX/); assert.match(txt, /KML/);
            await shot(p, '02-ajouter-fichiers');
            await p.click('dialog.clo-dlg [data-clo-ok]'); await p.waitForSelector('dialog.clo-dlg', {state: 'detached'});
            const s = await toolSpec(p); assert.equal(s.layers.length, 4); assert.deepEqual(s.layers.map(L => L.name).sort(), ['balade', 'eglises', 'moulins', 'naissances']);
            assert.ok(s.layers.find(L => L.name === 'naissances').style.asZones);
        });
        await t('navigateur : zones colorées par le nombre (contours des communes de l’app), légende, panneau « Représentation » et 📅 Calendrier', async () => {
            const id = await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), L = T.spec().layers.find(x => x.name === 'naissances'); T.select(L.id); return L.id; });
            await p.waitForSelector('.cl-tool [data-cl-sec="clo-repr"]'); await p.evaluate(() => document.querySelectorAll('.cl-tool details[data-cl-sec^="clo-"]').forEach(d => { d.open = true; })); await p.selectOption('.cl-tool [data-cl-k="style.valueBy"]', 'naissances');
            await until(p, i => { const g = document.querySelector(`dialog.cl-tool [data-cl-map] svg [data-cl-layer="${i}"]`); return g && g.querySelectorAll('path').length === 3; }, id, '3 communes dessinées', 40000);
            assert.match(await p.textContent('.cl-tool [data-cl-map] svg [data-cl-drag="legend"]'), /naissances/);
            for (const k of ['clo-repr', 'clo-filtres', 'clo-cal']) assert.equal(await p.locator(`.cl-tool [data-cl-sec="${k}"]`).count(), 1, k);
            await shot(p, '03-zones-par-valeur');
        });
        await t('navigateur : 📏 zone « à moins de 10 km » d’un lieu de la famille, qui découpe les moulins', async () => {
            await menuPick(p, 'Zone « à moins de X km »'); await p.waitForSelector('dialog.clo-dlg[open]');
            await p.fill('dialog.clo-dlg [name="center"]', 'Valombre'); await p.fill('dialog.clo-dlg [name="km"]', '10');
            const mid = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.name === 'moulins').id); await p.check(`dialog.clo-dlg [name="clip"][value="${mid}"]`);
            await p.click('dialog.clo-dlg [data-clo-ok]'); await p.waitForSelector('dialog.clo-dlg', {state: 'detached'});
            const s = await toolSpec(p); const z = s.layers.find(L => /À moins de 10 km de Valombre/.test(L.name)); assert.ok(z); assert.equal(s.layers.find(L => L.id === mid).clip.zone, z.id);
            await shot(p, '04-zone-10-km');
            const foc = await p.evaluate(() => (document.activeElement?.closest('dialog.cl-tool') ? 'outil' : document.activeElement?.outerHTML?.slice(0, 120))); assert.equal(foc, 'outil', 'le clavier revient à l’outil');
            await p.keyboard.press('Control+z'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.some(L => /À moins de/.test(L.name)), null, '↶ annule la zone');
        });
        await t('navigateur : 📏 zone : 👁 aperçu à la demande, et un lieu hors de la carte est signalé avant de dessiner (puis recentré)', async () => {
            await menuPick(p, 'Zone « à moins de X km »'); await p.waitForSelector('dialog.clo-dlg[open]');
            assert.equal(await p.isVisible('dialog.clo-dlg [data-clo-zprevbox]'), false, 'pas d’aperçu sans le demander');
            await p.fill('dialog.clo-dlg [name="center"]', 'Valombre'); await p.fill('dialog.clo-dlg [name="km"]', '10');
            await p.click('dialog.clo-dlg [data-clo-zprev]'); await p.waitForSelector('dialog.clo-dlg .clo-zprev polygon');
            // très loin (Océan Indien) : le premier clic prévient, rien n'est dessiné
            await p.fill('dialog.clo-dlg [name="center"]', '-20, 80'); const n0 = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
            await p.click('dialog.clo-dlg [data-clo-ok]'); await p.waitForSelector('dialog.clo-dlg [data-clo-zfar]:not([hidden])');
            assert.match(await p.textContent('dialog.clo-dlg [data-clo-zfar]'), /hors de la carte/); assert.match(await p.textContent('dialog.clo-dlg [data-clo-zgo]'), /recentrer/);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length), n0, 'rien de dessiné au premier clic');
            await p.click('dialog.clo-dlg [data-clo-zgo]'); await p.waitForSelector('dialog.clo-dlg', {state: 'detached'});
            const s = await toolSpec(p); const bb = s.view.bbox; assert.ok(bb[0] < 80 && bb[2] > 80 && bb[1] < -20 && bb[3] > -20, 'recentrée sur la zone : ' + JSON.stringify(bb));
            await p.keyboard.press('Control+z'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.some(L => /À moins de/.test(L.name)), null, '↶ annule la zone');
        });
        await t('navigateur : ⏳ animation dans le temps : curseur sous la carte, ▶, année affichée, calendrier julien', async () => {
            await menuPick(p, 'Animation dans le temps'); await p.waitForSelector('.cl-tool .clo-time');
            const s = await toolSpec(p); assert.equal(s.time.on, true); assert.ok(s.time.from <= 1150 && s.time.to >= 2001, JSON.stringify(s.time));
            await p.locator('.cl-tool .clo-time [data-clo-range]').fill('1800'); await until(p, () => document.querySelector('dialog.cl-tool [data-cl-map] svg [data-clo-year="1800"]'), null, 'année 1800 dessinée');
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.select('_deco'); }); await p.waitForSelector('.cl-tool [data-cl-k="calendar.cal"]', {state: 'attached'}); await p.evaluate(() => document.querySelectorAll('.cl-tool details[data-cl-sec^="clo-"]').forEach(d => { d.open = true; }));
            await p.selectOption('.cl-tool [data-cl-k="calendar.cal"]', 'republican'); await until(p, () => /an [89]\b/.test(document.querySelector('.cl-tool .clo-time [data-clo-ylab]')?.textContent || ''), null, 'année républicaine');
            await shot(p, '05-temps-calendrier');
            await p.click('.cl-tool .clo-time [data-cl-cmd="clo-timeoff"]'); await until(p, () => !document.querySelector('.cl-tool .clo-time'), null, 'curseur retiré');
        });
        await ctx.close();
        await t('navigateur : la barre du haut tient sur une ligne à 1440 et 1280 px (Enregistrer et × visibles à droite)', async () => {
            for (const w of [1440, 1280]) {
                const cx = await newCtx({viewport: {width: w, height: 900}}), pg = await cx.newPage(); watch(pg); await ready(pg);
                await pg.evaluate(() => { window.LCNDA_EXT.carteLibre.open({title: 'Les moulins de Valombre et de Saint-Lacombe', layers: []}, {name: 'Les moulins de Valombre et de Saint-Lacombe'}); }); await toolOpen(pg); await pg.waitForSelector('.cl-top [data-clx="send"]', {timeout: 10000}).catch(() => {}); await pg.waitForTimeout(200);
                const o = await pg.evaluate(() => { const top = document.querySelector('dialog.cl-tool .cl-top'), kids = [...top.children].filter(e => e.getClientRects().length && e.getBoundingClientRect().width > 0), r = kids.map(e => e.getBoundingClientRect());
                    const b = s => document.querySelector(`dialog.cl-tool .cl-top ${s}`).getBoundingClientRect();
                    return {rows: Math.max(...r.map(x => x.top + x.height / 2)) - Math.min(...r.map(x => x.top + x.height / 2)), sw: top.scrollWidth - top.clientWidth, save: b('[data-cl-cmd="save"]').right, close: b('[data-cl-cmd="close"]').right, h: top.getBoundingClientRect().height, vw: innerWidth}; });
                assert.ok(o.rows < 6 && o.sw <= 1 && o.h < 60, `${w} px : ${JSON.stringify(o)}`); assert.ok(o.close <= o.vw && o.save < o.close && o.close > o.vw - 40, `${w} px : × à droite ${JSON.stringify(o)}`);
                assert.ok(await pg.evaluate(() => [...document.querySelectorAll('dialog.cl-tool .cl-top .cl-tb')].every(b => (b.textContent.trim() || b.getAttribute('aria-label')) && (b.offsetWidth > 0))), 'chaque bouton garde un nom');
                await shot(pg, `00-barre-${w}`); await cx.close();
            }
        });
        const c2 = await newCtx({viewport: {width: 390, height: 844}, colorScheme: 'dark'}); await c2.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} });
        const q = await c2.newPage(); watch(q); await ready(q);
        await t('navigateur : 390 px sombre : la fenêtre « Ajouter des données » et le curseur du temps ne débordent pas', async () => {
            await q.evaluate(() => { window.LCNDA_EXT.carteLibre.open(); }); await toolOpen(q); await loaded(q);
            await q.click('.cl-tool .cl-layacts [data-cl-cmd="clo-add"]'); await q.waitForSelector('dialog.clo-dlg[open]');
            await q.click('dialog.clo-dlg [data-clo-tab="fichier"]'); await q.setInputFiles('dialog.clo-dlg [data-clo-files]', [path.join(files, 'naissances.csv'), path.join(files, 'moulins.geojson')]);
            await until(q, () => document.querySelectorAll('dialog.clo-dlg .clo-files > li').length === 2, null, '2 fichiers lus');
            const o = await q.evaluate(() => { const d = document.querySelector('dialog.clo-dlg'), b = d.getBoundingClientRect(), body = d.querySelector('.clo-body'); return {x: b.x, r: b.right, sw: body.scrollWidth - body.clientWidth, bg: getComputedStyle(d).backgroundColor}; });
            assert.ok(o.x >= 0 && o.r <= 390 && o.sw <= 1, JSON.stringify(o)); assert.notEqual(o.bg, 'rgb(255, 255, 255)', 'thème sombre');
            await shot(q, '06-390-ajouter');
            await q.click('dialog.clo-dlg [data-clo-ok]'); await q.waitForSelector('dialog.clo-dlg', {state: 'detached'});
            await menuPick(q, 'Animation dans le temps'); await q.waitForSelector('.cl-tool .clo-time');
            const tb = await q.evaluate(() => { const e = document.querySelector('.cl-tool .clo-time'), b = e.getBoundingClientRect(), m = document.querySelector('.cl-tool [data-cl-map]').getBoundingClientRect(); return {x: b.x, r: b.right, sw: e.scrollWidth - e.clientWidth, h: b.height, gap: b.top - m.bottom, par: e.parentElement.className}; }); if (SHOTS) await q.locator('.cl-tool .clo-time').screenshot({path: path.join(SHOTS, '08-390-curseur.png')}); assert.ok(tb.x >= 0 && tb.r <= 391 && tb.sw <= 1, JSON.stringify(tb));
            await q.locator('.cl-tool .clo-time').scrollIntoViewIfNeeded(); await shot(q, '07-390-temps');
            const top = await q.evaluate(() => { const t = document.querySelector('dialog.cl-tool .cl-top'), d = document.querySelector('dialog.cl-tool'); return {sw: t.scrollWidth - t.clientWidth, dw: d.scrollWidth - d.clientWidth, out: [...t.querySelectorAll('.cl-tb, .cl-name')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > 391); }).length}; });
            assert.ok(top.sw <= 1 && top.dw <= 1 && top.out === 0, `390 px : barre du haut ${JSON.stringify(top)}`);
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, outils et données : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
