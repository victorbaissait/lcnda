#!/usr/bin/env node
/* 🔗 Liens entre outils, 4e lot (lib/liens_outils4.php, assets/js/app-liens-outils2.js, assets/js/app-liens-outils4.js) :
 *  🐘 bandeau des doutes de la fiche : calculé pour la seule personne (compl op=doutes_person), le même nombre que la liste complète
 *  65 🏛 « Au musée : n objets ↗ » · 44 📦 « Peut-être la même personne que… ↗ » (jamais fusionné) · 62 📐 fiche ↔ livre de famille
 *  34 🦠 lieu → crises du département · 61 🌍 lieu → grands mouvements · 57 🔎 enquête → fiches changées pendant le chronomètre
 *  35 🏺 objet ↔ 🏠 maison · 41 📜 souvenir → 💬 questionnaire · 58 📚 source ↔ 🕘 journal · 38 📘 livret : dates à vérifier
 *  31 ⛪ paroisses : années couvertes et dépouillements ↗ · 64 ✉️ lettre aux descendants : celle qui l’écrit, celle pour qui
 *  55 🏷 étiquette → tuile du tableau de bord (↶ Annuler) · 63 📊 un clic sur une personne d’un diagramme ouvre sa fiche
 *  titres du serveur traduits (« Colis du … », « dans la commune », « Lettre scellée »)
 *  une lecture (GET) n’écrit rien ; mode consultation : ni vivant, ni confidentiel ; 390 px ; aucune erreur, aucune fenêtre native.
 *   node tests/test-liens-outils4.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lio4-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
foreach ([['Jean','MAZAUD','male','deceased',0], ['Catherine','VALOMBRE','female','deceased',1], ['Pierre','DURAND','male','deceased',0], ['Louis','LACOMBE','male','living',0],
          ['Jean','MAZAUD','male','deceased',0], ['Marie','DURAND','female','deceased',0]] as $x) { $p->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute($x); }
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(name,admin4_code,county,country) VALUES('Valombre','60123','Oise','France')");
$pdo->exec("INSERT INTO places(name,admin4_code,county,country) VALUES('Aurillac','15014','Cantal','France')");
foreach (['colis' => 'colis_schema', 'houses' => 'houses_ensure', 'enquetes_plus' => 'enqp_ensure'] as $f => $fn) { require_once "lib/$f.php"; $fn($pdo); }
$id = static function (string $sql, array $a = []) use ($pdo): int { $s = $pdo->prepare($sql); $s->execute($a); return (int) $pdo->lastInsertId(); };
$tag = static fn(string $g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
$o = [];
// naissances, décès (Valombre : la suette de l'Oise en 1821) ; Aurillac : départ des « bougnats »
foreach ([[1, 'BIRT', 1790, 1], [1, 'DEAT', 1821, 1], [5, 'BIRT', 1791, 1], [3, 'BIRT', 1800, 1], [6, 'BIRT', 1802, 2], [3, 'DEAT', 1870, 2]] as [$pp, $g, $y, $pl]) {
    $e = $id("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)", [$pp, $tag($g), (string) $y, $y, $pl]);
    if ($pp === 1 && $g === 'BIRT') { $o['ev1'] = $e; }
}
// ❓ des doutes pour plusieurs personnes (hypothèses ; « sans source » quand le réglage le demande)
$o['hyp1'] = $id("INSERT INTO hypotheses(person_id,title,status) VALUES(1,'Jean MAZAUD est-il né à Valombre ?','open')");
$o['hyp2'] = $id("INSERT INTO hypotheses(person_id,related_person_id,title,status) VALUES(3,1,'Pierre DURAND est-il le neveu de Jean ?','open')");
$o['hyp3'] = $id("INSERT INTO hypotheses(person_id,title,status) VALUES(6,'Marie DURAND : deux baptêmes ?','open')");
// 📦 Jean (5) est arrivé par un colis : peut-être le même que Jean (1)
$id("INSERT INTO colis_imported(colis_id,entity_type,entity_id,label) VALUES('0123456789abcdef0123456789abcdef','person',5,'Jean MAZAUD')");
$o['colis'] = $id("INSERT INTO colis_log(dir,colis_id,peer,peer_key,at,summary) VALUES('sent','c1','Paul LACOMBE','k','2026-10-01 10:00:00','👤 3 fiches')");
// 🏛 musée : deux objets de Jean dans la 2e salle
$o['museum'] = $id("INSERT INTO museums(title) VALUES('Musée MAZAUD')");
$r1 = $id("INSERT INTO museum_rooms(museum_id,name,position) VALUES(?,'Entrée',0)", [$o['museum']]);
$r2 = $id("INSERT INTO museum_rooms(museum_id,name,position) VALUES(?,'Les métiers',1)", [$o['museum']]);
foreach (['La navette', 'Le métier à tisser'] as $ti) { $id("INSERT INTO museum_items(room_id,kind,title,person_id) VALUES(?,'object',?,1)", [$r2, $ti]); }
// 📐 un livre de famille avec un texte lié à Jean
$o['book'] = $id("INSERT INTO layout_documents(name,is_design,data_json) VALUES('Livre MAZAUD',0,?)", [json_encode(['page' => ['w' => 210], 'pages' => [['items' => [['type' => 'text', 'dyn' => ['type' => 'person', 'id' => 1, 'fields' => ['name']]], ['type' => 'text', 'dyn' => ['type' => 'person', 'id' => 4, 'fields' => ['name']]]]]]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
// 🏺 un objet posé dans une maison, 📜 un souvenir venu d'un questionnaire et posé lui aussi
$o['obj'] = $id("INSERT INTO family_objects(title,kind) VALUES('Horloge comtoise MAZAUD','meuble')");
$o['mem'] = $id("INSERT INTO family_memories(kind,title,content) VALUES('story','La veillée de Noël','On chantait.')");
$o['house'] = $id("INSERT INTO houses(name,place_text,data_json) VALUES('Maison de Valombre','Valombre',?)", [json_encode(['floors' => [['rooms' => [['id' => 'r1', 'name' => 'Grande salle', 'mem' => [['id' => 's1', 'type' => 'object', 'mid' => $o['obj'], 'title' => 'Horloge']]]], 'items' => [['id' => 'i1', 'name' => 'Cheminée', 'mem' => [['id' => 's2', 'type' => 'memory', 'mid' => $o['mem'], 'title' => 'Veillée']]]]]]])]);
$o['qp'] = $id("INSERT INTO family_questionnaires(uid,title,imports_json) VALUES('u1','Te souviens-tu de Valombre ?',?)", [json_encode([['at' => '2026-01-01', 'memory_ids' => [$o['mem']]]])]);
// 🔎 une enquête chronométrée : Pierre (3) changé pendant la séance
$o['inv'] = $id("INSERT INTO investigations(person_id,title) VALUES(1,'Les origines MAZAUD')");
$pdo->exec("CREATE TABLE IF NOT EXISTS investigation_time_log (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_id INTEGER NOT NULL, started TEXT NOT NULL DEFAULT '', seconds INTEGER NOT NULL DEFAULT 0)");
$id('INSERT INTO investigation_time_log(investigation_id,started,seconds) VALUES(?,?,?)', [$o['inv'], date('Y-m-d H:i:s', time() - 3600), 7200]);
log_change($pdo, 'person', 3, 'update', 'Pierre DURAND modifié');
log_change($pdo, 'person', 4, 'update', 'Louis LACOMBE modifié');
$pdo->prepare("INSERT INTO change_log(entity_type,entity_id,action,summary,created_at) VALUES('person',6,'update','hier',datetime('now','-3 days'))")->execute();
// 📚 une source et son journal
$o['src'] = $id("INSERT INTO sources(title) VALUES('Registre paroissial de Valombre')");
log_change($pdo, 'source', $o['src'], 'update', 'Source « Registre paroissial de Valombre » modifiée');
// 📘 un livret aux dates qui ne vont pas
$o['booklet'] = $id("INSERT INTO family_booklets(data_json) VALUES(?)", [json_encode(['marriage_date' => '12 mai 1880', 'husband' => ['written_name' => 'Jean MAZAUD', 'person_id' => 1, 'birth_date' => '1792'], 'wife' => ['written_name' => 'Marie DURAND', 'birth_date' => '1858', 'death_date' => '3 mars 1882'],
    'children' => [['written_name' => 'Rose', 'birth_date' => '2 avril 1878'], ['written_name' => 'Paul', 'birth_date' => '5 juin 1885']]], JSON_UNESCAPED_UNICODE)]);
// ⛪ une paroisse : Aurillac dépendait de Valombre ; un dépouillement de ses registres
$o['parish'] = $id("INSERT INTO place_parishes(place_id,parish_name,parish_place_id,until_year) VALUES(2,'Saint-Géraud',1,1795)");
$o['digest'] = $id("INSERT INTO archive_digest_entries(place_id,city_name,record_type,year_text,status,pages_json) VALUES(1,'Valombre','bms','1780-1792','done','[]')");
// ✉️ une lettre de Pierre pour Marie (person_id = Pierre)
$pdo->exec("CREATE TABLE IF NOT EXISTS tresor_items (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, person_id INTEGER, place_id INTEGER, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', open_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$o['letter'] = $id("INSERT INTO tresor_items(kind,person_id,title,body,data_json,open_at) VALUES('letter',3,'Pour les 18 ans de Marie','Bon anniversaire',?,'2001-01-01')", [json_encode(['from' => '3', 'for_person' => 6, 'when' => 'age'])]);
// 🏷 une étiquette sur Jean
$o['label'] = $id("INSERT INTO labels(name,color) VALUES('Tisserands MAZAUD','#0066cc')");
$id("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(?,'person',1)", [$o['label']]);
echo json_encode($o);`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const ids = JSON.parse(r.stdout.trim().split('\n').pop());
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const schemaState = () => php(`echo json_encode(['tables' => $pdo->query("SELECT group_concat(name) FROM (SELECT name FROM sqlite_master WHERE type='table' ORDER BY name)")->fetchColumn(), 'changes' => (int) $pdo->query('SELECT count(*) FROM change_log')->fetchColumn(), 'settings' => $pdo->query("SELECT group_concat(key||'='||length(value)) FROM (SELECT key, value FROM app_settings ORDER BY key)")->fetchColumn()]);`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const all = ['person:1', 'person:5', 'place:1', 'place:2', 'investigation:' + ids.inv, 'family_object:' + ids.obj, 'family_memory:' + ids.mem, 'source:' + ids.src, 'layout_doc:' + ids.book, 'person:6'].join(',');
    const getJ = async (q, headers = {}) => { const res = await fetch(base + 'api.php?action=' + q, {headers}); assert.equal(res.status, 200, q); return res.json(); };
    // 🐘 le bandeau : le même nombre que la liste complète (toutes les personnes), filtrée sur la personne
    const sameCount = async who => {
        const full = await getJ('compl&op=doutes');
        for (const p of who) {
            const want = full.rows.filter(x => x.people.includes(p) && !x.seen).length, wantAll = full.rows.filter(x => x.people.includes(p)).length;
            const got = await getJ('compl&op=doutes_person&person=' + p);
            assert.equal(got.open, want, `fiche ${p} : ${got.open} ≠ ${want}`); assert.equal(got.total, wantAll, `fiche ${p} (tous)`);
            const one = await getJ('compl&op=doutes&person=' + p); // la liste de la personne : les mêmes lignes, dans le même ordre
            assert.deepStrictEqual(one.rows.map(x => x.key), full.rows.filter(x => x.people.includes(p)).map(x => x.key), `liste de la fiche ${p}`);
        }
        return full;
    };
    try {
        await t('une lecture (GET) ne crée rien : liens du 4e lot, bandeau des doutes, livret, paroisses', async () => {
            const before = schemaState();
            await getJ(`lio2_info&items=${encodeURIComponent(all)}`);
            await getJ('compl&op=doutes_person&person=1'); await getJ('compl&op=doutes&person=1');
            await getJ('booklet&id=' + ids.booklet); await getJ('parishes');
            assert.deepStrictEqual(schemaState(), before, 'rien d’écrit');
        });

        await t('🐘 bandeau des doutes : le nombre de la fiche = la liste complète filtrée sur la personne (avec « sans source », après un « vu »)', async () => {
            const full = await sameCount([1, 3, 5, 6]);
            assert.ok(full.rows.some(x => x.key === 'hypothese:' + ids.hyp2 && x.people.includes(1) && x.people.includes(3)), 'une ligne à deux personnes');
        });

        await t('titres du serveur traduits (« Colis du … », « Lettre scellée », « dans la commune »)', async () => {
            const dict = JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n/en.json'), 'utf8'));
            for (const k of ['Colis du {d}', 'Lettre scellée', 'dans la commune', 'Acte transcrit', 'Carte ancienne', 'à comparer', 'on en partait']) assert.ok(dict[k], 'traduit : ' + k);
            const src = fs.readFileSync(path.join(root, 'lib/liens_outils3.php'), 'utf8');
            assert.ok(!/'title' => 'Colis du '|\? 'Lettre scellée'|'sub' => 'dans la commune'/.test(src), 'plus de titre en dur');
        });

        await t('65 · 44 · 62 · 64 · la fiche : au musée, peut-être la même personne (colis), livre de famille, lettre', async () => {
            const info = (await getJ(`lio2_info&items=${encodeURIComponent(all)}`)).items;
            const p1 = info['person:1'], p5 = info['person:5'];
            assert.deepStrictEqual(p1.museum.map(x => [x.id, x.n, x.room]), [[ids.museum, 2, 1]], 'deux objets, 2e salle');
            assert.deepStrictEqual(p1.books.map(x => x.id), [ids.book]);
            assert.deepStrictEqual(p1.maybe_same, [], 'Jean (1) n’est pas venu d’un colis');
            assert.deepStrictEqual(p5.maybe_same.map(x => x.id), [1], 'Jean (5), arrivé par un colis : peut-être Jean (1)');
            assert.deepStrictEqual(info['layout_doc:' + ids.book].people.map(x => x.id).sort(), [1, 4], 'le livre → ses fiches');
            assert.ok(info['person:6'].tresors.some(x => x.id === ids.letter), 'la lettre compte pour Marie (pour qui)');
            assert.ok(!JSON.stringify(info).match(/Personne #|fiche n°/), 'jamais « Personne #id »');
        });

        await t('34 · 61 · le lieu : crises de son département, grands mouvements', async () => {
            const info = (await getJ(`lio2_info&items=place:1,place:2`)).items;
            const c = info['place:1'].crises; assert.ok(c.some(x => /Suette miliaire de l’Oise/.test(x.title) && x.n === 1), JSON.stringify(c));
            assert.ok(!c.some(x => /Marseille/.test(x.title)), 'pas les crises d’ailleurs');
            assert.ok(info['place:2'].movements.some(x => /bougnats/.test(x.title) && x.sub === 'on en partait'), JSON.stringify(info['place:2'].movements));
            assert.deepStrictEqual(info['place:1'].movements.filter(x => /bougnats/.test(x.title)), []);
        });

        await t('57 · 35 · 41 · 58 · enquête, objet, souvenir, source', async () => {
            const info = (await getJ(`lio2_info&items=${encodeURIComponent(all)}`)).items;
            assert.deepStrictEqual(info['investigation:' + ids.inv].changed.map(x => x.id).sort(), [3, 4], 'changées pendant la séance (pas celle d’il y a 3 jours)');
            assert.deepStrictEqual(info['family_object:' + ids.obj].houses.map(x => [x.id, x.sub]), [[ids.house, 'Grande salle']]);
            assert.deepStrictEqual(info['family_memory:' + ids.mem].houses.map(x => [x.id, x.sub]), [[ids.house, 'Cheminée']]);
            assert.deepStrictEqual(info['family_memory:' + ids.mem].questionnaires.map(x => x.id), [ids.qp]);
            assert.ok(info['source:' + ids.src].history.some(x => /Registre paroissial/.test(x.title)));
        });

        await t('38 · 31 · livret : dates qui ne vont pas ensemble ; paroisses : années couvertes, dépouillements', async () => {
            const b = await getJ('booklet&id=' + ids.booklet);
            const txt = b.checks.map(x => x.level + ' ' + x.text).join('\n');
            assert.match(txt, /yellow Rose est né\(e\) \(2 avril 1878\) avant le mariage/);
            assert.match(txt, /red Paul est né\(e\) \(5 juin 1885\) après le décès de sa mère/);
            assert.match(txt, /orange Jean MAZAUD : le livret dit 1792, la fiche dit 1790/);
            const pr = (await getJ('parishes')).parishes.find(x => Number(x.id) === ids.parish);
            assert.equal(pr.years_from, 1790); assert.equal(pr.years_to, 1791, 'au lieu et à la paroisse, avant 1795 seulement');
            assert.deepStrictEqual(pr.digests.map(x => [x.id, x.y0, x.y1]), [[ids.digest, 1780, 1792]]);
        });

        if (!pw) { console.log('— Playwright absent : le reste est sauté'); return; }
        const browser = await pw.chromium.launch();
        const errs = [];
        try {
            const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
            const page = await ctx.newPage();
            page.on('pageerror', e => errs.push(e.message));
            page.on('dialog', d => { errs.push('dialogue natif : ' + d.message()); d.dismiss(); });
            page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|tile|openstreetmap|40[34]|423|422/i.test(m.text())) errs.push(m.text()); });
            const boot = async () => { await page.goto(base + '#dashboard', {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.liensOutils2 && window.LCNDA_EXT?.addLabelWidget && window.LCNDA_EXT?.diagramPersonClick, null, {timeout: 30000}); };
            const api = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
            const apiPost = async (a, b) => { const x = await page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => ({ok: r}), e => ({err: e.message})), [a, b]); if (x.err) throw new Error(x.err); return x.ok?.result ?? x.ok; };
            const undoClick = async () => { const b = page.locator('.toast-region button:has-text("Annuler")').last(); await b.waitFor({timeout: 10000}); await b.click(); };
            await boot();

            await t('🐘 bandeau : son nombre est celui de la liste complète pour la personne (après « sans source » partout et un « vu »)', async () => {
                await apiPost('compl_write', {op: 'settings_save', settings: {doutes_nosource: 'all'}});
                const full = await api('compl', {op: 'doutes'});
                const fp = full.rows.find(x => x.key === 'hypothese:' + ids.hyp2).fp;
                await apiPost('compl_write', {op: 'doute_vu', key: 'hypothese:' + ids.hyp2, fp, title: 'x'});
                const again = await api('compl', {op: 'doutes'});
                for (const p of [1, 3, 5, 6]) {
                    const want = again.rows.filter(x => x.people.includes(p) && !x.seen).length;
                    const got = await api('compl', {op: 'doutes_person', person: p});
                    assert.equal(got.open, want, `fiche ${p}`);
                }
                assert.ok(again.rows.some(x => x.sort === 'source' && x.people.includes(1)), 'les « sans source » comptent');
                await page.evaluate(() => { const A = window.LCNDA_APP, s = A.personBlockSettings(0); s.hidden = s.hidden.filter(k => k !== 'doubts_open'); if (!s.order.includes('doubts_open')) s.order.splice(1, 0, 'doubts_open'); A.savePersonBlockSettings(s, 0); });
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector('#workspace .lio2-doubts-btn', {timeout: 30000});
                const want1 = again.rows.filter(x => x.people.includes(1) && !x.seen).length;
                assert.match(await page.textContent('#workspace .lio2-doubts-btn'), want1 === 1 ? /1 doute ouvert ↗/ : new RegExp(`${want1} doutes ouverts ↗`));
            });

            await t('65 · 62 · la fiche : « Au musée : 2 objets ↗ » ouvre le musée, « Dans le livre de famille ↗ »', async () => {
                const host = '#workspace [data-lio2-host="person:1"]';
                await page.waitForSelector(`${host} [data-lio2-open="museum:${ids.museum}"]`, {timeout: 30000});
                const txt = await page.textContent(host);
                assert.match(txt, /Au musée : 2 objets/); assert.match(txt, /Livre MAZAUD/);
                assert.equal(await page.getAttribute(`${host} [data-lio2-open="museum:${ids.museum}"]`, 'data-lio2-room'), '1');
                const opened = await page.evaluate(() => new Promise(res => { const o = window.LCNDA_EXT.openMuseum; window.LCNDA_EXT.openMuseum = (id, room) => { window.LCNDA_EXT.openMuseum = o; res([id, room]); }; document.querySelector('#workspace [data-lio2-host="person:1"] [data-lio2-open^="museum:"]').click(); }));
                assert.deepStrictEqual(opened, [ids.museum, 1]);
            });

            await t('44 · la fiche venue d’un colis : « Peut-être la même personne que… ↗ » (rien n’est fusionné)', async () => {
                await page.evaluate(() => window.LCNDA_APP.openPersonById(5));
                const host = '#workspace [data-lio2-host="person:5"]';
                await page.waitForSelector(`${host} [data-lio2-open="person:1"]`, {timeout: 30000});
                assert.match(await page.textContent(host), /peut-être la même personne que/i);
                assert.match(await page.textContent(host), /Rien n’est fusionné/);
                await page.click(`${host} [data-lio2-open="person:1"]`);
                await page.waitForFunction(() => Number(window.LCNDA_APP.state.currentPersonId) === 1, null, {timeout: 20000});
                assert.equal(php(`echo json_encode((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn());`), 6, 'aucune fusion');
            });

            await t('58 · la source montre son journal ↗ ; le journal ouvre la source ↗', async () => {
                await page.evaluate(id => window.LCNDA_EXT.openSource(id), ids.src);
                const host = `#workspace [data-lio2-host="source:${ids.src}"]`;
                await page.waitForSelector(`${host} [data-lio2-open^="change:"]`, {timeout: 30000});
                await page.click(`${host} [data-lio2-open^="change:"]`);
                await page.waitForFunction(() => window.LCNDA_APP.state.module === 'maintenance' && window.LCNDA_APP.state.maintenanceTab === 'changes', null, {timeout: 20000});
                const btn = `#change-list [data-lio2-open="source:${ids.src}"]`;
                await page.waitForSelector(btn, {timeout: 30000});
                await page.click(btn);
                await page.waitForSelector(`#workspace [data-lp="source"] [data-lio2-host="source:${ids.src}"]`, {timeout: 30000});
            });

            await t('35 · 41 · l’objet et le souvenir : « Dans la maison ↗ », « Vient du questionnaire ↗ »', async () => {
                const info = (await api('lio2_info', {items: `family_memory:${ids.mem}`})).items[`family_memory:${ids.mem}`];
                assert.equal(info.questionnaires[0].title, 'Te souviens-tu de Valombre ?');
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'family_objects'; window.LCNDA_APP.setModule('listes'); });
                // depuis la maison (↗ dans les deux sens) : le souvenir s'ouvre dans sa liste, avec sa maison
                await page.evaluate(id => window.LCNDA_EXT.liensOutils2.open('family_object', id), ids.obj);
                const host = `#workspace [data-lio2-host="family_object:${ids.obj}"]`;
                await page.waitForSelector(`${host} [data-lio2-open="house:${ids.house}"]`, {timeout: 30000});
                assert.match(await page.textContent(host), /Grande salle/);
                await page.evaluate(id => window.LCNDA_EXT.liensOutils2.open('family_memory', id), ids.mem);
                await page.waitForSelector(`#workspace [data-lio2-host="family_memory:${ids.mem}"] [data-lio2-open="questionnaire:${ids.qp}"]`, {timeout: 30000});
                await page.click(`#workspace [data-lio2-host="family_memory:${ids.mem}"] [data-lio2-open="questionnaire:${ids.qp}"]`);
                await page.waitForFunction(() => window.LCNDA_APP.state.listType === 'family_questions', null, {timeout: 20000});
            });

            await t('38 · le livret montre ses dates à vérifier (sans rien changer)', async () => {
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'family_booklets'; s.hBooklet = id; window.LCNDA_APP.setModule('listes'); }, ids.booklet);
                await page.waitForSelector('#workspace [data-bk-checks]', {timeout: 30000});
                const txt = await page.textContent('#workspace [data-bk-checks]');
                assert.match(txt, /après le décès de sa mère/); assert.match(txt, /Rien n’est changé/);
            });

            await t('55 · étiquette → « 📊 Tuile au tableau de bord » ; ↶ Annuler la retire', async () => {
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'labels'; window.LCNDA_APP.setModule('listes'); });
                const btn = `#workspace [data-lio4-label-tile="${ids.label}"]`;
                await page.waitForSelector(btn, {timeout: 30000});
                const before = await page.evaluate(() => window.LCNDA_APP.dashboardBlockSettings().widgets.length);
                await page.click(btn);
                await page.waitForFunction(n => window.LCNDA_APP.dashboardBlockSettings().widgets.length === n + 1, before, {timeout: 10000});
                const w = await page.evaluate(() => { const ws = window.LCNDA_APP.dashboardBlockSettings().widgets; return ws[ws.length - 1].type; });
                assert.ok(w, 'une tuile');
                await page.click(btn); // deux fois : pas de doublon
                await page.waitForTimeout(300);
                assert.equal(await page.evaluate(() => window.LCNDA_APP.dashboardBlockSettings().widgets.length), before + 1);
                await undoClick();
                await page.waitForFunction(n => window.LCNDA_APP.dashboardBlockSettings().widgets.length === n, before, {timeout: 10000});
            });

            await t('63 · un clic sur une personne d’un diagramme (repère, portrait) ouvre sa fiche ; pas dans l’éditeur', async () => {
                await page.evaluate(() => { const ws = document.querySelector('#workspace'); ws.insertAdjacentHTML('beforeend', '<div id="lio4-dg"><svg width="100" height="40"><g class="dn3-mk" data-pid="3"><circle cx="10" cy="10" r="8"/></g><g class="dgp3-ini" data-dgp3-pid="6"><circle cx="40" cy="10" r="8"/></g></svg></div><dialog id="lio4-dlg"><svg width="40" height="40"><g class="dn3-mk" data-pid="5"><circle cx="10" cy="10" r="8"/></g></svg></dialog>'); });
                await page.waitForFunction(() => document.querySelector('#lio4-dg .dn3-mk')?.getAttribute('role') === 'link', null, {timeout: 5000});
                await page.click('#lio4-dg .dn3-mk circle');
                await page.waitForFunction(() => Number(window.LCNDA_APP.state.currentPersonId) === 3, null, {timeout: 20000});
                await page.waitForSelector('#workspace [data-lio2-host="person:3"]', {timeout: 30000}); await page.waitForTimeout(300); // la fiche ouverte a fini de s'afficher (sinon elle remplace le diagramme qu'on ajoute)
                await page.evaluate(() => { document.querySelector('#workspace').insertAdjacentHTML('beforeend', '<div id="lio4-dg2"><svg width="100" height="40"><g class="dgp3-ini" data-dgp3-pid="6"><circle cx="40" cy="10" r="8"/></g></svg></div>'); });
                await page.waitForFunction(() => document.querySelector('#lio4-dg2 .dgp3-ini')?.getAttribute('role') === 'link', null, {timeout: 5000});
                await page.evaluate(() => document.querySelector('#lio4-dg2 .dgp3-ini circle').dispatchEvent(new MouseEvent('click', {bubbles: true})));
                await page.waitForFunction(() => Number(window.LCNDA_APP.state.currentPersonId) === 6, null, {timeout: 20000});
                await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<dialog id="lio4-dlg"><svg width="40" height="40"><g class="dn3-mk" data-pid="5"><circle cx="10" cy="10" r="8"/></g></svg></dialog>'); document.getElementById('lio4-dlg').showModal(); });
                await page.click('#lio4-dlg .dn3-mk circle');
                await page.waitForTimeout(400);
                assert.equal(await page.evaluate(() => Number(window.LCNDA_APP.state.currentPersonId)), 6, 'dans une fenêtre ouverte (éditeur) : rien');
                await page.evaluate(() => { const d = document.getElementById('lio4-dlg'); d.close(); d.remove(); });
            });

            await t('390 px : la fiche (musée, livre) et le livret ne débordent pas', async () => {
                await page.setViewportSize({width: 390, height: 800});
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector('#workspace [data-lio2-host="person:1"] .lio2-chip', {timeout: 30000});
                await page.waitForTimeout(300);
                assert.ok(await page.evaluate(() => { const h = document.querySelector('#workspace [data-lio2-host="person:1"]'); return document.documentElement.scrollWidth <= innerWidth + 1 && h.scrollWidth <= h.clientWidth + 1; }), 'fiche');
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'family_booklets'; s.hBooklet = id; window.LCNDA_APP.setModule('listes'); }, ids.booklet);
                await page.waitForSelector('#workspace [data-bk-checks]', {timeout: 30000});
                assert.ok(await page.evaluate(() => { const b = document.querySelector('#workspace [data-bk-checks]'); return document.documentElement.scrollWidth <= innerWidth + 1 && b.getBoundingClientRect().right <= innerWidth + 1; }), 'livret');
                await page.setViewportSize({width: 1440, height: 900});
            });

            await t('mode consultation : ni vivant, ni confidentiel, ni colis, ni livre, ni journal ; pas de bouton qui écrit ; le serveur refuse', async () => {
                await apiPost('kiosk_enter', {password: 'abcd1234'});
                await page.reload({waitUntil: 'load'}); await boot();
                await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
                const k = await api('lio2_info', {items: all});
                assert.equal(k.ro, true);
                assert.deepStrictEqual(k.items['person:5'].maybe_same, [], 'pas de colis');
                assert.deepStrictEqual(k.items['person:1'].books, [], 'pas de livre');
                assert.deepStrictEqual(k.items['investigation:' + ids.inv].changed.map(x => x.id), [3], 'pas Louis (vivant)');
                assert.deepStrictEqual(k.items['source:' + ids.src].history, [], 'pas de journal');
                assert.deepStrictEqual(k.items['family_memory:' + ids.mem].questionnaires, [], 'pas de questionnaire (un contact vivant)');
                assert.ok(!/LACOMBE|VALOMBRE/.test(JSON.stringify(k)), 'aucun nom caché');
                const b = await api('compl', {op: 'doutes_person', person: 1});
                assert.equal(b.open, (await api('compl', {op: 'doutes'})).rows.filter(x => x.people.includes(1) && !x.seen).length, 'le bandeau, en consultation aussi');
                const w = await apiPost('compl_write', {op: 'doute_vu', key: 'hypothese:' + ids.hyp1, fp: 'x', title: 'x'}).then(() => 'écrit', e => e.message);
                assert.match(w, /consultation/i);
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'labels'; window.LCNDA_APP.setModule('listes'); });
                await page.waitForSelector('#workspace .label-list-row', {timeout: 30000});
                assert.equal(await page.$$eval('#workspace [data-lio4-label-tile]', x => x.length), 0, 'pas de « Tuile au tableau de bord »');
                await apiPost('kiosk_exit', {password: 'abcd1234'});
            });

            await t('aucune erreur dans la page, aucune fenêtre native', async () => { assert.deepStrictEqual(errs, []); });
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
