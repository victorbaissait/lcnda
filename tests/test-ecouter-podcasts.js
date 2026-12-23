#!/usr/bin/env node
/* 🎧 Le carré « Écouter » et « Mes podcasts » — lib/podcasts.php, assets/js/app-ecouter.js, assets/js/app-podcasts.js :
 *  1. serveur : un flux RSS (iTunes, podcast:chapters, podcast:transcript), un flux Atom, une page qui annonce son flux, une liste OPML ;
 *     la description nettoyée (pas de script, pas de on…=, pas de javascript:) ; actualiser trouve le nouvel épisode ;
 *     dossiers et sous-dossiers (une boucle refusée), télécharger (avec les médias / dossier à part), effacer, effacer après 30 jours
 *     (pas les ⭐), rattacher à une fiche, export OPML ;
 *  2. protections : seulement http(s) et des adresses publiques (127.0.0.1 d'un autre port, localhost, 10.0.0.1, 169.254.169.254, [::1],
 *     2130706433, file://, ftp://, une redirection vers une adresse locale), XML avec entités (XXE) refusé, flux trop gros refusé ;
 *     une lecture (GET) ne crée pas de table ; en consultation : pas d'écriture, pas d'adresse en ligne pour écouter, pas d'export ;
 *  3. dans l'app : Mes podcasts (dossiers, épisodes, ▶ dans le carré), le lecteur continue quand on change d'écran ; 390 px ; sombre.
 * Le « site » des podcasts est un petit serveur de ce test sur 127.0.0.1 (seule cette origine exacte est permise, et seulement
 * quand GENEALOGY_TEST=1) : jamais un vrai site.
 *   node tests/test-ecouter-podcasts.js */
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
let step = '';
const t = async (name, fn) => { step = name; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

/* un petit WAV (1 s de silence) et une petite image PNG */
function wav(sec = 1) { const n = 8000 * sec, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return b; }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGM4saoCK2IYSAkA+7xb4bzwD28AAAAASUVORK5CYII=', 'base64');

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pod-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const fport = await freePort(), O = `http://127.0.0.1:${fport}`;
    let extra = false, hits = 0;
    const item = (n, date, more = '') => `<item><title>Épisode ${n} : les MAZAUD de Treignac</title><guid>ep-${n}</guid><pubDate>${date}</pubDate>
        <description><![CDATA[<p onclick="alert(1)">Avec <b>Jeanne LACOMBE</b>.<script>alert('x')</script><img src=x onerror="alert(2)"> <a href="javascript:alert(3)">piège</a> <a href="https://exemple.test/ep${n}">la page</a></p><style>body{display:none}</style>]]></description>
        <enclosure url="${O}/ep${n}.wav" type="audio/wav" length="8044"/><itunes:duration>00:12:30</itunes:duration><itunes:season>1</itunes:season><itunes:episode>${n}</itunes:episode>${more}</item>`;
    const rss = () => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
        <title>Les voix de VALOMBRE</title><link>https://exemple.test/valombre</link><description>Un podcast inventé pour l’essai.</description><itunes:author>Paul DURAND</itunes:author><itunes:image href="${O}/cover.png"/>
        ${item(1, 'Mon, 01 Jan 2024 08:00:00 GMT')}${item(2, 'Mon, 08 Jan 2024 08:00:00 GMT', `<podcast:chapters url="${O}/chap.json" type="application/json+chapters"/><podcast:transcript url="${O}/tr.vtt" type="text/vtt"/>`)}
        ${extra ? item(3, 'Mon, 15 Jan 2024 08:00:00 GMT') : ''}</channel></rss>`;
    const atom = `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Chroniques DURAND</title><author><name>Marie DURAND</name></author><link href="https://exemple.test/durand"/>
        <entry><title>Le moulin</title><id>urn:durand:1</id><updated>2024-02-01T10:00:00Z</updated><summary>Le moulin de VALOMBRE.</summary><link rel="enclosure" href="${O}/ep1.wav" type="audio/wav"/></entry></feed>`;
    const srv = http.createServer((req, res) => {
        hits++; const u = req.url.split('?')[0], send = (type, body, code = 200, h = {}) => { res.writeHead(code, {'Content-Type': type, ...h}); res.end(body); };
        if (u === '/feed.xml') return send('application/rss+xml', rss());
        if (u === '/atom.xml') return send('application/atom+xml', atom);
        if (u === '/page.html') return send('text/html', `<!doctype html><html><head><title>L’émission</title><link rel="alternate" type="application/rss+xml" title="RSS" href="/atom.xml"></head><body>Bonjour</body></html>`);
        if (u === '/xxe.xml') return send('application/rss+xml', `<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss version="2.0"><channel><title>&x;</title></channel></rss>`);
        if (u === '/bomb.xml') return send('application/rss+xml', `<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><rss version="2.0"><channel><title>&b;</title></channel></rss>`);
        if (u === '/big.xml') { res.writeHead(200, {'Content-Type': 'application/rss+xml'}); const chunk = '<!-- ' + 'x'.repeat(65536) + ' -->'; let n = 0; const w = () => { while (n < 120) { n++; if (!res.write(chunk)) return res.once('drain', w); } res.end(); }; res.write('<?xml version="1.0"?><rss>'); return w(); }
        if (u === '/redir-local') return send('text/plain', '', 302, {Location: `http://127.0.0.1:${phpPort}/api.php?action=kiosk_state`});
        if (u === '/redir-localhost') return send('text/plain', '', 302, {Location: `http://localhost:${fport}/feed.xml`});
        if (u === '/redir-meta') return send('text/plain', '', 302, {Location: 'http://169.254.169.254/latest/meta-data/'});
        if (/^\/ep\d\.wav$/.test(u)) return send('audio/wav', wav());
        if (u === '/cover.png') return send('image/png', PNG);
        if (u === '/chap.json') return send('application/json', JSON.stringify({version: '1.2.0', chapters: [{startTime: 0, title: 'Introduction'}, {startTime: 95, title: 'Le registre de 1792'}]}));
        if (u === '/tr.vtt') return send('text/vtt', 'WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nBonjour et bienvenue à VALOMBRE.\n');
        if (u === '/liste.opml') return send('text/x-opml', '');
        send('text/plain', 'introuvable', 404);
    });
    await new Promise(r => srv.listen(fport, '127.0.0.1', r));
    const phpPort = await freePort();
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_PODCAST_ORIGIN: O};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    const seed = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(2,'Jeanne','LACOMBE','female','deceased')");
echo json_encode(['ok' => 1]);`);
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(` + JSON.stringify(q) + `)->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    const sqlExec = q => { const r = php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(` + JSON.stringify(q) + `); echo 'ok';`); if (r.stdout !== 'ok') throw new Error(r.stderr || r.stdout); };
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${phpPort}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${phpPort}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    // la partie serveur se fait sans navigateur (session et jeton comme l'app) ; PC_NO_BROWSER=1 : seulement elle
    const NOB = process.env.PC_NO_BROWSER === '1';
    let cookie = '';
    const boot = await fetch(base + 'api.php?action=bootstrap'); cookie = (boot.headers.getSetCookie?.() || [boot.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean).join('; ');
    const csrf = (await boot.json()).csrf;
    const hget = async (q) => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), {headers: {Cookie: cookie}}); return {status: r.status, type: r.headers.get('content-type') || '', text: await r.text()}; };
    const api = async (op, q = {}) => { const r = await hget({action: 'podcasts', op, ...q}); try { const j = JSON.parse(r.text); return r.status >= 400 ? {error: j.error || String(r.status)} : j; } catch (_) { return {error: r.text.slice(0, 200)}; } };
    const post = async b => { const r = await fetch(base + 'api.php?action=podcasts_write', {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({...b, csrf})});
        const x = await r.text(); try { const j = JSON.parse(x); return r.status >= 400 ? {error: j.error || String(r.status)} : (j.result || j); } catch (_) { return {error: x.slice(0, 200)}; } };
    const browser = NOB ? null : await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
    const errs = [];
    let p = null;
    try {
        await t('une lecture (GET) ne crée aucune table', async () => {
            const l = await api('library'); assert.deepStrictEqual([l.ready, l.podcasts.length], [false, 0]);
            assert.strictEqual((await api('episodes')).episodes.length, 0);
            assert.strictEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'podcast%'").length, 0, 'aucune table podcast après des GET');
        });
        let pod, eps;
        await t('RSS : titre, auteur, couverture gardée sur l’ordinateur, épisodes (durée, saison, numéro), seul le plus récent est « nouveau »', async () => {
            const r = await post({op: 'add', url: O + '/feed.xml'}); assert.ok(!r.error, r.error);
            pod = r.podcast; assert.deepStrictEqual([pod.title, pod.author, pod.count, r.count], ['Les voix de VALOMBRE', 'Paul DURAND', 2, 2]);
            assert.match(pod.cover, /^podcasts\/couvertures\/pc\d+-[0-9a-f]+\.png$/); assert.ok(fs.existsSync(path.join(tmp, 'media', pod.cover)), 'couverture copiée');
            eps = (await api('episodes', {podcast_id: pod.id})).episodes;
            assert.deepStrictEqual(eps.map(e => [e.episode, e.duration, e.season, e.is_new]), [[2, 750, 1, 1], [1, 750, 1, 0]]);
            assert.strictEqual(eps[0].audio_url, O + '/ep2.wav'); assert.strictEqual(eps[0].has_chapters, 1); assert.strictEqual(eps[0].has_transcript, 1);
            assert.strictEqual((await post({op: 'add', url: O + '/feed.xml'})).already, true, 'pas deux fois');
        });
        await t('la description est nettoyée : pas de script, de style, d’image, de on…=, de javascript: ; liens rel="noopener noreferrer"', async () => {
            const d = (await api('episode', {id: eps[0].id})).episode.description;
            assert.ok(!/script|<style|<img|onclick|onerror|javascript:/i.test(d), d);
            assert.match(d, /<b>Jeanne LACOMBE<\/b>/); assert.match(d, /<a href="https:\/\/exemple\.test\/ep2" target="_blank" rel="noopener noreferrer">la page<\/a>/);
        });
        await t('chapitres et transcription (podcast:chapters, podcast:transcript) : lus sur demande et gardés', async () => {
            const r = await post({op: 'extras', id: eps[0].id}); assert.ok(!r.error, r.error);
            const ch = Array.isArray(r.episode.chapters) ? r.episode.chapters : r.episode.chapters.chapters;
            assert.deepStrictEqual(ch.map(c => c.title), ['Introduction', 'Le registre de 1792']); assert.match(r.episode.transcript, /bienvenue à VALOMBRE/);
        });
        await t('Atom, et une page d’émission qui annonce son flux ; actualiser trouve le nouvel épisode', async () => {
            const a = await post({op: 'add', url: O + '/page.html'}); assert.ok(!a.error, a.error);
            assert.deepStrictEqual([a.podcast.title, a.podcast.author, a.podcast.count, a.podcast.feed_url], ['Chroniques DURAND', 'Marie DURAND', 1, O + '/atom.xml']);
            extra = true; const r = await post({op: 'refresh', ids: [pod.id]}); assert.ok(!r.error, r.error);
            assert.strictEqual(r.new_ids.length, 1); const n = (await api('new', {limit: 10})).episodes.map(e => e.title);
            assert.ok(n.includes('Épisode 3 : les MAZAUD de Treignac'), n.join(' | '));
        });
        await t('adresses refusées : locales, privées, pas http(s), redirection vers une adresse locale ; XML avec entités ; trop gros', async () => {
            for (const u of [`http://127.0.0.1:${phpPort}/api.php?action=kiosk_state`, `http://localhost:${fport}/feed.xml`, 'http://10.0.0.1/feed.xml', 'http://169.254.169.254/latest/meta-data/',
                'http://[::1]/feed.xml', 'http://2130706433/feed.xml', 'http://0x7f.0.0.1/feed.xml', 'file:///etc/passwd', 'ftp://exemple.test/feed.xml', `${O}/redir-local`, `${O}/redir-localhost`, `${O}/redir-meta`]) {
                const r = await post({op: 'add', url: u}); assert.ok(r.error, 'refusé : ' + u); assert.ok(/Adresse refusée|http:\/\/ ou https:\/\//.test(r.error), u + ' → ' + r.error);
            }
            assert.match((await post({op: 'add', url: O + '/xxe.xml'})).error || '', /entités|entit/i);
            assert.match((await post({op: 'add', url: O + '/bomb.xml'})).error || '', /entités|entit/i);
            assert.match((await post({op: 'add', url: O + '/big.xml'})).error || '', /trop gros|Mo/i);
            assert.ok(!fs.readFileSync('/etc/passwd', 'utf8').split('\n').some(l => l && JSON.stringify(sql('SELECT title FROM podcasts')).includes(l.split(':')[0] + ':x:')), 'rien de /etc/passwd');
        });
        await t('dossiers et sous-dossiers (une boucle refusée) ; supprimer un dossier : ses podcasts remontent', async () => {
            let L = await post({op: 'folders', folders: [{id: 'f_hist', name: 'Histoire', parent: ''}, {id: 'f_loc', name: 'Corrèze', parent: 'f_hist'}], of: {[pod.id]: 'f_loc'}});
            assert.deepStrictEqual(L.folders.map(f => [f.id, f.parent]), [['f_hist', null], ['f_loc', 'f_hist']]); assert.strictEqual(L.podcasts.find(x => x.id === pod.id).folder, 'f_loc');
            L = await post({op: 'folders', folders: [{id: 'f_hist', name: 'Histoire', parent: 'f_loc'}, {id: 'f_loc', name: 'Corrèze', parent: 'f_hist'}], of: {}});
            assert.ok(L.error || !L.folders.every(f => f.parent), 'une boucle n’est pas gardée');
            L = await post({op: 'folders', folders: [{id: 'f_hist', name: 'Histoire', parent: ''}, {id: 'f_loc', name: 'Corrèze', parent: 'f_hist'}], of: {[pod.id]: 'f_loc'}});
            const back = await post({op: 'folders', folders: [{id: 'f_hist', name: 'Histoire', parent: ''}], of: {[pod.id]: 'f_hist'}});
            assert.strictEqual(back.podcasts.find(x => x.id === pod.id).folder, 'f_hist');
            await post({op: 'folders', folders: [{id: 'f_hist', name: 'Histoire', parent: ''}, {id: 'f_loc', name: 'Corrèze', parent: 'f_hist', color: '#2b8a3e'}], of: {[pod.id]: 'f_loc'}});
        });
        await t('télécharger (avec les médias, puis dossier à part), effacer ; effacer après 30 jours sauf les ⭐ ; rattacher à une fiche', async () => {
            const d1 = await post({op: 'download', id: eps[0].id, where: 'media'}); assert.ok(!d1.error, d1.error);
            assert.match(d1.episode.local, /^media\/podcast-\d+-.+\.wav$/); assert.strictEqual(sql("SELECT COUNT(*) n FROM media WHERE media_type='audio'")[0].n >= 1, true);
            const d2 = await post({op: 'download', id: eps[1].id, where: 'folder'}); assert.match(d2.episode.local, /^media\/podcasts\/episodes\//);
            assert.ok(fs.existsSync(path.join(tmp, 'media', decodeURIComponent(d2.episode.local.slice(6)))));
            await post({op: 'episode', id: eps[0].id, patch: {played: 1}}); await post({op: 'episode', id: eps[1].id, patch: {played: 1, starred: 1}});
            sqlExec("UPDATE podcast_episodes SET played_at='2020-01-01 00:00:00'");
            const pg = await post({op: 'purge', days: 30}); assert.strictEqual(pg.purged, 1, 'seul celui sans ⭐');
            const after = (await api('episodes', {podcast_id: pod.id})).episodes; assert.deepStrictEqual(after.filter(e => e.local).map(e => e.id), [eps[1].id]);
            const u = await post({op: 'undownload', id: eps[1].id}); assert.ok(!u.error, u.error); assert.strictEqual(u.episode.local, '');
            const l = await post({op: 'link', episode_id: eps[0].id, type: 'person', target_id: 2, title: 'Jeanne LACOMBE'}); assert.ok(!l.error, l.error);
            assert.deepStrictEqual((await api('links', {type: 'person', target_id: 2})).episodes.map(e => e.id), [eps[0].id]);
            assert.match((await post({op: 'link', episode_id: eps[0].id, type: 'nope', target_id: 2})).error || '', /./);
        });
        await t('rattacher à un lieu : la page de ce lieu le montre, pas celle d’un autre ; détacher le retire', async () => {
            for (const e of [eps[0], eps[1]]) { const l = await post({op: 'link', episode_id: e.id, type: 'place', target_id: 7, title: 'VALOMBRE'}); assert.ok(!l.error, l.error); }
            const at = async id => (await api('links', {type: 'place', target_id: id})).episodes.map(e => e.id).sort((a, b) => a - b);
            assert.deepStrictEqual(await at(7), [eps[0].id, eps[1].id].sort((a, b) => a - b)); assert.deepStrictEqual(await at(8), []);
            await post({op: 'unlink', episode_id: eps[1].id, type: 'place', target_id: 7}); assert.deepStrictEqual(await at(7), [eps[0].id]);
        });
        await t('position d’écoute gardée ; recherche dans les titres et descriptions ; filtres', async () => {
            await post({op: 'pos', item: 'e:' + eps[0].id, position: 120, duration: 750}); await post({op: 'episode', id: eps[0].id, patch: {played: 0}});
            const one = (await api('episodes', {podcast_id: pod.id, filter: 'unfinished'})).episodes; assert.deepStrictEqual(one.map(e => [e.id, Math.round(e.position)]), [[eps[0].id, 120]]);
            assert.strictEqual((await api('episodes', {q: 'LACOMBE'})).total, 3); assert.strictEqual((await api('episodes', {q: '100%_'})).total, 0);
            assert.deepStrictEqual((await api('episodes', {filter: 'star'})).episodes.map(e => e.id), [eps[1].id]);
        });
        await t('OPML : export (dossiers en tiroirs), lecture d’une liste (sans connexion)', async () => {
            const R = await hget({action: 'podcasts', op: 'opml'}); assert.match(R.type, /opml/); const x = R.text;
            assert.match(x, /<opml version="2\.0">/); assert.match(x, /<outline text="Histoire">\s*<outline text="Corrèze">\s*<outline [^>]*xmlUrl="http:\/\/127\.0\.0\.1:\d+\/feed\.xml"/);
            const before = hits; const r = await post({op: 'opml_parse', text: x}); assert.ok(!r.error, r.error);
            assert.deepStrictEqual(r.feeds.map(f => [f.title, f.path.join('/')]), [['Les voix de VALOMBRE', 'Histoire/Corrèze'], ['Chroniques DURAND', '']]);
            assert.strictEqual(hits, before, 'lire une liste OPML ne se connecte à rien');
            assert.match((await post({op: 'opml_parse', text: '<?xml version="1.0"?><!DOCTYPE o [<!ENTITY e SYSTEM "file:///etc/passwd">]><opml><body><outline xmlUrl="&e;"/></body></opml>'})).error || '', /entit/i);
        });

        if (!NOB) {
        p = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage();
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR/.test(m.text())) { const l = m.location() || {}; errs.push(`[${step}] ${String(l.url || '').split('/').pop()}:${l.lineNumber || ''} ${m.text().slice(0, 120)}`); } });
        step = 'chargement de la page';
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.podcasts && window.LCNDA_EXT?.ecouter && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000}); await sleep(1500);
        await t('le nettoyage dans la page (liste blanche) : pas de on…=, de script, de javascript:', async () => {
            const c = await p.evaluate(h => window.LCNDA_EXT.podcasts.cleanHtml(h), '<p onclick="x()">a<script>b()</script><a href="javascript:z()">c</a><img src=x onerror=y()><a href="https://exemple.test/" onmouseover="q()">d</a></p>');
            assert.strictEqual(c, '<p>ac<a href="https://exemple.test/" target="_blank" rel="noopener noreferrer">d</a></p>');
        });
        await t('dans l’app : Mes podcasts (dossiers, épisodes), ▶ dans le carré 🎧 ; le son continue en changeant d’écran', async () => {
            await p.evaluate(() => window.LCNDA_APPARENCE?.topbarSetShown?.('act_ecouter', true)); await sleep(300);
            await p.evaluate(() => window.LCNDA_EXT.podcasts.openLibrary());
            await p.waitForSelector('.pc-page .pc-tree', {timeout: 20000});
            await p.waitForSelector('.pc-page [data-pc-fsel="f_hist"]'); await p.click('.pc-page [data-pc-fsel="f_hist"]');
            await p.waitForSelector('.pc-page [data-pc-fsel="f_loc"].pc-sub'); await p.click('.pc-page .pc-sub[data-pc-fsel="f_loc"]');
            await p.waitForSelector(`.pc-page [data-pc-open="${pod.id}"]`); await p.click(`.pc-page [data-pc-open="${pod.id}"]`);
            await p.waitForSelector('.pc-page [data-pc-play]');
            const titles = await p.$$eval('.pc-page .pc-ep-t b', l => l.map(x => x.textContent));
            assert.strictEqual(titles.length, 3); assert.ok(!(await p.$('.pc-page .pc-html script')));
            await p.click('.pc-page [data-pc-more]'); await p.waitForSelector('.pc-page .pc-html');
            assert.strictEqual(await p.$$eval('.pc-page .pc-html a[target=_blank]', l => l.every(a => a.rel === 'noopener noreferrer')), true);
            await p.click('.pc-page [data-pc-play]'); await sleep(800);
            const s1 = await p.evaluate(() => { const a = document.getElementById('lc-ec-audio'); return {n: document.querySelectorAll('audio#lc-ec-audio').length, src: a.src, cur: window.LCNDA_EXT.ecouter.current()?.title}; });
            assert.strictEqual(s1.n, 1); assert.match(s1.src, /ep3\.wav$/); assert.match(s1.cur, /Épisode 3/);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'audios'; A.setModule('listes'); }); await sleep(600);
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await sleep(600);
            const s2 = await p.evaluate(() => ({same: document.getElementById('lc-ec-audio')?.src, n: document.querySelectorAll('audio#lc-ec-audio').length}));
            assert.strictEqual(s2.n, 1); assert.strictEqual(s2.same, s1.src, 'le même lecteur, toujours là');
            // le panneau du carré
            await p.click('#tb-go-act_ecouter'); await p.waitForSelector('.ec-pop .ec-ctl');
            assert.match(await p.textContent('.ec-pop .ec-what b'), /Épisode 3/);
            await p.selectOption('.ec-pop [data-ec-speed]', '1.5'); assert.strictEqual(await p.evaluate(() => document.getElementById('lc-ec-audio').playbackRate), 1.5);
            await p.selectOption('.ec-pop [data-ec-sleep]', '15'); assert.match(await p.textContent('.ec-pop [data-ec-sleepleft]'), /15|14/);
            await p.evaluate(e => window.LCNDA_EXT.ecouter.add({k: 'ep', id: e.id, title: e.title, src: e.audio_url}, {quiet: true}), eps[1]); await sleep(200);
            assert.strictEqual(await p.$$eval('.ec-pop .ec-q li', l => l.length), 1);
            await p.click('.ec-pop [data-ec-qdel="0"]'); await sleep(200); assert.strictEqual(await p.$$eval('.ec-pop .ec-q li', l => l.length), 0);
            await p.keyboard.press('Escape');
        });
        await t('390 px et thème sombre : Mes podcasts et le panneau sans débordement', async () => {
            await p.setViewportSize({width: 390, height: 800}); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); }); await sleep(300);
            assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
            await p.evaluate(() => window.LCNDA_EXT.podcasts.openLibrary()); await p.waitForSelector('.pc-page .pc-tree'); await sleep(500);
            const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 1, 'débordement ' + over);
            await p.evaluate(() => window.LCNDA_EXT.ecouter.open()); await p.waitForSelector('.ec-pop'); await sleep(200);
            const r = await p.evaluate(() => { const b = document.querySelector('.ec-pop').getBoundingClientRect(); return [b.left, b.right, innerWidth]; });
            assert.ok(r[0] >= 0 && r[1] <= r[2] + 1, JSON.stringify(r));
            const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.ec-pop')).backgroundColor); assert.ok(!/255, 255, 255/.test(bg), 'fond sombre : ' + bg);
            await p.screenshot({path: path.join(tmp, 'pod-390-sombre.png')});
            await p.keyboard.press('Escape'); await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: ''})); A.applyDesign(); });
        });
        await t('import : la fenêtre ajoute un flux ; on le retrouve dans Mes podcasts', async () => {
            await p.evaluate(() => window.LCNDA_EXT.podcasts.importDialog({})); await p.waitForSelector('[data-pc-url]');
            await p.fill('[data-pc-url]', O + '/page.html'); await p.click('[data-pc-go]');
            await p.waitForFunction(() => /déjà dans Mes podcasts|ajouté/.test(document.querySelector('[data-pc-out]')?.textContent || ''), null, {timeout: 15000});
            await p.keyboard.press('Escape');
        });
        }
        await t('consultation : écoute seulement (pas d’adresse en ligne), pas d’écriture, pas d’export, aucune connexion', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            const before = hits;
            const l = await api('library'); assert.ok(l.podcasts.every(x => x.feed_url === ''), 'adresses des flux cachées');
            const e = (await api('episodes', {})).episodes; assert.ok(e.length && e.every(x => x.audio_url === ''), 'pas d’écoute en ligne');
            for (const b of [{op: 'add', url: O + '/feed.xml'}, {op: 'refresh'}, {op: 'folders', folders: [], of: {}}, {op: 'download', id: eps[0].id}]) assert.ok((await post(b)).error, 'refusé : ' + b.op);
            assert.strictEqual((await hget({action: 'podcasts', op: 'opml'})).status, 423);
            // la page d'un lieu se regarde (sans adresse en ligne) ; ce qui est rattaché à une personne reste caché
            const lieu = (await api('links', {type: 'place', target_id: 7})).episodes; assert.deepStrictEqual(lieu.map(x => [x.id, x.audio_url]), [[eps[0].id, '']]);
            assert.deepStrictEqual((await api('links', {type: 'person', target_id: 2})).episodes, []);
            assert.ok((await post({op: 'unlink', episode_id: eps[0].id, type: 'place', target_id: 7})).error, 'détacher : refusé');
            assert.strictEqual(hits, before, 'aucune connexion au site');
            fs.unlinkSync(path.join(tmp, 'consultation.json'));
        });
        await t('aucune erreur dans la console', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser?.close(); proc.kill(); srv.close();
        if (!fails) fs.rmSync(tmp, {recursive: true, force: true}); else console.log('dossier gardé : ' + tmp);
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
