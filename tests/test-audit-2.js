'use strict';
/**
 * Essais de l'app de bureau (electron/) et de ce qui est livré avec elle : un essai par défaut corrigé, chacun échouait avant.
 * Rien d'extérieur : dossiers temporaires, serveurs locaux, aucun appel à Internet.   node tests/test-audit-2.js [mot du nom]
 */
const assert = require('node:assert/strict');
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

    /* ═════ Convertir une vidéo (FFmpeg déjà installé) ═════ */
    const { spawnSync, spawn } = require('node:child_process');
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
    if (real) await t('convertir : un fichier qui n’est pas une vidéo est refusé, sans rien demander au réseau', async () => {
        const asked = [], s = http.createServer((q, r) => { asked.push(q.url); r.statusCode = 404; r.end(); });
        await new Promise((r) => s.listen(0, '127.0.0.1', r));
        const u = `http://127.0.0.1:${s.address().port}`;
        const texts = [`<?xml version="1.0"?><MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT5S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"><Period><AdaptationSet mimeType="video/mp4"><Representation id="1" bandwidth="1000"><BaseURL>${u}/a.mp4</BaseURL></Representation></AdaptationSet></Period></MPD>`,
            `#EXTM3U\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\n${u}/b.ts\n#EXT-X-ENDLIST\n`, `ffconcat version 1.0\nfile '${u}/c.mp4'\n`];
        try { for (const x of texts) for (const ext of ['mp4', 'avi']) assert.equal((await F.toMp4(new Uint8Array(Buffer.from(x)), { ext })).ok, false); } finally { s.closeAllConnections(); s.close(); }
        assert.deepEqual(asked, []);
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

    void COOKIE;
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`\n${passed} ✓  ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
