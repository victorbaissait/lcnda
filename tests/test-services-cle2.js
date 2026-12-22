'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔑 Services avec ma clé, série 2 (lib/services_cle2*.php) :   node tests/test-services-cle2.js
 * Un vrai « php -S » (GENEALOGY_TEST=1) et des services SIMULÉS sur cet ordinateur (jamais un vrai service) :
 *  LCNDA_TEST_SC2_ORIGIN remplace les hôtes officiels ; « ton serveur » est 127.0.0.1 avec « 🏠 serveur de mon réseau ».
 *  LCNDA_TEST_SC2_KEYS donne de FAUSSES clés (le vrai stockage est « 🔑 Mes clés », fabriqué à part).
 * Vérifie : éteint sans clé ; ce qui part ; anti-SSRF ; vivants et confidentiels refusés ; Immich sans visages ; ORS : des positions
 * seulement ; GET sans écriture ; consultation : rien ; aucune clé dans les réponses ni dans la base.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const http = require('node:http');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 10).join('\n    ')); } };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');
const KEYS = {dpla: 'FAUSSE-CLE-DPLA-0123456789abcdef', smithsonian: 'FAUSSE-CLE-SI-0123456789', paperless: 'FAUX-JETON-PAPERLESS-42', immich: 'FAUSSE-CLE-IMMICH-77', languagetool: 'moi@example.test:FAUSSE-LT-99'};
const UUID = '11111111-2222-3333-4444-555555555555';

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : essais sautés'); process.exit(0); }

    /* ═════ les faux services ═════ */
    const calls = [];
    const fake = http.createServer((req, res) => {
        let body = []; req.on('data', c => body.push(c)); req.on('end', () => {
            body = Buffer.concat(body).toString('latin1');
            const u = new URL(req.url, 'http://x'); calls.push({path: u.pathname, query: u.search, headers: req.headers, body});
            const json = (o, code = 200) => { res.writeHead(code, {'Content-Type': 'application/json'}); res.end(JSON.stringify(o)); };
            const p = u.pathname;
            if (p === '/api.dp.la/v2/items') return json({count: 1, docs: [{id: 'a1', sourceResource: {title: ['Ferme <b>VALOMBRE</b>'], date: {displayDate: '1890'}}, isShownAt: 'https://example.org/item/1', rights: 'http://rightsstatements.org/vocab/NoC-US/1.0/', dataProvider: {name: 'Bibliothèque test'}}]});
            if (p === '/api.openverse.org/v1/images/') return json({result_count: 2, results: [
                {id: UUID, title: 'Moulin', creator: 'Anne', license: 'by', license_version: '4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', foreign_landing_url: 'https://example.org/moulin', source: 'flickr'},
                {id: '99999999-2222-3333-4444-555555555555', title: 'Interdit', license: 'by-nc', license_url: 'https://creativecommons.org/licenses/by-nc/4.0/'}]});
            if (p === `/api.openverse.org/v1/images/${UUID}/`) return json({id: UUID, title: 'Moulin', creator: 'Anne', license: 'by', license_version: '4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', foreign_landing_url: 'https://example.org/moulin', source: 'flickr'});
            if (p === `/api.openverse.org/v1/images/${UUID}/thumb/`) { res.writeHead(200, {'Content-Type': 'image/jpeg'}); return res.end(JPEG); }
            if (p === '/api.digitalnz.org/v3/records.json') return json({search: {result_count: 2, results: [{id: 1, title: 'Papers Past', is_commercial_use: false}, {id: 2, title: 'Photo libre', is_commercial_use: true, landing_url: 'https://example.org/nz'}]}});
            if (p === '/www.ncei.noaa.gov/access/services/data/v1') return json([{STATION: 'USW00014739', NAME: 'BOSTON, MA US', LATITUDE: '42.36', LONGITUDE: '-71.01', DATE: '1890-06-02', TMAX: '24.4', TMIN: '13.3', PRCP: '0.0'}]);
            // ton serveur
            if (p === '/api/documents/post_document/') return json('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
            if (p === '/api/tasks/') return json([{status: 'SUCCESS', related_document: 5}]);
            if (p === '/api/documents/5/') return json({id: 5, content: 'Acte de naissance de Jean MAZAUD, 1850', tags: [3]});
            if (p === '/api/tags/') return json({results: [{id: 3, name: 'état civil'}]});
            if (p === '/api/albums') return json([{id: UUID, albumName: 'Cousinade 1960', assetCount: 1, people: [{name: 'NE PAS REPRENDRE'}]}]);
            if (p === `/api/albums/${UUID}`) return json({albumName: 'Cousinade 1960', assets: [{id: UUID, type: 'IMAGE', originalFileName: 'photo.jpg', fileCreatedAt: '1960-07-14T10:00:00Z', people: [{name: 'Visage reconnu'}], faces: [1]}]});
            if (p === `/api/assets/${UUID}`) return json({id: UUID, originalFileName: 'photo.jpg', fileCreatedAt: '1960-07-14T10:00:00Z', people: [{name: 'Visage reconnu'}]});
            if (p === `/api/assets/${UUID}/original`) { res.writeHead(200, {'Content-Type': 'image/jpeg'}); return res.end(JPEG); }
            if (p === '/v1/audio/transcriptions') return json({text: 'Bonjour mamie', segments: [{start: 0, end: 2.5, text: ' Bonjour mamie'}]});
            if (p === '/v2/check' || p === '/api.languagetoolplus.com/v2/check') return json({language: {name: 'French'}, matches: [{offset: 10, length: 5, message: 'Faute', replacements: [{value: 'essai'}], rule: {id: 'R', category: {name: 'Ortho'}}}]});
            if (p === '/v2/matrix/driving-car') return json({durations: [[0, 600, 3600], [600, 0, 3000], [3600, 3000, 0]], distances: [[0, 10, 60], [10, 0, 50], [60, 50, 0]]});
            if (p === '/v2/directions/driving-car') return json({routes: [{segments: [{steps: [{instruction: 'Tout droit', distance: 1000, duration: 60}]}]}]});
            json({error: 'inconnu'}, 404);
        });
    });
    const fport = await freePort(); await new Promise(r => fake.listen(fport, '127.0.0.1', r));
    const ORIGIN = `http://127.0.0.1:${fport}`;

    /* ═════ l'app ═════ */
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-sc2-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const keysFile = path.join(dir, 'fausses-cles.json'); fs.writeFileSync(keysFile, JSON.stringify(KEYS));
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', LCNDA_TEST_SC2_ORIGIN: ORIGIN, LCNDA_TEST_SC2_KEYS: keysFile};
    fs.writeFileSync(path.join(dir, 'media', 'scan1.jpg'), JPEG); fs.writeFileSync(path.join(dir, 'media', 'scan2.jpg'), JPEG); fs.writeFileSync(path.join(dir, 'media', 'scan3.jpg'), JPEG);
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status,is_private) VALUES(1,'Jean','MAZAUD','male',1,'deceased',0),(2,'Paul','DURAND','male',0,'living',0),(3,'Marie','LACOMBE','female',0,'deceased',1)");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Boston','États-Unis',42.3601,-71.0589),(2,'Tulle','France',45.267,1.771),(3,'Brive-la-Gaillarde','France',45.159,1.533)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,1,'BIRT','2 JUN 1890',1890,1],[2,1,'DEAT','1950',1950,2],[3,2,'BIRT','2 JUN 1990',1990,1],[4,3,'BIRT','1850',1850,2],[5,3,'DEAT','1920',1920,2]] as [$id,$pid,$tag,$dt,$y,$pl]) { $ev->execute([$id,'person',$pid,$t($tag),$dt,$y,$pl]); }
$m = $pdo->prepare("INSERT INTO media(id,title,media_type,filename) VALUES(?,?,'image',?)");
$m->execute([1,'Acte MAZAUD','scan1.jpg']); $m->execute([2,'Photo DURAND','scan2.jpg']); $m->execute([3,'Lettre LACOMBE','scan3.jpg']);
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES(1,'person',1,1),(2,'person',2,1),(3,'person',3,1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !String(seed.stdout).startsWith('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const kill = () => { try { proc.kill(); } catch (_) {} try { fake.close(); } catch (_) {} };
    process.on('exit', kill);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 300; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const get = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}}); const text = await r.text(); let json = {}; try { json = JSON.parse(text); } catch (_) {} return {status: r.status, json, text}; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({...body, csrf})}); const text = await r.text(); let json = {}; try { json = JSON.parse(text); } catch (_) {} return {status: r.status, json, text}; };
    const php = code => String(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; ${code}`], {cwd: appRoot, encoding: 'utf8', env}).stdout).trim();
    const noKey = text => { for (const k of Object.values(KEYS)) { assert.ok(!text.includes(k), 'une clé a fui : ' + k.slice(0, 12)); assert.ok(!text.includes(k.split(':').pop()), 'une clé a fui'); } };
    const own = {base_url: ORIGIN, lan_ok: true};

    try {
        await t('état : 14 services, aucune clé renvoyée ; un GET n’écrit rien (pas de table créée)', async () => {
            const r = await get('sc2_state');
            assert.equal(r.status, 200, r.text);
            assert.equal(r.json.services.length, 14, '11 services cochés + 3 sans clé');
            noKey(r.text);
            assert.equal(r.json.services.find(s => s.id === 'parismusees').link, true, 'Paris Musées : lien seulement');
            assert.equal(r.json.services.find(s => s.id === 'dpla').has_key, true);
            assert.equal(r.json.services.find(s => s.id === 'bhl').ready, false, 'BHL sans clé : éteint');
            for (const s of r.json.services) assert.ok(s.licence && s.licence_url && s.read?.url && s.read?.quote && s.sends, s.id);
            assert.equal(php(`echo db_table_exists(db(), 'services_cle2_conf') ? 'oui' : 'non';`), 'non');
        });
        await t('éteint sans clé (BHL) et sans « Allumer » (Openverse, NOAA) : refusé, aucun appel', async () => {
            const n = calls.length;
            assert.equal((await get('sc2_search', {id: 'bhl', q: 'rosa'})).status, 422);
            assert.match((await get('sc2_search', {id: 'openverse', q: 'moulin'})).json.error, /allume/i);
            assert.equal(calls.length, n);
        });
        await t('DPLA : la recherche part avec la clé, la notice revient nettoyée, avec source et licence ; la clé ne revient jamais', async () => {
            const r = await get('sc2_search', {id: 'dpla', q: 'Valombre ferme'});
            assert.equal(r.status, 200, r.text);
            assert.equal(r.json.rows[0].title, 'Ferme VALOMBRE', 'balises retirées');
            assert.match(r.json.rows[0].source, /DPLA/); assert.ok(r.json.rows[0].licence);
            noKey(r.text);
            const c = calls.at(-1); assert.equal(c.path, '/api.dp.la/v2/items'); assert.match(c.query, /api_key=FAUSSE-CLE-DPLA/); assert.match(c.query, /q=Valombre/);
            assert.match(String(c.headers['user-agent']), /LCNDA-genealogie/);
        });
        await t('un nom de personne vivante ou confidentielle ne part pas (aucun appel)', async () => {
            const n = calls.length;
            for (const q of ['Paul DURAND', 'durand paul', 'Marie LACOMBE']) { const r = await get('sc2_search', {id: 'dpla', q}); assert.equal(r.status, 422, q); assert.match(r.json.error, /vivante|confidentielle/); }
            assert.equal(calls.length, n);
        });
        await t('Openverse : allumé à la main ; les licences « NC » écartées ; « ＋ Garder » range l’image avec licence et auteur, ↶ Annuler', async () => {
            assert.equal((await post('sc2_conf_save', {id: 'openverse', opts: {on: true}})).status, 200);
            const r = await get('sc2_search', {id: 'openverse', q: 'moulin'});
            assert.equal(r.status, 200, r.text);
            assert.equal(r.json.rows.length, 1); assert.equal(r.json.rows[0].licence, 'CC BY 4.0');
            assert.match(calls.find(c => c.path === '/api.openverse.org/v1/images/').query, /license_type=commercial/);
            const k = await post('sc2_keep', {id: 'openverse', item: UUID, person_id: 1});
            assert.equal(k.status, 200, k.text);
            const mid = k.json.result.media_id;
            const desc = php(`echo db()->query("SELECT description FROM media WHERE id=${mid}")->fetchColumn();`);
            assert.match(desc, /CC BY 4\.0/); assert.match(desc, /Anne/); assert.match(desc, /Openverse/);
            assert.equal(php(`echo db()->query("SELECT COUNT(*) FROM media_links WHERE media_id=${mid} AND entity_id=1")->fetchColumn();`), '1');
            assert.equal((await post('sc2_undo_keep', {media_id: mid})).status, 200);
            assert.equal(php(`echo db()->query("SELECT COUNT(*) FROM media WHERE id=${mid}")->fetchColumn();`), '0');
            assert.equal((await post('sc2_keep', {id: 'dpla', item: 'a1'})).status, 422, 'DPLA : la notice et le lien seulement');
        });
        await t('DigitalNZ : seules les notices « usage commercial permis » (Papers Past écarté)', async () => {
            await post('sc2_conf_save', {id: 'digitalnz', opts: {on: true}});
            const r = await get('sc2_search', {id: 'digitalnz', q: 'Wellington'});
            assert.deepEqual(r.json.rows.map(x => x.title), ['Photo libre']);
        });
        await t('anti-SSRF : http sans « mon réseau » refusé ; adresse privée refusée sans la case ; 169.254 jamais ; identifiant dans l’adresse refusé', async () => {
            assert.equal((await post('sc2_conf_save', {id: 'paperless', base_url: ORIGIN, lan_ok: false})).status, 422, 'http sans la case');
            assert.equal((await post('sc2_conf_save', {id: 'paperless', base_url: 'https://user:mdp@example.org'})).status, 422);
            assert.equal((await post('sc2_conf_save', {id: 'paperless', base_url: `https://127.0.0.1:${fport}`, lan_ok: false})).status, 200);
            const n = calls.length;
            const r = await post('sc2_paperless_send', {media_id: 1}); assert.equal(r.status, 422); assert.match(r.json.error, /réseau privé/);
            await post('sc2_conf_save', {id: 'paperless', base_url: 'http://169.254.169.254', lan_ok: true});
            const r2 = await post('sc2_paperless_send', {media_id: 1}); assert.equal(r2.status, 422, 'métadonnées du nuage : jamais');
            await post('sc2_conf_save', {id: 'paperless', base_url: 'http://localhost:1', lan_ok: false}).then(x => assert.equal(x.status, 422));
            assert.equal(calls.length, n, 'aucun appel parti');
            assert.equal((await post('sc2_conf_save', {id: 'nope', base_url: ORIGIN})).status, 422);
        });
        await t('Paperless (ton serveur, « mon réseau ») : envoi avec le jeton, texte lu et étiquettes rangés avec le média, ↶ Annuler', async () => {
            assert.equal((await post('sc2_conf_save', {id: 'paperless', ...own})).status, 200);
            const s = await post('sc2_paperless_send', {media_id: 1});
            assert.equal(s.status, 200, s.text); noKey(s.text);
            const c = calls.find(x => x.path === '/api/documents/post_document/'); assert.equal(c.headers.authorization, 'Token ' + KEYS.paperless); assert.match(c.body, /name="document"/);
            const f = await post('sc2_paperless_fetch', {media_id: 1, task: s.json.result.task});
            assert.equal(f.status, 200, f.text); assert.deepEqual(f.json.result.tags, ['état civil']);
            assert.match(php(`echo db()->query("SELECT transcription FROM media WHERE id=1")->fetchColumn();`), /Jean MAZAUD/);
            assert.equal((await post('sc2_paperless_undo', {media_id: 1, before: f.json.result.before})).status, 200);
            assert.equal(php(`echo db()->query("SELECT transcription FROM media WHERE id=1")->fetchColumn();`), '');
        });
        await t('Paperless : vivant refusé sauf case cochée ; confidentielle toujours refusée', async () => {
            const n = calls.length;
            assert.match((await post('sc2_paperless_send', {media_id: 2})).json.error, /vivante/);
            assert.match((await post('sc2_paperless_send', {media_id: 3})).json.error, /confidentielle/);
            assert.equal(calls.length, n);
            await post('sc2_conf_save', {id: 'paperless', ...own, opts: {allow_living: true}});
            assert.equal((await post('sc2_paperless_send', {media_id: 2})).status, 200);
            assert.match((await post('sc2_paperless_send', {media_id: 3})).json.error, /confidentielle/, 'jamais, même cochée');
        });
        await t('LanguageTool : ton serveur relit un texte qui nomme un vivant ; le service payant le refuse ; confidentielle : jamais', async () => {
            await post('sc2_conf_save', {id: 'languagetool', ...own});
            const r = await post('sc2_lt_check', {text: 'Paul DURAND est un essaie.', lang: 'fr'});
            assert.equal(r.status, 200, r.text); assert.equal(r.json.result.matches[0].replacements[0], 'essai');
            assert.match((await post('sc2_lt_check', {text: 'Marie LACOMBE est née.', lang: 'fr'})).json.error, /confidentielle/);
            await post('sc2_conf_save', {id: 'languagetool', ...own, opts: {premium: true}});
            const n = calls.length;
            assert.match((await post('sc2_lt_check', {text: 'Paul DURAND est un essaie.', lang: 'fr'})).json.error, /vivante/);
            assert.equal(calls.length, n);
            const ok = await post('sc2_lt_check', {text: 'Jean MAZAUD est un essaie.', lang: 'fr'});
            assert.equal(ok.status, 200, ok.text); noKey(ok.text);
            const c = calls.at(-1); assert.equal(c.path, '/api.languagetoolplus.com/v2/check'); assert.match(c.body, /username=moi%40example\.test/);
        });
        await t('Immich : albums et photos, sans rien de ses visages ni de ses personnes ; « ＋ Garder » range la photo', async () => {
            await post('sc2_conf_save', {id: 'immich', ...own});
            const a = await get('sc2_immich_albums'); assert.equal(a.status, 200, a.text);
            const al = await get('sc2_immich_album', {album: UUID});
            for (const x of [a.text, al.text]) { assert.ok(!/people|faces|Visage reconnu|NE PAS REPRENDRE/.test(x), 'rien des visages'); noKey(x); }
            assert.equal(al.json.assets[0].name, 'photo.jpg');
            assert.equal(calls.filter(c => /people|faces/.test(c.path)).length, 0, 'jamais demandé');
            const k = await post('sc2_immich_take', {asset: UUID, person_id: 1});
            assert.equal(k.status, 200, k.text);
            const d = php(`echo db()->query("SELECT title || '|' || description || '|' || document_reference FROM media WHERE id=${k.json.result.media_id}")->fetchColumn();`);
            assert.match(d, /^photo\|/); assert.match(d, /Immich/); assert.ok(!/Visage/.test(d));
            assert.equal(calls.find(c => c.path === `/api/assets/${UUID}/original`).headers['x-api-key'], KEYS.immich);
        });
        await t('Transcription (ton serveur, compatible OpenAI) : un son envoyé, les passages reviennent ; un fichier qui n’est pas un son est refusé', async () => {
            await post('sc2_conf_save', {id: 'transcription', ...own});
            const fd = new FormData(); fd.append('file', new Blob([Buffer.from('ID3fauxson')], {type: 'audio/mpeg'}), 'mamie.mp3'); fd.append('data', JSON.stringify({lang: 'fr'})); fd.append('csrf', csrf);
            const r = await fetch(`${base}api.php?action=sc2_transcribe`, {method: 'POST', headers: {Cookie: cookie, 'X-CSRF-Token': csrf}, body: fd}); const j = await r.json();
            assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual(j.result.lines, [{t: 0, end: 2.5, text: 'Bonjour mamie'}]);
            const c = calls.find(x => x.path === '/v1/audio/transcriptions'); assert.match(c.body, /name="language"\r\n\r\nfr/); assert.ok(!c.headers.authorization, 'pas de clé : pas d’en-tête');
            const fd2 = new FormData(); fd2.append('file', new Blob(['x']), 'notes.txt'); fd2.append('csrf', csrf);
            assert.equal((await fetch(`${base}api.php?action=sc2_transcribe`, {method: 'POST', headers: {Cookie: cookie, 'X-CSRF-Token': csrf}, body: fd2})).status, 422);
        });
        await t('Trajets (ton serveur ORS) : seules des positions partent ; durées, covoiturage et étapes', async () => {
            await post('sc2_conf_save', {id: 'ors', ...own});
            const r = await post('sc2_ors_trips', {from: [{label: 'Famille DURAND', place: 'Brive-la-Gaillarde'}, {label: 'Famille MAZAUD', place: '45.30, 1.80'}], to: {place: 'Tulle'}});
            assert.equal(r.status, 200, r.text);
            assert.equal(r.json.result.rows[0].min, 60); assert.equal(r.json.result.rows[1].min, 50);
            assert.equal(r.json.result.groups.length, 1, 'un covoiturage');
            const c = calls.find(x => x.path === '/v2/matrix/driving-car');
            assert.ok(!/DURAND|MAZAUD|Brive|Tulle|Famille/.test(c.body), 'aucun nom ni lieu écrit ne part');
            assert.deepEqual(Object.keys(JSON.parse(c.body)).sort(), ['locations', 'metrics', 'units']);
            assert.match((await post('sc2_ors_trips', {from: [{place: 'Xyzzy-sur-Rien'}], to: {place: 'Tulle'}})).json.error, /inconnu/);
        });
        await t('NOAA (sans jeton, nouvelle adresse) : la station la plus proche ; vivant refusé', async () => {
            await post('sc2_conf_save', {id: 'noaa', opts: {on: true}});
            const r = await get('sc2_noaa_event', {id: 1});
            assert.equal(r.status, 200, r.text); assert.equal(r.json.ok, true); assert.equal(r.json.day.tx, 24.4); assert.match(r.json.station, /BOSTON/);
            const c = calls.at(-1); assert.equal(c.path, '/www.ncei.noaa.gov/access/services/data/v1'); assert.match(c.query, /dataset=daily-summaries/); assert.match(c.query, /startDate=1890-06-02/);
            assert.equal((await get('sc2_noaa_event', {id: 3})).status, 422, 'personne vivante');
        });
        await t('aucune clé dans la base (ni dans ce que l’app garde) ; les réglages ne gardent que des adresses', async () => {
            const db = fs.readFileSync(path.join(dir, 'genealogy.sqlite')).toString('latin1');
            for (const k of Object.values(KEYS)) assert.ok(!db.includes(k) && !db.includes(k.split(':').pop()), 'clé dans la base');
            const cols = php(`echo implode(',', array_column(db()->query("PRAGMA table_info(services_cle2_conf)")->fetchAll(), 'name'));`);
            assert.equal(cols, 'id,base_url,lan_ok,opts,updated_at');
        });
        await t('mode consultation : rien, aucune connexion', async () => {
            fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({hash: 'x', since: 'now'}));
            const n = calls.length;
            const s = await get('sc2_state'); assert.equal(s.json.ro, true); assert.equal(s.json.services.every(x => !x.ready && !x.has_key), true);
            assert.equal((await get('sc2_search', {id: 'dpla', q: 'moulin'})).status, 422);
            assert.equal((await get('sc2_noaa_event', {id: 1})).status, 422);
            assert.notEqual((await post('sc2_lt_check', {text: 'Bonjour', lang: 'fr'})).status, 200);
            assert.equal(calls.length, n);
            fs.unlinkSync(path.join(dir, 'consultation.json'));
        });
    } finally { kill(); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
