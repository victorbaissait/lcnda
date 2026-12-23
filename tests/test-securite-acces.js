'use strict';
/**
 * 🛡 Tour de sécurité « accès » : connexion, séances, surface réseau, Electron.
 *     node tests/test-securite-acces.js
 * Vérifie, sans navigateur :
 *  - Electron : chaque fenêtre isolée (contextIsolation, sans Node, sandbox), pas de <webview>, shell.openExternal seulement pour
 *    http(s) / mailto, « 📁 Ouvrir ce dossier » refuse une application macOS (.app : un dossier que openPath lancerait) ;
 *  - le journal de PHP (logs/php.log) ne garde ni les paramètres des adresses (nom cherché, jeton) ni le nom des médias ;
 *  - en-têtes : cookie de séance HttpOnly + SameSite=Strict, nosniff, X-Frame-Options / frame-ancestors, aucune réponse CORS ouverte ;
 *  - nom d'hôte étranger (« DNS rebinding ») et origine étrangère refusés ; écriture sans jeton CSRF refusée (419) ;
 *  - TOUTES les actions connues (api.php, lib/*.php, assets/js) envoyées en POST, avec un jeton CSRF valable : en consultation
 *    (kiosque), pour un appareil invité du réseau et avec un en-tête d'appareil forgé, aucune n'écrit dans la base (sauf la courte
 *    liste permise), upload.php aussi ;
 *  - « Quitter la consultation » : les essais du mot de passe sont freinés (429), le bon mot de passe passe ensuite.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs, PhpServer, scrubLogLine } = require('../electron/php-server');
const importFolder = require('../electron/import-folder');

const root = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const GATE = 'porte-essai-securite-acces';

/** Les noms d'action connus : ceux que le serveur compare et ceux que les pages appellent. */
function knownActions() {
    const set = new Set();
    const files = ['api.php', ...fs.readdirSync(path.join(root, 'lib')).filter(f => f.endsWith('.php')).map(f => 'lib/' + f)];
    for (const f of files) {
        const s = fs.readFileSync(path.join(root, f), 'utf8');
        for (const m of s.matchAll(/\$a(?:ction)?\s*===\s*'([a-z][a-z0-9_]+)'/g)) set.add(m[1]);
        for (const m of s.matchAll(/case\s+'([a-z][a-z0-9_]+)'\s*(?::|=>)/g)) set.add(m[1]);
        for (const m of s.matchAll(/'([a-z][a-z0-9_]+)'\s*=>\s*(?:fn|static fn|function|\[)/g)) set.add(m[1]);
        for (const m of s.matchAll(/in_array\(\s*\$action\s*,\s*\[([^\]]+)\]/g)) for (const x of m[1].matchAll(/'([a-z][a-z0-9_]+)'/g)) set.add(x[1]);
    }
    for (const f of fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js'))) {
        const s = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
        for (const m of s.matchAll(/action=([a-z][a-z0-9_]+)/g)) set.add(m[1]);
        for (const m of s.matchAll(/\bapi\w*\(\s*'([a-z][a-z0-9_]+)'/g)) set.add(m[1]);
    }
    return [...set].sort();
}

(async () => {
    const phpPath = findPhp([devBundledPhp()]);

    await t('Electron : fenêtres isolées, pas de webview, liens externes en http(s) / mailto seulement', async () => {
        const main = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
        const desk = fs.readFileSync(path.join(root, 'electron/desk-widgets.js'), 'utf8');
        const prefs = [...(main + desk).matchAll(/webPreferences:\s*\{([^}]*)\}/g)].map(m => m[1]);
        assert.ok(prefs.length >= 6, 'les fenêtres trouvées : ' + prefs.length);
        for (const p of prefs) {
            assert.match(p, /contextIsolation:\s*true/, p); assert.match(p, /nodeIntegration:\s*false/, p); assert.match(p, /sandbox:\s*true/, p);
            assert.ok(!/webSecurity:\s*false|webviewTag:\s*true|allowRunningInsecureContent:\s*true|nodeIntegrationIn/.test(p), p);
        }
        assert.ok(!/webviewTag:\s*true|enableRemoteModule/.test(main));
        // chaque shell.openExternal passe par une vérification (external(), okPage(), browsers.openInBrowser)
        const ext = main.match(/const external = \(url\) => \{([^\n]*)/)[1];
        assert.match(ext, /\^https\?:/); assert.ok(/fromApp\(event\)/.test(main.slice(main.indexOf("'lcnda:open-folder'"), main.indexOf("'lcnda:open-folder'") + 300)));
        assert.match(main, /isPlainFolderName\(d\)/, 'Ouvrir ce dossier : une application macOS refusée');
        assert.equal(importFolder.isPlainFolderName('/Applications/Calculator.app', 'darwin'), false);
        assert.equal(importFolder.isPlainFolderName('/Users/marie/Bureau/Outil.APP/', 'darwin'), false);
        assert.equal(importFolder.isPlainFolderName('/Users/marie/Archives 1.2', 'darwin'), true);
        assert.equal(importFolder.isPlainFolderName('C:\\Archives\\Mariage', 'win32'), true);
    });

    await t('journal de PHP : ni paramètres d’adresse (noms cherchés, jetons) ni noms de médias', async () => {
        assert.equal(scrubLogLine('[x] 127.0.0.1:5 [200]: GET /api.php?action=people&q=VALOMBRE'), '[x] 127.0.0.1:5 [200]: GET /api.php?action=people&…');
        assert.equal(scrubLogLine('[x] 127.0.0.1:5 [200]: POST /api.php?action=save_person'), '[x] 127.0.0.1:5 [200]: POST /api.php?action=save_person');
        assert.equal(scrubLogLine('[x] 127.0.0.1:5 [206]: GET /media/DURAND-acte.jpg'), '[x] 127.0.0.1:5 [206]: GET /media/…');
        assert.equal(scrubLogLine('[x] 127.0.0.1:5 [404]: GET /x?token=abc - No such file'), '[x] 127.0.0.1:5 [404]: GET /x?… - No such file');
        assert.equal(scrubLogLine('PHP Warning: rien à voir'), 'PHP Warning: rien à voir');
        if (!phpPath) return;
        const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-secu-log-'));
        for (const x of ['data', 'media', 'sess']) fs.mkdirSync(path.join(d, x));
        const s = new PhpServer({ phpPath, appRoot: root, dataDir: path.join(d, 'data'), mediaDir: path.join(d, 'media'), sessionDir: path.join(d, 'sess'), logFile: path.join(d, 'php.log'), pool: 1 });
        try {
            await s.start();
            await s.request('/api.php?action=people&q=VALOMBRE-cherche&token=0123456789abcdef0123456789abcdef');
            await s.request('/media/DURAND-secret.jpg');
            await sleep(400);
        } finally { await s.stop(); }
        const log = fs.readFileSync(path.join(d, 'php.log'), 'utf8');
        assert.match(log, /GET \/api\.php\?action=people&…/, 'la requête est bien notée, sans ses paramètres : ' + log.slice(-400));
        assert.ok(!/VALOMBRE|0123456789abcdef|DURAND/.test(log), 'rien de la requête : ' + log.slice(-400));
        fs.rmSync(d, { recursive: true, force: true });
    });

    if (!phpPath) { console.log('— serveur : PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-secu-acces-'));
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_GATE_SECRET: GATE };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: root, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES('Jean','MAZAUD','male','deceased',1),('Marie','LACOMBE','female','living',0)");
echo 'ok';`], { cwd: root, encoding: 'utf8', env });
    if (seed.status !== 0 || !/ok$/.test(seed.stdout.trim())) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskHash = php(`echo password_hash('bon-mot-de-passe', PASSWORD_DEFAULT);`);
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({ hash: kioskHash, since: '2026-12-19' })); else fs.rmSync(kioskFile, { force: true }); };
    // l'empreinte de la base : chaque table et ses lignes (à part : le registre « qui a vu quoi », qui note les refus, et le repère
    // « la recherche doit revérifier ses noms » posé après toute demande d'écriture qui a ouvert la base, refusée ou non)
    const print = () => php(String.raw`$h = []; foreach ($pdo->query("SELECT name, type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name")->fetchAll(PDO::FETCH_ASSOC) as $r) { $x = $r['name'] . ':' . $r['type']; if ($r['type'] === 'table' && !in_array($r['name'], ['access_log'], true)) { $rows = $pdo->query('SELECT * FROM "' . $r['name'] . '"' . ($r['name'] === 'meta' ? " WHERE key NOT IN ('rfr_dirty','rfr_seen')" : ''))->fetchAll(PDO::FETCH_NUM); $rows = array_map('json_encode', $rows); sort($rows); $x .= ':' . md5(implode("\n", $rows)); } $h[] = $x; } echo md5(implode('|', $h)) . ' ' . count($h);`);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const http = require('node:http');
    const raw = (opts, body) => new Promise((res, rej) => { const r = http.request({ host: '127.0.0.1', port, ...opts }, x => { let b = ''; x.on('data', c => b += c); x.on('end', () => res({ status: x.statusCode, headers: x.headers, body: b })); }); r.on('error', rej); if (body) r.write(body); r.end(); });
    const session = async () => {
        const r = await fetch(base);
        const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
        const csrf = JSON.parse((await r.text()).match(/window\.INSTALL_CSRF = ("[^"]+")/)[1]);
        return { cookie, csrf, headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie, origin: base.slice(0, -1) } };
    };

    try {
        await t('en-têtes : cookie HttpOnly + SameSite=Strict, nosniff, cadre interdit aux autres sites, pas de CORS ouvert', async () => {
            const r = await fetch(base);
            const ck = r.headers.get('set-cookie') || '';
            assert.match(ck, /HttpOnly/i); assert.match(ck, /SameSite=Strict/i);
            assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
            assert.match(r.headers.get('x-frame-options') || '', /SAMEORIGIN|DENY/i);
            assert.match(r.headers.get('content-security-policy') || '', /frame-ancestors/);
            const j = await fetch(base + 'api.php?action=bootstrap', { headers: { origin: 'https://evil.example' } });
            assert.equal(j.headers.get('x-content-type-options'), 'nosniff');
            assert.match(j.headers.get('cache-control') || '', /no-store/);
            assert.equal(j.headers.get('access-control-allow-origin'), null);
        });

        await t('réseau : nom d’hôte étranger (DNS rebinding) et origine étrangère refusés ; écriture sans jeton CSRF : 419', async () => {
            assert.equal((await raw({ path: '/api.php?action=bootstrap', headers: { host: 'evil.example:' + port } })).status, 403);
            assert.equal((await raw({ path: '/media/x.jpg', headers: { host: 'evil.example' } })).status, 403);
            assert.equal((await raw({ path: '/', headers: { host: '192.168.1.20:' + port } })).status, 403, 'une adresse du réseau seulement si elle est choisie (GENEALOGY_ALLOWED_HOSTS)');
            const s = await session();
            const body = JSON.stringify({ first_name: 'Intrus', csrf: s.csrf });
            assert.equal((await raw({ method: 'POST', path: '/api.php?action=save_person', headers: { ...s.headers, origin: 'https://evil.example', 'content-length': Buffer.byteLength(body) } }, body)).status, 403);
            assert.equal((await raw({ method: 'POST', path: '/api.php?action=save_person', headers: { ...s.headers, origin: 'null', 'content-length': Buffer.byteLength(body) } }, body)).status, 403);
            const no = await fetch(base + 'api.php?action=save_person', { method: 'POST', headers: { 'content-type': 'application/json', cookie: s.cookie }, body: JSON.stringify({ first_name: 'Intrus' }) });
            assert.equal(no.status, 419);
            const bad = await fetch(base + 'api.php?action=save_person', { method: 'POST', headers: { ...s.headers, 'x-csrf-token': s.csrf.replace(/.$/, c => c === 'a' ? 'b' : 'a') }, body: JSON.stringify({ first_name: 'Intrus' }) });
            assert.equal(bad.status, 419);
            assert.equal(php(`echo $pdo->query("SELECT COUNT(*) FROM persons WHERE first_name='Intrus'")->fetchColumn();`), '0');
        });

        const ACTIONS = knownActions();
        const sweep = async (headers, csrf, skip = []) => {
            const byStatus = {};
            const queue = ACTIONS.filter(a => !skip.includes(a));
            await Promise.all([0, 1, 2, 3].map(async () => {
                for (let a; (a = queue.shift());) {
                    const r = await fetch(base + 'api.php?action=' + a, { method: 'POST', headers, body: JSON.stringify({ id: 1, person_id: 1, name: 'x', title: 'x', password: 'x', csrf }) });
                    await r.arrayBuffer();
                    (byStatus[r.status] ||= []).push(a);
                }
            }));
            const fd = new FormData(); fd.append('csrf', csrf); fd.append('file', new Blob([Buffer.from('GIF89a')]), 'a.gif');
            const up = await fetch(base + 'upload.php', { method: 'POST', headers: Object.fromEntries(Object.entries(headers).filter(([k]) => k !== 'content-type')), body: fd });
            return { byStatus, upload: up.status };
        };

        await t(`consultation (kiosque) : les ${ACTIONS.length} actions en POST, avec un jeton valable — aucune écriture`, async () => {
            assert.ok(ACTIONS.length > 2000, 'actions trouvées : ' + ACTIONS.length);
            const s = await session();
            kioskOn(true);
            try {
                const before = print();
                // permises exprès en consultation, et qui écrivent : la copie vers les dossiers hors de l'ordinateur déjà réglés par le
                // propriétaire (offsite_copy_now : la date de la dernière copie) et la signature du livre d'or du musée
                const { byStatus, upload } = await sweep(s.headers, s.csrf, ['offsite_copy_now', 'museum_sign']);
                const passed = Object.entries(byStatus).filter(([k]) => k !== '423').flatMap(([k, v]) => v.map(a => `${a}:${k}`)).sort();
                // permis : l'état du mode, en sortir (mot de passe faux ici : 403 / 429), le verrou de séance et les réglages d'affichage (rien d'écrit),
                // la copie automatique (refusée ici : pas « auto »)
                const allowed = /^(kiosk_state|kiosk_exit|glock_unlock|glock_lock_now|glock_touch|save_settings|backup_sqlite):/;
                assert.deepEqual(passed.filter(x => !allowed.test(x)), [], 'actions non refusées en consultation');
                assert.equal(upload, 423, 'upload.php');
                assert.equal(print(), before, 'la base n’a pas bougé');
            } finally { kioskOn(false); }
        });

        await t('appareil invité du réseau, puis en-tête d’appareil forgé : toutes les actions en POST refusées, upload.php aussi', async () => {
            const s = await session();
            const before = print();
            const guest = await sweep({ ...s.headers, 'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef' }, s.csrf);
            const okGuest = new Set(['glock_unlock', 'glock_lock_now', 'glock_touch', 'save_settings', 'website_present_remote']); // sa séance, ses réglages d'affichage, la télécommande de la présentation du site (LAN_GUEST_WRITES : un code à 6 chiffres) : rien d'écrit dans la base (vérifié plus bas)
            const passed = Object.entries(guest.byStatus).filter(([k]) => k !== '423').flatMap(([, v]) => v).filter(a => !okGuest.has(a));
            assert.deepEqual(passed, [], 'actions non refusées pour un invité');
            assert.equal(guest.upload, 423);
            const forged = await sweep({ ...s.headers, 'x-carnet-gate': 'mauvais', 'x-carnet-device': '0123456789abcdef' }, s.csrf);
            assert.deepEqual(Object.keys(forged.byStatus), ['403'], 'en-tête forgé : tout refusé');
            assert.equal(forged.upload, 403);
            assert.equal(print(), before, 'la base n’a pas bougé');
        });

        await t('Quitter la consultation : essais du mot de passe freinés (429), puis le bon mot de passe passe', async () => {
            const s = await session();
            kioskOn(true);
            const tries = DATA => fetch(base + 'api.php?action=kiosk_exit', { method: 'POST', headers: s.headers, body: JSON.stringify({ password: DATA, csrf: s.csrf }) });
            const res = await Promise.all(Array.from({ length: 12 }, (_, i) => tries('essai' + i).then(async r => ({ status: r.status, j: await r.json() }))));
            const st = res.map(r => r.status);
            assert.ok(st.filter(x => x === 403).length <= 2, 'au plus un ou deux essais vérifiés à la fois : ' + st);
            assert.ok(st.filter(x => x === 429).length >= 10, 'les autres freinés : ' + st);
            assert.ok(res.find(r => r.status === 429).j.error, 'un message');
            assert.ok(fs.existsSync(kioskFile), 'toujours en consultation');
            // juste après un échec : même le bon mot de passe attend (sans être vérifié)
            assert.equal((await tries('bon-mot-de-passe')).status, 429);
            await sleep(3000);
            const ok = await tries('bon-mot-de-passe');
            assert.equal(ok.status, 200, await ok.text());
            assert.ok(!fs.existsSync(kioskFile), 'sorti du mode consultation');
            assert.ok(!fs.existsSync(path.join(path.dirname(kioskFile), 'consultation-essais.json')), 'compteur remis à zéro');
        });
    } finally {
        proc.kill();
        kioskOn(false);
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `${failed} échec(s)` : 'tout est bon');
    process.exit(failed ? 1 : 0);
})();
