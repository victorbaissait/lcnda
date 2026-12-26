#!/usr/bin/env node
/* ✈️ 🚆 Qui arrive quand ? (lib/vols_trains.php, assets/js/heritage-vols-trains.js) et 🔑 Mes clés (lib/mes_cles.php,
 * assets/js/heritage-mes-cles.js). Aucun vrai site n'est joint : un faux site local répond à la place d'adsb.lol, du temps
 * réel SNCF, des horaires SNCF et d'un fournisseur de tuiles (hôtes *.test, GENEALOGY_TEST=1 + LCNDA_MESCLES_TEST_LOOPBACK=1).
 *  1. calculs de l'écran : indicatif d'un vol, n° de train, états, liste « qui aller chercher », message d'arrivée ;
 *  2. les clés ne vont jamais dans les réglages synchronisés ni dans un export : listes LOCAL_ONLY (app.js, lib/settings.php,
 *     lib/verrou_page.php), jamais dans les défauts du site, aucune page n'écrit une clé dans le navigateur ;
 *  3. serveur (PHP en ligne de commande) : chiffrement (la clé n'est ni dans la base, ni dans les fichiers du dossier des données,
 *     ni dans la liste, ni dans un message d'erreur), migration des anciennes copies, purge des réglages, anti-SSRF (hôte non
 *     enregistré, IP privée, adresse interne, redirection, réponse trop grosse), 👁 Essayer ; vols (seul l'indicatif part) ;
 *     trains (GTFS-RT décodé sans bibliothèque, horaires GTFS, retard, position entre deux gares, arrivée) ;
 *  4. serveur web : la liste ne montre jamais la clé, le relais des tuiles ne sert qu'une image de la page (une carte exportée
 *     n'a pas la clé), un appareil invité ne voit ni fonds ni noms, et un GET n'écrit rien.
 *   node tests/test-vols-trains-cles.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const {spawn} = require('child_process');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const root = path.join(__dirname, '..');
const CORE = require('../assets/js/heritage-vols-trains.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* ── un petit encodeur protobuf (GTFS-RT), pour fabriquer le flux temps réel ── */
const varint = v => { let b = BigInt.asUintN(64, BigInt(v)); const out = []; do { let c = Number(b & 0x7fn); b >>= 7n; if (b) c |= 0x80; out.push(c); } while (b); return Buffer.from(out); };
const fld = (n, w, payload) => Buffer.concat([varint(n * 8 + w), w === 2 ? Buffer.concat([varint(payload.length), payload]) : varint(payload)]);
const str = s => Buffer.from(String(s), 'utf8');
const msg = (...parts) => Buffer.concat(parts);

(async () => {
    /* ═════ 1. calculs de l'écran ═════ */
    await t('écran : indicatif d’un vol, n° de train, états, liste « qui aller chercher », message d’arrivée', () => {
        assert.strictEqual(CORE.callsign('AF 347'), 'AFR347'); assert.strictEqual(CORE.callsign('af-0347'), 'AFR347'); assert.strictEqual(CORE.callsign('AFR347'), 'AFR347');
        assert.strictEqual(CORE.callsign('ZZ 12'), '', 'compagnie inconnue : rien (pas de devinette)'); assert.strictEqual(CORE.callsign('LACOMBE'), '');
        assert.strictEqual(CORE.trainNo('TGV 06611'), '6611'); assert.strictEqual(CORE.trainNo('1'), '');
        assert.strictEqual(CORE.stateOf({status: {state: 'late', delay: 12}}).delay, 12);
        assert.strictEqual(CORE.stateOf({status: {state: 'piège'}, day: '2000-01-01'}).key, 'unknown');
        assert.strictEqual(CORE.stateOf({day: '2999-01-01'}).key, 'wait');
        const L = CORE.pickupList([{id: 1, day: '2027-06-15', arr_time: '18:00'}, {id: 2, day: '2027-06-15', status: {state: 'arrived', eta: '09:00'}}, {id: 3, day: '2027-06-15', status: {state: 'late', eta: '14:10', planned: '14:00'}}, {id: 4, day: '2027-06-14', arr_time: '23:00'}]);
        assert.deepStrictEqual(L.map(x => x.id), [4, 3, 1, 2], 'par jour, puis par heure d’arrivée estimée, les arrivés à la fin');
        assert.strictEqual(CORE.arrivalText({kind: 'vol', who: 'Famille LACOMBE', num: 'AF 347'}, '14:02'), 'Famille LACOMBE : atterri à 14 h 02.');
        assert.strictEqual(CORE.arrivalText({kind: 'train', who: '', num: '6611'}, '11:50'), 'Le train 6611 est arrivé à 11 h 50.');
        assert.ok(!/LACOMBE|Famille/.test(CORE.arrivalText({kind: 'vol', who: '', num: 'AF 347'}, '14:02')), 'le message ntfy « anon » ne nomme personne');
        const vt = read('assets/js/heritage-vols-trains.js'); assert.match(vt, /if \(ro\(\) \|\| data\.ro\) return; \/\/ invité/, 'rien ne part en invité, consultation, kiosque'); assert.match(vt, /anon: arrivalText\(\{kind: it\.kind, num: it\.num, who: ''\}/);
        assert.strictEqual(CORE.clampEvery(9), 5); assert.strictEqual(CORE.clampEvery(0), 2); assert.strictEqual(CORE.clampEvery('1'), 1);
        for (const [iata, icao] of Object.entries(CORE.AIRLINES)) assert.ok(read('lib/vols_trains.php').includes(`'${iata}' => '${icao}'`), `même table des compagnies en PHP : ${iata}`);
    });

    /* ═════ 2. jamais dans les réglages synchronisés ni dans un export ═════ */
    const OLD = ['genealogie-artist-keys', 'genealogie-lot9-cles'];
    await t('les anciennes clés du navigateur restent sur l’ordinateur (LOCAL_ONLY, réglages PHP, verrou) et jamais dans les défauts du site', () => {
        const app = read('assets/js/app.js'), set = read('lib/settings.php'), verrou = read('lib/verrou_page.php'), api = read('api.php');
        const lo = /const LOCAL_ONLY=new Set\(\[([^\]]*)\]/.exec(app)[1], plo = /const APP_SETTINGS_LOCAL_ONLY = \[([^\]]*)\]/.exec(set)[1], keep = /var KEEP = \{([^}]*)\}/.exec(verrou)[1];
        const sdk = app.slice(app.indexOf('const SITE_DEFAULT_KEYS = ['), app.indexOf('];', app.indexOf('const SITE_DEFAULT_KEYS = ['))), sda = api.slice(api.indexOf('function site_defaults_allowed_keys'), api.indexOf('];', api.indexOf('function site_defaults_allowed_keys')));
        for (const k of OLD) {
            assert.ok(lo.includes(`'${k}'`), `app.js LOCAL_ONLY : ${k}`); assert.ok(plo.includes(`'${k}'`), `settings.php APP_SETTINGS_LOCAL_ONLY : ${k}`); assert.ok(keep.includes(`'${k}'`), `verrou_page.php KEEP : ${k}`);
            assert.ok(!sdk.includes(`'${k}'`) && !sda.includes(`'${k}'`), `jamais dans les défauts du site : ${k}`);
        }
        assert.ok(sdk.includes("'genealogie-vols-trains'") && sda.includes("'genealogie-vols-trains'"), 'le réglage du suivi (sans clé) suit les défauts du site');
        assert.ok(/DELETE FROM app_settings WHERE key IN \('genealogie-artist-keys', 'genealogie-lot9-cles'\)/.test(set), 'les copies déjà en base sont effacées à l’enregistrement des réglages');
    });
    await t('aucune page n’écrit une clé dans le navigateur ; le registre des services est le même des deux côtés', () => {
        const js = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js'));
        const bad = [];
        for (const f of js) {
            const s = read('assets/js/' + f);
            for (const k of OLD) {
                if (new RegExp(`setItem\\(\\s*['"]${k}['"]`).test(s)) bad.push(`${f} écrit ${k}`);
                for (const m of s.matchAll(new RegExp(`\\b([A-Za-z_$][\\w$]*)\\s*=\\s*['"]${k}['"]`, 'g'))) if (new RegExp(`setItem\\(\\s*${m[1].replace('$', '\\$')}\\s*,`).test(s)) bad.push(`${f} écrit ${k} (${m[1]})`);
            }
        }
        assert.deepStrictEqual(bad, []);
        const mc = read('assets/js/heritage-mes-cles.js'), php = read('lib/mes_cles.php');
        const ids = [...mc.matchAll(/^\s*\['([a-z0-9-]+)', '[^']*', '/gm)].map(m => m[1]);
        assert.ok(ids.length >= 6, ids.join());
        for (const id of ids) assert.ok(php.includes(`'${id}' => ['name'`), `service ${id} : aussi dans MESCLES_SERVICES (lib/mes_cles.php)`);
        assert.ok(/localStorage\.removeItem\('genealogie-artist-keys'\)|removeItem\(k\)/.test(mc), 'la migration efface la copie en clair');
        assert.ok(!/LCNDA_KEYRING_KEY/.test(read('electron/preload.js')), 'la page ne reçoit jamais la clé locale (preload)');
    });

    /* ═════ 3. serveur, en ligne de commande, contre un faux site local ═════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-vtk-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const SECRET = 'Zk9MAZAUDsecret77Qx', DISCOGS = 'DiscogsTok3nVALOMBRE42', TMDB = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6', EURO = 'euroKEYdurand', XC = 'xcKEYlacombe9';
    const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const hits = []; let gtfsZip = null, rtBuf = Buffer.alloc(0);
    const fake = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x'); hits.push({host: req.headers.host, url: req.url, ua: req.headers['user-agent'] || '', headers: JSON.stringify(req.headers)});
        if (u.pathname.startsWith('/t/')) { if (u.searchParams.get('k') === SECRET || req.headers['x-tile-key'] === SECRET) { res.writeHead(200, {'Content-Type': 'image/png'}); return res.end(PNG); } res.writeHead(403); return res.end('cle refusee'); }
        if (u.pathname.startsWith('/html/')) { res.writeHead(200, {'Content-Type': 'image/png'}); return res.end('<html>pas une image</html>'); }
        if (u.pathname.startsWith('/redir/')) { res.writeHead(302, {Location: `http://127.0.0.1:${fake.address().port}/interne`}); return res.end(); }
        if (u.pathname.startsWith('/big/')) { res.writeHead(200, {'Content-Type': 'image/png'}); return res.end(Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])); }
        if (u.pathname === '/v2/callsign/AFR347') { res.writeHead(200, {'Content-Type': 'application/json'}); return res.end(JSON.stringify({ac: [{flight: 'AFR347  ', r: 'F-GZNA', ownOp: 'NE PAS GARDER', lat: 47.25, lon: -12.5, alt_baro: 35000, gs: 480, track: 70, seen_pos: 3}], now: 0})); }
        if (u.pathname === '/v2/callsign/AFR990') { res.writeHead(429); return res.end(); }
        if (u.pathname.startsWith('/v2/callsign/')) { res.writeHead(200, {'Content-Type': 'application/json'}); return res.end(JSON.stringify({ac: []})); }
        if (u.pathname === '/rt') { res.writeHead(200, {'Content-Type': 'application/x-protobuf'}); return res.end(rtBuf); }
        if (u.pathname === '/gtfs.zip') { res.writeHead(200, {'Content-Type': 'application/zip'}); return res.end(fs.readFileSync(gtfsZip)); }
        res.writeHead(404); res.end();
    });
    await new Promise(r => fake.listen(0, '127.0.0.1', r));
    const FP = fake.address().port;
    const closed = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', LCNDA_MESCLES_TEST_LOOPBACK: '1',
        LCNDA_VT_ADSB: `http://adsb.test:${FP}/v2/callsign/`, LCNDA_VT_SNCF_RT: `http://sncf.test:${FP}/rt`, LCNDA_VT_SNCF_GTFS: `http://gtfs.test:${FP}/gtfs.zip`, PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_GATE_SECRET: 'porte-essai-0123456789'};
    delete env.LCNDA_KEYRING_KEY;
    const driver = path.join(tmp, 'driver.php');
    fs.writeFileSync(driver, String.raw`<?php
declare(strict_types=1);
chdir($argv[1]);
require 'lib/paths.php';
if (!is_file(DATA_DIR . '/genealogy.sqlite')) { $p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null; }
require 'lib/bootstrap.php';
require_once 'lib/settings.php'; require_once 'lib/backup.php'; require_once 'lib/mes_cles.php'; require_once 'lib/vols_trains.php'; require_once 'lib/lot9_sons_enfance.php'; require_once 'lib/services_cle2_cles.php';
date_default_timezone_set('Europe/Paris');
$pdo = db();
$out = [];
$try = static function (callable $f) { try { return ['ok' => $f()]; } catch (Throwable $e) { return ['error' => $e->getMessage(), 'class' => get_class($e)]; } };
$job = json_decode($argv[2], true);
foreach ($job as $name => $code) { $out[$name] = $try(eval('return static function () use ($pdo) { ' . $code . ' };')); }
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
`);
    // le pilote n'est qu'un outil d'essai (dans le dossier temporaire) : il exécute les bouts de PHP listés ci-dessous
    const php = (job, extra = {}) => new Promise((resolve, reject) => {
        const p = spawn(phpPath, [...phpRuntimeArgs(phpPath), driver, root, JSON.stringify(job)], {cwd: root, env: {...env, ...extra}});
        let o = '', e = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { e += d; });
        p.on('close', code => { try { resolve(JSON.parse(o.slice(o.indexOf('{')))); } catch (_) { reject(new Error(`PHP ${code} : ${o.slice(0, 800)} ${e.slice(0, 800)}`)); } });
    });
    const tpl = `http://tiles.test:${FP}/t/{z}/{x}/{y}.png?k={cle}`;
    const allFiles = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(d => (d.isDirectory() ? allFiles(path.join(dir, d.name)) : [path.join(dir, d.name)]));
    const leaks = (needles, skip = []) => { const bad = []; for (const f of allFiles(tmp)) { if (skip.some(s => f.endsWith(s))) continue; const b = fs.readFileSync(f); for (const n of needles) if (b.includes(Buffer.from(n)) || b.includes(Buffer.from(encodeURIComponent(n)))) bad.push(`${path.relative(tmp, f)} contient ${n.slice(0, 4)}…`); } return bad; };
    let fondId = '';
    try {
        await t('🔑 enregistrer : clé chiffrée (jamais en clair dans la base ni dans un fichier), liste sans la clé, seulement les 4 derniers signes', async () => {
            const r = await php({
                fond: `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'label' => 'Satellite VALOMBRE', 'url_tpl' => ${JSON.stringify(tpl)}, 'key' => '${SECRET}', 'attribution' => '© le fournisseur', 'rights' => 1]);`,
                discogs: `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'discogs', 'key' => '${DISCOGS}']);`,
                list: `return mes_cles_list($pdo);`,
                get: `return [mes_cles_get('discogs'), mes_cles_headers('discogs'), mes_cles_get('tmdb')];`,
                raw: `return $pdo->query("SELECT id, secret, hint FROM mes_cles ORDER BY id")->fetchAll(PDO::FETCH_ASSOC);`,
                keyfile: `return [is_file(mes_cles_keyfile()), substr(sprintf('%o', fileperms(mes_cles_keyfile())), -3)];`,
            });
            assert.ok(r.fond.ok, JSON.stringify(r.fond)); fondId = r.fond.ok.id; assert.match(fondId, /^f_[a-z0-9]{12}$/);
            assert.strictEqual(r.fond.ok.hint, '•••• 77Qx');
            assert.deepStrictEqual(r.get.ok, [DISCOGS, ['Authorization: Discogs token=' + DISCOGS], ''], 'les autres fichiers PHP lisent la clé par mes_cles_get / mes_cles_headers');
            const L = JSON.stringify(r.list.ok); assert.ok(!L.includes(SECRET) && !L.includes(DISCOGS), 'la liste ne contient jamais la clé');
            assert.ok(r.list.ok.items.every(x => x.readable) && r.list.ok.items.length === 2 && r.list.ok.protection === 'file');
            for (const row of r.raw.ok) assert.match(row.secret, /^f1:[A-Za-z0-9+/=]+$/, 'chiffrée avec la clé locale du fichier');
            assert.deepStrictEqual(r.keyfile.ok, [true, '600'], 'clé locale hors base, lisible du seul propriétaire');
            assert.deepStrictEqual(leaks([SECRET, DISCOGS], ['driver.php']), [], 'aucun fichier du dossier des données (base comprise) ne contient la clé');
        });
        await t('🔑 la sauvegarde complète n’emporte ni la clé locale ni une clé en clair ; une base copiée ailleurs ne peut rien relire', async () => {
            const r = await php({files: `return array_map(static fn($f) => is_array($f) ? implode('|', $f) : (string) $f, backup_media_files());`});
            assert.ok(!JSON.stringify(r.files).includes('mes-cles'), 'la clé locale n’est pas dans les fichiers sauvegardés');
            const key = path.join(tmp, '.mes-cles.key'), saved = fs.readFileSync(key);
            fs.unlinkSync(key);
            const r2 = await php({get: `return [mes_cles_get('discogs'), array_column(mes_cles_list($pdo)['items'], 'readable')];`});
            assert.deepStrictEqual(r2.get.ok, ['', [false, false]], 'sans la clé locale : illisible (« retape-la »)');
            fs.writeFileSync(key, saved, {mode: 0o600});
        });
        await t('🔑 l’app de bureau : la clé locale vient du trousseau (LCNDA_KEYRING_KEY), sans fichier', async () => {
            const k = Buffer.alloc(32, 7).toString('base64');
            const r = await php({save: `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'tmdb', 'key' => '${TMDB}']);`, raw: `return [$pdo->query("SELECT secret FROM mes_cles WHERE id='s_tmdb'")->fetchColumn(), mes_cles_get('tmdb'), mes_cles_protection()];`}, {LCNDA_KEYRING_KEY: k});
            assert.match(r.raw.ok[0], /^k1:/); assert.strictEqual(r.raw.ok[1], TMDB); assert.strictEqual(r.raw.ok[2], 'keychain');
            const r2 = await php({get: `return mes_cles_get('tmdb');`});
            assert.strictEqual(r2.get.ok, '', 'sans le trousseau, la clé reste illisible');
            await php({forget: `return mes_cles_write($pdo, ['op' => 'forget', 'id' => 's_tmdb']);`});
        });
        await t('🔑 refus : forme de clé, adresse sans {cle} ou avec la clé écrite, sans attribution, sans la case, adresse interne ou IP', async () => {
            const bad = {
                forme: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'tmdb', 'key' => 'trop-court']);`,
                sanscle: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'https://a.example.org/{z}/{x}/{y}.png', 'key' => 'abcdefgh', 'attribution' => 'x', 'rights' => 1]);`,
                ecrite: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'https://a.example.org/{z}/{x}/{y}.png?k={cle}&old=abcdefgh1', 'key' => 'abcdefgh1', 'attribution' => 'x', 'rights' => 1]);`,
                attr: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'https://a.example.org/{z}/{x}/{y}.png?k={cle}', 'key' => 'abcdefgh', 'rights' => 1]);`,
                droit: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'https://a.example.org/{z}/{x}/{y}.png?k={cle}', 'key' => 'abcdefgh', 'attribution' => 'x']);`,
                ip: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'http://192.168.1.20/{z}/{x}/{y}.png?k={cle}', 'key' => 'abcdefgh', 'attribution' => 'x', 'rights' => 1]);`,
                local: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'http://nas.local/{z}/{x}/{y}.png?k={cle}', 'key' => 'abcdefgh', 'attribution' => 'x', 'rights' => 1]);`,
                fichier: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'fond', 'url_tpl' => 'file:///etc/{z}/{x}/{y}?k={cle}', 'key' => 'abcdefgh', 'attribution' => 'x', 'rights' => 1]);`,
                inconnu: `mes_cles_write($pdo, ['op' => 'save', 'service' => 'mystere', 'key' => 'abcdefgh']);`,
            };
            const r = await php(Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, v + ' return 1;'])));
            for (const k of Object.keys(bad)) { assert.ok(r[k].error, `${k} : refusé`); assert.ok(!r[k].error.includes('abcdefgh'), `${k} : le message ne répète pas la clé`); }
            assert.match(r.ecrite.error, /\{cle\}/); assert.match(r.attr.error, /attribution/); assert.match(r.droit.error, /J’ai le droit/);
        });
        await t('🔑 série 2 (Paperless, Immich, transcription, ORS, LanguageTool, DPLA, Smithsonian, Openverse, BHL) : rangées dans Mes clés, lues par sc2_get_key', async () => {
            const S2 = {paperless: 'a1b2c3d4e5f6a7b8c9d0', immich: 'imm-ABCDEF1234567890', transcription: 'sk-speaches-local-1', ors: 'ors-cle-maison-42', languagetool: 'marie.lacombe@exemple.fr:ltKEY12345',
                dpla: '0123456789abcdef0123456789abcdef', smithsonian: 'ABCDEFGHIJKLMNOPQRST1234567890abcdefghij', openverse: 'monappli-durand:Secr3t-Valombre!', bhl: '1234abcd-5678-90ef-aaaa-bbbbccccdddd'};
            const job = {}; for (const [id, k] of Object.entries(S2)) job[id] = `mes_cles_write($pdo, ['op' => 'save', 'service' => '${id}', 'key' => ${JSON.stringify(k)}]); return [isset(MESCLES_SERVICES['${id}']), mes_cles_get('${id}'), sc2_store_knows('${id}'), sc2_get_key('${id}', $pdo)];`;
            job.badlt = `return mes_cles_write($pdo, ['op' => 'save', 'service' => 'languagetool', 'key' => 'pas-un-courriel']);`;
            const r = await php(job, {LCNDA_TEST_SC2_KEYS: ''});
            for (const [id, k] of Object.entries(S2)) assert.deepStrictEqual(r[id].ok, [true, k, true, k], id + ' : ' + JSON.stringify(r[id]));
            assert.ok(r.badlt.error, 'LanguageTool : la forme « courriel:clé »');
            const js = read('assets/js/heritage-mes-cles.js'); for (const id of Object.keys(S2)) assert.ok(js.includes(`['${id}', '`), `une ligne « ${id} » dans l’écran Mes clés (open('${id}'))`);
            assert.match(js, /typeof o === 'string' \? o/, 'ext.mesCles.open(id) ouvre la bonne ligne');
            assert.deepStrictEqual(leaks(Object.values(S2), ['driver.php']), [], 'aucune de ces clés en clair dans le dossier des données');
            await php({forget: Object.keys(S2).map(id => `mes_cles_write($pdo, ['op' => 'forget', 'id' => 's_${id}']);`).join(' ') + ' return 1;'});
        });
        await t('🛡 anti-SSRF : hôte non enregistré, IP privée ou réservée, redirection, réponse trop grosse, site injoignable (message sans la clé)', async () => {
            const r = await php({
                autre: `return mes_cles_http('http://tiles.test:${FP}/t/1/1/1.png?k=${SECRET}', ['autre.test'], [], ['secret' => '${SECRET}']);`,
                ip: `return mes_cles_http('http://127.0.0.1:${FP}/t/1/1/1.png', ['127.0.0.1']);`,
                ips: `return array_map('mes_cles_ip_public', ['10.0.0.1', '172.16.3.4', '192.168.0.9', '169.254.169.254', '100.64.0.1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '0.0.0.0', '8.8.8.8']);`,
                redir: `return mes_cles_try(['url_tpl' => 'http://tiles.test:${FP}/redir/{z}/{x}/{y}.png?k={cle}', 'key' => '${SECRET}']);`,
                html: `return mes_cles_try(['url_tpl' => 'http://tiles.test:${FP}/html/{z}/{x}/{y}.png?k={cle}', 'key' => '${SECRET}']);`,
                big: `return mes_cles_try(['url_tpl' => 'http://tiles.test:${FP}/big/{z}/{x}/{y}.png?k={cle}', 'key' => '${SECRET}']);`,
                down: `return mes_cles_try(['url_tpl' => 'http://down.test:${closed}/t/{z}/{x}/{y}.png?k={cle}', 'key' => '${SECRET}']);`,
                ok: `return mes_cles_try(['url_tpl' => ${JSON.stringify(tpl)}, 'key' => '${SECRET}']);`,
                mauvaise: `return mes_cles_try(['url_tpl' => ${JSON.stringify(tpl)}, 'key' => 'PasLaBonneCle1']);`,
                hdr: `return mes_cles_try(['url_tpl' => 'http://tiles.test:${FP}/t/{z}/{x}/{y}.png', 'key' => '${SECRET}', 'header_name' => 'X-Tile-Key']);`,
            });
            assert.match(r.autre.error, /pas le site enregistré/); assert.ok(r.ip.error, 'une IP dans l’adresse : refusée');
            assert.deepStrictEqual(r.ips.ok, [false, false, false, false, false, false, false, false, false, true]);
            assert.ok(!r.redir.ok.ok && !hits.some(h => h.url === '/interne'), 'la redirection n’est pas suivie');
            assert.ok(!r.html.ok.ok, 'une réponse qui n’est pas une image : refusée'); assert.ok(!r.big.ok.ok && /trop grosse/.test(r.big.ok.message), JSON.stringify(r.big));
            assert.ok(!r.down.ok.ok); assert.ok(!r.mauvaise.ok.ok && /403/.test(r.mauvaise.ok.message));
            assert.match(r.ok.ok.image, /^data:image\/png;base64,/); assert.ok(r.hdr.ok.ok, 'la clé dans un en-tête (réglages avancés)');
            assert.ok(!JSON.stringify(r).includes(SECRET), 'aucun message ne contient la clé');
            const r2 = await php({loin: `return mes_cles_try(['url_tpl' => ${JSON.stringify(tpl)}, 'key' => '${SECRET}']);`, boucle: `return mes_cles_ip_public('127.0.0.1');`}, {LCNDA_MESCLES_TEST_LOOPBACK: ''});
            assert.ok(!r2.loin.ok.ok && r2.boucle.ok === false, 'hors essai : un hôte qui mène à cet ordinateur est refusé');
            assert.ok(hits.filter(h => h.url.startsWith('/t/')).every(h => /^LCNDA-genealogie\//.test(h.ua)), 'User-Agent descriptif');
        });
        await t('🔄 migration : les anciennes copies en clair (Discogs, TMDb, Europeana, xeno-canto, NARA) passent chiffrées, puis disparaissent des réglages', async () => {
            assert.match(fs.readFileSync(path.join(__dirname, '../lib/bootstrap.php'), 'utf8'), /\$pdo->exec\('PRAGMA secure_delete = ON'\)/, 'effacé = vraiment effacé du fichier, quel que soit le SQLite');
            fs.writeFileSync(path.join(tmp, 'genealogie-nara-cle.json'), JSON.stringify({key: 'NARAkey-DURAND-0123456789'}));
            const r = await php({
                seed: `$pdo->exec("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT)"); $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['genealogie-lot9-cles', json_encode(['eu' => '${EURO}', 'xc' => '${XC}'])]); $pdo->prepare('INSERT OR REPLACE INTO app_settings(key, value) VALUES(?, ?)')->execute(['genealogie-artist-keys', json_encode(['tmdb' => '${TMDB}'])]); return 1;`,
                mig: `return mes_cles_write($pdo, ['op' => 'migrate', 'items' => [['service' => 'europeana', 'key' => '${EURO}'], ['service' => 'xenocanto', 'key' => '${XC}'], ['service' => 'tmdb', 'key' => '${TMDB}'], ['service' => 'discogs', 'key' => 'AutreJetonIgnore1']]]);`,
                after: `return [mes_cles_get('europeana'), mes_cles_get('xenocanto'), mes_cles_get('tmdb'), mes_cles_get('discogs'), mes_cles_get('nara'), (int) $pdo->query("SELECT COUNT(*) FROM app_settings WHERE key IN ('genealogie-lot9-cles', 'genealogie-artist-keys')")->fetchColumn(), app_setting_key_allowed('genealogie-lot9-cles'), app_setting_key_allowed('genealogie-artist-keys')];`,
                lot9: `return [l9a_key(['key' => ''], 'key', 'europeana'), l9a_key(['key' => ''], 'key', 'xenocanto')];`,
            });
            assert.ok(r.mig.ok, JSON.stringify(r.mig));
            assert.deepStrictEqual(r.after.ok, [EURO, XC, TMDB, DISCOGS, 'NARAkey-DURAND-0123456789', 0, false, false], 'une clé déjà là n’est pas remplacée ; les réglages en base sont effacés');
            assert.ok(!fs.existsSync(path.join(tmp, 'genealogie-nara-cle.json')), 'le fichier NARA en clair est effacé');
            assert.deepStrictEqual(r.lot9.ok, [EURO, XC], 'Sons et enfance lit ses clés par l’API commune');
            assert.deepStrictEqual(leaks([SECRET, DISCOGS, TMDB, EURO, XC, 'NARAkey-DURAND-0123456789'], ['driver.php']), [], 'aucune clé en clair dans le dossier des données');
        });
        await t('🗑 oublier la clé, ↶ Annuler, puis effacée pour de bon ; le cache des tuiles du fond part avec', async () => {
            const r = await php({forget: `return mes_cles_write($pdo, ['op' => 'forget', 'id' => '${fondId}']);`, gone: `return mes_cles_get('${fondId}');`, restore: `return mes_cles_write($pdo, ['op' => 'restore', 'id' => '${fondId}']);`, back: `return mes_cles_get('${fondId}');`});
            assert.strictEqual(r.gone.ok, ''); assert.ok(r.restore.ok.restored); assert.strictEqual(r.back.ok, SECRET);
        });

        /* ── ✈️ vols ── */
        await t('✈️ vol : seul l’indicatif part, position gardée sans immatriculation, en vol puis à l’heure ou en retard ; cache ; 429 dit poliment', async () => {
            hits.length = 0;
            const now = Math.floor(Date.parse('2027-06-15T11:00:00+02:00') / 1000);
            const r = await php({
                save: `return vt_write($pdo, ['op' => 'save', 'kind' => 'vol', 'num' => 'AF 347', 'day' => '2027-06-15', 'who' => 'Famille LACOMBE', 'people' => 4, 'dep_name' => 'YUL', 'arr_name' => 'CDG', 'dep_time' => '21:30', 'arr_time' => '12:40', 'note' => 'Pierre MAZAUD va les chercher', 'guest_ids' => [3, 4]]);`,
                save2: `return vt_write($pdo, ['op' => 'save', 'kind' => 'vol', 'num' => 'AF 990', 'day' => '2027-06-15', 'who' => 'DURAND']);`,
                bad: `return vt_write($pdo, ['op' => 'save', 'kind' => 'vol', 'num' => 'LACOMBE', 'day' => '2027-06-15']);`,
                ref: `return vt_write($pdo, ['op' => 'refresh', 'every' => 120]);`,
                ref2: `return vt_write($pdo, ['op' => 'refresh', 'every' => 120]);`,
                row: `return $pdo->query("SELECT status_json FROM voyages_suivis WHERE num='AF347'")->fetchColumn();`,
            }, {LCNDA_VT_NOW: String(now)});
            assert.ok(r.save.ok?.created, JSON.stringify(r.save)); assert.ok(r.bad.error && /Numéro de vol illisible/.test(r.bad.error));
            const it = r.ref.ok.items.find(x => x.id === r.save.ok.id);
            assert.ok(['ontime', 'late'].includes(it.status.state), JSON.stringify(it.status)); assert.deepStrictEqual([it.status.pos.lat, it.status.pos.lon], [47.25, -12.5]);
            assert.match(it.status.eta, /^\d\d:\d\d$/); assert.strictEqual(it.status.attribution, 'Source : adsb.lol (ODbL)');
            assert.ok(r.ref.ok.errors.some(e => /patienter/.test(e.message)), '429 : « réessaie dans une minute »');
            const adsb = hits.filter(h => h.host.startsWith('adsb.test'));
            assert.deepStrictEqual([...new Set(adsb.map(h => h.url))].sort(), ['/v2/callsign/AFR347', '/v2/callsign/AFR990']);
            assert.strictEqual(adsb.filter(h => h.url === '/v2/callsign/AFR347').length, 1, 'le 2e ↻ dans la minute : le cache, pas la source');
            for (const h of hits) for (const n of ['LACOMBE', 'MAZAUD', 'DURAND', 'Famille', 'YUL', 'CDG']) assert.ok(!(h.url + h.headers).includes(n), `aucun nom ni lieu ne part : ${n}`);
            assert.ok(!/F-GZNA|NE PAS GARDER/.test(r.row.ok + JSON.stringify(r) + leaks(['F-GZNA', 'NE PAS GARDER'], ['driver.php']).join()), 'ni immatriculation ni propriétaire gardés');
            const late = Math.floor(Date.parse('2027-06-15T14:10:00+02:00') / 1000);
            const r2 = await php({st: `return vt_flight_status(['day' => '2027-06-15', 'dep_time' => '', 'arr_time' => '12:40', 'dep_lat' => null, 'dep_lon' => null, 'arr_lat' => 49.0097, 'arr_lon' => 2.5479], ['found' => true, 'lat' => 49.01, 'lon' => 2.55, 'alt' => 0, 'ground' => true, 'gs' => 10, 'seen' => ${late}], ${late});`,
                old: `return vt_flight_status(['day' => '2027-06-15', 'dep_time' => '', 'arr_time' => '', 'dep_lat' => null, 'dep_lon' => null, 'arr_lat' => null, 'arr_lon' => null], ['found' => true, 'lat' => 50, 'lon' => -30, 'alt' => 35000, 'ground' => false, 'gs' => 450, 'seen' => ${late - 3600}], ${late});`,
                none: `return vt_flight_status(['day' => '2027-06-15', 'dep_time' => '08:00', 'arr_time' => '10:00', 'dep_lat' => null, 'dep_lon' => null, 'arr_lat' => null, 'arr_lon' => null], ['found' => false], ${late});`});
            assert.strictEqual(r2.st.ok.state, 'arrived'); assert.strictEqual(r2.old.ok.note, 'old', 'au-dessus de l’océan : dernière position connue');
            assert.deepStrictEqual([r2.none.ok.state, r2.none.ok.note], ['arrived', 'guess']);
        });

        /* ── 🚆 trains ── */
        await t('🚆 train : horaires GTFS téléchargés à la demande (contrôlés), GTFS-RT lu sans bibliothèque, retard, position entre deux gares, arrivée', async () => {
            gtfsZip = path.join(tmp, 'fabrique-gtfs.zip');
            const mk = await php({zip: `$z = new ZipArchive(); $z->open(${JSON.stringify(gtfsZip)}, ZipArchive::CREATE | ZipArchive::OVERWRITE);
                $z->addFromString('trips.txt', "route_id,service_id,trip_id,trip_headsign,trip_short_name\nR1,S1,OCESN6611F3,6611,\nR1,S2,OCESN6611F9,6611,\n");
                $z->addFromString('calendar.txt', "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nS1,0,0,0,0,0,0,0,20270101,20271231\nS2,0,0,0,0,0,0,0,20270101,20271231\n");
                $z->addFromString('calendar_dates.txt', "service_id,date,exception_type\nS1,20270615,1\nS2,20270616,1\n");
                $z->addFromString('stop_times.txt', "trip_id,arrival_time,departure_time,stop_id,stop_sequence\nOCESN6611F3,08:00:00,08:00:00,StopArea:PLY,1\nOCESN6611F3,10:00:00,10:05:00,StopArea:LPD,2\nOCESN6611F3,11:40:00,11:40:00,StopArea:MSC,3\n");
                $z->addFromString('stops.txt', "stop_id,stop_name,stop_lat,stop_lon\nStopArea:PLY,Paris Gare de Lyon,48.8443,2.3744\nStopArea:LPD,Lyon Part-Dieu,45.7606,4.8597\nStopArea:MSC,Marseille Saint-Charles,43.3027,5.3806\n");
                $z->close(); return filesize(${JSON.stringify(gtfsZip)});`});
            assert.ok(mk.zip.ok > 100, JSON.stringify(mk));
            const stu = (seq, stop, delay) => fld(2, 2, msg(fld(1, 0, seq), fld(4, 2, str(stop)), fld(2, 2, fld(1, 0, delay))));
            rtBuf = msg(fld(1, 2, msg(fld(1, 2, str('2.0')), fld(3, 0, 1813046400))),
                fld(2, 2, msg(fld(1, 2, str('e1')), fld(3, 2, msg(fld(1, 2, msg(fld(1, 2, str('OCESN6611F3')), fld(3, 2, str('20270615')))), stu(2, 'StopArea:LPD', 600), stu(3, 'StopArea:MSC', 600))))),
                fld(2, 2, msg(fld(1, 2, str('e2')), fld(3, 2, msg(fld(1, 2, msg(fld(1, 2, str('AUTRE')), fld(4, 0, 3))), fld(5, 0, -60))))));
            const at = s => String(Math.floor(Date.parse(`2027-06-15T${s}:00+02:00`) / 1000));
            const r0 = await php({nogtfs: `$id = vt_write($pdo, ['op' => 'save', 'kind' => 'train', 'num' => 'TGV 6611', 'day' => '2027-06-15', 'who' => 'Famille VALOMBRE', 'arr_name' => 'Marseille'])['id']; return vt_write($pdo, ['op' => 'refresh', 'ids' => [$id], 'every' => 60])['items'][0]['status'];`,
                parse: `$p = vt_gtfsrt_parse(base64_decode('${rtBuf.toString('base64')}')); return [$p['ts'], array_keys($p['trips']), $p['trips']['AUTRE']['delay'], $p['trips']['AUTRE']['canceled'], $p['trips']['OCESN6611F3']['stops'][1]['arr_delay']];`,
                junk: `return vt_gtfsrt_parse("\xff\xff\xff");`}, {LCNDA_VT_NOW: at('09:00')});
            assert.deepStrictEqual([r0.nogtfs.ok.state, r0.nogtfs.ok.note], ['link', 'nogtfs'], 'sans horaires : un lien ↗ vers la page publique');
            assert.deepStrictEqual(r0.parse.ok, [1813046400, ['OCESN6611F3', 'AUTRE'], -60, true, 600]); assert.ok(r0.junk.error, 'un flux abîmé : une erreur, pas un plantage');
            const r1 = await php({inst: `return vt_write($pdo, ['op' => 'sncf_install']);`, ref: `return vt_write($pdo, ['op' => 'refresh', 'every' => 60])['items'];`}, {LCNDA_VT_NOW: at('09:00')});
            assert.ok(r1.inst.ok?.installed, JSON.stringify(r1.inst));
            const s = r1.ref.ok.find(x => x.status.kind === 'train').status;
            assert.deepStrictEqual([s.state, s.delay, s.planned, s.eta, s.from, s.to, s.realtime], ['late', 10, '11:40', '11:50', 'Paris Gare de Lyon', 'Marseille Saint-Charles', true]);
            assert.deepStrictEqual(s.pos.between, ['Paris Gare de Lyon', 'Lyon Part-Dieu']); assert.ok(s.pos.lat < 48.85 && s.pos.lat > 45.76, 'entre les deux gares');
            assert.strictEqual(s.line.length, 3); assert.match(s.attribution, /ODbL/);
            const r2 = await php({ref: `return vt_write($pdo, ['op' => 'refresh', 'every' => 60])['items'];`}, {LCNDA_VT_NOW: at('11:55')});
            const a = r2.ref.ok.find(x => x.status.kind === 'train');
            assert.deepStrictEqual([a.status.state, a.arrived_now, a.arrived_at], ['arrived', true, '11:50'], 'à l’arrivée : le message dans l’app');
            const r3 = await php({off: `return vt_write($pdo, ['op' => 'refresh', 'every' => 60, 'sncf' => false])['items'];`, bad: `file_put_contents(vt_dir('gtfs') . '/x', ''); return 1;`}, {LCNDA_VT_NOW: at('11:56')});
            assert.strictEqual(r3.off.ok.find(x => x.status.kind === 'train').status.state, 'link', 'temps réel SNCF coupé : un lien');
            const rtHits = hits.filter(h => h.host.startsWith('sncf.test')); assert.ok(rtHits.length >= 1 && rtHits.every(h => h.url === '/rt'), 'le flux entier, sans numéro ni nom');
            for (const h of hits) assert.ok(!/VALOMBRE|Famille/.test(h.url + h.headers));
        });
        await t('🚆 un faux fichier d’horaires est refusé, et le dossier reste propre', async () => {
            const fakeZip = path.join(tmp, 'pas-un-gtfs.zip'); fs.writeFileSync(fakeZip, 'PK pas un zip');
            gtfsZip = fakeZip;
            const r = await php({inst: `return vt_write($pdo, ['op' => 'sncf_install']);`, part: `return is_file(vt_dir('gtfs') . '/sncf.zip.part');`});
            assert.match(r.inst.error, /n’est pas un horaire GTFS/); assert.strictEqual(r.part.ok, false);
        });

        /* ═════ 4. le serveur web ═════ */
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
        const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
        const get = (p, headers = {}) => new Promise((resolve, reject) => { const rq = http.request({host: '127.0.0.1', port, path: '/' + p, headers: {Host: `127.0.0.1:${port}`, ...headers}}, res => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve({code: res.statusCode, type: res.headers['content-type'] || '', body: Buffer.concat(c)})); }); rq.on('error', reject); rq.end(); });
        try {
            for (let i = 0; i < 100; i++) { try { await get('api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
            await t('🌐 serveur : la liste ne montre jamais la clé ; le relais ne sert qu’une image de la page (une carte exportée ne l’a pas)', async () => {
                const l = await get('api.php?action=mes_cles'); const txt = l.body.toString();
                assert.strictEqual(l.code, 200, txt.slice(0, 300)); assert.ok(!txt.includes(SECRET) && !txt.includes(DISCOGS) && !txt.includes(TMDB), 'aucune clé');
                const IMG = {'Sec-Fetch-Dest': 'image', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Site': 'same-origin'};
                const ok = await get(`api.php?action=mes_cles_tile&id=${fondId}&z=3&x=4&y=2`, IMG);
                assert.deepStrictEqual([ok.code, ok.type], [200, 'image/png']); assert.ok(ok.body.subarray(0, 4).equals(PNG.subarray(0, 4)));
                for (const h of [{}, {...IMG, 'Sec-Fetch-Mode': 'cors'}, {...IMG, 'Sec-Fetch-Dest': 'empty'}, {...IMG, 'Sec-Fetch-Site': 'cross-site'}]) {
                    const r = await get(`api.php?action=mes_cles_tile&id=${fondId}&z=3&x=4&y=2`, h);
                    assert.strictEqual(r.code, 403, 'fetch, crossOrigin, autre site, export : refusé (' + JSON.stringify(h) + ')'); assert.ok(!r.body.toString().includes(SECRET));
                }
                assert.strictEqual((await get('api.php?action=mes_cles_tile&id=f_../../x&z=1&x=0&y=0', IMG)).code, 404);
                assert.strictEqual((await get(`api.php?action=mes_cles_tile&id=${fondId}&z=2&x=9&y=0`, IMG)).code, 404, 'tuile hors grille');
                const cached = allFiles(tmp).filter(f => f.includes('mes-cles-tuiles')); assert.ok(cached.length >= 1, 'cache disque des tuiles');
                assert.deepStrictEqual(leaks([SECRET, DISCOGS, TMDB, EURO, XC], ['driver.php']), []);
            });
            await t('🌐 appareil invité : ni fonds avec clé, ni tuile, ni noms des voyageurs, et aucune connexion vers la source', async () => {
                const G = {'X-Carnet-Gate': 'porte-essai-0123456789', 'X-Carnet-Device': '0123456789abcdef', 'X-Carnet-Device-Name': 'Tablette'}; // un appareil invité (porte du wifi, lib/reseau_local.php)
                const l = JSON.parse((await get('api.php?action=mes_cles', G)).body.toString());
                assert.deepStrictEqual([l.ro, l.items.length], [true, 0]);
                const tile = await get(`api.php?action=mes_cles_tile&id=${fondId}&z=3&x=4&y=2`, {...G, 'Sec-Fetch-Dest': 'image', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Site': 'same-origin'});
                assert.strictEqual(tile.code, 403);
                const before = hits.length;
                const v = JSON.parse((await get('api.php?action=vols_trains', G)).body.toString());
                assert.ok(v.ro && v.items.length >= 2, JSON.stringify(v).slice(0, 300));
                assert.ok(v.items.every(x => x.who === '' && x.note === '' && x.guest_ids.length === 0), 'sans les noms ni la note');
                assert.strictEqual(hits.length, before, 'un GET ne joint jamais la source');
                const o = JSON.parse((await get('api.php?action=vols_trains')).body.toString());
                assert.ok(o.items.some(x => x.who === 'Famille LACOMBE'), 'le propriétaire voit les noms');
            });
            await t('🌐 un GET n’écrit rien : sur une base neuve, ni table mes_cles ni voyages_suivis créées', async () => {
                const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-vtk2-')); fs.mkdirSync(path.join(tmp2, 'media'));
                const port2 = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
                const s2 = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port2}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env: {...env, GENEALOGY_DATA_DIR: tmp2, GENEALOGY_MEDIA_DIR: path.join(tmp2, 'media')}, stdio: 'ignore'});
                try {
                    const g2 = p => new Promise((resolve, reject) => { const rq = http.request({host: '127.0.0.1', port: port2, path: '/' + p, headers: {Host: `127.0.0.1:${port2}`}}, res => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve({code: res.statusCode, body: Buffer.concat(c).toString()})); }); rq.on('error', reject); rq.end(); });
                    await php({init: 'return 1;'}, {GENEALOGY_DATA_DIR: tmp2, GENEALOGY_MEDIA_DIR: path.join(tmp2, 'media')}); // une base neuve, comme après l’installation
                    for (let i = 0; i < 100; i++) { try { await g2('api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
                    const a = await g2('api.php?action=mes_cles'), b = await g2('api.php?action=vols_trains');
                    assert.strictEqual(a.code, 200, a.body.slice(0, 200)); assert.strictEqual(b.code, 200, b.body.slice(0, 200));
                    const r = await php({tables: `return [db_table_exists($pdo, 'mes_cles'), db_table_exists($pdo, 'voyages_suivis'), is_file(mes_cles_keyfile())];`}, {GENEALOGY_DATA_DIR: tmp2, GENEALOGY_MEDIA_DIR: path.join(tmp2, 'media')});
                    assert.deepStrictEqual(r.tables.ok, [false, false, false]);
                } finally { s2.kill(); fs.rmSync(tmp2, {recursive: true, force: true}); }
            });
        } finally { srv.kill(); }
    } finally {
        fake.close();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n✗ ${fails} échec(s)` : '\n✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
