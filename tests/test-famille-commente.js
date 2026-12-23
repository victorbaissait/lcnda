#!/usr/bin/env node
'use strict';
/**
 * 💬 La famille commente (maquette validée docs/design/famille-commente.html ; lib/famille_commente.php, famille.php,
 * assets/js/app-famille-commente.js, assets/js/famille-commente.js).   node tests/test-famille-commente.js
 * Serveur : droits entre comptes, vivants et confidentiels, CSRF, limites, accord, HTML inerte, fichier rapporté malveillant,
 * une lecture n'écrit rien. Navigateur : chaque fonction une fois, 390 px, sombre, sans erreur, CSP. (FCM_SANS_NAVIGATEUR=1 : serveur seul.)
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs, PhpServer } = require('../electron/php-server');
const { LanGate } = require('../electron/lan-gate');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const PW = 'Mazaud-Famille-2026-secret';
const HOME = { ip: '192.168.1.20', prefix: 24 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function multipart(fields = {}, files = []) {
    const bd = '----lcnda' + crypto.randomBytes(8).toString('hex');
    const chunks = [];
    const add = (k, v) => { if (v && typeof v === 'object') { for (const [kk, vv] of Object.entries(v)) add(`${k}[${kk}]`, vv); return; } chunks.push(Buffer.from(`--${bd}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`, 'utf8')); };
    for (const [k, v] of Object.entries(fields)) add(k, v);
    for (const f of files) chunks.push(Buffer.from(`--${bd}\r\nContent-Disposition: form-data; name="${f.field || 'photo'}"; filename="${f.name || 'photo.jpg'}"\r\nContent-Type: ${f.type || 'image/jpeg'}\r\n\r\n`, 'utf8'), f.data, Buffer.from('\r\n'));
    chunks.push(Buffer.from(`--${bd}--\r\n`));
    return { body: Buffer.concat(chunks), type: `multipart/form-data; boundary=${bd}` };
}

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-fcm-'));
    const dataDir = path.join(tmp, 'data'), mediaDir = path.join(tmp, 'media');
    fs.mkdirSync(dataDir, { recursive: true }); fs.mkdirSync(mediaDir, { recursive: true });
    const img = (file, kind = 'jpg', w = 64, h = 48) => {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$im=imagecreatetruecolor((int)$argv[2],(int)$argv[3]); imagefill($im,0,0,imagecolorallocate($im,190,120,60)); imagestring($im,3,4,4,'MAZAUD',imagecolorallocate($im,10,10,10)); if($argv[4]==='png') imagepng($im,$argv[1]); else imagejpeg($im,$argv[1],90);`, file, String(w), String(h), kind], { encoding: 'utf8' });
        if (r.status !== 0) throw new Error(r.stderr); return fs.readFileSync(file);
    };
    img(path.join(mediaDir, 'jean.jpg')); img(path.join(mediaDir, 'groupe.jpg')); for (const f of ['acte3', 'masque', 'conf']) img(path.join(mediaDir, f + '.jpg'));
    const jpg = img(path.join(tmp, 'acte.jpg')), png = img(path.join(tmp, 'ferme.png'), 'png');
    const env = { ...process.env, GENEALOGY_DATA_DIR: dataDir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES
 (1,'Jean','MAZAUD','male','deceased',0,1),(2,'Marie','LACOMBE','female','deceased',0,0),(3,'Louis','MAZAUD','male','deceased',0,0),
 (4,'Hélène','MAZAUD','female','living',0,0),(5,'Paul','DURAND','male','deceased',1,0),(6,'Jeanne','DURAND','female','deceased',0,0),
 (7,'Pierre','MAZAUD','male','deceased',0,0),(8,'Lucie','MAZAUD','female','unknown',0,0),(9,'Antoine','LACOMBE','male','deceased',0,0)");
$pdo->exec("INSERT INTO places(id,name,country) VALUES(1,'Naves','France'),(2,'Tulle','France'),(3,'Cimetière-Secret','France')");
$t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='person' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,is_private) VALUES('person',?,?,?,?,?,?)");
foreach ([[1,'BIRT','1851',1851,1,0],[1,'DEAT','1920',1920,2,0],[1,'BURI','12 mai 1920',1920,3,1],[2,'BIRT','1855',1855,1,0],[3,'BIRT','1880',1880,1,0],[3,'DEAT','1950',1950,2,0],
  [4,'BIRT','1990',1990,2,0],[5,'BIRT','1890',1890,1,0],[5,'DEAT','1960',1960,1,0],[6,'BIRT','1885',1885,1,0],[6,'DEAT','1970',1970,1,0],[7,'BIRT','1931',1931,1,0],[7,'DEAT','2000',2000,1,0],
  [8,'BIRT','1985',1985,2,0],[9,'BIRT','1820',1820,1,0],[9,'DEAT','1890',1890,1,0]] as $e) { $ev->execute([$e[0], $t($e[1]), $e[2], $e[3], $e[4], $e[5]]); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,6),(3,9,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(1,3,1),(1,4,2),(1,5,3),(2,7,1),(2,8,2),(3,2,1)");
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Souvenir','Jean était le grand-père de Lucie MAZAUD et le voisin des LACOMBE.')");
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(1,'Jean au jardin','image','jean.jpg'),(2,'Toute la famille','image','groupe.jpg')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',1),(2,'person',4)");
$pdo->exec("INSERT INTO media(id,title,media_type,filename,transcription,document_reference) VALUES(3,'Acte signé par Paul DURAND','image','acte3.jpg','Le mot est Jean, laboureur à Naves.\nTémoin : Paul DURAND, son voisin.\nFait à Tulle.','AD19 2E 145')");
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(4,'Image masquée','image','masque.jpg'),(5,'Image confidentielle','image','conf.jpg')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(3,'person',1),(4,'person',1),(5,'person',1)");
require_once 'lib/visibilite.php'; vis_ensure($pdo);
$pdo->exec("INSERT INTO element_visibility(entity_type,entity_id,confidential,masked) VALUES('media',4,0,1),('media',5,1,0)");
recits_schema($pdo);
$pdo->exec("INSERT INTO person_biographies(person_id,text) VALUES(1,'Jean naît à Naves en 1851. Sa fille Hélène MAZAUD habite Tulle. Il fauche les prés avec Antoine.'),(4,'Hélène est institutrice.')");
$pdo->exec("INSERT INTO family_memories(id,kind,title,content) VALUES(1,'other','La clairette de Jean','Il chantait en fauchant.'),(2,'other','Le secret','Un secret de famille.')");
$pdo->exec("INSERT INTO family_memory_people(memory_id,person_id) VALUES(1,1),(2,1),(2,4)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = (q, ...args) => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:'.$argv[1]);$s=$p->prepare($argv[2]);$s->execute(array_slice($argv,3));echo json_encode($s->fetchAll(PDO::FETCH_ASSOC));`, path.join(dataDir, 'genealogy.sqlite'), q, ...args.map(String)], { encoding: 'utf8' }).stdout || '[]');
    for (const k of Object.keys(env)) process.env[k] = env[k];
    const server = new PhpServer({ phpPath, appRoot, pool: 3, dataDir, mediaDir, sessionDir: path.join(tmp, 'sessions'), logFile: path.join(tmp, 'logs', 'php.log') });
    server.on('error', () => {});
    await server.start();
    const gate = new LanGate({ server, dataDir, appRoot, test: { bind: '127.0.0.1', address: HOME, peer: () => '192.168.1.52' } });
    const secrets = [server.secret, server.gateSecret, server.localSecret];

    /* ═════ outils : la porte, les appareils, la fenêtre principale ═════ */
    let peer = '192.168.1.52';
    gate.test.peer = () => peer;
    const ask = (method, p, { cookie = '', body = null, origin, headers = {}, type } = {}) => new Promise(resolve => {
        const h = { host: `${HOME.ip}:${gate.port}`, ...headers };
        if (cookie) h.cookie = cookie;
        if (origin !== undefined) h.origin = origin;
        let data = null;
        if (body !== null) { data = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)); h['content-type'] = type || 'application/json'; h['content-length'] = data.length; }
        const req = http.request({ host: '127.0.0.1', port: gate.port, method, path: p, headers: h, agent: false }, res => {
            const chunks = []; res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const r = { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) };
                r.json = () => { try { return JSON.parse(r.body.toString()); } catch (_) { return {}; } }; r.text = () => r.body.toString();
                const all = JSON.stringify(r.headers) + r.body.toString('latin1'); for (const s of secrets) if (s) assert.ok(!all.includes(s), 'un secret interne est sorti sur le réseau');
                resolve(r);
            });
        });
        req.on('error', e => resolve({ status: 0, error: e.code, headers: {}, body: Buffer.alloc(0), json: () => ({}), text: () => '' }));
        req.end(data === null ? undefined : data);
    });
    /** un nouveau « navigateur » du même appareil : le jeton de la porte, sans la séance */
    const fresh = dev => ({ ...dev, jar: (() => { const j = jar(); j.c.lcnda_appareil = dev.jar.c.lcnda_appareil; return j; })() });
    const jar = () => { const c = {}; return { header: () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), take: r => { for (const sc of [].concat(r.headers['set-cookie'] || [])) { const [kv] = sc.split(';'); const i = kv.indexOf('='); c[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); } }, c }; };
    const origin = () => `http://${HOME.ip}:${gate.port}`;
    const pair = async (name, ip) => {
        peer = ip;
        const inv = gate.status().invite; const j = jar();
        const d = await ask('POST', '/__lan/demande', { body: { name, invite: inv ? inv.code : '', kind: 'lecture' }, origin: origin() });
        assert.equal(d.status, 200, d.text());
        const a = gate.accept(d.json().id, 'lecture'); assert.equal(a.ok, true);
        const e = await ask('GET', `/__lan/etat?id=${d.json().id}&k=${d.json().poll}`); j.take(e);
        return { jar: j, id: a.device.id, ip, name };
    };
    /** un appareil qui parle à la page de la famille */
    const fam = dev => {
        const F = { dev, csrf: '' };
        F.state = async () => { peer = dev.ip; const r = await ask('GET', '/famille.php?action=state', { cookie: dev.jar.header() }); dev.jar.take(r); if (r.json().csrf) F.csrf = r.json().csrf; return r; };
        F.get = async (action, q = '') => { peer = dev.ip; const r = await ask('GET', `/famille.php?action=${action}${q}`, { cookie: dev.jar.header() }); dev.jar.take(r); return r; };
        F.post = async (action, body = {}, o = {}) => {
            peer = dev.ip;
            const csrf = o.csrf !== undefined ? o.csrf : F.csrf;
            const r = await ask('POST', `/famille.php?action=${action}`, { cookie: o.cookie !== undefined ? o.cookie : dev.jar.header(), origin: origin(), body: o.raw ? body : { ...body, csrf }, headers: { 'x-csrf-token': csrf } });
            dev.jar.take(r); if (r.json().csrf) F.csrf = r.json().csrf; return r;
        };
        F.upload = async (action, fields, files) => { peer = dev.ip; const m = multipart({ ...fields, csrf: F.csrf }, files); const r = await ask('POST', `/famille.php?action=${action}`, { cookie: dev.jar.header(), origin: origin(), body: m.body, type: m.type, headers: { 'x-csrf-token': F.csrf } }); dev.jar.take(r); return r; };
        F.login = async (login, pw) => { await F.state(); return F.post('login', { login, password: pw }); };
        return F;
    };
    const main = jar();
    const mainAsk = async (p, o = {}) => { const r = await server.request(p, { timeout: 60000, ...o, headers: { ...(o.headers || {}), cookie: main.header() } }); main.take(r); return r; };
    let csrfM = '';
    const mainCsrf = async () => { const r = await mainAsk('/'); return JSON.parse((r.body.toString().match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""'); };
    const J = r => { try { return JSON.parse(r.body.toString()); } catch (_) { return {}; } };
    const mainPost = async (action, body) => {
        if (!csrfM) csrfM = await mainCsrf();
        let r = await mainAsk('/api.php?action=' + action, { method: 'POST', body: JSON.stringify({ ...body, csrf: csrfM }), headers: { 'content-type': 'application/json', 'x-csrf-token': csrfM } });
        if (r.status === 419) { csrfM = await mainCsrf(); r = await mainAsk('/api.php?action=' + action, { method: 'POST', body: JSON.stringify({ ...body, csrf: csrfM }), headers: { 'content-type': 'application/json', 'x-csrf-token': csrfM } }); }
        return r;
    };
    const mainGet = (action, q = '') => mainAsk(`/api.php?action=${action}${q}`);
    const owner = async (op, body = {}) => { const r = await mainPost('fc_write', { op, ...body }); return { ...J(r), status: r.status }; };

    const devs = {};
    const acc = {};
    let browser = null;
    /** l'empreinte de toute la base (structure et lignes), sans les heures de séance (fc_accounts, fc_devices : d'avant) */
    const fingerprint = () => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:'.$argv[1]);$h=json_encode($p->query("SELECT name,sql FROM sqlite_master ORDER BY name")->fetchAll(PDO::FETCH_NUM));foreach($p->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('fc_accounts','fc_devices') ORDER BY name")->fetchAll(PDO::FETCH_COLUMN) as $t){try{$h.=$t.json_encode($p->query('SELECT * FROM "'.$t.'"')->fetchAll(PDO::FETCH_NUM),JSON_INVALID_UTF8_SUBSTITUTE);}catch(Throwable $e){}}echo hash('sha256',$h);`, path.join(dataDir, 'genealogy.sqlite')], { encoding: 'utf8' }).stdout;
    const post = (F, a, b) => F.post(a, b).then(r => ({ ...r.json(), status: r.status }));
    const get = (F, a, q = '') => F.get(a, q).then(r => ({ ...r.json(), status: r.status }));
    const fil = (F, kind, id) => get(F, 'fil', `&kind=${kind}&id=${id}`);
    const texts = d => (d.comments || []).flatMap(c => [c.text, ...c.replies.map(r => r.text)]);
    try {
        /* ═════ 0. listes blanches ═════ */
        await t('0 famille.php : la liste blanche exacte ; les lectures du propriétaire refusées aux invités ; rien de neuf dans les écritures d’un invité', () => {
            const lib = read('lib/comptes_famille.php'), list = lib.match(/const FC_GUEST_ACTIONS = \[([\s\S]*?)\];/)[1];
            const got = Object.fromEntries([...list.replace(/\/\/[^\n]*/g, '').matchAll(/'(\w+)' => '(\w+)'/g)].map(m => [m[1], m[2]]));
            assert.deepEqual(got, { state: 'GET', join: 'POST', login: 'POST', logout: 'POST', search: 'GET', person: 'GET', media: 'GET', similar: 'GET', mine: 'GET', propose: 'POST', withdraw: 'POST', edit: 'POST', edit_undo: 'POST',
                listes: 'GET', fil: 'GET', page: 'GET', nouveautes: 'GET', tableau: 'GET', commenter: 'POST', reagir: 'POST', annoncer: 'POST', message_retirer: 'POST', visite: 'POST', partages: 'GET', partages_vu: 'POST', partage_retirer: 'POST' });
            assert.match(read('lib/reseau_local.php'), /'fc_comments', 'fc_news_sheet'/);
            assert.doesNotMatch(read('lib/reseau_local.php').match(/const LAN_GUEST_WRITES = \[[^\]]*\]/)[0], /fc_|fcm_/);
            const fs2 = read('lib/family_share.php'); assert.doesNotMatch(fs2, /fcm_posts/, 'la copie partagée ne lit jamais les commentaires');
            for (const f of ['lib/gedcom.php', 'lib/comptes_famille_en_ligne.php']) assert.doesNotMatch(read(f), /fcm_/);
        });
        await t('mise en place : mot de passe, porte, quatre comptes (Odile ✎ tout + notes, Nina ✎ tout sans notes, Henri 🌿 descendants de Louis, Lucas 👁 ancêtres de Pierre)', async () => {
            assert.equal((await mainPost('glock_set', { password: PW, password2: PW, minutes: 15, ack: 1 })).status, 200);
            csrfM = await mainCsrf();
            assert.equal((await gate.open({ passwordOk: true })).ok, true);
            const mk = async (k, ip, d) => { devs[k] = await pair('Appareil ' + k, ip); const r = await owner('account_new', d); assert.equal(r.status, 200, JSON.stringify(r)); acc[k] = r.account; const F = fam(devs[k]); await F.state(); const j = await F.post('join', { token: r.invite.token, password: k + '-Mot-2026-x', password2: k + '-Mot-2026-x' }); assert.equal(j.status, 200, j.text()); return F; };
            devs.O = await mk('odile', '192.168.1.41', { name: 'Odile LACOMBE', role: 'proposer', scope_kind: 'tout', living: 'caches', can_notes: 1 });
            devs.N = await mk('nina', '192.168.1.42', { name: 'Nina VALOMBRE', role: 'proposer', scope_kind: 'tout', living: 'caches' });
            devs.H = await mk('henri', '192.168.1.43', { name: 'Henri DURAND', role: 'branche', scope_kind: 'descendants', scope_person: 3, living: 'visibles' });
            devs.L = await mk('lucas', '192.168.1.44', { name: 'Lucas MAZAUD', role: 'lire', scope_kind: 'ascendants', scope_person: 7, living: 'visibles', can_notes: 1 });
        });
        const { O, N, H, L } = devs;

        /* ═════ A. une lecture n'écrit rien ═════ */
        const reads = async () => { for (const F of [O, H]) for (const q of [['fil', '&kind=fiche&id=3'], ['fil', '&kind=media&id=1'], ['page', '&kind=media&id=1'], ['nouveautes', ''], ['tableau', ''], ['media', '&id=1'], ['state', '']]) await F.get(...q); await mainGet('fc_comments'); await mainGet('fc_news_sheet', `&account=${acc.odile.id}&days=0`); await mainGet('fc_count'); };
        await t('A1 avant tout envoi : les lectures répondent et ne créent aucune table', async () => {
            const a = fingerprint(); await reads(); assert.equal(fingerprint(), a);
            assert.equal(sql("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE 'fcm_%'")[0].n, 0);
            const d = await get(O, 'nouveautes'); assert.equal(d.status, 200); assert.equal(d.first, true);
        });

        /* ═════ B. commentaires, accord, droits ═════ */
        const c = {};
        await t('B1 un commentaire attend : son auteur le voit, personne d’autre ; accepté, il paraît avec le prénom seulement ; ↶ le remet en attente', async () => {
            const r = await post(O, 'commenter', { kind: 'fiche', id: 1, text: '<img src=x onerror="window.__xss=1"> Il fauchait <b>tôt</b>.' });
            assert.equal(r.status, 200, JSON.stringify(r)); assert.equal(r.pending, true); c.jean = r.id;
            let d = await fil(O, 'fiche', 1); assert.equal(d.comments[0].pending, true); assert.equal(d.comments[0].mine, true);
            assert.deepEqual((await fil(N, 'fiche', 1)).comments, []);
            const o = J(await mainGet('fc_comments')); assert.equal(o.pending, 1); assert.equal(o.items[0].page.title.includes('MAZAUD'), true); assert.equal(o.items[0].names_hidden, false);
            assert.equal(J(await mainGet('fc_count')).comments, 1);
            const a = await owner('fcm_accept', { id: r.id }); assert.equal(a.status, 200, JSON.stringify(a)); assert.equal(a.comments, 0);
            d = await fil(N, 'fiche', 1); assert.equal(d.comments.length, 1); assert.equal(d.comments[0].who, 'Odile'); assert.ok(!JSON.stringify(d).includes('LACOMBE'));
            assert.equal(d.comments[0].text, '<img src=x onerror="window.__xss=1"> Il fauchait <b>tôt</b>.', 'gardé tel quel, comme du texte');
            assert.equal((await owner('fcm_restore', { before: a.before })).status, 200); assert.deepEqual((await fil(N, 'fiche', 1)).comments, []);
            await owner('fcm_accept', { id: r.id });
            assert.equal((await owner('fcm_accept', { id: r.id })).status, 422, 'déjà traité');
        });
        await t('B2 hors de la branche, vivant, confidentiel, inexistant : la même réponse 404, en lecture et en écriture', async () => {
            const miss = await fil(O, 'fiche', 999); assert.equal(miss.status, 404);
            for (const [F, k, id] of [[H, 'fiche', 1], [H, 'media', 1], [O, 'fiche', 4], [O, 'fiche', 5], [O, 'media', 2], [O, 'media', 4], [O, 'media', 5], [O, 'recit', 4], [O, 'souvenir', 2], [H, 'recit', 1], [O, 'inconnu', 1]]) {
                for (const d of [await fil(F, k, id), await get(F, 'page', `&kind=${k}&id=${id}`), await post(F, 'commenter', { kind: k, id, text: 'x' }), await post(F, 'reagir', { kind: k, id, react: 'touche' })]) { assert.equal(d.status, 404, `${k} ${id} ${JSON.stringify(d)}`); assert.equal(d.error, miss.error); }
            }
            for (const id of [2, 4, 5]) assert.equal((await O.get('media', `&id=${id}`)).status, 404, 'image ' + id);
            assert.equal((await O.get('media', '&id=1')).status, 200);
        });
        await t('B3 un nom tapé dans un commentaire ne fuit pas : hors de la branche d’Henri, ou vivant (nom entier, ou prénom seul d’un proche) → le message n’existe pas pour le lecteur, ses réponses non plus', async () => {
            const say = async (F, id, text, extra = {}) => { const r = await post(F, 'commenter', { kind: 'fiche', id, text, ...extra }); assert.equal(r.status, 200, JSON.stringify(r)); return r.id; };
            c.out = await say(O, 3, 'Louis allait chez sa mère marie lacombe le dimanche.');
            c.ok = await say(O, 3, 'Louis aimait la pêche.');
            c.liv = await say(O, 1, 'C’est la petite MAZAUD Hélène qui a la photo.');
            c.liv1 = await say(O, 1, 'Demande à Hélène, elle sait.');
            const w = J(await mainGet('fc_comments')).items; assert.equal(w.find(x => x.id === c.liv).names_hidden, true, 'le propriétaire est prévenu');
            await owner('fcm_accept', { ids: [c.out, c.ok, c.liv, c.liv1] });
            c.rep = await say(O, 3, 'Oui, tous les dimanches.', { parent: c.out }); await owner('fcm_accept', { id: c.rep });
            const h = await fil(H, 'fiche', 3); assert.deepEqual(texts(h), ['Louis aimait la pêche.']); assert.doesNotMatch(JSON.stringify(h), /lacombe|dimanche/i);
            assert.deepEqual(texts(await fil(N, 'fiche', 3)).length, 3, 'Nina voit tout l’arbre');
            const n = await fil(N, 'fiche', 1); assert.equal(texts(n).length, 1); assert.doesNotMatch(JSON.stringify(n), /Hélène/);
            assert.equal(texts(await fil(O, 'fiche', 1)).length, 3, 'l’auteur voit les siens');
            assert.equal((await post(H, 'commenter', { kind: 'fiche', id: 3, parent: c.out, text: 'x' })).status, 404, 'répondre à un message invisible');
            const nw = await get(H, 'nouveautes'); assert.doesNotMatch(JSON.stringify(nw), /lacombe|dimanche|\bJean\b|Hélène|tôt/i); assert.ok(JSON.stringify(nw).includes('la pêche'));
            const sh = J(await mainGet('fc_news_sheet', `&account=${acc.henri.id}&days=30`)); assert.doesNotMatch(JSON.stringify(sh), /lacombe|dimanche|Jean |Hélène/i, 'la feuille montre ce qu’il verrait');
        });
        await t('B4 sans séance, sans jeton CSRF, mauvaise méthode, compte 👁, trop long, vide : refusés', async () => {
            const b = { kind: 'fiche', id: 1, text: 'x' };
            assert.equal((await fam(fresh(O.dev)).get('fil', '&kind=fiche&id=1')).status, 401);
            for (const a of ['commenter', 'reagir', 'annoncer', 'message_retirer', 'visite']) { assert.equal((await O.post(a, b, { csrf: 'faux' })).status, 419, a); assert.equal((await O.get(a, '&kind=fiche&id=1&text=x')).status, 405, a); }
            for (const a of ['fil', 'page', 'nouveautes', 'tableau']) assert.equal((await O.post(a, b)).status, 405, a);
            assert.equal((await post(L, 'commenter', { kind: 'fiche', id: 3, text: 'x' })).status, 403); assert.equal((await post(L, 'reagir', { kind: 'fiche', id: 3, react: 'touche' })).status, 403); assert.equal((await post(L, 'annoncer', { text: 'x' })).status, 403);
            assert.equal((await fil(L, 'fiche', 3)).status, 200, '👁 lit');
            assert.equal((await post(O, 'commenter', { ...b, text: 'a'.repeat(5000) })).status, 422); assert.equal((await post(O, 'commenter', { ...b, text: '  ' })).status, 422); assert.equal((await post(O, 'commenter', { ...b, text: ['x'] })).status, 422);
        });
        await t('B5 la séance d’un invité n’atteint jamais les écrans du propriétaire (api.php)', async () => {
            peer = O.dev.ip;
            for (const a of ['fc_comments', 'fc_news_sheet&account=1', 'fc_count']) assert.notEqual((await ask('GET', '/api.php?action=' + a, { cookie: O.dev.jar.header() })).status, 200, a);
            const r = await ask('POST', '/api.php?action=fc_write', { cookie: O.dev.jar.header(), origin: origin(), body: { op: 'fcm_accept', id: c.jean, csrf: O.csrf }, headers: { 'x-csrf-token': O.csrf } }); assert.notEqual(r.status, 200);
        });

        /* ═════ C. récits, documents, transcriptions ═════ */
        await t('C1 récit et transcription : un passage qui nomme quelqu’un de caché est retiré ; le titre d’un acte devient neutre ; sans le droit aux notes, 404 (réglage « tous » : ouvert)', async () => {
            const r = (await get(O, 'page', '&kind=recit&id=1')).page; assert.match(r.text, /Jean naît à Naves/); assert.match(r.text, /fauche les prés/); assert.match(r.text, /passage retiré/); assert.doesNotMatch(r.text, /Hélène|Tulle/);
            const tr = (await get(O, 'page', '&kind=transcription&id=3')).page; assert.match(tr.text, /Le mot est Jean/); assert.doesNotMatch(JSON.stringify(tr), /Paul|DURAND/);
            const p = (await get(O, 'person', '&id=1')).person; assert.deepEqual(p.pages.map(x => x.kind + x.id).sort(), ['media3', 'recit1', 'souvenir1', 'transcription3']); assert.doesNotMatch(JSON.stringify(p), /Paul|secret/i); assert.deepEqual(p.photos.map(x => x.id).sort(), [1, 3]);
            for (const q of ['recit&id=1', 'transcription&id=3', 'souvenir&id=1']) assert.equal((await get(N, 'page', '&kind=' + q)).status, 404, q);
            const s = await owner('settings', { settings: { textes: 'tous' } }); assert.equal(s.status, 200); assert.equal((await get(N, 'page', '&kind=recit&id=1')).status, 200);
            await owner('settings', { settings: s.prev }); assert.equal((await get(N, 'page', '&kind=recit&id=1')).status, 404);
        });
        await t('C2 le passage visé doit être dans le texte que ce compte voit', async () => {
            const b = { kind: 'transcription', id: 3, text: 'Ce mot n’est pas « Jean » mais « Jeanne ».' };
            assert.equal((await post(O, 'commenter', { ...b, quote: 'Témoin : Paul DURAND' })).status, 422);
            const r = await post(O, 'commenter', { ...b, quote: 'Le mot est Jean, laboureur' }); assert.equal(r.status, 200, JSON.stringify(r)); await owner('fcm_accept', { id: r.id });
            assert.equal((await fil(O, 'transcription', 3)).comments[0].quote, 'Le mot est Jean, laboureur');
            const l = await fil(L, 'transcription', 3); assert.equal(l.comments.length, 1);
            assert.doesNotMatch(JSON.stringify(await get(N, 'nouveautes')), /« Jeanne »|n’est pas « Jean/, 'Nina ne voit pas les transcriptions');
        });

        /* ═════ D. réactions, confiance, tableau ═════ */
        await t('D1 réactions : trois seulement, une par compte ; après accord on voit qui, jamais un nombre', async () => {
            assert.equal((await post(O, 'reagir', { kind: 'media', id: 1, react: 'pouce' })).status, 422);
            await post(O, 'reagir', { kind: 'media', id: 1, react: 'touche' }); const r = await post(O, 'reagir', { kind: 'media', id: 1, react: 'souviens' }); assert.equal(r.pending, true);
            assert.deepEqual((await fil(N, 'media', 1)).reactions, []);
            const it = J(await mainGet('fc_comments')).items.filter(x => x.kind === 'reaction'); assert.equal(it.length, 1); await owner('fcm_accept', { id: it[0].id });
            const d = await fil(N, 'media', 1); assert.deepEqual(d.reactions, [{ react: 'souviens', who: 'Odile', mine: false, pending: false }]); assert.doesNotMatch(JSON.stringify(d), /"(count|n|total)"/);
            await post(O, 'reagir', { kind: 'media', id: 1, react: '' }); assert.deepEqual((await fil(N, 'media', 1)).reactions, []);
        });
        await t('D2 compte de confiance (non au départ) : publié tout de suite, sauf si le texte nomme un vivant ; jamais pour un compte 👁', async () => {
            assert.ok(J(await mainGet('fc_comments')).accounts.every(a => a.trusted === false));
            assert.equal((await owner('fcm_trust', { account: acc.lucas.id, trusted: 1 })).status, 422);
            assert.equal((await owner('fcm_trust', { account: acc.nina.id, trusted: 1 })).was, 0);
            const a = await post(N, 'commenter', { kind: 'fiche', id: 3, text: 'Je confirme.' }); assert.equal(a.pending, false);
            const b = await post(N, 'commenter', { kind: 'fiche', id: 3, text: 'Paul Durand aussi.' }); assert.equal(b.pending, true, 'fiche confidentielle nommée');
            assert.ok(texts(await fil(O, 'fiche', 3)).includes('Je confirme.')); await owner('fcm_trust', { account: acc.nina.id, trusted: 0 });
        });
        await t('D3 tableau : 280 lettres, accord, épinglée par le propriétaire en premier ; une annonce qui nomme ou montre une page invisible n’existe pas', async () => {
            assert.equal((await post(O, 'annoncer', { text: 'a'.repeat(281) })).status, 422);
            const a = await post(O, 'annoncer', { text: 'Fête de famille le 14 juillet.' }); assert.equal(a.pending, true); assert.deepEqual((await get(N, 'tableau')).items, []);
            await owner('fcm_accept', { id: a.id });
            const p = await owner('fcm_say', { text: 'Je cherche des photos de la ferme.', pinned: 1 }); assert.equal(p.status, 200);
            await owner('fcm_say', { text: 'Regardez la fiche.', kind: 'fiche', id: 1 }); await owner('fcm_say', { text: 'Bravo à Hélène MAZAUD !' });
            const n = (await get(N, 'tableau')).items; assert.equal(n[0].pinned, true); assert.equal(n[0].who, 'La personne qui tient l’arbre'); assert.equal(n.length, 3); assert.doesNotMatch(JSON.stringify(n), /Hélène/);
            const h = (await get(H, 'tableau')).items; assert.equal(h.length, 2, 'la page de Jean n’est pas dans la branche d’Henri'); assert.doesNotMatch(JSON.stringify(h), /Jean|Regardez/);
            const u = await owner('fcm_pin', { id: p.id, pinned: 0 }); assert.equal((await get(N, 'tableau')).items[0].pinned, false); await owner('fcm_restore', { before: u.before }); assert.equal((await get(N, 'tableau')).items[0].pinned, true);
        });
        await t('D4 retirer le sien (↶), pas celui d’un autre ; le propriétaire supprime (↶) et répond', async () => {
            assert.equal((await post(N, 'message_retirer', { id: c.ok })).status, 404);
            assert.equal((await post(O, 'message_retirer', { id: c.ok })).status, 200); assert.ok(!texts(await fil(N, 'fiche', 3)).includes('Louis aimait la pêche.'));
            assert.equal((await post(O, 'message_retirer', { id: c.ok, undo: 1 })).status, 200); assert.ok(texts(await fil(N, 'fiche', 3)).includes('Louis aimait la pêche.'));
            const d = await owner('fcm_delete', { id: c.ok }); assert.ok(!texts(await fil(N, 'fiche', 3)).includes('Louis aimait la pêche.')); assert.equal((await post(O, 'message_retirer', { id: c.ok, undo: 1 })).status, 409, 'l’auteur ne remet pas ce que le propriétaire a supprimé');
            await owner('fcm_restore', { before: d.before });
            const r = await owner('fcm_say', { parent: c.ok, text: 'Merci !' }); assert.equal(r.status, 200);
            const nw = await get(O, 'nouveautes', '&jours=30'); assert.deepEqual(nw.sections.reponses.map(x => x.text), ['Merci !']);
        });

        /* ═════ E. quoi de neuf ═════ */
        await t('E1 « depuis la dernière visite » : la venue se note par un envoi ; après 30 min, seulement ce qui est plus neuf', async () => {
            assert.equal((await post(O, 'visite')).status, 200); assert.equal((await get(O, 'nouveautes')).first, true);
            const db = path.join(dataDir, 'genealogy.sqlite'), run = q => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `(new PDO('sqlite:'.$argv[1]))->exec($argv[2]);`, db, q], { encoding: 'utf8' });
            run(`UPDATE fcm_accounts SET last_ts=last_ts-7200 WHERE account_id=${acc.odile.id}`); run('UPDATE fcm_posts SET pub_ts=pub_ts-90000 WHERE pub_ts>0'); run("UPDATE media SET created_at='2020-01-01 00:00:00'"); run("UPDATE persons SET created_at='2020-01-01 00:00:00'");
            for (const x of ['person_biographies', 'family_memories']) run(`UPDATE ${x} SET updated_at='2020-01-01 00:00:00'`);
            let d = await get(O, 'nouveautes'); assert.equal(d.first, false); assert.equal(d.total, 0, JSON.stringify(d.sections));
            run('UPDATE media SET created_at=CURRENT_TIMESTAMP'); d = await get(O, 'nouveautes'); assert.deepEqual(d.sections.photos.map(x => x.page.id), [1], 'ni la photo d’une vivante, ni les masquées'); assert.deepEqual(d.sections.documents.map(x => x.page.title), ['Document'], 'le titre qui nomme un confidentiel devient neutre');
            await post(O, 'visite'); assert.equal((await get(O, 'nouveautes')).total, 2, 'la même visite garde sa liste');
        });

        /* ═════ F. par fichier ═════ */
        let token = '', keys = null, zipPage = '';
        await t('F1 copie à commenter : repères opaques, aucun commentaire reçu dedans ; sans la case, rien de plus', async () => {
            token = (await owner('fcm_copy_new', { title: 'MAZAUD' })).token; assert.match(token, /^[a-f0-9]{20}$/);
            const zipOf = async q => { const r = await mainGet('family_share_export', q); assert.equal(r.status, 200, r.body.toString().slice(0, 300)); const f = path.join(tmp, 'copie.zip'); fs.writeFileSync(f, r.body); return spawnSync('python3', ['-I', '-c', 'import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read("index.html").decode())', f], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout; };
            zipPage = await zipOf('&photos=1&docs=1&notes=1&comments=' + token);
            const data = p => JSON.parse(p.match(/<script id="fs-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
            keys = data(zipPage); assert.equal(keys.comments.t, token); assert.ok(keys.people.filter(p => !p.lv).every(p => /^[a-f0-9]{16}$/.test(p.ck))); assert.ok(keys.media.some(m => m.tk));
            assert.doesNotMatch(zipPage, /la pêche|Fête de famille le 14|Il fauchait/);
            const plain = data(await zipOf('&photos=1&docs=1&notes=1')); assert.equal(plain.comments, undefined); assert.ok(plain.people.every(p => p.ck === undefined));
            const ged = (await mainGet('export_gedcom')).body.toString(); assert.match(ged, /0 HEAD/); assert.doesNotMatch(ged, /la pêche|Fête de famille le 14/);
        });
        const fileOf = (items, o = {}) => JSON.stringify({ format: 'lcnda-commentaires', v: 1, token, from: 'Claire <b>', date: '2026-11-18', items, ...o });
        await t('F2 un fichier malveillant : forme, taille, jeton, repères inconnus, types inattendus → refusés ou mis de côté, rien n’est écrit', async () => {
            const n = () => sql('SELECT count(*) AS n FROM fcm_posts')[0].n, before = n(), k = keys.people.find(p => p.f === 'Jean').ck;
            for (const bad of ['', '{', '[]', 'null', '{"format":"autre"}', fileOf([], { v: 2 }), fileOf({ a: 1 }), fileOf([{ r: k, c: 'x' }], { token: 'a'.repeat(20) }), fileOf([{ r: k, c: 'x' }], { token: ['x'] }), fileOf(Array(2001).fill({ r: k, c: 'x' })), 'x'.repeat(620 * 1024), '['.repeat(5000)]) assert.equal((await owner('fcm_import_analyze', { file: bad })).status, 422, bad.slice(0, 60));
            const r = await owner('fcm_import_analyze', { file: fileOf([{ r: k, c: 'Bien.' }, { r: k, c: 'Bien.' }, { r: 'f'.repeat(16), c: 'x' }, { r: '../../etc', c: 'x' }, 'x', { r: k, c: ['x'] }, { r: k, e: 'rire' }, { r: k, c: 'x', e: 'touche' }, { r: k }]) });
            assert.equal(r.status, 200, JSON.stringify(r)); assert.equal(r.items.length, 1); assert.equal(r.unknown, 1); assert.equal(r.already, 1); assert.equal(r.bad, 6); assert.equal(n(), before);
        });
        await t('F3 import : accepter, refuser, plus tard, un par un ; une 2e fois « déjà importé » ; ↶ retire tout ; les droits du lecteur valent aussi ici', async () => {
            const kp = f => keys.people.find(p => p.f === f).ck, file = fileOf([{ r: kp('Louis'), c: 'Il jouait de la <i>vielle</i>.' }, { r: kp('Marie'), c: 'Non.' }, { r: keys.media.find(m => m.k === 'photo').ck, e: 'touche' }, { r: kp('Louis'), c: 'Sa sœur Hélène MAZAUD le dit.' }]);
            const a = await owner('fcm_import_analyze', { file }); assert.equal(a.items.length, 4); assert.equal(a.items[3].names_hidden, true);
            const choices = { [a.items[0].uid]: 'accept', [a.items[1].uid]: 'refuse', [a.items[3].uid]: 'accept', inconnu: 'accept' };
            const r = await owner('fcm_import', { file, choices }); assert.deepEqual(r.counts, { accept: 2, refuse: 1, later: 1 });
            const d = await fil(N, 'fiche', 3), x = d.comments.find(y => y.text.includes('vielle')); assert.equal(x.who, 'Claire'); assert.equal(x.text, 'Il jouait de la <i>vielle</i>.'); assert.doesNotMatch(JSON.stringify(d), /Hélène/);
            assert.equal((await owner('fcm_import_analyze', { file })).already, 4);
            assert.equal((await owner('fcm_import_undo', { no: r.no })).removed, 4); assert.ok(!texts(await fil(N, 'fiche', 3)).some(y => y.includes('vielle')));
            assert.equal((await owner('fcm_import_undo', { no: 0 })).status, 422);
        });

        /* ═════ G. limites ═════ */
        await t('G1 mode consultation : un proche lit mais n’écrit rien', async () => {
            const k = path.join(dataDir, 'consultation.json'); fs.writeFileSync(k, JSON.stringify({ hash: 'x', since: 'now' }));
            try { const a = fingerprint(); assert.equal((await post(O, 'commenter', { kind: 'fiche', id: 1, text: 'x' })).status, 423); assert.equal((await post(O, 'reagir', { kind: 'fiche', id: 1, react: 'touche' })).status, 423); await post(O, 'visite'); assert.equal((await fil(O, 'fiche', 1)).status, 200); assert.equal(fingerprint(), a); } finally { fs.unlinkSync(k); }
        });
        await t('G2 fermé dans les réglages : plus rien à lire ni à écrire', async () => {
            const s = await owner('settings', { settings: { commentaires: 'non', reactions: 'non', annonces: 'non' } });
            assert.equal((await post(O, 'commenter', { kind: 'fiche', id: 1, text: 'x' })).status, 403); assert.equal((await post(O, 'annoncer', { text: 'x' })).status, 403); assert.deepEqual((await fil(O, 'fiche', 1)).comments, []); assert.deepEqual((await get(O, 'tableau')).items, []);
            await owner('settings', { settings: s.prev });
        });
        await t('G3 les lectures n’écrivent toujours rien', async () => { const a = fingerprint(); await reads(); assert.equal(fingerprint(), a); });
        await t('G4 au plus 40 envois par heure et par compte (429)', async () => {
            let last = 200, n = 0; for (let i = 0; i < 45 && last === 200; i++) { last = (await post(H, 'commenter', { kind: 'fiche', id: 3, text: 'essai ' + i })).status; if (last === 200) n++; }
            assert.equal(last, 429); assert.ok(n <= 40, String(n)); assert.equal((await post(O, 'commenter', { kind: 'fiche', id: 1, text: 'moi, ça passe' })).status, 200);
        });
        await t('G5 la fiche, la venue et le fil demandés ensemble (après 20 s sans rien) : jamais « database is locked »', async () => {
            for (let k = 0; k < 3; k++) {
                await sleep(21000);
                const all = await Promise.all([...Array(4)].flatMap(() => [get(N, 'person', '&id=1'), post(N, 'visite'), fil(N, 'fiche', 1), get(N, 'nouveautes')]));
                assert.deepEqual(all.map(r => r.status), all.map(() => 200), JSON.stringify(all.filter(r => r.status !== 200)) + fs.readFileSync(path.join(tmp, 'logs', 'php.log'), 'utf8').split('\n').filter(l => /LCNDA famille/.test(l)).join('\n'));
            }
        });

        /* ═════ H. navigateur ═════ */
        let chromium = null;
        if (!process.env.FCM_SANS_NAVIGATEUR) { try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } } }
        if (chromium) {
            browser = await chromium.launch({ args: ['--host-resolver-rules=MAP 192.168.1.20 127.0.0.1'] });
            const errors = [], watch = (pg, who) => { pg.on('pageerror', e => errors.push(who + ' : ' + e.message)); pg.on('console', m => { if (/Content.Security.Policy/i.test(m.text())) errors.push(who + ' CSP : ' + m.text()); }); };
            const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
            const tel = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });
            const [tok] = [O.dev.jar.c.lcnda_appareil]; await tel.addCookies([{ name: 'lcnda_appareil', value: tok, domain: HOME.ip, path: '/' }]);
            const ph = await tel.newPage(); watch(ph, 'téléphone'); peer = O.dev.ip;
            await t('H1 téléphone sombre (390 px) : le fil sous la fiche, texte inerte, écrire, répondre, réagir, ↶', async () => {
                await ph.goto(`${origin()}/famille.php`, { waitUntil: 'domcontentloaded' });
                await ph.fill('[data-fam-login] input[name=login]', acc.odile.login); await ph.fill('[data-fam-login] input[name=password]', 'odile-Mot-2026-x'); await ph.click('[data-fam-login] button[type=submit]');
                await ph.waitForSelector('[data-fc-thread] .fc-one', { timeout: 20000 });
                assert.ok((await ph.textContent('.fc-top')).includes('<img src=x')); assert.equal(await ph.evaluate(() => window.__xss || document.querySelectorAll('.fc-text img, .fc-text b').length), 0);
                await ph.fill('[data-fc-new] textarea', 'Il avait une clarinette.'); await ph.click('[data-fc-new] button[type=submit]');
                await ph.waitForSelector('.fc-one.is-pending:has-text("clarinette")', { timeout: 20000 });
                await ph.click('#fam-toast [data-fam-undo]'); await ph.waitForFunction(() => !document.querySelector('[data-fc-thread]').textContent.includes('clarinette'), null, { timeout: 20000 });
                await ph.click(`[data-fc-reply="${c.jean}"]`); await ph.fill('.fc-list [data-fc-form] textarea', 'Même l’hiver.'); await ph.click('.fc-list [data-fc-form] button[type=submit]'); await ph.waitForSelector('.fc-list .fc-list .fc-one:has-text("hiver")', { timeout: 20000 });
                await ph.click('[data-fc-react="touche"]'); await ph.waitForSelector('[data-fc-react="touche"][aria-pressed="true"]', { timeout: 20000 });
                assert.ok(await wide(ph));
            });
            await t('H2 téléphone : la transcription, « Commenter le passage choisi » ; « Quoi de neuf ? » ; le tableau ; tout tient en largeur, même à 200 %', async () => {
                await ph.click('.fc-pages a[href="#c=transcription:3"]'); await ph.waitForSelector('[data-fc-read]', { timeout: 20000 });
                await ph.evaluate(() => { const n = document.querySelector('[data-fc-read]').firstChild, r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 16); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
                await ph.waitForTimeout(100); await ph.waitForSelector('[data-fc-new] textarea', { timeout: 20000 }); await ph.click('[data-fc-pick]'); assert.match(await ph.textContent('[data-fc-quote]'), /Le mot est Jean/);
                await ph.fill('[data-fc-new] textarea', 'Lire « Jeanne ».'); await ph.click('[data-fc-new] button[type=submit]'); await ph.waitForSelector('.fc-one.is-pending .fc-quote', { timeout: 20000 }); assert.ok(await wide(ph));
                await ph.click('[data-fam-news]'); await ph.waitForSelector('.fc-news', { timeout: 20000 }); assert.ok(await ph.locator('[data-fc-print]').count()); assert.ok(await wide(ph));
                await ph.click('[data-fam-board]'); await ph.waitForSelector('.fc-notes .is-pinned', { timeout: 20000 }); await ph.fill('[data-fc-notice] textarea', 'Qui a la clé ?'); await ph.click('[data-fc-notice] button[type=submit]'); await ph.waitForSelector('.fc-notes li:has-text("Qui a la clé")', { timeout: 20000 });
                for (let i = 0; i < 5; i++) await ph.click('[data-fam-fs="1"]'); assert.ok(await wide(ph), '200 %');
                assert.deepEqual(errors, []);
            });
            const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true, extraHTTPHeaders: { 'x-carnet-secret': server.secret } }), page = await desk.newPage(); watch(page, 'ordinateur');
            await t('H3 ordinateur : pastille, 💬 Commentaires, ✓ Accepter puis ↶, tableau épinglé, réglages avancés empilés, sombre et 390 px', async () => {
                await page.goto(`http://127.0.0.1:${server.port}/`, { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {});
                if (await page.locator('[data-glock-screen]').count()) { await page.fill('#glock-pw', PW); await page.click('[data-glock-open]'); await page.waitForLoadState('domcontentloaded'); }
                await page.waitForFunction(() => window.LCNDA_EXT?.siteFamilial && window.LCNDA_EXT.familleCommente, null, { timeout: 60000 });
                await page.evaluate(() => window.LCNDA_EXT.siteFamilial.refresh()); await page.waitForSelector('#fc-bell-open', { timeout: 20000 }); await page.click('#fc-bell-open');
                const row = page.locator('[data-fcm-item]', { hasText: 'Qui a la clé' }).first(); await row.waitFor({ timeout: 20000 });
                const id = await row.getAttribute('data-fcm-item'); await page.click(`[data-fcm-ok="${id}"]`); await page.waitForSelector(`[data-fcm-pin="${id}"]`, { timeout: 20000 });
                await page.locator('.toast button', { hasText: 'Annuler' }).last().click(); await page.waitForSelector(`[data-fcm-ok="${id}"]`, { timeout: 20000 });
                assert.equal(await page.evaluate(() => window.__xss || document.querySelectorAll('.fcm-text img, .fcm-text b').length), 0);
                await page.fill('[data-fcm-notice] textarea', 'Rendez-vous dimanche.'); await page.check('[data-fcm-notice] [name=pinned]'); await page.click('[data-fcm-notice] button[type=submit]'); await page.waitForSelector('[data-fcm-item]:has-text("Rendez-vous dimanche"):has-text("épinglée")', { timeout: 20000 });
                await page.click('.fcm-adv summary'); const tops = await page.$$eval('.fcm-adv .fcm-radio', a => a.map(x => [x.offsetTop, x.offsetLeft])); assert.equal(tops.length, 3); assert.ok(tops[0][0] < tops[1][0] && tops[1][0] < tops[2][0] && new Set(tops.map(x => x[1])).size === 1, 'empilés');
                await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(300);
                assert.ok(await page.evaluate(() => { const b = document.querySelector('[data-cf-body]'); return b.getBoundingClientRect().right <= innerWidth + 1 && [...b.querySelectorAll('.maintenance-panel *')].every(x => x.closest('.cf-table-wrap') || x.getBoundingClientRect().right <= innerWidth + 1); }), 'rien ne dépasse');
                await page.setViewportSize({ width: 1280, height: 860 }); assert.deepEqual(errors, []);
            });
            await t('H4 ordinateur : la feuille « Quoi de neuf » (🖨 puis 📐 dans l’atelier)', async () => {
                await page.selectOption('[data-fcm-for]', String(acc.odile.id)); await page.click('[data-fcm-print]'); const fr = page.locator('dialog[open]').last(); await fr.waitFor({ timeout: 20000 }); assert.match(await fr.textContent(), /Quoi de neuf/); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
                await page.click('[data-fcm-layout]'); await page.waitForFunction(() => /Quoi de neuf dans la famille/.test(document.body.innerText) && !document.querySelector('[data-fcm-layout]')?.offsetParent || !!document.querySelector('.ly-editor, .lay-editor, [data-layout-editor], [class*="layout-editor"]'), null, { timeout: 30000 });
                assert.deepEqual(errors, []);
            });
            await t('H5 la copie ouverte seule : écrire, réagir, « ⤓ Renvoyer mes commentaires » → import avec aperçu, un par un, puis ↶', async () => {
                const f = path.join(tmp, 'index.html'); fs.writeFileSync(f, zipPage);
                const off = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 } }), q = await off.newPage(); watch(q, 'copie');
                const jean = keys.people.find(p => p.f === 'Jean').i; await q.goto('file://' + f + '#p/' + jean); await q.fill('.fs-cm textarea', 'Il avait un chien.'); await q.click('.fs-cm [data-cm="savais"]'); await q.fill('.fs-cm-bar input', 'Claire');
                assert.match(await q.textContent('#fs-cm-n'), /2 commentaires/); assert.ok(await wide(q));
                await q.locator('.fs-tile').first().click(); await q.waitForSelector('.fs-lightbox .fs-cm textarea'); await q.keyboard.press('Escape');
                const [dl] = await Promise.all([q.waitForEvent('download'), q.click('.fs-cm-bar .fs-btn')]); const back = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(back); assert.match(back, /commentaires-claire\.json$/); await off.close();
                await page.goto(`http://127.0.0.1:${server.port}/`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.LCNDA_EXT?.siteFamilial && window.LCNDA_EXT.familleCommente, null, { timeout: 60000 }); await page.evaluate(() => window.LCNDA_EXT.siteFamilial.open('commentaires')); await page.waitForSelector('[data-fcm-import]', { timeout: 20000 });
                await page.click('[data-fcm-import]'); await page.setInputFiles('.k-import input[type=file]', back); await page.waitForSelector('[data-fcm-imp]', { timeout: 20000 }); assert.equal(await page.locator('[data-fcm-imp]').count(), 2);
                await page.locator('[data-fcm-imp]', { hasText: 'chien' }).locator('input[value=accept]').check(); await page.click('.k-import [data-k-go]'); await page.waitForSelector('[data-fcm-del]', { timeout: 20000 });
                await page.waitForFunction(() => /un chien/.test(document.querySelector('[data-cf-body]').textContent), null, { timeout: 20000 });
                assert.deepEqual(sql("SELECT status FROM fcm_posts WHERE origin='fichier' ORDER BY id").map(x => x.status).sort(), ['attente', 'publie']);
                await page.locator('.toast button', { hasText: 'Annuler' }).last().click(); await page.waitForFunction(() => !/un chien/.test(document.querySelector('[data-cf-body]').textContent), null, { timeout: 20000 });
                assert.deepEqual(errors, []);
            });
            await t('H6 📤 Partager avec la famille : « 💬 Permettre de commenter », décochée au départ', async () => {
                await page.evaluate(() => { window.LCNDA_EXT.openFamilyShare(); }); await page.waitForSelector('[name=comments]', { timeout: 20000 }); assert.equal(await page.isChecked('[name=comments]'), false); await page.keyboard.press('Escape'); assert.deepEqual(errors, []);
            });
        } else console.log('— partie navigateur sautée');
    } finally {
        if (browser) await browser.close().catch(() => {});
        await gate.close('main').catch(() => {});
        await server.stop().catch(() => {});
    }
    if (failed) { try { console.error(fs.readFileSync(path.join(tmp, 'logs', 'php.log'), 'utf8').split('\n').filter(l => /LCNDA famille|Fatal|Warning|Uncaught/.test(l)).slice(-15).join('\n')); } catch (_) {} }
    fs.rmSync(tmp, { recursive: true, force: true });
    finish();
})().catch(e => { console.error(e); process.exit(1); });

function finish() {
    if (failed) { console.error(`\n${failed} essai(s) en échec, ${passed} réussi(s)`); process.exit(1); }
    console.log(`\nTous les essais de « La famille commente » passent (${passed}).`);
    process.exit(0);
}
