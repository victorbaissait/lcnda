'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v4b :   node tests/test-outils-v4b.js     (SHOTS=dossier pour garder des captures)
 *  🎉 Cousinade, onglet « 🗂 Organisation » (heritage-cousinade-v4b.js, lib/cousinade_v4b.php) : 98 budget, 99 programme, 100 tâches,
 *     101 sondage de date, 102 covoiturage et hébergement, 103 carte des invités (hors ligne), 104 souvenirs, 105 livret.
 *  📜 Atelier de transcription (heritage-transcribe-v4b.js, lib/transcription_v4b.php) : 106 import ALTO / PAGE (parseur sûr),
 *     107 déplacer toutes les lignes, 109 commentaires, 110 relecture à plusieurs, 111 registre entier.
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Serveur : XML piégé (XXE, DOCTYPE, milliard de rires) refusé ; mode consultation : rien ne s'écrit, pas d'adresses.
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
const CV = require('../assets/js/heritage-cousinade-v4b.js');
const TX = require('../assets/js/heritage-transcribe-v4b.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-cousinade-v4b.js', 'assets/js/heritage-transcribe-v4b.js'];
const TOUCHED = [...FILES, 'assets/js/heritage-cousinade.js', 'assets/css/outils-v4b.css', 'assets/js/app.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ALTO = `<?xml version="1.0" encoding="UTF-8"?>
<alto xmlns="http://www.loc.gov/standards/alto/ns-v4#"><Layout><Page WIDTH="1200" HEIGHT="600"><PrintSpace><TextBlock>
<TextLine HPOS="100" VPOS="40" WIDTH="800" HEIGHT="60"><String CONTENT="Jean"/><SP/><String CONTENT="MAZAUD"/><String CONTENT="laboureur"/></TextLine>
<TextLine HPOS="100" VPOS="140" WIDTH="700" HEIGHT="60"><String CONTENT="fils"/><SP/><String CONTENT="de"/><SP/><String CONTENT="Pierre"/></TextLine>
</TextBlock></PrintSpace></Page></Layout></alto>`;
const PAGE = `<?xml version="1.0" encoding="UTF-8"?>
<PcGts xmlns="http://schema.primaresearch.org/PAGE/gts/pagecontent/2019-07-15"><Page imageFilename="acte.png" imageWidth="600" imageHeight="300"><TextRegion id="r1">
<TextLine id="l1"><Coords points="20,30 310,30 310,60 20,60"/><TextEquiv><Unicode>Marie LACOMBE</Unicode></TextEquiv></TextLine></TextRegion></Page></PcGts>`;
const XXE = `<?xml version="1.0"?>\n<!DOCTYPE alto [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>\n<alto><Layout><Page WIDTH="10" HEIGHT="10"><TextLine HPOS="1" VPOS="1" WIDTH="5" HEIGHT="5"><String CONTENT="&xxe;"/></TextLine></Page></Layout></alto>`;
const LAUGHS = `<?xml version="1.0"?><!  DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;&lol;">]><alto>&lol2;</alto>`;

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('98 💶 budget : dépenses, recettes, reste à partager, part arrondie au centime supérieur ; foyers et personnes qui viennent', () => {
        const B = CV.budget([{data: {dir: 'out', amount: '300', cat: 'Salle'}}, {data: {dir: 'out', amount: '600,50', cat: 'Repas'}}, {data: {dir: 'in', amount: 100}}, {data: {dir: 'out', amount: -50}}], 3);
        assert.deepEqual([B.inc, B.out, B.rest, B.units, B.share], [100, 900.5, 800.5, 3, 266.84]);
        assert.deepEqual(B.byCat[0], ['Repas', 600.5]);
        assert.equal(CV.budget([{data: {dir: 'in', amount: 10}}], 2).share, 0, 'rien à partager');
        const g = [{id: 1, invited: true, answer: 'yes', foyer: 'A', people_count: 2}, {id: 2, invited: true, answer: 'yes', foyer: 'A'}, {id: 3, invited: true, answer: 'no', foyer: 'B'}, {id: 4, invited: false, answer: 'yes'}];
        assert.deepEqual(CV.comingUnits(g), {foyers: 1, persons: 3, answered: true});
        assert.equal(CV.comingUnits([{id: 1, invited: true, answer: ''}, {id: 2, invited: true, answer: ''}]).answered, false);
        assert.match(CV.money(1234.5), /1\s?234,50 €/);
    });
    await t('99 🕘 programme dans l’ordre (jour, heure, sans heure à la fin) ; 101 🗳 sondage (oui 2, peut-être 1) ; 102 🚗 places', () => {
        const P = CV.progSort([{id: 1, position: 0, data: {time: '', title: 'c'}}, {id: 2, position: 1, data: {time: '14:00', title: 'b'}}, {id: 3, position: 2, data: {time: '09:00', title: 'a', day: 2}}, {id: 4, position: 3, data: {time: '10:00', title: 'z'}}]);
        assert.deepEqual(P.map(x => x.data.title), ['z', 'b', 'c', 'a']);
        const T = CV.pollTally([{id: 1, data: {label: '14 août', votes: {A: 'y', B: 'm', X: 'y'}}}, {id: 2, data: {label: '21 août', votes: {A: 'y', B: 'y'}}}], ['A', 'B']);
        assert.deepEqual(T.map(r => [r.y, r.m, r.n, r.score, r.best]), [[1, 1, 0, 3, false], [2, 0, 0, 4, true]], 'un foyer qui n’existe plus ne compte pas');
        assert.deepEqual(['', 'y', 'm', 'n'].map(CV.nextVote), ['y', 'm', 'n', '']);
        const R = CV.rideStats([{data: {driver: 1, seats: 2, passengers: [2, 3, 5]}}], [{data: {host: 4, beds: 3, guests: [2]}}], [{id: 1, invited: true, answer: 'yes'}, {id: 2, invited: true, answer: 'yes'}, {id: 6, invited: true, answer: 'yes'}]);
        assert.deepEqual([R.seats, R.taken, R.free, R.over, R.beds, R.freeBeds, R.noRide, R.notHoused], [2, 3, 0, 1, 3, 2, [6], [1, 6]]);
    });
    await t('103 🗺 carte : projection aller-retour, zoom qui fait tout tenir, distance, villes réunies', () => {
        const p = CV.project(45.27, 1.77, 9), u = CV.unproject(p.x, p.y, 9);
        assert.ok(Math.abs(u.lat - 45.27) < 1e-6 && Math.abs(u.lon - 1.77) < 1e-6);
        const v = CV.fitView([{lat: 45.27, lon: 1.77}, {lat: 45.16, lon: 1.53}], 600, 360); assert.ok(v.z >= 8 && v.z <= 12, JSON.stringify(v));
        assert.equal(CV.fitView([], 600, 360).z, 5, 'sans point : la France');
        assert.ok(Math.abs(CV.km({lat: 45.27, lon: 1.77}, {lat: 45.16, lon: 1.53}) - 22) < 3);
        assert.deepEqual(CV.groupPoints([{guest_id: 1, lat: 1, lon: 1, city: 'TULLE'}, {guest_id: 2, lat: 1, lon: 1, city: 'TULLE'}, {guest_id: 3, lat: 2, lon: 2, city: 'BRIVE'}]).map(g => [g.city, g.ids.length]), [['TULLE', 2], ['BRIVE', 1]]);
        assert.equal(CV.DEFAULT_QUESTIONS.length, 5);
    });
    await t('106 🧾 XML refusé avant lecture (DOCTYPE, ENTITY même avec des espaces, vide, trop gros) ; lignes → texte et boîtes à la taille de l’image', () => {
        assert.match(TX.xmlRefusal(XXE), /DOCTYPE/); assert.match(TX.xmlRefusal(LAUGHS), /DOCTYPE/); assert.match(TX.xmlRefusal('<!ENTITY a "b">'), /ENTITY/);
        assert.match(TX.xmlRefusal(''), /vide/); assert.match(TX.xmlRefusal('x'.repeat(TX.XML_MAX + 1)), /trop gros/); assert.equal(TX.xmlRefusal(ALTO), '');
        const plan = TX.importPlan({w: 1200, h: 600, lines: [{text: 'Jean MAZAUD', box: {x: 100, y: 40, w: 800, h: 60}}, {text: 'sans boîte', box: null}]}, {base: 10, img: {w: 600, h: 300}});
        assert.equal(plan.text, 'Jean MAZAUD\nsans boîte'); assert.equal(plan.zones.length, 1);
        assert.deepEqual(['x', 'y', 'w', 'h', 's', 'e'].map(k => plan.zones[0][k]), [50, 20, 400, 30, 10, 21]);
        assert.equal(TX.importPlan({lines: [{text: 'a', box: {x: 1, y: 1, w: 9, h: 9}}]}, {boxes: false}).zones.length, 0);
    });
    await t('107 ▤ déplacer et étirer toutes les boîtes ; 109 💬 un commentaire suit son passage ; 111 📚 état des vues, prochaine vue', () => {
        const B = TX.shiftBoxes([{id: 'a', x: 10, y: 10, w: 100, h: 20}, {id: 'b', x: 10, y: 50, w: 80, h: 20}], {dx: 5, dy: -5, kx: 200, ky: 100});
        assert.deepEqual(B.map(b => [b.x, b.y, b.w, b.h]), [[15, 5, 200, 20], [15, 45, 160, 20]]);
        assert.deepEqual(TX.anchor('Jean MAZAUD laboureur', {s: 5, e: 11, quote: 'MAZAUD'}), {s: 5, e: 11, moved: false, lost: false});
        assert.deepEqual(TX.anchor('Le 3 mai, Jean MAZAUD laboureur', {s: 5, e: 11, quote: 'MAZAUD'}), {s: 15, e: 21, moved: true, lost: false});
        assert.equal(TX.anchor('autre', {s: 0, e: 3, quote: 'MAZAUD'}).lost, true);
        assert.deepEqual([{acts: []}, {acts: [{status: 'todo'}]}, {acts: [{status: 'doing'}]}, {acts: [{status: 'done'}]}, {acts: [{status: 'done', review: 'done'}]}].map(TX.viewState), ['', 'todo', 'doing', 'checked', 'checked']);
        const V = [{view: 1, media_id: 1, acts: [{status: 'doing'}]}, {view: 2, media_id: 0, acts: []}, {view: 3, media_id: 3, acts: []}];
        assert.equal(TX.nextTodo(V, 1).view, 3, 'une vue sans image est sautée'); assert.equal(TX.nextTodo([V[0]], 1), null);
    });
    await t('index.php (?v=), réglages enregistrés (app.js et api.php), ↶ des tables, aucune apostrophe droite dans ces commentaires', () => {
        const I = src('index.php');
        for (const f of TOUCHED) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(I.indexOf('heritage-cousinade.js?') < I.indexOf('heritage-cousinade-v4b.js') && I.indexOf('heritage-transcribe.js?') < I.indexOf('heritage-transcribe-v4b.js'));
        for (const f of ['assets/js/app.js', 'api.php']) { const line = src(f).split('\n').find(l => l.includes("'genealogie-cousinade-v4b'")); assert.ok(line && line.includes("'genealogie-transcription-v4b'"), f);
            assert.doesNotMatch(line.split('//')[1] || '', /'/, `${f} : pas d’apostrophe droite dans le commentaire`); }
        assert.match(src('lib/projets_annuler.php'), /'cousinade_plan', 'act_tx_comments'/);
        assert.doesNotMatch(src('lib/transcription_v4b.php').split('\n').filter(l => !/^\s*(\*|\/\/)/.test(l)).join('\n'), /LIBXML_NOENT|LIBXML_DTDLOAD/, 'jamais dans le code');
    });
    await t('rien vers Internet (ni Overpass, ni serveur de tuiles), pas de confirm() ni prompt(), 📐 atelier de mise en page proposé, 🔒 coordonnées signalées', () => {
        for (const f of [...FILES, 'lib/cousinade_v4b.php', 'lib/transcription_v4b.php']) { const s = src(f).split('\n').filter(l => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n'); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:|overpass|tile\.openstreetmap|curl_init|file_get_contents\(\s*['"]https?:/i, f); assert.doesNotMatch(s, /\b(confirm|prompt)\(/, f); }
        assert.match(src(FILES[0]), /📐 \$\{esc\(i18n\('Améliorer dans l’atelier de mise en page'\)\)\}/);
        assert.match(src(FILES[0]), /PRIV = '🔒/);
    });
    await t('textes traduits : chaque i18n(\'…\') des nouveaux fichiers est dans en.json ; TSV outils-v4b à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of FILES) for (const m of src(f).matchAll(/\bi18n\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v4b.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
    });

    /* ═════════ 2. serveur et navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v4b-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Paul','MAZAUD','male','living'),(2,'Claire','LACOMBE','female','living'),(3,'Luc','DURAND','male','living'),(4,'Emma','VALOMBRE','female','living'),(5,'Jean','MAZAUD','male','deceased')");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Tulle','France',45.2667,1.7667),(2,'Brive','France',45.1586,1.5321),(3,'Naves','France',45.3133,1.7667)");
cousinade_schema($pdo);
$pdo->exec("INSERT INTO cousinades(id,title,ancestor_id,date_text,place_id,place_text) VALUES(1,'Cousinade MAZAUD',5,'',3,'Naves')");
$pdo->exec("INSERT INTO cousinade_guests(id,cousinade_id,person_id,first_name,last_name,foyer,address,city,phone,email,answer,people_count,invited) VALUES
 (1,1,1,'Paul','MAZAUD','MAZAUD','3 rue Haute','Tulle','0612345678','paul@exemple.fr','yes',2,1),(2,1,2,'Claire','LACOMBE','MAZAUD','3 rue Haute','Tulle','','','yes',NULL,1),
 (3,1,3,'Luc','DURAND','DURAND','','Brive','','','yes',NULL,1),(4,1,4,'Emma','VALOMBRE','VALOMBRE','','Ville-Imaginaire','','','',NULL,1)");
foreach (['acte1.png', 'acte2.png', 'acte3.png'] as $i => $f) { $im = imagecreatetruecolor(600, 300); imagefill($im, 0, 0, imagecolorallocate($im, 235, 225, 200 - $i * 20)); for ($y = 30; $y < 280; $y += 50) imagefilledrectangle($im, 40, $y, 560, $y + 6, imagecolorallocate($im, 40, 40, 40)); imagepng($im, MEDIA_DIR . '/' . $f);
  $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(?,?,?,?,'image')")->execute([$i + 1, 'Registre MAZAUD vue ' . ($i + 1), $f, $f]); }
$pdo->exec("INSERT INTO recueils(id,title) VALUES(1,'Registre de Naves 1830')"); $pdo->exec("INSERT INTO recueil_versions(id,recueil_id,name) VALUES(1,1,'Photos')");
$pdo->exec("INSERT INTO recueil_pages(id,recueil_id,position,label) VALUES(1,1,1,'f° 1'),(2,1,2,'f° 2'),(3,1,3,'f° 3')");
$pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES(1,1,1,1,'page',1),(1,1,2,2,'page',2),(1,1,3,3,'page',3)");
act_transcriptions_ensure($pdo);
$pdo->prepare("INSERT INTO act_transcriptions(id,title,kind,media_id,body,data_json,updated_at) VALUES(1,'Baptême de Jean MAZAUD','bapteme',1,?,?,'2026-01-01')")->execute(['Jean MAZAUD laboureur', json_encode(['zones' => [], 'people' => []])]);
echo json_encode(['ok' => 1]);`));
    assert.equal(seed.ok, 1);
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`], { encoding: 'utf8' }).stdout || '[]');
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
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u)) outside.push(u); });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base + '#listes');
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cousinade && window.LCNDA_EXT?.cousinadeV4b && window.LCNDA_EXT?.txV4b && window.LCNDA_EXT?.openActTranscriber && window.LCNDA_EXT?.openDialog, null, { timeout: 60000 });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(250); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(1000); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const closeDialogs = () => page.evaluate(() => document.querySelectorAll('dialog[open]:not(.h-tx-dlg)').forEach(d => d.close()));
        const submit = async () => { await page.locator('dialog[open]:not(.h-tx-dlg) button[type=submit]').last().click(); await sleep(700); };
        const plan = kind => q(`SELECT id, data_json FROM cousinade_plan WHERE kind='${kind}' ORDER BY id`).map(r => ({ id: r.id, data: JSON.parse(r.data_json) }));

        /* ── serveur : XML piégé, mode consultation ── */
        await t('106 🔒 serveur : ALTO et PAGE lus ; XXE, DOCTYPE, « milliard de rires », fichier mal formé ou trop gros refusés', async () => {
            const a = await post('tx_v4b_write', { op: 'xml_parse', xml: ALTO });
            assert.equal(a.format, 'alto'); assert.deepEqual(a.pages[0].lines.map(l => l.text), ['Jean MAZAUD laboureur', 'fils de Pierre']); assert.deepEqual(a.pages[0].lines[0].box, { x: 100, y: 40, w: 800, h: 60 });
            const p = await post('tx_v4b_write', { op: 'xml_parse', xml: PAGE }); assert.equal(p.format, 'page'); assert.equal(p.pages[0].lines[0].text, 'Marie LACOMBE'); assert.equal(p.pages[0].lines[0].box.w, 290);
            for (const bad of [XXE, LAUGHS, XXE.replace('<!DOCTYPE', '<!doctype'), '<alto><Page>', '<html/>', 'x'.repeat(8 * 1024 * 1024 + 10)]) {
                const r = await post('tx_v4b_write', { op: 'xml_parse', xml: bad }); assert.ok(r.error, bad.slice(0, 40)); assert.doesNotMatch(JSON.stringify(r), /root:/);
            }
        });
        await t('🔒 consultation (kiosque) : cousinade refusée (adresses), rien ne s’écrit, le titre de l’acte n’est pas montré', async () => {
            php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; file_put_contents(kiosk_path(), json_encode(['hash' => password_hash('x', PASSWORD_DEFAULT), 'since' => '2026-12-13']));`);
            try {
                assert.ok((await api('cousinade_v4b', { op: 'plan', id: 1 })).error);
                assert.ok((await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'mq', data: { text: 'x' } })).error);
                assert.ok((await post('tx_v4b_write', { op: 'review_set', act_id: 1, state: 'ask', name: 'Marie' })).error);
                const R = await api('tx_v4b', { op: 'register', act_id: 1 }); assert.equal(R.title || '', '');
                assert.equal(q('SELECT count(*) n FROM act_tx_reviews')[0]?.n ?? 0, 0);
            } finally { fs.rmSync(path.join(tmp, 'consultation.json'), { force: true }); }
            assert.ok(!(await api('cousinade_v4b', { op: 'plan', id: 1 })).error, 'hors consultation : lu');
        });

        /* ── 🎉 cousinade : l'onglet Organisation ── */
        const openOrga = async sub => {
            await closeDialogs();
            await page.evaluate(() => window.LCNDA_EXT.cousinade.open(1)); await page.waitForSelector('[data-cous-tab="orga"]', { timeout: 15000 });
            await page.click('[data-cous-tab="orga"]'); await page.waitForSelector('[data-cv4-sub]', { timeout: 15000 });
            if (sub) { await page.click(`[data-cv4-sub="${sub}"]`); await sleep(400); }
        };
        await t('98 💶 budget : ajouter (fenêtre), part par personne, cocher « payé », supprimer — chaque fois ↶ Annuler', async () => {
            await openOrga('budget');
            for (const [label, dir, amount] of [['Location de la salle', 'out', '300'], ['Traiteur', 'out', '600'], ['Participation de la mairie', 'in', '100']]) {
                await page.click('[data-cv4-add="budget"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .cv4-form');
                await page.fill('dialog[open]:not(.h-tx-dlg) [name=label]', label); await page.selectOption('dialog[open]:not(.h-tx-dlg) [name=dir]', dir); await page.fill('dialog[open]:not(.h-tx-dlg) [name=amount]', amount); await submit();
            }
            assert.equal(plan('budget').length, 3);
            await page.click('[data-cv4-add="budget"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .cv4-form'); await page.fill('dialog[open]:not(.h-tx-dlg) [name=label]', 'De trop'); await submit();
            assert.equal(plan('budget').length, 4); assert.ok(await undoClick(/Ajouté/)); assert.equal(plan('budget').length, 3, '↶ retire la ligne ajoutée');
            await page.click('[data-cv4-share-mode="person"]'); await sleep(300);
            assert.match(await page.textContent('[data-cv4-share]'), /200,00/, '800 € pour 4 personnes'); // Paul (2), Claire, Luc
            await page.click('[data-cv4-share-mode="foyer"]'); await sleep(300); assert.match(await page.textContent('[data-cv4-share]'), /400,00/, 'deux foyers : MAZAUD et DURAND');
            await page.locator('[data-cv4-toggle][data-cv4-field="paid"]').first().check(); await sleep(800);
            assert.equal(plan('budget')[0].data.paid, true); assert.ok(await undoClick(/Coché/)); assert.equal(plan('budget')[0].data.paid, false);
            const n0 = plan('budget').length; await page.locator('[data-cv4-del]').last().click(); await sleep(800);
            assert.equal(plan('budget').length, n0 - 1); assert.ok(await undoClick(/Supprimé/)); assert.equal(plan('budget').length, n0, '↶ remet la ligne supprimée');
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-cv4-csv="budget"]')]);
            const csv = fs.readFileSync(await dl.path(), 'utf8'); assert.match(csv, /Traiteur/); assert.doesNotMatch(csv, /0612345678|rue Haute/);
            await shot('v4b-budget.png'); await clearToasts();
        });
        await t('99 🕘 programme et 100 ✅ tâches : ajouter, ordre par heure, imprimer, cocher « fait » et ↶', async () => {
            await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'prog', data: { time: '14:00', title: 'Photo de groupe' } });
            await openOrga('prog');
            await page.click('[data-cv4-add="prog"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .cv4-form');
            await page.fill('dialog[open]:not(.h-tx-dlg) [name=title]', 'Apéritif dans le jardin'); await page.$eval('dialog[open]:not(.h-tx-dlg) [name=time]', el => { el.value = '11:30'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await submit();
            const txt = await page.textContent('[data-cv4-body]'); assert.ok(txt.indexOf('Apéritif') < txt.indexOf('Photo de groupe'), 'l’heure range');
            const pd = page.evaluate(() => new Promise(res => { const U = window.LCNDA_UI, keep = U.openPrintDialog; U.openPrintDialog = o => { U.openPrintDialog = keep; res(o.html); }; }));
            await page.click('[data-cv4-print="prog"]'); assert.match(await pd, /11:30[\s\S]*Apéritif/);
            await page.click('[data-cv4-sub="task"]'); await sleep(300);
            await page.click('[data-cv4-add="task"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .cv4-form');
            await page.fill('dialog[open]:not(.h-tx-dlg) [name=title]', 'Réserver la salle'); await page.selectOption('dialog[open]:not(.h-tx-dlg) [name=guest]', '3'); await submit();
            assert.equal(plan('task')[0].data.guest, 3); assert.match(await page.textContent('[data-cv4-body]'), /Luc DURAND/);
            await page.locator('[data-cv4-toggle][data-cv4-field="done"]').first().check(); await sleep(800); assert.equal(plan('task')[0].data.done, true);
            assert.ok(await undoClick(/Coché/)); assert.equal(plan('task')[0].data.done, false);
            await clearToasts();
        });
        await t('101 🗳 sondage : une réponse par foyer, la meilleure date choisie devient la date de la cousinade, ↶ la retire', async () => {
            for (const label of ['samedi 14 août', 'samedi 21 août']) await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'poll', data: { label } });
            await openOrga('poll');
            const btn = () => page.locator('[data-cv4-vote]').first();
            await btn().click(); await sleep(900); const id = Number(await btn().getAttribute('data-cv4-vote'));
            const P = plan('poll').find(x => x.id === id); assert.deepEqual(Object.values(P.data.votes), ['y']);
            await page.waitForSelector('[data-cv4-pick]'); await page.click('[data-cv4-pick]'); await sleep(900);
            assert.equal(q('SELECT date_text FROM cousinades WHERE id=1')[0].date_text, 'samedi 14 août');
            assert.ok(await undoClick(/Date de la cousinade/)); assert.equal(q('SELECT date_text FROM cousinades WHERE id=1')[0].date_text, '');
            await clearToasts();
        });
        await t('102 🚗 covoiturage et hébergement : places libres ; le récapitulatif ne met les téléphones qu’à la demande, avec 🔒', async () => {
            await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'ride', data: { driver: 1, from: 'Tulle', seats: 3, passengers: [3] } });
            await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'lodge', data: { host: 2, beds: 2, guests: [4] } });
            const bad = await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'ride', data: { driver: 999, seats: 2 } });
            assert.ok(bad.error || !bad.data?.driver, 'un invité inconnu n’est pas gardé');
            await openOrga('ride'); assert.match(await page.textContent('[data-cv4-body]'), /Paul MAZAUD/);
            await page.evaluate(() => { window.__copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async s => { window.__copied.push(s); } } }); });
            for (const withC of [false, true]) {
                await page.click('[data-cv4-copy="ride"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) [name=contacts]');
                assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg)'), /🔒/); if (withC) await page.check('dialog[open]:not(.h-tx-dlg) [name=contacts]'); await submit();
            }
            const [a, b] = await page.evaluate(() => window.__copied);
            assert.match(a, /Paul MAZAUD/); assert.doesNotMatch(a, /0612345678|Tulle|rue Haute/); assert.match(b, /0612345678/); assert.doesNotMatch(b, /rue Haute|paul@/);
            await clearToasts();
        });
        await t('103 🗺 carte : les villes placées hors ligne (ville seulement), le lieu de la cousinade, tuiles de l’app seulement', async () => {
            const G = await api('cousinade_v4b', { op: 'geo', id: 1 });
            assert.deepEqual(G.points.map(p => p.city).sort(), ['BRIVE', 'TULLE', 'TULLE']); assert.equal(G.missing, 1); assert.equal(G.venue.name, 'Naves');
            assert.doesNotMatch(JSON.stringify(G), /rue Haute|0612|paul@/);
            await openOrga('map'); await page.waitForSelector('.cv4-tile', { timeout: 15000 });
            const srcs = await page.$$eval('.cv4-tile', l => l.map(i => i.getAttribute('src'))); assert.ok(srcs.length && srcs.every(s => /^api\.php\?action=offline_tile/.test(s)), srcs[0]);
            assert.equal(await page.locator('.cv4-pin').count(), 2); assert.equal(await page.locator('.cv4-venue').count(), 1);
            await page.click('[data-cv4-z="1"]'); await sleep(200); await shot('v4b-carte.png');
        });
        await t('104 💭 souvenirs : questions proposées (↶), une réponse gardée pour le livret ; 105 📖 livret sans coordonnées, imprimé ou 📐 mis en page', async () => {
            await openOrga('memory'); await page.click('[data-cv4-mqdef]'); await sleep(1200);
            assert.equal(plan('mq').length, 5); assert.ok(await undoClick(/Questions ajoutées/)); assert.equal(plan('mq').length, 0);
            await page.click('[data-cv4-mqdef]'); await sleep(1200); const q1 = plan('mq')[0].id;
            await post('cousinade_v4b_write', { op: 'item_save', cousinade_id: 1, kind: 'memory', data: { guest: 1, q: q1, answer: 'Les vendanges chez Jean MAZAUD', book: true } });
            await openOrga('book'); await sleep(400);
            const prev = await page.textContent('[data-cv4-bookprev]'); assert.match(prev, /Les vendanges/); assert.match(prev, /Paul MAZAUD/); assert.doesNotMatch(prev, /0612345678|rue Haute|paul@/);
            const pd = page.evaluate(() => new Promise(res => { const U = window.LCNDA_UI, keep = U.openPrintDialog; U.openPrintDialog = o => { U.openPrintDialog = keep; res(o.html); }; }));
            await page.click('[data-cv4-book="print"]'); const html = await pd; assert.match(html, /Cousinade MAZAUD/); assert.doesNotMatch(html, /0612345678|rue Haute|paul@|<script/);
            await page.evaluate(() => { const K = window.LCNDA_EXT.layoutKit; window.__keepEd = K.openEditor; K.openEditor = async o => { window.__book = o; }; });
            await page.click('[data-cv4-book="layout"]'); await page.waitForFunction(() => window.__book, null, { timeout: 10000 });
            const bk = await page.evaluate(() => { const o = window.__book; window.LCNDA_EXT.layoutKit.openEditor = window.__keepEd; return { name: o.name, n: o.doc.pages.length, s: JSON.stringify(o.doc) }; });
            assert.match(bk.name, /Livret — Cousinade MAZAUD/); assert.ok(bk.n >= 2); assert.match(bk.s, /Les vendanges/); assert.doesNotMatch(bk.s, /0612345678|rue Haute/);
            await shot('v4b-livret.png'); await clearToasts();
        });
        await t('🔒 consultation (côté écran) : l’onglet Organisation ne propose ni d’ajouter ni de supprimer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            try { await openOrga('budget'); assert.equal(await page.locator('[data-cv4-add], [data-cv4-del]').count(), 0); }
            finally { await page.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('390 px clair et sombre : chaque sous-onglet de l’Organisation sans débordement', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) {
                await setTheme(th);
                for (const sub of ['budget', 'prog', 'task', 'poll', 'ride', 'map', 'memory', 'book']) { await openOrga(sub); await sleep(250); await noOverflow(`${sub} ${th}`); }
                await shot(`v4b-orga-390-${th}.png`);
                await openOrga('memory'); await page.click('[data-cv4-add="mq"]'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .cv4-form'); const o = await page.$eval('dialog[open]:not(.h-tx-dlg)', d => d.getBoundingClientRect().right); assert.ok(o <= 391, String(o));
                await page.locator('dialog[open]:not(.h-tx-dlg) [data-h-close]').first().click();
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });

        /* ── 📜 Atelier de transcription ── */
        const openAct = async (id = 1) => {
            await page.evaluate(() => { const E = window.LCNDA_EXT; if (!E.__v4bSpy) { E.__v4bSpy = true; E.txPlugins.push(p => { window.__plug = p; }); } window.__plug = null; });
            await page.evaluate(x => window.LCNDA_EXT.openActTranscriber({ id: x }), id);
            await page.waitForFunction(() => window.__plug?._v4b && document.querySelector('dialog.h-tx-dlg [data-tx-img]')?.getAttribute('href'), null, { timeout: 20000 }); await sleep(800);
        };
        const P = (code, arg) => page.evaluate(([c, a]) => (0, eval)(c)(window.__plug, window.LCNDA_EXT.txV4b, a), [code, arg]);
        await t('menus : Fichier (🧾 Importer, 📚 Registre entier), Édition (💬 Commenter, ▤ Déplacer), Outils (💬 Commentaires, 👥 Relecture)', async () => {
            await openAct(1); await page.waitForFunction(() => window.__plug._v4b.reg?.register, null, { timeout: 10000 });
            const m = await P('(p) => Object.fromEntries(["Fichier", "Édition", "Outils"].map(k => [k, window.LCNDA_EXT.txMenus.flatMap(g => g(k, p) || []).filter(Boolean).map(x => x.label).join("|")]))');
            assert.match(m.Fichier, /Importer ALTO ou PAGE XML/); assert.match(m.Fichier, /Registre entier/);
            assert.match(m['Édition'], /Commenter le passage choisi/); assert.match(m['Édition'], /Déplacer toutes les lignes/);
            assert.match(m.Outils, /Commentaires/); assert.match(m.Outils, /Relecture à plusieurs/);
            assert.match(await page.textContent('[data-tx4b-chips]'), /📚 1 \/ 3/);
        });
        await t('106 🧾 importer : un fichier piégé est refusé ; un ALTO ajoute ses lignes et leurs boîtes à la taille de l’image ; ↶ Annuler', async () => {
            await closeDialogs();
            const pick = async (name, text) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), P('(p, V) => V.importXml(p)')]); await fc.setFiles({ name, mimeType: 'application/xml', buffer: Buffer.from(text) }); await sleep(900); };
            await pick('piege.xml', XXE);
            assert.equal(await page.locator('dialog[open]:not(.h-tx-dlg) [name=mode]').count(), 0, 'pas de fenêtre d’import'); assert.match(await page.textContent('body'), /DOCTYPE ou ENTITY/);
            await clearToasts();
            await pick('registre.xml', ALTO); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) [name=mode]');
            assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg)'), /ALTO · 2 lignes/); await page.selectOption('dialog[open]:not(.h-tx-dlg) [name=mode]', 'append'); await submit();
            const r = await P('(p) => ({ text: p.area.value, zones: p.t.data.zones.map(z => [z.x, z.y, z.w, z.h, p.area.value.slice(z.s, z.e)]) })');
            assert.equal(r.text, 'Jean MAZAUD laboureur\nJean MAZAUD laboureur\nfils de Pierre');
            assert.deepEqual(r.zones, [[50, 20, 400, 30, 'Jean MAZAUD laboureur'], [50, 70, 350, 30, 'fils de Pierre']]);
            assert.equal(await page.locator('dialog.h-tx-dlg [data-tx-zone]').count(), 2);
            assert.ok(await undoClick(/lignes importées/)); assert.equal(await P('(p) => p.area.value'), 'Jean MAZAUD laboureur'); assert.equal(await P('(p) => p.t.data.zones.length'), 0);
            const back = await P('(p, V) => { const r = V.applyImport(p, {w: 600, h: 300, lines: [{text: "Marie LACOMBE", box: {x: 20, y: 30, w: 290, h: 30}}]}, {mode: "replace"}); return [p.area.value, p.t.data.zones.length]; }');
            assert.deepEqual(back, ['Marie LACOMBE', 1], 'remplacer le texte');
            await clearToasts();
        });
        await t('107 ▤ déplacer toutes les lignes : aperçu en direct, « Garder », ↶ remet les boîtes', async () => {
            await closeDialogs(); const before = await P('(p) => p.t.data.zones.map(z => [z.x, z.y, z.w, z.h])');
            await P('(p, V) => { V.moveLines(p); }'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) [name=dx]');
            await page.$eval('dialog[open]:not(.h-tx-dlg) [name=dx]', el => { el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
            await page.$eval('dialog[open]:not(.h-tx-dlg) [name=kx]', el => { el.value = '150'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(200);
            const live = await P('(p) => p.t.data.zones.map(z => [z.x, z.y, z.w, z.h])'); assert.deepEqual(live, [[before[0][0] + 40, before[0][1], Math.round(before[0][2] * 1.5), before[0][3]]]);
            await submit(); assert.ok(await undoClick(/Lignes déplacées/)); assert.deepEqual(await P('(p) => p.t.data.zones.map(z => [z.x, z.y, z.w, z.h])'), before);
            await P('(p) => p.save()'); await sleep(800); await clearToasts();
        });
        await t('109 💬 commentaires : sur le passage choisi, réglé, supprimé — chaque fois ↶', async () => {
            await closeDialogs(); await P('(p) => { const i = p.area.value.indexOf("LACOMBE"); p.area.focus(); p.area.setSelectionRange(i, i + 7); }');
            await P('(p, V) => V.commentSelection(p)'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) [name=body]');
            assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg) .tx4b-q'), /« LACOMBE »/);
            await page.fill('dialog[open]:not(.h-tx-dlg) [name=body]', 'Lire LACOMBE ou LACOMBRE ?'); await page.fill('dialog[open]:not(.h-tx-dlg) [name=author]', 'Marie'); await submit();
            const c = () => q('SELECT id, quote, body, author, resolved FROM act_tx_comments ORDER BY id');
            assert.deepEqual(c().map(x => [x.quote, x.author, x.resolved]), [['LACOMBE', 'Marie', 0]]);
            await page.waitForSelector('[data-tx4b-panel]:not([hidden]) [data-tx4b-cid]'); assert.match(await page.textContent('[data-tx4b-chips]'), /💬 1/);
            await page.check('[data-tx4b-panel] [data-tx4b-c="resolve"]'); await sleep(900); assert.equal(c()[0].resolved, 1);
            assert.ok(await undoClick(/Commentaire réglé/)); assert.equal(c()[0].resolved, 0);
            await page.click('[data-tx4b-panel] [data-tx4b-c="del"]'); await sleep(900); assert.equal(c().length, 0);
            assert.ok(await undoClick(/Commentaire supprimé/)); assert.equal(c().length, 1, '↶ remet le commentaire');
            await shot('v4b-commentaires.png'); await page.click('[data-tx4b-panel] [data-tx4b-c="close"]'); await clearToasts();
        });
        await t('110 👥 relecture à plusieurs : demander, « relu par », l’acte devient « Relue » ; ↶ revient en arrière', async () => {
            await closeDialogs(); await P('(p, V) => { V.openReview(p); }'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) [data-tx4b-rv="ask"]');
            await page.fill('dialog[open]:not(.h-tx-dlg) [name=name]', 'Marie'); await page.click('dialog[open]:not(.h-tx-dlg) [data-tx4b-rv="ask"]'); await sleep(900);
            assert.deepEqual(q('SELECT state, asked_by FROM act_tx_reviews WHERE act_id=1')[0], { state: 'ask', asked_by: 'Marie' });
            await page.fill('dialog[open]:not(.h-tx-dlg) [name=name]', 'Luc'); await page.click('dialog[open]:not(.h-tx-dlg) [data-tx4b-rv="done"]'); await sleep(900);
            assert.deepEqual(q('SELECT state, reviewer FROM act_tx_reviews WHERE act_id=1')[0], { state: 'done', reviewer: 'Luc' });
            assert.equal(await P('(p) => p.t.data.status'), 'checked'); assert.match(await page.textContent('[data-tx4b-chips]'), /Relu par Luc/);
            assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg) [data-tx4b-list]'), /Baptême de Jean MAZAUD/);
            await page.locator('dialog[open]:not(.h-tx-dlg) button[type=submit]').last().click(); await sleep(300);
            assert.ok(await undoClick(/Relu par Luc/)); assert.equal(q('SELECT state FROM act_tx_reviews WHERE act_id=1')[0].state, 'ask'); assert.notEqual(await P('(p) => p.t.data.status'), 'checked');
            await clearToasts();
        });
        await t('390 px sombre : les fenêtres de l’Atelier (relecture, registre) tiennent dans l’écran', async () => {
            await page.setViewportSize({ width: 390, height: 844 }); await setTheme('dark');
            for (const f of ['openReview', 'openRegister']) {
                await closeDialogs();
                await P(`(p, V) => { V.${f}(p); }`); await page.waitForSelector('dialog[open].tx4b-dlg'); await sleep(300);
                const o = await page.$eval('dialog[open].tx4b-dlg', d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= 391 && o.sw <= o.cw + 1, `${f} ${JSON.stringify(o)}`);
                await shot(`v4b-${f}-390.png`); await closeDialogs(); await sleep(200);
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('111 📚 registre entier : la progression des vues, « ▶ Continuer » ouvre la vue suivante sans acte', async () => {
            await closeDialogs(); await P('(p, V) => { V.openRegister(p); }'); await page.waitForSelector('dialog[open]:not(.h-tx-dlg) .tx4b-views');
            assert.equal(await page.locator('dialog[open]:not(.h-tx-dlg) .tx4b-view').count(), 3); assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg)'), /Vues lues : [01] \/ 3/);
            assert.match(await page.textContent('dialog[open]:not(.h-tx-dlg)'), /Registre de Naves 1830/); await shot('v4b-registre.png');
            await page.locator('dialog[open]:not(.h-tx-dlg) .tx4b-acts [data-tx4b-view="2"]').click();
            await page.waitForFunction(() => window.__plug && Number(window.__plug.t.media_id) === 2, null, { timeout: 20000 });
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} outils v4b (cousinade, atelier de transcription) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
