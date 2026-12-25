'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v4a :   node tests/test-outils-v4a.js     (SHOTS=dossier pour garder des captures)
 *  📊 Rapports (heritage-rapports-v4a.js, serveur lib/rapports_v4a.php) : 46 graphique, 47 portraits, 48 couleurs selon le contenu,
 *     49 critères demandés au lancement, 50 huit gestes de plus dans les « Corrections en lot des fiches » (aperçu avant → après, ↶ exact).
 *  ⚙️ Traitements par lot de fichiers (app-lot-engine.js, app-lot-v4a.js, heritage-lot.js) : 51 OCR, 52 redresser et niveaux,
 *     53 doubles pages, 54 doublons d'images, 55 sons, 56 netteté.
 *  🧩 Tableaux (heritage-boards-v4a.js) : 57 traits de famille, 58 rangement, 59 vue Kanban, 60 votes, 61 liens vers un tableau / un élément.
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Navigateur : chaque outil utilisé, ↶ vérifié ; 1440 et 390 px, clair et sombre, sans débordement ; aucune erreur JS ; aucune requête au-dehors.
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const R4 = require('../assets/js/heritage-rapports-v4a.js');
const RP = require('../assets/js/heritage-rapports.js');
const B = require('../assets/js/app-lot-engine.js');
const L4 = require('../assets/js/app-lot-v4a.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-rapports-v4a.js', 'assets/js/app-lot-v4a.js', 'assets/js/heritage-boards-v4a.js'];
const TOUCHED = [...FILES, 'assets/js/heritage-rapports.js', 'assets/js/app-lot-engine.js', 'assets/js/heritage-lot.js', 'assets/js/heritage-boards.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function wav(sr = 8000, sec = 2) {
    const n = sr * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(0.2 * 32767 * Math.sin(2 * Math.PI * 440 * i / sr)), 44 + i * 2);
    return b;
}

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const rows = [
        {key: 'p:1', people: [{id: 1, name: 'Jean MAZAUD', photo: 'media/jean.png'}], cells: {name: 'Jean MAZAUD', occupation: 'laboureur', birth: '1801', sources: '0'}},
        {key: 'p:2', people: [{id: 2, name: 'Marie LACOMBE'}], cells: {name: 'Marie LACOMBE', occupation: 'couturière', birth: '1805', sources: '2'}},
        {key: 'p:3', people: [{id: 3, name: 'Pierre MAZAUD'}], cells: {name: 'Pierre MAZAUD', occupation: 'laboureur', birth: '1832', sources: '1'}},
        {key: 'p:4', people: [{id: 4, name: 'Anne <b>DURAND</b>'}], cells: {name: 'Anne <b>DURAND</b>', occupation: '', birth: '1838', sources: '0'}},
    ];
    await t('46 📈 graphique : les comptes (dates par décennie, « Autres » au-delà du maximum), SVG sans script, quatre formes', () => {
        assert.deepEqual(R4.chartData({col: 'occupation'}, rows), [{label: 'laboureur', n: 2}, {label: 'couturière', n: 1}]);
        assert.deepEqual(R4.chartData({col: 'birth'}, rows).map(x => [x.label, x.n]), [['1800–1809', 2], ['1830–1839', 2]]);
        const many = Array.from({length: 20}, (_, i) => ({cells: {occupation: `métier ${i}`}}));
        const d = R4.chartData({col: 'occupation', max: 5}, many); assert.equal(d.length, 5); assert.equal(d[4].n, 16);
        for (const type of ['bar', 'hbar', 'pie', 'line']) { const s = R4.chartSvg({type, col: 'occupation', color: '#c2185b'}, rows); assert.match(s, /^<svg /); assert.doesNotMatch(s, /<script|onload|javascript:/i); assert.match(s, /#c2185b|rgb\(/); }
        const evil = R4.chartSvg({type: 'bar', col: 'occupation', title: '<img src=x onerror=alert(1)>'}, [{cells: {occupation: '<script>alert(1)</script>'}}]);
        assert.doesNotMatch(evil, /<script|<img/); assert.equal(R4.chartSvg({type: 'bar', col: 'occupation'}, []), '');
    });
    await t('47 🖼 portraits : seulement un fichier media/… (rien d’autre), petite ou grande taille', () => {
        assert.match(R4.portraitHtml({photo: 'media/jean.png'}, 'small', ''), /<img class="rt-ph" src="media\/jean\.png"/);
        assert.match(R4.portraitHtml({photo: 'media/jean.png'}, 'large', 'http://127.0.0.1/index.php#x'), /is-large" src="http:\/\/127\.0\.0\.1\/media\/jean\.png"/);
        for (const bad of ['https://ailleurs.example/x.png', 'media/../x', 'javascript:alert(1)', '']) assert.equal(R4.portraitHtml({photo: bad}, 'small'), '');
    });
    await t('48 🎨 couleurs selon le contenu : vide, rempli, égal (sans accents), contient, plus grand / petit ; styles par colonne', () => {
        assert.ok(R4.cfMatch({op: 'empty'}, '—')); assert.ok(R4.cfMatch({op: 'filled'}, 'x')); assert.ok(R4.cfMatch({op: 'eq', value: 'COUTURIERE'}, 'couturière'));
        assert.ok(R4.cfMatch({op: 'contains', value: 'labou'}, 'laboureur')); assert.ok(R4.cfMatch({op: 'gt', value: '1830'}, 'vers 1832')); assert.ok(!R4.cfMatch({op: 'lt', value: '1800'}, '1832'));
        const st = R4.cfStyles([{col: 'occupation', op: 'contains', value: 'labou', bg: '#ffe08a', bold: true}, {col: 'sources', op: 'eq', value: '0', fg: '#b00020'}, {col: 'occupation', op: 'filled', bg: 'red;x:1'}], rows[0]);
        assert.deepEqual(st, {occupation: 'background:#ffe08a;font-weight:700', sources: 'color:#b00020'}, 'une couleur invalide est ignorée');
    });
    await t('46-48 le corps du rapport : graphique en haut, portraits, cases colorées ; tout échappé', () => {
        const def = {source: 'persons', columns: ['name', 'occupation', 'sources'], layout: {title: 'Métiers', portraits: 'small', chart: {type: 'bar', col: 'occupation', pos: 'top'},
            cformat: [{col: 'occupation', op: 'contains', value: 'labou', bg: '#ffe08a', fg: '', bold: true}]}};
        const html = RP.reportDoc ? RP.reportDoc(def, {rows}, {columns: {name: 'Personne', occupation: 'Métier', sources: 'Sources'}}) : '';
        assert.match(html, /<figure class="rt-chart" data-rt-blk="chart">/); assert.ok(html.indexOf('<figure class="rt-chart"') < html.indexOf('<table'), 'graphique en haut');
        assert.match(html, /<img class="rt-ph" src="media\/jean\.png"/); assert.match(html, /style="background:#ffe08a;font-weight:700"/);
        assert.doesNotMatch(html, /<b>DURAND/); assert.match(html, /\.rt-doc \.rt-ph\{/, 'le style des portraits est dans le document');
        const bottom = RP.reportDoc({...def, layout: {...def.layout, chart: {...def.layout.chart, pos: 'bottom'}}}, {rows}, {columns: {name: 'Personne', occupation: 'Métier'}});
        assert.ok(bottom.indexOf('<figure class="rt-chart"') > bottom.indexOf('<table'), 'graphique en bas');
    });
    await t('50 🧰 huit gestes : réglages par défaut, phrases, vérifications avant d’ajouter (expressions dangereuses refusées)', () => {
        assert.deepEqual(R4.OPS.map(o => o.op), ['fill_field', 'source_attach', 'geocode', 'occupation_norm', 'event_type', 'notes_regex', 'label_remove', 'mark_private']);
        assert.match(R4.stepText({op: 'fill_field', params: {field: 'occupation', value: 'cultivateur', mode: 'empty'}}), /Métier = « cultivateur » \(si vide\)/);
        assert.match(R4.stepText({op: 'event_type', params: {from_label: 'Baptême', to_label: 'Naissance'}}), /« Baptême » → « Naissance »/);
        assert.deepEqual(R4.check({op: 'fill_field', params: {value: ' '}})?.[0], 'value'); assert.equal(R4.check({op: 'fill_field', params: {value: 'x'}}), null);
        assert.equal(R4.check({op: 'event_type', params: {from: 3, to: 3}})?.[0], 'to');
        for (const bad of ['(a+)+$', '(\\w*)*x', '(x+x+)+y', '([a-z]+)*', '(', '(?C1)']) assert.ok(R4.regexBad(bad), bad);
        for (const ok of ['(\\d{4})-(\\d\\d)', 'curé', '\\bvers\\b']) assert.ok(!R4.regexBad(ok), ok);
    });
    await t('51-56 ⚙️ six cartes de plus : réglages bornés, ordre, résumé', () => {
        for (const k of ['dupes', 'autofix', 'split', 'sharpen', 'ocr', 'sound']) { assert.ok(B.ACTIONS[k], k); assert.ok(B.ORDER.includes(k), k); }
        assert.deepEqual(B.cleanParams('sharpen', {amount: 9999, radius: -3}), {amount: 300, radius: 1});
        assert.deepEqual(B.cleanParams('dupes', {action: 'boom', dist: 99}), {action: 'skip', dist: 20});
        assert.equal(B.cleanParams('ocr', {lang: 'klingon'}).lang, 'fra');
        assert.equal(B.cleanParams('sound', {peak: -50}).peak, -12);
    });
    await t('53 📖 + 51 🔤 l’aperçu : une double page devient deux fichiers -1 / -2 ; dans la base, la 2de page devient un nouveau média', () => {
        const items = [{name: 'registre.png', kind: 'image', w: 1000, h: 700, title: 'registre'}];
        const p = B.plan(items, {out: 'zip', cards: [{type: 'split'}, {type: 'ocr'}]});
        assert.deepEqual(p.rows.map(r => [r.after.name, r.part, r.ops.includes('ocr')]), [['registre-1.png', 0, true], ['registre-2.png', 1, true]]);
        assert.equal(p.rows[0].after.w, 500);
        const v = B.plan([{...items[0], base: true, id: 7}], {out: 'version', cards: [{type: 'split'}]});
        assert.deepEqual(v.rows.map(r => r.mode), ['version', 'new']);
        const o = B.plan([{...items[0], base: true, id: 7}], {out: 'version', cards: [{type: 'ocr'}]});
        assert.deepEqual([o.rows[0].mode, o.rows[0].todo], ['ocr', true], 'seulement lire le texte d’un média de la base : la transcription');
    });
    await t('54 👯 doublons : la 2de image presque pareille est laissée de côté (ou seulement signalée)', () => {
        const ham = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) n += a[i] !== b[i]; return n; };
        const items = [{name: 'a.jpg', kind: 'image', fp: {p: '0000000000', d: '1111111111'}}, {name: 'b.jpg', kind: 'image', fp: {p: '0000000001', d: '1111111111'}}, {name: 'c.jpg', kind: 'image', fp: {p: '1111111111', d: '0000000000'}}];
        assert.deepEqual(B.dupOf(items, ham, 6), [-1, 0, -1]);
        const p = B.plan(items, {out: 'zip', cards: [{type: 'dupes'}]}, {ham});
        assert.deepEqual(p.rows.map(r => r.mode), ['zip', 'skip', 'zip']); assert.match(p.rows[1].notes.join(' '), /double de « a\.jpg »/);
        assert.deepEqual(B.plan(items, {out: 'zip', cards: [{type: 'dupes', p: {action: 'flag'}}]}, {ham}).rows.map(r => r.mode), ['zip', 'zip', 'zip']);
    });
    await t('55 🎧 sons : le rack (souffle, blancs, normaliser, fondus) ; un .ogg reste .ogg (Ogg Opus), un .m4a devient .wav et le dit', () => {
        const E = {FX: {denoise: 1, silences: 1, normalize: 1, fade: 1}, newFx: (type, params) => ({type, params})};
        assert.deepEqual(L4.soundRack({normalize: true, peak: -1, silences: true, silMin: 2, fade: 3, denoise: 40}, E).map(x => x.type), ['denoise', 'silences', 'normalize', 'fade']);
        const p = B.plan([{name: 'cassette.ogg', kind: 'audio'}], {out: 'zip', cards: [{type: 'sound'}]});
        assert.ok(p.rows[0].ops.includes('sound')); assert.equal(p.rows[0].after.ext, 'ogg'); // le moteur du son écrit l'Ogg Opus depuis « encodeOpus »
        const p2 = B.plan([{name: 'cassette.m4a', kind: 'audio'}], {out: 'zip', cards: [{type: 'sound'}]});
        assert.ok(p2.rows[0].ops.includes('sound')); assert.equal(p2.rows[0].after.ext, 'wav'); assert.match(p2.rows[0].notes.join(' '), /WAV à la place/);
    });
    await t('52 📐 redresser (≈ 2°) et niveaux ; 53 la reliure trouvée ; 56 la netteté creuse les bords', () => {
        const W = 400, H = 300, a = 2 * Math.PI / 180, g = new Uint8ClampedArray(W * H).fill(255);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const yy = y + x * Math.tan(a); if (Math.floor(yy) % 20 < 3 && x > 20 && x < 380) g[y * W + x] = 20; }
        const ang = L4.deskewAngle(g, W, H); assert.ok(Math.abs(Math.abs(ang) - 2) <= 0.5, `angle ${ang}`);
        assert.equal(L4.deskewAngle(new Uint8ClampedArray(W * H).fill(255), W, H), 0, 'page blanche : rien');
        const rgba = new Uint8ClampedArray(100 * 4); for (let i = 0; i < 100; i++) rgba.set([60 + i, 60 + i, 60 + i, 255], i * 4);
        const b = L4.levelBounds(rgba); assert.ok(b.lo >= 60 && b.lo <= 62 && b.hi >= 157 && b.hi <= 159, JSON.stringify(b));
        L4.applyLevels(rgba, b); assert.ok(rgba[0] <= 3 && rgba[99 * 4] >= 252);
        const sp = new Uint8ClampedArray(W * H).fill(230); for (let y = 0; y < H; y++) for (let x = 228; x < 234; x++) sp[y * W + x] = 60;
        assert.ok(Math.abs(L4.splitPoint(sp, W, H) - 231) <= 3); assert.equal(L4.splitPoint(new Uint8ClampedArray(W * H).fill(230), W, H), 200);
        const e = new Uint8ClampedArray(20 * 4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 20; x++) e.set(x < 10 ? [80, 80, 80, 255] : [180, 180, 180, 255], (y * 20 + x) * 4);
        L4.sharpen(e, 20, 4, 100, 1); assert.ok(e[(20 + 9) * 4] < 80 && e[(20 + 10) * 4] > 180, `${e[(20 + 9) * 4]} ${e[(20 + 10) * 4]}`);
    });
    await t('index.php (?v=), réglages enregistrés (app.js et api.php), aucune apostrophe droite dans ces commentaires', () => {
        const I = src('index.php');
        for (const f of TOUCHED) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(I.indexOf('heritage-rapports-v4a.js') < I.indexOf('heritage-rapports.js?'), 'v4a avant heritage-rapports.js');
        assert.ok(I.indexOf('app-lot-engine.js') < I.indexOf('app-lot-v4a.js') && I.indexOf('heritage-boards.js?') < I.indexOf('heritage-boards-v4a.js'));
        for (const f of ['assets/js/app.js', 'api.php']) { const line = src(f).split('\n').find(l => l.includes("'genealogie-rapports-v4a'")); assert.ok(line && line.includes("'genealogie-tableaux-v4a'"), f);
            assert.doesNotMatch(line.split('//')[1] || '', /'/, `${f} : pas d’apostrophe droite dans le commentaire`); }
        assert.match(src('lib/boards.php'), /votes/);
    });
    await t('rien vers Internet, pas de confirm() ni prompt(), 📐 atelier de mise en page proposé, l’OCR dit qu’il est livré (rien n’est téléchargé)', () => {
        for (const f of FILES) { const s = src(f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /\b(confirm|prompt)\(/, f); }
        assert.match(src('assets/js/heritage-rapports.js'), /📐 Améliorer dans l’atelier de mise en page/);
        assert.match(src('assets/js/heritage-lot.js'), /Tesseract\) et le français sont livrés avec l’app : rien n’est téléchargé/);
    });
    await t('textes traduits : chaque T(\'…\') / i18n(\'…\') des nouveaux fichiers est dans en.json ; TSV outils-v4a à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of FILES) for (const m of src(f).matchAll(/\b(?:T|i18n)\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v4a.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v4a-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    fs.writeFileSync(path.join(media, 'son.wav'), wav());
    const seedIds = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(1,'Jean','MAZAUD','male','deceased','laboureurs'),(2,'Marie','LACOMBE','female','deceased','Couturiere'),(3,'Pierre','MAZAUD','male','deceased',''),(4,'Anne','DURAND','female','deceased',''),(5,'Louis','VALOMBRE','male','deceased','meunier')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3)");
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Naves','Corrèze','France',45.3133,1.7667),(2,'Naves','','',NULL,NULL),(3,'Lieu-Imaginaire-Valombre','','',NULL,NULL)");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[1,'BIRT','1801',1801,1],[2,'BIRT','1805',1805,2],[3,'CHR','1832',1832,2],[4,'CHR','1838',1838,3]] as $e) { $ins->execute([$e[0],$t($e[1]),$e[2],$e[3],$e[4]]); }
$pdo->exec("INSERT INTO sources(id,title) VALUES(1,'Registre paroissial de Naves')");
$pdo->exec("INSERT INTO labels(id,name) VALUES(1,'À vérifier')"); $pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'person',1),(1,'person',3)");
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Acte','né le 1801-03-12 à Naves'),('person',3,'Acte','baptisé le 1832-05-02')");
$im = imagecreatetruecolor(60, 80); imagefill($im, 0, 0, imagecolorallocate($im, 120, 90, 60)); imagepng($im, MEDIA_DIR . '/jean.png');
$m = []; $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, transcription) VALUES(?, 'image', ?, ?, ?)")->execute(['Portrait de Jean MAZAUD', 'jean.png', 'jean.png', '']); $m['jean'] = (int) $pdo->lastInsertId();
$pdo->exec("UPDATE persons SET portrait_media_id={$m['jean']} WHERE id=1");
$doc = imagecreatetruecolor(400, 300); imagefill($doc, 0, 0, imagecolorallocate($doc, 250, 250, 250)); for ($y = 30; $y < 280; $y += 22) imagefilledrectangle($doc, 30, $y, 370, $y + 4, imagecolorallocate($doc, 30, 30, 30)); imagepng($doc, MEDIA_DIR . '/acte.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, transcription) VALUES(?, 'image', ?, ?, ?)")->execute(['Acte de baptême DURAND', 'acte.png', 'acte.png', 'Déjà lu : Anne']); $m['acte'] = (int) $pdo->lastInsertId();
echo json_encode($m);`));
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`], { encoding: 'utf8' }).stdout || '[]');
    const snapshot = () => JSON.stringify(['SELECT id,first_name,last_name,occupation,reference_number,is_private FROM persons', 'SELECT id,event_type_id,date_text FROM events', 'SELECT id,name,county,country,latitude,longitude FROM places',
        'SELECT label_id,entity_type,entity_id FROM label_links', 'SELECT id,title,body FROM notes', "SELECT source_record_id,entity_type,entity_id FROM source_links"].map(s => q(s + ' ORDER BY 1, 2, 3')));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’app (déjà là, hors v4a) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.rapports && window.LCNDA_EXT?.rapportsV4a && window.LCNDA_EXT?.openBatch && window.LCNDA_LOT_V4A && window.LCNDA_EXT?.boardsV4a && window.LCNDA_EXT?.openBoardById, null, { timeout: 60000 });
        // le lecteur de texte : remplacé par un faux (le vrai est livré avec l’app ; pas lancé ici)
        await page.evaluate(() => { window.__ocrCalls = 0; window.LCNDA_APP.loadOcrEngine = async () => ({ recognize: async () => { window.__ocrCalls++; return { data: { text: 'Baptême de Anne DURAND\nle 2 mai 1838 ' } }; } }); });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(200); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(1000); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };

        /* ── 🧰 les gestes en lot : aperçu, appliquer, ↶ exact ── */
        const steps = {
            fill_field: { field: 'reference_number', value: 'LOT-2026', mode: 'empty' },
            source_attach: { source: 1, page: 'f° 12' },
            geocode: { country: '' },
            occupation_norm: { how: 'dict' },
            event_type: { from_label: 'Baptême', to_label: 'Naissance' },
            notes_regex: { find: '(\\d{4})-(\\d\\d)-(\\d\\d)', replace: '$3/$2/$1', icase: true },
            label_remove: { name: 'À vérifier' },
            mark_private: { value: 1 },
        };
        for (const [op, params] of Object.entries(steps)) {
            await t(`50 🧰 « ${op} » : l’aperçu montre avant → après (des noms, jamais « Personne #… »), appliquer puis ↶ remet tout exactement`, async () => {
                const before = snapshot(), def = { steps: [{ op, params }], who: { mode: 'all' } };
                const pv = await api('rt_batch_preview', { def: JSON.stringify(def) });
                assert.ok(!pv.error, pv.error); assert.ok(pv.rows.length >= 1, `${op} : ${JSON.stringify(pv).slice(0, 300)}`);
                assert.ok(pv.rows.every(r => r.who && !/#\d/.test(r.who)), JSON.stringify(pv.rows.map(r => r.who)));
                assert.equal(snapshot(), before, 'l’aperçu n’écrit rien');
                const r = await post('rt_batch_apply', { def, skip: [] }); assert.ok(r.undo_id && r.count >= 1, JSON.stringify(r));
                const after = snapshot(); assert.notEqual(after, before, 'quelque chose a changé');
                if (op === 'occupation_norm') assert.equal(q('SELECT occupation FROM persons WHERE id=1')[0].occupation, 'laboureur');
                if (op === 'event_type') assert.equal(q("SELECT count(*) n FROM events WHERE event_type_id=(SELECT id FROM event_types WHERE gedcom_tag='CHR' ORDER BY id LIMIT 1)")[0].n, 0);
                if (op === 'notes_regex') assert.match(q('SELECT body FROM notes WHERE entity_id=1')[0].body, /12\/03\/1801/);
                if (op === 'geocode') assert.ok(Math.abs(q('SELECT latitude FROM places WHERE id=2')[0].latitude - 45.3133) < 1e-3, 'le lieu déjà placé de la base sert');
                if (op === 'source_attach') assert.equal(q("SELECT count(*) n FROM source_links WHERE source_record_id=1 AND entity_type='person'")[0].n, 5);
                if (op === 'label_remove') assert.equal(q('SELECT count(*) n FROM label_links')[0].n, 0);
                const u = await post('rt_undo', { id: r.undo_id }); assert.equal(u.kept || 0, 0);
                assert.equal(snapshot(), before, '↶ remet tout');
                await post('rt_redo', { id: r.undo_id }); assert.equal(snapshot(), after, '↷ refait');
                await post('rt_undo', { id: r.undo_id }); assert.equal(snapshot(), before);
            });
        }
        await t('50 🧰 aperçu demandé pendant qu’une autre page enregistre : il attend son tour, jamais « La base est occupée »', async () => {
            const def = { steps: [{ op: 'fill_field', params: steps.fill_field }], who: { mode: 'all' } }, before = snapshot();
            // un enregistrement qui dure : il tient la base une seconde et demie, écrit, puis rend la main
            const busy = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');$p->exec('PRAGMA busy_timeout=20000');$p->exec('BEGIN IMMEDIATE');$p->exec("UPDATE app_settings SET value=value");echo 'tient';flush();usleep(1500000);$p->exec("UPDATE persons SET occupation=occupation");$p->exec('COMMIT');`], { stdio: ['ignore', 'pipe', 'inherit'] });
            const done = new Promise(ok => busy.on('close', ok));
            await new Promise((ok, no) => { busy.stdout.once('data', ok); busy.once('error', no); busy.once('close', () => no(new Error('l’autre enregistrement n’a pas tenu la base'))); });
            const t0 = Date.now(), pv = await api('rt_batch_preview', { def: JSON.stringify(def) }), ms = Date.now() - t0;
            await done;
            assert.ok(!pv.error, pv.error); assert.ok(pv.rows.length >= 1); assert.ok(ms >= 700, `l’aperçu a attendu (${ms} ms)`);
            assert.equal(snapshot(), before, 'l’aperçu n’écrit rien');
        });
        await t('50 🔣 expression : « (a+)+$ » refusée avant de tourner ; une expression mal écrite aussi ; rien n’est écrit', async () => {
            const before = snapshot();
            for (const find of ['(a+)+$', '([a-z]*)*x', '(abc']) { const r = await api('rt_batch_preview', { def: JSON.stringify({ steps: [{ op: 'notes_regex', params: { find, replace: '' } }] }) }); assert.match(r.error || '', /refusée|mal écrite/, find); }
            const r2 = await post('rt_batch_apply', { def: { steps: [{ op: 'notes_regex', params: { find: '(\\w+\\s?)+$', replace: '' } }] }, skip: [] }); assert.ok(r2.error, 'appliquer aussi refuse');
            assert.equal(snapshot(), before);
        });
        await t('50 🧰 à l’écran : le geste « Remplir un champ » réglé, ajouté, aperçu, appliqué, « ↶ Annuler » du message', async () => {
            const before = snapshot();
            await page.evaluate(() => window.LCNDA_EXT.rapports.openBatch({})); await page.waitForSelector('[data-rb-op="fill_field"]', { timeout: 15000 });
            assert.equal(await page.locator('[data-rb-op]').count() >= 16, true, 'les anciens gestes restent, les huit nouveaux s’ajoutent');
            await page.click('[data-rb-op="fill_field"]'); await page.selectOption('[data-rb-p="field"]', 'occupation');
            await page.click('[data-rb-addstep]'); await sleep(200);
            assert.ok(await page.$('.ui-fail, [aria-invalid="true"], .is-invalid') || /Écris ce qu’il faut/.test(await page.textContent('body')), 'valeur vide : refusée');
            await page.fill('[data-rb-p="value"]', 'cultivateur'); await page.click('[data-rb-addstep]'); await sleep(200);
            assert.match(await page.textContent('.rt-chain'), /Métier = « cultivateur » \(si vide\)/);
            await page.click('[data-rb-preview]'); await page.waitForSelector('[data-rb-apply]', { timeout: 15000 });
            const pv = await page.textContent('[data-rb-pv]'); assert.match(pv, /Pierre MAZAUD/); assert.match(pv, /Anne DURAND/); assert.doesNotMatch(pv, /Personne #/);
            await shot('v4a-traitement.png');
            await page.click('[data-rb-apply]'); await page.waitForSelector('[data-rb-done]', { timeout: 15000 });
            assert.equal(q('SELECT occupation FROM persons WHERE id=3')[0].occupation, 'cultivateur'); assert.equal(q('SELECT occupation FROM persons WHERE id=1')[0].occupation, 'laboureurs', 'déjà rempli : laissé');
            assert.ok(await undoClick(/Traitement en lot/), '↶ dans le message'); await page.waitForFunction(() => /Annulé/.test(document.querySelector('[data-rb-pv]')?.textContent || ''), null, { timeout: 10000 });
            assert.equal(snapshot(), before);
            await page.click('[data-rb-op="notes_regex"]'); await page.fill('[data-rb-p="find"]', '(a+)+$'); await page.click('[data-rb-addstep]'); await sleep(200);
            assert.equal(await page.evaluate(() => document.querySelector('[data-rt-batch]')?.closest('section')?.parentElement?._rb?.steps?.length ?? -1) <= 1, true, 'l’expression dangereuse n’est pas ajoutée');
            await clearToasts();
        });

        /* ── 📊 un rapport enregistré : ❓ au lancement, 📈 🖼 🎨, 📐 ── */
        let RID = 0;
        await t('49 ❓ le rapport enregistré demande son critère à l’ouverture ; 46 47 48 dans la feuille', async () => {
            const def = { source: 'persons', columns: ['name', 'occupation', 'birth'], rules: [{ field: 'last_name', value: 'MAZAUD' }], ask: [{ rule: 0, label: 'Quel nom de famille ?' }, { rule: 5, label: 'hors liste' }],
                layout: { title: 'Les métiers', portraits: 'small', chart: { type: 'bar', col: 'occupation', pos: 'top', color: '#2a5db0', title: '<b>Métiers</b>' }, cformat: [{ col: 'occupation', op: 'contains', value: 'labou', bg: '#ffe08a', fg: '#000000', bold: true }, { col: 'x', op: 'evil', bg: 'url(javascript:1)' }] } };
            const s = await post('rt_saved_save', { kind: 'report', name: 'Les métiers', definition: def }); RID = s.id; assert.ok(RID, JSON.stringify(s));
            const back = (await api('rt_saved_get', { id: RID })).definition;
            assert.deepEqual(back.ask, [{ rule: 0, label: 'Quel nom de famille ?' }], 'une question hors liste est retirée');
            assert.equal(back.layout.cformat.length, 1, 'une règle invalide est retirée'); assert.equal(back.layout.chart.type, 'bar');
            await page.evaluate(id => { window.LCNDA_EXT.rapports.openBuilder({ id }); }, RID);
            await page.waitForSelector('dialog[open] .r4-askdlg', { timeout: 15000 });
            assert.match(await page.textContent('dialog[open]:has(.r4-askdlg)'), /Quel nom de famille \?/);
            await page.fill('dialog[open] .r4-askdlg [data-lr="value"]', 'LACOMBE'); await shot('v4a-ask.png');
            await page.locator('dialog[open]:has(.r4-askdlg) button[type=submit]').first().click();
            await page.waitForSelector('[data-rt-sheet] .rt-doc', { timeout: 15000 }); await sleep(600);
            const sheet = await page.textContent('[data-rt-sheet]'); assert.match(sheet, /Marie LACOMBE/); assert.doesNotMatch(sheet, /Jean MAZAUD/, 'le critère répondu au lancement sert');
            // revenir au critère d'origine pour voir le portrait de Jean et la case colorée
            await page.evaluate(id => { window.LCNDA_EXT.rapports.openBuilder({ id }); }, RID); await page.waitForSelector('dialog[open] .r4-askdlg', { timeout: 15000 });
            await page.locator('dialog[open]:has(.r4-askdlg) button[type=submit]').first().click(); await page.waitForSelector('[data-rt-sheet] .rt-doc', { timeout: 15000 }); await sleep(600);
            assert.ok(await page.$('[data-rt-sheet] figure.rt-chart svg rect'), '📈 graphique dessiné'); assert.doesNotMatch(await page.innerHTML('[data-rt-sheet] figure.rt-chart'), /<b>/);
            assert.ok(await page.$('[data-rt-sheet] img.rt-ph[src*="media/"]'), '🖼 portrait de Jean');
            assert.ok(await page.$('[data-rt-sheet] td[style*="background:#ffe08a"]'), '🎨 case colorée');
            assert.ok(await page.$('[data-r4-side] [data-r4="chart.type"]') && await page.$('[data-r4-side] [data-r4-color="chart.color"] input'), 'étape 6 avec une vraie pastille de couleur');
            assert.ok(await page.$('[data-r4-ask="0"]:checked'));
        });
        await t('46 48 l’étape 6 : changer de graphique, ajouter une règle de couleur ; réglages gardés dans genealogie-rapports-v4a', async () => {
            await page.selectOption('[data-r4="chart.type"]', 'pie'); await sleep(500);
            assert.ok(await page.$('[data-rt-sheet] figure.rt-chart svg path, [data-rt-sheet] figure.rt-chart svg circle'), 'camembert');
            const n0 = await page.locator('.r4-cf').count(); await page.click('[data-r4-cfadd]'); await sleep(400); assert.equal(await page.locator('.r4-cf').count(), n0 + 1);
            assert.ok(await page.$(`.r4-cf[data-r4-cf="${n0}"] [data-r4-color="cf.${n0}.bg"] input`), 'pastille de fond');
            await page.click(`.r4-cf[data-r4-cf="${n0}"] [data-r4-cfdel]`); await sleep(300); assert.equal(await page.locator('.r4-cf').count(), n0);
            const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-rapports-v4a') || '{}')); assert.equal(pref.chartType, 'pie');
        });
        await t('📐 Améliorer dans l’atelier de mise en page : titre, graphique (image SVG) et lignes en blocs', async () => {
            await page.evaluate(() => { window.__lay = null; window.LCNDA_EXT.layoutKit.openEditor = async o => { window.__lay = o; }; });
            await page.click('[data-rt-export]'); await page.locator('.ui-actmenu button').filter({ hasText: 'Améliorer dans l’atelier' }).first().click();
            await page.waitForFunction(() => window.__lay, null, { timeout: 10000 });
            const d = await page.evaluate(() => { const items = window.__lay.doc.pages.flatMap(p => p.items); return { n: window.__lay.doc.pages.length, title: window.__lay.doc.title, svg: items.some(i => /^data:image\/svg\+xml;base64,/.test(i.src || '')), text: JSON.stringify(window.__lay.doc).includes('Jean MAZAUD') }; });
            assert.ok(d.n >= 1 && d.svg && d.text && /métiers/i.test(d.title), JSON.stringify(d));
            await clearToasts();
        });

        /* ── ⚙️ les traitements par lot de fichiers ── */
        const L = 'dialog.h-lot[open]';
        const ready = () => page.waitForFunction(() => { const d = document.querySelector('dialog.h-lot[open]'); return d && d._lot.files.length && d._lot.files.every(f => f.ready); }, null, { timeout: 30000 }).then(() => sleep(250));
        const setRecipe = r => page.evaluate(r0 => { const d = document.querySelector('dialog.h-lot[open]'); const R = window.LCNDA_BATCH.cleanRecipe(r0); d._lot.recipe.cards = R.cards; d._lot.recipe.out = R.out; }, r);
        const closeLot = () => page.evaluate(() => document.querySelectorAll('dialog.h-lot, dialog[open]').forEach(d => { d.close?.(); if (d.classList.contains('h-lot')) d.remove(); }));
        const zipNames = () => page.evaluate(async () => { const b = new Uint8Array(await document.querySelector('dialog.h-lot[open]')._lastZip.arrayBuffer()), out = [];
            for (let i = 0; i < b.length - 46; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { const n = b[i + 28] | (b[i + 29] << 8); out.push(new TextDecoder().decode(b.slice(i + 46, i + 46 + n))); }
            return out; });
        const runZip = async () => { await page.evaluate(() => { delete document.querySelector('dialog.h-lot[open]').dataset.lotDone; });
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.evaluate(() => document.querySelector('dialog.h-lot[open]')._lot.run())]);
            await page.waitForFunction(() => document.querySelector('dialog.h-lot[open]')?.dataset.lotDone && !document.querySelector('dialog.h-lot.is-running'), null, { timeout: 60000 }); return dl; };
        await t('53 📖 + 52 📐 + 56 🔪 + 51 🔤 une double page penchée : deux pages, leurs .txt (lecteur local), dans le ZIP', async () => {
            await closeLot(); await page.evaluate(async () => {
                const c = document.createElement('canvas'); c.width = 800; c.height = 500; const x = c.getContext('2d'); x.fillStyle = '#e8e2d0'; x.fillRect(0, 0, 800, 500);
                x.save(); x.translate(400, 250); x.rotate(1.5 * Math.PI / 180); x.translate(-400, -250); x.fillStyle = '#333';
                for (let y = 40; y < 460; y += 24) { x.fillRect(40, y, 320, 4); x.fillRect(440, y, 320, 4); } x.restore(); x.fillStyle = '#555'; x.fillRect(396, 0, 8, 500);
                const f = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'registre VALOMBRE.png', { type: 'image/png' });
                window.LCNDA_EXT.openBatch({ files: [f] });
            });
            await page.waitForSelector(L); await ready();
            await setRecipe({ out: 'zip', cards: [{ type: 'split' }, { type: 'autofix' }, { type: 'sharpen' }, { type: 'ocr' }] });
            const n0 = await page.evaluate(() => window.__ocrCalls);
            await runZip();
            assert.equal(await page.getAttribute(L, 'data-lot-bad'), '0', await page.textContent(`${L} [data-lot-plan]`));
            const names = (await zipNames()).sort(); assert.deepEqual(names, ['registre VALOMBRE-1.png', 'registre VALOMBRE-1.txt', 'registre VALOMBRE-2.png', 'registre VALOMBRE-2.txt']);
            assert.equal(await page.evaluate(() => window.__ocrCalls) - n0, 2, 'une lecture par page');
            await closeLot();
        });
        await t('54 👯 deux fois la même image : la seconde laissée de côté, dite « double de … »', async () => {
            await closeLot(); await page.evaluate(async () => {
                const mk = async (name, col) => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 300, 200); x.fillStyle = '#fff'; x.fillRect(40, 40, 120, 60); x.fillStyle = '#000'; x.fillRect(200, 120, 60, 60); return new File([await new Promise(r => c.toBlob(r, 'image/png'))], name, { type: 'image/png' }); };
                const a = await mk('mariage DURAND.png', '#8a6'), b = await mk('mariage DURAND (copie).png', '#8a6');
                const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); for (let i = 0; i < 300; i += 20) { x.fillStyle = i % 40 ? '#123' : '#fe9'; x.fillRect(i, 0, 20, 200); }
                const d = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'rayures.png', { type: 'image/png' });
                window.LCNDA_EXT.openBatch({ files: [a, b, d] });
            });
            await page.waitForSelector(L); await ready(); await page.waitForFunction(() => document.querySelector('dialog.h-lot[open]')._lot.files.every(f => f.fp), null, { timeout: 15000 });
            await setRecipe({ out: 'zip', cards: [{ type: 'dupes' }] });
            await runZip();
            const names = await zipNames(); assert.equal(names.length, 2, JSON.stringify(names)); assert.ok(!names.some(n => /copie/.test(n)));
            assert.match(await page.textContent(L), /double de « mariage DURAND\.png »|mariage DURAND \(copie\)/);
            await closeLot();
        });
        await t('55 🎧 un son du lot : normalisé et fondu, rendu en .wav dans le ZIP', async () => {
            await closeLot(); await page.evaluate(async () => { const b = await (await fetch('media/son.wav')).blob(); window.LCNDA_EXT.openBatch({ files: [new File([b], 'cassette MAZAUD.wav', { type: 'audio/wav' })] }); });
            await page.waitForSelector(L); await ready();
            await setRecipe({ out: 'zip', cards: [{ type: 'sound', p: { normalize: true, peak: -1, fade: 1 } }] });
            await runZip();
            assert.equal(await page.getAttribute(L, 'data-lot-bad'), '0', await page.textContent(L));
            assert.deepEqual(await zipNames(), ['cassette MAZAUD.wav']);
            await closeLot();
        });
        await t('51 🔤 lire le texte d’un média de la base : ajouté à sa transcription ; « ↶ Annuler » le retire', async () => {
            const before = q(`SELECT transcription FROM media WHERE id=${seedIds.acte}`)[0].transcription;
            await closeLot(); await page.evaluate(id => window.LCNDA_EXT.openBatch({ items: [id] }), seedIds.acte);
            await page.waitForSelector(L); await ready();
            await setRecipe({ out: 'version', cards: [{ type: 'ocr' }] });
            await page.evaluate(() => document.querySelector('dialog.h-lot[open]')._lot.run());
            await page.waitForFunction(() => document.querySelector('dialog.h-lot[open]')?.dataset.lotDone && !document.querySelector('dialog.h-lot.is-running'), null, { timeout: 60000 });
            const tr = q(`SELECT transcription FROM media WHERE id=${seedIds.acte}`)[0].transcription;
            assert.match(tr, /^Déjà lu : Anne\n\n— Texte lu par l’OCR \(à relire\) —\nBaptême de Anne DURAND/);
            assert.equal(q(`SELECT count(*) n FROM media_versions WHERE media_id=${seedIds.acte}`)[0].n, 0, 'aucune nouvelle version pour une simple lecture');
            assert.ok(await undoClick(/traité/), '↶ dans le message');
            await page.waitForFunction(() => /Annulé/.test(document.body.textContent), null, { timeout: 15000 }).catch(() => {});
            assert.equal(q(`SELECT transcription FROM media WHERE id=${seedIds.acte}`)[0].transcription, before, '↶ : la transcription comme avant');
            await closeLot(); await clearToasts();
        });
        await t('⚙️ les cartes v4a dans le menu « ＋ » et leurs réglages (l’OCR dit qu’il est livré avec l’app)', async () => {
            await closeLot(); await page.evaluate(() => window.LCNDA_EXT.openBatch({})); await page.waitForSelector(L);
            await page.evaluate(() => { document.querySelector('dialog.h-lot[open]')._lot.recipe.cards.length = 0; });
            for (const lab of ['Repérer les doublons', 'Redresser et niveaux', 'Couper les doubles pages', 'Netteté', 'Lire le texte (OCR)', 'Arranger les sons']) { await page.click(`${L} [data-lot-add]`); await page.locator('.ui-actmenu button').filter({ hasText: lab }).first().click(); await sleep(150); }
            assert.deepEqual(await page.$$eval(`${L} .h-lot-card`, l => l.map(c => c.dataset.type)).then(x => x.sort()), ['autofix', 'dupes', 'ocr', 'sharpen', 'sound', 'split']);
            assert.match(await page.textContent(`${L} .h-lot-card[data-type="ocr"]`), /Tesseract.*rien n’est téléchargé/);
            await shot('v4a-lot.png');
        });
        await t('390 px clair et sombre : la fenêtre du lot ne déborde pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) { await setTheme(th); await sleep(200); const o = await page.$eval(L, d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${th} ${JSON.stringify(o)}`); await shot(`v4a-lot-390-${th}.png`); }
            await closeLot(); await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });

        /* ── 🧩 les tableaux ── */
        const bid = Number((await post('save_board', { title: 'Famille MAZAUD', data: { items: [
            { id: 'pj', type: 'person', person_id: 1, x: 0, y: 0, w: 220, h: 90, z: 1 }, { id: 'pm', type: 'person', person_id: 2, x: 600, y: 300, w: 220, h: 90, z: 2 },
            { id: 'pp', type: 'person', person_id: 3, x: 300, y: 600, w: 220, h: 90, z: 3 }, { id: 'n1', type: 'note', x: 900, y: 0, w: 200, h: 120, z: 4, text: 'Acte LACOMBE à chercher' },
            { id: 'cols', type: 'columns', cols: ['À chercher', 'En cours', 'Trouvé'], x: 0, y: 900, w: 780, h: 480, z: 0 }] } })).id);
        const cur = () => page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.boardsInternals.current.v4a.items)));
        const C = fn => page.evaluate(`(async () => { const c = window.LCNDA_EXT.boardsInternals.current, V = window.LCNDA_EXT.boardsV4a; return (${fn})(c, V); })()`);
        const saved = async () => { await sleep(1500); return (await api('board', { id: bid })).board?.data?.items || (await api('board', { id: bid })).data?.items || []; };
        await t('🧩 le tableau s’ouvre avec le bouton « 🪄 Organiser ▾ » et son menu', async () => {
            await page.evaluate(id => window.LCNDA_EXT.openBoardById(id), bid); await page.waitForSelector('.h-board-stage', { timeout: 20000 });
            await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, { timeout: 20000 }); await sleep(800);
            await page.click('[data-bv4-menu]'); await page.waitForSelector('.ui-actmenu');
            const labels = await page.$$eval('.ui-actmenu button', l => l.map(b => b.textContent)); for (const rx of [/Relier les fiches/, /Ranger automatiquement/, /Vue Kanban/, /Résultats des votes/, /Copier le lien de ce tableau/]) assert.ok(labels.some(x => rx.test(x)), String(rx));
            await page.keyboard.press('Escape'); await sleep(200);
        });
        await t('57 🔗 traits de famille : 2 parents → enfant, 1 couple ; pas de double ; ↶ les retire', async () => {
            await page.waitForFunction(() => document.querySelectorAll('.h-bi-pinfo strong').length >= 3, null, { timeout: 10000 });
            const n = await C('(c, V) => V.linkKin(c, {})'); assert.equal(n, 3);
            const lines = (await cur()).filter(i => i.type === 'line'); const pairs = lines.map(l => [l.from, l.to].join('>')).sort();
            assert.deepEqual(pairs, ['pj>pm', 'pj>pp', 'pm>pp']);
            assert.ok(lines.some(l => l.color === '#c2185b' && l.dash === 'dash'), 'couple en tirets'); assert.equal(lines.filter(l => l.path === 'elbow').length, 2);
            assert.equal(await C('(c, V) => V.linkKin(c, {})'), 0, 'déjà relié : rien de plus');
            assert.equal((await saved()).filter(i => i.type === 'line').length, 3, 'enregistré');
            assert.ok(await undoClick(/traits de famille/)); assert.equal((await cur()).filter(i => i.type === 'line').length, 0);
            await clearToasts();
        });
        await t('57 la fenêtre « Relier » : vraies pastilles de couleur', async () => {
            await C('(c, V) => { V.kinDialog(c); }'); await page.waitForSelector('dialog[open] [data-bv4-color="parentColor"] input', { timeout: 5000, state: 'attached' });
            const dlg = await page.evaluate(() => document.querySelector('dialog[open]:has([data-bv4-color])')?.textContent || ''); await page.evaluate(() => document.querySelector('dialog[open]:has([data-bv4-color])')?.close());
            assert.match(dlg, /Couleur des couples/); assert.ok(await page.evaluate(() => !!window.LCNDA_UI?.colorField));
        });
        await t('58 🧮 ranger : par génération (parents au-dessus de l’enfant), en grille ; ↶ remet les places', async () => {
            const pos0 = (await cur()).map(i => [i.id, i.x, i.y]);
            await C('(c, V) => V.arrange(c, "gen", 30)'); let it = await cur(); const y = id => it.find(i => i.id === id).y;
            assert.ok(y('pj') === y('pm') && y('pp') > y('pj'), JSON.stringify(it.map(i => [i.id, i.y])));
            assert.deepEqual(it.find(i => i.id === 'cols').x, 0, 'les colonnes ne bougent pas');
            assert.ok(await undoClick(/rangés/)); assert.deepEqual((await cur()).map(i => [i.id, i.x, i.y]), pos0);
            await C('(c, V) => V.arrange(c, "grid", 20)'); it = await cur(); assert.ok(new Set(it.filter(i => i.type !== 'columns').map(i => `${i.x},${i.y}`)).size === 4, 'aucun élément l’un sur l’autre');
            assert.ok(await undoClick(/rangés/)); assert.deepEqual((await cur()).map(i => [i.id, i.x, i.y]), pos0);
            await clearToasts();
        });
        await t('59 🗂 vue Kanban : les colonnes en listes, une carte passe → et ↶ la remet', async () => {
            await C('(c, V) => V.openKanban(c)'); await page.waitForSelector('.bv4-kanban .bv4-kb-cols');
            assert.deepEqual(await page.$$eval('.bv4-kanban .bv4-kb-col h4', l => l.map(h => h.firstChild.textContent.trim())), ['À chercher', 'En cours', 'Trouvé']);
            assert.match(await page.textContent('.bv4-kanban .bv4-kb-loose'), /Pas encore dans une colonne : 4/);
            await page.click('.bv4-kanban .bv4-kb-loose summary');
            assert.doesNotMatch(await page.textContent('.bv4-kanban'), /#\d|person_id/, 'des noms, jamais des numéros');
            await page.waitForFunction(() => /Jean MAZAUD/.test(document.querySelector('.bv4-kanban')?.textContent || ''), null, { timeout: 5000 });
            await page.locator('.bv4-kanban [data-bv4-id="n1"] [data-bv4-kbmove="0"]').click(); await sleep(300);
            assert.match(await page.textContent('.bv4-kanban [data-bv4-col="0"]'), /Acte LACOMBE à chercher/);
            await page.locator('.bv4-kanban [data-bv4-id="n1"] [data-bv4-kbmove="1"]').click(); await sleep(300);
            assert.match(await page.textContent('.bv4-kanban [data-bv4-col="1"]'), /Acte LACOMBE/); assert.doesNotMatch(await page.textContent('.bv4-kanban [data-bv4-col="0"]'), /Acte LACOMBE/);
            await shot('v4a-kanban.png');
            assert.ok(await undoClick(/En cours/)); assert.match(await page.textContent('.bv4-kanban [data-bv4-col="0"]'), /Acte LACOMBE/);
            await page.click('.bv4-kanban [data-bv4-kbclose]'); assert.equal(await page.$('.bv4-kanban'), null); await clearToasts();
        });
        await t('60 👍 votes : deux votes sur la note, une pastille, enregistrés ; résultats ; ↶ retire', async () => {
            await C('(c, V) => { V.vote(c, ["n1"], 1); V.vote(c, ["n1"], 1); V.vote(c, ["pj"], 1); }');
            assert.equal((await cur()).find(i => i.id === 'n1').votes, 2); assert.match(await page.textContent('[data-bi="n1"] .bv4-vote'), /2/);
            assert.equal((await saved()).find(i => i.id === 'n1')?.votes, 2, 'le serveur garde les votes');
            await C('(c, V) => { V.votesDialog(c); }'); await page.waitForSelector('dialog[open] .bv4-votes');
            const txt = await page.textContent('dialog[open] .bv4-votes'); assert.ok(txt.indexOf('Acte LACOMBE') < txt.indexOf('Jean MAZAUD'), txt); assert.doesNotMatch(txt, /#\d/);
            await page.evaluate(() => document.querySelector('dialog[open]:has(.bv4-votes)')?.close());
            assert.ok(await undoClick(/Vote ajouté/)); assert.ok(!(await cur()).find(i => i.id === 'pj').votes);
            await clearToasts();
        });
        await t('61 🔗 lien vers un élément : #enquetes/tableaux/<id>/<élément> rouvre le tableau et choisit l’élément', async () => {
            const url = await C('(c, V) => V.linkOf(c.id, "n1")'); assert.equal(url, `${base}#enquetes/tableaux/${bid}/n1`);
            await page.evaluate(() => window.LCNDA_APP.setModule?.('listes')); await sleep(600);
            await page.evaluate(u => { location.hash = u.split('#')[1]; }, url);
            await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, { timeout: 20000 });
            await page.waitForFunction(() => window.LCNDA_EXT.boardsInternals.current.v4a.sel().join() === 'n1', null, { timeout: 10000 });
            assert.equal(await C('(c, V) => V.follow("#enquetes/tableaux/abc")'), false, 'une adresse inventée est ignorée');
        });
        await t('🔒 consultation (kiosque) : rien ne change, le menu ne propose que la lecture', async () => {
            const before = JSON.stringify(await cur());
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            assert.equal(await C('(c, V) => V.linkKin(c, {})'), 0); assert.equal(await C('(c, V) => V.arrange(c, "grid", 20)'), 0); await C('(c, V) => V.vote(c, ["n1"], 1)');
            assert.equal(JSON.stringify(await cur()), before);
            await page.click('[data-bv4-menu]'); await page.waitForSelector('.ui-actmenu'); const labels = await page.$$eval('.ui-actmenu button', l => l.map(b => b.textContent).join('|'));
            assert.doesNotMatch(labels, /Relier|Ranger|Voter pour/); await page.keyboard.press('Escape');
            await page.evaluate(() => document.body.classList.remove('is-kiosk')); await clearToasts();
        });
        await t('390 px clair et sombre : la vue Kanban et le tableau ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) {
                await setTheme(th); await C('(c, V) => V.openKanban(c)'); await page.waitForSelector('.bv4-kanban'); await sleep(200);
                const o = await page.$eval('.bv4-kanban', d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${th} ${JSON.stringify(o)}`);
                await noOverflow(`tableau ${th}`); await shot(`v4a-kanban-390-${th}.png`); await page.click('.bv4-kanban [data-bv4-kbclose]');
            }
            await page.evaluate(id => { window.LCNDA_EXT.rapports.openBuilder({ id }); }, RID); await page.waitForSelector('dialog[open] .r4-askdlg', { timeout: 15000 });
            const o = await page.$eval('dialog[open]:has(.r4-askdlg)', d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `question ${JSON.stringify(o)}`);
            await page.locator('dialog[open]:has(.r4-askdlg) button[type=submit]').first().click(); await page.waitForSelector('[data-rt-sheet] .rt-doc', { timeout: 15000 }); await sleep(500);
            await noOverflow('rapport sombre'); await shot('v4a-rapport-390-dark.png');
            await page.evaluate(() => window.LCNDA_EXT.rapports.openBatch({})); await page.waitForSelector('[data-rb-op="notes_regex"]'); await page.click('[data-rb-op="notes_regex"]'); await sleep(200); await noOverflow('traitements sombre');
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} outils v4a (rapports, traitements par lot, tableaux) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
