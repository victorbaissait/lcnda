'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📍 Lieux : précision, vieilles cartes, homonymes (maquette : docs/design/lieux-precision-ocr-homonymes.html)
 *   lib/lieux_precision.php, assets/js/lieux-precision.js, assets/js/lieux-carte-libre.js, assets/css/lieux-precision.css
 *   node tests/test-lieux-precision.js        (captures : SHOTS=dossier ; sans navigateur : --node)
 *  1. Bac à sable (vm) : zones d'incertitude (outil commun), recherche approchée des noms lus (accents, n/r/u, vieilles écritures),
 *     pixel → lieu par le calage, zones dans « Loin de… » et « Le plus proche de… », filtre et dessus de la Carte à dessiner ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE) : un GET n'ajoute jamais la colonne, le premier
 *     POST l'ajoute ; la proposition d'après l'écriture du lieu ; « Utiliser cet endroit » + ↶ ; les homonymes classés d'après la
 *     famille (±30 ans) ; mode consultation : écritures refusées, ni vivant ni confidentiel dans le calcul ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px clair et 390 px sombre : la Carte (zone en pointillés, liste sous la carte),
 *     la fiche du lieu (choix + proposition + ↶), l'événement (précision + « 3 lieux s'appellent… » → choisir + ↶), les lieux à
 *     placer (« Quel « St Martin » ? »), la Carte à dessiner : la VRAIE lecture (tesseract livré) d'une image avec des noms
 *     imprimés, la recherche, « ✓ Utiliser cet endroit » + ↶ ; pas de défilement de côté, aucune erreur dans la console.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { if (process.env.LPR_ONLY && !new RegExp(process.env.LPR_ONLY).test(name)) return; try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const SECRET = /Claire MAZAUD|Anne VIALLE|Valombre-Secret|Le Mas Caché/;

/* ═════ 1. Bac à sable ═════ */
const docStub = {addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}}};
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sandbox = async () => {
    const sb = {window: {LCNDA_APP: {state: {}}}, document: docStub, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array, URL,
        fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
    sb.globalThis = sb; vm.createContext(sb);
    for (const f of ['lieux-precision.js', 'lieux-carte-libre.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-plus-proche.js'])
        vm.runInContext(src('assets/js/' + f), sb, {filename: f});
    const ext = sb.window.LCNDA_EXT, LP = ext.lieuxPrecision, LC = ext.lieuxCarteLibre, R = ext.diagramRender, K = R.KINDS;

    await t('l’outil commun : niveaux, rayons, « à N km près », zone en pointillés, liste des lieux pas dessinés', () => {
        assert.deepEqual(J(LP.LEVELS.map(l => l[0])), ['exact', 'hameau', 'paroisse', 'commune', 'canton', 'departement', 'pays']);
        assert.equal(LP.radiusKm('commune'), 4); assert.equal(LP.radiusKm('exact'), 0); assert.equal(LP.radiusKm(''), 0);
        assert.ok(LP.isListed('departement') && LP.isListed('pays') && !LP.isListed('commune')); assert.ok(LP.isZone('canton') && !LP.isZone('exact') && !LP.isZone(''));
        assert.match(LP.nearText(4), /^à 4 km près$/); assert.equal(LP.nearText(0), '');
        const z = LP.zoneSvg(100, 50, 20, {level: 'commune', label: 'Valombre'}); assert.match(z, /stroke-dasharray/); assert.match(z, /r="20\.0"/); assert.match(z, /data-lpr-level="commune"/);
        assert.equal(LP.zoneSvg(NaN, 1, 2), '');
        const pr = {p: (lon, lat) => [lon * 100, -lat * 100]}; assert.ok(Math.abs(LP.pxPerKm(pr, 2, 45) - 100 / 111.195) < 1e-6);
        const h = LP.listedHtml([{name: 'Corrèze', level: 'departement', n: 2}]); assert.match(h, /data-lpr-listed/); assert.match(h, /Corrèze/); assert.match(h, /2 événement/);
    });
    await t('🔎 la recherche approchée : accents, vieilles écritures, lettres qui se confondent (n/r/u, i/l), plusieurs mots d’une ligne', () => {
        assert.equal(LC.fold('La Borie-Haute'), 'la borie haute'); assert.equal(LC.fold('Moulin de Lacombe'), 'moulin de lacombe'); assert.equal(LC.fold('Saint-Sauveur ſur Mer'), 'saint sauveur sur mer'); assert.equal(LC.fold('Bayssac'), 'baissac');
        assert.ok(LC.wdist('bonie', 'borie') < 1, 'n / r : peu coûteux'); assert.equal(LC.wdist('borie', 'borie'), 0); assert.ok(LC.wdist('borie', 'bozie') === 1);
        const ocr = {w: 900, h: 500, words: [['La', 91, 60, 70, 110, 110, 1], ['Bonie', 76, 120, 70, 230, 110, 1], ['Haute', 88, 240, 70, 350, 110, 1], ['Moulin', 90, 60, 190, 200, 230, 2], ['de', 90, 210, 190, 250, 230, 2], ['Combes', 85, 260, 190, 400, 230, 2], ['VALOMBRE', 93, 60, 310, 330, 350, 3]]};
        const r = LC.search(ocr, 'la borie'); assert.ok(r.length >= 1, 'trouvé'); assert.match(r[0].text, /^La Bonie/); assert.ok(r[0].score >= .8, 'score ' + r[0].score); assert.equal(r[0].exact, false);
        assert.deepEqual(J(r[0].box).slice(0, 2), [60, 70]);
        assert.equal(LC.search(ocr, 'Valombre')[0].text, 'VALOMBRE'); assert.equal(LC.search(ocr, 'Valombre')[0].exact, true);
        assert.equal(LC.search(ocr, 'moulin de combes')[0].text, 'Moulin de Combes');
        assert.equal(LC.search(ocr, 'Tulle').length, 0, 'rien d’inventé');
        assert.equal(LC.search(ocr, '').length, 7, 'sans recherche : tous les mots lus');
        // pixel → lieu par le calage (image lue de la même taille, puis deux fois plus grande que celle calée)
        const L = {style: {georef: {w: 900, h: 500, m: [.0004, 0, 1.7, 0, -.0003, 45.45]}}};
        assert.deepEqual(J(LC.toLL(L, ocr, 100, 100)).map(v => Math.round(v * 1e6) / 1e6), [1.74, 45.42]);
        assert.deepEqual(J(LC.toLL(L, {w: 1800, h: 1000}, 200, 200)).map(v => Math.round(v * 1e6) / 1e6), [1.74, 45.42]);
        assert.equal(LC.ringOf(L, ocr, [0, 0, 10, 10]).length, 4);
        assert.equal(LC.toLL({style: {}}, ocr, 1, 1), null, 'pas calée : pas de lieu');
    });
    await t('🖌 Carte à dessiner : département et pays retirés des points (listés), zones en pointillés pour les autres', () => {
        LC.levelAt.clear(); LC.levelAt.set('1.90000,45.40000', 'commune'); LC.levelAt.set('1.88000,45.35000', 'departement');
        const pt = (lon, lat, place) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [lon, lat]}, properties: {place, n: 1}});
        const fc = {type: 'FeatureCollection', features: [pt(1.9, 45.4, 'Valombre'), pt(1.88, 45.35, 'Corrèze'), pt(1.768, 45.2694, 'Tulle')]}, spec = {layers: []};
        const out = LC.filter(fc, {source: 'famille'}, {spec});
        assert.deepEqual(J(out.features.map(f => f.properties.place)), ['Valombre', 'Tulle']);
        assert.equal(LC.filter(fc, {source: 'autre'}, {spec: {}}), fc, 'une autre source : rien ne change');
        const ov = LC.overlay(spec, {W: 800, H: 600, pr: {p: (lon, lat) => [(lon - 1.5) * 1000, (45.6 - lat) * 1000]}, th: {acc: '#2f6bff', ink: '#111', bg: '#fff'}});
        assert.match(ov, /class="lpr-zone lpr-zone-cl" data-lpr-level="commune"/); assert.match(ov, /data-lpr-cl-listed="1"/); assert.match(ov, /Corrèze/); assert.doesNotMatch(ov, /Tulle/);
    });
    await t('🗺 « Loin de… » et « Le plus proche de… » : la zone en pointillés, « à N km près » dans la phrase, les lieux pas dessinés', async () => {
        const TRIO = [{name: 'Combes', lat: 45.0, lon: 2.0, prec: 4}, {name: 'Valombre', lat: 45.2, lon: 2.0}, {name: 'Lacombe', lat: 45.6, lon: 2.0}];
        const svg = R.svg(await K.loindist.resolve({kind: 'loindist', o: {dsLabel: 'les lieux de la famille'}, rows: TRIO, famPl: TRIO.map(r => [r.lat, r.lon, r.name]), famBox: [2, 45, 2, 45.6], lprListed: ['Corrèze']}), 900);
        assert.match(svg, /<g class="ld-prec"><circle[^>]*stroke-dasharray/); assert.equal((svg.match(/<g class="ld-prec">([\s\S]*?)<\/g>/)[1].match(/<circle/g) || []).length, 1, 'une seule zone');
        assert.match(svg, /Distances à 4 km près pour les lieux imprécis/); assert.match(svg, /class="ld-prec-listed"[^>]*>Pas dessinés \(connus seulement au département ou au pays\) : Corrèze/);
        const plain = R.svg(await K.loindist.resolve({kind: 'loindist', o: {}, rows: TRIO.map(({prec, ...r}) => r)}), 900); assert.doesNotMatch(plain, /ld-prec|à 4 km près/, 'sans précision : comme avant');
        const sp = K.nearestmap.sample(); sp.rows = sp.rows.map((r, i) => (i ? r : {...r, prec: 12}));
        const pp = R.svg(await K.nearestmap.resolve({kind: 'nearestmap', ...sp}), 900); assert.match(pp, /<g class="ld-prec"><circle/);
        const pp0 = R.svg(await K.nearestmap.resolve({kind: 'nearestmap', ...K.nearestmap.sample()}), 900); assert.doesNotMatch(pp0, /ld-prec/);
    });
    await t('chargé par index.php ; vendored : le moteur et le français du lecteur sont sur l’ordinateur ; rien en ligne dans les nouveaux fichiers', () => {
        const idx = src('index.php');
        for (const f of ['assets/css/lieux-precision.css', 'assets/js/lieux-precision.js', 'assets/js/lieux-carte-libre.js']) assert.match(idx, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'));
        assert.ok(idx.indexOf('lieux-carte-libre.js') > idx.indexOf('heritage-carte-libre-sig-ui.js')); assert.ok(idx.indexOf('lieux-precision.js') < idx.indexOf('heritage-monographie-plus.js'));
        for (const f of ['tesseract.min.js', 'worker.min.js', 'core/tesseract-core-lstm.wasm.js', 'lang/fra.traineddata.gz']) assert.ok(fs.statSync(path.join(appRoot, 'assets/vendor/tesseract', f)).size > 1000, f);
        for (const f of ['lib/lieux_precision.php', 'assets/js/lieux-precision.js', 'assets/js/lieux-carte-libre.js']) { const s = src(f); assert.doesNotMatch(s, /https?:\/\/(?!localhost|www\.w3\.org)[a-z]/i, f + ' : pas d’adresse Internet'); assert.doesNotMatch(s, /\bconfirm\(|\bprompt\(|\balert\(/, f); assert.doesNotMatch(s, /Personne #/, f); }
        assert.match(src('api.php'), /'lieux_precision_set' => lpr_set/);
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
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES
 (1,'Tulle','Corrèze','France',45.2694,1.768),(2,'Naves','Corrèze','France',45.3118,1.7521),(3,'Valombre','Corrèze','France',45.40,1.90),(4,'Meymac','Corrèze','France',45.5361,2.1464),
 (5,'Le Mas Caché','Corrèze','France',48.10,7.30),(6,'Valombre-Secret','Corrèze','France',48.00,7.20),(7,'Argentat','Corrèze','France',45.0928,1.9381),
 (8,'St Martin','','France',NULL,NULL),(9,'La Borie Haute','Corrèze','France',NULL,NULL),(10,'Paroisse de Naves','Corrèze','France',45.31,1.75),(11,'Corrèze','Corrèze','France',45.35,1.88)");
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin4_code,admin2_code) VALUES(12,'Saint-Martin','Corrèze','France',45.33,1.85,'19900','19')");
$geo = '{}';
$pdo->exec("INSERT INTO commune_contours(insee_code,name,geometry_json,centroid_lat,centroid_lon) VALUES
 ('19900','Saint-Martin','$geo',45.33,1.85),('24900','Saint-Martin','$geo',45.0,0.6),('67900','Saint-Martin','$geo',48.3,7.3),('19031','Tulle','$geo',45.2694,1.768)");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,20),(1,21)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1850',1850,'1850',2],[2,'person',1,null,'DEAT','1920',1920,'1920',1],[3,'person',2,null,'BIRT','1855',1855,'1855',3],[4,'family',null,1,'MARR','1878',1878,'1878',1],
  [5,'person',3,null,'BIRT','1880',1880,'1880',4],[6,'person',4,null,'RESI','1900',1900,'1900',7],
  [7,'person',20,null,'RESI','1885',1885,'1885',5],[8,'person',21,null,'RESI','1885',1885,'1885',6],[9,'person',22,null,'RESI','2010',2010,'2010',5],
  [10,'person',1,null,'RESI','1880',1880,'1880',8],[11,'person',2,null,'RESI','1882',1882,'1882',9],[12,'person',3,null,'RESI','1890',1890,'1890',11],[13,'person',4,null,'RESI','1901',1901,'1901',3]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const scratch = process.env.LPR_TMP || os.tmpdir();
    const dir = fs.mkdtempSync(path.join(scratch, 'lcnda-lpr-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const phpRun = code => { const r = spawnSync(php, ['-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const hasCol = () => phpRun(`require 'lib/bootstrap.php'; echo json_encode(in_array('precision_level', db()->query('PRAGMA table_info(places)')->fetchAll(PDO::FETCH_COLUMN, 1), true));`).trim() === 'true';
    const placeRow = id => JSON.parse(phpRun(`require 'lib/bootstrap.php'; echo json_encode(db()->query('SELECT * FROM places WHERE id=${Number(id)}')->fetch(PDO::FETCH_ASSOC));`));
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q = {}) => { const r = await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}}); const j = await r.json(); j.__status = r.status; return j; };
        const csrf = (await api('bootstrap')).csrf; assert.ok(csrf, 'jeton');
        const post = async (a, body) => { const r = await fetch(`${base}api.php?action=${a}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify(body)}); const j = await r.json().catch(() => ({})); j.__status = r.status; return j; };

        await t('serveur : un GET n’ajoute jamais la colonne (niveaux vides, proposition faite quand même) ; le premier POST l’ajoute ; ↶', async () => {
            const g = await api('lieux_precision', {ids: '1,2,3,11'}); assert.deepEqual(g.levels, {}); assert.equal(hasCol(), false, 'GET : rien écrit');
            const one = await api('lieux_precision', {id: 10}); assert.equal(one.place.level, ''); assert.deepEqual(one.place.guess, {level: 'paroisse', why: 'parish'}); assert.equal(hasCol(), false);
            const h = await api('lieux_homonymes', {name: 'St Martin', event_id: 10}); assert.ok(h.candidates.length >= 3); assert.equal(hasCol(), false);
            assert.equal((await api('lieux_precision', {id: 11})).place.guess.level, 'departement', 'Corrèze : un département');
            assert.equal((await api('lieux_precision', {id: 3})).place.guess.level, 'commune');
            assert.equal((await api('lieux_precision', {id: 9})).place.guess.level, 'hameau', 'La Borie Haute : écrit comme un lieu-dit');
            assert.equal((await api('lieux_precision', {id: 9999})).__status, 422);
            const s = await post('lieux_precision_set', {id: 3, level: 'commune'}); assert.equal(s.__status, 200, JSON.stringify(s)); assert.deepEqual(s.result.before, {id: 3, level: ''}); assert.equal(hasCol(), true, 'POST : colonne ajoutée');
            assert.equal((await post('lieux_precision_set', {id: 3, level: 'nimporte'})).__status, 422, 'niveau inconnu refusé');
            await post('lieux_precision_set', {id: 11, level: 'departement'});
            assert.deepEqual((await api('lieux_precision', {ids: '1,3,11'})).levels, {3: 'commune', 11: 'departement'});
            await post('lieux_precision_undo', {items: [{id: 11, level: ''}]}); assert.deepEqual((await api('lieux_precision', {ids: '11'})).levels, {});
            await post('lieux_precision_set', {id: 11, level: 'departement'});
        });
        await t('serveur : « ✓ Utiliser cet endroit » (un lieu SANS position, précision hameau) puis ↶ ; un lieu déjà placé est refusé', async () => {
            const u = await api('lieux_precision', {unplaced: 1, q: 'la borie'}); assert.deepEqual(u.places.map(p => p.name), ['La Borie Haute']);
            assert.deepEqual((await api('lieux_precision', {unplaced: 1, q: 'Tulle'})).places, [], 'Tulle est déjà placé');
            const r = await post('lieux_precision_place', {id: 9, lat: 45.41, lon: 1.75}); assert.equal(r.__status, 200, JSON.stringify(r));
            let row = placeRow(9); assert.equal(row.latitude, 45.41); assert.equal(row.precision_level, 'hameau');
            assert.equal((await post('lieux_precision_place', {id: 9, lat: 45.5, lon: 1.8})).__status, 422, 'déjà placé : rien changé'); assert.equal(placeRow(9).latitude, 45.41);
            await post('lieux_precision_undo', {items: [r.result.before]}); row = placeRow(9); assert.equal(row.latitude, null); assert.equal(row.longitude, null); assert.equal(row.precision_level, '');
            assert.equal((await post('lieux_precision_place', {id: 9, lat: 'x', lon: 1})).__status, 422);
        });
        await t('serveur : 📍 Quel « St Martin » ? — trois communes, classées d’après la famille (±30 ans), jamais choisi tout seul', async () => {
            const h = await api('lieux_homonymes', {name: 'St Martin', event_id: 10});
            assert.equal(h.candidates.length, 3, JSON.stringify(h.candidates.map(c => c.label)));
            assert.equal(h.candidates[0].insee, '19900'); assert.equal(h.candidates[0].place_id, 12, 'la commune de la base (même code)'); assert.match(h.candidates[0].label, /^Saint-Martin, Corrèze \(19\)$/);
            assert.ok(h.candidates[0].prob > 80, 'la plus probable : ' + h.candidates[0].prob); assert.ok(h.candidates[0].km < h.candidates[1].km && h.candidates[0].km < h.candidates[2].km, 'la plus proche des autres actes : ' + h.candidates.map(c => c.km));
            assert.deepEqual(h.candidates.map(c => c.insee), ['19900', '24900', '67900']);
            assert.ok(h.candidates.every((c, i) => !i || h.candidates[i - 1].prob >= c.prob));
            assert.equal(h.year, 1880); assert.deepEqual(h.span, [1850, 1910]); assert.ok(h.n_acts >= 4);
            // la fille vivante (Claire) et le fils confidentiel (Paul) ont des actes en Alsace (près du Saint-Martin 67) : hors consultation, comptés
            assert.ok(h.family.some(([la]) => la > 47), 'propriétaire : toute la famille');
            assert.doesNotMatch(JSON.stringify(h), SECRET);
            const dep = await api('lieux_homonymes', {name: 'Saint-Martin (24)'}); assert.deepEqual(dep.candidates.map(c => c.insee), ['24900'], 'département donné : ce département');
            const none = await api('lieux_homonymes', {name: 'Saint-Martin'}); assert.equal(none.n_acts, 0); assert.ok(none.candidates.every(c => c.km === null), 'sans famille : tous aussi probables');
            const byPlace = await api('lieux_homonymes', {name: 'St Martin', place_id: 8}); assert.equal(byPlace.candidates[0].insee, '19900', 'lieux à placer : d’après les personnes de ce lieu');
            const lap = await api('lieux_a_placer'); const it = (lap.items || []).find(x => x.name === 'St Martin'); assert.ok(it, 'St Martin à placer'); assert.equal(it.status, 'several', 'plusieurs communes (existait déjà)');
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        const kioskOn = () => phpRun(`require 'lib/bootstrap.php'; kiosk_enter(['password' => 'secret12']); echo 'ok';`);
        const kioskOff = () => { try { fs.rmSync(path.join(dir, 'consultation.json')); } catch (_) {} };
        const kioskServer = async () => {
            kioskOn();
            try {
                await t('mode consultation : écritures refusées ; homonymes sans vivant ni confidentiel dans le calcul ; lecture des niveaux permise', async () => {
                    assert.equal((await post('lieux_precision_set', {id: 1, level: 'exact'})).__status, 423);
                    assert.equal((await post('lieux_precision_place', {id: 8, lat: 45, lon: 1})).__status, 423);
                    assert.deepEqual((await api('lieux_precision', {ids: '3,11'})).levels, {3: 'commune', 11: 'departement'});
                    const h = await api('lieux_homonymes', {name: 'St Martin', event_id: 10});
                    assert.ok(!h.family.some(([la]) => la > 47), 'ni Claire (vivante) ni Paul (confidentiel) : ' + JSON.stringify(h.family));
                    assert.equal(h.candidates[0].insee, '19900'); assert.ok(h.candidates[0].km < 25, 'sans eux : tout près des autres actes : ' + h.candidates[0].km); assert.doesNotMatch(JSON.stringify(h), SECRET);
                });
            } finally { if (!chromium) kioskOff(); }
        };
        if (!chromium || process.argv.includes('--node')) { await kioskServer(); kioskOff(); console.log('… navigateur sauté'); return; }

        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png'), fullPage: false}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const clickToast = async (p, label) => { await p.waitForFunction(l => [...document.querySelectorAll('.ui-toast button')].some(b => b.textContent.includes(l)), label, {timeout: 10000}); await p.evaluate(l => [...document.querySelectorAll('.ui-toast button')].reverse().find(b => b.textContent.includes(l)).click(), label); };
        let OCR_DONE = null;
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [];
                await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); localStorage.setItem('genealogie-je-veux', JSON.stringify({show: 'never'})); } catch (_) {} });
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                const outside = []; await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); r.abort(); });
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.lieuxPrecision && window.LCNDA_EXT?.lieuxCarteLibre && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.lieuxAPlacer && window.LCNDA_EXT?.openPlace, null, {timeout: 60000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), (what || '') + ' : pas de défilement de côté');
                const inBox = async sel => assert.deepEqual(await p.$eval(sel, e => { const b = e.getBoundingClientRect(); return [...e.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > b.right + 2 || r.left < b.left - 2); }).map(x => x.className?.baseVal ?? x.className ?? x.tagName).slice(0, 4); }), [], sel + ' : rien ne dépasse');

                await t(`la Carte : Valombre (commune) dans une zone en pointillés, la Corrèze (département) listée sous la carte, pas en point (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.lieuxPrecision.forget(); const A = window.LCNDA_APP; Object.assign(A.state, {mapTab: 'types', mapMode: 'standard', mapTag: 'all', mapDisplay: 'markers'}); A.renderSidebar(); A.setModule('carte'); });
                    await p.waitForFunction(() => window.LCNDA_APP.state.mapLastDraw, null, {timeout: 30000}).catch(async () => { throw new Error('Carte pas dessinée : ' + await p.evaluate(() => document.querySelector('#workspace')?.textContent.slice(0, 300))); });
                    await p.waitForSelector('#map-stage', {timeout: 30000});
                    await p.waitForSelector('#map-stage svg.lpr-layer .lpr-zone[data-lpr-level="commune"] circle', {state: 'attached', timeout: 20000}).catch(async () => { throw new Error('zone : ' + await p.evaluate(() => { const A = window.LCNDA_APP.state, d = A.mapLastDraw; return JSON.stringify({groups: (d?.groups || []).map(g => [g.place_id, g.name, Math.round(g._x), Math.round(g._y)]), lv: [...window.LCNDA_EXT.lieuxPrecision._cache.entries()], svg: !!document.querySelector('svg.lpr-layer')}); })); });
                    await p.waitForSelector('[data-lpr-listed]', {timeout: 10000});
                    const d = await p.evaluate(() => ({listed: document.querySelector('[data-lpr-listed]').textContent, vague: document.querySelectorAll('#map-stage .map-marker.lpr-vague').length, hidden: document.querySelectorAll('#map-stage .map-marker.lpr-hidden').length, dash: document.querySelector('#map-stage svg.lpr-layer circle').getAttribute('stroke-dasharray')}));
                    assert.match(d.listed, /Corrèze/); assert.match(d.listed, /département/i); assert.equal(d.dash, '5 4');
                    await noSide('Carte'); await shot(p, `carte-${tag}`);
                });
                await t(`la fiche du lieu (Monographie) : « 📍 Ce qu’on sait de ce lieu », l’app propose sans enregistrer, ✓ Mettre, ↶ Annuler (${label})`, async () => {
                    await p.evaluate(() => window.LCNDA_EXT.openPlace(10, 'Paroisse de Naves'));
                    await p.waitForSelector('[data-mp="precision"]', {state: 'attached', timeout: 30000}); await p.$eval('[data-mp="precision"]', e => e.scrollIntoView({block: 'center'}));
                    await p.waitForSelector('[data-mp="precision"] .lpr-chooser [data-lpr-take="paroisse"]', {timeout: 20000});
                    assert.match(await p.$eval('[data-mp="precision"] .lpr-guess', e => e.textContent), /L’app propose : ⛪ La paroisse seulement/);
                    assert.equal(await p.$eval('[data-mp="precision"] [data-lpr-sel]', e => e.value), '', 'rien enregistré tout seul'); assert.equal(placeRow(10).precision_level, '');
                    await inBox('[data-mp="precision"] .lpr-chooser'); await noSide('fiche du lieu'); await shot(p, `fiche-lieu-${tag}`);
                    await p.click('[data-mp="precision"] [data-lpr-take="paroisse"]');
                    await p.waitForFunction(() => document.querySelector('[data-mp="precision"] [data-lpr-sel]')?.value === 'paroisse', null, {timeout: 10000}); assert.equal(placeRow(10).precision_level, 'paroisse');
                    await clickToast(p, '↶ Annuler'); await p.waitForFunction(() => document.querySelector('[data-mp="precision"] [data-lpr-sel]')?.value === '', null, {timeout: 10000}); assert.equal(placeRow(10).precision_level, '');
                });
                await t(`l’événement : la précision du lieu, « 3 lieux s’appellent « St Martin » : lequel ? » → carte + liste → ✓ Choisir, ↶ (${label})`, async () => {
                    await closeAll(p);
                    await p.evaluate(() => window.LCNDA_APP.openPersonById(1));
                    await p.waitForSelector('[data-edit-event="10"]', {timeout: 30000});
                    await p.$eval('[data-edit-event="10"]', e => e.click());
                    await p.waitForSelector('#event-dialog[open] [data-lpr-ev] .lpr-chooser', {timeout: 20000});
                    await p.waitForSelector('#event-dialog[open] [data-lpr-ev] [data-lpr-homo-open]', {timeout: 20000});
                    assert.match(await p.$eval('#event-dialog [data-lpr-ev] .lpr-hask', e => e.textContent), /3 lieux s’appellent « St Martin » : lequel \?/);
                    await p.click('#event-dialog [data-lpr-homo-open]');
                    await p.waitForSelector('#event-dialog .lpr-homo .lpr-hmap .lpr-hc', {timeout: 10000});
                    const H = await p.$eval('#event-dialog .lpr-homo', e => ({n: e.querySelectorAll('.lpr-hres li').length, fam: e.querySelectorAll('.lpr-hfam').length, first: e.querySelector('.lpr-hres li').textContent, on: e.querySelector('.lpr-hres li.is-on')?.dataset.lprHi, txt: e.textContent}));
                    assert.equal(H.n, 3); assert.ok(H.fam >= 4, 'les lieux de la famille'); assert.match(H.first, /Saint-Martin, Corrèze \(19\).*à \d+ km des autres actes.*\d+ %/); assert.equal(H.on, '0');
                    assert.match(H.txt, /C’est toi qui choisis/); assert.doesNotMatch(H.txt, SECRET); assert.doesNotMatch(H.txt, /Personne #/);
                    await p.$eval('#event-dialog .lpr-homo', e => e.scrollIntoView({block: 'center'})); await inBox('#event-dialog .lpr-homo'); await noSide('événement'); await shot(p, `evenement-homonymes-${tag}`);
                    await p.click('#event-dialog .lpr-homo .lpr-hres li[data-lpr-hi="0"]'); await p.click('#event-dialog .lpr-homo [data-lpr-hok]');
                    await p.waitForFunction(() => !document.querySelector('#event-dialog .lpr-homo') && Number(document.querySelector('#event-form [data-place-picker] .pk > input[type=hidden]')?.value) === 12, null, {timeout: 10000})
                        .catch(async () => { throw new Error('choix : ' + await p.evaluate(() => document.querySelector('#event-form [data-place-picker] .pk > input[type=hidden]')?.value)); });
                    assert.equal(placeRow(8).latitude, null, 'rien enregistré tant que l’événement n’est pas enregistré');
                    await clickToast(p, '↶ Annuler'); await p.waitForFunction(() => Number(document.querySelector('#event-form [data-place-picker] .pk > input[type=hidden]')?.value) === 8, null, {timeout: 10000});
                    await closeAll(p);
                });
                await t(`📍 Lieux à placer : « St Martin » (plusieurs communes) → « Quel « St Martin » ? » → ✓ Choisir → placé, ↶ (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.lieuxAPlacer.open());
                    await p.waitForSelector('[data-lpr-homo="8"]', {timeout: 30000});
                    await p.click('[data-lpr-homo="8"]'); await p.waitForSelector('[data-lap-id="8"] .lpr-homo [data-lpr-hok], .lpr-homo [data-lpr-hok]', {timeout: 15000});
                    assert.match(await p.$eval('.lpr-homo .lpr-hres li', e => e.textContent), /Saint-Martin, Corrèze \(19\)/);
                    await p.$eval('.lpr-homo', e => e.scrollIntoView({block: 'center'})); await inBox('.lpr-homo'); await noSide('lieux à placer'); await shot(p, `lieux-a-placer-${tag}`);
                    await p.click('.lpr-homo [data-lpr-hok]');
                    await p.waitForFunction(() => !document.querySelector('.lpr-homo'), null, {timeout: 15000});
                    for (let i = 0; i < 50 && placeRow(8).latitude === null; i++) await p.waitForTimeout(100);
                    assert.equal(placeRow(8).latitude, 45.33); assert.equal(placeRow(8).admin4_code, '19900');
                    await clickToast(p, '↶ Annuler'); for (let i = 0; i < 50 && placeRow(8).latitude !== null; i++) await p.waitForTimeout(100);
                    assert.equal(placeRow(8).latitude, null, '↶ : remis sans position'); await closeAll(p);
                });
                await t(`🖌 Carte à dessiner : 🔎 lire les noms d’une vieille carte calée (lecteur livré, sur l’ordinateur), chercher, ✓ Utiliser cet endroit, ↶ (${label})`, async () => {
                    await closeAll(p);
                    const href = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 420; const g = c.getContext('2d'); g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 900, 420); g.fillStyle = '#111';
                        g.font = 'bold 46px serif'; g.fillText('La Borie Haute', 60, 110); g.fillText('Moulin de Combes', 60, 230); g.fillText('VALOMBRE', 60, 350); return c.toDataURL('image/png'); });
                    const georef = {w: 900, h: 420, m: [.0004, 0, 1.70, 0, -.0003, 45.45]};
                    await p.evaluate(([h, gr, pre]) => { const CL = window.LCNDA_EXT.carteLibre; CL.open(CL.normalize({title: 'Plan VALOMBRE', view: {bbox: [1.68, 45.32, 2.08, 45.46]}, layers: [{id: 'old', type: 'image', name: 'Cadastre 1820', style: {href: h, fit: 'fill', georef: gr}, visible: true, ...(pre ? {ocr: pre} : {})}]})); }, [href, georef, OCR_DONE]);
                    await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
                    await p.evaluate(() => window.LCNDA_EXT.lieuxCarteLibre.openOcr(window.LCNDA_EXT.carteLibre.current(), 'old'));
                    await p.waitForSelector('.lpr-ocr-dock', {timeout: 10000});
                    if (!OCR_DONE) {
                        await p.click('.lpr-ocr-dock [data-lpr-orun]');
                        await p.waitForSelector('.lpr-ocr-dock [data-lpr-oprog]', {state: 'attached', timeout: 15000}).catch(() => {}); // la barre (peut passer vite)
                        await p.waitForSelector('.lpr-ocr-dock [data-lpr-ocount]', {timeout: 240000}).catch(async () => { throw new Error('lecture : ' + await p.evaluate(() => document.querySelector('.ui-toast')?.textContent || document.querySelector('.lpr-ocr-dock')?.textContent)); });
                        OCR_DONE = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'old').ocr);
                        const words = OCR_DONE.words.map(w => w[0]).join(' ');
                        assert.match(words, /Borie/i, 'lu : ' + words); assert.match(words, /VALOMBRE/i, 'lu : ' + words); assert.match(words, /Moulin/i, 'lu : ' + words);
                        assert.ok(OCR_DONE.words.every(w => w[4] > w[2] && w[5] > w[3]), 'cadres en pixels'); assert.equal(OCR_DONE.w, 900);
                        assert.deepEqual(outside.filter(u => /jsdelivr|unpkg|tessdata|naptha|tesseract|traineddata/i.test(u)), [], 'le lecteur : rien demandé à Internet');
                    }
                    await p.fill('.lpr-ocr-dock [data-lpr-oq]', 'la borie');
                    await p.waitForSelector('.lpr-ocr-dock [data-lpr-oi="0"]', {timeout: 5000});
                    assert.match(await p.$eval('.lpr-ocr-dock [data-lpr-oi="0"]', e => e.textContent), /Borie[\s\S]*lu à \d+ %/);
                    await p.click('.lpr-ocr-dock [data-lpr-oi="0"]');
                    await p.waitForSelector('dialog.cl-tool [data-cl-map] svg .lpr-ocr-hl', {state: 'attached', timeout: 10000});
                    await p.waitForSelector('.lpr-ocr-dock [data-lpr-ouse="9"]', {timeout: 10000});
                    await inBox('.lpr-ocr-dock'); await noSide('Carte à dessiner'); await shot(p, `carte-a-dessiner-ocr-${tag}`);
                    await p.click('.lpr-ocr-dock [data-lpr-ouse="9"]');
                    for (let i = 0; i < 50 && placeRow(9).latitude === null; i++) await p.waitForTimeout(100);
                    const row = placeRow(9); assert.equal(row.precision_level, 'hameau'); assert.ok(Math.abs(row.latitude - 45.42) < .02 && Math.abs(row.longitude - 1.80) < .06, 'à l’endroit du mot : ' + row.latitude + ', ' + row.longitude);
                    await clickToast(p, '↶ Annuler'); for (let i = 0; i < 50 && placeRow(9).latitude !== null; i++) await p.waitForTimeout(100);
                    assert.equal(placeRow(9).latitude, null, '↶'); await closeAll(p);
                });
                await t(`aucune erreur dans la console, aucun dialogue du navigateur (${label})`, async () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
            // le mode consultation : serveur, puis l'écran
            await kioskServer();
            await t('mode consultation (écran) : la vieille carte se cherche seulement (pas de lecture, pas de « Utiliser »), l’homonyme sans « Choisir », le choix de précision grisé', async () => {
                const ctx = await browser.newContext({viewport: {width: 1440, height: 900}}), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => { if (errors.length < 50) errors.push(e.message); }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                await p.goto(base); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.lieuxCarteLibre && window.LCNDA_EXT?.carteLibre, null, {timeout: 60000});
                await p.evaluate(pre => { const CL = window.LCNDA_EXT.carteLibre; CL.open(CL.normalize({title: 'Plan', view: {bbox: [1.68, 45.32, 2.08, 45.46]}, layers: [{id: 'old', type: 'image', style: {href: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', georef: {w: 900, h: 420, m: [.0004, 0, 1.70, 0, -.0003, 45.45]}}, visible: true, ocr: pre}]}), {readOnly: true}); }, OCR_DONE || {v: 1, w: 900, h: 420, words: [['Borie', 80, 100, 60, 300, 110, 1]]});
                await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
                await p.evaluate(() => window.LCNDA_EXT.lieuxCarteLibre.openOcr(window.LCNDA_EXT.carteLibre.current(), 'old'));
                await p.fill('.lpr-ocr-dock [data-lpr-oq]', 'borie'); await p.waitForSelector('.lpr-ocr-dock [data-lpr-oi="0"]');
                assert.equal(await p.evaluate(() => !!document.querySelector('.lpr-ocr-dock [data-lpr-orun]')), false, 'pas de lecture');
                await p.click('.lpr-ocr-dock [data-lpr-oi="0"]'); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => !!document.querySelector('.lpr-ocr-dock button[data-lpr-ouse]')), false, 'pas d’« Utiliser cet endroit »');
                await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
                const html = await p.evaluate(async () => { const r = await window.LCNDA_APP.api('lieux_homonymes', {name: 'St Martin', event_id: 10}); const b = window.LCNDA_EXT.lieuxPrecision.homoPanel(r, {}); const c = window.LCNDA_EXT.lieuxPrecision.chooserHtml({id: 3, level: 'commune', guess: {}}); return b.innerHTML + c; });
                assert.doesNotMatch(html, /data-lpr-hok/); assert.match(html, /data-lpr-sel disabled/); assert.doesNotMatch(html, SECRET);
                assert.deepEqual(errors, []); await ctx.close();
            });
        } finally { kioskOff(); await browser.close(); }
    } finally { if (proc) proc.kill(); try { fs.rmSync(dir, {recursive: true, force: true}); } catch (_) {} }
};

(async () => {
    await sandbox();
    await live();
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ tout est bon (${passed})`);
    process.exit(failed ? 1 : 0);
})();
