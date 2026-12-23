'use strict';
/**
 * Grand audit, équipe 4 : la vie privée. Un essai par défaut corrigé.
 * Une base temporaire (noms fictifs), un vrai serveur PHP (php -S) lu par le propriétaire et par un appareil invité du wifi, puis les
 * modules de la page sans navigateur. Rien ne sort de l'ordinateur (proxy qui ne répond pas).
 *   node tests/test-audit-4.js
 *
 * Dans la base : Pierre MAZAUD (1820-1890), Marie Paul LACOMBE (1830-1900) et Louis MAZAUD (1850-1920) paraissent toujours (pas de
 * sur-masquage) ; Hélène Louise DURAND est vivante, Paul LACOMBE (son fils) n'a ni date ni décès, Jeanne VALOMBRE est confidentielle.
 * Ce qui est 🔒 porte un mot en « …tue » ; la photo « portrait.jpg » porte un point GPS et un texte dans son en-tête.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

let failed = 0;
const only = process.env.SEUL || '';
const t = async (name, fn) => { if (only && !name.includes(only)) return; try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n  ', String(e && e.message || e).split('\n').slice(0, 6).join('\n   ')); } };
const GATE = 'porte-de-test-0123456789';
const guest = { 'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Telephone' };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

/** tout le texte d'une réponse : tel quel, dans un .zip, dans un .tar.gz, dans une image en base64 */
function texts(buf) {
    const out = [buf.toString('utf8')];
    if (buf[0] === 0x50 && buf[1] === 0x4b) {
        for (let i = buf.length - 22; i >= 0; i--) { // le sommaire du .zip
            if (buf.readUInt32LE(i) !== 0x06054b50) continue;
            let n = buf.readUInt16LE(i + 10), p = buf.readUInt32LE(i + 16);
            for (; n > 0; n--) {
                const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), ln = buf.readUInt16LE(p + 28), lx = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
                out.push(buf.toString('utf8', p + 46, p + 46 + ln));
                const from = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(from, from + cs);
                out.push(texts(m === 8 ? zlib.inflateRawSync(raw) : raw)); p += 46 + ln + lx + lc;
            }
            break;
        }
    }
    if (buf[0] === 0x1f && buf[1] === 0x8b) out.push(zlib.gunzipSync(buf).toString('utf8'));
    for (const m of out[0].matchAll(/data:image\/\w+;base64,([A-Za-z0-9+/=]+)/g)) out.push(Buffer.from(m[1], 'base64').toString('latin1'));
    return out.join('\n');
}
// ce qui ne doit jamais paraître dans ce qui sort
const LIVING = /H[ée]l[èe]ne|HELENE|DURAND|Durand/;                       // la vivante, sous toutes ses écritures
const MAYBE = /(?<!Marie )\bPaul"?[ ;,\t]\s*["/]?LACOMBE|LACOMBE["/]?[ ;,\t]\s*"?Paul\b|"first_name": ?"Paul"/i;                // peut-être vivant ; « Marie Paul LACOMBE », ancienne, peut paraître
const CONF = /Jeanne|VALOMBRE/;                                           // la fiche confidentielle
const TUE = /\w*tue\b|Valombre-le-Secret|44\.9123/;                       // événement, note, source, lieu, enquête, image confidentiels
const EXIF = /GPS-DE-LA-MAISON/;
const clean = (txt, what, re = [LIVING, MAYBE, CONF, TUE]) => { const bad = re.map(r => (r.exec(txt) ? txt.slice(Math.max(0, r.exec(txt).index - 40), r.exec(txt).index + 60).replace(/\s+/g, ' ') : null)).filter(Boolean); assert.deepEqual(bad, [], what); };

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent, essai sauté'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-4-')), mediaDir = path.join(dir, 'media');
    fs.mkdirSync(mediaDir);
    const off = { HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9' };
    const env = { ...process.env, ...off, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE, PHP_CLI_SERVER_WORKERS: '3' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: root, encoding: 'utf8', timeout: 180000, env, maxBuffer: 64e6 }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`
require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = static function (string $tag) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$tag]); return (int) $s->fetchColumn(); };
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES
 (1,'Pierre','MAZAUD','male','deceased',1,0),(2,'Marie Paul','LACOMBE','female','deceased',0,0),(3,'Louis','MAZAUD','male','deceased',0,0),
 (4,'Hélène Louise','DURAND','female','living',0,0),(5,'Paul','LACOMBE','male','unknown',0,0),(6,'Jeanne','VALOMBRE','female','deceased',0,1)");
$pdo->exec("INSERT INTO places(id,name,county,latitude,longitude) VALUES(1,'Tulle','Corrèze',45.267,1.771),(2,'Uzerche','Corrèze',45.42,1.56),(3,'Valombre-le-Secret','',44.9123,1.2)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,6),(3,NULL,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(3,5)");
$ev = $pdo->prepare("INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,description,is_private) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
$ev->execute([1,'person',1,null,$t('BIRT'),'3 mai 1820',1820,'1820-05-03',1,'',0]);
$ev->execute([2,'person',1,null,$t('DEAT'),'9 juin 1890',1890,'1890-06-09',2,'',0]);
$ev->execute([3,'person',1,null,$t('RESI'),'12 mars 1861',1861,'1861-03-12',2,'Demeure tue',1]);
$ev->execute([4,'person',2,null,$t('BIRT'),'1830',1830,'1830',1,'',0]);
$ev->execute([5,'person',2,null,$t('DEAT'),'1900',1900,'1900',2,'',0]);
$ev->execute([6,'person',3,null,$t('BIRT'),'1850',1850,'1850',1,'',0]);
$ev->execute([7,'person',3,null,$t('DEAT'),'1920',1920,'1920',2,'',0]);
$ev->execute([8,'person',4,null,$t('BIRT'),'3 mai 1985',1985,'1985-05-03',2,'',0]);
$ev->execute([9,'person',6,null,$t('BIRT'),'1800',1800,'1800',1,'',0]);
$ev->execute([10,'person',6,null,$t('DEAT'),'1870',1870,'1870',1,'',0]);
$ev->execute([11,'person',1,null,$t('OCCU'),'1850',1850,'1850',3,'',0]); // un métier ordinaire, dans un lieu confidentiel
$ev->execute([12,'person',3,null,$t('BURI'),'4 mai 1920',1920,'1920-05-04',3,'',0]);
// une photo avec un en-tête EXIF : un texte, un sens de lecture (6)
$im = imagecreatetruecolor(320, 200); imagefill($im, 0, 0, imagecolorallocate($im, 90, 120, 60)); ob_start(); imagejpeg($im, null, 90); $jpg = ob_get_clean();
$txt = "GPS-DE-LA-MAISON 44.9123\0"; $ifd = pack('v', 2) . pack('vvVV', 0x010E, 2, strlen($txt), 38) . pack('vvVvv', 0x0112, 3, 1, 6, 0) . pack('V', 0);
$app = "Exif\0\0II*\0" . pack('V', 8) . $ifd . $txt; $exif = substr($jpg, 0, 2) . "\xFF\xE1" . pack('n', strlen($app) + 2) . $app . substr($jpg, 2);
foreach (['portrait.jpg', 'image-tue.jpg', 'masque-tue.jpg', 'de-source-tue.jpg', 'de-lieu-tue.jpg'] as $f) { file_put_contents(MEDIA_DIR . '/' . $f, $exif); }
$pdo->exec("INSERT INTO media(id,title,description,transcription,filename,media_type,place_id) VALUES(1,'Mariage d’Hélène DURAND','Avec Helene Durand et Pierre MAZAUD','DURAND, Hélène','portrait.jpg','image',1),
 (2,'Image tue','','','image-tue.jpg','image',NULL),(3,'Masque tue','','','masque-tue.jpg','image',NULL),(4,'Jointe tue','','','de-source-tue.jpg','image',NULL),(5,'Rangée tue','','','de-lieu-tue.jpg','image',3)");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',1),(3,'person',1),(4,'source',2)");
$pdo->exec("UPDATE persons SET portrait_media_id=1 WHERE id=1");
$pdo->exec("INSERT INTO notes(id,entity_type,entity_id,title,body) VALUES(1,'person',1,'Vue par Helene Durand','Raconté par DURAND, Hélène et par Louis MAZAUD'),(2,'person',1,'Note tue','Rien ne sort : tue')");
$pdo->exec("INSERT INTO sources(id,title,author,agency) VALUES(1,'Registre de Tulle','','Archives de Corrèze'),(2,'Lettre tue','','Étude tue'),(3,'Acte récent','','Mairie discrète')");
$pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id,page,note) VALUES(1,'person',1,'p. 3',''),(2,'person',1,'page tue',''),(3,'person',4,'','')");
$pdo->exec("INSERT INTO investigations(id,person_id,title,question) VALUES(1,1,'Où est née Hélène DURAND ?','Demander à Paul LACOMBE'),(2,1,'Origine tue','Une naissance tue')");
$pdo->exec("INSERT INTO pets(id,person_id,data_json) VALUES(1,1,'{\"name\":\"Médor\",\"species\":\"dog\"}'),(2,6,'{\"name\":\"Minou tue\",\"species\":\"cat\"}')");
require_once 'lib/visibilite.php'; vis_ensure($pdo);
$pdo->exec("INSERT INTO element_visibility(entity_type,entity_id,confidential,masked) VALUES('media',2,1,0),('media',3,0,1),('note',2,1,0),('source',2,1,0),('place',3,1,0),('investigation',2,1,0)");
$pdo->prepare('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)')->execute(['lcnda-vis-guests', '{"hide":true}']);
require_once 'lib/suivi.php'; suivi_schema($pdo);
$pdo->exec("INSERT INTO animal_profiles(pet_id,status) VALUES(1,'suivi'),(2,'suivi')");
$pdo->exec("INSERT INTO animal_observations(pet_id,obs_date,obs_iso,lat,lon,note,media_id,observer_id) VALUES(1,'3 mai 2020','2020-05-03',45.4,1.5,'Vu par Helene Durand',1,4),(2,'4 mai 2020','2020-05-04',45.3,1.4,'Observation tue',NULL,NULL)");
echo 'ok';`);

    const port = await freePort();
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { env, stdio: 'ignore' });
    const call = (method, url, headers = {}, body = null) => new Promise((res, rej) => {
        const q = http.request({ host: '127.0.0.1', port, method, path: url, headers, agent: false }, r => { const c = []; r.on('data', d => c.push(d)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, buf: Buffer.concat(c) })); });
        q.on('error', rej); q.setTimeout(120000, () => q.destroy(new Error('trop long'))); q.end(body);
    });
    try {
        for (let i = 0; i < 300; i++) { try { await call('GET', '/api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const home = await call('GET', '/'), cookie = (home.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; '), csrf = (home.buf.toString('utf8').match(/window\.INSTALL_CSRF\s*=\s*"([^"]+)"/) || [])[1] || '';
        assert.ok(csrf, 'la page du propriétaire');
        const get = async (q, h = { cookie }) => { const r = await call('GET', '/api.php?action=' + q, h); return { ...r, text: texts(r.buf), json: () => JSON.parse(r.buf.toString('utf8')) }; };
        const post = async (action, body) => { const r = await call('POST', '/api.php?action=' + action, { cookie, 'content-type': 'application/json', 'x-csrf-token': csrf, origin: `http://127.0.0.1:${port}` }, JSON.stringify({ ...body, csrf })); return { ...r, text: texts(r.buf), json: () => JSON.parse(r.buf.toString('utf8')) }; };

        /* ═════════ les fichiers ═════════ */
        await t('GEDCOM « Pour partager » : ni une personne sans date peut-être vivante, ni son nom dans un titre ou une note ; l’ancienne au prénom proche paraît', async () => {
            const r = await get('export_gedcom&gedcom_version=7&share=1'); assert.equal(r.status, 200);
            clean(r.text, 'GEDCOM'); assert.match(r.text, /Marie Paul \/LACOMBE\//); assert.match(r.text, /Pierre \/MAZAUD\//); assert.match(r.text, /Louis MAZAUD/);
        });
        await t('GEDCOM « Pour partager » : le dépôt d’archives d’une source qui ne part pas ne part pas non plus', async () => {
            const r = await get('export_gedcom&gedcom_version=7&share=1'); assert.match(r.text, /Archives de Corrèze/); assert.doesNotMatch(r.text, /Étude tue|Mairie discrète/);
        });
        await t('GEDCOM pour soi, « Inclure les personnes vivantes » décochée : leur nom ne reste pas dans un texte (comme le CSV, le JSON et le livre) ; cochée, rien ne change', async () => {
            const r = await get('export_gedcom&gedcom_version=7&share=0&include_living=0'); assert.equal(r.status, 200); clean(r.text, 'GEDCOM sans vivants', [LIVING, MAYBE]); assert.match(r.text, /Jeanne \/VALOMBRE\//); assert.match(r.text, /Louis MAZAUD/);
            assert.match((await get('export_gedcom&gedcom_version=7&share=0&include_living=1')).text, /Vue par Helene Durand/);
        });
        await t('GEDCOM, GedZip et Gramps « Pour partager » : ni le nom d’un dépôt ni celui d’un fichier ne nomme une personne cachée, et la photo reste reliée', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $p = db(); copy(MEDIA_DIR . '/portrait.jpg', MEDIA_DIR . '/helene-durand-1999.jpg'); $p->exec("UPDATE sources SET agency='Papiers gardés chez Hélène DURAND' WHERE id=1");
$p->exec("INSERT INTO media(id,title,media_type,filename) VALUES(50,'Au bord de l’eau','image','helene-durand-1999.jpg')"); $p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(50,'person',1)");`);
            const g = await get('export_gedcom&gedcom_version=7&share=1'); clean(g.text, 'GEDCOM', [LIVING]); assert.match(g.text, /1 NAME Papiers gardés chez \[nom retiré\]/);
            for (const f of ['gedzip', 'gpkg']) {
                const r = await get(`export_plus&format=${f}&share=1`); assert.equal(r.status, 200); const x = f === 'gpkg' ? zlib.gunzipSync(r.buf).toString('latin1') + zlib.gunzipSync(zlib.gunzipSync(r.buf).subarray(512)).toString('utf8') : r.text;
                clean(x, f, [LIVING]); const named = /(?:FILE |src=")media\/(photo-[0-9a-f]{12}\.jpg)/.exec(x); assert.ok(named, f + ' : la photo est citée'); assert.ok(x.split('media/' + named[1]).length > 2, f + ' : et elle est dans le paquet sous ce nom');
            }
            assert.match((await get('export_gedcom&gedcom_version=7')).text, /1 FILE helene-durand-1999\.jpg/); // pour soi, rien ne change
            php(`require 'lib/bootstrap.php'; $p = db(); $p->exec("UPDATE sources SET agency='Archives de Corrèze' WHERE id=1"); $p->exec('DELETE FROM media WHERE id=50'); $p->exec('DELETE FROM media_links WHERE media_id=50'); unlink(MEDIA_DIR . '/helene-durand-1999.jpg');`);
        });
        for (const [q, name, keep] of [['export_csv&type=persons&privacy=1', 'personnes .csv', /MAZAUD/], ['export_csv&type=media&privacy=1', 'médias .csv', /portrait|nom retiré/], ['export_csv_global&privacy=1', 'tout en .csv', /MAZAUD/],
            ['export_json&privacy=1', 'JSON', /MAZAUD/], ['export_research_report&privacy=1', 'rapport de recherche', /./], ['export_family_book&format=html&privacy=1', 'livre de famille', /MAZAUD/]]) {
            await t(`« Mode confidentialité » : ${name}, sans personne cachée ni élément 🔒`, async () => { const r = await get(q); assert.equal(r.status, 200); clean(r.text, name); assert.match(r.text, keep); });
        }
        await t('livre de famille : les photos partent sans leur en-tête (lieu, appareil)', async () => {
            const r = await get('export_family_book&format=html'); assert.match(r.text, /data:image\/jpeg;base64/); assert.doesNotMatch(r.text, EXIF);
        });
        await t('📦 GedZip et paquet Gramps « Pour partager » : les photos sans leur en-tête (pour soi : telles quelles)', async () => {
            for (const f of ['gedzip', 'gpkg']) { const r = await get('export_plus&share=1&format=' + f); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.match(r.text, /media\/portrait\.jpg/); assert.doesNotMatch(r.text, EXIF, f); clean(r.text, f); }
            assert.match((await get('export_plus&share=0&format=gedzip')).text, EXIF);
        });
        await t('🎬 GedZip, paquet Gramps « Pour partager » et musée exporté : une vidéo sans son lieu quand FFmpeg est installé (pour soi : telle quelle)', async () => {
            const ff = php("require 'lib/bootstrap.php'; require_once 'lib/website.php'; echo (string) website_av_ffmpeg();").trim(), film = path.join(mediaDir, 'film.mp4'), SPOT = /LIEU-DU-FILM|48\.8577/;
            if (!ff) { console.log('  — FFmpeg absent : rien à vérifier'); return; }
            const made = spawnSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x48:rate=5:duration=1', '-pix_fmt', 'yuv420p', '-metadata', 'location=+48.8577+002.2950/', '-metadata', 'title=LIEU-DU-FILM', '-movflags', 'use_metadata_tags', film], { encoding: 'utf8' });
            assert.equal(made.status, 0, made.stderr); assert.match(fs.readFileSync(film).toString('latin1'), SPOT);
            const row = sql => php(`$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $p->exec(${JSON.stringify(sql)});`);
            row("INSERT INTO media(id,title,filename,media_type) VALUES(90,'Film de la cousinade','film.mp4','video'); INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(90,'person',1)");
            try {
                for (const f of ['gedzip', 'gpkg']) { const r = await get('export_plus&share=1&format=' + f); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.match(r.text, /media\/film\.mp4/, f); assert.doesNotMatch(r.text, SPOT, f); }
                assert.match((await get('export_plus&share=0&format=gedzip')).text, SPOT);
                // le musée exporté (site web et fichier) : la même vidéo, accrochée dans une salle
                const mid = (await get('museums')).json().museums[0].id;
                row(`INSERT INTO museum_items(room_id,kind,media_id,title) SELECT id,'video',90,'Film' FROM museum_rooms WHERE museum_id=${mid} ORDER BY id LIMIT 1`);
                for (const f of ['lcnda', 'site']) { const r = await get(`museum_export&id=${mid}&format=${f}`); assert.equal(r.status, 200); assert.match(r.text, /fichiers\/\d+\.mp4/, f); assert.doesNotMatch(r.text, SPOT, 'musée ' + f); }
            } finally { row('DELETE FROM media_links WHERE media_id=90; DELETE FROM media WHERE id=90'); fs.rmSync(film, { force: true }); }
        });
        await t('⤓ Exporter la fiche « Masqués (pour partager) » : la fiche lue pour partager', async () => {
            const own = (await get('person&id=1')).text; assert.match(own, /Note tue/); assert.match(own, /DURAND/); // la fiche du propriétaire, elle, ne change pas
            const r = await get('person&id=1&share=1'); assert.equal(r.status, 200); clean(r.text, 'fiche'); const d = r.json();
            assert.equal(d.person.first_name, 'Pierre'); assert.deepEqual(d.media.map(m => m.id), [1]); assert.equal(d.notes.length, 1); assert.match(d.notes[0].body, /Louis MAZAUD/);
        });
        await t('🗜 Compresser « 📤 Partager » : titres sans nom caché, photo d’une source confidentielle retenue', async () => {
            const d = (await get('arch_items&scope=person&id=1')).json(), out = JSON.stringify([d, ...d.items, ...d.texts].filter(x => !x.blocked).map(x => [x.share_title ?? x.title, x.share_text ?? x.text]));
            clean(out, 'archive'); assert.match(out, /Registre de Tulle/); assert.match(out, /Mariage d’\[/);
        });
        await t('🧺 un panier en fichier : sans le nom d’une personne cachée', async () => {
            const b = (await post('cx_write', { op: 'pn_create', name: 'Pour Hélène DURAND' })).json(), id = Number(b.id || b.basket?.id || b.basket_id || b.result?.id);
            php(`require 'lib/bootstrap.php'; $s = db()->prepare("INSERT INTO cx_basket_items(basket_id, kind, title, value) VALUES(?,?,?,?)"); $s->execute([${id || 1}, 'text', 'Vu par Helene Durand', 'DURAND, Hélène et Louis MAZAUD']);`);
            const r = await post('cx_write', { op: 'pn_share_build', basket_id: id, include: php(`require 'lib/bootstrap.php'; echo implode(',', db()->query('SELECT id FROM cx_basket_items')->fetchAll(PDO::FETCH_COLUMN));`).trim().split(',').map(Number) });
            assert.equal(r.status, 200, r.text.slice(0, 200)); clean(r.text, 'panier', [LIVING]); assert.match(r.text, /Louis MAZAUD/);
        });
        await t('📤 Partager le suivi d’animaux : ni l’animal d’une fiche confidentielle, ni un nom caché', async () => {
            const r = await get('suivi&op=share&scope=all&gps=1&photos=1&names=0'); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.match(r.text, /2020-05-03|3 mai 2020/); clean(r.text, 'suivi');
        });
        await t('🗺 une carte personnalisée partagée : sans élément 🔒 ni animal d’une fiche confidentielle', async () => {
            const def = { layers: ['births', 'deaths', 'events', 'media', 'places', 'sources', 'animals'].map((kind, i) => ({ id: 'l' + i, kind, f: { undated: true } })) };
            const r = await get('cartes_perso&op=data&share=1&def=' + encodeURIComponent(JSON.stringify(def))); assert.equal(r.status, 200, r.text.slice(0, 200)); clean(r.text, 'carte'); assert.match(r.text, /Tulle/);
        });
        await t('« Pour partager » (diagrammes, cartes, listes) : une lecture share=1 ne porte aucun élément 🔒', async () => {
            for (const q of ['list&type=media', 'list&type=sources', 'list&type=events', 'investigations', 'places']) { const r = await get(q + '&share=1'); if (r.status === 200) clean(r.text, q, [TUE]); }
            const d = await get('diagram_lot17&what=p4texts&share=1'); assert.equal(d.status, 200); clean(d.text, 'les textes'); assert.match(d.text, /Louis MAZAUD/);
        });
        await t('🪟 widget « Photo du jour » en fichier : le titre sans nom caché', async () => { const r = await get('desk_widget_file&kind=photo'); assert.equal(r.status, 200); assert.match(r.text, /data:image/); clean(r.text, 'widget', [LIVING, TUE]); assert.doesNotMatch(r.text, EXIF); });

        /* ═════════ le site web ═════════ */
        const page = (id, name, html) => ({ id, name, html });
        const site = { settings: { title: 'Site d’Hélène DURAND', lang: 'fr', description: 'Écrit par Helene Durand' }, theme: {}, css: '/* DURAND, Hélène */', js: '',
            pages: [page('p1', 'Accueil', '<h1>Chez Hélène DURAND</h1><p>Vu par <b>Hélène</b> DURAND et Louis MAZAUD</p><img src="media/portrait.jpg" alt="Helene Durand"><section data-lc-block="person" data-person="1" data-events="1"></section>'), page('p2', 'Mariage de Hélène DURAND', '<p>Bonjour</p>')],
            files: [], v5a: { people: true, search: true, rss: true, sitemap: true, url: 'https://exemple.test/', og: true, portraits: true, map: true, index: true, places: true, photos: true, stats: true } };
        let siteId = 0;
        await t('site web : ni nom caché ni élément 🔒 dans les pages, les adresses, les noms de fichiers, les images', async () => {
            const sv = await post('save_website', { name: 'Famille de Hélène DURAND', data: site }); siteId = Number(sv.json().result?.id || sv.json().id); assert.ok(siteId, sv.text.slice(0, 200));
            const r = await get('website_export&id=' + siteId); assert.equal(r.status, 200, r.text.slice(0, 300)); clean(r.text + '\n' + (r.headers['content-disposition'] || ''), 'site .zip'); assert.doesNotMatch(r.text, EXIF); assert.match(r.text, /Louis MAZAUD/);
            const h = await get('website_export&format=html&page=index&id=' + siteId); assert.equal(h.status, 200); clean(h.text, 'page seule'); assert.doesNotMatch(h.text, EXIF);
        });
        await t('site web avancé (pages des personnes, recherche, sous-site, livre) : pareil', async () => {
            const a = await post('website_v5a', { id: siteId, mode: 'zip' }); assert.equal(a.status, 200, a.text.slice(0, 300)); clean(a.text, 'site avancé'); assert.doesNotMatch(a.text, EXIF); assert.match(a.text, /Louis MAZAUD/);
            const b = await post('website_avb', { op: 'book', id: siteId }); if (b.status === 200) clean(b.text, 'livre du site');
        });
        await t('🎤 une présentation en page HTML : le serveur donne tous les noms à retirer', async () => {
            const d = (await post('keynote_v5a_privacy', { ids: [1, 4, 5, 6], files: ['portrait.jpg', 'image-tue.jpg', 'masque-tue.jpg'] })).json();
            assert.deepEqual([...d.hidden].map(Number).sort(), [4, 5, 6]); assert.equal(d.refused.length, 2); assert.ok(!d.refused.includes('portrait.jpg'));
            const f = d.forbidden.join('|'); for (const n of [/Hélène Louise DURAND/, /Hélène DURAND/, /Jeanne VALOMBRE/]) assert.match(f, n);
        });
        await t('📦 un colis sans accord des vivants : sans personne cachée, sans élément 🔒, photos sans en-tête', async () => {
            const b = await post('colis_build', { src: 'person:1,media:1-2-3-4-5,investigation:1,investigation:2', to: 'Léa', from: 'Moi', message: 'Voilà', opts: { notes: 1 }, consent: [] }), j = b.json(), token = j.token || j.result?.token; assert.ok(token, b.text.slice(0, 200));
            for (let i = 0; i < 60; i++) { const s = await post('colis_step', { token }), x = s.json(), r = x.result || x; if (r.phase === 'done' || s.status !== 200) break; }
            const r = await get(`colis_dl&token=${token}&n=1`); assert.equal(r.status, 200, r.text.slice(0, 200)); clean(r.text + r.headers['content-disposition'], 'colis'); assert.doesNotMatch(r.text, EXIF); assert.match(r.text, /Pierre MAZAUD/);
        });

        /* ═════════ un appareil invité, réglage « 👀 Masquer » ═════════ */
        await t('invité, « Masquer » : une personne sans date peut-être vivante est masquée comme une vivante', async () => {
            const r = await get('people&limit=50', guest); assert.equal(r.status, 200); clean(r.text, 'Personnes'); assert.match(r.text, /Personne vivante/); assert.match(r.text, /Marie Paul/);
            const own = await get('people&limit=50'); assert.match(own.text, /DURAND/); // le propriétaire voit tout
        });
        await t('invité : ce qui est rattaché à une fiche ou à un élément caché, dans les autres tables', async () => {
            for (const q of ['suivi&op=home', 'suivi&op=all', 'dashboard', 'bootstrap', 'map', 'list&type=media', 'list&type=sources', 'list&type=notes', 'person&id=1', 'investigations']) { const r = await get(q, guest); if (r.status === 200) clean(r.text, q, [TUE]); }
        });
        await t('invité : une image confidentielle, masquée, ou qui ne tient qu’à un élément 🔒 n’est pas servie', async () => {
            const st = async f => (await call('GET', '/media/' + f, guest)).status;
            assert.equal(await st('portrait.jpg'), 200); for (const f of ['image-tue.jpg', 'masque-tue.jpg', 'de-source-tue.jpg', 'de-lieu-tue.jpg']) assert.ok([403, 404].includes(await st(f)), f + ' est servie');
        });

        await t('👪 compte de la famille : un fait garde sa date sans le nom d’un lieu 🔒 ; un titre ou une liste ne nomme une personne cachée ni par un autre prénom, ni par son nom de mariage', async () => {
            const o = JSON.parse(php(String.raw`require 'lib/bootstrap.php'; require 'lib/comptes_famille.php'; require_once 'lib/donnees_plus.php'; $p = db(); $n = dplus_hidden_names($p);
echo json_encode(['f' => [fc_fact_value($p, 3, 'BURI'), fc_fact_value($p, 3, 'BURI', true), fc_fact_value($p, 3, 'BURI', true, true)], 'n' => array_map(static fn($t) => dplus_names_hit("Vu avec $t hier", $n), ['Hélène DURAND', 'Louise DURAND', 'Jeanne MAZAUD', 'Louis MAZAUD', 'les DURANDEAU'])], JSON_UNESCAPED_UNICODE);`));
            assert.deepEqual(o.f, [{ date: '4 mai 1920', place: '' }, { date: '4 mai 1920', place: '' }, { date: '4 mai 1920', place: 'Valombre-le-Secret' }]); // le compte, le compte « gérer », le propriétaire
            assert.deepEqual(o.n, [true, true, true, false, false]);
        });

        await t('👀 invité, « Masquer » : une note, un titre ou un diagramme enregistré ne nomme pas non plus la personne cachée', async () => {
            php(String.raw`require 'lib/bootstrap.php'; require_once 'lib/diagrams.php'; $p = db(); diagrams_ensure($p); $p->prepare("INSERT INTO diagrams(name, kind, spec_json, position) VALUES(?,?,?,1)")->execute(['La vie de Hélène DURAND', 'timeline', json_encode(['kind' => 'timeline', 'o' => ['title' => 'La vie de Hélène DURAND'], 'rows' => [['name' => 'Hélène DURAND', 'start' => '3 mai 1985', 'end' => ''], ['name' => 'Louis MAZAUD', 'start' => '1850', 'end' => '1920']]])]);`);
            const own = await get('diagrams'); assert.match(own.text, /DURAND/); assert.match((await get('person&id=1')).text, /DURAND/); // le propriétaire lit tout
            const d = await get('diagrams', guest); assert.equal(d.status, 200); clean(d.text, 'diagrammes'); assert.doesNotMatch(d.text, /1985/); assert.match(d.text, /La vie de Personne vivante/); assert.match(d.text, /Louis MAZAUD/);
            for (const q of ['person&id=1', 'list&type=media', 'list&type=notes', 'dashboard', 'bootstrap']) { const r = await get(q, guest); if (r.status === 200) { r.json(); clean(r.text, q); } }
            assert.match((await get('person&id=1', guest)).text, /Raconté par Personne vivante et par Louis MAZAUD/);
        });
        await t('👀 invité, « Masquer » : un nom tapé dans l’adresse ne fait pas revenir un titre qui le porte ; la recherche redit ses mots', async () => {
            php(`require 'lib/bootstrap.php'; db()->exec("INSERT INTO media(id,title,filename,media_type) VALUES(40,'Hélène DURAND','portrait.jpg','image')");`);
            const h = encodeURIComponent('Hélène DURAND'); assert.match((await get('list&type=media')).text, /"title":"Hélène DURAND"/); // le propriétaire
            for (const q of ['list&type=media', `list&type=media&x=${h}`, `list&type=media&q=x&query=${h}`]) { const r = await get(q, guest); assert.equal(r.status, 200); clean(r.text, q); if (!q.includes('q=x')) assert.match(r.text, /"title":"Personne vivante"/); }
            assert.equal((await get('research&q=' + h, guest)).json().query, 'Hélène DURAND');
            php(`require 'lib/bootstrap.php'; db()->exec('DELETE FROM media WHERE id=40');`);
        });
        await t('📤 la copie pour la famille et le paquet « Publier » ne disent pas combien de vivants et de fiches confidentielles restent ici ; l’aperçu, si', async () => {
            const s = (await get('family_share_preview')).json().summary; assert.ok(s.living_hidden >= 1 && s.private_removed === 1);
            for (const q of ['family_share_export', 'fc_publish_export']) { const z = await get(q); assert.equal(z.status, 200, q + z.text.slice(0, 200)); assert.doesNotMatch(z.text, /living_hidden|living_left_home|private_left_home|"private": ?[1-9]/, q); assert.match(z.text, /"counts": ?\{\s*"people": ?\d/, q); }
        });
        await t('📤 une photo rangée dans un dossier confidentiel ou protégé, ou dans une lettre scellée, reste ici même si elle montre quelqu’un qui part', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $p = db(); require_once 'lib/enquete_modeles.php'; enqm_ensure($p); require_once 'lib/tresors.php'; tresors_ensure($p);
foreach (['confidentiel', 'protege', 'lettre', 'libre'] as $i => $n) { $im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 50 * $i, 90, 60)); imagejpeg($im, MEDIA_DIR . "/r-$n.jpg", 90); }
$p->exec("INSERT INTO media(id,title,media_type,filename) VALUES(41,'Papier du confidentiel','image','r-confidentiel.jpg'),(42,'Papier du protégé','image','r-protege.jpg'),(43,'Papier de la lettre','image','r-lettre.jpg'),(44,'Le jardin','image','r-libre.jpg')");
$p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(41,'person',1),(42,'person',3),(43,'person',1),(44,'person',1)");
$p->exec("INSERT INTO investigations(id,person_id,title) VALUES(41,1,'Recherche une'),(42,1,'Recherche deux'),(44,1,'Recherche trois')");
$p->exec("INSERT INTO investigation_conf(investigation_id,conf,lock_hash) VALUES(41,1,''),(42,0,'x')");
$p->exec("INSERT INTO investigation_media(investigation_id,media_id) VALUES(41,41),(42,42),(44,44)");
$p->exec("INSERT INTO tresor_items(id,kind,title,data_json,open_at) VALUES(41,'letter','Lettre','{\"media\":[43]}','2090-01-01')");`);
            for (const where of ['NULL, place_id=NULL', '4, place_id=NULL', 'NULL, place_id=3']) { // la lettre : à personne, à une vivante, à un lieu confidentiel
                php(`require 'lib/bootstrap.php'; db()->exec('UPDATE tresor_items SET person_id=${where} WHERE id=41');`);
                const s = (await get('family_share_preview')).json(), z = await get('family_share_export'); assert.equal(z.status, 200, z.text.slice(0, 200));
                assert.doesNotMatch(z.text, /Papier d/, where); assert.match(z.text, /Le jardin/); assert.equal((s.summary || s).media_skipped_sealed, 3, where); // et le résumé dit combien restent
                assert.doesNotMatch((await get('list&type=media', guest)).text, /Papier de la lettre/, 'invité : ' + where);
            }
            php(`require 'lib/bootstrap.php'; $p = db(); foreach (['media WHERE id>40', 'media_links WHERE media_id>40', 'investigations WHERE id>40', 'investigation_conf WHERE investigation_id>40', 'investigation_media WHERE media_id>40', 'tresor_items WHERE id=41'] as $x) { $p->exec('DELETE FROM ' . $x); }`);
        });
        await t('✉️ la photo d’une lettre encore scellée : absente de la fiche et de son adresse pour un invité, là chez soi ; le jour venu, là pour tous', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $p = db(); require_once 'lib/tresors.php'; tresors_ensure($p); $im = imagecreatetruecolor(300, 200); imagejpeg($im, MEDIA_DIR . '/r-scellee.jpg', 90);
$p->exec("INSERT INTO media(id,title,media_type,filename) VALUES(46,'Photo de la surprise','image','r-scellee.jpg')"); $p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(46,'person',1)");
$p->exec("INSERT INTO tresor_items(id,kind,title,data_json,open_at) VALUES(46,'letter','Lettre','{\"media\":[46]}','2090-01-01')");`);
            const see = async (who) => [/Photo de la surprise|r-scellee/.test((await get('person&id=1', who)).text), (await call('GET', '/media/r-scellee.jpg', who)).status];
            assert.deepEqual(await see(guest), [false, 404]); assert.deepEqual(await see({ cookie }), [true, 200]);
            assert.match((await get('person&id=1', guest)).text, /Pierre/);
            php(`require 'lib/bootstrap.php'; db()->exec("UPDATE tresor_items SET open_at='2020-01-01' WHERE id=46");`); assert.deepEqual(await see(guest), [true, 200]);
            php(`require 'lib/bootstrap.php'; $p = db(); foreach (['media WHERE id=46', 'media_links WHERE media_id=46', 'tresor_items WHERE id=46'] as $x) { $p->exec('DELETE FROM ' . $x); }`);
        });
        /* ═════════ 🔐 la photo d'un dossier confidentiel ou protégé, d'une lettre scellée : une seule règle pour toutes les sorties ═════════ */
        const SEALED = /Papier (du|de|des)|r5-secret/, seal = (on) => php(on ? String.raw`require 'lib/bootstrap.php'; $p = db(); require_once 'lib/enquete_modeles.php'; enqm_ensure($p); require_once 'lib/tresors.php'; tresors_ensure($p); require_once 'lib/connexions.php'; cx_schema($p);
foreach ([51 => ['du confidentiel', 1], 52 => ['du protégé', 3], 53 => ['de la lettre', 1], 54 => ['', 1], 55 => ['des deux dossiers', 1], 56 => ['de la piste', 1], 57 => ['du marqué', 1]] as $i => [$n, $who]) {
    $f = $n === '' ? 'r5-jardin.jpg' : "r5-secret$i.jpg"; $im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 4 * ($i - 50), 90, 60)); imagejpeg($im, MEDIA_DIR . '/' . $f, 90);
    $p->prepare("INSERT INTO media(id,title,media_type,filename) VALUES(?,?,'image',?)")->execute([$i, $n === '' ? 'Le jardin clos' : "Papier $n", $f]); $p->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES($i,'person',$who)");
}
$p->exec("INSERT INTO investigations(id,person_id,title) VALUES(51,1,'Recherche une'),(52,1,'Recherche deux'),(54,1,'Recherche trois'),(57,1,'Recherche quatre')");
$p->exec("INSERT INTO investigation_conf(investigation_id,conf,lock_hash) VALUES(51,1,''),(52,0,'x')"); $p->exec("INSERT INTO element_visibility(entity_type,entity_id,confidential,masked) VALUES('investigation',57,1,0)");
$p->exec("INSERT INTO investigation_media(investigation_id,media_id) VALUES(51,51),(52,52),(54,54),(51,55),(54,55),(57,57)");
$p->exec("INSERT INTO investigation_items(id,investigation_id,kind,title) VALUES(51,51,'lead','Une piste')"); $p->exec("INSERT INTO investigation_item_links(investigation_item_id,entity_type,entity_id) VALUES(51,'media',56)");
$p->exec("INSERT INTO tresor_items(id,kind,title,data_json,open_at) VALUES(51,'letter','Lettre','{\"media\":[53]}','2090-01-01')");` : `require 'lib/bootstrap.php'; $p = db(); foreach (['media WHERE id BETWEEN 51 AND 57', 'media_links WHERE media_id BETWEEN 51 AND 57', 'investigations WHERE id>50', 'investigation_conf WHERE investigation_id>50', 'investigation_media WHERE media_id>50', 'investigation_items WHERE id=51', 'investigation_item_links WHERE entity_id=56', 'tresor_items WHERE id=51', "element_visibility WHERE entity_type='investigation' AND entity_id=57"] as $x) { $p->exec('DELETE FROM ' . $x); }`);
        const sealedOut = (r, what) => { assert.equal(r.status, 200, what + ' ' + r.text.slice(0, 200)); assert.doesNotMatch(r.text, SEALED, what); assert.match(r.text, /Le jardin clos|r5-jardin/, what + ' : la photo d’un dossier ordinaire'); };
        seal(true);
        for (const [what, out, mine] of [
            ['GEDCOM « Pour partager »', 'export_gedcom&gedcom_version=7&share=1', 'export_gedcom&gedcom_version=7&share=0'],
            ['GedZip', 'export_plus&format=gedzip&share=1', 'export_plus&format=gedzip&share=0'],
            ['GedZip, sans rien préciser', 'export_plus&format=gedzip', null],
            ['paquet Gramps .gpkg', 'export_plus&format=gpkg&share=1', 'export_plus&format=gpkg&share=0'],
            ['Gramps .xml', 'export_plus&format=gramps&share=1', 'export_plus&format=gramps&share=0'],
            ['médias .csv « Mode confidentialité »', 'export_csv&type=media&privacy=1', 'export_csv&type=media'],
            ['tout en .csv « Mode confidentialité »', 'export_csv_global&privacy=1', 'export_csv_global']]) {
            await t(`🔐 ${what} : ni photo d’un dossier confidentiel ou protégé, ni photo d’une lettre scellée${mine ? ' ; « tout, pour moi » les garde' : ''}`, async () => {
                const read = async q => { const x = await get(q); if (/gpkg/.test(q) && x.status === 200) { const tar = zlib.gunzipSync(x.buf); x.text = tar.toString('latin1') + zlib.gunzipSync(tar.subarray(512)).toString('utf8'); } return x; }; // .gpkg : un .xml.gz dans une archive
                sealedOut(await read(out), what);
                if (mine) { const r = await read(mine); assert.equal(r.status, 200); for (const w of ['du confidentiel', 'du protégé', 'de la lettre', 'des deux dossiers', 'de la piste', 'du marqué']) assert.ok(r.text.includes('Papier ' + w), what + ', pour moi : ' + w); }
            });
        }
        await t('🔐 📤 la copie pour la famille et « Publier » : ces photos restent ici, et le résumé dit combien', async () => {
            sealedOut(await get('family_share_export'), '📤'); sealedOut(await get('fc_publish_export&photos=1'), 'Publier');
            const s = (await get('family_share_preview')).json(); assert.equal((s.summary || s).media_skipped_sealed, 6);
        });
        await t('🔐 📦 un colis : ces photos n’y entrent pas, même demandées une par une', async () => {
            const b = await post('colis_build', { src: 'media:51-52-53-54-55-56-57', to: 'Léa', from: 'Moi', message: '', opts: { notes: 1 }, consent: [] }), j = b.json(), token = j.token || j.result?.token; assert.ok(token, b.text.slice(0, 200));
            for (let i = 0; i < 60; i++) { const s = await post('colis_step', { token }), x = s.json(), r = x.result || x; if (r.phase === 'done' || s.status !== 200) break; }
            sealedOut(await get(`colis_dl&token=${token}&n=1`), 'colis');
        });
        await t('🔐 invité et consultation : ni sur la fiche, ni dans la galerie, ni par l’adresse du fichier ; « à partager » non plus ; chez soi, tout est là', async () => {
            for (const q of ['person&id=1', 'list&type=media']) sealedOut(await get(q, guest), 'invité ' + q);
            assert.doesNotMatch((await get('person&id=3', guest)).text, SEALED); sealedOut(await get('person&id=1&share=1'), 'fiche à partager');
            for (const i of [51, 52, 53, 55, 56, 57]) { assert.equal((await call('GET', `/media/r5-secret${i}.jpg`, guest)).status, 404, 'invité, fichier ' + i); assert.equal((await call('GET', `/media/r5-secret${i}.jpg`, { cookie })).status, 200); }
            assert.equal((await call('GET', '/media/r5-jardin.jpg', guest)).status, 200);
            const mine = (await get('person&id=1')).text + (await get('list&type=media')).text; for (const w of ['du confidentiel', 'du protégé', 'de la lettre', 'des deux dossiers']) assert.ok(mine.includes('Papier ' + w), 'chez soi : ' + w);
        });
        await t('🔐 le site : ces photos n’y paraissent pas, même posées à la main dans une galerie', async () => {
            const sv = await post('save_website', { name: 'Galerie', data: { ...site, settings: { title: 'Galerie', lang: 'fr' }, pages: [page('p1', 'Accueil', '<h1>Photos</h1><img src="media/r5-jardin.jpg" alt="Le jardin clos">' + [51, 52, 53, 55, 56, 57].map(i => `<img src="media/r5-secret${i}.jpg" alt="Vue ${i}">`).join('') )] } }), id = Number(sv.json().result?.id || sv.json().id); assert.ok(id, sv.text.slice(0, 200));
            const z = await get('website_export&id=' + id); sealedOut(z, 'site .zip'); assert.equal(new Set(z.text.match(/images\/m\d+\.jpg/g) || []).size, 1, 'une seule image : le jardin');
            sealedOut(await post('website_v5a', { id, mode: 'zip' }), 'site avancé');
        });
        await t('🔐 « Questions à un proche » et « Qui est sur cette photo ? » : le fichier envoyé part sans ces photos ni leur titre', async () => {
            const ids = [51, 52, 53, 55, 56, 57, 54], idOf = r => { assert.equal(r.status, 200, r.text.slice(0, 200)); return Number((r.text.match(/"id": ?(\d+)/) || [])[1]); };
            const q = idOf(await post('qp_write', { op: 'save', title: 'Souvenirs', recipient_text: 'Léa', recipient: '', questions: ids.map(i => ({ text: 'Et là ?', kind: 'photo', media_id: i })) }));
            const a = idOf(await post('pa_write', { op: 'save', title: 'Qui est-ce ?', media_ids: ids, faces: ids.map(i => ({ media_id: i, x: 10, y: 10, w: 20, h: 20 })), names: [] }));
            for (const [w, id] of [['qp_write', q], ['pa_write', a]]) { const r = await post(w, { op: 'render', id, mode: 'file' }); sealedOut(r, w); assert.equal((r.text.match(/data:image/g) || []).length, 1, w + ' : une seule photo jointe'); assert.match(r.text, /pas pu être jointe/); }
        });
        await t('🔐 livre de famille « Mode confidentialité », musée et présentation : ces photos restent ici', async () => {
            const book = await get('export_family_book&format=html&privacy=1'); sealedOut(book, 'livre'); assert.match((await get('export_family_book&format=html')).text, /Papier du confidentiel/);
            const mid = (await get('museums')).json().museums[0].id; php(`require 'lib/bootstrap.php'; $p = db(); foreach ([51, 53, 54] as $m) { $p->exec("INSERT INTO museum_items(room_id,kind,media_id,title) SELECT id,'photo',$m,'' FROM museum_rooms WHERE museum_id=${mid} ORDER BY id LIMIT 1"); }`);
            for (const f of ['lcnda', 'site']) { const r = await get(`museum_export&id=${mid}&format=${f}`); assert.equal(r.status, 200); assert.doesNotMatch(r.text, SEALED, 'musée ' + f); }
            php("require 'lib/bootstrap.php'; db()->exec('DELETE FROM museum_items WHERE media_id>50');");
            const d = (await post('keynote_v5a_privacy', { ids: [1], files: ['r5-secret51.jpg', 'r5-secret52.jpg', 'r5-secret53.jpg', 'r5-jardin.jpg'] })).json(); assert.deepEqual([...d.refused].sort(), ['r5-secret51.jpg', 'r5-secret52.jpg', 'r5-secret53.jpg']);
        });
        await t('🔐 le site de la famille (comptes, même « gérer ») et les envois : ces photos ne se donnent pas', async () => {
            const out = php(`require 'lib/bootstrap.php'; $p = db(); require_once 'lib/comptes_famille.php'; require_once 'lib/envoi_prive.php';
foreach (['lire', 'gerer'] as $role) { $a = ['id' => 0, 'role' => $role, 'scope_kind' => 'tout', 'scope_person' => 0, 'living' => 'caches', 'can_notes' => 1]; echo $role, ':', implode(',', array_filter(range(51, 57), static fn($i) => fc_media_ok($p, $a, $i, null) !== null)), ' '; }
echo 'refus d’envoi:', implode(',', array_filter(range(51, 57), static fn($i) => envoi_media($p, $i) === 'image'));`);
            assert.equal(out.trim(), 'lire:54 gerer:54 refus d’envoi:51,52,53,55,56,57');
        });
        await t('🔐 🤝 travail à deux : le paquet part sans ces photos, et ne les annonce pas « supprimées »', async () => {
            const st = await post('sync_start', { author: 'Moi' }); assert.equal(st.status, 200, st.text.slice(0, 200));
            php(`require 'lib/bootstrap.php'; db()->exec("UPDATE media SET title=title || ' (relu)' WHERE id BETWEEN 51 AND 57");`);
            const r = await get('sync_export'); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.doesNotMatch(r.text, SEALED);
            const c = r.json().changes; assert.deepEqual(c.filter(x => x.op === 'delete'), []); assert.deepEqual(c.filter(x => x.tbl.startsWith('media')).map(x => x.tbl + ':' + x.op + ':' + (x.after?.title || '')), ['media:update:Le jardin clos (relu)']);
        });
        await t('🤝 travail à deux : un lieu confidentiel n’est pas donné, et ne vide pas celui que l’autre a déjà', async () => {
            const st = await post('sync_start', { author: 'Moi' }); assert.equal(st.status, 200, st.text.slice(0, 200));
            const [id, name] = JSON.parse(php(`require 'lib/bootstrap.php'; echo json_encode(db()->query("SELECT e.place_id, p.name FROM events e JOIN element_visibility v ON v.entity_type='place' AND v.entity_id=e.place_id AND v.confidential=1 JOIN places p ON p.id=e.place_id")->fetch(PDO::FETCH_NUM));`));
            const send = async sql => { php(`require 'lib/bootstrap.php'; db()->exec(${JSON.stringify(sql)});`); const r = await get('sync_export'); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.ok(!r.text.includes(name), 'le nom du lieu'); return r.json().changes.filter(x => x.tbl === 'events'); };
            assert.deepEqual((await send("UPDATE media SET title=title || ' !' WHERE id=54")).map(x => [x.before.place_id, x.after.place_id]), []); // rien n'y a été changé
            for (const _ of [1, 2]) { const c = await send(`UPDATE events SET description=COALESCE(description,'') || ' relu' WHERE place_id=${id}`); assert.ok(c.length); for (const x of c) assert.ok(x.after.place_id && x.after.place_id === x.before.place_id, 'le lieu est gardé'); }
        });
        seal(false);
        await t('📊 un diagramme qui sort : ni nom, ni date d’une personne cachée ; les autres lignes entières', async () => {
            const spec = { kind: 'timeline', viv: 1, o: { title: 'Autour de Hélène DURAND' }, rows: [{ name: 'Hélène DURAND', start: '3 mai 1985', end: '', job: 'Dentiste' }, { name: 'Louis MAZAUD', start: '1850', end: '1920', note: 'Vu par Helene Durand' }, { name: 'H. D.', pid: 4, start: '1985' }] };
            const r = await post('keynote_v5a_privacy', { diagram: spec }); assert.equal(r.status, 200, r.text.slice(0, 200)); const d = r.json().diagram;
            clean(JSON.stringify(d), 'diagramme'); assert.doesNotMatch(JSON.stringify(d), /1985|Dentiste|H\. D\./); assert.equal(d.rows.length, 3); assert.equal(d.rows[1].name, 'Louis MAZAUD'); assert.equal(d.rows[1].start, '1850');
        });
        await t('📊 « les contradictions entre sources » à partager : jamais la date ni le lieu de naissance d’un vivant, même sans son nom', async () => {
            php(`require 'lib/bootstrap.php'; $p = db(); foreach ([[901, 4, '7 juin 1986', 1986], [902, 3, '1851', 1851]] as [$i, $w, $d, $y]) { $p->exec("INSERT INTO events(id,scope,person_id,event_type_id,date_text,year,sort_date,place_id) SELECT $i,'person',$w,id,'$d',$y,'$y',1 FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1"); }`);
            const r = await get('diagram_lot17&what=contradictions&share=1'); assert.equal(r.status, 200); assert.doesNotMatch(r.text, /198[56]|Personne vivante/); assert.match(r.text, /Louis MAZAUD/);
            assert.match((await get('diagram_lot17&what=contradictions')).text, /3 mai 1985/); // à l'écran, chez soi
            php(`require 'lib/bootstrap.php'; db()->exec('DELETE FROM events WHERE id IN (901,902)');`);
        });
        await t('🎬 films : la carte de la vie et les modèles du Studio ne nomment, ne datent ni ne comptent une personne cachée', async () => {
            php(`require 'lib/bootstrap.php'; $p = db(); $p->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(9,3,4)"); $p->exec("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) SELECT 'family',9,id,'3 mai 1910',1910,'1910-05-03',1 FROM event_types WHERE gedcom_tag='MARR' LIMIT 1");`);
            assert.match((await get('carte_vie&person=3&family=1')).text, /DURAND/); // à l'écran, chez soi
            const v = await get('carte_vie&person=3&family=1&share=1'); assert.equal(v.status, 200); clean(v.text, 'carte de la vie'); assert.match(v.text, /Louis MAZAUD/); assert.match(v.text, /Personne vivante/);
            const a = await get('anim_people&share=1'), d = a.json(); clean(a.text, 'Studio'); const p4 = d.people.find(p => p.id === 4), p5 = d.people.find(p => p.id === 5);
            assert.deepEqual([p4.f, p4.by, p4.bp, p4.occ], ['Personne vivante', null, null, '']); assert.equal(p5.mo, 4); // l'arbre garde sa forme
            assert.ok(!d.events.some(e => [4, 5, 6].includes(e[0])) && !d.couples.length && d.events.some(e => e[0] === 3)); assert.match((await get('anim_people')).text, /DURAND/);
        });

        await t('le nom d’une personne cachée relevé dans un acte ou un recensement (« Variantes de nom » de sa fiche) est retiré comme les autres', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $p = db(); $ty = (int) $p->query("SELECT id FROM event_types ORDER BY id LIMIT 1")->fetchColumn();
$p->exec("INSERT INTO events(id,scope,person_id,event_type_id,date_text,year,sort_date,first_name,last_name) VALUES(900,'person',4,$ty,'2010',2010,'2010','Solène','BEAUVILLIERS')");
$p->exec("INSERT INTO census_records(id,year,date_text) VALUES(900,1866,'1866')"); $p->exec("INSERT INTO census_members(census_id,person_id,first_name,display_name) VALUES(900,6,'Janine','VALLOMBREUSE')");
$p->exec("INSERT INTO notes(id,entity_type,entity_id,title,body) VALUES(900,'person',1,'Souvenir','Raconté par Hélène BEAUVILLIERS, par Solène Beauvilliers et par Janine VALLOMBREUSE ; Louis MAZAUD écoutait')");`);
            assert.match((await get('person&id=1')).text, /BEAUVILLIERS/); // le propriétaire
            for (const [q, h] of [['person&id=1', guest], ['export_gedcom&gedcom_version=7&share=1'], ['export_json&privacy=1'], ['family_share_export']]) { const r = await get(q, h); assert.equal(r.status, 200, q); assert.doesNotMatch(r.text, /beauvilliers|vallombreuse/i, q); assert.match(r.text, /Louis MAZAUD écoutait/, q); }
            php(`require 'lib/bootstrap.php'; $p = db(); foreach (['events WHERE id=900', 'census_members WHERE census_id=900', 'census_records WHERE id=900', 'notes WHERE id=900'] as $x) { $p->exec('DELETE FROM ' . $x); }`);
        });

        /* ═════════ les textes, côté serveur ═════════ */
        await t('retirer un nom : toutes les écritures, et jamais le nom d’une personne montrée', async () => {
            const out = php(String.raw`
require 'lib/bootstrap.php'; require 'lib/visibilite.php'; require 'lib/noms_caches.php'; $pdo = db(); $n = noms_caches($pdo, vis_guest_hidden_ids($pdo));
$say = static fn(string $s): string => noms_retirer($s, $n, '[X]');
echo json_encode(array_map($say, ["H\u{e9}l\u{e8}ne DURAND \xE9 Tulle", 'Hélène_DURAND', 'DURAND (Hélène', 'DURAND/Hélène', 'Hélène DURAND', 'Helene Durand', 'HÉLÈNE LOUISE DURAND', 'DURAND, Hélène', 'Louise DURAND', "He\u{301}le\u{300}ne DURAND", 'Paul LACOMBE', 'Marie Paul LACOMBE', 'Louis MAZAUD', 'les DURANDEAU']), JSON_UNESCAPED_UNICODE);`);
            const o = JSON.parse(out); assert.match(o.shift(), /^\[X\] . Tulle$/);
            assert.deepEqual(o, ['[X]', '[X]', '[X]', '[X]', '[X]', '[X]', '[X]', '[X]', '[X]', '[X]', 'Marie Paul LACOMBE', 'Louis MAZAUD', 'les DURANDEAU']);
        });
        await t('annonces et battues : tous les prénoms, sans accents, le nom d’abord', async () => {
            const grab = (f, fn) => { const m = new RegExp(`^function ${fn}\\([\\s\\S]*?^\\}`, 'm').exec(fs.readFileSync(path.join(root, 'lib', f), 'utf8')); return m[0].replaceAll('__DIR__', "'" + path.join(root, 'lib').replaceAll('\\', '/') + "'"); };
            const out = php(`require 'lib/bootstrap.php'; ${grab('annonces.php', 'ann_scrub')} ${grab('battue_plus.php', 'bplus_scrub')} $n = [['first' => 'Hélène Louise', 'last' => 'DURAND']]; $o = [];
foreach (['Hélène DURAND', 'Hélène Louise DURAND', 'Helene Durand', 'DURAND, Hélène', 'Marie DURAND'] as $s) { $o[] = (int) (ann_scrub("Vu $s hier", $n) === "Vu $s hier"); $o[] = (int) (bplus_scrub("Vu $s hier", $n) === "Vu $s hier"); } echo implode('', $o);`);
            assert.equal(out.trim(), '0000000011');
        });
    } finally { srv.kill(); }

    /* ═════════ les modules de la page (sans navigateur) ═════════ */
    const js = f => path.join(root, 'assets/js', f), src = f => fs.readFileSync(js(f), 'utf8');
    const grabJs = (f, re) => { const m = re.exec(src(f)); assert.ok(m, 'introuvable dans ' + f); return m[0]; };
    await t('page : le retrait des noms commun (annonce, présentation, trésors)', async () => {
        const ND = require(js('app-noms-dates.js')); global.window = { LCNDA_NOMS_DATES: ND };
        const scrub = new Function(grabJs('heritage-annonce.js', /function scrubText\([\s\S]*?\n {4}\}/) + '; return scrubText;')(), names = [{ first: 'Hélène Louise', last: 'DURAND' }];
        for (const s of ['Hélène DURAND', 'Hélène Louise DURAND', 'Helene Durand', 'HELENE DURAND', 'DURAND, Hélène', 'He\u0301le\u0300ne DURAND']) assert.equal(scrub(`Vu ${s} hier`, names, '[X]'), 'Vu [X] hier');
        assert.equal(scrub('Marie DURAND et Jeanne DURANDEAU', names, '[X]'), 'Marie DURAND et Jeanne DURANDEAU');
        const P = ND.peopleScrubber([{ first: 'Paul', last: 'LACOMBE', name: 'Paul LACOMBE' }], [{ first: 'Marie Paul', last: 'LACOMBE', name: 'Marie Paul LACOMBE' }]);
        assert.equal(P.scrub('Paul LACOMBE et Marie Paul LACOMBE', '[X]'), '[X] et Marie Paul LACOMBE');
    });
    await t('🔎 l’enquête photo « Partager sans risque », la lettre au cousin et le dossier d’expert s’appuient sur la liste du serveur', async () => {
        const ND = require(js('app-noms-dates.js')), noNames = grabJs('heritage-enquete-photo-aides.js', /async function noNames\(\) \{[\s\S]*?\n {4}\}/);
        global.window = { LCNDA_NOMS_DATES: ND }; const make = api => new Function('A', 'T', noNames + '; return noNames;')(() => ({ api }), s => s);
        const say = await make(async () => ({ forbidden: ['Hélène Louise DURAND', 'Hélène DURAND'] }))(); assert.equal(say('Chez Helene Durand'), 'Chez [nom retiré]');
        await assert.rejects(make(async () => { throw new Error('panne'); })()); // sans la liste, rien n'est fabriqué
        assert.match(src('heritage-enquete-photo-plus.js'), /_noNames\(\)/);
    });
    await t('📊 un diagramme rempli par l’app sort sans vivants (SVG, CSV, JSON, film du Studio) ; tapé à la main, il sort tel quel ; sans réponse du serveur, rien ne sort', async () => {
        const vm = require('node:vm'), asked = [], files = []; let mute = false;
        const el = () => ({ style: {}, click() {}, remove() {}, classList: { add() {}, remove() {}, contains: () => false }, getContext: () => ({ measureText: s => ({ width: String(s).length * 7 }) }) });
        const doc = { documentElement: el(), body: { ...el(), appendChild() {} }, head: { appendChild() {} }, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {}, createElement: el }, ls = { getItem: () => null, setItem() {}, removeItem() {} }, win = { document: doc, localStorage: ls, addEventListener() {}, setTimeout };
        win.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, toast() {}, esc: String, escapeHtml: String, api: async (a, p, o) => { asked.push([a, p?.share]);
            if (a === 'keynote_v5a_privacy') { if (mute) throw new Error('HTTP 503'); return { diagram: JSON.parse(JSON.stringify(o.body.diagram).replaceAll('Hélène DURAND', 'Personne vivante').replaceAll('1985', '')) }; }
            if (a === 'anim_people') return { people: [{ id: 1, f: 'Louis', l: 'MAZAUD', g: 'm', by: 1850 }], places: {}, events: [], couples: [], root: 1 }; return {}; } };
        const sb = vm.createContext({ window: win, document: doc, localStorage: ls, console, setTimeout, clearTimeout, performance, Intl, Blob, structuredClone, addEventListener() {}, MutationObserver: class { observe() {} }, CSS: { escape: String }, fetch: () => new Promise(() => {}), navigator: { language: 'fr' }, location: { search: '' }, Image: class { set src(v) { setTimeout(() => this.onerror?.(), 0); } }, URL: { createObjectURL: b => { files.push(b); return 'blob:x'; }, revokeObjectURL() {} } });
        for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-perso.js', 'heritage-diagrams.js', 'heritage-diagram-donnees.js', 'heritage-anim-render.js']) vm.runInContext(src(f), sb, { filename: f });
        const I = win.LCNDA_EXT.diagramsInternals, R = win.LCNDA_EXT.animRender, rows = [{ name: 'Hélène DURAND', roles: 'Vie', start: '1985', end: '' }, { name: 'Louis MAZAUD', roles: 'Vie', start: '1850', end: '1920' }];
        const out = async spec => { const o = {}; for (const f of ['svg', 'csv', 'json']) { files.length = 0; await I.exportAs(f, 'essai', spec); o[f] = await files.at(-1).text(); } o.film = JSON.stringify((await R.prepare({ id: 's' + asked.length, type: 'diagram', spec }, 640, 360)).spec); return o; };
        const filled = { kind: 'timeline', viv: 1, o: { title: 'Autour de Hélène DURAND' }, rows }, typed = { kind: 'timeline', o: { title: 'Ma liste' }, rows };
        for (const [f, x] of Object.entries(await out(filled))) { assert.doesNotMatch(x, /DURAND|1985/, f); assert.match(x, /Louis MAZAUD/, f); }
        for (const [f, x] of Object.entries(await out(typed))) assert.match(x, /DURAND/, f);
        assert.match(JSON.stringify(await I.resolveLive(filled)), /DURAND/); // chez soi, rien ne change
        await R.prepare({ id: 'arbre', type: 'tree' }, 640, 360); assert.ok(asked.some(([a, share]) => a === 'anim_people' && share), 'le Studio demande des données à partager');
        mute = true; files.length = 0; for (const f of ['svg', 'csv', 'json']) await assert.rejects(I.exportAs(f, 'essai', filled), f); assert.equal(files.length, 0); assert.equal((await R.prepare({ id: 'muet', type: 'diagram', spec: filled }, 640, 360)).ok, false);
        const D = src('heritage-diagrams.js'); assert.equal((D.match(/apply: s => \{ spec = (?!viv\()/g) || []).length, 0, '« Partir des données » marque toujours le diagramme'); assert.match(D, /spec: viv\(clone\(given\)\)/);
    });
    await t('📤 une photo qui part (suivi, dossier complet, archive, conversion) : sans son en-tête, dans le bon sens, sans la vidéo d’une « photo animée »', async () => {
        const B = require(js('app-lot-engine.js')), b = (...x) => Buffer.from(x), mark = Buffer.from('GPS-DE-LA-MAISON'), seg = (m, d) => Buffer.concat([b(0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255), d]);
        const tiff = b(0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0); // sens 6 : un téléphone tenu droit
        const jpg = Buffer.concat([b(0xff, 0xd8), seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')), seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff, mark])), b(0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9)]);
        const out = B.noMeta(new Uint8Array(jpg)); assert.ok(EXIF.test(jpg.toString('latin1'))); assert.doesNotMatch(Buffer.from(out).toString('latin1'), EXIF); assert.equal(B.exifInfo(out).orientation, 6); assert.deepEqual([...out.slice(-9)], [...jpg.subarray(-9)]);
        const u32 = n => { const x = Buffer.alloc(4); x.writeUInt32LE(n); return x; }, ch = (n, d) => Buffer.concat([Buffer.from(n), u32(d.length), d, d.length & 1 ? b(0) : b()]);
        const body = Buffer.concat([ch('VP8X', b(0x1c, 0, 0, 0, 1, 0, 0, 1, 0, 0)), ch('VP8 ', b(1, 2, 3)), ch('EXIF', mark), ch('XMP ', mark)]), webp = Buffer.concat([Buffer.from('RIFF'), u32(4 + body.length), Buffer.from('WEBP'), body]);
        const w = Buffer.from(B.noMeta(new Uint8Array(webp))); assert.doesNotMatch(w.toString('latin1'), EXIF); assert.equal(w.readUInt32LE(4), w.length - 8); assert.equal(w[20], 0x10); assert.ok(w.includes(Buffer.from([1, 2, 3])));
        for (const f of ['heritage-suivi-partage.js', 'app-fiche-exports.js', 'app-archives.js', 'app-convertir.js']) assert.match(src(f), /\.noMeta\(/, f);
        // une « photo animée » de téléphone : une vidéo avec sa position, collée après l'image ; des octets perdus dans l'en-tête ; une photo coupée
        const scan = b(0xff, 0xda, 0, 2, 1, 2, 0xff, 0, 3, 0xff, 0xd0, 4, 0xff, 0xc4, 0, 3, 9, 0xff, 0xda, 0, 2, 5, 0xff, 0xd9), head = jpg.subarray(0, -9), film = Buffer.concat([Buffer.from('\0\0\0\x18ftypmp42'), mark, scan]);
        const shots = { animée: Buffer.concat([head, scan, film]), trouée: Buffer.concat([jpg.subarray(0, 2), seg(0xe0, Buffer.from('JFIF\0')), b(0, 0, 7), seg(0xe1, mark), scan]), coupée: Buffer.concat([head, scan.subarray(0, 8)]) };
        const phpPath = findPhp([devBundledPhp()]), server = u => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', "require 'lib/text.php'; echo base64_encode(image_strip_metadata(base64_decode(stream_get_contents(STDIN))));"], { cwd: root, input: u.toString('base64'), encoding: 'utf8' }); return Buffer.from(r.stdout, 'base64'); };
        for (const [n, u] of Object.entries(shots)) for (const [who, x] of [['page', Buffer.from(B.noMeta(new Uint8Array(u)))], ...(phpPath ? [['serveur', server(u)]] : [])]) {
            assert.doesNotMatch(x.toString('latin1'), EXIF, `${n} (${who})`); const end = n === 'coupée' ? scan.subarray(0, 8) : scan; assert.deepEqual([...x.subarray(-end.length)], [...end], `${n} (${who}) : l’image entière, rien après`);
        }
    });

    fs.rmSync(dir, { recursive: true, force: true });
    console.log(failed ? `${failed} essai(s) raté(s)` : 'Tout est bon.');
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
