#!/usr/bin/env node
/* 🔌 Services avec ma clé — lib/services_cle*.php, assets/js/heritage-services-cle*.js. Jamais un vrai service :
 * tous les « services » (GeoNames, Mapillary, LibreTranslate, Zotero, eScriptorium, WebDAV, S3, ntfy, CalDAV, SMTP) sont de faux
 * serveurs de ce test sur 127.0.0.1 (LCNDA_TEST_SVK_ORIGIN, permis seulement quand GENEALOGY_TEST=1 ; SMTP sans TLS seulement
 * avec LCNDA_TEST_SVK_SMTP_PLAIN=1 et 127.0.0.1).
 *  1. éteint sans clé ; GET svk_status ne crée aucune table et ne renvoie jamais une clé ;
 *  2. chaque service : ce qui part (seulement le nom ou la position…), la clé au bon endroit (en-tête, paramètre), réponse échappée ;
 *  3. vivants et confidentiels : refusés sauf la case du service (jamais les confidentiels) ; ntfy sans nom au départ ;
 *  4. anti-SSRF (adresses privées refusées sans « serveur de mon réseau », jamais 169.254…), XML avec entités refusé (XXE) ;
 *  5. la copie de secours est chiffrée AVANT de partir (illisible sans la clé de secours, lisible avec), garde N copies ;
 *  6. aucun mot de passe dans les réglages, la base (en clair), la copie envoyée, ni une réponse ;
 *  7. invités / consultation : rien ; 8. la page des réglages à 390 px, en sombre, sans erreur dans la console.
 *   flock …/browser2.lock node tests/test-services-cle.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGM4saoCK2IYSAkA+7xb4bzwD28AAAAASUVORK5CYII=', 'base64');
const SECRETS = {geonames: 'lcnda_essai', mapillary: 'MLY|4242|abcdefabcdef0123', zotero: 'ZoteroCleEssai0123456789', escriptorium: 'EscrJetonEssai0123456789', webdav: 'Mot de passe WebDAV 7Qx!', ntfy: 'tk_NtfyJetonEssai01', caldav: 'Agenda-Secret-55zz', smtp: 'Smtp-Secret-81yy'};

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-svk-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), PNG); fs.writeFileSync(path.join(tmp, 'media', 'acte2.png'), PNG); fs.writeFileSync(path.join(tmp, 'media', 'acte3.png'), PNG);
    const fport = await freePort(), O = `http://127.0.0.1:${fport}`, smtpPort = await freePort();
    const seen = []; // toutes les requêtes reçues par les faux services
    const dav = new Map(), s3 = new Map(), cal = new Map(), ntfy = [], mails = [];
    let escrLines = false;
    const srv = http.createServer((req, res) => {
        const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
            const body = Buffer.concat(chunks), u = new URL(req.url, O), p = u.pathname;
            seen.push({method: req.method, path: p, query: u.search, auth: req.headers.authorization || '', zkey: req.headers['zotero-api-key'] || '', ua: req.headers['user-agent'] || '', body: body.toString('latin1').slice(0, 4000)});
            const send = (code, type, b, h = {}) => { res.writeHead(code, {'Content-Type': type, ...h}); res.end(b); };
            const json = (o, code = 200, h = {}) => send(code, 'application/json', JSON.stringify(o), h);
            if (p === '/secure.geonames.org/searchJSON') {
                if (u.searchParams.get('username') !== SECRETS.geonames) return json({status: {message: 'user does not exist.', value: 10}});
                return json({geonames: [{geonameId: 3011111, name: 'Valombre <img src=x onerror=alert(1)>', lat: '45.5', lng: '1.75', countryName: 'France', countryCode: 'FR', adminName1: 'Nouvelle-Aquitaine', adminName2: 'Corrèze', fcodeName: 'populated place',
                    alternateNames: [{name: 'Vallis Umbra', lang: 'la', isHistoric: true}, {name: 'https://fr.wikipedia.org/x', lang: 'link'}, {name: 'Valombra', lang: 'oc'}]}]});
            }
            if (p === '/secure.geonames.org/findNearbyPlaceNameJSON') return json({geonames: [{geonameId: 3011111, name: 'Valombre', lat: '45.5', lng: '1.75', countryName: 'France', adminName1: 'Nouvelle-Aquitaine'}]});
            if (p === '/graph.mapillary.com/images') return json({data: [{id: '123456789', captured_at: 1700000000000, creator: {username: 'durand_photo'}, thumb_256_url: O + '/thumb.png', computed_geometry: {type: 'Point', coordinates: [1.75, 45.5]}}]});
            if (p === '/thumb.png') return send(200, 'image/png', PNG);
            if (p === '/lt/languages') return json([{code: 'de', name: 'German'}, {code: 'fr', name: 'French'}]);
            if (p === '/lt/translate') { const q = JSON.parse(body.toString() || '{}'); return json({translatedText: 'Cher cousin, <b>merci</b> (' + q.target + ')', detectedLanguage: {language: 'de', confidence: 90}}); }
            if (p === '/api.zotero.org/keys/current') return json({key: 'x', userID: 123});
            if (p === '/api.zotero.org/users/123/items/top') return json({items: [{id: 'ITEM1', type: 'book', title: 'Histoire de VALOMBRE', author: [{family: 'DURAND', given: 'Paul'}], issued: {'date-parts': [[1901]]}}, {id: 'ITEM2', type: 'article-journal', title: 'Les LACOMBE au XVIIIe siècle'}]}, 200, {'Total-Results': '2'});
            if (p.startsWith('/escr/api/')) {
                if (req.headers.authorization !== 'Token ' + SECRETS.escriptorium) return json({detail: 'no'}, 401);
                const r = p.slice('/escr/api/'.length);
                if (r === 'models/') return json({count: 1, next: null, results: [{pk: 12, name: 'Latin manuscrit', job: 'Recognize'}]});
                if (r === 'documents/' && req.method === 'POST') return json({pk: 7}, 201);
                if (r === 'documents/7/parts/' && req.method === 'POST') return json({pk: 70}, 201);
                if (r === 'documents/7/transcriptions/' && req.method === 'POST') return json({pk: 5}, 201);
                if (r === 'documents/7/segment/') { escrLines = true; return json({status: 'ok'}); }
                if (r === 'documents/7/transcribe/') return json({status: 'ok'});
                if (r === 'documents/7/parts/70/lines/') return json({count: 2, next: null, results: escrLines ? [{pk: 1, order: 1, mask: [[10, 20], [200, 20], [200, 50], [10, 50]]}, {pk: 2, order: 0, baseline: [[10, 80], [210, 80]]}] : []});
                if (r === 'documents/7/parts/70/transcriptions/') return json({count: 2, next: null, results: [{line: 1, content: 'anno domini <script>x</script>'}, {line: 2, content: 'Petrus MAZAUD'}]});
                return json({detail: 'introuvable'}, 404);
            }
            if (p.startsWith('/dav/')) {
                const want = 'Basic ' + Buffer.from('moi:' + SECRETS.webdav).toString('base64');
                if (req.headers.authorization !== want) return send(401, 'text/plain', 'non');
                const name = decodeURIComponent(p.slice(5));
                if (req.method === 'MKCOL') return send(405, 'text/plain', '');
                if (req.method === 'PUT') { dav.set(name, body); return send(201, 'text/plain', ''); }
                if (req.method === 'DELETE') { dav.delete(name); return send(204, 'text/plain', ''); }
                if (req.method === 'PROPFIND') return send(207, 'application/xml', `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response><d:href>/dav/</d:href></d:response>${[...dav.keys()].map(n => `<d:response><d:href>/dav/${encodeURIComponent(n)}</d:href></d:response>`).join('')}</d:multistatus>`);
            }
            if (p.startsWith('/s3/lcnda/')) {
                if (!/^AWS4-HMAC-SHA256 Credential=CLEACCES\/\d{8}\/eu-west-1\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/.test(req.headers.authorization || '')) return send(403, 'text/plain', 'signature');
                const key = decodeURIComponent(p.slice('/s3/lcnda/'.length));
                if (req.method === 'PUT') { if (req.headers['x-amz-content-sha256'] !== require('crypto').createHash('sha256').update(body).digest('hex')) return send(400, 'text/plain', 'hash'); s3.set(key, body); return send(200, 'text/plain', ''); }
                if (req.method === 'DELETE') { s3.delete(key); return send(204, 'text/plain', ''); }
                if (req.method === 'GET' && u.searchParams.get('list-type') === '2') return send(200, 'application/xml', `<?xml version="1.0"?><ListBucketResult>${[...s3.keys()].map(k => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`);
            }
            if (p.startsWith('/davxxe/')) return send(207, 'application/xml', '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY x SYSTEM "file:///etc/passwd">]><d:multistatus xmlns:d="DAV:"><d:response><d:href>&x;</d:href></d:response></d:multistatus>');
            if (p.startsWith('/ntfy/')) { ntfy.push({topic: p.slice(6), text: body.toString('utf8'), auth: req.headers.authorization || ''}); return json({id: 'x'}); }
            if (p.startsWith('/cal/')) {
                if (req.method === 'PROPFIND') return send(207, 'application/xml', '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"/>');
                if (req.method === 'PUT') { cal.set(p.slice(5), body.toString('utf8')); return send(201, 'text/plain', ''); }
                if (req.method === 'DELETE') { cal.delete(p.slice(5)); return send(204, 'text/plain', ''); }
            }
            send(404, 'text/plain', 'introuvable');
        });
    });
    await new Promise(r => srv.listen(fport, '127.0.0.1', r));
    // un faux serveur SMTP (sans TLS : seulement pour l'essai)
    const smtp = net.createServer(sock => {
        let data = false, buf = '', cur = {from: '', to: [], auth: '', msg: ''};
        sock.write('220 essai ESMTP\r\n');
        sock.on('data', d => { buf += d.toString('latin1'); let i;
            while ((i = buf.indexOf('\r\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2);
                if (data) { if (line === '.') { data = false; mails.push(cur); cur = {from: '', to: [], auth: cur.auth, msg: ''}; sock.write('250 OK\r\n'); } else cur.msg += line + '\r\n'; continue; }
                if (/^EHLO/i.test(line)) sock.write('250-essai\r\n250 AUTH PLAIN LOGIN\r\n');
                else if (/^AUTH PLAIN /i.test(line)) { cur.auth = Buffer.from(line.slice(11), 'base64').toString(); sock.write(cur.auth.endsWith(SECRETS.smtp) ? '235 OK\r\n' : '535 non\r\n'); }
                else if (/^MAIL FROM:/i.test(line)) { cur.from = line; sock.write('250 OK\r\n'); }
                else if (/^RCPT TO:/i.test(line)) { cur.to.push(line.slice(9).replace(/[<>]/g, '')); sock.write('250 OK\r\n'); }
                else if (/^DATA/i.test(line)) { data = true; sock.write('354 go\r\n'); }
                else if (/^QUIT/i.test(line)) { sock.end('221 bye\r\n'); }
                else sock.write('500 ?\r\n');
            } });
        sock.on('error', () => {});
    });
    await new Promise(r => smtp.listen(smtpPort, '127.0.0.1', r));

    const phpPort = await freePort();
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1',
        LCNDA_TEST_SVK_ORIGIN: O, LCNDA_TEST_SVK_SMTP_PLAIN: '1'};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    const phpOk = code => { const r = php(code); if (r.status !== 0) throw new Error((r.stderr || '') + r.stdout); return r.stdout; };
    phpOk(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(2,'Jeanne','LACOMBE','female','living')");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(3,'Paul','DURAND','male','deceased',1)");
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(1,'Acte','image','acte.png'),(2,'Acte vivant','image','acte2.png'),(3,'Acte confidentiel','image','acte3.png')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',2),(3,'person',3)");
require_once 'lib/cousinade.php'; cousinade_schema($pdo);
$pdo->exec("INSERT INTO cousinades(id,title,date_text,place_text) VALUES(1,'Cousinade VALOMBRE','2027-07-14','Valombre')");
$pdo->exec("INSERT INTO cousinade_guests(cousinade_id,person_id,first_name,last_name,invited,foyer,email) VALUES(1,2,'Jeanne','LACOMBE',1,'f1','jeanne@exemple.test'),(1,3,'Paul','DURAND',1,'f2','paul@exemple.test')");
require_once 'lib/atelier.php'; save_atelier_project($pdo, ['title' => 'Livre VALOMBRE']);
echo 'ok';`);
    const sql = q => JSON.parse(phpOk(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(` + JSON.stringify(q) + `)->fetchAll(PDO::FETCH_ASSOC));`));
    const putKey = (id, key) => phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/mes_cles.php'; $pdo = db(); mes_cles_ensure($pdo); mes_cles_save($pdo, ['service' => ` + JSON.stringify(id) + `, 'key' => ` + JSON.stringify(key) + `]); echo 'ok';`);

    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${phpPort}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${phpPort}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    // la partie serveur passe par fetch (cookie + jeton CSRF de bootstrap) ; la partie navigateur (390 px, sombre, console) à la fin
    const NO_BROWSER = process.env.SVK_NO_BROWSER === '1';
    let browser = null, p = null;
    const errs = [];
    try {
        const b0 = await fetch(base + 'api.php?action=bootstrap');
        const cookie = (b0.headers.getSetCookie ? b0.headers.getSetCookie() : [b0.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean).join('; ');
        const csrf = (await b0.json()).csrf;
        const call = async (action, body) => { const r = await fetch(base + 'api.php?action=' + action, body ? {method: 'POST', headers: {cookie, 'content-type': 'application/json', 'x-csrf-token': csrf}, body: JSON.stringify({...body, csrf})} : {headers: {cookie}});
            let j = null; try { j = await r.json(); } catch (_) { j = {error: 'HTTP ' + r.status}; } return r.ok ? j : {error: (j && j.error) || 'HTTP ' + r.status, status: r.status}; };
        const status = () => call('svk_status');
        const post = b => call('svk_write', b);
        const save = o => post({op: 'save', options: o});

        await t('éteint sans clé ; une lecture (GET) ne crée aucune table et ne contacte personne', async () => {
            const n = seen.length, s = await status();
            assert.ok(Array.isArray(s.services) && s.services.length >= 10, JSON.stringify(s).slice(0, 200));
            assert.ok(s.services.every(x => !x.ready || x.id === 'libretranslate' || x.id === 'ntfy' ? true : false), 'tous éteints');
            assert.ok(!s.services.find(x => x.id === 'geonames').ready);
            assert.strictEqual(s.mes_cles, true, '🔑 Mes clés branché');
            assert.strictEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'svk%'").length, 0);
            assert.strictEqual(seen.length, n);
            assert.match((await post({op: 'geonames', q: 'Valombre'})).error || '', /éteint/);
        });
        for (const [id, k] of Object.entries(SECRETS)) putKey(id, k);

        await t('🌍 GeoNames : seul le nom part, avec le nom d’utilisateur ; anciens noms, réponse sans HTML exécuté ; source CC BY 4.0', async () => {
            const n = seen.length, r = await post({op: 'geonames', q: 'Valombre'});
            assert.ok(!r.error, r.error);
            const q = seen.slice(n).find(x => x.path.endsWith('searchJSON')); assert.ok(q);
            const sp = new URLSearchParams(q.query); assert.deepStrictEqual([sp.get('q'), sp.get('username'), sp.get('style')], ['Valombre', SECRETS.geonames, 'FULL']);
            assert.match(q.ua, /^LCNDA-ServicesCle/);
            const g = r.results[0]; assert.strictEqual(g.source.licence, 'CC BY 4.0'); assert.deepStrictEqual(g.alt.map(a => [a.name, a.historic]), [['Vallis Umbra', true], ['Valombra', false]]);
            assert.ok(g.name.includes('<img'), 'le texte reçu reste du texte (la page l’échappe à l’affichage)');
            const near = await post({op: 'geonames', lat: 45.5, lon: 1.75}); assert.strictEqual(near.sent, 'position'); assert.strictEqual(near.results[0].name, 'Valombre');
        });
        await t('📷 Mapillary : seule une position part (jeton en en-tête OAuth) ; la vignette est relue par le serveur (data:), lien et licence', async () => {
            const n = seen.length, r = await post({op: 'mapillary', lat: 45.512345678, lon: 1.75});
            assert.ok(!r.error, r.error);
            const q = seen.slice(n).find(x => x.path.endsWith('/images')); assert.strictEqual(q.auth, 'OAuth ' + SECRETS.mapillary);
            assert.deepStrictEqual([...new URLSearchParams(q.query).keys()].sort(), ['bbox', 'fields', 'limit']);
            assert.match(r.photos[0].thumb, /^data:image\/png;base64,/); assert.strictEqual(r.photos[0].url, 'https://www.mapillary.com/app/?pKey=123456789'); assert.strictEqual(r.photos[0].source.licence, 'CC BY-SA');
        });
        await t('🌐 LibreTranslate (mon serveur) : traduit ; un texte qui cite une vivante est refusé (sauf la case), une fiche confidentielle jamais', async () => {
            assert.match((await save({libretranslate: {url: O.replace('127.0.0.1', '127.0.0.1') + '/lt', private_ok: true}})).ok ? 'ok' : 'x', /ok/);
            const r = await post({op: 'translate', text: 'Lieber Vetter, danke', source: 'de', target: 'fr'}); assert.ok(!r.error, r.error); assert.match(r.text, /merci/); assert.strictEqual(r.detected, 'de');
            assert.match((await post({op: 'translate', text: 'Grüße an Jeanne LACOMBE', target: 'fr'})).error || '', /vivante/);
            assert.match((await post({op: 'translate', text: 'Brief von Paul DURAND', target: 'fr'})).error || '', /confidentielle/);
            await save({libretranslate: {allow_living: true}});
            assert.ok(!(await post({op: 'translate', text: 'Grüße an Jeanne LACOMBE', target: 'fr'})).error, 'permis avec la case');
            assert.match((await post({op: 'translate', text: 'Brief von Paul DURAND', target: 'fr'})).error || '', /confidentielle/, 'jamais une confidentielle');
            await save({libretranslate: {allow_living: false}});
        });
        await t('📚 Zotero : « Relire ma bibliothèque » ajoute les références au projet, une seule fois (clé en en-tête Zotero-API-Key)', async () => {
            await save({zotero: {library: 'user', lib_id: '123'}});
            const pid = sql('SELECT id FROM atelier_projects ORDER BY id LIMIT 1')[0].id;
            const n = seen.length, a = await post({op: 'zotero_pull', project_id: pid}); assert.ok(!a.error, a.error);
            assert.deepStrictEqual([a.read, a.added, a.already], [2, 2, 0]); assert.strictEqual(seen.slice(n)[0].zkey, SECRETS.zotero);
            const b = await post({op: 'zotero_pull', project_id: pid}); assert.deepStrictEqual([b.added, b.already], [0, 2]);
        });
        await t('✍️ eScriptorium : l’image part (pas un acte d’une vivante ni d’une fiche confidentielle), les lignes reviennent dans l’ordre avec leur place', async () => {
            await save({escriptorium: {url: O + '/escr', model: '12', private_ok: true}});
            const tst = await post({op: 'test', id: 'escriptorium'}); assert.ok(tst.ok, JSON.stringify(tst)); assert.strictEqual(tst.models[0].pk, 12);
            assert.match((await post({op: 'escr_send', media_id: 2})).error || '', /vivante/);
            assert.match((await post({op: 'escr_send', media_id: 3})).error || '', /confidentielle/);
            const n = seen.length, s = await post({op: 'escr_send', media_id: 1}); assert.ok(!s.error, s.error);
            const doc = seen.slice(n).find(x => x.path === '/escr/api/documents/'); assert.ok(!/MAZAUD|Acte/.test(doc.body), 'le nom du document ne dit rien de la famille : ' + doc.body);
            const part = seen.slice(n).find(x => x.path.endsWith('/parts/') && x.method === 'POST'); assert.match(part.body, /filename="page-1\.png"/);
            let r = await post({op: 'escr_poll', job: s.job}); assert.strictEqual(r.stage, 'tr');
            r = await post({op: 'escr_poll', job: s.job}); assert.strictEqual(r.stage, 'done', JSON.stringify(r));
            assert.deepStrictEqual(r.lines.map(l => l.text), ['Petrus MAZAUD', 'anno domini <script>x</script>']);
            assert.deepStrictEqual(r.lines[1].box, {x: 10, y: 20, w: 190, h: 30});
        });
        await t('🔒 anti-SSRF : adresse privée refusée sans « serveur de mon réseau » ; http refusé ; jamais 169.254.169.254 ni localhost caché', async () => {
            const out = JSON.parse(phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/services_cle.php'; putenv('LCNDA_TEST_SVK_ORIGIN');
                $r = [];
                foreach ([['https://127.0.0.1:` + phpPort + String.raw`/api.php', false], ['https://10.1.2.3/x', false], ['https://localhost/x', false], ['https://nas/x', false], ['http://exemple.com/x', false],
                          ['http://169.254.169.254/latest/meta-data/', true], ['http://[fe80::1]/x', true], ['http://0.0.0.0/x', true], ['https://user:pw@exemple.com/x', false]] as [$u, $priv]) {
                    try { svk_http(['url' => $u, 'private_ok' => $priv, 'timeout' => 3]); $r[] = 'PASSÉ ' . $u; } catch (LcndaBadInput $e) { $r[] = 'refusé'; } catch (Throwable $e) { $r[] = 'erreur ' . $u . ' ' . $e->getMessage(); } }
                try { svk_http(['url' => 'https://evil.exemple/x', 'hosts' => ['secure.geonames.org']]); $r[] = 'PASSÉ hôte'; } catch (LcndaBadInput $e) { $r[] = 'refusé'; }
                $r[] = svk_user_url('http://192.168.1.5/dav', false) === '' ? 'refusé' : 'PASSÉ user_url';
                $r[] = svk_user_url('http://192.168.1.5/dav', true) !== '' ? 'refusé' : 'mauvais';
                echo json_encode($r);`));
            assert.ok(out.every(x => x === 'refusé'), out.join(' | '));
        });
        await t('🔒 XML avec entités (XXE) refusé, partout (svk_xml, réponse WebDAV)', async () => {
            const out = phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/services_cle.php';
                try { svk_xml('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><a>&x;</a>'); echo 'PASSÉ'; } catch (RuntimeException $e) { echo 'refusé;'; }
                try { svk_dav_list(['base' => '` + O + String.raw`/davxxe/', 'host' => '127.0.0.1', 'private_ok' => true, 'basic' => ['a', 'b']]); echo 'PASSÉ'; } catch (RuntimeException $e) { echo 'refusé'; }`);
            assert.strictEqual(out, 'refusé;refusé');
        });
        let secret = '';
        await t('☁️ WebDAV : la copie est chiffrée AVANT de partir (illisible sans la clé de secours, lisible avec), N copies gardées, « copie hors de cet ordinateur » à jour', async () => {
            await save({backup: {kind: 'webdav', url: O + '/dav/', user: 'moi', keep: 2, private_ok: true}});
            for (let i = 0; i < 3; i++) { const r = await post({op: 'backup_now'}); assert.ok(!r.error, r.error); assert.match(r.file, /^lcnda-copie-chiffree-.*\.zip$/); await sleep(1100); }
            assert.strictEqual(dav.size, 2, 'deux copies gardées : ' + [...dav.keys()].join(', '));
            secret = (await post({op: 'backup_secret'})).secret; assert.match(secret, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){5}$/i);
            const zip = path.join(tmp, 'copie.zip'); fs.writeFileSync(zip, [...dav.values()][0]);
            const raw = fs.readFileSync(zip); assert.ok(!raw.includes(Buffer.from('SQLite format 3')), 'pas de base en clair dans la copie');
            for (const s of Object.values(SECRETS)) assert.ok(!raw.includes(Buffer.from(s)), 'pas de clé en clair dans la copie');
            const out = phpOk(String.raw`$z = new ZipArchive(); $z->open(` + JSON.stringify(zip) + String.raw`); $a = @$z->getFromName('genealogie.db');
                $z->setPassword('mauvaise'); $b = @$z->getFromName('genealogie.db'); $z->setPassword(` + JSON.stringify(secret) + String.raw`); $c = $z->getFromName('genealogie.db');
                echo json_encode([$z->statName('genealogie.db')['encryption_method'] ?? 0, $a === false, $b === false, is_string($c) && str_starts_with($c, 'SQLite format 3')]);`);
            assert.deepStrictEqual(JSON.parse(out), [259, true, true, true], 'AES-256 (259), illisible sans la clé, lisible avec');
            const off = await call('offsite_status'); assert.match(JSON.stringify(off), /WebDAV/);
        });
        await t('☁️ après la sauvegarde automatique : la copie en ligne est seulement notée (rien ne part pendant la sauvegarde), la page l’envoie ensuite', async () => {
            await save({backup: {kind: 'webdav', auto: true, every_hours: 1}});
            phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/services_cle.php'; $pdo = db(); $o = svk_options($pdo); $o['backup']['last'] = null; $o['backup']['last_error'] = null; svk_options_save($pdo, $o);`);
            const before = dav.size;
            phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/services_cle.php'; svk_after_local_backup(['ok' => true, 'files' => [['file' => 'x']]], 'auto');`);
            assert.strictEqual(dav.size, before, 'rien n’est parti pendant la sauvegarde');
            assert.ok((await status()).options.backup.pending > 0, 'notée');
            const r = await post({op: 'backup_due'}); assert.ok(r.ran && r.ok, JSON.stringify(r));
            assert.ok(!(await status()).options.backup.pending, 'plus notée');
            assert.deepStrictEqual(await post({op: 'backup_due'}), {ran: false}, 'une seule fois');
        });
        await t('🪣 S3 : copie chiffrée signée (SigV4), empreinte du contenu vérifiée, N copies gardées', async () => {
            putKey('s3', 'SecretS3Essai0123456789');
            await save({backup: {kind: 's3', s3_endpoint: O + '/s3', s3_region: 'eu-west-1', s3_bucket: 'lcnda', s3_access: 'CLEACCES', s3_prefix: 'famille', keep: 1, private_ok: true}});
            for (let i = 0; i < 2; i++) { const r = await post({op: 'backup_now'}); assert.ok(!r.error, r.error); assert.match(r.where, /^S3/); await sleep(1100); }
            assert.deepStrictEqual([...s3.keys()].map(k => k.split('/')[0]), ['famille'], 'une seule copie gardée, dans le dossier choisi');
            assert.ok(!s3.values().next().value.includes(Buffer.from('SQLite format 3')), 'chiffrée');
            await save({backup: {kind: 'webdav'}});
        });
        await t('📱 ntfy : sans nom au départ ; les noms seulement avec la case (et une vivante seulement avec sa case ; jamais une confidentielle)', async () => {
            await save({ntfy: {server: O + '/ntfy', topic: 'lcnda-essai-xyz', private_ok: true}});
            const ev = d => post({op: 'notify', event: d.event, anon: d.anon, named: d.named || '', person_ids: d.ids || []});
            let r = await ev({event: 'vol', anon: 'Le vol suivi a atterri', named: 'Le vol de Jeanne LACOMBE a atterri', ids: [2]});
            assert.strictEqual(ntfy.at(-1).text, 'Le vol suivi a atterri'); assert.strictEqual(ntfy.at(-1).auth, 'Bearer ' + SECRETS.ntfy);
            await save({ntfy: {names: true}});
            await ev({event: 'vol', anon: 'Le vol suivi a atterri', named: 'Le vol de Jeanne LACOMBE a atterri', ids: [2]}); assert.strictEqual(ntfy.at(-1).text, 'Le vol suivi a atterri', 'vivante sans sa case');
            await ev({event: 'vol', anon: 'Le vol suivi a atterri', named: 'Le vol de Pierre MAZAUD a atterri', ids: [1]}); assert.strictEqual(ntfy.at(-1).text, 'Le vol de Pierre MAZAUD a atterri');
            await save({ntfy: {allow_living: true}});
            await ev({event: 'vol', anon: 'Le vol suivi a atterri', named: 'Le vol de Paul DURAND a atterri', ids: [3]}); assert.strictEqual(ntfy.at(-1).text, 'Le vol suivi a atterri', 'jamais une confidentielle');
            const before = ntfy.length; await save({ntfy: {ev_vol: false}});
            r = await ev({event: 'train', anon: 'Le train est arrivé', ids: []}); assert.strictEqual(ntfy.length, before); assert.strictEqual(r.sent, false);
        });
        await t('📅 CalDAV : mon agenda reçoit les dates (sans les vivants au départ, jamais les confidentiels), puis seulement les changements', async () => {
            phpOk(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); $t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g'")->fetchColumn();
                $b = $t('BIRT'); $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',1,$b,'3 MAR 1850',1850,'1850-03-03'),('person',2,$b,'4 APR 1990',1990,'1990-04-04'),('person',3,$b,'5 MAY 1851',1851,'1851-05-05')"); echo 'ok';`);
            await save({caldav: {url: O + '/cal/', user: 'moi', private_ok: true}});
            let r = await post({op: 'caldav_sync'}); assert.ok(!r.error, r.error);
            const all = [...cal.values()].join('\n');
            assert.match(all, /MAZAUD/); assert.ok(!/LACOMBE/.test(all), 'pas de vivante'); assert.ok(!/DURAND/.test(all), 'jamais une confidentielle'); assert.match(all, /Cousinade VALOMBRE/);
            const n = seen.length; r = await post({op: 'caldav_sync'}); assert.deepStrictEqual([r.put, r.deleted], [0, 0]); assert.strictEqual(seen.slice(n).filter(x => x.method === 'PUT').length, 0);
            await save({caldav: {allow_living: true}}); r = await post({op: 'caldav_sync'}); assert.match([...cal.values()].join('\n'), /LACOMBE/);
            await save({caldav: {allow_living: false}}); r = await post({op: 'caldav_sync'}); assert.ok(r.deleted >= 1); assert.ok(![...cal.values()].join('\n').includes('LACOMBE'));
        });
        await t('✉️ SMTP : un test à moi d’abord ; seulement aux invités de la cousinade, case « vivants » exigée, suivi « envoyé » ; pas d’injection d’en-tête', async () => {
            await save({smtp: {host: '127.0.0.1', port: 2525, security: 'starttls', user: 'moi', from: 'moi@exemple.test', from_name: 'Pierre MAZAUD', per_hour: 3}});
            const p2 = await save({smtp: {port: smtpPort}}); assert.ok(p2.ok || !p2.error, p2.error);
            let r = await post({op: 'smtp_send', test: true, subject: 'Cousinade d’été', body: 'Bonjour\n.\nà bientôt'}); assert.ok(!r.error, r.error);
            assert.deepStrictEqual(mails.at(-1).to, ['moi@exemple.test']); assert.match(mails.at(-1).msg, /Subject: =\?UTF-8\?B\?/); assert.strictEqual(Buffer.from(mails.at(-1).msg.split('\r\n\r\n')[1].replace(/\s+/g, ''), 'base64').toString('utf8'), 'Bonjour\r\n.\r\nà bientôt', 'texte en base64 : un point seul ne coupe pas le message');
            assert.match((await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f1', to: ['jeanne@exemple.test'], subject: 'x', body: 'y'})).error || '', /vivantes/);
            assert.match((await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f9', to: ['inconnu@exemple.test'], subject: 'x', body: 'y', living_ok: true})).error || '', /pas un invité/);
            assert.match((await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f2', to: ['paul@exemple.test'], subject: 'x', body: 'y', living_ok: true})).error || '', /pas un invité/, 'fiche confidentielle');
            assert.match((await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f1', to: ['jeanne@exemple.test\r\nBcc: x@y.z'], subject: 'x', body: 'y', living_ok: true})).error || '', /invalide|pas un invité/);
            r = await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f1', to: ['jeanne@exemple.test'], subject: 'Invitation\r\nBcc: espion@exemple.test', body: 'Chère Jeanne', living_ok: true}); assert.ok(!r.error, r.error);
            assert.deepStrictEqual(mails.at(-1).to, ['jeanne@exemple.test']); assert.ok(!/^Bcc:/mi.test(mails.at(-1).msg), 'pas d’en-tête ajouté');
            const s = await post({op: 'smtp_sent', cousinade_id: 1}); assert.ok(s.sent.f1 > 0);
            r = await post({op: 'smtp_send', cousinade_id: 1, foyer: 'f1', to: ['jeanne@exemple.test'], subject: 'x', body: 'y', living_ok: true}); assert.ok(!r.error, r.error);
            assert.match((await post({op: 'smtp_send', test: true, subject: 'x', body: 'y'})).error || '', /Limite/, 'limite par heure');
        });
        await t('aucun mot de passe dans les réglages, la base en clair, une réponse au navigateur', async () => {
            const s = JSON.stringify(await status()) + JSON.stringify(sql("SELECT key, value FROM app_settings"));
            for (const v of Object.values(SECRETS)) assert.ok(!s.includes(v), 'fuite : ' + v);
            assert.ok(!s.includes(secret), 'la clé de secours n’est pas dans les réglages');
            const db = fs.readFileSync(path.join(tmp, 'genealogy.sqlite'));
            for (const v of [...Object.values(SECRETS), secret]) assert.ok(!db.includes(Buffer.from(v)), 'en clair dans la base : ' + v);
        });
        if (!NO_BROWSER) {
            browser = await chromium.launch();
            const ctx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            p = await ctx.newPage();
            p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR/.test(m.text())) errs.push(m.text()); });
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.servicesCle && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        await t('📱 le point d’accroche « lcnda:notifier » (vols et trains) part par ntfy', async () => {
            await p.evaluate(() => window.LCNDA_EXT.servicesCle.status(true));
            await p.evaluate(() => document.dispatchEvent(new CustomEvent('lcnda:notifier', {detail: {event: 'backup', anon: 'Essai du point d’accroche'}})));
            for (let i = 0; i < 30 && ntfy.at(-1).text !== 'Essai du point d’accroche'; i++) await sleep(200);
            assert.strictEqual(ntfy.at(-1).text, 'Essai du point d’accroche');
        });
        await t('la page « 🔌 Services avec ma clé » : à 390 px, en sombre, sans débordement', async () => {
            await p.setViewportSize({width: 390, height: 844});
            await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); window.LCNDA_EXT.servicesCle.open(); });
            assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
            await p.waitForSelector('[data-svk-card="smtp"]', {timeout: 15000});
            const m = await p.evaluate(() => ({w: document.documentElement.scrollWidth, cards: document.querySelectorAll('[data-svk-card]').length, ready: document.querySelectorAll('.svk-card.is-ready').length,
                over: [...document.querySelectorAll('.svk-card')].filter(c => c.getBoundingClientRect().right > 392).length}));
            assert.strictEqual(m.cards, 9); assert.ok(m.ready >= 7, JSON.stringify(m)); assert.ok(m.w <= 392, 'largeur ' + m.w); assert.strictEqual(m.over, 0);
            await p.click('[data-svk-card="geonames"] [data-svk-test]'); await p.waitForFunction(() => /GeoNames répond/.test(document.querySelector('[data-svk-card="geonames"] [data-svk-msg]').textContent), null, {timeout: 10000});
            await sleep(600);
            const col = await p.evaluate(() => { const c = document.querySelector('[data-svk-card="geonames"]'); const lum = s => { const [r, g, b] = s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
                const bgEl = (() => { let e = c; while (e) { const b = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; e = e.parentElement; } return 'rgb(255,255,255)'; })();
                const out = {}; for (const [k, el] of [['h3', c.querySelector('h3')], ['p', c.querySelector('p')], ['dd', c.querySelector('dd')]]) { const a = lum(getComputedStyle(el).color), b = lum(bgEl); out[k] = +((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2); }
                return {bg: bgEl, ...out, chain: (() => { const r = []; let e = c; for (let i = 0; i < 6 && e; i++, e = e.parentElement) r.push((e.className || e.tagName) + ':' + getComputedStyle(e).backgroundColor + '/' + getComputedStyle(e).opacity); return r; })()}; });
            console.log('   couleurs (sombre) :', JSON.stringify(col));
            assert.ok(col.h3 >= 4.5 && col.p >= 4.5 && col.dd >= 4.5, 'contraste en sombre : ' + JSON.stringify(col));
            await p.screenshot({path: path.join(process.env.SVK_SHOTS || tmp, 'services-cle-390-sombre.png'), fullPage: false});
        });
        }
        await t('invités / consultation : aucune écriture, aucune connexion, aucun réglage montré', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            const n = seen.length, s = await status(); assert.strictEqual(s.guest, true); assert.ok(!JSON.stringify(s).includes('moi@exemple.test'));
            for (const b of [{op: 'geonames', q: 'Valombre'}, {op: 'backup_now'}, {op: 'notify', event: 'test', anon: 'x'}, {op: 'save', options: {}}]) assert.ok((await post(b)).error, 'refusé : ' + b.op);
            assert.strictEqual(seen.length, n);
            fs.unlinkSync(path.join(tmp, 'consultation.json'));
        });
        if (!NO_BROWSER) await t('aucune erreur dans la console', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        if (browser) await browser.close(); proc.kill(); srv.close(); smtp.close();
    }
    if (fails) { console.log(`\n${fails} échec(s)`); process.exit(1); }
    console.log('\nServices avec ma clé : tout est bon.');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
