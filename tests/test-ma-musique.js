'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎵 Ma musique (maquette docs/design/lecteur-musique.html ; lib/musique.php, assets/js/app-musique*.js, heritage-musique*.js) :
 *     flock … timeout 1200 node tests/test-ma-musique.js        (les calculs seuls : tests/test-musique-core.js)
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table mm_) ; ajouter des fichiers (WAV, Ogg, MP3 fabriqués ici,
 *     vérifiés à leurs octets ; un doublon n'est pas recopié ; un faux son refusé) ; servir avec les plages d'octets (Range) et le
 *     bon type ; un dossier de musique référencé (rien recopié) et son .lrc ; un dossier de l'app refusé ; étiquettes, corrections,
 *     ↶ ; « écrire dans le fichier » (MP3) puis ↶ : le son est intact, le fichier revient octet pour octet ; listes (manquants,
 *     dossiers) ; liens aux personnes ; 🔒 consultation : liens d'une personne vivante cachés, écriture refusée ; 🎧 invité du
 *     réseau : ni bibliothèque ni fichier, seulement « ce qui joue », sans personne vivante ;
 *  2. le navigateur (Playwright ; sinon sauté), 1440 px, 390 px et sombre : l'écran, les étiquettes lues sur place, ▶ / ⏸ / ⏭,
 *     la file réordonnée, un lien à un ancêtre par la fenêtre puis « 🎵 Sa musique » sur sa fiche, les phrases de la radio (vivants
 *     masqués), chaque habillage, chaque vue sans dépasser à 390 px ; aucune erreur JS ni violation CSP ; un invité du réseau :
 *     lecture seule, aucun POST.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const GATE = 'porte-essai-ma-musique';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${passed} réussi(s), ${failed} échec(s)`); if (failed) process.exit(1); console.log('Tout est bon.'); process.exit(0); };

/* ───────── des sons fabriqués ici ───────── */
function wavTone({sec = 2, sr = 8000, freq = 440, title = '', artist = ''}) {
    const n = sr * sec, data = Buffer.alloc(n * 2);
    for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / sr) * 8000), i * 2);
    const info = [['INAM', title], ['IART', artist]].filter(x => x[1]).map(([k, v]) => { let b = Buffer.from(v + '\0', 'utf8'); if (b.length & 1) b = Buffer.concat([b, Buffer.from([0])]); const h = Buffer.alloc(8); h.write(k, 0, 'ascii'); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); });
    const infoBody = Buffer.concat([Buffer.from('INFO'), ...info]); const list = Buffer.concat([Buffer.from('LIST'), Buffer.from(new Uint32Array([infoBody.length]).buffer), infoBody]);
    const fmt = Buffer.alloc(24); fmt.write('fmt ', 0); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10); fmt.writeUInt32LE(sr, 12); fmt.writeUInt32LE(sr * 2, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22);
    const dh = Buffer.alloc(8); dh.write('data', 0); dh.writeUInt32LE(data.length, 4);
    const body = Buffer.concat([Buffer.from('WAVE'), fmt, list, dh, data]); const rh = Buffer.alloc(8); rh.write('RIFF', 0); rh.writeUInt32LE(body.length, 4);
    return Buffer.concat([rh, body]);
}
const ffmpeg = (() => { const r = spawnSync('ffmpeg', ['-version'], {encoding: 'utf8'}); return r.status === 0; })();
function encode(out, codec, meta, sec = 3, freq = 330) {
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${freq}:duration=${sec}:sample_rate=44100`];
    Object.entries(meta).forEach(([k, v]) => args.push('-metadata', `${k}=${v}`));
    if (codec === 'mp3') args.push('-c:a', 'libmp3lame', '-b:a', '64k', '-id3v2_version', '3');
    if (codec === 'ogg') args.push('-c:a', 'libvorbis', '-q:a', '1');
    args.push(out); const r = spawnSync('ffmpeg', args, {encoding: 'utf8'}); if (r.status !== 0) throw new Error(r.stderr);
    return fs.readFileSync(out);
}

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : sauté'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-musique-'));
    const dir = path.join(tmp, 'data'), music = path.join(tmp, 'Musique de la maison');
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); fs.mkdirSync(path.join(music, 'Bal'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE, PHP_CLI_SERVER_WORKERS: '4'});
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1),(2,'Paul','LACOMBE','male','deceased',0),(3,'Rose','DURAND','female','unknown',0)");
echo 'ok';`);
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    // les sons
    const WAV1 = wavTone({sec: 3, title: 'Valse de Paul', artist: 'Orchestre LACOMBE'}), WAV2 = wavTone({sec: 3, freq: 660, title: 'Java de Rose', artist: 'Accordéon DURAND'});
    let OGG = null, MP3 = null, mp3Path = '';
    if (ffmpeg) {
        OGG = encode(path.join(tmp, 'b.ogg'), 'ogg', {title: 'Berceuse ogg', artist: 'Chorale VALOMBRE', date: '1931'});
        mp3Path = path.join(music, 'Bal', '01 - Orchestre MAZAUD - La Bourrée.mp3');
        MP3 = encode(mp3Path, 'mp3', {title: 'La Bourrée', artist: 'Orchestre MAZAUD', album: 'Bal', date: '1925'}, 4);
        fs.writeFileSync(mp3Path.replace(/\.mp3$/, '.lrc'), '[00:00.50]Première ligne\n[00:02.00]Deuxième ligne\n');
    }
    fs.writeFileSync(path.join(music, 'Bal', 'cover.jpg'), Buffer.from([0xFF, 0xD8, 0xFF, 0xD9]));
    fs.writeFileSync(path.join(music, 'son.wav'), WAV2);

    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const LAN = {'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette'};
    const getRaw = async (action, q = {}, extra = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie, ...extra}}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const get = async (op, q = {}) => { const r = await getRaw('musique', {op, ...q}); assert.equal(r.status, 200, `${op} ${JSON.stringify(r.body)}`); return r.body; };
    const post = async (body) => { const r = await fetch(`${base}api.php?action=musique_write`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({...body, csrf})}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const w = async body => { const r = await post(body); assert.equal(r.status, 200, `${body.op} ${JSON.stringify(r.body)}`); return r.body; };
    const upload = async (buf, name) => { const fd = new FormData(); fd.append('op', 'upload'); fd.append('csrf', csrf); fd.append('file', new Blob([buf]), name); const r = await fetch(`${base}api.php?action=musique_write`, {method: 'POST', headers: {Cookie: cookie, 'X-CSRF-Token': csrf}, body: fd}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const kiosk = async on => { const r = await fetch(`${base}api.php?action=${on ? 'kiosk_enter' : 'kiosk_exit'}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({password: 'secret1', csrf})}); assert.equal(r.status, 200, await r.text()); };
    const ids = {};
    let browserDone = Promise.resolve();
    try {
        /* ═════ 1. le serveur ═════ */
        await t('🔒 une GET n’écrit jamais : bibliothèque, liste, fiche, ce qui joue, sur une base neuve → aucune table mm_', async () => {
            const l = await get('library'); assert.deepEqual(l.tracks, []); assert.equal(l.ro, false);
            await get('person', {id: 2}); await get('now'); await get('status'); await get('lyrics', {id: 1});
            assert.equal((await getRaw('musique_file', {id: 1})).status, 404);
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'mm_%'"), []);
        });
        await t('⤒ ajouter des fichiers : WAV et Ogg reconnus à leurs octets, un doublon pas recopié, un faux son refusé', async () => {
            let r = await upload(WAV1, 'valse.wav'); assert.equal(r.status, 200, JSON.stringify(r.body)); ids.wav1 = r.body.track.id; assert.equal(r.body.track.ext, 'wav'); assert.equal(r.body.dup, false);
            assert.equal(r.body.track.title, 'valse', 'en attendant les étiquettes : le nom du fichier');
            r = await upload(WAV1, 'copie.wav'); assert.equal(r.body.dup, true); assert.equal(r.body.track.id, ids.wav1);
            if (OGG) { r = await upload(OGG, 'berceuse.ogg'); assert.equal(r.status, 200); ids.ogg = r.body.track.id; assert.equal(r.body.track.ext, 'ogg'); }
            r = await upload(Buffer.from('<?php echo 1;'), 'piege.mp3'); assert.equal(r.status, 422);
            assert.equal(fs.readdirSync(path.join(dir, 'media', 'musique')).length >= 1, true);
        });
        await t('▶ servir un morceau : Range 206, le bon type, 416 hors du fichier', async () => {
            let r = await fetch(`${base}api.php?action=musique_file&id=${ids.wav1}`, {headers: {Cookie: cookie, Range: 'bytes=0-11'}});
            assert.equal(r.status, 206); assert.equal(r.headers.get('content-type'), 'audio/wav'); assert.equal(r.headers.get('content-range'), `bytes 0-11/${WAV1.length}`);
            assert.equal(Buffer.from(await r.arrayBuffer()).toString('latin1', 0, 4), 'RIFF');
            r = await fetch(`${base}api.php?action=musique_file&id=${ids.wav1}`, {headers: {Cookie: cookie, Range: 'bytes=-4'}}); assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 4);
            r = await fetch(`${base}api.php?action=musique_file&id=${ids.wav1}`, {headers: {Cookie: cookie}}); assert.equal(r.status, 200); assert.equal(Number(r.headers.get('content-length')), WAV1.length); await r.arrayBuffer();
            r = await fetch(`${base}api.php?action=musique_file&id=${ids.wav1}`, {headers: {Cookie: cookie, Range: `bytes=${WAV1.length + 5}-`}}); assert.equal(r.status, 416);
            if (ids.ogg) { r = await fetch(`${base}api.php?action=musique_file&id=${ids.ogg}`, {headers: {Cookie: cookie, Range: 'bytes=0-3'}}); assert.equal(r.headers.get('content-type'), 'audio/ogg'); }
        });
        await t('📁 un dossier de musique référencé (rien recopié), relu, le .lrc à côté ; un dossier de l’app refusé', async () => {
            const before = fs.readdirSync(path.join(dir, 'media', 'musique'), {recursive: true}).length;
            const f = await w({op: 'folder_add', path: music}); ids.folder = f.folder.id;
            const s = await w({op: 'folder_scan', id: ids.folder}); assert.equal(s.added, ffmpeg ? 2 : 1); assert.equal(s.gone, 0);
            assert.equal(fs.readdirSync(path.join(dir, 'media', 'musique'), {recursive: true}).length, before, 'rien recopié');
            const lib = await get('library'); const mp3 = lib.tracks.find(t => t.ext === 'mp3'); const wav2 = lib.tracks.find(t => t.file === 'son.wav'); ids.wav2 = wav2.id;
            if (ffmpeg) { ids.mp3 = mp3.id; assert.equal(mp3.title, 'La Bourrée'); assert.equal(mp3.artist, 'Orchestre MAZAUD'); assert.equal(mp3.track, 1); const ly = await get('lyrics', {id: ids.mp3}); assert.match(ly.lrc, /Première ligne/); }
            assert.equal((await w({op: 'folder_scan', id: ids.folder})).added, 0, 'relu : rien de neuf');
            assert.equal((await post({op: 'folder_add', path: path.join(dir, 'media')})).status, 422, 'le dossier des médias de l’app');
            assert.equal((await post({op: 'folder_add', path: path.join(tmp, 'nulle-part')})).status, 422);
            const r = await fetch(`${base}api.php?action=musique_file&id=${ids.wav2}`, {headers: {Cookie: cookie, Range: 'bytes=0-3'}}); assert.equal(r.status, 206);
        });
        await t('🏷 étiquettes lues (pochette rangée une fois), ✏️ corrigées dans la base puis ↶, une correction n’est pas écrasée', async () => {
            const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(60, 1)]).toString('base64');
            await w({op: 'tags', items: [{id: ids.wav1, tags: {title: 'Valse de Paul', artist: 'Orchestre LACOMBE', year: 1925, genre: 'Valse', duration: 3}, cover: jpg}, {id: ids.wav2, tags: {title: 'Java de Rose', artist: 'Accordéon DURAND', year: 1952}, cover: jpg}]});
            let lib = await get('library'); const a = lib.tracks.find(t => t.id === ids.wav1), b = lib.tracks.find(t => t.id === ids.wav2);
            assert.equal(a.title, 'Valse de Paul'); assert.equal(a.year, 1925); assert.ok(a.cover); assert.equal(a.cover, b.cover, 'une seule pochette');
            const e = await w({op: 'edit', ids: [ids.wav1], patch: {title: 'Valse de Paul (1925)', genre: 'Valse musette'}});
            assert.equal(e.tracks[0].title, 'Valse de Paul (1925)'); assert.deepEqual(e.tracks[0].edited.sort(), ['genre', 'title']);
            await w({op: 'tags', items: [{id: ids.wav1, tags: {title: 'Écrasé ?'}}]}); lib = await get('library'); assert.equal(lib.tracks.find(t => t.id === ids.wav1).title, 'Valse de Paul (1925)');
            for (const p of e.prev) await w({op: 'edit', ids: [p.id], patch: p.patch, edited: p.edited});
            lib = await get('library'); assert.equal(lib.tracks.find(t => t.id === ids.wav1).title, 'Valse de Paul'); assert.deepEqual(lib.tracks.find(t => t.id === ids.wav1).edited, []);
            await w({op: 'flag', ids: [ids.wav1], flag: 'fav', on: true}); await w({op: 'played', id: ids.wav1}); await w({op: 'lufs', id: ids.wav1, lufs: -20.5, peak: 0.25});
            lib = await get('library'); const x = lib.tracks.find(t => t.id === ids.wav1); assert.equal(x.fav, 1); assert.equal(x.plays, 1); assert.equal(x.lufs, -20.5);
        });
        if (ffmpeg) await t('✍️ « écrire dans le fichier » (MP3) : étiquette remplacée, le son recopié tel quel ; ↶ : le fichier revient octet pour octet', async () => {
            const orig = fs.readFileSync(mp3Path), oldLen = 10 + ((orig[6] & 127) << 21 | (orig[7] & 127) << 14 | (orig[8] & 127) << 7 | (orig[9] & 127));
            const M = require('../assets/js/app-musique-core.js');
            const tag = M.buildId3({title: 'La Bourrée de Jeanne', artist: 'Orchestre MAZAUD', year: 1926});
            await w({op: 'write_id3', id: ids.mp3, tag: Buffer.from(tag).toString('base64')});
            const now = fs.readFileSync(mp3Path); assert.equal(now[3], 3); assert.ok(now.subarray(tag.length).equals(orig.subarray(oldLen)), 'le son est intact');
            const r = await M.readTagsBuffer(now); assert.equal(r.title, 'La Bourrée de Jeanne'); assert.equal(r.year, 1926);
            assert.equal((await post({op: 'write_id3', id: ids.wav1, tag: Buffer.from(tag).toString('base64')})).status, 422, 'pas un MP3');
            assert.equal((await post({op: 'write_id3', id: ids.mp3, tag: Buffer.from('ID3\x03\0\0\0\0\0\x7f').toString('base64')})).status, 422, 'taille déclarée fausse');
            await w({op: 'write_id3_undo', id: ids.mp3});
            assert.ok(fs.readFileSync(mp3Path).equals(orig), 'octet pour octet');
            assert.equal(fs.readdirSync(path.dirname(mp3Path)).filter(f => f.includes('lcnda-tmp')).length, 0);
        });
        await t('📃 listes : manuelle avec un manquant, réordonnée, automatique, dossiers ; suppression et ↶', async () => {
            const l = await w({op: 'list_save', name: 'Mariage au village', kind: 'manual', source: 'm3u', items: [{track_id: ids.wav1}, {track_id: 0, title: 'Introuvable', artist: 'Personne'}, {track_id: ids.wav2}]});
            ids.list = l.list.id; assert.equal(l.items.length, 3); assert.equal(l.items[1].title, 'Introuvable');
            const r = await w({op: 'list_items', id: ids.list, items: [{track_id: ids.wav2}, {track_id: ids.wav1}]}); assert.deepEqual(r.items.map(i => i.track_id), [ids.wav2, ids.wav1]);
            const s = await w({op: 'list_save', name: 'Mes ancêtres', kind: 'smart', rules: {all: true, conds: [{f: 'linked', v: true}, {f: 'bidon', v: 1}], order: 'random'}});
            assert.deepEqual(s.list.rules.conds.map(c => c.f), ['linked']);
            await w({op: 'list_folders', folders: [{id: 'f_abc123', name: 'Fêtes', parent: ''}, {id: 'mauvais', name: 'x'}], of: {[ids.list]: 'f_abc123'}});
            let lib = await get('library'); assert.equal(lib.list_folders.length, 1); assert.equal(lib.lists.find(x => x.id === ids.list).folder, 'f_abc123'); assert.equal(lib.lists.find(x => x.id === ids.list).n, 2);
            const del = await w({op: 'list_delete', id: s.list.id}); assert.equal(del.list.name, 'Mes ancêtres');
            lib = await get('library'); assert.ok(!lib.lists.some(x => x.id === s.list.id));
        });
        await t('🌳 liens aux personnes (raison, note, année), « 🎵 Sa musique », ↶ ; une GET ne crée rien', async () => {
            const a = await w({op: 'link', track_ids: [ids.wav1], person_ids: [2], reason: 'danced', note: 'au bal du 14 juillet', year: 1925}); ids.linkPaul = a.ids[0];
            const b = await w({op: 'link', track_ids: [ids.wav2], person_ids: [1, 3], reason: 'favorite'}); ids.linkJ = b.ids;
            assert.equal((await w({op: 'link', track_ids: [ids.wav1], person_ids: [2], reason: 'danced'})).ids.length, 0, 'pas de doublon');
            const p = await get('person', {id: 2}); assert.equal(p.tracks.length, 1); assert.equal(p.links[0].reason, 'danced'); assert.equal(p.links[0].year, 1925);
            const lib = await get('library'); assert.equal(lib.links.length, 3); assert.equal(lib.persons['1'].living, true); assert.equal(lib.persons['2'].living, false); assert.equal(lib.persons['3'].living, true, 'statut inconnu, né il y a moins de 100 ans (ou inconnu)');
            const u = await w({op: 'unlink', ids: [ids.linkPaul]}); assert.equal((await get('person', {id: 2})).tracks.length, 0);
            const back = await w({op: 'relink', rows: u.rows}); ids.linkPaul = back.ids[0]; assert.equal((await get('person', {id: 2})).tracks.length, 1);
        });
        await t('🔒 consultation : aucun lien d’une personne vivante (ni la personne), pas de chemin de dossier, écriture refusée (423)', async () => {
            await w({op: 'now', on: true, playing: true, track_id: ids.wav2, title: 'Java de Rose', person_ids: [1], sentence: 'Jeanne MAZAUD aimait cette java.'});
            await kiosk(true);
            try {
                const lib = await get('library'); assert.equal(lib.ro, true);
                assert.deepEqual(lib.links.map(l => l.person_id), [2]); assert.ok(!JSON.stringify(lib).includes('Jeanne')); assert.ok(!JSON.stringify(lib).includes('Rose DURAND')); assert.deepEqual(Object.keys(lib.persons), ['2']);
                assert.deepEqual(lib.folders, []); assert.ok(lib.tracks.every(t => t.path === ''));
                const p = await get('person', {id: 1}); assert.equal(p.hidden, true); assert.deepEqual(p.tracks, []);
                assert.equal((await get('who', {id: 1})).hidden, true);
                const n = await get('now'); assert.equal(n.title, 'Java de Rose'); assert.deepEqual(n.persons, []); assert.equal(n.sentence, '', 'une phrase qui nomme une personne vivante n’est pas montrée');
                assert.equal((await post({op: 'flag', ids: [ids.wav1], flag: 'fav', on: false})).status, 423);
            } finally { await kiosk(false); }
        });
        await t('🎧 invité du réseau : ni bibliothèque ni fichier ; « ce qui joue » sans personne vivante', async () => {
            await w({op: 'now', on: true, playing: true, track_id: ids.wav1, title: 'Valse de Paul', artist: 'Orchestre LACOMBE', person_ids: [2, 1], sentence: 'Paul LACOMBE dansait sur cette valse en 1925.'});
            const lib = await getRaw('musique', {op: 'library'}, LAN); assert.equal(lib.status, 200); assert.equal(lib.body.guest, true); assert.deepEqual(lib.body.tracks, []);
            const f = await fetch(`${base}api.php?action=musique_file&id=${ids.wav1}`, {headers: LAN}); assert.equal(f.status, 403);
            const n = await getRaw('musique', {op: 'now'}, LAN); assert.equal(n.status, 200); assert.equal(n.body.title, 'Valse de Paul'); assert.deepEqual(n.body.persons.map(p => p.name), ['Paul LACOMBE']); assert.equal(n.body.sentence, '', 'Jeanne (vivante) est dans les personnes : pas de phrase');
            await w({op: 'now', on: true, playing: true, track_id: ids.wav1, title: 'Valse de Paul', person_ids: [2], sentence: 'Paul LACOMBE dansait sur cette valse en 1925.'});
            assert.equal((await getRaw('musique', {op: 'now'}, LAN)).body.sentence, 'Paul LACOMBE dansait sur cette valse en 1925.');
            const wr = await fetch(`${base}api.php?action=musique_write`, {method: 'POST', headers: {...LAN, 'Content-Type': 'application/json'}, body: JSON.stringify({op: 'flag'})}); assert.ok([403, 419, 423].includes(wr.status), String(wr.status));
        });
        await t('🗑 retirer de Ma musique puis ↶ (le fichier n’est pas effacé) ; ne plus suivre un dossier puis ↶', async () => {
            await w({op: 'remove', ids: [ids.wav2]}); assert.ok(!(await get('library')).tracks.some(t => t.id === ids.wav2)); assert.ok(fs.existsSync(path.join(music, 'son.wav')));
            await w({op: 'restore', ids: [ids.wav2]}); assert.ok((await get('library')).tracks.some(t => t.id === ids.wav2));
            await w({op: 'folder_remove', id: ids.folder}); assert.ok(!(await get('library')).tracks.some(t => t.id === ids.wav2));
            assert.equal((await getRaw('musique_file', {id: ids.wav2})).status, 404, 'un dossier plus suivi ne sert plus rien');
            await w({op: 'folder_restore', id: ids.folder}); assert.ok((await get('library')).tracks.some(t => t.id === ids.wav2));
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        if (!process.env.MM_SKIP_BROWSER) try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) console.log('— Playwright absent : partie navigateur sautée');
        else browserDone = (async () => {
            // un navigateur neuf par essai : un son resté ouvert dans un essai ne gêne jamais le suivant
            const launch = () => chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
            const errors = [];
            const noScroll = async (p, what) => { const o = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth})); assert.ok(o.sw <= o.iw + 1, `défilement de côté (${what}) : ${o.sw} > ${o.iw}`); };
            const health = async () => { try { const r = await fetch(base + 'api.php?action=kiosk_state', {signal: AbortSignal.timeout(5000)}); return 'serveur : ' + r.status; } catch (e) { return 'serveur muet : ' + e.message; } };
            const open = async (vp, {dark = false, headers = null} = {}) => {
                const browser = await launch();
                const ctx0 = await browser.newContext({viewport: vp, colorScheme: dark ? 'dark' : 'light', ...(headers ? {extraHTTPHeaders: headers} : {})});
                const ctx = {close: async () => { await ctx0.close().catch(() => {}); await browser.close().catch(() => {}); }};
                if (!headers) await ctx0.addCookies([{name: cookie.split('=')[0], value: cookie.split('=').slice(1).join('='), url: base}]);
                const p = await ctx0.newPage(); p.setDefaultTimeout(90000); p.setDefaultNavigationTimeout(180000); // machine d’essai parfois très chargée
                p.on('pageerror', e => errors.push('pageerror ' + e.message));
                p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource|favicon/.test(m.text())) errors.push('console ' + m.text()); });
                await p.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
                await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                try { await p.goto(base, {waitUntil: 'domcontentloaded'}); } catch (e) { await ctx.close(); throw new Error(e.message + ' — ' + await health()); }
                await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.musique?.open);
                if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); }); await p.reload({waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.LCNDA_EXT?.musique?.open); }
                return {ctx, p};
            };
            const go = async (p, view) => { await p.evaluate(v => window.LCNDA_EXT.musique.open(v), view); await p.waitForSelector('.mm-page [data-mm-content]', {timeout: 30000}); await p.waitForTimeout(150); };
            const VIEWS = ['tracks', 'albums', 'artists', 'genres', 'years', 'fav', 'recent', 'never', 'ancestors', 'family', 'year', 'radio', 'lists', 'together', 'settings'];
            try {
                await t('🖥 1440 px : l’écran, les étiquettes lues sur place, ▶ ⏸ ⏭, la file réordonnée, le mini-lecteur ailleurs', async () => {
                    const {ctx, p} = await open({width: 1440, height: 900});
                    try {
                        await go(p, 'tracks');
                        assert.equal(await p.evaluate(() => window.LCNDA_LAZY.ready('musique')), true, 'chargé à la demande');
                        if (ids.ogg) await p.waitForFunction(id => window.LCNDA_EXT.musiqueLib()?.tracks.find(t => t.id === id)?.title === 'Berceuse ogg', ids.ogg, {timeout: 30000});
                        const rows = await p.$$eval('tr[data-mm-row]', r => r.length); assert.ok(rows >= 2, String(rows));
                        await p.click('tr[data-mm-row] [data-mm-play]');
                        await p.waitForFunction(() => { const a = document.getElementById('lc-mm-a'); return a && a.getAttribute('src') && !a.paused && a.currentTime > 0.05; }, null, {timeout: 15000});
                        const first = await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.current().id);
                        await p.click('[data-mm-cmd="play"]'); await p.waitForFunction(() => !window.LCNDA_EXT.musiquePlayer.playing());
                        await p.click('[data-mm-cmd="next"]'); await p.waitForFunction(f => window.LCNDA_EXT.musiquePlayer.current().id !== f && window.LCNDA_EXT.musiquePlayer.playing(), first, {timeout: 15000});
                        // la file : ↓ sur le premier
                        const before = await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.queue().map(t => t.id));
                        const vis = await p.$eval('[data-mm-qdown="0"]', b => { const r = b.getBoundingClientRect(); const chain = []; for (let e = b; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.hidden) chain.push(e.tagName + '.' + e.className); } return {w: r.width, h: r.height, chain}; });
                        // à la souris, l’app cache ↑ ↓ quand la ligne a une poignée (on glisse) : le bouton reste là pour le tactile et le clavier
                        if (vis.w > 0) await p.click('[data-mm-qdown="0"]'); else await p.$eval('[data-mm-qdown="0"]', b => b.click());
                        const after = await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.queue().map(t => t.id));
                        assert.deepEqual(after.slice(0, 2), [before[1], before[0]]);
                        // glisser-déposer dans la file (API) puis Espace = pause
                        await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.move(1, 0));
                        await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Space'); await p.waitForFunction(() => !window.LCNDA_EXT.musiquePlayer.playing());
                        // le mini-lecteur sur un autre écran
                        await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.play()); await p.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
                        await p.waitForSelector('.mm-mini:not([hidden])', {timeout: 10000});
                        await p.click('.mm-mini [data-mm-cmd], .mm-mini [data-mmm="toggle"]'); await p.waitForFunction(() => !window.LCNDA_EXT.musiquePlayer.playing());
                        assert.deepEqual(await p.evaluate(() => window.__csp || []), []);
                    } finally { await ctx.close(); }
                });
                await t('🌳 lier par la fenêtre → « 🎵 Sa musique » sur la fiche ; 📻 radio : Paul nommé, Jeanne (vivante) jamais', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'ancestors');
                        await p.evaluate(([tid]) => window.LCNDA_EXT.musiqueUI.linkDialog({personId: 2, personName: 'Paul LACOMBE', trackIds: [tid]}), [ids.wav2]);
                        await p.waitForSelector('dialog[open] [name=reason]');
                        await p.check('dialog[open] [name=reason][value="played"]'); await p.fill('dialog[open] [name=note]', 'à l’accordéon');
                        await p.click('dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
                        await p.waitForFunction(() => /Lier|lien/.test(document.body.textContent));
                        const L = await p.evaluate(() => window.LCNDA_EXT.musiqueLib().links.filter(l => l.person_id === 2).length); assert.equal(L, 2);
                        const pool = await p.evaluate(() => Object.values(window.LCNDA_EXT.musiqueUI.radioPool().sentences));
                        assert.ok(pool.some(s => /Paul LACOMBE/.test(s)), JSON.stringify(pool)); assert.ok(!pool.some(s => /Jeanne|Rose/.test(s)), JSON.stringify(pool));
                        await p.evaluate(() => window.LCNDA_EXT.musiqueUI.startRadio());
                        await p.waitForFunction(() => /Paul LACOMBE/.test(window.LCNDA_EXT.musiquePlayer.radioNow()), null, {timeout: 10000});
                        await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.pause());
                        await p.evaluate(() => window.LCNDA_APP.openPersonById(2));
                        await p.waitForSelector('#workspace .person-page');
                        await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); // la fiche se charge à mesure qu’on la lit : « 🎵 Sa musique » est en bas
                        await p.waitForFunction(() => document.querySelector('[data-mm-person] [data-mmp-play]'), null, {timeout: 60000});
                        const txt = await p.textContent('[data-mm-person]'); assert.match(txt, /Valse de Paul/); assert.match(txt, /Java de Rose/);
                    } finally { await ctx.close(); }
                });
                for (const [name, vp, dark] of [['1440', {width: 1440, height: 900}, false], ['390', {width: 390, height: 844}, false], ['sombre', {width: 1280, height: 900}, true]]) {
                    await t(`🎨 ${name} : chaque vue et chaque habillage s’affichent, rien ne dépasse, aucune erreur`, async () => {
                        const {ctx, p} = await open(vp, {dark});
                        try {
                            for (const v of VIEWS) { await go(p, v); if (name === '390') await noScroll(p, v); }
                            await go(p, 'lists'); await p.evaluate(id => { const V = window.LCNDA_EXT.musiqueUI.V; V.list = id; window.LCNDA_EXT.musiqueUI.redrawContent(); }, ids.list);
                            await p.waitForSelector('[data-mm-litems] li.is-missing, [data-mm-litems] li', {timeout: 10000}); if (name === '390') await noScroll(p, 'liste');
                            for (const skin of ['classic', 'vinyl', 'cassette', 'radio', 'minimal']) {
                                await p.evaluate(s => { window.LCNDA_EXT.musiquePlayer.saveSettings({skin: s}); window.LCNDA_EXT.musiqueUI.draw(); }, skin);
                                assert.equal(await p.$eval('.mm-page', (el, s) => el.classList.contains(`mm-skin-${s}`), skin), true, skin);
                                if (skin !== 'minimal') assert.ok(await p.$(`.mm-art.mm-${{classic: 'cover', vinyl: 'vinyl', cassette: 'cassette', radio: 'tsf'}[skin]}`), skin);
                                if (name === '390') await noScroll(p, skin);
                            }
                            for (const v of ['bars', 'wave', 'circle', 'none']) await p.evaluate(x => { window.LCNDA_EXT.musiquePlayer.saveSettings({viz: x}); window.LCNDA_EXT.musiqueUI.redrawPlayer(); }, v);
                            await p.evaluate(() => window.LCNDA_EXT.musiqueUI.importDialog()); await p.waitForSelector('dialog[open]'); if (name === '390') await noScroll(p, 'importer'); await p.keyboard.press('Escape');
                            await p.evaluate(() => window.LCNDA_EXT.musiqueUI.eqDialog()); await p.waitForSelector('dialog[open] [name=preset]'); await p.selectOption('dialog[open] [name=preset]', 'old');
                            assert.equal(await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.settings().eqOn), true); await p.keyboard.press('Escape');
                            await p.evaluate(() => window.LCNDA_EXT.musiquePlayer.saveSettings({skin: 'classic', eqOn: false}));
                            assert.deepEqual(await p.evaluate(() => window.__csp || []), []);
                        } finally { await ctx.close(); }
                    });
                }
                await t('🔒 consultation dans le navigateur : pas de Jeanne, pas d’ajout, aucun POST musique_write', async () => {
                    await kiosk(true);
                    try {
                        const {ctx, p} = await open({width: 1280, height: 900});
                        let posts = 0; p.on('request', r => { if (r.method() === 'POST' && /musique_write/.test(r.url())) posts++; });
                        await go(p, 'ancestors');
                        assert.equal(await p.$('[data-mm-act="add"]'), null);
                        const txt = await p.textContent('#workspace'); assert.ok(!/Jeanne|Rose DURAND/.test(txt), 'vivantes'); assert.match(txt, /Paul LACOMBE/);
                        const pool = await p.evaluate(() => Object.values(window.LCNDA_EXT.musiqueUI.radioPool().sentences)); assert.ok(!pool.some(s => /Jeanne|Rose/.test(s)));
                        await go(p, 'tracks'); await p.click('tr[data-mm-row] [data-mm-play]'); await p.waitForTimeout(1500);
                        assert.equal(posts, 0); await ctx.close();
                    } finally { await kiosk(false); }
                });
                await t('🎧 invité du réseau (navigateur) : « ce qui joue », lecture seule, aucun POST, 390 px', async () => {
                    await w({op: 'now', on: true, playing: true, track_id: ids.wav1, title: 'Valse de Paul', person_ids: [2, 1], sentence: ''});
                    const {ctx, p} = await open({width: 390, height: 844}, {headers: LAN});
                    try {
                        let posts = 0; p.on('request', r => { if (r.method() === 'POST' && /musique/.test(r.url())) posts++; });
                        await p.evaluate(() => window.LCNDA_EXT.musique.open(''));
                        await p.waitForFunction(() => /Valse de Paul/.test(document.querySelector('[data-mm-guest]')?.textContent || ''), null, {timeout: 60000});
                        const txt = await p.textContent('[data-mm-guest]'); assert.match(txt, /Valse de Paul/); assert.ok(!/Jeanne/.test(txt));
                        assert.equal(await p.$('[data-mm-guest] button'), null); await noScroll(p, 'invité'); assert.equal(posts, 0);
                    } finally { await ctx.close(); }
                });
                await t('aucune erreur JS', async () => { assert.deepEqual(errors, []); });
            } finally { /* chaque essai ferme son navigateur */ }
        })();
        await browserDone;
    } finally {
        await browserDone.catch(() => {}); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
