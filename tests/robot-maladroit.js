#!/usr/bin/env node
/* 🤖 Le robot maladroit : il ouvre tous les écrans, menus et fenêtres, et relève ce qui ne va pas.
 *
 *   node tests/robot-maladroit.js                                  le tour de tous les écrans (1440 px clair, 390 px sombre)
 *   node tests/robot-maladroit.js --partie=clics --onglets=personnes,listes   tous les boutons de ces onglets, un par un
 *   node tests/robot-maladroit.js --base=vide | --base=une | --base=famille    la base d'essai (famille au départ)
 *   node tests/robot-maladroit.js --partie=maladroit --ouvreurs=rapport.json      les fenêtres de saisie (rapport de --partie=clics) : serveur coupé,
 *                                                                  clics répétés sur Enregistrer, Échap pendant l'écriture, 100 000 signes, champs vides
 *   node tests/robot-maladroit.js --partie=gestes --gestes=reglages,decocher,vite,coupure,pile,minuscule,clavier,depot,annuler,saisie      réglages abîmés, tout décocher
 *                                                                  puis revenir, onglets à toute vitesse, serveur coupé, fenêtres empilées, 320 × 380, clavier seul, fichier lâché,
 *                                                                  🗑 puis « ↶ Annuler » (tout doit revenir), un texte commencé dans la page puis un autre onglet
 *   node tests/robot-maladroit.js --partie=inventaire              la liste des écrans (onglet/entrée de la colonne de gauche)
 *
 *  Options : --onglets=a,b · --ecrans=listes/heads,personnes/1 · --largeur=1440,390 · --sombre · --langue=en · --profondeur=1|2 (2 : aussi les
 *  boutons des fenêtres ouvertes) · --max=N clics par écran · --secondes=N (s'arrête proprement au bout de N secondes) ·
 *  --photos=dossier (une capture par défaut) · --rapport=fichier.json · --reprise=fichier.json (ne refait pas ce qui est déjà dedans)
 *  · --animations (sinon, animations coupées : bien plus léger pour l'ordinateur)
 *
 *  Relevé : erreurs JavaScript (exception, promesse, console.error), requêtes en échec (4xx, 5xx, coupées), fenêtres natives
 *  (alert, confirm, prompt), fenêtres vides, ronds qui tournent sans fin, boutons sans effet, « undefined » / « NaN » /
 *  « [object Object] » / « Personne #12 » affichés, débordements (page ou fenêtre), fenêtres qu'Échap et × ne ferment pas.
 *
 *  Tout se passe dans une base et un dossier temporaires, avec un serveur PHP à soi, sans Internet (toute adresse extérieure est refusée).
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *
 *  Aussi un module, pour les essais : const R = require('./robot-maladroit.js'); const B = await R.start({base: 'famille'}); … await B.stop();
 *    B.page, B.go('#listes'), B.api(action, q), B.post(action, corps), B.sql('SELECT…'), B.php(code), B.take() (défauts relevés depuis la dernière fois),
 *    B.quiet(ms) (réseau calme), B.cut() / B.back() (serveur coupé, puis revenu), B.closeAll(), B.look() (l'état de l'écran). */
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OPTIONAL = /\/assets\/data\/(th-osm-gares|dop-sncf-lignes|dop-hisco)\.json\.gz/; // des paquets de données facultatifs, absents du dépôt : l'écran le dit, ce n'est pas un défaut
const playwright = () => { for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright', '/opt/node-tools/node_modules/playwright']) { try { return require(m); } catch (_) { /* suivant */ } } return null; };

/** une vraie image PNG (w × h, une couleur) : les outils d'images refusent un point de 1 × 1 */
function png(w, h, [r, g, b]) {
    const crcT = png.t || (png.t = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
    const crc = buf => { let c = 0xffffffff; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const k = (x >> 4) & 1 ? 0 : 24; row[1 + x * 3] = Math.max(0, r - k); row[2 + x * 3] = Math.max(0, g - k); row[3 + x * 3] = Math.max(0, b - k); }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array.from({length: h}, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}

/* ═════ la base d'essai ═════ */
const SEED = String.raw`
require 'lib/paths.php';
$kind = getenv('ROBOT_BASE') ?: 'famille';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
if ($kind === 'vide') { $pdo->exec("INSERT OR REPLACE INTO app_settings(key,value) VALUES('genealogie-premier','{\"usage\":\"genealogie\"}')"); echo json_encode(['ids' => (object) []]); return; }
if ($kind === 'une') { $pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','unknown',1)"); echo json_encode(['ids' => ['jean' => 1]]); return; }
$pdo->beginTransaction();
$T = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$PL = function ($n, $c, $la, $lo, $insee = '') use ($pdo) { $pdo->prepare('INSERT INTO places(name,county,country,latitude,longitude,admin4_code) VALUES(?,?,?,?,?,?)')->execute([$n, $c, 'France', $la, $lo, $insee]); return (int) $pdo->lastInsertId(); };
$tulle = $PL('Tulle', 'Corrèze', 45.2675, 1.7711, '19272'); $brive = $PL('Brive-la-Gaillarde', 'Corrèze', 45.1589, 1.5332, '19031'); $lim = $PL('Limoges', 'Haute-Vienne', 45.8336, 1.2611, '87085'); $paris = $PL('Paris', 'Paris', 48.8566, 2.3522, '75056');
$P = function ($fn, $ln, $g, $living = 'deceased', $extra = []) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$fn, $ln, $g, $living]); $id = (int) $pdo->lastInsertId(); foreach ($extra as $k => $v) $pdo->prepare("UPDATE persons SET $k=? WHERE id=?")->execute([$v, $id]); return $id; };
$E = function ($pid, $tag, $text, $year, $pl, $more = []) use ($pdo, $T) { $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?)')->execute(['person', $pid, $T($tag), $text, $year, sprintf('%04d-06-15', $year), $pl]); $id = (int) $pdo->lastInsertId(); foreach ($more as $k => $v) $pdo->prepare("UPDATE events SET $k=? WHERE id=?")->execute([$v, $id]); return $id; };
$F = function ($a, $b, $kids, $mar = '', $year = 0, $pl = null) use ($pdo, $T) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)')->execute([$f, $k, $i]); if ($year) $pdo->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?)')->execute(['family', $f, $T('MARR'), $mar, $year, sprintf('%04d-06-15', $year), $pl]); return $f; };
$I = [];
$I['antoine'] = $P('Antoine', 'MAZAUD', 'male', 'deceased', ['occupation' => 'Tisserand']); $E($I['antoine'], 'BIRT', '12 mars 1790', 1790, $tulle); $E($I['antoine'], 'DEAT', '4 janvier 1861', 1861, $tulle); $E($I['antoine'], 'OCCU', '1820', 1820, $tulle, ['title' => 'Tisserand']);
$I['marguerite'] = $P('Marguerite', 'LACOMBE', 'female'); $E($I['marguerite'], 'BIRT', 'vers 1795', 1795, $tulle);
$I['jean'] = $P('Jean', 'MAZAUD', 'male', 'deceased', ['occupation' => 'Maçon']); $E($I['jean'], 'BIRT', '3 février 1820', 1820, $tulle); $E($I['jean'], 'DEAT', '9 mai 1889', 1889, $brive); $E($I['jean'], 'RESI', '1851', 1851, $brive);
$I['marie'] = $P('Marie', 'DURAND', 'female'); $E($I['marie'], 'BIRT', '22 octobre 1825', 1825, $brive); $E($I['marie'], 'DEAT', 'avant 1900', 1899, $brive);
$F($I['antoine'], $I['marguerite'], [$I['jean']], '10 mai 1818', 1818, $tulle);
$I['pierre'] = $P('Pierre', 'MAZAUD', 'male', 'deceased', ['occupation' => 'Facteur']); $E($I['pierre'], 'BIRT', '9 septembre 1850', 1850, $brive); $E($I['pierre'], 'DEAT', '2 mars 1921', 1921, $lim);
$I['louise'] = $P('Louise', 'VALOMBRE', 'female'); $E($I['louise'], 'BIRT', '30 avril 1855', 1855, $lim); $E($I['louise'], 'DEAT', '17 juin 1930', 1930, $lim);
$I['anne'] = $P('Anne', 'MAZAUD', 'female'); $E($I['anne'], 'BIRT', '5 juin 1853', 1853, $brive);
$F($I['jean'], $I['marie'], [$I['pierre'], $I['anne']], '14 février 1848', 1848, $brive);
$I['henri'] = $P('Henri', 'MAZAUD', 'male', 'deceased', ['mort_pour_la_france' => 'no', 'occupation' => 'Instituteur']); $E($I['henri'], 'BIRT', '1 janvier 1880', 1880, $lim); $E($I['henri'], 'DEAT', '3 août 1955', 1955, $paris);
$I['suzanne'] = $P('Suzanne', 'DURAND', 'female'); $E($I['suzanne'], 'BIRT', '12 novembre 1884', 1884, $lim); $E($I['suzanne'], 'DEAT', '1 mai 1968', 1968, $paris);
$F($I['pierre'], $I['louise'], [$I['henri']], '20 juin 1878', 1878, $lim);
$I['paul'] = $P('Paul', 'MAZAUD', 'male'); $E($I['paul'], 'BIRT', '11 novembre 1910', 1910, $lim); $E($I['paul'], 'DEAT', '6 mars 1994', 1994, $paris);
$I['odette'] = $P('Odette', 'MAZAUD', 'female'); $E($I['odette'], 'BIRT', '8 juillet 1912', 1912, $lim); $E($I['odette'], 'DEAT', '19 mars 2001', 2001, $lim);
$F($I['henri'], $I['suzanne'], [$I['paul'], $I['odette']], '2 septembre 1908', 1908, $lim);
$I['simone'] = $P('Simone', 'LACOMBE', 'female'); $E($I['simone'], 'BIRT', '21 janvier 1915', 1915, $paris); $E($I['simone'], 'DEAT', '5 mai 1999', 1999, $paris);
$I['marc'] = $P('Marc', 'MAZAUD', 'male', 'living'); $E($I['marc'], 'BIRT', '14 juillet 1948', 1948, $paris);
$F($I['paul'], $I['simone'], [$I['marc']], '3 juin 1938', 1938, $paris);
$I['claire'] = $P('Claire', 'VALOMBRE', 'female', 'living'); $E($I['claire'], 'BIRT', '2 mai 1951', 1951, $paris);
$I['lea'] = $P('Léa', 'MAZAUD', 'female', 'living'); $E($I['lea'], 'BIRT', '29 février 1980', 1980, $paris);
$I['tom'] = $P('Tom', 'MAZAUD', 'male', 'living', ['is_private' => 1]); $E($I['tom'], 'BIRT', '8 août 1983', 1983, $paris);
$F($I['marc'], $I['claire'], [$I['lea'], $I['tom']], '12 mai 1979', 1979, $paris);
$pdo->prepare('UPDATE persons SET is_start=1 WHERE id=?')->execute([$I['lea']]);
$I['voisin'] = $P('Voisin', 'DURAND', 'unknown', 'unknown', ['outside_genealogy' => 1]); // une fiche sans rien
$pdo->prepare('INSERT INTO notes(entity_type,entity_id,title,body) VALUES(?,?,?,?)')->execute(['person', $I['henri'], 'Souvenir', 'Henri racontait les hivers à Limoges.']);
$pdo->prepare('INSERT INTO notes(entity_type,entity_id,title,body) VALUES(?,?,?,?)')->execute(['person', $I['antoine'], 'Métier', 'Tisserand à Tulle.']);
$pdo->exec("INSERT INTO sources(id,title,author,agency,publication,source_type,url) VALUES(1,'Registres paroissiaux de Tulle (1770–1800)','','AD Corrèze','3 E 271/2','archive',''),(2,'Recensement de Limoges, 1906','','AD Haute-Vienne','6 M 412','archive',''),(3,'« Familles du plateau » (livre, 2004)','DURAND','','','book','')");
foreach ($pdo->query('SELECT id FROM events ORDER BY id LIMIT 12')->fetchAll(PDO::FETCH_COLUMN) as $eid) $pdo->prepare("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(?,'event',?,'vue 14')")->execute([1 + $eid % 3, $eid]);
$md = $pdo->prepare("INSERT INTO media(id,source_type,title,media_type,filename,thumbnail,date_text,document_reference,description) VALUES(?,'local',?,?,?,?,?,?,'')");
foreach ([[1, 'Portrait d’Henri', 'image', 'photo1.png', '1912', ''], [2, 'Registre de Tulle, vue 14', 'document', 'photo2.png', '1790', '3 E 271/2'], [3, 'La place de l’église', 'image', 'photo3.png', 'vers 1905', ''], [4, 'Carte postale', 'postcard', 'photo4.png', '1914', '']] as [$i, $t, $ty, $f, $d, $r]) $md->execute([$i, $t, $ty, $f, $f, $d, $r]);
foreach ([[1, 'henri'], [3, 'henri'], [2, 'antoine'], [4, 'suzanne'], [1, 'suzanne']] as [$m, $k]) $pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([$m, $I[$k]]);
$pdo->prepare('UPDATE persons SET portrait_media_id=1 WHERE id=?')->execute([$I['henri']]);
$pdo->exec("INSERT INTO labels(id,name,color,description) VALUES(1,'À vérifier','#c0392b',''),(2,'Branche de Tulle','#2a6f97','')"); $pdo->prepare("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'person',?),(2,'person',?)")->execute([$I['jean'], $I['antoine']]);
$pdo->prepare("INSERT INTO investigations(id,person_id,title,question,status) VALUES(1,?,'Les parents de Marguerite','D’où vient Marguerite LACOMBE ?','open'),(2,?,'Le régiment d’Henri','','open')")->execute([$I['marguerite'], $I['henri']]);
$pdo->exec("INSERT INTO investigation_items(id,investigation_id,kind,title,status,reminder_due_at) VALUES(1,1,'lead','Les baptêmes de Tulle','to_explore',''),(2,1,'reminder','Écrire aux archives','to_explore','2026-12-01'),(3,2,'lead','Le registre matricule','to_explore','')");
foreach ([['19272', 'Tulle', 1.77, 45.27], ['19146', 'Naves', 1.77, 45.31], ['19136', 'Laguenne', 1.78, 45.24]] as [$ci, $cn, $cx, $cy]) $pdo->prepare('INSERT INTO commune_contours(insee_code,name,geometry_json,min_lon,min_lat,max_lon,max_lat,centroid_lon,centroid_lat) VALUES(?,?,?,?,?,?,?,?,?)')->execute([$ci, $cn, json_encode(['type' => 'Polygon', 'coordinates' => [[[$cx - .03, $cy - .02], [$cx + .03, $cy - .02], [$cx + .03, $cy + .02], [$cx - .03, $cy + .02], [$cx - .03, $cy - .02]]]]), $cx - .03, $cy - .02, $cx + .03, $cy + .02, $cx, $cy]);
$pdo->exec("INSERT INTO commune_neighbors(insee_code,neighbor_insee_code) VALUES('19272','19146'),('19272','19136'),('19146','19272'),('19136','19272')");
$pdo->exec("INSERT INTO battues(id,title,target_type,target_text,start_insee_code,max_level,status) VALUES(1,'Naissance de Marguerite LACOMBE','naissance','vers 1795','19272',1,'open')");
$pdo->prepare("INSERT INTO hypotheses(person_id,type,title,statement,confidence,status) VALUES(?,'date','Née en 1794 ?','L’âge au mariage le laisse penser.','medium','open')")->execute([$I['marguerite']]);
$pdo->exec("INSERT INTO census_records(id,year,place_id,address,status) VALUES(1,1906,$lim,'Rue de la Boucherie','found')");
$pdo->prepare("INSERT INTO census_members(census_id,person_id,display_name,age_text,occupation,household_position,is_primary) VALUES(1,?,'Pierre MAZAUD','56','facteur','chef',1),(1,?,'Louise VALOMBRE','51','','épouse',0),(1,NULL,'Antoine LACOMBE','25','domestique','domestique',0)")->execute([$I['pierre'], $I['louise']]);
$pdo->exec("INSERT INTO graves(id,cemetery_name,city,country) VALUES(1,'Cimetière de Louyat','Limoges','France')"); $pdo->prepare('INSERT INTO grave_persons(grave_id,person_id) VALUES(1,?)')->execute([$I['pierre']]);
$pdo->exec("INSERT INTO archive_digest_entries(place_id,city_name,year_text,record_type,status,archive_reference) VALUES($tulle,'Tulle','1790-1800','naissance','done','2 E 146')");
$pdo->prepare("INSERT INTO cousinades(id,title,ancestor_id,date_text,place_text) VALUES(1,'Cousinade MAZAUD',?,'14 juillet 2027','Tulle')")->execute([$I['antoine']]);
$pdo->exec("INSERT INTO recueils(id,title,reference,place_text) VALUES(1,'Registre de Tulle 1790-1800','2 E 146','Tulle')"); $pdo->exec("INSERT INTO recueil_versions(id,recueil_id,name) VALUES(1,1,'Photos')"); $pdo->exec("INSERT INTO recueil_pages(id,recueil_id,position,label) VALUES(1,1,1,'f° 1'),(2,1,2,'f° 2')"); $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES(1,1,1,2,'page',1)");
$pdo->exec("INSERT INTO family_objects(id,title,kind,description) VALUES(1,'La pendule d’Henri','meuble','Elle retarde.')");
$pdo->exec("INSERT INTO standalone_reminders(title,notes,reminder_mode,reminder_due_at) VALUES('Rappeler la cousine','','on','2026-12-24')");
$pdo->commit();
require_once 'lib/topic_sheets.php'; $I['fiche'] = save_topic_sheet($pdo, ['title' => 'Le métier de tisserand', 'subtitle' => 'Un métier d’autrefois', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => 'Le tisserand travaille chez lui.'], ['type' => 'people', 'title' => 'Mes tisserands', 'ids' => [$I['antoine']]], ['type' => 'dates', 'title' => 'Dates', 'rows' => [['date' => '1801', 'text' => 'Le métier Jacquard']]]]])['id'];
require_once 'lib/pets.php';
$papa = save_pet($pdo, ['data' => ['name' => 'Rex', 'sex' => 'M', 'species' => 'chien', 'birth_date' => '2010'], 'make_person' => 1]); $mama = save_pet($pdo, ['data' => ['name' => 'Belle', 'sex' => 'F', 'species' => 'chien', 'birth_date' => '2011'], 'make_person' => 1]);
$med = save_pet($pdo, ['data' => ['name' => 'Médor', 'sex' => 'M', 'species' => 'chien', 'birth_date' => '12/04/2015', 'birth_place' => 'Limoges', 'sire_id' => $papa['id'], 'dam_id' => $mama['id']], 'make_person' => 1]);
$I['medor'] = (int) $pdo->query("SELECT person_id FROM pets WHERE id=" . (int) $med['id'])->fetchColumn(); $I['rex'] = (int) $pdo->query("SELECT person_id FROM pets WHERE id=" . (int) $papa['id'])->fetchColumn();
echo json_encode(['ids' => $I]);`;

/* ═════ l'app dans un navigateur, avec les relevés ═════ */
async function start(o = {}) {
    const {base: kind = 'famille', w = 1440, h = 900, dark = false, lang = '', workers = 4, menus = true, settings = {}, seed: extraSeed = '', browserArgs = [], context = {}, barres = false} = o; // barres : de vraies barres de défilement, qui prennent leur place (Windows, Linux, Mac à souris) ; sans ça, le navigateur d'essai les cache
    const pw = playwright(); const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) throw new Error('PHP absent');
    if (!pw && o.browser !== false) throw new Error('Playwright absent');
    const tmp = fs.mkdtempSync(path.join(process.env.ROBOT_TMP || os.tmpdir(), 'lcnda-robot-')), data = path.join(tmp, 'd');
    fs.mkdirSync(path.join(data, 'media'), {recursive: true});
    [[200, 180, 150], [210, 200, 180], [150, 170, 190], [180, 200, 160]].forEach((c, i) => fs.writeFileSync(path.join(data, 'media', `photo${i + 1}.png`), png(320, 240, c)));
    const none = 'http://127.0.0.1:9'; // rien vers Internet : ni la page, ni le serveur PHP
    const env = {...process.env, GENEALOGY_DATA_DIR: data, GENEALOGY_MEDIA_DIR: path.join(data, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', PHP_CLI_SERVER_WORKERS: String(workers), ROBOT_BASE: kind,
        http_proxy: none, https_proxy: none, HTTP_PROXY: none, HTTPS_PROXY: none, ...(o.env || {})};
    const php = (code, more = {}) => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env: {...env, ...more}, maxBuffer: 1 << 27}); if (r.status !== 0) throw new Error(String(r.stderr || r.stdout).slice(0, 2000)); return r.stdout; };
    let ids = {};
    if (kind !== 'installation') { const out = php(SEED); try { ids = JSON.parse(out.slice(out.lastIndexOf('{"ids"'))).ids; } catch (e) { throw new Error('base d’essai : ' + out.slice(0, 800)); } }
    if (extraSeed) php(`require 'lib/bootstrap.php'; $pdo = db(); ${extraSeed}`);
    const port = await new Promise(ok => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
    const url = `http://127.0.0.1:${port}/`;
    let proc = null;
    const logFile = path.join(tmp, 'php.log');
    const serve = async () => {
        const fd = fs.openSync(logFile, 'a');
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', fd], detached: true}); fs.closeSync(fd);
        for (let i = 0; i < 300; i++) { try { await fetch(url + 'api.php?action=kiosk_state'); return; } catch (_) { await sleep(100); } }
        throw new Error('le serveur PHP ne répond pas');
    };
    const cut = () => { if (proc) { try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) { /* déjà arrêté */ } proc = null; } }; // le serveur s'arrête d'un coup (panne)
    await serve();
    process.once('exit', cut);
    const B = {kind, tmp, data, ids, url, port, php, root, cut, back: serve, logFile, w, h,
        sql: q => { const r = php(String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec('PRAGMA busy_timeout=20000'); echo json_encode($p->query(getenv('Q'))->fetchAll(PDO::FETCH_NUM));`, {Q: q}); return JSON.parse(r.slice(r.indexOf('['))); },
        integrity: () => { const r = php(String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec('PRAGMA busy_timeout=20000'); echo json_encode([$p->query('PRAGMA integrity_check')->fetchColumn(), $p->query('PRAGMA foreign_key_check')->fetchAll(PDO::FETCH_NUM)]);`); return JSON.parse(r.slice(r.indexOf('['))); }};
    if (o.browser === false) { B.stop = async () => { cut(); fs.rmSync(tmp, {recursive: true, force: true}); }; return B; }

    const browser = await pw.chromium.launch({args: browserArgs, ...(barres ? {ignoreDefaultArgs: ['--hide-scrollbars']} : {})});
    const ctx = await browser.newContext({viewport: {width: w, height: h}, acceptDownloads: true, ...context});
    await ctx.route(u => !u.href.startsWith(url) && /^(https?|wss?):/.test(u.protocol + '//'), r => r.abort());
    await ctx.addInitScript(cfg => {
        try {
            if (cfg.menus && !localStorage.getItem('robot-pret')) { cfg.modules.forEach(k => localStorage.setItem('genealogie-menu-' + k, '1')); localStorage.setItem('robot-pret', '1'); }
            for (const [k, v] of Object.entries(cfg.settings)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
            if (cfg.lang) localStorage.setItem('lcnda-langue', cfg.lang); // (la clé de app-i18n.js : KEY)
        } catch (_) { /* rien */ }
        if (cfg.dark) {
            let v; Object.defineProperty(window, 'LCNDA_SETTINGS', {configurable: true, get: () => v, set: x => { try { if (x && typeof x === 'object') { const d = JSON.parse(x['genealogie-design'] || '{}'); d.preset = 'dark'; x['genealogie-design'] = JSON.stringify(d); } } catch (_) { /* rien */ } v = x; }});
            try { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); } catch (_) { /* rien */ }
        }
        /* ce qu'un clic a changé : la page, le réseau, une fenêtre, un fichier, le presse-papiers, un réglage, la place du curseur… */
        const R = window.__robot = {n: 0, why: {}, toasts: [], bump(k) { this.n++; this.why[k] = (this.why[k] || 0) + 1; }, reset() { this.n = 0; this.why = {}; }};
        const wrap = (o2, k, name) => { const f = o2 && o2[k]; if (typeof f !== 'function') return; try { o2[k] = function (...a) { R.bump(name); return f.apply(this, a); }; } catch (_) { /* rien */ } };
        wrap(window, 'fetch', 'réseau'); wrap(window, 'open', 'fenêtre'); wrap(window, 'print', 'imprimer'); wrap(XMLHttpRequest.prototype, 'send', 'réseau'); wrap(HTMLDialogElement.prototype, 'showModal', 'dialogue'); wrap(HTMLDialogElement.prototype, 'close', 'dialogue');
        wrap(HTMLInputElement.prototype, 'showPicker', 'sélecteur'); wrap(Element.prototype, 'scrollIntoView', 'défilement'); wrap(Element.prototype, 'requestFullscreen', 'plein écran'); wrap(HTMLMediaElement.prototype, 'play', 'lecture'); wrap(window, 'scrollTo', 'défilement');
        try { wrap(navigator.clipboard, 'writeText', 'copie'); wrap(navigator.clipboard, 'write', 'copie'); wrap(navigator.clipboard, 'readText', 'copie'); } catch (_) { /* rien */ }
        wrap(Storage.prototype, 'setItem', 'réglage'); wrap(Storage.prototype, 'removeItem', 'réglage'); wrap(history, 'pushState', 'adresse'); wrap(history, 'replaceState', 'adresse');
        const click0 = HTMLElement.prototype.click; HTMLElement.prototype.click = function () { if (this.tagName === 'A' && this.hasAttribute('download')) R.bump('fichier'); if (this.tagName === 'INPUT' && this.type === 'file') R.bump('sélecteur'); return click0.call(this); };
        document.addEventListener('focusin', () => R.bump('curseur'), true);
        const calm = t => !(t && t.closest && t.closest('.topbar-meta, #lc-infos, .ui-tip, .lc-tip, [data-robot-off]'));
        const seen = new WeakSet();
        const watch = () => new MutationObserver(list => {
            for (const m of list) {
                const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
                if (m.type === 'attributes' && (m.attributeName === 'data-robot' || m.attributeName === 'title' || m.attributeName === 'data-tip')) continue;
                if (calm(t)) R.bump(m.type === 'attributes' ? 'aspect' : 'page');
            }
            document.querySelectorAll('.ui-toast').forEach(n => { if (seen.has(n)) return; seen.add(n); R.toasts.push((n.classList.contains('error') ? 'ERREUR ' : '') + (n.querySelector('.ui-toast-text')?.textContent || n.textContent).trim().slice(0, 300)); });
        }).observe(document.documentElement, {subtree: true, childList: true, attributes: true, characterData: true});
        if (document.documentElement) watch(); else document.addEventListener('DOMContentLoaded', watch);
    }, {menus, modules: ['suivi', 'animaux', 'fiches', 'adn', 'tresors', 'documents', 'catalogue', 'diagrammes', 'donnees', 'recueils', 'villages', 'depouillements', 'agenda', 'calendrier', 'paniers', 'successoral', 'musique', 'jeu', 'comparaison', 'chronologie'], settings, lang, dark});
    Object.assign(B, {browser, ctx});
    const errs = []; const popups = [];
    const attach = page => {
        page.inflight = 0; page.lastNet = Date.now(); page.pend = new Map();
        page.on('request', q => { page.inflight++; page.lastNet = Date.now(); page.pend.set(q, Date.now()); if (q.isNavigationRequest() && q.frame() === page.mainFrame()) { page.navAt = Date.now(); page.navQ = q; } });
        const end = q => { if (!page.pend.delete(q)) return; page.inflight = Math.max(0, page.inflight - 1); page.lastNet = Date.now(); };
        // les réglages envoyés (save_settings) : l'app ne lit pas la réponse, le navigateur ne signale donc jamais leur fin ; la réponse arrivée suffit (sinon « réseau calme » attend 30 s à chaque écran)
        page.on('response', r => { if (/[?&]action=save_settings\b/.test(r.url())) end(r.request()); });
        // page rechargée : le navigateur ne signale pas toujours la fin des demandes de l'ancienne page (même attente de 30 s à chaque écran)
        page.on('framenavigated', f => { if (f !== page.mainFrame() || !page.navQ) return; for (const q of [...page.pend.keys()]) if (q !== page.navQ) end(q); page.navQ = null; }); // la nouvelle page remplace l'ancienne : même une demande partie pendant le rechargement est coupée
        page.on('domcontentloaded', () => { for (const [q, quand] of [...page.pend]) if (quand < (page.navAt || 0)) end(q); });
        page.on('requestfinished', end); page.on('requestfailed', q => { end(q); const f = q.failure()?.errorText || ''; if (q.url().startsWith(url) && !/ERR_ABORTED/.test(f)) errs.push(`requête coupée ${f} ${q.url().slice(url.length, url.length + 160)}`); });
        page.on('pageerror', e => errs.push('JS ' + String(e && e.stack || e).split('\n').slice(0, 4).join(' ⏎ ').slice(0, 600)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push('console ' + m.text().slice(0, 400)); });
        page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(url) && !(r.status() === 404 && OPTIONAL.test(r.url()))) { const q = r.request(); r.text().then(t => errs.push(`HTTP ${r.status()} ${q.method()} ${r.url().slice(url.length, url.length + 200)} → ${t.replace(/\s+/g, ' ').slice(0, 200)}`), () => errs.push(`HTTP ${r.status()} ${q.method()} ${r.url().slice(url.length, url.length + 200)}`)); } });
        page.on('dialog', d => { errs.push(`fenêtre du navigateur (${d.type()}) ${d.message().slice(0, 120)}`); (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
        page.on('popup', p => { popups.push(p.url()); p.close().catch(() => {}); });
        page.on('crash', () => errs.push('la page a planté'));
    };
    B.errs = errs; B.popups = popups;
    B.take = () => errs.splice(0);
    B.openPage = async (hash = '') => {
        const page = await ctx.newPage(); attach(page);
        await page.goto(url + hash, {timeout: 180000, waitUntil: 'commit'});
        if (kind !== 'installation') await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.state.hasRendered, null, {timeout: 180000});
        return page;
    };
    B.page = await B.openPage(o.hash || '');
    B.quiet = async (ms = 400, max = 30000, page = B.page) => { const end = Date.now() + max; while (Date.now() < end) { if (!page.inflight && Date.now() - page.lastNet >= ms) return true; await sleep(40); } return false; };
    B.api = (a, q = {}, page = B.page) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y), [a, q]);
    B.post = (a, body = {}, page = B.page) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}), [a, body]);
    B.raw = (a, body = {}, page = B.page) => page.evaluate(async ([x, y]) => { const r = await fetch('api.php?action=' + x, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({...y, csrf: window.LCNDA_APP.state.csrf})}); return {status: r.status, text: (await r.text()).slice(0, 3000)}; }, [a, body]);
    B.toasts = (page = B.page) => page.evaluate(() => window.__robot.toasts.splice(0));
    B.closeAll = async (page = B.page) => {
        await page.evaluate(() => { document.querySelectorAll('.ui-actmenu, .ui-menu-pop').forEach(x => x.remove()); [...document.querySelectorAll('dialog[open]')].reverse().forEach(d => { try { d.dataset.robotClosing = '1'; d.close(); } catch (_) { /* rien */ } }); document.querySelectorAll('details[open][data-robot-open]').forEach(d => { d.open = false; }); });
        await sleep(60);
        await page.evaluate(() => { [...document.querySelectorAll('dialog[open]')].reverse().forEach(d => { try { d.close(); } catch (_) { /* rien */ } }); });
    };
    B.go = async (hash, page = B.page) => { await B.closeAll(page); await page.evaluate(x => { if (location.hash === x) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; }, hash); await sleep(120); };
    B.look = (page = B.page) => page.evaluate(lookInPage);
    B.stop = async () => { try { await browser.close(); } catch (_) { /* rien */ } cut(); process.removeListener('exit', cut); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) { /* rien */ } };
    return B;
}

/** (dans la page) l'état de ce qu'on voit : débordement, texte raté, ronds qui tournent, fenêtres vides */
function lookInPage() {
    const vis = e => { if (!e.isConnected) return false; if (e.checkVisibility && !e.checkVisibility({checkOpacity: false, checkVisibilityCSS: true})) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const out = {};
    const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    if (sw > innerWidth + 1) {
        out.over = sw; const bad = [];
        for (const e of document.querySelectorAll('#workspace *, #sidebar *, .topbar *')) { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 && r.width > 0 && r.left < innerWidth && vis(e)) { let p = e.parentElement, clip = false; while (p && p !== document.body) { const ov = getComputedStyle(p).overflowX; if (ov !== 'visible' && p.getBoundingClientRect().right <= innerWidth + 1) { clip = true; break; } p = p.parentElement; } if (!clip) { bad.push(e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); if (bad.length > 3) break; } } }
        out.overBy = bad;
    }
    const top = [...document.querySelectorAll('dialog[open]')].filter(vis);
    out.dialogs = top.map(d => {
        const r = d.getBoundingClientRect(), title = (d.querySelector('h1,h2,h3')?.textContent || d.getAttribute('aria-label') || '').trim().slice(0, 80);
        const clone = d.cloneNode(true); clone.querySelectorAll('.modal-head,.modal-actions,script,style,header,footer').forEach(x => x.remove());
        const live = [...d.querySelectorAll('input:not([type=hidden]),select,textarea,img,canvas,svg,video,audio,iframe,button')].filter(e => vis(e) && !e.closest('.modal-head,.modal-actions,header,footer')).length;
        const inner = []; if (r.right > innerWidth + 1 || r.left < -1) inner.push(`fenêtre ${Math.round(r.left)}→${Math.round(r.right)} px`);
        for (const e of d.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (!q.width || !q.height || q.right <= Math.min(innerWidth, r.right) + 2) continue; let p = e.parentElement, clip = false; while (p && p !== d) { if (getComputedStyle(p).overflowX !== 'visible') { clip = true; break; } p = p.parentElement; } if (!clip && vis(e) && getComputedStyle(e).position !== 'fixed') { const dov = getComputedStyle(d).overflowX; inner.push(e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : '') + ` ${Math.round(q.right)}>${Math.round(r.right)}${dov === 'visible' ? '' : ' (' + dov + ')'}`); if (inner.length > 2) break; } }
        return {title, id: d.id || '', cls: d.className, text: clone.textContent.replace(/\s+/g, ' ').trim().length, live, over: inner, sideScroll: d.scrollWidth > d.clientWidth + 1 ? d.scrollWidth - d.clientWidth : 0};
    });
    const txt = [document.querySelector('#workspace'), document.querySelector('#sidebar'), ...top].filter(Boolean).map(e => e.innerText || '').join('\n');
    const m = txt.match(/(^|[^\w-])(undefined|NaN|\[object Object\]|Invalid Date)(?![\w-])/) || txt.match(/(^|\s)((?:Personne|Fiche|personne) (?:#|n°\s?)\d+)/); if (m) out.bad = txt.slice(Math.max(0, m.index - 50), m.index + 60).replace(/\s+/g, ' ');
    const spin = [...document.querySelectorAll('.ui-spinner, .loading-screen, .loading-block, .ui-spin')].filter(e => vis(e) && !e.closest('[data-robot-off]'));
    if (spin.length) out.spin = spin.slice(0, 3).map(e => { const p = e.closest('dialog[open], [data-pblock], section, .card, #sidebar, #workspace'); return (e.textContent || '').trim().slice(0, 60) + ' @' + (p ? p.tagName.toLowerCase() + (p.id ? '#' + p.id : '') + (p.dataset?.pblock ? '[' + p.dataset.pblock + ']' : '') : ''); });
    if (!(document.querySelector('#workspace')?.innerText || '').trim()) out.blank = true;
    out.hash = location.hash; out.module = window.LCNDA_APP?.state?.module || '';
    return out;
}

/** (dans la page) ce qui se clique, avec une signature stable (sans les nombres) */
function clickablesInPage(scope) {
    const vis = e => { if (e.checkVisibility && !e.checkVisibility({checkOpacity: false, checkVisibilityCSS: true})) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
    const dialogs = [...document.querySelectorAll('dialog[open]')], top = dialogs[dialogs.length - 1];
    const roots = scope === 'dialog' ? (top ? [top] : []) : scope === 'menu' ? [...document.querySelectorAll('.ui-actmenu, .ui-menu-pop')] : scope === 'sidebar' ? [document.querySelector('#sidebar')] : scope === 'topbar' ? [document.querySelector('.topbar')] : [document.querySelector('#workspace')];
    const same = {}, out = [], norm = s => String(s || '').replace(/\s+/g, ' ').trim().replace(/\d+/g, '#').slice(0, 70);
    window.__robotSeq = window.__robotSeq || 0;
    for (const r of roots) if (r) for (const e of r.querySelectorAll('button, a[href], summary, [role=button], [role=tab], [role=menuitem], [data-side-value], input[type=checkbox], input[type=radio], select, .is-clickable, [onclick]')) {
        if (!vis(e) || e.disabled || e.getAttribute('aria-disabled') === 'true' || e.closest('[inert]')) continue;
        if (e.tagName === 'A') { const h = e.getAttribute('href') || ''; if (/^https?:/.test(h) && !h.startsWith(location.origin)) continue; }
        const data = [...e.attributes].filter(a => a.name.startsWith('data-') && !/^data-(ui|robot|tip|i18n|lc-tip|shortcut)/.test(a.name)).map(a => a.name.slice(5) + '=' + norm(a.value).slice(0, 40)).sort().join(',');
        const label = norm(e.getAttribute('aria-label') || e.title || e.textContent || e.name || e.id), cls = [...e.classList].filter(c => !/^is-|\d/.test(c)).slice(0, 4).join('.');
        const known = data.split(',').some(d => /=[^#]*[a-z]/i.test(d)) || (e.id && !/\d/.test(e.id)); // la donnée dit ce que fait le bouton ; sinon son texte (4 au plus de la même sorte : une liste de personnes, une seule action)
        const group = [e.tagName.toLowerCase(), e.type && e.tagName === 'INPUT' ? e.type : '', e.id && !/\d/.test(e.id) ? '#' + e.id : '', cls, data].join('|');
        const sig = known ? group : group + '|' + label; if (!known) { same[group] = (same[group] || new Set()).add(label); if (same[group].size > 4) continue; }
        const n = ++window.__robotSeq; e.dataset.robot = n; out.push({n, sig, tag: e.tagName, label: (e.getAttribute('aria-label') || e.textContent || e.title || e.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), pressed: e.classList.contains('is-active') || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-current') === 'page' || e.getAttribute('aria-pressed') === 'true' || (e.type === 'radio' && e.checked)});
    }
    return out;
}

/* ═════ le tour ═════ */
const MODULES = ['dashboard', 'personnes', 'animaux', 'suivi', 'documents', 'catalogue', 'successoral', 'graphiques', 'diagrammes', 'carte', 'listes', 'donnees', 'recueils', 'villages', 'depouillements', 'agenda', 'calendrier', 'chronologie', 'recherche', 'enquetes', 'fiches', 'paniers', 'adn', 'comparaison', 'jeu', 'tresors', 'musique', 'maintenance'];
/** tous les écrans : l'onglet, puis chaque entrée de sa colonne de gauche, puis les fiches et leurs sections */
async function screens(B, only = []) {
    const out = [];
    for (const m of MODULES.filter(x => !only.length || only.includes(x))) {
        await B.go('#' + m); await B.quiet(300, 15000); await sleep(200);
        out.push({id: m, hash: '#' + m});
        const sides = await B.page.evaluate(() => [...document.querySelectorAll('#sidebar-content [data-side-value]')].map(x => x.dataset.sideValue));
        for (const s of [...new Set(sides)]) out.push({id: `${m}/${s}`, hash: '#' + m, side: s});
    }
    if (!only.length || only.includes('personnes')) for (const k of ['henri', 'lea', 'tom', 'voisin', 'medor', 'jean']) if (B.ids[k]) { out.push({id: `fiche ${k}`, hash: `#personnes/${B.ids[k]}`}); if (k === 'henri' || k === 'medor') out.push({id: `fiche ${k}/*`, hash: `#personnes/${B.ids[k]}`, sections: true}); }
    return out;
}
async function show(B, s, page = B.page) {
    await B.go(s.hash, page); await sleep(150);
    if (s.side) {
        await page.waitForFunction(v => [...document.querySelectorAll('#sidebar-content [data-side-value]')].some(x => x.dataset.sideValue === v), s.side, {timeout: 15000}).catch(() => {});
        const ok = await page.evaluate(v => { const el = [...document.querySelectorAll('#sidebar-content [data-side-value]')].find(x => x.dataset.sideValue === v); if (!el) return false; el.click(); return true; }, s.side);
        if (!ok) B.errs.push('entrée de la colonne introuvable'); await sleep(150);
    }
    if (s.section) { await page.evaluate(h => { location.hash = h; }, s.section); await sleep(150); }
}
/** attend que l'écran ait fini, puis relève ce qui ne va pas */
async function inspect(B, page = B.page, {wait = 12000, calm = 350} = {}) {
    await B.quiet(calm, wait, page); let l = await B.look(page);
    const until = Date.now() + wait; while (l.spin && Date.now() < until) { await sleep(400); l = await B.look(page); }
    const out = B.take();
    if (l.spin) out.push('chargement sans fin : ' + l.spin.join(' ; ') + (page.pend.size ? ` (${page.pend.size} requête(s) en route : ${[...page.pend.keys()].slice(0, 3).map(q => q.url().slice(B.url.length, B.url.length + 80)).join(', ')})` : ''));
    if (l.over) out.push(`déborde : ${l.over} px pour ${B.w}${l.overBy?.length ? ' (' + l.overBy.join(', ') + ')' : ''}`);
    if (l.bad) out.push(`texte raté : « ${l.bad} »`);
    if (l.blank) out.push('écran vide');
    for (const d of l.dialogs) { if (!d.text && !d.live) out.push(`fenêtre vide « ${d.title || d.id || d.cls} »`); if (d.over.length) out.push(`fenêtre « ${d.title || d.id || d.cls} » : dépasse (${d.over.join(' ; ')})`); }
    for (const t of await B.toasts(page).catch(() => [])) if (/^ERREUR/.test(t)) out.push('message ' + t);
    return {problems: out, look: l};
}

/* ce que le robot ne presse pas : ce qui quitte la base d'essai, l'ordinateur ou bloque tout (essayé à part, à la main) */
const DANGER = /mode consultation|kiosk|quitter|redémarrer|mot de passe|protéger|verrou|changer de généalogie|mes généalogies|restaurer une sauvegarde|remplacer la base|vider la base|tout effacer|effacer toutes|réinitialiser l’application|plein écran|nouvelle fenêtre|diviser l’écran|enregistrer mon écran|caméra|micro(?!film)|dicter|genealogy-switch|new-window|side-panel|data-kiosk/i;

async function clickAll(B, s, {depth = 1, max = 400, seen = new Set(), left = () => true, note = () => {}, photo = null, openers = []} = {}) {
    const page = B.page; let clicks = 0; const found = [];
    const report = (id, list) => { for (const p of list) { found.push({where: id, what: p}); note({where: id, what: p}); } };
    const settle = async () => { await sleep(50); await B.quiet(140, 6000); };
    const state = () => page.evaluate(() => ({hash: location.hash, dlg: document.querySelectorAll('dialog[open]').length, menu: document.querySelectorAll('.ui-actmenu, .ui-menu-pop').length, side: document.querySelector('#sidebar-content [data-side-value].is-active')?.dataset.sideValue || ''}));
    const home = async () => { await B.closeAll(); await show(B, s); await settle(); };
    const press = async c => {
        const quiet0 = await page.evaluate(async () => { window.__robot.reset(); await new Promise(r => setTimeout(r, 70)); return window.__robot.n; });
        const r = await page.evaluate(n => { const e = document.querySelector(`[data-robot="${n}"]`); if (!e || !e.isConnected) return null; e.scrollIntoView({block: 'center', inline: 'nearest'}); const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); window.__robot.reset(); if (e.tagName === 'SELECT') { const o = [...e.options].filter(x => !x.disabled); if (o.length > 1) { e.value = o[(e.selectedIndex + 1) % o.length]?.value ?? o[0].value; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); } } else e.click(); return {covered: !!t && t !== e && !e.contains(t) && !t.contains(e) && !t.closest('label')?.contains(e) ? (t.tagName + '.' + (typeof t.className === 'string' ? t.className : '')).slice(0, 60) : ''}; }, c.n);
        if (!r) return null;
        let fx = {n: 0, why: {}}; for (const d of [40, 80, 150, 300, 700, 900]) { await sleep(d); fx = await page.evaluate(() => ({n: window.__robot.n, why: window.__robot.why})).catch(() => ({n: 1, why: {page: 1}})); if (fx.n > quiet0) break; }
        return {...r, fx, quiet0};
    };
    const levels = async (path0, scope, d, steps = []) => {
        const list = (await page.evaluate(clickablesInPage, scope)).filter(c => { const k = (scope === 'dialog' ? 'd|' : scope === 'menu' ? 'm|' : s.id + '|') + c.sig; if (seen.has(k)) return false; if (DANGER.test(c.label + ' ' + c.sig)) return false; return true; });
        for (const c of list) {
            if (!left() || clicks >= max) return;
            const k = (scope === 'dialog' ? 'd|' : scope === 'menu' ? 'm|' : s.id + '|') + c.sig; if (seen.has(k)) continue; seen.add(k);
            const id = `${s.id} › ${[...path0, c.label || c.sig.slice(0, 60)].join(' › ')}`;
            // l'élément a pu être redessiné : on le retrouve par sa signature
            let cur = c; const alive = await page.evaluate(n => { const e = document.querySelector(`[data-robot="${n}"]`); return !!e && e.isConnected && (!e.checkVisibility || e.checkVisibility()); }, c.n);
            if (!alive) { const again = (await page.evaluate(clickablesInPage, scope)).find(x => x.sig === c.sig); if (!again) continue; cur = again; }
            B.take(); const before = await state(); clicks++;
            const r = await press(cur); if (!r) continue;
            await settle();
            const {problems, look} = await inspect(B, page, {wait: 8000, calm: 120});
            if (!r.fx.n && !r.quiet0 && !cur.pressed) problems.push('bouton sans effet');
            if (r.covered && scope !== 'menu') problems.push(`recouvert par ${r.covered}`);
            if (problems.length) { report(id, problems); if (photo) await photo(id); }
            const after = await state();
            const opened = after.dlg > before.dlg, menu = after.menu > before.menu;
            const here = [...steps, [scope, cur.sig]]; if (opened) { const f = await page.evaluate(formInPage, ['info']).catch(() => null); if (f && !openers.some(o => o.title === f.title && o.fields.join() === f.fields.join())) openers.push({screen: s.id, steps: here, ...f}); }
            if ((opened || menu) && d > 1) await levels([...path0, c.label], opened ? 'dialog' : 'menu', d - 1, here);
            else if (menu) await levels([...path0, c.label], 'menu', 1, here);
            // revenir : Échap d'abord (comme une personne), puis de force
            if (opened || menu) {
                for (let i = 0; i < 4; i++) { const st = await state(); if (st.dlg <= before.dlg && st.menu <= before.menu) break; await page.keyboard.press('Escape'); await sleep(160); }
                const st = await state(); if (st.dlg > before.dlg) { const t = (await B.look()).dialogs.map(x => x.title || x.id || x.cls); report(id, [`Échap ne ferme pas : ${t.join(' + ')}`]); }
            }
            const st = await state();
            if (scope === 'dialog' || scope === 'menu') { if (st.dlg < before.dlg || (scope === 'menu' && st.menu < before.menu) || st.hash !== before.hash) return; if (st.dlg > before.dlg) await page.evaluate(n => { const l = [...document.querySelectorAll('dialog[open]')]; while (l.length > n) l.pop().close(); }, before.dlg); }
            else if (st.hash !== before.hash || st.side !== before.side || st.dlg || look.module !== (s.hash.slice(1).split('/')[0] === 'animaux' ? 'personnes' : s.hash.slice(1).split('/')[0])) await home();
        }
    };
    const inPage = await page.evaluate(formInPage, ['info']).catch(() => null); if (inPage && !inPage.dialog && !openers.some(o => o.title === inPage.title && o.fields.join() === inPage.fields.join())) openers.push({screen: s.id, steps: [], ...inPage}); // un formulaire posé dans l'écran
    await levels([], 'workspace', depth);
    return {clicks, found};
}

/** refait le chemin d'un clic (écran, puis boutons retrouvés par leur signature) ; vrai si tout s'est ouvert */
async function replay(B, s, steps) {
    await B.closeAll(); await show(B, s); await B.quiet(200, 8000);
    for (const [scope, sig] of steps) {
        let c = null; for (let i = 0; i < 12 && !c; i++) { c = (await B.page.evaluate(clickablesInPage, scope)).find(x => x.sig === sig); if (!c) await sleep(150); }
        if (!c) return false;
        await B.page.evaluate(n => { const e = document.querySelector(`[data-robot="${n}"]`); e.scrollIntoView({block: 'center'}); e.click(); }, c.n); await sleep(200); await B.quiet(200, 6000);
    }
    return !steps.length || B.page.evaluate(() => !!document.querySelector('dialog[open]')); // sans bouton : un formulaire posé dans l'écran
}

/* ═════ la personne maladroite devant une fenêtre de saisie ═════ */
/** (dans la page) la saisie en cours : la dernière fenêtre ouverte, sinon un formulaire posé dans l'écran. what : 'info' | 'fill' | 'submit' | 'kept' */
function formInPage([what, arg]) {
    const vis = e => { if (!e.isConnected || (e.checkVisibility && !e.checkVisibility({checkVisibilityCSS: true}))) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
    const dlg = [...document.querySelectorAll('dialog[open]')].pop();
    const box = dlg || [...document.querySelectorAll('#workspace form, #sidebar form')].find(f => vis(f) && f.querySelector('textarea, input:not([type=hidden])'));
    const texts = r => [...r.querySelectorAll('input, textarea')].filter(e => vis(e) && !e.disabled && !e.readOnly && !e.closest('.pk') && (e.tagName === 'TEXTAREA' || /^(text|search|url|email|tel|number|date|)$/.test(e.getAttribute('type') || '')));
    if (what === 'kept') { const all = [...document.querySelectorAll('input, textarea, [contenteditable=true]')].filter(e => e.isConnected && (dlg ? dlg.contains(e) : true)); return {open: !!dlg, kept: all.some(e => String(e.value ?? e.textContent ?? '').includes(arg)), errors: [...document.querySelectorAll('.is-invalid, .field-error, .ui-field-error, .lc-conflict')].filter(vis).map(e => (e.textContent || e.name || '').trim().slice(0, 100)).slice(0, 3), busy: !!document.querySelector('.is-busy, [aria-busy=true]')}; }
    if (!box) return null;
    const list = texts(box);
    const btn = [...box.querySelectorAll('button[type=submit], .modal-actions button, button:not([type])')].filter(b => vis(b) && b.value !== 'cancel' && !b.matches('[data-h-close],[data-close],[data-cb-cancel],[data-ask-cancel],.icon-button') && !/^\s*(Annuler|Fermer|×|Supprimer)\s*$/.test(b.textContent)).pop();
    if (what === 'info') return btn && list.length ? {fields: list.map(e => (e.name || e.id || e.placeholder || e.tagName) + (e.maxLength > 0 ? '≤' + e.maxLength : '')), submit: btn.textContent.trim().slice(0, 50), title: (box.querySelector('h1,h2,h3')?.textContent || '').trim().slice(0, 80), dialog: !!dlg} : null;
    if (what === 'fill') {
        const {mark, long, empty} = arg, out = [];
        list.forEach((e, i) => {
            const t = e.getAttribute('type') || ''; let v = empty ? '' : long ? 'DEB' + mark + i + ' ' + 'é '.repeat(long / 2) + 'FIN' + mark + i : mark + ' ' + i;
            if (!empty) { if (t === 'number') v = '12'; else if (t === 'date') v = '1901-02-03'; else if (t === 'url' || /url|https?:/i.test(e.name + e.placeholder)) v = 'https://exemple.org/' + mark; else if (t === 'email' || /mail/i.test(e.name)) v = mark + '@exemple.org'; else if (/date|year|année|from|to$/i.test(e.name || '') && t !== 'search') v = '1901'; }
            if (e.maxLength > 0) v = v.slice(0, e.maxLength); // ce que le navigateur garde d'un collage
            Object.getOwnPropertyDescriptor(e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(e, v);
            e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true}));
            if (long && v.startsWith('DEB') && v.endsWith('FIN' + mark + i)) out.push([mark + i, e.name || e.id || e.placeholder || e.tagName]);
        });
        return out;
    }
    if (what === 'submit') { if (!btn) return false; for (let i = 0; i < (arg || 1); i++) btn.click(); return true; }
    return null;
}
/** toute la base, une empreinte par ligne (sans les dates de modification ni les journaux) */
const DUMP = String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec('PRAGMA busy_timeout=20000'); $out = [];
foreach ($p->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%fts%' AND name NOT LIKE '%change%' AND name NOT LIKE 'search%' AND name NOT LIKE '%cache%' AND name NOT LIKE '%journal%' AND name NOT LIKE '%history%' AND name NOT LIKE '%versions%' AND name NOT LIKE '%trash%' AND name NOT LIKE '%deleted%' AND name NOT IN ('app_settings','app_migrations')")->fetchAll(PDO::FETCH_COLUMN) as $t) {
 $rows = []; foreach ($p->query("SELECT * FROM \"$t\"")->fetchAll(PDO::FETCH_ASSOC) as $r) { unset($r['updated_at'], $r['last_opened_at'], $r['last_viewed_at']); $rows[] = substr(md5(json_encode($r, JSON_PARTIAL_OUTPUT_ON_ERROR)), 0, 12); } if ($rows) $out[$t] = $rows; }
echo 'R:'.json_encode($out);`;
const FIND = String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec('PRAGMA busy_timeout=20000'); $k = getenv('Q'); $out = [];
foreach ($p->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%fts%' AND name NOT LIKE '%change%' AND name NOT LIKE 'search%' AND name NOT LIKE '%cache%'")->fetchAll(PDO::FETCH_COLUMN) as $t)
 foreach ($p->query("PRAGMA table_info(\"$t\")")->fetchAll(PDO::FETCH_ASSOC) as $c) { $n = $c['name']; $q = $p->prepare("SELECT length(\"$n\"), instr(\"$n\", ?) > 0 FROM \"$t\" WHERE instr(\"$n\", ?) > 0 LIMIT 5"); $q->execute(["FIN$k", "DEB$k"]); foreach ($q->fetchAll(PDO::FETCH_NUM) as $r) $out[] = [$t.'.'.$n, (int) $r[0], (bool) $r[1]]; }
echo 'R:'.json_encode($out);`;
let markN = 100;
/** reopen() rouvre la même fenêtre ; rend la liste des défauts : texte perdu, envoi en double, fenêtre fermée pendant l'écriture, texte coupé sans un mot */
async function clumsyForm(B, reopen, {parts = ['panne', 'double', 'long', 'vide']} = {}) {
    const page = B.page, out = []; const F = (w, a) => page.evaluate(formInPage, [w, a]).catch(() => null);
    const info = await F('info'); if (!info) return null;
    const api = '**/api.php*'; const only = parts.filter(p => p);
    const settle = async (max = 5000) => { await sleep(120); await B.quiet(200, max); };
    for (const part of only) {
        if (part !== only[0]) { await B.closeAll(); if (!await reopen()) { out.push(`${part} : la fenêtre ne se rouvre pas`); break; } await settle(); if (!await F('info')) break; }
        const mark = 'Zq' + (++markN) + 'x'; await B.toasts(); B.take(); const posts = [];
        if (part === 'vide') {
            await F('fill', {mark, empty: true}); await page.evaluate(() => window.__robot.reset()); await F('submit'); await settle();
            const k = await F('kept', mark), said = await B.toasts(); const fx = await page.evaluate(() => window.__robot.n);
            if (k?.open && !said.length && !k.errors.length && !fx) out.push('champs vides : le bouton ne dit rien'); for (const e of B.take()) out.push('champs vides : ' + e); for (const t of said) if (/forme attendue|erreur de la base|undefined|Cannot read|is not a function/i.test(t)) out.push('champs vides : ' + t);
            continue;
        }
        if (part === 'panne') {
            const cut = async r => (r.request().method() === 'POST' ? (posts.push(r.request().url()), r.abort('connectionrefused')) : r.continue());
            await page.route(api, cut); await F('fill', {mark}); await F('submit'); await settle(); const said = await B.toasts(), k = await F('kept', mark); await page.unroute(api, cut);
            const err = B.take().filter(e => !/requête coupée/.test(e)); for (const e of err) out.push('serveur coupé : ' + e);
            if (posts.length && !k?.kept) out.push(`serveur coupé : la saisie est perdue (${said.join(' | ') || 'aucun message'})`);
            else if (posts.length && !said.length && !k.errors.length) out.push('serveur coupé : aucun message');
            if (k?.busy) out.push('serveur coupé : le bouton reste « en cours »');
            continue;
        }
        const slow = async r => { if (r.request().method() !== 'POST') return r.continue(); posts.push([r.request().url().split('action=')[1]?.split('&')[0], (r.request().postData() || '').replace(/"csrf":"[^"]*"/, '')]); if (part === 'double') await sleep(450); return r.continue().catch(() => {}); };
        await page.route(api, slow);
        if (part === 'double') {
            await F('fill', {mark}); await F('submit', 3); await sleep(60); await F('submit', 2); await sleep(120); const flying = posts.length; await page.keyboard.press('Escape'); await sleep(80); const k = await F('kept', mark); if (flying && info.dialog && k && !k.open) out.push('Échap pendant l’enregistrement : la fenêtre se ferme sans attendre');
            await settle(8000); const seen = {}; for (const [a, b] of posts) { const key = a + ' ' + b; seen[key] = (seen[key] || 0) + 1; } for (const [key, n] of Object.entries(seen)) if (n > 1) out.push(`clics répétés : « ${key.split(' ')[0]} » envoyé ${n} fois`);
        } else { const sent = await F('fill', {mark, long: 100000}); await F('submit'); await settle(15000); const said = await B.toasts(); const refused = said.some(t => /^ERREUR/.test(t)) || (await F('kept', mark))?.errors.length;
            if (!refused && posts.length) for (const [m, name] of sent || []) { const w = JSON.parse(B.php(FIND, {Q: m}).split('R:')[1]); if (w.length && !w.some(x => x[2])) out.push(`100 000 signes dans « ${name} » : coupé à ${w[0][1]} sans un mot (${w[0][0]})`); else if (!w.length) out.push(`100 000 signes dans « ${name} » : pas gardé, sans un mot`); }
            for (const t of said) if (/forme attendue|erreur de la base/.test(t)) out.push('100 000 signes : ' + t); }
        await page.unroute(api, slow); for (const e of B.take()) if (!/HTTP 4\d\d/.test(e)) out.push(`${part} : ${e}`);
    }
    await B.closeAll();
    return {info, out};
}

/* ═════ les gestes maladroits (--partie=gestes --gestes=reglages,decocher…) ═════ */
const JUNK = ['{', 'null', '[]', '{}', '"x"', '-1', '99999', 'true', '[null]', '{"a":null}', '[{"id":null}]', '""', '0', '💥', '[["a"]]', '{"order":"x","hidden":5}'];
/** tous les réglages que l'app garde dans le navigateur (lus dans son code) */
const settingKeys = () => { const dir = path.join(root, 'assets/js'); return [...new Set(fs.readdirSync(dir).filter(f => f.endsWith('.js')).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').match(/(?<=['"`])genealogie-[a-z0-9-]*[a-z0-9](?=['"`])/g) || []))].sort(); };
const MAIN = ['#dashboard', '#personnes/8', /* Henri, dans la base « famille » */ '#graphiques', '#listes', '#recherche', '#enquetes', '#fiches', '#documents', '#donnees', '#animaux', '#agenda', '#diagrammes', '#maintenance'];
const patience = () => Math.max(1, Math.min(4, os.loadavg()[0] / os.cpus().length / 3)); // machine chargée : l'app met parfois 100 s à s'ouvrir, ce n'est pas un défaut
const reload = async (B, wait = 90000 * patience()) => { await B.page.reload({waitUntil: 'commit', timeout: 60000}); await B.page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.state.hasRendered, null, {timeout: wait}); await B.quiet(400, 20000); };
const depth = B => B.page.evaluate(() => document.querySelectorAll('dialog[open]').length);
const GESTES = {
    /** des réglages abîmés (importés, d'une vieille version…) : l'app s'ouvre et chaque écran se montre */
    async reglages(B, bad, o) {
        const keys = settingKeys(); let seed = Number(o.graine || 1);
        for (let round = 0; round < Number(o.tours || 3); round++) {
            const set = {}; for (const k of keys) { seed = (seed * 1103515245 + 12345) % 2147483648; set[k] = JUNK[Math.floor(seed / 7) % JUNK.length]; }
            await B.page.evaluate(s => { localStorage.clear(); localStorage.setItem('robot-pret', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, set); B.take();
            try { await reload(B); } catch (e) { bad(`réglages abîmés, tour ${round + 1}`, `l’app ne s’ouvre plus (${Math.round(90 * patience())} s) : ${B.take().slice(0, 4).join(' ; ') || 'aucune erreur dans la console'}`); await B.page.evaluate(() => localStorage.clear()); await reload(B); continue; }
            for (const e of B.take()) bad(`réglages abîmés, tour ${round + 1}, ouverture`, e);
            for (const h of MAIN) { await B.go(h); const r = await inspect(B, B.page, {wait: 8000}); for (const p of r.problems) bad(`réglages abîmés, tour ${round + 1}, ${h}`, p); if (!o.left()) return; }
        }
        await B.page.evaluate(() => { localStorage.clear(); }); await reload(B);
    },
    /** tout décocher dans tous les écrans de Réglages, rouvrir l'app, puis chercher à revenir */
    async decocher(B, bad, o) {
        const list = await screens(B, ['maintenance']); let n = 0;
        for (const s of list) {
            await show(B, s); await B.quiet(200, 8000);
            n += await B.page.evaluate(async src => { const no = new RegExp(src, 'i'); let k = 0; for (const c of [...document.querySelectorAll('#workspace input[type=checkbox]')]) { if (!c.isConnected || !c.checked || c.disabled) continue; const l = (c.closest('label')?.textContent || '') + ' ' + (c.getAttribute('aria-label') || '') + ' ' + (c.title || '') + ' ' + c.name; if (no.test(l)) continue; c.click(); k++; await new Promise(r => setTimeout(r, 5)); } return k; }, DANGER.source);
            const r = await inspect(B, B.page, {wait: 5000}); for (const p of r.problems) bad(`tout décocher, ${s.id}`, p); if (!o.left()) return;
        }
        console.log(`  ${n} cases décochées dans ${list.length} écrans`);
        await reload(B); for (const e of B.take()) bad('tout décoché, ouverture', e);
        const nav = await B.page.evaluate(() => [...document.querySelectorAll('.main-nav .nav-item')].filter(b => b.getClientRects().length).map(b => b.dataset.module || b.textContent.trim()));
        console.log('  onglets encore là : ' + nav.join(', ')); if (!nav.includes('maintenance')) bad('tout décoché', 'plus d’onglet Réglages : impossible de revenir');
        for (const h of MAIN) { await B.go(h); const r = await inspect(B, B.page, {wait: 8000}); for (const p of r.problems) bad(`tout décoché, ${h}`, p); const t = await B.page.evaluate(() => (document.querySelector('#workspace')?.innerText || '').replace(/\s+/g, ' ').trim()); if (t.length < 60) bad(`tout décoché, ${h}`, `presque rien à l’écran : « ${t} »`); if (o.photo) await o.photo('decoche_' + h); if (!o.left()) return; }
    },
    /** changer d'écran sans attendre : le dernier choisi reste, rien d'un écran quitté ne vient par-dessus */
    async vite(B, bad, o) {
        const text = () => B.page.evaluate(() => (document.querySelector('#workspace')?.innerText || '').replace(/\d+\s*(ms|s)\b/g, '').replace(/\s+/g, ' ').trim());
        const mods = ['dashboard', 'graphiques', 'listes', 'personnes', 'enquetes', 'recherche', 'fiches', 'documents', 'donnees', 'agenda', 'maintenance'];
        for (let i = 0; i < 6 && o.left(); i++) {
            const last = mods[(i * 4 + 2) % mods.length];
            await B.page.evaluate(async ([list, end]) => { for (const m of [...list, end]) { document.querySelector(`.main-nav [data-module="${m}"]`)?.click(); await new Promise(r => setTimeout(r, 25 + (m.length * 17) % 90)); } }, [mods, last]);
            const r = await inspect(B, B.page, {wait: 12000}); for (const p of r.problems) bad(`onglets à toute vitesse, fin sur ${last}`, p);
            if (r.look.module !== last) bad(`onglets à toute vitesse, fin sur ${last}`, `l’app montre ${r.look.module}`);
            const a = await text(); await B.go('#' + (last === 'dashboard' ? 'listes' : 'dashboard')); await B.quiet(300, 8000); await B.go('#' + last); await inspect(B); const b = await text();
            if (a.slice(0, 160) !== b.slice(0, 160)) bad(`onglets à toute vitesse, fin sur ${last}`, `l’écran n’est pas celui attendu : « ${a.slice(0, 90)} » au lieu de « ${b.slice(0, 90)} »`);
        }
        for (const m of ['listes', 'graphiques', 'recherche', 'maintenance']) {
            if (!o.left()) return; await B.go('#' + m); await B.quiet(300, 10000);
            const last = await B.page.evaluate(async () => { const v = [...document.querySelectorAll('#sidebar-content [data-side-value]')].map(x => x.dataset.sideValue); const pick = []; for (let i = 0; i < Math.min(24, v.length); i++) pick.push(v[(i * 7 + 3) % v.length]); for (const x of pick) { [...document.querySelectorAll('#sidebar-content [data-side-value]')].find(e => e.dataset.sideValue === x)?.click(); await new Promise(r => setTimeout(r, 30)); } return pick.pop(); });
            const r = await inspect(B, B.page, {wait: 15000}); for (const p of r.problems) bad(`colonne de ${m} à toute vitesse, fin sur ${last}`, p); const a = await text();
            await B.go('#dashboard'); await B.quiet(200, 8000); await show(B, {hash: '#' + m, side: last}); await inspect(B); const b = await text();
            if (a.slice(0, 160) !== b.slice(0, 160)) bad(`colonne de ${m} à toute vitesse, fin sur ${last}`, `l’écran n’est pas celui attendu : « ${a.slice(0, 90)} » au lieu de « ${b.slice(0, 90)} »`);
        }
    },
    /** le serveur s'arrête pendant qu'on navigue, puis revient : un message, pas de rond sans fin, et tout remarche */
    async coupure(B, bad, o) {
        await B.go('#dashboard'); await B.quiet(300, 10000); B.cut(); await sleep(200); B.take(); await B.toasts();
        for (const h of MAIN.slice(1)) {
            await B.go(h); await sleep(1500); await B.quiet(300, 6000); const l = await B.look(), said = await B.toasts(), t = await B.page.evaluate(() => (document.querySelector('#workspace')?.innerText || '').replace(/\s+/g, ' ').trim());
            for (const e of B.take()) if (!/requête coupée|Pas de connexion avec LCNDA/.test(e)) bad(`serveur coupé, ${h}`, e); // le journal de la console dit la panne : voulu
            if (l.spin) bad(`serveur coupé, ${h}`, 'rond qui tourne sans fin : ' + l.spin.join(' ; ')); if (l.blank) bad(`serveur coupé, ${h}`, 'écran vide');
            const alone = /^#(listes|recherche|diagrammes)$/.test(h); // ces trois-là s'affichent sans rien lire sur le serveur
            if (!alone && !/serveur|réessayer|répond|connexion/i.test(t + said.join(' '))) bad(`serveur coupé, ${h}`, `aucun message : « ${t.slice(0, 100)} »`);
        }
        await B.back(); for (const h of MAIN) { await B.go(h); const r = await inspect(B, B.page, {wait: 10000}); for (const p of r.problems) if (!/^message/.test(p)) bad(`serveur revenu, ${h}`, p); const t = await B.page.evaluate(() => document.querySelector('#workspace')?.innerText || ''); if (/ne répond pas|serveur local/i.test(t)) bad(`serveur revenu, ${h}`, 'l’écran montre encore la panne'); if (!o.left()) return; }
    },
    /** des fenêtres empilées : chacune se ferme avec Échap, l'une après l'autre, et l'écran redevient utilisable */
    async pile(B, bad, o) {
        for (const h of ['#personnes/8', '#listes', '#enquetes', '#maintenance']) {
            if (!o.left()) return; await B.go(h); await B.quiet(300, 10000); const path0 = []; const tried = new Set();
            for (let level = 0; level < 6; level++) {
                const n0 = await depth(B); let up = false; const list = (await B.page.evaluate(clickablesInPage, n0 ? 'dialog' : 'workspace')).filter(c => !DANGER.test(c.label + ' ' + c.sig) && !/fermer|annuler|×|enregistrer|supprimer|valider|cancel/i.test(c.label + c.sig) && !tried.has(c.sig)).slice(0, 25);
                for (const c of list) { tried.add(c.sig); await B.page.evaluate(n => document.querySelector(`[data-robot="${n}"]`)?.click(), c.n); await sleep(220); const n = await depth(B); if (n > n0) { path0.push(c.label); up = true; break; } if (n < n0) break; }
                if (!up) break;
            }
            const n = await depth(B); console.log(`  ${h} : ${n} fenêtre(s) empilée(s) — ${path0.join(' › ')}`); await B.quiet(200, 6000);
            for (const p of (await inspect(B, B.page, {wait: 4000})).problems) bad(`fenêtres empilées, ${h} › ${path0.join(' › ')}`, p);
            for (let i = 0; i < n * 2 && await depth(B); i++) { const a = await depth(B); await B.page.keyboard.press('Escape'); await sleep(200); const b = await depth(B); if (b < a - 1) bad(`fenêtres empilées, ${h}`, `un seul Échap ferme ${a - b} fenêtres`); }
            const left = await depth(B); if (left) bad(`fenêtres empilées, ${h} › ${path0.join(' › ')}`, `${left} fenêtre(s) restent après Échap`); await B.closeAll();
            const free = await B.page.evaluate(() => { const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return {ok: !!t?.closest('#workspace, #sidebar, .topbar'), what: t ? t.tagName + '.' + t.className : '', inert: document.querySelectorAll('#workspace[inert], main[inert], body[inert]').length, lock: getComputedStyle(document.body).overflow}; });
            if (!free.ok || free.inert) bad(`fenêtres empilées, ${h}`, `l’écran reste bloqué : ${JSON.stringify(free)}`);
        }
    },
    /** une toute petite fenêtre (ou un zoom très fort) : le bouton du bas de chaque fenêtre reste accessible */
    async minuscule(B, bad, o) {
        const size = B.page.viewportSize(); await B.page.setViewportSize({width: Number(o.l || 320), height: Number(o.h || 380)});
        for (const h of ['#personnes/8', '#dashboard', '#listes', '#documents', '#enquetes', '#fiches', '#agenda', '#maintenance']) {
            if (!o.left()) break; await B.go(h); const r = await inspect(B, B.page, {wait: 8000}); for (const p of r.problems) bad(`320 × 380, ${h}`, p); const seen = new Set(); let k = 0;
            for (const c of (await B.page.evaluate(clickablesInPage, 'workspace')).filter(c => c.tag === 'BUTTON' && !DANGER.test(c.label + ' ' + c.sig)).slice(0, 60)) {
                if (k >= Number(o.max || 9) || !o.left()) break; const alive = await B.page.evaluate(n => { const e = document.querySelector(`[data-robot="${n}"]`); if (!e || !e.isConnected) return false; e.click(); return true; }, c.n); if (!alive) break; await sleep(250);
                if (!await depth(B)) { if (await B.page.evaluate(x => location.hash !== x, h)) { await B.go(h); await B.quiet(200, 6000); break; } continue; } await B.quiet(150, 4000); k++;
                const v = await B.page.evaluate(async () => { const d = [...document.querySelectorAll('dialog[open]')].pop(), out = []; const r = d.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) out.push(`fenêtre ${Math.round(r.left)}→${Math.round(r.right)} px`);
                    const bs = [...d.querySelectorAll('button')].filter(b => b.checkVisibility?.() && b.getBoundingClientRect().width > 1), last = bs[bs.length - 1], close = d.querySelector('[data-h-close], [value=cancel], .icon-button');
                    for (const [name, b] of [['dernier bouton', last], ['fermer', close]]) { if (!b) continue; b.scrollIntoView({block: 'nearest'}); await new Promise(r2 => setTimeout(r2, 60)); const q = b.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (q.bottom > innerHeight + 2 || q.top < -2 || q.right > innerWidth + 2 || !(t && (b.contains(t) || t.contains(b)))) out.push(`${name} « ${(b.textContent || b.title).trim().slice(0, 30)} » hors d’atteinte (${Math.round(q.left)},${Math.round(q.top)} ${t ? t.tagName + '.' + String(t.className).slice(0, 30) : 'rien'})`); }
                    return {title: (d.querySelector('h1,h2,h3')?.textContent || d.id || '').trim().slice(0, 60), out}; });
                if (!seen.has(v.title)) { seen.add(v.title); for (const x of v.out) bad(`320 × 380, ${h} › « ${v.title} »`, x); if (v.out.length && o.photo) await o.photo('mini_' + v.title); }
                await B.closeAll();
            }
        }
        await B.page.setViewportSize(size);
    },
    /** au clavier seul : le curseur se voit, n'est jamais coincé, une fenêtre le garde puis le rend */
    async clavier(B, bad, o) {
        const who = () => B.page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return {id: 'body'}; const r = e.getBoundingClientRect(), s = getComputedStyle(e), d = [...document.querySelectorAll('dialog[open]')].pop(); return {id: (e.tagName + '#' + e.id + '.' + String(e.className?.baseVal ?? e.className).slice(0, 50) + '|' + (e.getAttribute('aria-label') || e.textContent || e.name || '').replace(/\s+/g, ' ').trim().slice(0, 30)), seen: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' || e.matches('input,select,textarea'), inDialog: !d || d.contains(e), key: e.dataset.kbd || (e.dataset.kbd = String(Math.random()))}; });
        for (const h of ['#dashboard', '#personnes/8', '#listes', '#maintenance']) {
            if (!o.left()) return; await B.go(h); await B.quiet(300, 10000); await B.page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); }); const dark = new Set(), blind = new Set(); let same = 0, prev = '';
            for (let i = 0; i < 90; i++) { await B.page.keyboard.press('Tab'); const w = await who(); if (w.key && w.key === prev) { if (++same === 3) { bad(`clavier seul, ${h}`, `le curseur reste coincé sur ${w.id}`); break; } } else same = 0; prev = w.key || ''; if (w.id !== 'body') { if (!w.seen) blind.add(w.id); else if (!w.ring) dark.add(w.id); } }
            for (const x of [...blind].slice(0, 6)) bad(`clavier seul, ${h}`, `le curseur va sur un élément qu’on ne voit pas : ${x}`); for (const x of [...dark].slice(0, 6)) bad(`clavier seul, ${h}`, `on ne voit pas où est le curseur : ${x}`);
        }
        await B.go('#personnes/8'); await B.quiet(300, 8000); const btn = (await B.page.evaluate(clickablesInPage, 'workspace')).filter(c => c.tag === 'BUTTON' && /ajouter|modifier|✎|＋/i.test(c.label)).slice(0, 12);
        for (const c of btn) {
            if (!o.left()) return; const ok = await B.page.evaluate(n => { const e = document.querySelector(`[data-robot="${n}"]`); if (!e?.isConnected) return false; e.focus(); return document.activeElement === e; }, c.n); if (!ok) continue; await B.page.keyboard.press('Enter'); await sleep(400); if (!await depth(B)) { await B.closeAll(); continue; }
            await B.quiet(200, 4000); let w = await who(); if (w.id === 'body' || !w.inDialog) bad(`clavier seul, « ${c.label} »`, `la fenêtre ouverte n’a pas le curseur (${w.id})`);
            for (let i = 0; i < 40; i++) { await B.page.keyboard.press('Tab'); w = await who(); if (w.id !== 'body' && !w.inDialog) { bad(`clavier seul, « ${c.label} »`, `le curseur sort de la fenêtre : ${w.id}`); break; } }
            for (let i = 0; i < 4 && await depth(B); i++) { await B.page.keyboard.press('Escape'); await sleep(150); } if (await depth(B)) bad(`clavier seul, « ${c.label} »`, 'Échap ne ferme pas'); else { const back = await B.page.evaluate(n => document.activeElement === document.querySelector(`[data-robot="${n}"]`) || document.activeElement === document.body && !document.querySelector(`[data-robot="${n}"]`), c.n); if (!back) bad(`clavier seul, « ${c.label} »`, `le curseur n’est pas rendu au bouton (${(await who()).id})`); }
            await B.closeAll();
        }
    },
    /** un fichier lâché au mauvais endroit : le navigateur ne doit jamais quitter l'app pour l'ouvrir */
    async depot(B, bad, o) {
        for (const h of MAIN) {
            if (!o.left()) return; await B.go(h); await B.quiet(300, 8000);
            const r = await B.page.evaluate(async () => { const out = []; for (const [sel, where] of [['.topbar', 'la barre du haut'], ['#sidebar', 'la colonne de gauche'], ['#workspace', 'l’écran'], ['#workspace button', 'un bouton'], ['body', 'la page']]) { const e = document.querySelector(sel); if (!e) continue; for (const f of [new File(['x'], 'essai.exe', {type: 'application/x-msdownload'}), new File([], 'vide.jpg', {type: 'image/jpeg'}), new File(['pas une image'], 'faux 💥.png', {type: 'image/png'})]) { const dt = new DataTransfer(); dt.items.add(f); const q = e.getBoundingClientRect(), pt = {clientX: q.left + q.width / 2, clientY: q.top + Math.min(q.height / 2, 200)}; const over = new DragEvent('dragover', {bubbles: true, cancelable: true, dataTransfer: dt, ...pt}); e.dispatchEvent(over); const drop = new DragEvent('drop', {bubbles: true, cancelable: true, dataTransfer: dt, ...pt}); e.dispatchEvent(drop); if (!drop.defaultPrevented) { out.push(where); break; } await new Promise(z => setTimeout(z, 60)); } } return out; });
            for (const w of r) bad(`fichier lâché, ${h}`, `sur ${w} : le navigateur quitterait l’app pour l’ouvrir`); await B.quiet(300, 8000); for (const e of B.take()) if (!/HTTP 4\d\d/.test(e)) bad(`fichier lâché, ${h}`, e); for (const t of await B.toasts()) if (/undefined|\[object|Cannot|erreur de la base|forme attendue/i.test(t)) bad(`fichier lâché, ${h}`, 'message ' + t); await B.closeAll();
        }
    },
    /** 🗑 puis ↶ Annuler (une fois sur deux depuis un autre écran) : la base et les réglages redeviennent exactement ce qu'ils étaient, et l'écran où l'on est reste */
    async annuler(B, bad, o) {
        const list = o.ecrans ? String(o.ecrans).split(',').map(hash => ({id: hash, hash})) : [...MAIN.map(hash => ({id: hash, hash})), ...['vie', 'documents', 'recherche', 'famille', 'tout'].map(x => ({id: '#personnes/8/' + x, hash: '#personnes/8/' + x})), ...await screens(B, ['maintenance', 'listes'])]; const seen = new Set(); let n = 0;
        const all = async () => ({db: JSON.parse(B.php(DUMP).split('R:')[1]), ls: await B.page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('genealogie-')).sort().map(k => [k, localStorage.getItem(k)])))});
        const diff = (x, y) => { const out = []; for (const t of new Set([...Object.keys(x.db), ...Object.keys(y.db)])) { const p = x.db[t] || [], q = y.db[t] || [], minus = p.filter(v => !q.includes(v)).length, plus = q.filter(v => !p.includes(v)).length; if (minus || plus) out.push(`${t} −${minus} +${plus}`); }
            for (const k of new Set([...Object.keys(x.ls), ...Object.keys(y.ls)])) if (x.ls[k] !== y.ls[k]) out.push(`${k} : ${String(x.ls[k]).slice(0, 80)} → ${String(y.ls[k]).slice(0, 80)}`); return out; };
        const undoBtn = click => B.page.evaluate(c => { const b = [...document.querySelectorAll('#toast-region .ui-toast-btn')].filter(x => /↶/.test(x.textContent)).pop(); if (b && c) b.click(); return !!b; }, click), noToast = () => B.page.evaluate(() => { document.querySelectorAll('#toast-region .toast').forEach(t => t.remove()); });
        await B.page.evaluate(() => { let p = {}; try { p = JSON.parse(localStorage.getItem('genealogie-messages') || '{}'); } catch (_) { /* de départ */ } localStorage.setItem('genealogie-messages', JSON.stringify({...p, ms: 0})); }); // les messages restent (machine lente)
        for (const s of list) {
            if (!o.left()) return; await show(B, s); await inspect(B, B.page, {wait: 8000}); B.take(); let k = 0;
            const picks = (await B.page.evaluate(clickablesInPage, 'workspace')).filter(c => /supprim|retir|enlev|détach|effac|🗑/i.test(c.label + ' ' + c.sig) && !/tout|vider|toutes|tous|la base|définitiv/i.test(c.label)).filter(c => !seen.has(c.sig + '|' + s.id)).slice(0, Number(o.max || 8));
            for (const c of picks) {
                if (!o.left()) return; seen.add(c.sig + '|' + s.id); const where = `${s.id} › « ${c.label.slice(0, 60)} » puis ↶`; await noToast(); await B.toasts(); const before = await all();
                const alive = await B.page.evaluate(x => { const e = document.querySelector(`[data-robot="${x}"]`); if (!e?.isConnected) return false; e.click(); return true; }, c.n); if (!alive) break; await sleep(300); await B.quiet(200, 6000);
                if (await depth(B)) { await B.closeAll(); continue; } if (!await undoBtn(false)) { const d = diff(before, await all()); if (d.length) bad(where.replace(' puis ↶', ''), `rien pour annuler ; changé : ${d.join(' ; ').slice(0, 300)}`); continue; }
                const away = (n++ % 2) === 1, other = s.hash.startsWith('#graphiques') ? '#listes' : '#graphiques'; let title = '';
                if (away) { await B.go(other); await B.quiet(300, 8000); title = await B.page.evaluate(() => (document.querySelector('#workspace h2, #workspace h1')?.textContent || '').trim()); }
                await undoBtn(true); await sleep(400); await B.quiet(300, 8000); const said = await B.toasts(), d = diff(before, await all());
                if (said.some(t => /Impossible d’annuler/.test(t))) bad(where, said.filter(t => /Impossible/.test(t)).join(' | ')); else if (d.length) bad(where, `pas tout revenu : ${d.join(' ; ').slice(0, 400)}`);
                if (away) { const l = await B.page.evaluate(() => ({m: window.LCNDA_APP.state.module, t: (document.querySelector('#workspace h2, #workspace h1')?.textContent || '').trim()})); if ('#' + l.m !== other || l.t !== title) bad(where, `depuis ${other} : l’écran affiché change (« ${title} » → « ${l.t} », ${l.m})`); await show(B, s); await B.quiet(300, 8000); }
                for (const e of B.take()) if (!/HTTP 4\d\d/.test(e)) bad(where, e); k++;
                const again = await B.page.evaluate(clickablesInPage, 'workspace'); for (const q of picks) { const w = again.find(x => x.sig === q.sig); q.n = w ? w.n : -1; } // l'écran s'est redessiné
            }
            if (k) console.log(`  ${s.id} : ${k} suppression(s) annulée(s)`);
        }
    },
    /** un long texte commencé dans la page (pas dans une fenêtre), puis un autre onglet : au retour il est encore là, enregistré, ou une question a été posée */
    async saisie(B, bad, o) {
        const list = o.ecrans ? String(o.ecrans).split(',').map(hash => ({id: hash, hash})) : [...MAIN.map(hash => ({id: hash, hash})), {id: 'fiche', hash: '#fiches/1'}, {id: 'enquête', hash: '#enquetes/1'}, ...['identite', 'vie', 'documents', 'recherche', 'tout'].map(x => ({id: '#personnes/8/' + x, hash: '#personnes/8/' + x}))]; const seen = new Set();
        const areas = () => B.page.evaluate(() => [...document.querySelectorAll('#workspace textarea')].filter(e => e.checkVisibility?.() && !e.readOnly && !e.disabled).map((e, i) => { e.dataset.robotTa = i; return {i, name: e.name || e.getAttribute('aria-label') || e.placeholder || e.closest('label')?.textContent?.trim().slice(0, 40) || '?'}; }));
        for (const s of list) {
            if (!o.left()) return; await show(B, s); await inspect(B, B.page, {wait: 8000}); B.take();
            const pens = (await B.page.evaluate(clickablesInPage, 'workspace')).filter(c => !DANGER.test(c.label + ' ' + c.sig) && /✎|modifier|écrire|＋|note|edit/i.test(c.label + ' ' + c.sig)).slice(0, Number(o.max || 14));
            for (const c of [{n: 0, label: 'case déjà là'}, ...pens]) {
                if (!o.left()) return; if (c.n) { const ok = await B.page.evaluate(x => { const e = document.querySelector(`[data-robot="${x}"]`); if (!e?.isConnected) return false; e.click(); return true; }, c.n); if (!ok) continue; await sleep(350); await B.quiet(150, 4000); if (await depth(B)) { await B.closeAll(); continue; } }
                const ta = (await areas()).filter(x => !seen.has(s.id + '|' + x.name))[0]; if (!ta) continue; seen.add(s.id + '|' + ta.name); const mark = 'Zt' + (++markN) + 'x', where = `${s.id} › « ${c.label.slice(0, 50)} » › ${ta.name}`;
                await B.page.fill(`[data-robot-ta="${ta.i}"]`, `DEB${mark} Trois lignes tapées à la main FIN${mark}`, {timeout: 5000}).catch(() => {}); await sleep(150); await B.toasts(); const go = s.hash.startsWith('#graphiques') ? '#listes' : '#graphiques'; await B.go(go); await sleep(300); await B.quiet(300, 8000); const asked = await depth(B); await B.closeAll();
                await show(B, s); await inspect(B, B.page, {wait: 6000}); const said = await B.toasts(); const kept = await B.page.evaluate(m => [...document.querySelectorAll('textarea,input,[contenteditable]')].some(e => (e.value ?? e.textContent ?? '').includes(m)) || (document.querySelector('#workspace')?.textContent || '').includes(m) || Object.keys(localStorage).some(k => (localStorage.getItem(k) || '').includes(m)), 'FIN' + mark);
                const db = JSON.parse(B.php(FIND, {Q: mark}).split('R:')[1]).length; console.log(`  ${where} : ${kept ? 'encore là' : db ? 'enregistré' : asked ? 'question posée' : 'PERDU'}`); if (!kept && !db && !asked) bad(where, `le texte tapé est perdu en changeant d’onglet (${said.join(' | ') || 'aucun message'})`);
                for (const e of B.take()) if (!/HTTP 4\d\d/.test(e)) bad(where, e); const again = await B.page.evaluate(clickablesInPage, 'workspace'); for (const q of pens) { const w = again.find(x => x.sig === q.sig); q.n = w ? w.n : -1; }
            }
        }
    },
};

/* ═════ en ligne de commande ═════ */
async function main() {
    const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([\wé-]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? '1'] : [a, '1']; }));
    const part = arg.partie || 'ecrans', only = (arg.onglets || '').split(',').filter(Boolean), pick = (arg.ecrans || '').split(',').filter(Boolean), widths = (arg.largeur || (part === 'ecrans' ? '1440,390' : '1440')).split(',').map(Number);
    const t0 = Date.now(), limit = Number(arg.secondes || 1100) * 1000, left = () => Date.now() - t0 < limit;
    const all = [], openers = []; const file = arg.rapport || ''; const done = arg.reprise && fs.existsSync(arg.reprise) ? new Set(JSON.parse(fs.readFileSync(arg.reprise, 'utf8')).seen || []) : new Set();
    const doneScreens = arg.reprise && fs.existsSync(arg.reprise) ? new Set(JSON.parse(fs.readFileSync(arg.reprise, 'utf8')).screens || []) : new Set();
    const save = () => { if (file) fs.writeFileSync(file, JSON.stringify({at: new Date().toISOString(), part, problems: all, openers, seen: [...done], screens: [...doneScreens]}, null, 1)); };
    for (const w of widths) {
        const dark = arg.sombre === '1' || (!('sombre' in arg) && w < 500);
        const B = await start({base: arg.base || 'famille', w, h: Number(arg.hauteur) || (w < 500 ? 844 : 900), dark, lang: arg.langue || '', context: {reducedMotion: arg.animations ? 'no-preference' : 'reduce'}}); // sans animations : bien plus léger pour l'ordinateur
        const tag = `${w}${dark ? ' sombre' : ''}`; const photo = async id => { if (!arg.photos) return; fs.mkdirSync(arg.photos, {recursive: true}); await B.page.screenshot({path: path.join(arg.photos, `${w}${dark ? 'd' : ''}-${id.replace(/[^\wÀ-ÿ]+/g, '_').slice(0, 110)}.png`), timeout: 20000}).catch(() => {}); };
        const note = p => { all.push({w, ...p}); console.log(`✗ [${tag}] ${p.where} → ${p.what}`); save(); };
        try {
            await B.quiet(500, 40000); const first = await inspect(B); for (const p of first.problems) note({where: 'ouverture', what: p});
            let list = part === 'gestes' ? [] : await screens(B, only); if (pick.length) list = list.filter(s => pick.some(x => s.id === x || (x.endsWith('*') && s.id.startsWith(x.slice(0, -1)))));
            for (const p of B.take()) note({where: 'inventaire des écrans', what: p});
            console.log(`— ${tag} : ${list.length} écrans`);
            if (part === 'inventaire') { for (const s of list) console.log('  ' + s.id); continue; }
            if (part === 'gestes') { // 🙃 réglages abîmés, tout décocher, onglets à toute vitesse, serveur coupé, fenêtres empilées, fenêtre minuscule, clavier seul, fichier lâché
                for (const g of (arg.gestes || Object.keys(GESTES).join(',')).split(',')) {
                    if (!GESTES[g]) { console.log(`  geste inconnu : ${g}`); continue; } if (!left()) { console.log(`— temps écoulé avant « ${g} »`); break; }
                    const t1 = Date.now(), n0 = all.length; await GESTES[g](B, (where, what) => note({where, what}), {left, photo, ...arg}).catch(e => note({where: g, what: 'le robot : ' + String(e.message).slice(0, 300)})); console.log(`  ${g} : ${all.length - n0} défaut(s), ${Math.round((Date.now() - t1) / 1000)} s`);
                    if (!B.page.isClosed()) { await B.closeAll().catch(() => {}); }
                }
                const [ok, fk] = B.integrity(); if (ok !== 'ok' || fk.length) note({where: 'base', what: `intégrité ${ok} · clés ${JSON.stringify(fk).slice(0, 300)}`}); continue;
            }
            if (part === 'maladroit') { // 🙃 les fenêtres de saisie trouvées par --partie=clics (--ouvreurs=son rapport)
                const known = String(arg.ouvreurs || '').split(',').filter(Boolean).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).openers || []); const parts = (arg.essais || 'panne,double,long,vide').split(',');
                for (const o of known) {
                    if (!left()) { console.log(`— temps écoulé avant « ${o.title} »`); break; }
                    const key = `maladroit|${o.screen}|${o.title}|${o.fields.join()}`; if (doneScreens.has(key)) continue; const s = list.find(x => x.id === o.screen); if (!s) continue;
                    const reopen = () => replay(B, s, o.steps); const t1 = Date.now();
                    if (!await reopen()) { console.log(`  ? « ${o.title} » (${o.screen}) ne se rouvre pas`); continue; }
                    const r = await clumsyForm(B, reopen, {parts}).catch(e => ({out: ['le robot : ' + String(e.message).slice(0, 200)]}));
                    for (const p of r?.out || []) note({where: `${o.screen} › « ${o.title} »`, what: p}); console.log(`  « ${o.title} » (${o.screen}) : ${r ? r.out.length + ' défaut(s)' : 'pas de saisie'}, ${Math.round((Date.now() - t1) / 1000)} s`); doneScreens.add(key); save();
                }
                continue;
            }
            for (const s of list) {
                if (!left()) { console.log(`— temps écoulé avant « ${s.id} »`); break; }
                const key = `${w}|${part}|${s.id}`; if (doneScreens.has(key)) continue;
                const t1 = Date.now(); await show(B, s);
                if (s.sections) { // 🗂 chaque section de la fiche
                    const secs = await B.page.evaluate(() => [...new Set([...document.querySelectorAll('#workspace a[href^="#personnes/"], #workspace [data-sec-slug], #workspace [data-sec]')].map(e => e.getAttribute('href') || e.dataset.secSlug || e.dataset.sec))].filter(Boolean).slice(0, 40));
                    for (const x of [...new Set(['identite', 'famille', 'vie', 'documents', 'recherche', 'tout', 'fiche', 'sante', 'groupe', 'carte', ...secs.map(v => String(v).split('/').pop())])]) { await show(B, {hash: `${s.hash}/${x}`}); const r = await inspect(B); if (r.problems.length) { for (const p of r.problems) note({where: `${s.id.replace('*', '')}${x}`, what: p}); await photo(`${s.id}_${x}`); } }
                    doneScreens.add(key); save(); continue;
                }
                const r = await inspect(B); if (r.problems.length) { for (const p of r.problems) note({where: s.id, what: p}); await photo(s.id); }
                if (part === 'clics') { const c = await clickAll(B, s, {depth: Number(arg.profondeur || 1), max: Number(arg.max || 400), seen: done, left, note, photo, openers}); console.log(`  ${s.id} : ${c.clicks} clics, ${c.found.length} défaut(s), ${Math.round((Date.now() - t1) / 1000)} s`); }
                if (left()) doneScreens.add(key); save();
            }
            const [ok, fk] = B.integrity(); if (ok !== 'ok' || fk.length) note({where: 'base', what: `intégrité ${ok} · clés ${JSON.stringify(fk).slice(0, 300)}`});
            const log = fs.existsSync(B.logFile) ? fs.readFileSync(B.logFile, 'utf8').split('\n').filter(l => /PHP (Fatal|Warning|Deprecated|Notice|Parse)/.test(l)) : []; for (const l of [...new Set(log.map(x => x.replace(/^\[[^\]]*\]\s*/, '')))].slice(0, 40)) note({where: 'journal PHP', what: l.slice(0, 400)});
        } finally { await B.stop(); }
    }
    save(); console.log(`— ${all.length} défaut(s) relevé(s) en ${Math.round((Date.now() - t0) / 1000)} s`);
    process.exitCode = all.length ? 1 : 0;
}

module.exports = {GESTES, start, screens, show, inspect, clickAll, clumsyForm, replay, formInPage, lookInPage, clickablesInPage, MODULES, png, sleep, SEED};
if (require.main === module) main().catch(e => { console.error(e); process.exit(2); });
