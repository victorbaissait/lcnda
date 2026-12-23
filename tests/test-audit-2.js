'use strict';
/**
 * Essais de l'app de bureau (electron/) et de ce qui est livré avec elle : un essai par défaut corrigé, chacun échouait avant.
 * Rien d'extérieur : dossiers temporaires, serveurs locaux, aucun appel à Internet.   node tests/test-audit-2.js [mot du nom]
 */
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const appRoot = path.resolve(__dirname, '..');
const { LanGate, COOKIE } = require('../electron/lan-gate');
const { JeuSalle } = require('../electron/jeu-cousinade-salle');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit2-'));
const dir = (name) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.argv[2] || '';
let passed = 0, failed = 0;
const strays = []; // ce qui aurait fini dans « erreur non attrapée » du processus principal
process.on('unhandledRejection', (e) => strays.push('promesse : ' + ((e && e.message) || e)));
process.on('uncaughtException', (e) => strays.push('exception : ' + ((e && e.message) || e)));
async function t(name, fn) {
    if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
    strays.length = 0;
    try { await fn(); await sleep(5); assert.deepEqual(strays, [], 'aucune erreur non attrapée'); passed++; console.log('✓', name); }
    catch (e) { failed++; console.error('✗', name, '\n ', (e && e.stack) || e); }
}

/* ═════ Outils de la porte du wifi et de la salle ═════ */
const HOME = { ip: '192.168.1.20', prefix: 24 };
const TEST = { bind: '127.0.0.1', address: HOME, peer: () => '192.168.1.34' };
const listening = (port) => new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
/** une demande simple ; sans réponse en `ms` : {status: 0} */
const ask = (port, method, p, { body, headers = {}, ms = 4000 } = {}) => new Promise((resolve) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, method, path: p, agent: false, headers: { host: `${HOME.ip}:${port}`, ...(data === null ? {} : { origin: `http://${HOME.ip}:${port}`, 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) }), ...headers } }, (res) => {
        let o = ''; res.setEncoding('utf8'); res.on('data', (c) => { o += c; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: o, json: () => JSON.parse(o) }));
    });
    req.on('error', () => resolve({ status: 0, text: '' })); req.setTimeout(ms, () => req.destroy());
    req.end(data === null ? undefined : data);
});
/** les serveurs HTTP créés pendant fn (pour voir ceux qui restent ouverts) */
async function serversDuring(fn) { const all = [], orig = http.createServer; http.createServer = function (...a) { const s = orig.apply(this, a); all.push(s); return s; }; try { await fn(); } finally { http.createServer = orig; } return all; }
/** un faux PHP : répond ce qu'il a reçu */
async function echoServer() {
    const seen = [];
    const s = http.createServer((req, res) => { seen.push({ url: req.url, method: req.method, headers: req.headers, raw: req.rawHeaders }); req.resume(); req.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}'); }); });
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const port = s.address().port;
    return { seen, server: { port, origin: `http://127.0.0.1:${port}`, secret: 'secret-essai', gateSecret: 'porte-essai' }, stop: () => new Promise((r) => { s.closeAllConnections(); s.close(r); }) };
}
/** un appareil accepté : renvoie l'en-tête cookie */
async function pair(gate, name = 'Portable', kind = 'lecture') {
    gate.setSettings({ invite: 'sans' });
    const d = (await ask(gate.port, 'POST', '/__lan/demande', { body: { name, kind } })).json();
    gate.accept(d.id, kind);
    const r = await ask(gate.port, 'GET', `/__lan/etat?id=${d.id}&k=${d.poll}`);
    return String(r.headers['set-cookie'][0]).split(';')[0];
}

(async () => {
    /* ═════ Ce qui est livré avec l'app construite ═════ */
    await t('app construite : chaque page PHP que la porte du wifi ou les écrans appellent est livrée', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
        const filter = pkg.build.extraResources.find((e) => e.to === 'php-app').filter;
        const called = new Set();
        for (const [folder, ext] of [['lib', '.php'], ['assets/js', '.js'], ['electron', '.js']]) {
            for (const f of fs.readdirSync(path.join(appRoot, folder)).filter((x) => x.endsWith(ext) && !x.startsWith('test-'))) {
                for (const m of fs.readFileSync(path.join(appRoot, folder, f), 'utf8').matchAll(/['"`/]([a-z][a-z-]*\.php)(?=[?'"`#])/g)) called.add(m[1]);
            }
        }
        const missing = [...called].filter((f) => fs.existsSync(path.join(appRoot, f)) && !filter.includes(f));
        for (const f of ['api.php', 'terrain.php', 'famille.php', 'sauvegarde-recue.php']) assert.ok(called.has(f), 'page trouvée dans le code : ' + f);
        assert.deepEqual(missing, [], 'pages appelées mais pas livrées (package.json → extraResources)');
    });

    await t('app construite : chaque programme lancé en arrière-plan (scripts/) est livré', () => {
        const filter = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8')).build.extraResources.find((e) => e.to === 'php-app').filter;
        const run = new Set(), read = [...filter.filter((f) => /^[\w/.-]+\.php$/.test(f)), ...fs.readdirSync(path.join(appRoot, 'lib')).filter((f) => f.endsWith('.php')).map((f) => 'lib/' + f)];
        for (const f of read) for (const m of fs.readFileSync(path.join(appRoot, f), 'utf8').matchAll(/(?:APP_ROOT|__DIR__|\$appRoot) \. '\/(scripts\/[\w/.-]+)'/g)) run.add(m[1]);
        assert.ok(run.size >= 8 && run.has('scripts/htr_install.php'), 'programmes trouvés dans le code : ' + [...run]);
        assert.deepEqual([...run].filter((f) => !filter.includes(f)), [], 'lancés mais pas livrés (package.json → extraResources)');
    });

    /* ═════ Le PHP de l'app : aucun php.ini, ses extensions ne viennent que des options données au lancement (runtime.json) ═════ */
    const PS = require('../electron/php-server');
    const ODD = "Jean & l’été (PC) ~1 d'Eu; a=b! #1"; // un nom de dossier permis partout, Windows compris
    /** le PHP embarqué s'il est là ; sinon une copie de celui de l'ordinateur, rangée comme lui (ext/, runtime.json) ; null si ce n'est pas possible ici */
    const bundledPhp = () => {
        const php = PS.findPhp([PS.devBundledPhp()]);
        if (!php || PS.phpRuntimeArgs(php).length) return php;
        if (process.platform === 'win32') return null;
        const d = path.join(dir('php-embarque'), ODD), copy = path.join(d, 'php');
        if (!fs.existsSync(copy)) {
            fs.mkdirSync(d);
            const [ext, loaded] = JSON.parse(spawnSync(php, ['-r', 'echo json_encode([PHP_EXTENSION_DIR, get_loaded_extensions()]);'], { encoding: 'utf8' }).stdout);
            const order = (n) => ['mysqlnd', 'pdo', 'xml', 'dom'].indexOf(n) + 1 || 9; // celles dont d'autres ont besoin d'abord
            const separate = loaded.map((n) => n.toLowerCase()).filter((n) => fs.existsSync(path.join(ext, n + '.so'))).sort((a, b) => order(a) - order(b));
            fs.copyFileSync(fs.realpathSync(php), copy); fs.chmodSync(copy, 0o755); fs.symlinkSync(ext, path.join(d, 'ext'));
            fs.writeFileSync(path.join(d, 'runtime.json'), JSON.stringify({ extensions: separate }));
        }
        return copy;
    };
    await t('PHP de l’app : installé dans un dossier au nom compliqué (« Program Files (x86) », « JEAN-M~1 »…), il trouve ses extensions et garde ses réglages', async () => {
        const phpPath = bundledPhp(); if (!phpPath) { console.log('— essai sauté ici'); return; }
        // un chemin qui commence par une lettre, comme « C:\\… » : PHP ne met alors rien entre guillemets lui-même
        const d = dir('windows'), there = path.dirname(phpPath), cwd = process.cwd(); fs.mkdirSync(path.join(d, ODD));
        fs.symlinkSync(fs.realpathSync(path.join(there, 'ext')), path.join(d, ODD, 'ext'), 'junction'); fs.copyFileSync(path.join(there, 'runtime.json'), path.join(d, ODD, 'runtime.json'));
        const env = { ...process.env, PHP_INI_SCAN_DIR: dir('sans-ini-2') }, look = `echo json_encode([ini_get('extension_dir'), extension_loaded('mbstring'), ini_get('open_basedir'), ini_get('memory_limit')]);`;
        const want = [path.join(ODD, 'ext'), true, ODD, '77M'], run = (args) => { const r = spawnSync(phpPath, args, { cwd: d, env, encoding: 'utf8' }); try { return JSON.parse(r.stdout); } catch { return r.stdout + r.stderr; } };
        process.chdir(d);
        try { assert.deepEqual(run([...PS.phpRuntimeArgs(path.join(ODD, 'php')), '-d', `open_basedir="${ODD}"`, '-d', 'memory_limit=77M', '-r', look]), want, 'electron/php-server.js'); } finally { process.chdir(cwd); }
        assert.deepEqual(run([...PS.phpRuntimeArgs(phpPath), '-r', `require ${JSON.stringify(path.join(appRoot, 'lib/website_php.php'))}; $n = ${JSON.stringify(ODD).replace(/\$/g, '\\$')};
            $p = proc_open([PHP_BINARY, '-n', ...website_php_runtime_args($n . DIRECTORY_SEPARATOR . 'php'), '-d', 'open_basedir=' . website_php_ini($n), '-d', 'memory_limit=77M', '-r', ${JSON.stringify(look)}], [1 => ['pipe', 'w']], $w); echo stream_get_contents($w[1]);`]), want, 'lib/website_php.php');
        for (const f of ['lib/website_php.php', 'lib/carte_donnees.php']) assert.deepEqual([...fs.readFileSync(path.join(appRoot, f), 'utf8').matchAll(/'(?:-d', ')?([\w.]+(?:_dir|_path|basedir))=' \. (?!website_php_ini\()/g)].map((m) => m[1]), [], f + ' : chemin sans guillemets');
    });
    await t('aperçu des pages .php d’un site : les classes de base de données de PHP 8.4 et 8.5 (Pdo\\…) sont reconnues comme les anciennes, SQLite reste permis', () => {
        const phpPath = PS.findPhp([PS.devBundledPhp()]); if (!phpPath) { console.log('— essai sauté ici'); return; }
        const code = `require ${JSON.stringify(path.join(appRoot, 'lib/website_php.php'))}; echo json_encode(array_map(static fn($c) => preg_match(SITE_PHP_NET_CLASSES, $c), ['PDO', 'Pdo\\\\Mysql', 'Pdo\\\\Pgsql', 'Pdo\\\\Sqlite', 'PDOStatement', 'DateTime']));`;
        assert.equal(spawnSync(phpPath, [...PS.phpRuntimeArgs(phpPath), '-r', code], { encoding: 'utf8' }).stdout, '[1,1,1,0,0,0]');
    });
    await t('PHP de l’app : pas une ligne de plus au journal à chaque demande (les paramètres d’une adresse ne vont pas dans argv)', async () => {
        const phpPath = bundledPhp(); if (!phpPath) { console.log('— essai sauté ici'); return; }
        const web = dir('mini-site'), user = dir('mini-donnees');
        fs.writeFileSync(path.join(web, 'router.php'), '<?php echo json_encode([(int) ini_get("register_argc_argv"), $_SERVER["argv"] ?? null, $_GET["action"] ?? null]);');
        const s = new PS.PhpServer({ phpPath, appRoot: web, dataDir: path.join(user, 'data'), mediaDir: path.join(user, 'media'), sessionDir: path.join(user, 'sessions'), logFile: path.join(user, 'php.log') });
        await s.start();
        try { assert.deepEqual(JSON.parse((await s.request('/api.php?action=person&id=3')).body.toString()), [0, null, 'person']); } finally { await s.stop(); }
        assert.doesNotMatch(fs.readFileSync(path.join(user, 'php.log'), 'utf8'), /PHP (Deprecated|Warning)/);
    });

    await t('PHP de l’app : un dossier de photos envoyé d’un coup arrive entier (PHP seul en garde 20 et laisse les autres sans le dire)', async () => {
        const phpPath = bundledPhp(); if (!phpPath) { console.log('— essai sauté ici'); return; }
        const web = dir('envoi-site'), user = dir('envoi-donnees'), b = 'limite-des-parties', n = 34;
        fs.writeFileSync(path.join(web, 'router.php'), '<?php echo count($_FILES["files"]["name"] ?? []);');
        const s = new PS.PhpServer({ phpPath, appRoot: web, dataDir: path.join(user, 'data'), mediaDir: path.join(user, 'media'), sessionDir: path.join(user, 'sessions'), logFile: path.join(user, 'php.log') });
        await s.start();
        try {
            const body = Array.from({ length: n }, (_, i) => `--${b}\r\nContent-Disposition: form-data; name="files[]"; filename="photo-${i}.jpg"\r\nContent-Type: image/jpeg\r\n\r\nphoto ${i}\r\n`).join('') + `--${b}--\r\n`;
            assert.equal((await s.request('/upload.php', { method: 'POST', headers: { 'content-type': `multipart/form-data; boundary=${b}` }, body })).body.toString(), String(n));
        } finally { await s.stop(); }
    });
    await t('PHP de l’app : ouvrir la base ou un menu de choix n’écrit rien au journal, même quand PHP trouve un nom ancien (PHP 8.5)', () => {
        const phpPath = PS.findPhp([PS.devBundledPhp()]); if (!phpPath) { console.log('— essai sauté ici'); return; }
        const code = `class Ancien extends PDO { public $f = []; public function sqliteCreateFunction(...$a) { $this->f[$a[0]] = $a[1]; trigger_error('nom ancien', E_USER_DEPRECATED); return true; } }
            $n = 0; set_error_handler(static function ($t) use (&$n) { if (error_reporting() & $t) { $n++; } return true; });
            foreach (['text', 'picker'] as $f) { require_once ${JSON.stringify(appRoot)} . "/lib/$f.php"; }
            $p = new Ancien('sqlite::memory:'); register_search_fold($p); picker_register($p); echo json_encode([$n, array_keys($p->f), $p->f['lc_fold']('Éléonore d’Aulnay')]);`;
        const r = spawnSync(phpPath, [...PS.phpRuntimeArgs(phpPath), '-r', code], { encoding: 'utf8' });
        assert.deepEqual(JSON.parse(r.stdout), [0, ['lc_fold', 'picker_fold'], 'eleonore d aulnay'], r.stderr);
    });
    await t('PHP de l’app : les programmes lancés en arrière-plan (lecture d’actes, traduction…) ont les mêmes extensions que le serveur', async () => {
        const phpPath = bundledPhp(); if (!phpPath) { console.log('— essai sauté ici'); return; }
        const web = dir('fond-site'), user = dir('fond-donnees'), out = path.join(user, 'sonde.json'), noIni = dir('sans-ini');
        fs.writeFileSync(path.join(web, 'sonde.php'), '<?php $e = get_loaded_extensions(); sort($e); file_put_contents($argv[1] . ".tmp", json_encode([PHP_SAPI, $e, $argv[2]])); rename($argv[1] . ".tmp", $argv[1]);');
        fs.writeFileSync(path.join(web, 'router.php'), `<?php
            define('APP_ROOT', ${JSON.stringify(appRoot)}); define('DATA_DIR', ${JSON.stringify(user)}); define('SHARED_DATA_DIR', DATA_DIR);
            if ($_SERVER['REQUEST_URI'] === '/__health') { exit('ok'); }
            require APP_ROOT . '/lib/htr_setup.php';
            htr_spawn_php([__DIR__ . '/sonde.php', DATA_DIR . '/sonde.json', 'l’été à « Valombre »'], DATA_DIR . '/sonde.log');
            $e = get_loaded_extensions(); sort($e); echo json_encode($e);`);
        const s = new PS.PhpServer({ phpPath, appRoot: web, dataDir: path.join(user, 'data'), mediaDir: path.join(user, 'media'), sessionDir: path.join(user, 'sessions'), logFile: path.join(user, 'php.log') });
        const before = process.env.PHP_INI_SCAN_DIR; process.env.PHP_INI_SCAN_DIR = noIni; // comme dans l'app : aucun réglage ne vient d'ailleurs que des options
        try {
            await s.start();
            const server = JSON.parse((await s.request('/')).body.toString());
            for (let i = 0; i < 200 && !fs.existsSync(out); i++) await sleep(50);
            const [sapi, ext, word] = JSON.parse(fs.readFileSync(out, 'utf8'));
            const same = (l) => l.filter((n) => !/^(cli.server|readline)$/.test(n)).join(' '); // readline : seulement en ligne de commande
            assert.equal(sapi, 'cli'); assert.equal(word, 'l’été à « Valombre »'); assert.ok(server.includes('mbstring') && server.includes('pdo_sqlite'));
            assert.equal(same(ext), same(server));
        } finally { if (before === undefined) delete process.env.PHP_INI_SCAN_DIR; else process.env.PHP_INI_SCAN_DIR = before; await s.stop(); }
    });

    await t('dossier des données : disque en lecture seule ou plein = la vraie raison est dite, et rien ne reste derrière', async () => {
        const d = dir('dossier-donnees'), { mkdirSync, writeFileSync } = fs, fail = (code) => { throw Object.assign(new Error(code), { code }); };
        const reason = (sub) => { try { PS.ensureWritableDir(path.join(d, sub), 'des données'); return ''; } catch (e) { assert.equal(e.code, 'LCNDA_DIR'); return e.message; } };
        try {
            fs.mkdirSync = (_p, o) => fail(o && o.recursive ? 'ENOENT' : 'EROFS'); // ce que Node répond sur un disque en lecture seule
            assert.match(reason('data'), /lecture seule/); assert.match(reason('absent/data'), /disque externe débranché/, 'le dossier au-dessus manque vraiment');
            fs.mkdirSync = mkdirSync; fs.writeFileSync = (f, b, o) => { writeFileSync(f, '', o); fail('ENOSPC'); }; // disque plein : le fichier est créé, vide
            assert.match(reason('data'), /disque est plein/);
        } finally { Object.assign(fs, { mkdirSync, writeFileSync }); }
        assert.deepEqual(fs.readdirSync(path.join(d, 'data')), []); assert.equal(reason('data'), '');
    });

    /* ═════ La porte du wifi ═════ */
    await t('porte : deux ouvertures en même temps = un seul serveur, sur le port habituel, et « Tout couper » coupe tout', async () => {
        const gate = new LanGate({ server: { port: 1, origin: 'http://127.0.0.1:1', secret: 's', gateSecret: 'g' }, dataDir: dir('porte1'), appRoot, test: TEST });
        await gate.open({ passwordOk: true }); const usual = gate.port; await gate.close('main');
        const all = await serversDuring(async () => { const [a, b] = await Promise.all([gate.open({ passwordOk: true }), gate.open({ passwordOk: true })]); assert.equal(a.url, b.url); });
        const ports = all.filter((s) => s.listening).map((s) => s.address().port);
        assert.deepEqual(ports, [usual]);
        await gate.close('main');
        for (const p of ports) assert.equal(await listening(p), false);
    });
    await t('porte : coupée pendant qu’elle s’ouvre (vérification du mot de passe en cours), elle ne reste pas ouverte', async () => {
        const gate = new LanGate({ server: { port: 1, origin: 'http://127.0.0.1:1', secret: 's', gateSecret: 'g' }, dataDir: dir('porte2'), appRoot, test: TEST });
        let answer; const opening = gate.open({ passwordOk: new Promise((r) => { answer = r; }) });
        const closing = gate.close('main'); setTimeout(() => answer(true), 60);
        await Promise.all([opening, closing]);
        assert.equal(gate.isOn, false); assert.equal(gate.state.wasOpen, false);
        assert.deepEqual(await gate.open({ passwordOk: Promise.resolve(false) }), { ok: false, error: 'nopw' });
        const main = fs.readFileSync(path.join(appRoot, 'electron/main.js'), 'utf8');
        assert.match(main, /gate\.open\(\{ passwordOk: lanPasswordOk\(\) \}\)/, 'main.js : la vérification fait partie de l’ouverture');
    });
    await t('porte : une demande d’accès bizarre reçoit toujours une réponse', async () => {
        const gate = new LanGate({ server: { port: 1, origin: 'http://127.0.0.1:1', secret: 's', gateSecret: 'g' }, dataDir: dir('porte3'), appRoot, test: TEST });
        await gate.open({ passwordOk: true });
        try {
            gate.setSettings({ invite: 'sans' });
            for (const name of [{ toString: 1 }, [{ toString: null }]]) assert.equal((await ask(gate.port, 'POST', '/__lan/demande', { body: { name } })).status, 400);
            gate.setSettings({ invite: 'demande' }); gate.status();
            assert.ok([400, 403].includes((await ask(gate.port, 'POST', '/__lan/demande', { body: { name: 'x', invite: { toString: 1 } } })).status));
        } finally { await gate.close('main'); }
    });
    await t('porte : un appareil accepté au nom mal formé peut quand même demander une page', async () => {
        const php = await echoServer();
        const gate = new LanGate({ server: php.server, dataDir: dir('porte4'), appRoot, test: TEST });
        await gate.open({ passwordOk: true });
        try {
            const cookie = await pair(gate, 'Portable \ud83d');
            assert.equal((await ask(gate.port, 'GET', '/', { headers: { cookie } })).status, 200);
            assert.match(decodeURIComponent(php.seen.at(-1).headers['x-carnet-device-name']), /^Portable/);
        } finally { await gate.close('main'); await php.stop(); }
    });
    await t('porte : les en-têtes réservés n’arrivent jamais à PHP, quelle que soit leur écriture', async () => {
        const php = await echoServer();
        const gate = new LanGate({ server: php.server, dataDir: dir('porte5'), appRoot, test: TEST });
        await gate.open({ passwordOk: true });
        try {
            const cookie = await pair(gate);
            const r = await ask(gate.port, 'GET', '/', { headers: { cookie, 'X-Csrf-Token': 'ok', X_Carnet_Local: 'x', 'X.Carnet.Device': 'x', x_carnet_device_pw: '0', X_Forwarded_For: '10.0.0.1', 'X.Real.Ip': '10.0.0.1' } });
            assert.equal(r.status, 200);
            const got = php.seen.at(-1);
            assert.equal(got.headers['x-csrf-token'], 'ok', 'les en-têtes ordinaires passent');
            assert.deepEqual(got.raw.filter((_, i) => i % 2 === 0).filter((k) => /[^a-z0-9-]/i.test(k)), []);
            const php_names = got.raw.filter((_, i) => i % 2 === 0).map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '_')); // comme PHP les range
            assert.equal(new Set(php_names).size, php_names.length, 'aucun en-tête en double une fois lu par PHP');
            assert.ok(!php_names.includes('x_forwarded_for') && !php_names.includes('x_carnet_local'));
        } finally { await gate.close('main'); await php.stop(); }
    });
    await t('porte : des demandes jamais finies ne gardent pas les places des appareils acceptés', async () => {
        const php = await echoServer();
        const gate = new LanGate({ server: php.server, dataDir: dir('porte6'), appRoot, test: TEST });
        await gate.open({ passwordOk: true });
        const held = [];
        try {
            const cookie = await pair(gate);
            for (let i = 0; i < 66; i++) held.push(await new Promise((r) => { const s = net.connect(gate.port, '127.0.0.1', () => { s.write(`POST /__lan/demande HTTP/1.1\r\nHost: ${HOME.ip}:${gate.port}\r\nContent-Type: application/json\r\nContent-Length: 50\r\n\r\n`); r(s); }); s.on('error', () => r(s)); }));
            await sleep(12000);
            assert.equal((await ask(gate.port, 'GET', '/', { headers: { cookie } })).status, 200);
        } finally { held.forEach((s) => s.destroy()); await gate.close('main'); await php.stop(); }
    });
    await t('porte : l’état dit la vraie sorte de chaque appareil (lecture, téléphone, ordinateur qui dépose sa sauvegarde)', async () => {
        const gate = new LanGate({ server: { port: 1, origin: 'http://127.0.0.1:1', secret: 's', gateSecret: 'g' }, dataDir: dir('porte7'), appRoot, test: TEST });
        await gate.open({ passwordOk: true });
        try {
            for (const kind of ['lecture', 'terrain', 'sauvegarde']) await pair(gate, kind, kind);
            assert.deepEqual(gate.status().devices.map((d) => d.kind), ['lecture', 'terrain', 'sauvegarde']);
        } finally { await gate.close('main'); }
    });

    await t('porte : un appareil retiré ne revient pas au prochain lancement, même si le disque est plein ou le fichier tenu par l’antivirus ; un ajout n’abîme jamais la liste déjà écrite', async () => {
        const d = dir('porte-retrait'), mk = () => new LanGate({ server: { port: 1, origin: 'http://127.0.0.1:1', secret: 's', gateSecret: 'g' }, dataDir: d, appRoot, test: TEST }), kept = () => mk().devices.map((x) => x.name);
        const dev = (i) => ({ id: String(i).repeat(16), hash: String(i).repeat(64), name: 'Appareil ' + i, kind: 'lecture', duration: 'toujours' });
        const g = mk(), write = fs.writeFileSync, rename = fs.renameSync, fail = (code) => { throw Object.assign(new Error(code), { code }); };
        g.devices.push(dev(1), dev(2), dev(3)); g._saveDevices(); assert.deepEqual(kept(), ['Appareil 1', 'Appareil 2', 'Appareil 3']);
        try {
            fs.writeFileSync = (f, ...a) => (/\.tmp$/.test(f) ? fail('ENOSPC') : write(f, ...a)); // disque plein : plus de place pour un nouveau fichier
            assert.equal(g.remove(dev(2).id).ok, true); assert.deepEqual(kept(), ['Appareil 1', 'Appareil 3']);
            g.devices.push(dev(4), dev(5), dev(6)); g._saveDevices(); assert.deepEqual(kept(), ['Appareil 1', 'Appareil 3'], 'liste d’avant encore entière');
            fs.writeFileSync = write; fs.renameSync = () => fail('EPERM');
            assert.equal(g.remove(dev(1).id).ok, true); assert.deepEqual(kept(), ['Appareil 3', 'Appareil 4', 'Appareil 5', 'Appareil 6']);
            fs.writeFileSync = () => fail('EBUSY'); g.remove(dev(3).id); assert.equal(kept().length, 4);
        } finally { fs.writeFileSync = write; fs.renameSync = rename; }
        await g.close('quit', { keepWasOpen: true }); assert.deepEqual(kept(), ['Appareil 4', 'Appareil 5', 'Appareil 6'], 'réessayé en fermant');
        assert.deepEqual(fs.readdirSync(path.join(d, 'reseau-local')), ['appareils.json']);
    });

    /* ═════ La salle des jeux ═════ */
    await t('salle des jeux : deux ouvertures en même temps = une seule salle ; fermée pendant l’ouverture, elle ne reste pas ouverte', async () => {
        const salle = new JeuSalle({ appRoot, test: TEST });
        const all = await serversDuring(() => Promise.all([salle.open({}), salle.open({})]));
        assert.equal(all.filter((s) => s.listening).length, 1);
        await salle.close('main');
        assert.equal(all.filter((s) => s.listening).length, 0);
        const opening = salle.open({}); await salle.close('main'); await opening;
        assert.equal(salle.isOn, false);
    });
    await t('salle des jeux : un envoi bizarre d’un téléphone reçoit toujours une réponse', async () => {
        const salle = new JeuSalle({ appRoot, test: TEST });
        const { code } = await salle.open({});
        try {
            const bad = { toString: 1, valueOf: 1 };
            assert.equal((await ask(salle.port, 'POST', '/rejoindre', { body: { code: bad, pseudo: 'x' } })).status, 400);
            assert.equal((await ask(salle.port, 'POST', '/rejoindre', { body: { code, pseudo: bad } })).status, 400);
            const j = (await ask(salle.port, 'POST', '/rejoindre', { body: { code, pseudo: 'Louise' } })).json();
            salle.setStep({ kind: 'texte', id: 5 });
            for (const body of [{ step: bad, value: 'a' }, { step: 5, value: bad }]) assert.equal((await ask(salle.port, 'POST', '/reponse', { body, headers: { 'x-jeu-joueur': j.token } })).status, 400);
            assert.equal((await ask(salle.port, 'POST', '/reponse', { body: { step: 5, value: 'charrue' }, headers: { 'x-jeu-joueur': j.token } })).status, 200);
        } finally { await salle.close('main'); }
    });

    /* ═════ Les mises à jour ═════ */
    const U = require('../electron/updates');
    const inst = 'LCNDA-9.9.9-linux-amd64.deb', sys = { platform: 'linux', arch: 'x64', format: 'deb' };
    const payload = Buffer.alloc(3 << 20, 7), sum = require('node:crypto').createHash('sha256').update(payload).digest('hex');
    const release = { version: '9.9.9', tag: 'v9.9.9', assets: [{ name: inst, size: payload.length, url: U.DOWNLOAD_PREFIX + 'v9.9.9/' + inst }, { name: U.SUMS_NAME, size: 1, url: U.DOWNLOAD_PREFIX + 'v9.9.9/' + U.SUMS_NAME }] };
    /** un faux GitHub : l'installateur en morceaux de 64 Ko (toutes les `wait` ms), et ses empreintes */
    const github = (wait = 0) => async (url, { signal } = {}) => (String(url).endsWith(U.SUMS_NAME) ? new Response(`${sum}  ${inst}\n`) : new Response(new ReadableStream({
        start(c) { signal?.addEventListener('abort', () => { try { c.error(new Error('arrêt')); } catch { /* déjà fini */ } }); this.i = 0; },
        async pull(c) { if (wait) await sleep(wait); if (this.i >= payload.length) { c.close(); return; } c.enqueue(new Uint8Array(payload.subarray(this.i, this.i += 65536))); },
    }), { headers: { 'content-length': String(payload.length) } }));
    const within = (p, ms = 15000) => { let k; return Promise.race([p, new Promise((_, no) => { k = setTimeout(() => no(new Error(`toujours pas fini après ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(k)); };
    await t('mises à jour : une adresse qui remonte hors du dépôt est refusée, quelle que soit son écriture', () => {
        for (const [ok, prefix] of [[U.okDownload, U.DOWNLOAD_PREFIX], [U.okPage, U.PAGE_PREFIX]]) {
            assert.equal(ok(prefix + 'v9.9.9'), true);
            for (const up of ['../', '%2e%2e/', '.%2E/', '..\\']) assert.equal(ok(prefix + up.repeat(4) + 'ailleurs/depot'), false, up);
        }
        const r = U.slimRelease({ tag_name: 'v9.9.9', html_url: U.PAGE_PREFIX + '../../../ailleurs/depot', assets: [] });
        assert.equal(r.page, U.PAGE_PREFIX + 'latest');
    });
    await t('mises à jour : disque plein pendant le téléchargement = une erreur (et on peut recommencer)', async () => {
        if (!fs.existsSync('/dev/full')) return;
        const d = dir('maj1'), part = path.join(d, inst + '.part');
        fs.symlinkSync('/dev/full', part);
        const r = await within(U.download({ fetchImpl: github(), release, sys, dir: d }));
        assert.equal(r.ok, false); assert.match(r.error, /ENOSPC/);
        assert.deepEqual(fs.readdirSync(d), []);
        assert.equal((await within(U.download({ fetchImpl: github(), release, sys, dir: d }))).ok, true);
    });
    await t('mises à jour : téléchargement arrêté = fichier refermé et effacé', async () => {
        const d = dir('maj2'), ctrl = new AbortController();
        setTimeout(() => ctrl.abort(), 150);
        const r = await within(U.download({ fetchImpl: github(10), release, sys, dir: d, signal: ctrl.signal }));
        assert.equal(r.aborted, true); await sleep(100);
        assert.deepEqual(fs.readdirSync(d), []);
        if (fs.existsSync('/proc/self/fd')) assert.deepEqual(fs.readdirSync('/proc/self/fd').map((f) => { try { return fs.readlinkSync('/proc/self/fd/' + f); } catch { return ''; } }).filter((x) => x.includes(d)), [], 'plus aucun fichier ouvert');
    });
    await t('mises à jour : une version gardée illisible dans les réglages est ignorée (on la redemande)', async () => {
        let asked = 0;
        const r = await U.check({ fetchImpl: async () => { asked++; return new Response('{}', { status: 404 }); }, current: '0.11.0', prefs: { release: {}, lastCheck: Date.now() }, sys });
        assert.equal(asked, 1); assert.equal(r.info.ok, false);
    });

    await t('mises à jour : un installateur d’une autre version que celle publiée n’est jamais proposé (il remettrait l’ancienne app)', async () => {
        const raw = (v) => ({ tag_name: 'v9.1.0', assets: [`LCNDA-${v}-windows-x64.exe`, 'SHA256SUMS.txt'].map((name) => ({ name, size: 1, browser_download_url: `${U.DOWNLOAD_PREFIX}v9.1.0/${name}` })) });
        const seen = (v) => U.summarize(U.slimRelease(raw(v)), '1.0.0', { platform: 'win32', arch: 'x64', format: 'exe' });
        assert.equal(seen('9.1.0').asset.name, 'LCNDA-9.1.0-windows-x64.exe');
        for (const v of ['0.9.2', '9.1', '9.1.0.1', '19.1.0']) assert.equal(seen(v).asset, null, v);
        assert.equal(seen('0.9.2').newer, true, 'la nouvelle version est annoncée quand même (page des versions)');
    });

    await t('mises à jour : fichier neuf tenu un instant par l’antivirus (Windows) = on attend ; tenu pour de bon, ou dossier impossible = une réponse, jamais un téléchargement arrêté à 100 %', async () => {
        const real = fs.renameSync, d = dir('maj3'), d2 = dir('maj4'), f = path.join(dir('maj5'), 'un-fichier'); fs.writeFileSync(f, ''); let no = 3;
        const held = () => { throw Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' }); };
        try {
            fs.renameSync = (...a) => (no-- > 0 ? held() : real(...a));
            assert.equal((await within(U.download({ fetchImpl: github(), release, sys, dir: d }))).ok, true); assert.deepEqual(fs.readdirSync(d), [inst]);
            fs.renameSync = held;
            const r = await within(U.download({ fetchImpl: github(), release, sys, dir: d2 }), 40000); assert.equal(r.ok, false); assert.match(r.error, /EPERM/); assert.deepEqual(fs.readdirSync(d2), []);
        } finally { fs.renameSync = real; }
        const r = await within(U.download({ fetchImpl: github(), release, sys, dir: path.join(f, 'dossier') })); assert.equal(r.ok, false); assert.match(r.error, /ENOTDIR/);
    });

    /* ═════ Les widgets au démarrage de l'ordinateur ═════ */
    await t('widgets au démarrage (Windows) : la version portable lance son .exe, pas sa copie temporaire effacée à la fermeture ; la version installée ne change pas', () => {
        const main = fs.readFileSync(path.join(appRoot, 'electron/main.js'), 'utf8'), i = main.indexOf('const AUTOSTART_ARGS'), j = main.indexOf('/** 🌐 Mon site web', i), asked = [];
        const app = { getLoginItemSettings: (o) => { asked.push(o); return { openAtLogin: true }; }, setLoginItemSettings: (o) => { asked.push(o); } };
        const make = (env) => new Function('app', 'process', 'fs', 'path', 'desk', 'APP_TITLE', main.slice(i, j) + '; return { getAutostart, setAutostart };')(app, { platform: 'win32', env, execPath: 'C:\\Temp\\2ab\\LCNDA.exe' }, fs, path, {}, 'LCNDA');
        const args = ['--widgets'], file = 'E:\\Clé\\LCNDA-portable.exe', key = make({ PORTABLE_EXECUTABLE_FILE: file }), installed = make({});
        key.setAutostart(true); key.getAutostart(); installed.setAutostart(false); installed.getAutostart();
        assert.deepEqual(asked, [{ openAtLogin: true, path: file, args }, { path: file, args }, { openAtLogin: false, args }, { args }]);
    });
    await t('widgets au démarrage (Linux) : l’entrée lance bien ce programme-là, même dans un dossier au nom difficile', () => {
        const { linuxAutostartEntry } = require('../electron/desk-widgets');
        /** relit « Exec » comme le dit la norme Desktop Entry : échappements, guillemets, « %% » ; hors guillemets, aucun caractère réservé */
        const read = (entry) => {
            const s = entry.split('\n').find((l) => l.startsWith('Exec=')).slice(5).replace(/\\(.)/g, (m, c) => ({ s: ' ', n: '\n', t: '\t', r: '\r', '\\': '\\' }[c] ?? m));
            const out = []; let cur = '', quoted = false, any = false;
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (quoted) { if (c === '"') quoted = false; else if (c === '\\' && '"`$\\'.includes(s[i + 1])) cur += s[++i]; else cur += c; }
                else if (c === '"') { quoted = any = true; } else if (c === ' ') { if (cur || any) out.push(cur); cur = ''; any = false; }
                else { assert.ok(!/['\\><~|&;$*?#()`]/.test(c), 'caractère réservé hors des guillemets : ' + c); cur += c; }
            }
            if (cur || any) out.push(cur);
            return out.map((a) => a.replace(/%(.)/g, (m, c) => { assert.equal(c, '%', 'code « %' + c + ' »'); return '%'; }));
        };
        for (const exec of ['/opt/LCNDA/lcnda', '/home/zoé/Mes logiciels/LCNDA-1.0 (été).AppImage', '/home/zoe/LCNDA(1).AppImage', '/home/zoe/a&b;c/lcnda', '/home/zoe/100% sûr/lcnda', '/home/zoe/100%/lcnda', '/home/zoe/$x/`y`/lc"nda']) {
            assert.deepEqual(read(linuxAutostartEntry({ exec, args: ['--widgets'] })), [exec, '--widgets']);
        }
    });

    /* ═════ Le PHP livré n'est pas celui des essais : pas d'extension intl (Mac, Linux), extensions à demander une à une (Windows) ═════ */
    /** un PHP sans l'extension intl → {php, args, env}, ou null si elle ne s'enlève pas de celui-ci */
    const phpNoIntl = () => {
        const php = PS.findPhp([PS.devBundledPhp()]), args = PS.phpRuntimeArgs(php), ask1 = (env) => JSON.parse(spawnSync(php, [...args, '-r', 'echo json_encode([extension_loaded("intl"), (string) php_ini_scanned_files()]);'], { encoding: 'utf8', env }).stdout);
        const [has, files] = ask1(process.env); if (!has) return { php, args, env: process.env };
        const d = dir('sans-intl'); for (const f of files.split(',').map((x) => x.trim()).filter(Boolean)) if (!/intl/i.test(path.basename(f))) fs.copyFileSync(f, path.join(d, path.basename(f)));
        const env = { ...process.env, PHP_INI_SCAN_DIR: d }; return ask1(env)[0] ? null : { php, args, env };
    };
    const phpJson = (p, code) => {
        const f = path.join(dir('php-seul'), 'x.php'); fs.writeFileSync(f, `<?php error_reporting(E_ALL & ~E_DEPRECATED); chdir(${JSON.stringify(appRoot)}); require 'lib/bootstrap.php';\n${code}`);
        const r = spawnSync(p.php, [...p.args, f], { encoding: 'utf8', env: { ...p.env, GENEALOGY_DATA_DIR: dir('php-seul-data'), GENEALOGY_SKIP_REFERENCE: '1' }, maxBuffer: 1 << 26 });
        try { return JSON.parse(r.stdout); } catch { throw new Error('PHP : ' + (r.stdout + r.stderr).slice(0, 800)); }
    };
    const bare = phpNoIntl(); if (!bare) console.log('— extension intl impossible à enlever de ce PHP : trois essais sautés');
    if (bare) await t('PHP sans l’extension intl : « Hélène » et « Helene » se retrouvent partout, un vieux GEDCOM garde des accents d’une seule lettre', () => {
        const r = phpJson(bare, `foreach (['annonces', 'listes_donnees', 'pays_memoire', 'exemple', 'donnees_plus', 'adn_livres', 'gedcom', 'atelier'] as $f) { require_once "lib/$f.php"; }
            $s = 'Hélène François Müller Dvořák'; $out = []; foreach (['ann_fold', 'ld_fold', 'pmem_fold', 'exemple_fold', 'dplus_fold', 'adnl_fold', 'nd_fold'] as $f) { $out[$f] = trim($f($s)); }
            echo json_encode([$out, gedcom_ansel_to_utf8("H\\xE2el\\xE1ene MAZAUD"), atelier_unlatex("H{\\\\'e}l{\\\\\`e}ne et Fran\\\\c{c}ois"), Normalizer::normalize("\\xE9")]);`);
        for (const [f, v] of Object.entries(r[0])) assert.equal(v, 'helene francois muller dvorak', f);
        assert.deepEqual(r.slice(1), ['Hélène MAZAUD', 'Hélène et François', false]);
    });
    if (bare) await t('PHP sans l’extension intl : une date s’écrit dans chaque langue de l’app, comme avec elle', () => {
        const code = `$o = []; foreach (glob('assets/i18n/*.json') as $f) { $l = basename($f, '.json'); if (preg_match('/^[a-z]{2,3}$/', $l)) { $o[$l] = [display_date('12/05/1850', '', null, $l), display_date('05/1850', '', null, $l)]; } }
            $long = display_date('12/05/1850', '', ['style' => 'long', 'country' => ''], 'en');
            $_SERVER['HTTP_X_LCNDA_LANG'] = 'sv'; require_once 'lib/semaine.php'; echo json_encode([$o, $long, i18n_lang(), semaine_fr_date('2026-02-12')]);`;
        const [o, long, lang, week] = phpJson(bare, code); assert.deepEqual([lang, week], ['sv', '2026-02-12'], 'pas de mois en français'); assert.ok(Object.keys(o).length > 20); assert.equal(o.sv[0], '1850-05-12'); assert.equal(o.hu[0], '1850. 05. 12.'); assert.match(long, /1850/);
        const full = { php: bare.php, args: bare.args, env: process.env }; if (phpJson(full, 'echo json_encode(extension_loaded("intl"));')) assert.deepEqual(o, phpJson(full, code)[0]);
    });
    if (bare) await t('PHP sans l’extension intl : notre classe Normalizer donne exactement ce que donne celle de PHP', () => {
        const full = { php: bare.php, args: bare.args, env: process.env }; if (!phpJson(full, 'echo json_encode(extension_loaded("intl"));')) return;
        const bad = phpJson(full, `eval('?>' . str_replace(['declare(strict_types=1);', "class_exists('Normalizer', false)", 'final class Normalizer'], ['', 'false', 'final class NotreClasse'], file_get_contents('lib/normalizer.php')));
            $bad = []; for ($c = 0x20; $c < 0xF900; $c++) { if ($c >= 0xAC00 && $c <= 0xDFFF) { continue; } $s = mb_chr($c, 'UTF-8'); $d = Normalizer::normalize($s, Normalizer::FORM_D); if (NotreClasse::normalize($s, 4) !== $d || NotreClasse::normalize($d, 16) !== Normalizer::normalize($d, 16)) { $bad[] = dechex($c); } }
            mt_srand(7); $b = mb_str_split('aeiouAEIOUnsczéèçñöœøđłăơưάήёй', 1, 'UTF-8'); for ($i = 0; $i < 20000; $i++) { $s = ''; for ($k = mt_rand(1, 3); $k > 0; $k--) { $s .= $b[mt_rand(0, count($b) - 1)]; for ($m = mt_rand(0, 3); $m > 0; $m--) { $s .= mb_chr(mt_rand(0x300, 0x36F), 'UTF-8'); } } foreach ([4, 16] as $f) { if (NotreClasse::normalize($s, $f) !== Normalizer::normalize($s, $f)) { $bad[] = bin2hex($s); } } }
            echo json_encode(array_slice($bad, 0, 10));`);
        assert.deepEqual(bad, []);
    });
    await t('Windows : le chiffrement de « Mes clés » et des carnets confidentiels (extension sodium) est demandé au PHP livré', () => {
        const need = { sodium: /\bsodium_[a-z]\w+\s*\(/, curl: /\bcurl_init\s*\(/, zip: /\bnew ZipArchive\b/, gd: /\bimagecreatetruecolor\s*\(/, mbstring: /\bmb_substr\s*\(/, openssl: /\bopenssl_encrypt\s*\(/, fileinfo: /\bnew finfo\b/ };
        const src = fs.readdirSync(path.join(appRoot, 'lib')).filter((f) => f.endsWith('.php')).map((f) => fs.readFileSync(path.join(appRoot, 'lib', f), 'utf8')).join('\n');
        const { extensions } = require('../electron/php-runtimes.json')['win32-x64'];
        assert.deepEqual(Object.keys(need).filter((e) => need[e].test(src) && !extensions.includes(e)), []);
    });
    await t('comparer deux noms sans accents ne dépend pas du système (iconv écrit « H\'el`ene » sur Mac et Windows)', () => {
        // les fichiers connus : tout ce qui n'est pas une lettre ou un chiffre y est ENLEVÉ, ou iconv n'est qu'un secours, ou c'est une adresse déjà publiée (site, balado) ;
        // partout ailleurs, l'apostrophe d'iconv coupe le mot en deux : ascii_fold (lib/text.php)
        const known = ['battue_plus', 'boussole_rues', 'commune_histoire', 'cotes', 'elections', 'enquetes_plus', 'gedcom', 'idees36_a', 'lot10_terre_gens', 'lot9_monde_coutumes', 'podcasts', 'profils', 'recueil_depouillement', 'relations_reseau', 'text', 'tout_chercher_fam', 'website'];
        assert.deepEqual(fs.readdirSync(path.join(appRoot, 'lib')).filter((f) => f.endsWith('.php') && /ASCII\/\/TRANSLIT/.test(fs.readFileSync(path.join(appRoot, 'lib', f), 'utf8'))).map((f) => f.slice(0, -4)).filter((f) => !known.includes(f)), []);
        const php = PS.findPhp([PS.devBundledPhp()]), p = { php, args: PS.phpRuntimeArgs(php), env: process.env };
        assert.deepEqual(phpJson(p, `require_once 'lib/idees36_a.php'; require_once 'lib/idees36_c.php'; require_once 'lib/colis.php'; echo json_encode([i36a_first_match('Helene', 'Hélène'), i36c_fold('Saint-Léonard, Évaux'), colis_file_base(['base' => '', 'to' => 'Hélène Mazaud', 'groups' => []])]);`), [true, ' saint leonard evaux ', 'colis-helene-mazaud']);
    });

    await t('ordre alphabétique (livre de famille, employeurs, éléments cachés, sortes d’étiquettes) : « Élie » est avec les E, pas après Z', () => {
        const php = PS.findPhp([PS.devBundledPhp()]), p = { php, args: PS.phpRuntimeArgs(php), env: process.env };
        const [book, order, jobs, hidden, kinds] = phpJson(p, `init_empty_database(); $pdo = db(); function export_person_allowed(array $p): bool { return true; } // personne de vivant dans cette base
            foreach (['person_select', 'family_book_branch', 'family_book_person_set', 'family_book_life_label', 'automatic_biography', 'export_option_enabled', 'export_privacy_enabled'] as $n) { if (!function_exists($n) && preg_match('/\\nfunction ' . $n . '\\(.*?\\n\\}\\n/s', file_get_contents('api.php'), $m)) { eval($m[0]); } }
            foreach (['VALOMBRE', 'ÉLIE', 'MAZAUD', 'eymard'] as $n) { $pdo->prepare("INSERT INTO persons (first_name, last_name, gender, living_status) VALUES ('Jean', ?, 'male', 'deceased')")->execute([$n]); }
            $q = ['scope' => 'all', 'order' => 'name']; $m = family_book_model($pdo, family_book_options($q), $q);
            $pdo->exec("INSERT INTO employer_records (key, name) VALUES ('zinc', 'Zinc'), ('etain', 'Étain'), ('mine', 'Mine')");
            echo json_encode([array_column($m['index'], 'name'), array_column($m['persons'], 'last_name'), array_column(employer_list_all($pdo, ''), 'name'),
                (function () use ($pdo) { require_once 'lib/visibilite.php'; foreach (['Zinc', 'Étang', 'Mare'] as $n) { $pdo->prepare("INSERT INTO places (name) VALUES (?)")->execute([$n]); vis_set($pdo, ['kind' => 'place', 'id' => (int) $pdo->lastInsertId(), 'confidential' => 1]); }
                    foreach (vis_list($pdo)['groups'] as $g) { if ($g['kind'] === 'place') { return array_column($g['items'], 'title'); } } return []; })(),
                (function () use ($pdo) { require_once 'lib/etiquettes_partout.php'; return array_column(etq_type_list($pdo), 'label'); })()]);`);
        assert.deepEqual(book, ['ÉLIE Jean', 'EYMARD Jean', 'MAZAUD Jean', 'VALOMBRE Jean']); assert.deepEqual(order, ['ÉLIE', 'eymard', 'MAZAUD', 'VALOMBRE']); assert.deepEqual(jobs, ['Étain', 'Mine', 'Zinc']); assert.deepEqual(hidden, ['Étang', 'Mare', 'Zinc']);
        assert.ok(kinds.indexOf('Éléments de l’Atelier') > 0 && kinds.indexOf('Éléments de l’Atelier') < kinds.indexOf('Familles'), kinds.join(' | '));
    });

    await t('app fermée pendant la première préparation des villes du monde : le morceau laissé est effacé à la préparation suivante', async () => {
        const root = dir('monde-app'), data = dir('monde-data'), ref = path.join(root, 'data/reference'), cache = path.join(data, 'cache'); fs.mkdirSync(ref, { recursive: true }); fs.mkdirSync(cache, { recursive: true });
        for (const f of ['geo-mc.sqlite.gz', 'catalogue.json']) fs.copyFileSync(path.join(appRoot, 'data/reference', f), path.join(ref, f)); // Monaco seul : quelques secondes au lieu d'une minute
        fs.writeFileSync(path.join(cache, 'world-pays-br-1a2b3c.tmp'), 'morceau'); fs.writeFileSync(path.join(cache, 'note.tmp'), 'autre chose');
        const php = PS.findPhp([PS.devBundledPhp()]), f = path.join(root, 'x.php'), q = (x) => JSON.stringify(x);
        fs.writeFileSync(f, `<?php error_reporting(E_ALL & ~E_DEPRECATED); const APP_ROOT = ${q(root)}; const DATA_DIR = ${q(data)}; const SHARED_DATA_DIR = ${q(data)}; require ${q(path.join(appRoot, 'lib/text.php'))}; require ${q(path.join(appRoot, 'lib/reference.php'))};
            prepare_world_reference(); $w = world_reference(); echo json_encode([$w ? (int) $w->query("SELECT COUNT(*) FROM world_places WHERE country_code='MC'")->fetchColumn() : -1]);`);
        const env = { ...process.env, GENEALOGY_DATA_DIR: data }; delete env.GENEALOGY_SKIP_REFERENCE;
        const r = spawnSync(php, [...PS.phpRuntimeArgs(php), f], { encoding: 'utf8', env }); const left = fs.readdirSync(cache).filter((x) => /\.(tmp|part)$/.test(x));
        assert.ok(JSON.parse(r.stdout)[0] > 0, r.stdout + r.stderr); assert.deepEqual(left, ['note.tmp']);
    });

    /* ═════ Convertir une vidéo (FFmpeg déjà installé) ═════ */
    const F = require('../electron/ffmpeg');
    const real = (await F.detect()).path || '';
    const made = (args, name) => { const f = path.join(dir('video'), name); const r = spawnSync(real, ['-hide_banner', '-loglevel', 'error', '-y', ...args, f]); assert.equal(r.status, 0, String(r.stderr)); return new Uint8Array(fs.readFileSync(f)); };
    if (!real) console.log('— FFmpeg absent : essais avec de vraies vidéos sautés');
    if (real) await t('convertir : une vidéo aux dimensions impaires devient un MP4 (largeur et hauteur paires)', async () => {
        for (const [size, height] of [['161x121', 0], ['160x121', 720]]) {
            const r = await F.toMp4(made(['-f', 'lavfi', '-i', `testsrc=size=${size}:duration=1:rate=5`, '-c:v', 'libvpx'], 'impaire.webm'), { ext: 'webm', height, quality: 3 });
            assert.equal(r.ok, true, `${size} : ${r.error}`);
        }
    });
    /** trois textes qui ne sont pas des vidéos mais donnent une adresse, et ce qui a été demandé à cette adresse pendant `job(textes)` */
    const askedDuring = async (job) => {
        const asked = [], s = http.createServer((q, r) => { asked.push(q.url); r.statusCode = 404; r.end(); });
        await new Promise((r) => s.listen(0, '127.0.0.1', r));
        const u = `http://127.0.0.1:${s.address().port}`;
        const texts = [`<?xml version="1.0"?><MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT5S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"><Period><AdaptationSet mimeType="video/mp4"><Representation id="1" bandwidth="1000"><BaseURL>${u}/a.mp4</BaseURL></Representation></AdaptationSet></Period></MPD>`,
            `#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\n${u}/b.ts\n#EXT-X-ENDLIST\n`, `ffconcat version 1.0\nfile '${u}/c.mp4'\n`];
        try { await job(texts); } finally { s.closeAllConnections(); s.close(); }
        return asked;
    };
    if (real) await t('convertir : un fichier qui n’est pas une vidéo est refusé, sans rien demander au réseau', async () => {
        assert.deepEqual(await askedDuring(async (texts) => { for (const x of texts) for (const ext of ['mp4', 'avi']) assert.equal((await F.toMp4(new Uint8Array(Buffer.from(x)), { ext })).ok, false); }), []);
    });
    /** les trois endroits où PHP appelle FFmpeg sur un média : aperçu léger, copie pour le site, vignette de la carte de photos → [aperçu fait ?, octets de la copie, octets de la vignette] */
    const phpVideo = (bytes) => new Promise((done, bad) => {
        const d = fs.mkdtempSync(path.join(dir('php-video'), 'v')), php = bundledPhp() || PS.findPhp([]); fs.mkdirSync(path.join(d, 'media')); fs.writeFileSync(path.join(d, 'media', 'film.mp4'), bytes);
        fs.writeFileSync(path.join(d, 'x.php'), `<?php function json_response($a, $c = 200) { exit(json_encode($a)); } const APP_ROOT = ${JSON.stringify(appRoot)}; const DATA_DIR = __DIR__; const SHARED_DATA_DIR = __DIR__; const MEDIA_DIR = __DIR__ . '/media';
            foreach (['media_limits', 'outils_v3a', 'website', 'photomaps'] as $f) { require_once APP_ROOT . "/lib/$f.php"; }
            try { $made = ov3a_proxy_make('media/film.mp4')['made']; } catch (RuntimeException $e) { $made = false; }
            $copy = website_av_clean(MEDIA_DIR . '/film.mp4', 'mp4', website_av_ffmpeg());
            $p = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
            $p->exec("CREATE TABLE media(id INTEGER PRIMARY KEY, title TEXT, filename TEXT, original_filename TEXT, media_type TEXT, mime TEXT, thumbnail TEXT, media_date TEXT, latitude REAL, longitude REAL); INSERT INTO media(id, title, filename, media_type) VALUES(1, 'Film', 'film.mp4', 'video')");
            register_shutdown_function(static function () use ($made, $copy) { while (ob_get_level()) { ob_end_clean(); } $t = glob(DATA_DIR . '/' . PHOTOMAP_THUMB_DIR . '/m1-*.jpg'); echo json_encode([$made, strlen((string) $copy), $t ? filesize($t[0]) : 0]); });
            ob_start(); pm_thumb($p, 1);`);
        const c = spawn(php, [...PS.phpRuntimeArgs(php), path.join(d, 'x.php')], { cwd: appRoot }); let o = '', e = '';
        c.stdout.on('data', (b) => { o += b; }); c.stderr.on('data', (b) => { e += b; });
        c.on('close', () => { try { done(JSON.parse(o)); } catch { bad(new Error('PHP : ' + (o + e).slice(0, 800))); } });
    });
    if (real) await t('vidéo reçue (paquet, partage) : aperçu léger, vignette et copie pour le site marchent, et un fichier qui n’en est pas une ne demande rien au réseau', async () => {
        const [light, copy, thumb] = await phpVideo(Buffer.from(made(['-f', 'lavfi', '-i', 'testsrc=size=160x120:duration=2:rate=10', '-c:v', 'mpeg4'], 'film.mp4')));
        assert.equal(light, true, 'aperçu léger'); assert.ok(copy > 1000, 'copie pour le site'); assert.ok(thumb > 300, 'vignette');
        assert.deepEqual(await askedDuring(async (texts) => { for (const x of texts) assert.deepEqual(await phpVideo(Buffer.from(x)), [false, 0, 0]); }), []);
    });
    await t('convertir : l’app fermée pendant une conversion n’en laisse rien (programme arrêté, copie de la vidéo effacée)', async () => {
        if (process.platform === 'win32') return;
        const d = dir('quitte'), bin = path.join(d, 'bin'); fs.mkdirSync(bin);
        fs.writeFileSync(path.join(bin, 'ffmpeg'), '#!/bin/sh\ncase "$*" in *-version*) echo "ffmpeg version 9.9 essai";; *-encoders*) echo " V..... libx264 H.264"; echo " A..... aac AAC";; *) echo $$ > "$TMPDIR/numero"; exec sleep 60;; esac\n', { mode: 0o755 });
        const child = spawn(process.execPath, ['-e', `const F = require(${JSON.stringify(path.join(appRoot, 'electron/ffmpeg'))}); F.toMp4(new Uint8Array(1000), { ext: 'webm' }).catch(() => {});
            const go = setInterval(() => { if (require('fs').existsSync(process.env.TMPDIR + '/numero')) { clearInterval(go); F.stop?.(); process.exit(0); } }, 30);`], { env: { ...process.env, TMPDIR: d, PATH: bin + path.delimiter + process.env.PATH }, stdio: 'ignore' });
        await new Promise((r) => child.on('exit', r)); await sleep(150);
        const pid = Number(fs.readFileSync(path.join(d, 'numero'), 'utf8'));
        const alive = /^\s*[^Z\s]/.test(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout || ''); // Z : arrêté, pas encore ramassé par le système
        if (alive) process.kill(pid, 'SIGKILL');
        assert.equal(alive, false, 'programme arrêté');
        assert.deepEqual(fs.readdirSync(d).filter((f) => f.startsWith('lcnda-ffmpeg-')), []);
        assert.match(fs.readFileSync(path.join(appRoot, 'electron/main.js'), 'utf8'), /app\.on\('will-quit', \(\) => ffmpeg\.stop\(\)\)/, 'main.js l’appelle en quittant');
    });
    await t('convertir : dossier temporaire inutilisable (disque plein, droits) = une réponse, pas une exception', async () => {
        const r = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(path.join(appRoot, 'electron/ffmpeg'))}).toMp4(new Uint8Array(10), {}).then((r) => console.log(JSON.stringify(r)));`], { env: { ...process.env, TMPDIR: '/nulle/part', TEMP: '/nulle/part', TMP: '/nulle/part' }, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr); assert.equal(JSON.parse(r.stdout).ok, false);
    });

    /* ═════ Dossiers choisis par la personne ═════ */
    const I = require('../electron/import-folder');
    await t('ouvrir un dossier : une application macOS reste refusée quelle que soit la façon d’écrire son chemin', async () => {
        const d = dir('dossiers'); fs.mkdirSync(path.join(d, 'Calcul.app', 'Contents'), { recursive: true }); fs.mkdirSync(path.join(d, 'Photos d’été'));
        fs.symlinkSync(path.join(d, 'Calcul.app'), path.join(d, 'Mariage'), 'junction');
        for (const p of ['Calcul.app', 'Calcul.app/', 'Calcul.app/.', 'Calcul.app/Contents/..', 'Mariage']) assert.equal(I.isPlainFolderName(`${d}/${p}`, 'darwin'), false, p);
        assert.equal(I.isPlainFolderName(path.join(d, 'Photos d’été'), 'darwin'), true);
        assert.equal(I.isPlainFolderName(path.join(d, 'Calcul.app', 'Contents'), 'darwin'), true, 'un dossier à l’intérieur se montre');
    });
    await t('importer un dossier : un disque entier choisi par erreur n’est pas parcouru jusqu’au bout', async () => {
        const d = dir('disque');
        for (let i = 0; i < 14; i++) { const s = path.join(d, `d${i}`); fs.mkdirSync(s); for (let k = 0; k < 1000; k++) fs.writeFileSync(path.join(s, `${k}.txt`), ''); }
        const r = I.scanFolder(d);
        assert.equal(r.files.length, 2000); assert.equal(r.skipped.length, 10000);
        assert.ok(r.skipped.every((x) => /plus de 2000 fichiers/.test(x.why)), 'la raison est dite');
    });

    await t('porte du wifi : l’adresse de la vraie carte réseau, pas celle d’une machine virtuelle, d’un conteneur ou d’un VPN', async () => {
        const { pickLanAddress } = require('../electron/lan-gate');
        const v4 = (address, mac = 'aa:bb:cc:00:00:01') => [{ address, mac, internal: false, cidr: address + '/24' }];
        for (const [name, mac] of [['vEthernet (WSL (Hyper-V firewall))'], ['VirtualBox Host-Only Ethernet Adapter'], ['Ethernet 3', '0a:00:27:00:00:0c'], ['VMware Network Adapter VMnet8'], ['docker0'], ['br-1a2b3c'], ['virbr0'], ['utun4'], ['tun0'], ['wg0']]) {
            assert.equal(pickLanAddress({ [name]: v4('172.29.80.1', mac), 'Wi-Fi': v4('192.168.1.20') }).ip, '192.168.1.20', name);
            assert.equal(pickLanAddress({ [name]: v4('172.29.80.1', mac), en0: [{ address: 'fd00::7', internal: false, cidr: 'fd00::7/64' }] }).ip, 'fd00::7', name);
        }
        assert.equal(pickLanAddress({ Ethernet: v4('192.168.1.21'), 'Wi-Fi': v4('192.168.1.20') }).ip, '192.168.1.21', 'deux vraies cartes : l’ordre du système');
        assert.equal(pickLanAddress({ 'vEthernet (Wi-Fi)': v4('192.168.1.20') }).ip, '192.168.1.20', 'rien d’autre : celle-là');
    });

    /* ═════ Le vrai electron/main.js, avec un faux Electron (tests/lib/faux-electron.js) : les liens et la fermeture ═════ */
    const { findPhp, devBundledPhp } = require('../electron/php-server');
    const php = findPhp([devBundledPhp()]);
    if (!php) console.log('— PHP absent : essais de la fermeture sautés');
    /** l'app lancée ; do(ordre), seen(clé) : ce qui s'est passé, until(fn), php() : ses PHP encore en marche */
    const startApp = async (name, env = {}, { config, ready = 'page' } = {}) => {
        const data = dir('app-' + name), msgs = []; let out = '', rest = '';
        if (config) fs.writeFileSync(path.join(data, 'config.json'), JSON.stringify(config));
        const child = spawn(process.execPath, [path.join(__dirname, 'lib/faux-electron.js'), appRoot], { env: { ...process.env, CARNET_USER_DATA_DIR: data, LCNDA_NO_WORLD_FETCH: '1', GENEALOGY_SKIP_REFERENCE: '1', ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
        child.stdout.on('data', (d) => { rest += d; for (let i; (i = rest.indexOf('\n')) >= 0;) { const l = rest.slice(0, i); rest = rest.slice(i + 1); if (l.startsWith('@@')) msgs.push(JSON.parse(l.slice(2))); else out += l + '\n'; } });
        child.stderr.on('data', (d) => { out += d; }); child.stdin.on('error', () => {});
        const a = { msgs, gone: false, do: (o) => child.stdin.write(JSON.stringify(o) + '\n'), seen: (k) => msgs.filter((m) => k in m) };
        child.on('exit', () => { a.gone = true; });
        a.until = async (fn, ms = 60000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await sleep(40); return !!fn(); };
        a.php = () => { try { const p = JSON.parse(fs.readFileSync(path.join(data, 'php-en-cours.json'), 'utf8')).php; return p.filter((x) => { try { process.kill(x.pid, 0); return true; } catch { return false; } }).map((x) => x.pid); } catch { return []; } };
        a.kill = () => { const left = a.php(); child.kill('SIGKILL'); for (const pid of left) { try { process.kill(pid, 'SIGKILL'); } catch { /* déjà fini */ } } };
        process.on('exit', a.kill);
        assert.ok(await a.until(() => a.seen(ready).length || a.gone, 120000) && !a.gone, 'app lancée\n' + out);
        await sleep(300);
        return a;
    };
    if (php && (!ONLY || 'liens quitter'.includes(ONLY.toLowerCase()))) {
        let a = await startApp('un');
        await t('liens : une adresse e-mail, avec ou sans objet, un ou plusieurs destinataires, ouvre la messagerie ; rien d’autre que le web et le courrier ne sort', async () => {
            const mails = ['mailto:archives@exemple.fr', 'mailto:mairie%40exemple.fr?subject=Demande', 'mailto:a%40exemple.fr,b%40exemple.fr?subject=Cousinade', 'mailto:?bcc=a%40exemple.fr&subject=x', 'https://exemple.fr/page?a=1'];
            const never = ['file:///etc/passwd', 'smb://exemple.fr/x', 'javascript:1', 'ms-settings:'];
            for (const lien of [...mails, ...never]) a.do({ lien });
            assert.ok(await a.until(() => a.seen('lien').length === mails.length + never.length, 10000));
            assert.deepEqual(a.seen('dehors').map((m) => m.dehors), mails);
            assert.ok(a.seen('lien').every((m) => m.retenu), 'la fenêtre de l’app n’y va jamais elle-même');
        });
        await t('quitter avec une saisie pas encore enregistrée : la question est posée ; « Rester » laisse l’app en marche, et on peut quitter ensuite', async () => {
            a.do({ modifiee: true, reponse: 0 }); a.do({ quitter: true });
            assert.ok(await a.until(() => a.seen('reste').length, 20000), 'la page est restée');
            assert.deepEqual(a.seen('boite')[0], { boite: 'Partir sans enregistrer ?', boutons: ['Rester', 'Partir sans enregistrer'] });
            await sleep(1500);
            assert.equal(a.gone, false); assert.equal(a.php().length, 4, 'PHP est toujours là : on peut enregistrer');
            a.do({ modifiee: false }); a.do({ quitter: true });
            assert.ok(await a.until(() => a.gone, 60000), 'puis l’app se ferme'); assert.deepEqual(a.php(), []);
        });
        a.kill(); a = await startApp('deux', { FAUX_SAUVEGARDE_MS: '1500' });
        a.do({ motDeLaFin: true }); a.do({ quitter: true });
        await a.until(() => a.seen('sauvegarde').length || a.gone, 60000); await sleep(200); a.do({ quitter: true });
        await a.until(() => a.gone, 60000);
        await t('quitter deux fois : la sauvegarde de fermeture se finit, aucun PHP ne reste derrière', async () => {
            assert.deepEqual(a.seen('sauvegarde').map((m) => m.sauvegarde), ['début', 'fin']); assert.deepEqual(a.php(), []); assert.equal(a.seen('parti').length, 1);
        });
        await t('quitter : ce que la page enregistre en se fermant arrive encore (PHP s’arrête après les fenêtres)', async () => { assert.deepEqual(a.seen('dernier'), [{ dernier: 200 }]); });
        a.kill(); a = await startApp('trois', { FAUX_PREPARATION_MS: '1500', FAUX_SAUVEGARDE_MS: '300' }, { config: { deskWidgets: { calc: { open: true }, today: { open: true } } }, ready: 'base' });
        a.do({ quitter: true });
        await a.until(() => a.gone, 60000);
        await t('quitter pendant la mise à jour de la base : elle se finit, puis la sauvegarde ; aucune fenêtre ni aucun widget ne s’ouvre entre-temps', async () => {
            assert.deepEqual(a.msgs.map((m) => m.base || m.sauvegarde).filter(Boolean), ['début', 'fin', 'début', 'fin']);
            assert.deepEqual(a.seen('page'), []); assert.deepEqual(a.php(), []); assert.equal(a.seen('parti').length, 1);
        });
        a.kill();
    }

    void COOKIE;
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`\n${passed} ✓  ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
