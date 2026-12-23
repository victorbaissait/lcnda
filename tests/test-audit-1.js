'use strict';
/**
 * Grand audit, équipe 1 : le serveur PHP et les appareils du wifi. Un essai par défaut corrigé.
 * Un vrai serveur (electron/php-server.js) et la vraie porte du wifi (electron/lan-gate.js), sur une base temporaire ; rien ne sort
 * de l'ordinateur (proxy qui ne répond pas).
 *   node tests/test-audit-1.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const { findPhp, devBundledPhp, phpRuntimeArgs, PhpServer } = require('../electron/php-server');
const { LanGate, MAX_FAILS } = require('../electron/lan-gate');

let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n', e && e.stack ? e.stack : e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent, essai sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-1-'));
    const dataDir = path.join(tmp, 'data'), mediaDir = path.join(tmp, 'media'), sessionDir = path.join(tmp, 'sess');
    for (const d of [dataDir, mediaDir, sessionDir]) fs.mkdirSync(d, { recursive: true });
    // le « site extérieur » : un proxy sur cet ordinateur qui ne transmet jamais rien ; il coupe tout de suite, ou garde la demande en attente (site lent)
    const slow = { hold: false, got: 0, socks: new Set(), release() { this.hold = false; for (const c of this.socks) c.destroy(); this.socks.clear(); } };
    const proxy = net.createServer(c => { slow.got++; c.on('error', () => {}); if (!slow.hold) { c.destroy(); return; } slow.socks.add(c); c.on('close', () => slow.socks.delete(c)); });
    await new Promise(r => proxy.listen(0, '127.0.0.1', r));
    const px = `http://127.0.0.1:${proxy.address().port}`;
    const off = { HTTP_PROXY: px, HTTPS_PROXY: px, http_proxy: px, https_proxy: px };
    Object.assign(process.env, off, { GENEALOGY_SKIP_REFERENCE: '1' });
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: root, encoding: 'utf8', timeout: 120000, env: { ...process.env, GENEALOGY_DATA_DIR: dataDir, GENEALOGY_MEDIA_DIR: mediaDir } }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const val = q => php(`require 'lib/bootstrap.php'; echo db()->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchColumn();`).trim();
    php(String.raw`require 'lib/paths.php'; $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Marie','LACOMBE','female','living',0),(3,'Pierre','DURAND','male','deceased',0)");
$pdo->exec("INSERT INTO museums(id,title) VALUES(5,'Musée MAZAUD')");
echo 'ok';`);

    const server = new PhpServer({ phpPath, appRoot: root, pool: 4, dataDir, mediaDir, sessionDir, logFile: path.join(tmp, 'php.log') });
    await server.start();
    const HOME = { ip: '192.168.1.20', prefix: 24 }; let peer = '192.168.1.34';
    const gate = new LanGate({ server, dataDir, appRoot: root, test: { bind: '127.0.0.1', address: HOME, peer: () => peer } });
    const jar = () => { const c = {}; return { header: () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), take: r => { for (const sc of [].concat(r.headers['set-cookie'] || [])) { const [kv] = sc.split(';'); const i = kv.indexOf('='); c[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); } } }; };
    const raw = (port, method, p, { headers = {}, body = null } = {}) => new Promise((resolve, reject) => {
        const h = { ...headers }; let data = null;
        if (body !== null) { data = Buffer.isBuffer(body) ? body : JSON.stringify(body); h['content-type'] = h['content-type'] || 'application/json'; h['content-length'] = Buffer.byteLength(data); }
        const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: h, agent: false }, res => { const ch = []; res.on('data', c => ch.push(c)); res.on('end', () => { const text = Buffer.concat(ch).toString('utf8'); resolve({ status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) }); }); });
        req.on('error', reject); req.setTimeout(60000, () => req.destroy(new Error('timeout'))); req.end(data === null ? undefined : data);
    });
    const csrfOf = text => JSON.parse((text.match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""');
    const mainJar = jar(); let mainCsrf = '';
    const main = async (method, p, o = {}) => { const r = await raw(server.port, method, p, { ...o, headers: { host: `127.0.0.1:${server.port}`, 'x-carnet-secret': server.secret, cookie: mainJar.header(), ...(o.headers || {}) } }); mainJar.take(r); return r; };
    const mainPost = async (action, body = {}) => { if (!mainCsrf) mainCsrf = csrfOf((await main('GET', '/')).text); return main('POST', '/api.php?action=' + action, { body: { ...body, csrf: mainCsrf }, headers: { origin: server.origin, 'x-csrf-token': mainCsrf } }); };
    const origin = () => `http://${HOME.ip}:${gate.port}`;
    const pair = async (name, { kind, from } = {}) => {
        if (from) peer = from;
        const j = jar();
        const ask = async (method, p, o = {}) => { const r = await raw(gate.port, method, p, { ...o, headers: { host: `${HOME.ip}:${gate.port}`, cookie: j.header(), ...(o.headers || {}) } }); j.take(r); return r; };
        const q = (await ask('POST', '/__lan/demande', { body: { name, invite: gate.status().invite?.code }, headers: { origin: origin() } })).json();
        const a = gate.accept(q.id, kind); assert.equal(a.ok, true);
        await ask('GET', `/__lan/etat?id=${q.id}&k=${q.poll}`);
        return { ask, id: a.device.id };
    };

    const count = rs => { const c = {}; for (const r of rs) c[r.status] = (c[r.status] || 0) + 1; return c; };
    const log = () => { try { return fs.readFileSync(path.join(tmp, 'php.log'), 'utf8'); } catch { return ''; } };
    /** 🌿 la page de la famille d'un appareil : son jeton, ses envois */
    const family = async g => { g.fc = (await g.ask('GET', '/famille.php?action=state')).json().csrf; return g; };
    const famPost = (g, action, body = {}) => g.ask('POST', '/famille.php?action=' + action, { body: { ...body, csrf: g.fc }, headers: { origin: origin(), 'x-csrf-token': g.fc } });
    const member = async (name, role, from) => {
        const r = await mainPost('fc_write', { op: 'account_new', name, role }); assert.equal(r.status, 200, r.text); const acc = r.json();
        const g = await family(await pair('Portable de ' + name, { from }));
        const j = await famPost(g, 'join', { token: acc.invite.token, password: 'cousin-1234567', password2: 'cousin-1234567' }); assert.equal(j.status, 200, j.text);
        g.fc = j.json().csrf; g.login = acc.account.login; return g;
    };

    try {
        assert.equal((await gate.open({ passwordOk: true })).ok, true);
        const guest = await pair('Tablette de Marie');

        await t('une lecture ne crée aucune table dans la base : celles d’un outil naissent à son premier enregistrement', async () => {
            const tables = () => val("SELECT group_concat(name) FROM (SELECT name FROM sqlite_master ORDER BY name)").split(',');
            await main('GET', '/api.php?action=bootstrap'); const before = tables();
            for (const q of ['qnote_list', 'dplus_notes', 'dplus_shares', 'esp_plants', 'fc_state', 'fc_props', 'fc_journal', 'ro_label_rules', 'ro_sources', 'rt_meta', 'oe_meta', 'pa_list', 'pa_faces',
                'adn_ancien', 'adn_livres&op=ancestors&person_id=1', 'adn_livres&op=cached&person_id=1', 'dna', 'ba_person&id=1', 'cx_item_links', 'cx_count', 'cx_needs_all', 'cx_map', 'cx_hints&tool=place&place_id=1', 'enquetes_plus&op=pistes&state=todo', 'listes_plus&what=sources']) {
                const r = await main('GET', '/api.php?action=' + q); assert.ok(r.status < 500, `${q} : ${r.status} ${r.text.slice(0, 200)}`);
            }
            gate.setSettings({ password: 'facultatif' }); assert.equal((await guest.ask('GET', '/famille.php?action=state')).status, 200); gate.setSettings({ password: 'obligatoire' });
            assert.deepEqual(tables().filter(n => !before.includes(n)), []);
            assert.equal((await mainPost('qnote_save', { body: 'À vérifier à Tulle' })).status, 200); assert.equal(val('SELECT COUNT(*) FROM quick_notes'), '1');
            assert.match((await main('GET', '/api.php?action=qnote_list')).text, /Tulle/);
        });

        await t('🔎 chercher dans les transcriptions marche dès la première transcription ; l’index reste dans la base ; un appareil invité cherche aussi, sans rien y écrire', async () => {
            const index = () => val("SELECT COUNT(*) FROM sqlite_master WHERE name LIKE 'atelier_fts%'"), q = '/api.php?action=atelier_idees&op=search&q=laboureur';
            assert.equal((await main('GET', q)).status, 200); assert.equal(index(), '0');
            php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); act_transcriptions_ensure($pdo); $pdo->exec("INSERT INTO act_transcriptions(title, body, data_json) VALUES('Baptême à Tulle', 'Jean MAZAUD, laboureur', '{}')");`);
            gate.setSettings({ password: 'facultatif' }); const g = await guest.ask('GET', q); gate.setSettings({ password: 'obligatoire' });
            assert.equal(g.status, 200, g.text); assert.equal(g.json().hits.length, 1); assert.equal(index(), '0');
            const r = await main('GET', q); assert.equal(r.status, 200, r.text); assert.equal(r.json().hits.length, 1); assert.notEqual(index(), '0');
        });

        await t('📜 une généalogie faite avec une ancienne version (des transcriptions, sans les tables ajoutées depuis) montre toujours la transcription d’une image', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); act_transcriptions_ensure($pdo); $pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(9077,'Registre de Tulle','image','r9077.jpg')");
                $pdo->exec("INSERT INTO act_transcriptions(id, title, body, data_json, media_id) VALUES(9077, 'Mariage à Tulle', 'Jean MAZAUD', '{}', 9077)"); $pdo->exec('DROP TABLE act_transcription_versions'); $pdo->exec('DROP TABLE act_transcription_deleted');
                $pdo->exec("CREATE TABLE act_transcription_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, act_id INTEGER NOT NULL, label TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', auto INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"); // telle qu'elle était, sans « source »
                $pdo->exec("INSERT INTO act_transcription_versions(act_id, label, body) VALUES(9077, 'avant', 'Jean')");`);
            const v = await main('GET', '/api.php?action=act_transcription_versions&act_id=9077'); assert.equal(v.status, 200, v.text); assert.match(v.text, /"avant"/);
            const r = await main('GET', '/api.php?action=act_transcriptions_media&media_id=9077'); assert.equal(r.status, 200, r.text); assert.equal(r.json().items.length, 1, r.text);
        });

        await t('🏛️ première ouverture du musée : la page demande le musée et la liste en même temps, un seul musée est créé', async () => {
            for (let i = 0; i < 5; i++) {
                val('DELETE FROM museum_rooms WHERE museum_id<>5'); val('DELETE FROM museums WHERE id<>5'); val('UPDATE museums SET imported=1');
                const rs = await Promise.all(['museum', 'museums', 'museum', 'museums'].map(a => main('GET', '/api.php?action=' + a)));
                assert.deepEqual(rs.map(r => r.status), [200, 200, 200, 200]); assert.equal(val('SELECT COUNT(*) FROM museums WHERE imported=0'), '1');
                assert.equal(rs[0].json().museum.rooms.length, 1); assert.equal(rs[2].json().museum.rooms.length, 1);
            }
            val('UPDATE museums SET imported=0');
        });

        await t('une adresse de page suivie d’autre chose (« /api.php/x ») n’existe pas, ni une adresse inventée (« /zzz ») : 404, sur l’ordinateur comme pour un appareil', async () => {
            const odd = ['/api.php/x?action=bootstrap', '/api.php/x.js?action=bootstrap', '/api.php/?action=bootstrap', '/api.php%2Fx?action=bootstrap', '/API.PHP/x?action=bootstrap', '/index.php/x', '/index.php/media/x.jpg', '/telecharger.php/x', '/upload.php/x', '/famille.php/x', '/zzz', '/x/y?action=bootstrap'];
            for (const p of odd) {
                const m = await main('GET', p); assert.equal(m.status, 404, `ordinateur, ${p} → ${m.status}`);
                const g = await guest.ask('GET', p); assert.equal(g.status, 404, `appareil, ${p} → ${g.status}`);
                assert.doesNotMatch(g.text, /MAZAUD|INSTALL_CSRF/, p);
            }
            for (const p of ['/', '/?x=1', '/index.php', '/api.php?action=bootstrap', '/assets/vendor/zstd/LICENSE', '/__health']) { assert.equal((await main('GET', p)).status, 200, `ordinateur, ${p}`); }
            // l'appareil : la généalogie n'a pas de mot de passe (réglage conseillé) → rien ne s'ouvre
            for (const p of ['/', '/index.php', '/api.php?action=bootstrap']) { assert.equal((await guest.ask('GET', p)).status, 423, `appareil, ${p}`); }
        });

        await t('appareil en lecture seule : la méthode HEAD ne permet rien de plus que POST (livre d’or, sortir de la consultation, copies hors de l’ordinateur)', async () => {
            gate.setSettings({ password: 'facultatif' });
            const csrf = csrfOf((await guest.ask('GET', '/')).text); assert.ok(csrf);
            const head = (action, body = {}) => guest.ask('HEAD', '/api.php?action=' + action, { body: { ...body, csrf }, headers: { 'x-csrf-token': csrf } });
            assert.equal((await head('museum_sign', { museum_id: 5, name: 'Marie', message: 'Bonjour' })).status, 423);
            assert.equal(val('SELECT COUNT(*) FROM museum_guestbook'), '0', 'rien dans le livre d’or');
            const usb = path.join(tmp, 'cle'); fs.mkdirSync(usb);
            assert.equal((await mainPost('save_offsite_settings', { dirs: [{ path: usb }] })).status, 200);
            assert.equal((await mainPost('offsite_copy_now', {})).status, 200);
            const mine = fs.readdirSync(usb); assert.equal(mine.length, 1);
            assert.equal((await head('offsite_copy_now')).status, 423);
            assert.deepEqual(fs.readdirSync(usb), mine, 'aucune copie de plus');
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200);
            assert.equal((await head('kiosk_exit', { password: 'secret-1234' })).status, 423);
            assert.equal((await main('GET', '/api.php?action=kiosk_state')).json().on, true, 'l’ordinateur est toujours en consultation');
            assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200);
            assert.equal((await guest.ask('HEAD', '/assets/js/app-i18n.js')).status, 200, 'HEAD sur un fichier de l’app : permis (taille d’un fichier)');
        });

        await t('📱 un téléphone venu par le QR code (/terrain) et accepté en « 👁 lecture seule » arrive dans l’app, pas sur « Introuvable »', async () => {
            const phone = await pair('Téléphone de Pierre', { kind: 'lecture', from: '192.168.1.41' });
            const r = await phone.ask('GET', '/terrain'); assert.equal(r.status, 302, r.text); assert.equal(r.headers.location, '/');
            assert.match((await phone.ask('GET', '/')).text, /INSTALL_CSRF/);
        });

        const cousins = [];
        await t('🌿 quatre membres de la famille envoient en même temps : tout arrive (jamais « erreur » parce que quelqu’un d’autre écrit)', async () => {
            for (let i = 0; i < 4; i++) cousins.push(await member('Cousin ' + (i + 1), 'gerer', '192.168.1.' + (60 + i)));
            const before = +val('SELECT COUNT(*) FROM fc_proposals');
            const p = await Promise.all(Array.from({ length: 24 }, (_, i) => famPost(cousins[i % 4], 'propose', { kind: 'note', person: 1, text: 'Souvenir ' + i })));
            assert.deepEqual(count(p), { 200: 24 }, JSON.stringify(count(p)));
            assert.equal(+val('SELECT COUNT(*) FROM fc_proposals') - before, 24);
            const e = await Promise.all([...Array.from({ length: 24 }, (_, i) => famPost(cousins[i % 4], 'edit', { kind: 'note', person: 3, text: 'Note ' + i })),
                ...Array.from({ length: 8 }, (_, i) => mainPost('add_note', { person_id: 3, title: 'N' + i, body: 'x' }))]);
            assert.deepEqual(count(e), { 200: 32 }, JSON.stringify(count(e)));
        });

        await t('🌿 consultation sur l’ordinateur principal : un compte de la famille ne modifie rien non plus (423)', async () => {
            const name = () => val('SELECT first_name FROM persons WHERE id=1');
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200);
            const n = val('SELECT COUNT(*) FROM fc_proposals');
            assert.equal((await famPost(cousins[0], 'edit', { kind: 'fait', person: 1, field: 'first_name', value: 'Jean-Baptiste' })).status, 423);
            assert.equal((await famPost(cousins[0], 'propose', { kind: 'note', person: 1, text: 'Souvenir' })).status, 423);
            assert.equal(name(), 'Jean'); assert.equal(val('SELECT COUNT(*) FROM fc_proposals'), n);
            assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200);
            assert.equal((await famPost(cousins[0], 'edit', { kind: 'fait', person: 1, field: 'first_name', value: 'Jean-Baptiste' })).status, 200); assert.equal(name(), 'Jean-Baptiste');
        });

        await t('🌿 mot de passe d’un compte : quarante essais en même temps ne donnent pas plus d’essais que cinq, et aucun n’échoue sans être compté', async () => {
            const x = await family(await pair('Autre appareil', { from: '192.168.1.90' }));
            const rs = await Promise.all(Array.from({ length: 40 }, (_, i) => famPost(x, 'login', { login: cousins[1].login, password: 'faux-' + i })));
            const c = count(rs); assert.deepEqual(Object.keys(c).filter(k => !['401', '429'].includes(k)), [], JSON.stringify(c));
            assert.ok((c[401] || 0) <= 5, JSON.stringify(c)); assert.ok(c[429] >= 35, JSON.stringify(c));
        });

        await t('📱 trois téléphones envoient des photos pendant que l’ordinateur enregistre : autant de lignes que de fichiers, aucune photo perdue', async () => {
            const f = path.join(tmp, 'p.jpg');
            const gd = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`if(!function_exists('imagecreatetruecolor'))exit(3); $im=imagecreatetruecolor(2000,1500); for($i=0;$i<2500;$i++){imagefilledellipse($im,rand(0,2000),rand(0,1500),50,50,rand(0,16777215));} imagejpeg($im,$argv[1],85);`, f], { timeout: 60000 });
            if (gd.status === 3) { console.log('  (PHP sans GD : sauté)'); return; }
            const jpg = fs.readFileSync(f), phones = [];
            for (let i = 0; i < 3; i++) { const g = await pair('Téléphone ' + i, { kind: 'terrain', from: '192.168.1.' + (70 + i) }); g.csrf = (await g.ask('GET', '/terrain.php?action=state')).json().csrf; g.batch = crypto.randomBytes(8).toString('hex'); phones.push(g); }
            const deposit = (g, note) => {
                const b = '----lcnda' + crypto.randomBytes(8).toString('hex');
                const body = Buffer.concat([...Object.entries({ batch: g.batch, note, csrf: g.csrf }).map(([k, v]) => Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)),
                    Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="photo"; filename="photo.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`), jpg, Buffer.from(`\r\n--${b}--\r\n`)]);
                return g.ask('POST', '/terrain.php?action=deposit', { body, headers: { 'content-type': 'multipart/form-data; boundary=' + b, origin: origin(), 'x-csrf-token': g.csrf } });
            };
            let done = false;
            const own = (async () => { const o = []; while (!done) { o.push(await mainPost('add_note', { person_id: 3, title: 'P', body: 'x' })); await sleep(30); } return o; })();
            const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => deposit(phones[i % 3], 'Tombe ' + i))); done = true;
            assert.deepEqual(count(rs), { 200: 12 }, JSON.stringify(count(rs)) + ' ' + (rs.find(r => r.status !== 200) || {}).text);
            assert.deepEqual(Object.keys(count(await own)), ['200']);
            assert.equal(val('SELECT COUNT(*) FROM phone_inbox'), '12');
            assert.equal(fs.readdirSync(path.join(dataDir, 'a-trier')).filter(n => /^[a-f0-9]{32}\.jpg$/.test(n)).length, 12);
        });

        /** pendant que la demande « action » attend (un site, un programme), une note s'enregistre tout de suite */
        const meanwhile = async (action, body, begun, release) => {
            let ended = false; const waiting = mainPost(action, body).catch(() => null).then(r => { ended = true; return r; });
            for (let i = 0; i < 400 && !begun() && !ended; i++) await sleep(50);
            assert.ok(begun() && !ended, action + ' : la demande est en attente');
            const save = mainPost('add_note', { person_id: 3, title: 'Pendant ' + action, body: 'x' }).catch(e => ({ status: 0, text: String(e) }));
            const r = await Promise.race([save, waiting.then(() => 'la demande a fini avant'), sleep(6000).then(() => 'toujours en attente')]);
            const still = !ended; release(); const [, end] = await Promise.all([save, waiting]);
            assert.equal(r.status, 200, `${action} : ${r.text || r}`); assert.ok(still, action); return end;
        };
        await t('🌐 pendant qu’un site met longtemps à répondre, une fiche s’enregistre tout de suite dans l’autre fenêtre', async () => {
            for (const [action, body] of [['lieux_online', { q: 'Tulle' }], ['artist_fetch_image', { url: 'https://upload.wikimedia.org/x.jpg', person_id: 1, title: 'x' }], ['addr_ban_download', { dept: '19' }], ['ou_chercher_openarch', { id: 3 }]]) {
                slow.hold = true; slow.got = 0; await meanwhile(action, body, () => slow.got, () => slow.release());
            }
        });

        await t('✍️ pendant qu’un programme lit une écriture manuscrite, une fiche s’enregistre tout de suite dans l’autre fenêtre', async () => {
            if (process.platform === 'win32') { console.log('  (Windows : sauté)'); return; }
            const bin = path.join(dataDir, 'htr/venv/bin'), on = path.join(tmp, 'lecture'), end = path.join(tmp, 'lecture-finie');
            fs.mkdirSync(bin, { recursive: true }); fs.mkdirSync(path.join(dataDir, 'htr/models'), { recursive: true });
            fs.writeFileSync(path.join(dataDir, 'htr/models/mccatmus-fr-en.mlmodel'), Buffer.alloc(2000, 'x'));
            fs.writeFileSync(path.join(bin, 'python3'), `#!/bin/sh\n: > '${on}'\ni=0; while [ ! -f '${end}' ] && [ $i -lt 400 ]; do sleep 0.1; i=$((i+1)); done\necho '{"text":"Jean MAZAUD"}'\n`, { mode: 0o755 }); // un faux lecteur, qui rend son texte quand on le lui dit
            fs.writeFileSync(path.join(mediaDir, 'acte.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
            val("INSERT INTO media(id,media_type,filename,title) VALUES(900,'image','acte.png','Acte')");
            const r = await meanwhile('htr_recognize', { media_id: 900 }, () => fs.existsSync(on), () => fs.writeFileSync(end, ''));
            assert.equal(r.status, 200, r.text); assert.match(r.text, /Jean MAZAUD/);
        });

        await t('🔁 un autre programme écrit sans arrêt dans la même base : chaque enregistrement attend son tour au lieu d’échouer', async () => {
            const stop = path.join(tmp, 'assez');
            const other = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`$p = new PDO('sqlite:' . $argv[1]); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $p->exec('PRAGMA busy_timeout=2000'); for ($i = 0; $i < 60000 && !is_file($argv[2]); $i++) { try { $p->exec('PRAGMA application_id=' . ($i % 2)); } catch (Throwable $e) {} usleep(2000); clearstatcache(); }`, path.join(dataDir, 'genealogy.sqlite'), stop], { stdio: 'ignore' });
            const gone = new Promise(r => other.on('exit', r));
            try {
                const rs = []; for (let i = 0; i < 15; i++) rs.push(await mainPost('suivi_plus2_write', { op: 'hatch_save', species: 'poule', start: '2026-12-0' + (1 + i % 9), eggs: 12, title: 'Couvée ' + i }));
                assert.deepEqual(count(rs), { 200: 15 }, (rs.find(r => r.status !== 200) || {}).text);
            } finally { fs.writeFileSync(stop, ''); await gone; }
        });

        await t('🔁 pendant qu’un autre programme garde la base, un fichier envoyé (lot, retouche, musée, document d’un lieu) attend son tour aussi', async () => {
            const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); fs.writeFileSync(path.join(mediaDir, 'envoi.png'), png);
            val("INSERT INTO media(id,media_type,filename,title) VALUES(910,'image','envoi.png','Photo')"); val("INSERT INTO places(id,name,country) VALUES(910,'Tulle','France')");
            val("INSERT INTO museum_rooms(id,museum_id,name) VALUES(910,5,'Salle')"); val("INSERT INTO museum_items(id,room_id,title) VALUES(910,910,'Œuvre')");
            const token = (await mainPost('lot_begin', { count: 5, name: 'Essai' })).json().result.token;
            const send = (action, fields) => {
                const b = 'essai' + crypto.randomBytes(8).toString('hex'), part = (h, v) => Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; ${h}\r\n\r\n`), Buffer.from(v), Buffer.from('\r\n')]);
                const body = Buffer.concat([...Object.entries({ ...fields, csrf: mainCsrf }).map(([k, v]) => part(`name="${k}"`, String(v))), part('name="file"; filename="photo.png"\r\nContent-Type: image/png', png), Buffer.from(`--${b}--\r\n`)]);
                return main('POST', '/api.php?action=' + action, { body, headers: { origin: server.origin, 'x-csrf-token': mainCsrf, 'content-type': 'multipart/form-data; boundary=' + b } });
            };
            const doc = o => ({ data: JSON.stringify({ place_id: '910', fields: { title: 'Monument', text: 'Morts pour la France' }, ...o }) });
            const calls = { lot_item: { token, mode: 'version', media_id: 910, name: 'photo.png' }, retouch_media: { media_id: 910, mode: 'version', show: 1 }, museum_upload: { target: 'item_image', id: 910 }, so6_import: doc({ kind: 'document' }), so7_import: doc({ kind: 'monument', site: 'monumentsmorts' }) };
            const stop = path.join(tmp, 'assez-2'); // garde le verrou d'écriture 25 ms, le rend 10 ms, et recommence
            const other = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`$p = new PDO('sqlite:' . $argv[1]); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $p->exec('PRAGMA busy_timeout=2000'); for ($i = 0; $i < 6000 && !is_file($argv[2]); $i++) { try { $p->exec('BEGIN IMMEDIATE'); $p->exec('PRAGMA application_id=' . ($i % 2)); usleep(25000); $p->exec('COMMIT'); } catch (Throwable $e) {} usleep(10000); clearstatcache(); }`, path.join(dataDir, 'genealogy.sqlite'), stop], { stdio: 'ignore' });
            const gone = new Promise(r => other.on('exit', r)), bad = {};
            try { for (const [a, f] of Object.entries(calls)) for (let i = 0; i < 5; i++) { const r = await send(a, f); if (r.status !== 200) (bad[a] = bad[a] || []).push(r.status + ' ' + r.text.slice(0, 120)); } } finally { fs.writeFileSync(stop, ''); await gone; }
            assert.deepEqual(bad, {});
        });

        await t('🔎 une recherche en ligne attend le site, une fiche s’enregistre pendant ce temps : la réponse du site est gardée quand même', async () => {
            const site = path.join(tmp, 'site'), log = path.join(site, 'calls.log'), pipe = () => { fs.rmSync(log, { force: true }); return spawnSync('mkfifo', [log]).status === 0; }; // l'appel au « site » attend tant que personne ne lit ce tuyau
            fs.mkdirSync(site); if (process.platform === 'win32' || !pipe()) { console.log('  (pas de tuyau nommé ici : sauté)'); return; }
            fs.rmSync(log); fs.writeFileSync(path.join(site, 'authors.json'), '{"results":{"bindings":[]}}'); fs.writeFileSync(path.join(site, 'show-abc-2.json'), '{}');
            php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/pistes_auto.php'; require_once 'lib/ou_chercher_openarch.php'; pst_schema($pdo); ouc_oa_schema($pdo);
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(920,'Louis','MAZAUD','male','deceased')");
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) SELECT 'person',920,id,'1790',1790 FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1");
$pdo->exec("INSERT INTO pistes(person_id,src,rec_key,score) VALUES(920,'oa','abc:1',60)");
$q = ['archive' => 'abc', 'identifier' => '1', 'lang' => 'fr']; ksort($q); $pdo->prepare('INSERT INTO ouc_oa_cache(qkey,body,fetched_at) VALUES(?,?,?)')->execute(['records/show.json?' . http_build_query($q), '{}', time()]);`);
            Object.assign(process.env, { GENEALOGY_TEST: '1', LCNDA_TEST_BNF_DIR: site, LCNDA_TEST_OPENARCH_DIR: site });
            const other = new PhpServer({ phpPath, appRoot: root, pool: 2, dataDir, mediaDir, sessionDir: path.join(tmp, 'sess-2'), logFile: path.join(tmp, 'php-2.log') });
            try {
                fs.mkdirSync(path.join(tmp, 'sess-2')); await other.start(); const j = jar();
                const ask = async (method, p, o = {}) => { const r = await raw(other.port, method, p, { ...o, headers: { host: `127.0.0.1:${other.port}`, 'x-carnet-secret': other.secret, cookie: j.header(), ...(o.headers || {}) } }); j.take(r); return r; };
                const token = csrfOf((await ask('GET', '/')).text);
                const bnf = () => ask('GET', '/api.php?action=adn_livres&person_id=920&fresh=1');
                const step = async () => { const id = +php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/pistes_auto.php'; $pdo->exec("DELETE FROM ouc_oa_cache WHERE qkey LIKE '%identifier=2%'"); echo pst_job_new($pdo, 'pistes', 'x', ['scope' => 'all', 'ids' => [920], 'pos' => 0, 'sources' => ['oa'], 'sub' => ['pid' => 920, 'phase' => 'oa_show', 'todo' => [['abc:1', 60], ['abc:2', 60]]], 'counts' => ['done' => 0, 'found' => 0, 'private' => 0, 'net' => 0, 'cached' => 0, 'errors' => 0]])['id'];`);
                    return () => ask('POST', '/api.php?action=pistes_step', { body: { id, csrf: token }, headers: { origin: other.origin, 'x-csrf-token': token } }); };
                assert.equal((await bnf()).status, 200); // la première réponse est gardée ; ensuite « 🔄 redemander »
                for (const [name, make] of [['BnF', async () => bnf], ['pistes', step], ['BnF', async () => bnf], ['pistes', step]]) {
                    const go = await make(); assert.ok(pipe()); let ended = false; const r = go().then(x => { ended = true; return x; }); await sleep(name === 'BnF' ? 700 : 1500);
                    const wait = !ended, note = await mainPost('add_note', { person_id: 3, title: 'Pendant ' + name, body: 'x' });
                    const fd = fs.openSync(log, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK), x = await r; fs.closeSync(fd); // le « site » répond
                    assert.ok(wait, `${name} : la demande attendait le site (${x.status} ${x.text.slice(0, 200)})`); assert.equal(note.status, 200, note.text); assert.equal(x.status, 200, `${name} : ${x.text.slice(0, 200)}`);
                    if (name === 'pistes') assert.equal(val("SELECT COUNT(*) FROM ouc_oa_cache WHERE qkey LIKE '%identifier=2%'"), '1', 'la réponse d’Open Archives est gardée');
                }
                // la base refuse pour de bon (une table disparue) : une phrase, jamais le message brut de la base
                const go = await step(); assert.ok(pipe()); const r = go(); await sleep(1500); val('DROP TABLE lcnda_bg_jobs');
                const fd = fs.openSync(log, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK), x = await r; fs.closeSync(fd);
                assert.ok(x.status >= 400, x.text); assert.doesNotMatch(x.text, /SQLSTATE|bg_jobs/); assert.match(x.json().error, /erreur de la base/);
            } finally { for (const k of ['GENEALOGY_TEST', 'LCNDA_TEST_BNF_DIR', 'LCNDA_TEST_OPENARCH_DIR']) delete process.env[k]; await other.stop(); }
        });

        await t('👀 un appareil ou la consultation regarde : un mur résolu reste à annoncer à l’ordinateur, l’avancement d’un recueil n’est pas noté à sa place, la corbeille n’est pas vidée', async () => {
            val('INSERT INTO families(id,partner1_id,partner2_id) VALUES(50,1,2)'); val('INSERT INTO family_children(family_id,child_id) VALUES(50,3)'); // les deux parents de Pierre sont connus
            assert.equal((await mainPost('mur_save', { person_id: 3, note: 'à chercher' })).status, 200);
            const rec = await mainPost('save_recueil', { title: 'Registre de Tulle' }); assert.equal(rec.status, 200, rec.text); const rid = +val('SELECT MAX(id) FROM recueils');
            val(`INSERT INTO recueil_pages(recueil_id,position,transcription) VALUES(${rid},1,'Jean MAZAUD')`);
            php(`require 'lib/bootstrap.php'; require_once 'lib/diagrams.php'; require_once 'lib/telephone_wifi.php'; $pdo = db(); diagrams_ensure($pdo); tw_schema($pdo); $pdo->exec("INSERT INTO diagrams(id,name,kind,deleted_at) VALUES(960,'Ancien arbre','tree',datetime('now','-40 days'))");
$pdo->exec("INSERT INTO phone_inbox(id,file,status,deleted_ts) VALUES(960,'vieille.jpg','deleted'," . (time() - 40 * 86400) . ")"); echo 'ok';`);
            // à la corbeille depuis plus de 30 jours (un diagramme, une photo du téléphone) : seul l’ordinateur les efface pour de bon
            const old = () => val('SELECT (SELECT COUNT(*) FROM diagrams WHERE id=960) || (SELECT COUNT(*) FROM phone_inbox WHERE id=960)');
            const wall = () => val('SELECT status FROM brick_walls WHERE person_id=3'), points = () => +val(`SELECT COUNT(*) FROM recueil_progress WHERE recueil_id=${rid}`);
            val('DELETE FROM recueil_progress'); assert.equal(wall(), 'open');
            const look = async (who, ask) => {
                const m = await ask('GET', '/api.php?action=murs_de_brique'), r = await ask('GET', '/api.php?action=recueil&id=' + rid);
                assert.equal(m.status, 200, who + ' : ' + m.text); assert.equal(r.status, 200, who + ' : ' + r.text);
                assert.equal(wall(), 'open', who + ' : le mur'); assert.deepEqual(m.json().newly_solved, [], who); assert.equal(points(), 0, who + ' : l’avancement');
                assert.equal((await ask('GET', '/api.php?action=diagrams')).status, 200, who); assert.equal((await ask('GET', '/api.php?action=inbox_list&view=deleted')).status, who === 'appareil' ? 423 : 200, who);
                assert.equal(old(), '11', who + ' : la corbeille des diagrammes, celle des photos du téléphone');
            };
            gate.setSettings({ password: 'facultatif' }); await look('appareil', guest.ask); gate.setSettings({ password: 'obligatoire' });
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200); await look('consultation', main);
            assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200);
            assert.match(JSON.stringify((await main('GET', '/api.php?action=murs_de_brique')).json().newly_solved), /DURAND|Pierre/); assert.equal(wall(), 'solved');
            assert.equal((await main('GET', '/api.php?action=recueil&id=' + rid)).status, 200); assert.equal(points(), 1);
            assert.equal((await main('GET', '/api.php?action=diagrams')).status, 200); assert.equal((await main('GET', '/api.php?action=inbox_list&view=deleted')).status, 200); assert.equal(old(), '00');
        });

        await t('🖧 un appareil invité ne lit pas les réglages de l’ordinateur (copies, dossiers, publication, conversations avec l’assistant) et ne voit aucun dossier du disque', async () => {
            const priv = path.join(tmp, 'Papiers'), id = 'a'.repeat(16), conv = path.join(dataDir, 'assistant-ia/conversations'); fs.mkdirSync(priv); fs.mkdirSync(conv, { recursive: true });
            fs.writeFileSync(path.join(conv, id + '.json'), JSON.stringify({ id, kind: 'chat', title: 'Qui est Marie LACOMBE ?', person_id: 2, turns: [], updated: '2026-12-01', proposals: [], seen: { p: [], s: [] } }));
            const chat = ['aia_convs', 'aia_conv&id=' + id, 'aia_log'];
            const own = ['backup_sqlite_status', 'backup_sqlite_status&dir=' + encodeURIComponent(priv), 'autobackup_status', 'offsite_status', 'scan_inbox_status', 'sd_status', 'sync_status', 'website_publish_state&id=1', ...chat];
            for (const a of own) { const r = await main('GET', '/api.php?action=' + a); assert.equal(r.status, 200, `ordinateur, ${a} : ${r.text.slice(0, 200)}`); }
            const seen = d => [d, d.replace(/\\/g, '/')].map(x => JSON.stringify(x).slice(1, -1)), has = (text, d) => seen(d).some(x => text.includes(x) || text.includes(x.replace(/\//g, '\\/')));
            gate.setSettings({ password: 'facultatif' });
            for (const a of own) assert.equal((await guest.ask('GET', '/api.php?action=' + a)).status, 423, 'appareil, ' + a);
            for (const a of ['ba_status', 'hist_status', 'meteo_status']) { // les données installées : l’état se lit, pas le dossier
                assert.ok(has((await main('GET', '/api.php?action=' + a)).text, dataDir), 'ordinateur, ' + a);
                const g = await guest.ask('GET', '/api.php?action=' + a); assert.equal(g.status, 200, a); g.json(); assert.ok(!has(g.text, dataDir) && !has(g.text, root), `appareil, ${a} : ${g.text.slice(0, 200)}`);
            }
            for (const a of ['frontieres_status', 'frontieres_remote']) { // les fichiers livrés avec l’app (adresse « file:// »)
                assert.ok(has((await main('GET', '/api.php?action=' + a)).text, root), 'ordinateur, ' + a);
                const g = await guest.ask('GET', '/api.php?action=' + a); assert.equal(g.status, 200, a); g.json(); assert.ok(!has(g.text, root), `appareil, ${a} : ${g.text.slice(0, 300)}`);
            }
            gate.setSettings({ password: 'obligatoire' });
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200);
            for (const a of chat) { const r = await main('GET', '/api.php?action=' + a); assert.equal(r.status, 422, 'consultation, ' + a); assert.doesNotMatch(r.text, /LACOMBE/); }
            assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200);
        });

        await t('🔒 consultation et appareils invités : la fenêtre « Visibilité » ne donne ni le titre ni l’existence d’un élément confidentiel ou masqué', async () => {
            php(`require 'lib/bootstrap.php'; require_once 'lib/albums.php'; $pdo = db(); albums_install($pdo);
$pdo->exec("INSERT INTO notes(id,entity_type,entity_id,title,body) VALUES(950,'person',3,'','Secret de la ferme'),(951,'person',3,'Note ouverte','')");
$pdo->exec("INSERT INTO media(id,title,filename,media_type) VALUES(950,'Secret de la lettre','lettre-950.jpg','image'),(951,'Photo ouverte','photo-951.jpg','image'),(952,'Secret de la photo','photo-952.jpg','image')");
$pdo->exec("INSERT INTO places(id,name) VALUES(950,'Secret du lieu')"); $pdo->exec("INSERT INTO sources(id,title) VALUES(950,'Secret du notaire')");
$pdo->exec("INSERT INTO investigations(id,person_id,title) VALUES(950,3,'Secret de l’enquête')"); $pdo->exec("INSERT INTO photo_albums(id,title) VALUES(950,'Secret de l’album'),(951,'Album ouvert')"); echo 'ok';`);
            const closed = [['note', 950], ['media', 950], ['place', 950], ['source', 950], ['investigation', 950], ['album', 950]], open = [['note', 951, 'Note ouverte'], ['media', 951, 'Photo ouverte'], ['album', 951, 'Album ouvert'], ['person', 3, 'Pierre DURAND']];
            for (const [kind, id] of closed) { const r = await mainPost('vis_set', { kind, id, confidential: 1 }); assert.equal(r.status, 200, r.text.slice(0, 200)); }
            { const r = await mainPost('vis_set', { kind: 'media', id: 952, masked: 1, reason: 'Secret de famille' }); assert.equal(r.status, 200, r.text.slice(0, 200)); }
            const look = async (who, ask) => {
                for (const [kind, id] of [...closed, ['media', 952]]) { const r = await ask('GET', `/api.php?action=vis_get&kind=${kind}&id=${id}`); assert.equal(r.status, 422, `${who}, ${kind} : ${r.text.slice(0, 200)}`); assert.doesNotMatch(r.text, /Secret/); }
                for (const [kind, id, title] of open) { const r = await ask('GET', `/api.php?action=vis_get&kind=${kind}&id=${id}`); assert.equal(r.status, 200, `${who}, ${kind} : ${r.text.slice(0, 200)}`); assert.equal(r.json().title, title); }
                const n = (await ask('GET', '/api.php?action=vis_export_summary')).json(); assert.deepEqual([n.total, n.masked, n.by], [0, 0, {}], who + ' : ni leur nombre');
            };
            for (const [kind, id] of closed) assert.match((await main('GET', `/api.php?action=vis_get&kind=${kind}&id=${id}`)).text, /Secret/, 'moi, ' + kind);
            { const n = (await main('GET', '/api.php?action=vis_export_summary')).json(); assert.equal(n.total, closed.length); assert.equal(n.masked, 1); }
            gate.setSettings({ password: 'facultatif' }); await look('appareil', guest.ask); gate.setSettings({ password: 'obligatoire' });
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200);
            try { await look('consultation', main); } finally { assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200); }
        });

        await t('🙈 vivants cachés aux invités : le contrôle calculé pour l’ordinateur ne leur donne pas les noms, et le leur ne remplace pas celui de l’ordinateur', async () => {
            // deux fiches vivantes du même nom, sans aucun événement : rien d’autre que le nom ne les distingue
            val("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(60,'Zoé','VALOMBRE','female','living'),(61,'Zoé','VALOMBRE','female','living')");
            val('INSERT INTO families(id,partner1_id,partner2_id) VALUES(60,1,60),(61,1,61)'); val('INSERT INTO family_children(family_id,child_id) VALUES(60,3),(61,3)');
            assert.equal((await mainPost('vis_guests', { hide: 1 })).status, 200); gate.setSettings({ password: 'facultatif' });
            const names = async ask => { const r = await ask('GET', '/api.php?action=controle'); assert.equal(r.status, 200, r.text); return /VALOMBRE/.test(r.text); };
            for (const first of ['ordinateur', 'appareil']) {
                fs.rmSync(path.join(dataDir, 'cache'), { recursive: true, force: true });
                if (first === 'appareil') assert.equal(await names(guest.ask), false);
                assert.equal(await names(main), true, first + ' d’abord : l’ordinateur voit les noms'); assert.equal(await names(guest.ask), false, first + ' d’abord : l’appareil ne les voit pas');
            }
            assert.equal((await mainPost('vis_guests', { hide: 0 })).status, 200); gate.setSettings({ password: 'obligatoire' });
        });

        await t('🔒 un décès confidentiel : le diagramme des époques s’ouvre aussi sur un appareil et en consultation, sans lui', async () => {
            php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); $t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(70,'Achille','DURAND','male','deceased'),(71,'Bastien','DURAND','male','deceased')");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,sort_date,year,is_private) VALUES('person',?,?,?,?,?,?)");
foreach ([[70, 'BIRT', 1800, 0], [70, 'DEAT', 1860, 0], [71, 'BIRT', 1810, 0], [71, 'DEAT', 1870, 1]] as [$p, $g, $y, $priv]) { $ev->execute([$p, $t($g), "$y-05-10", "$y-05-10", $y, $priv]); }`);
            const who = async (ask, label) => { const r = await ask('GET', '/api.php?action=diagram_epoques&what=ages_death'); assert.equal(r.status, 200, label + ' : ' + r.text); return r.json().rows.map(x => x.pid); };
            assert.deepEqual(await who(main, 'ordinateur'), [70]);
            gate.setSettings({ password: 'facultatif' }); assert.deepEqual(await who(guest.ask, 'appareil'), [70]); gate.setSettings({ password: 'obligatoire' });
            assert.equal((await mainPost('kiosk_enter', { password: 'secret-1234' })).status, 200);
            try { assert.deepEqual(await who(main, 'consultation'), [70]); } finally { assert.equal((await mainPost('kiosk_exit', { password: 'secret-1234' })).status, 200); }
            // les deux masques posés dans l'autre ordre, puis une deuxième fois : jamais un événement confidentiel de retour, ni sa source
            const n = php(String.raw`require_once 'lib/bootstrap.php'; require_once 'lib/heritage_tools.php'; require_once 'lib/visibilite.php'; $pdo = db();
$pdo->exec("INSERT INTO sources(id,title) VALUES(70,'Acte de décès')"); $pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id) SELECT 70,'event',id FROM events WHERE is_private=1");
$n = fn() => implode('/', $pdo->query('SELECT (SELECT COUNT(*) FROM events WHERE is_private=1), (SELECT COUNT(*) FROM sources WHERE id=70), (SELECT COUNT(*) FROM events WHERE person_id=70)')->fetch(PDO::FETCH_NUM));
echo $n(), ' '; vis_ensure($pdo); var_export(vis_shadow($pdo, true, true)); foreach ([1, 2] as $_) { echo ' '; var_export(private_events_shadow($pdo)); echo ' ', $n(); }`);
            assert.equal(n.trim(), '1/1/2 true true 0/0/2 true 0/0/2');
        });

        await t('💾 disque plein pendant un enregistrement : c’est bien « disque plein » qui est dit, même quand SQLite et PHP ont déjà tout annulé', () => {
            const out = php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); $pdo->exec('PRAGMA max_page_count=1'); $pdo->beginTransaction();
                try { $pdo->exec('CREATE TABLE zz_plein(x)'); $pdo->exec('INSERT INTO zz_plein VALUES(zeroblob(4000000))'); echo 'écrit'; }
                catch (Throwable $e) { $pdo->rollBack(); $pdo->rollBack(); echo $e->getMessage(); } // deux fois : au premier appel, PHP 8.5 est déjà dans l'état où PHP 8.3 n'arrive qu'au deuxième
                echo ' / ', $pdo->beginTransaction() && $pdo->commit() ? 'la suite marche' : 'bloqué';`);
            assert.match(out, /disk is full \/ la suite marche/);
        });

        await t('💾 disque plein : tourner une photo ne l’abîme pas ; une photo d’un colis ou un modèle d’écriture coupé en route n’est pas gardé', async () => {
            if (process.platform === 'win32') return;
            const d = path.join(tmp, 'plein'); for (const x of ['d', 'm']) fs.mkdirSync(path.join(d, x), { recursive: true });
            const head = String.raw`chdir($argv[1]); require 'lib/paths.php'; if ($argv[3] === 'mk') { $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null; }
require 'lib/bootstrap.php'; require_once 'lib/telephone_wifi.php'; require_once 'lib/colis.php'; require_once 'lib/htr_net.php'; $pdo = db(); $d = $argv[2]; $tel = tw_dir() . '/' . str_repeat('a', 32) . '.jpg';`;
            const mk = head + String.raw`if (!function_exists('imagecreatetruecolor') || !class_exists('ZipArchive')) { exit(3); }
$i = imagecreatetruecolor(900, 700); mt_srand(3); for ($k = 0; $k < 60000; $k++) { imagesetpixel($i, mt_rand(0, 899), mt_rand(0, 699), mt_rand(0, 16777215)); } imagejpeg($i, MEDIA_DIR . '/p.jpg', 60); copy(MEDIA_DIR . '/p.jpg', $tel);
$pdo->exec("INSERT INTO media(id,title,media_type,filename,thumbnail) VALUES(1,'Mariage','image','p.jpg','p.jpg')"); tw_schema($pdo); $pdo->prepare("INSERT INTO phone_inbox(id,created_ts,file,ext,status) VALUES(1,1,?,'jpg','box')")->execute([basename($tel)]);
$b = "\xFF\xD8\xFF" . str_repeat('photo ', 200000); $z = new ZipArchive; $z->open("$d/part.zip", ZipArchive::CREATE); $z->addFromString('f/m1.jpg', $b); $z->close(); file_put_contents("$d/sha", hash('sha256', $b));`;
            const run = head + String.raw`require 'tests/api_functions.php'; $o = []; $fake = !function_exists('http_get_last_response_headers'); $sha = file_get_contents("$d/sha");
$see = function (string $p, callable $do) { $h = sha1_file($p); $e = ''; try { $do(); } catch (Throwable $x) { $e = $x->getMessage(); } clearstatcache(); return [sha1_file($p) === $h ? 'intacte' : (received_file_cut($p, 'image/jpeg') ? 'abîmée' : 'tournée ' . implode('×', array_slice(getimagesize($p), 0, 2))), $e]; };
$o['photo'] = $see(MEDIA_DIR . '/p.jpg', fn() => rotate_media_image($pdo, ['media_id' => 1, 'direction' => 'right'])); $o['téléphone'] = $see($tel, fn() => tw_rotate($pdo, 1, 'right'));
$parts = ['parts' => [1 => "$d/part.zip", 2 => "$d/part.zip"]]; $rest = function (callable $do) use ($sha) { try { $n = $do(); $r = hash_file('sha256', MEDIA_DIR . '/' . $n) === $sha ? 'bonne' : 'coupée'; } catch (ColisRefuse $x) { $r = $x->getMessage(); } $l = array_values(array_diff(scandir(MEDIA_DIR), ['.', '..', 'p.jpg'])); foreach ($l as $f) { unlink(MEDIA_DIR . '/' . $f); } return [$r, count($l)]; };
$o['colis'] = $rest(fn() => colis_extract($parts, [[1, 'f/m1.jpg']], 'jpg', $sha, '')); $o['part absente'] = $rest(fn() => colis_extract($parts, [[1, 'f/m1.jpg'], [2, 'f/m2.jpg']], 'jpg', $sha, ''))[1];
if ($fake) { function http_get_last_response_headers() { return ['HTTP/1.1 200 OK', 'Content-Length: 1200000']; } final class FauxHttps { public $context; private $at = 0; function stream_open($p, $m, $q, &$r) { return true; } function stream_read($n) { $s = str_repeat('m', min($n, 1200000 - $this->at)); $this->at += strlen($s); return $s; }
    function stream_eof() { return $this->at >= 1200000; } function stream_stat() { return []; } function stream_close() {} function stream_set_option($a, $b, $c) { return false; } } stream_wrapper_unregister('https'); stream_wrapper_register('https', 'FauxHttps');
    try { $r = htr_http_get('https://zenodo.org/m.mlmodel', "$d/m.bin"); $e = $r['sha256'] === hash_file('sha256', "$d/m.bin") ? 'bon' : 'coupé'; } catch (RuntimeException $x) { $e = $x->getMessage(); } $o['modèle'] = [$e, is_file("$d/m.bin")]; } else { $o['modèle'] = null; }
echo json_encode($o, JSON_UNESCAPED_UNICODE);`;
            // « ulimit -f » : aucun fichier ne peut dépasser 240 Ko (comme un disque plein au milieu de l'écriture)
            const sh = (limit, code, step = '') => spawnSync('/bin/sh', ['-c', `trap '' XFSZ; ${limit} exec "$0" "$@"`, phpPath, ...phpRuntimeArgs(phpPath), '-d', 'display_errors=0', '-r', code, root, d, step], { cwd: root, encoding: 'utf8', timeout: 120000, env: { ...process.env, GENEALOGY_DATA_DIR: path.join(d, 'd'), GENEALOGY_MEDIA_DIR: path.join(d, 'm') } });
            const made = sh('', mk, 'mk'); if (made.status === 3) { console.log('  (PHP sans GD ou sans ZIP : sauté)'); return; } assert.equal(made.status, 0, made.stderr + made.stdout);
            const go = limit => { const r = sh(limit, run); try { return JSON.parse(r.stdout); } catch { throw new Error(r.stdout + r.stderr); } }, full = 'Pas assez de place sur le disque.';
            const a = go('ulimit -f 480;'); if (a['modèle']) assert.deepEqual(a['modèle'], [full, false]);
            assert.deepEqual([a.photo, a['téléphone'], a.colis, a['part absente']], [['intacte', 'Impossible d’enregistrer l’image tournée.'], ['intacte', 'Impossible de tourner la photo.'], [full, 0], 0]);
            const b = go(''); if (b['modèle']) assert.deepEqual(b['modèle'], ['bon', true]);
            assert.deepEqual([b.photo, b['téléphone'], b.colis, b['part absente']], [['tournée 700×900', ''], ['tournée 700×900', ''], ['bonne', 1], 0]);
        });

        await t('🌐 les phrases d’erreur générales du serveur (base occupée, disque plein, fichier abîmé…) ont leur traduction', () => {
            const api = fs.readFileSync(path.join(root, 'api.php'), 'utf8'), from = api.indexOf('function readable_error_message('), body = api.slice(from, api.indexOf('\n}', from));
            const said = [...body.matchAll(/return '((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")); assert.ok(said.length >= 14, String(said.length));
            const src = path.join(root, 'assets/i18n/src'), known = new Set(fs.readdirSync(src).filter(f => f.endsWith('.tsv')).flatMap(f => fs.readFileSync(path.join(src, f), 'utf8').split('\n')).filter(l => l.includes(' ¦ ')).map(l => l.split(' ¦ ')[0].trim()));
            assert.deepEqual(said.filter(x => !known.has(x)), []);
        });
        await t('⬇ l’archive d’installation (telecharger.php) part sans les réglages gardés par l’utilisateur', () => {
            const copy = path.join(tmp, 'app-source'); fs.mkdirSync(path.join(copy, 'data'), { recursive: true });
            for (const n of ['lib', 'config', 'telecharger.php']) fs.cpSync(path.join(root, n), path.join(copy, n), { recursive: true });
            fs.copyFileSync(path.join(root, 'data/schema.sql'), path.join(copy, 'data/schema.sql'));
            fs.writeFileSync(path.join(copy, 'config/site-defaults.json'), JSON.stringify({ 'genealogie-tile-wms': 'https://exemple.invalid/wms?cle=CLE-PRIVEE' }));
            const env = { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp }; for (const k of Object.keys(env)) if (k.startsWith('GENEALOGY_')) delete env[k]; // l'app lancée depuis son dossier (MAMP…)
            const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), 'telecharger.php'], { cwd: copy, env, timeout: 120000, maxBuffer: 256 * 1048576 });
            assert.equal(r.stdout.subarray(0, 2).toString(), 'PK', String(r.stderr).slice(0, 300)); const names = r.stdout.toString('latin1');
            assert.ok(names.includes('LCNDA/config/htr-models.json') && names.includes('LCNDA/data/schema.sql')); assert.ok(!names.includes('site-defaults.json'), 'les réglages de l’utilisateur sont dans l’archive');
        });
        await t('🗂 des généalogies créées au même moment restent toutes dans la liste ; un repère sans sorte est un « lieu »', async () => {
            const names = [];
            for (let k = 1; k <= 4; k++) {
                const tour = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'].map(n => `Essai ${k} ${n}`); names.push(...tour);
                for (const r of await Promise.all(tour.map(name => mainPost('genealogy_create', { name })))) assert.equal(r.status, 200, r.text);
            }
            const list = (await main('GET', '/api.php?action=genealogies')).json().genealogies.map(g => g.name);
            assert.deepEqual(names.filter(n => !list.includes(n)), [], 'absentes de la liste');
            const lm = await mainPost('ep_write', { op: 'landmark_save', label: 'Clocher de VALOMBRE' }); assert.equal(lm.status, 200, lm.text);
            assert.equal(val(`SELECT kind FROM photo_landmarks WHERE id=${lm.json().id}`), 'lieu');
        });

        await t('aucune erreur « base occupée » dans le journal du serveur', async () => { assert.equal((log().match(/database is locked/g) || []).length, 0); });
    } finally {
        try { await gate.close('fin'); } catch { /* déjà fermée */ }
        await server.stop(); slow.release(); proxy.close();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `${failed} échec(s)` : 'test-audit-1 : tout est bon');
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
