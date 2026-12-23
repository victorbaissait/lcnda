'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✍️ Ma musique : écrire les étiquettes dans les fichiers (lib/musique_ecrire.php ; heritage-musique-b.js writeDialog).
 *     flock … timeout 1200 node tests/test-musique-ecrire.js   (MM_SKIP_BROWSER=1 : le serveur seul ; ffmpeg sert à FABRIQUER les sons
 *     d'essai, il n'est jamais livré : sans lui, sauté)
 *  Des petits fichiers fabriqués ici, dans un dossier de musique suivi : MP3 (ID3v2.3 et v2.4), FLAC, Ogg Vorbis, Opus, M4A (moov
 *  après mdat, et moov avant mdat : décalages stco à corriger), WAV ; un de chaque SANS aucune étiquette.
 *  Pour chacun : aller-retour (titre avec accents, artiste, album, année, piste, paroles, une grande pochette de plus de 1 Mo) relu par
 *  le lecteur de l'app (app-musique-core.js) ET par ffprobe ; le son décodé par ffmpeg est identique ; les étiquettes qu'on ne gère
 *  pas sont gardées ; ↶ pour tous d'un coup : chaque fichier revient octet pour octet.
 *  Refusés, le fichier intact : tronqué (chaque format), Ogg enchaîné, MP4 fragmenté, FLAC précédé d'ID3, un fichier rangé dans l'app
 *  (pas d'un dossier suivi), un invité du réseau, la consultation ; ↶ refusé si le fichier a changé depuis ; une GET ne crée rien.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const M = require('../assets/js/app-musique-core.js');

const appRoot = path.resolve(__dirname, '..');
const GATE = 'porte-essai-musique-ecrire';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${passed} réussi(s), ${failed} échec(s)`); if (failed) process.exit(1); console.log('Tout est bon.'); process.exit(0); };
const sha1 = b => crypto.createHash('sha1').update(b).digest('hex');
const has = bin => spawnSync(bin, ['-version'], {encoding: 'utf8'}).status === 0;

const CODECS = {
    mp3: ['-c:a', 'libmp3lame', '-b:a', '64k', '-id3v2_version', '3'], mp3v4: ['-c:a', 'libmp3lame', '-b:a', '64k'], flac: ['-c:a', 'flac'],
    ogg: ['-c:a', 'libvorbis', '-q:a', '1'], opus: ['-c:a', 'libopus', '-b:a', '32k'], m4a: ['-c:a', 'aac', '-b:a', '64k'], m4afast: ['-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart'],
    wav: ['-c:a', 'pcm_s16le'], m4afrag: ['-c:a', 'aac', '-movflags', 'frag_keyframe+empty_moov'],
};
const EXT = k => ({mp3v4: 'mp3', m4afast: 'm4a', m4afrag: 'm4a'}[k] || k);
function make(out, codec, meta = null, sec = 2, freq = 330) {
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${freq}:duration=${sec}:sample_rate=44100`];
    if (meta) Object.entries(meta).forEach(([k, v]) => args.push('-metadata', `${k}=${v}`));
    else args.push('-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact');
    args.push(...CODECS[codec], out); const r = spawnSync('ffmpeg', args, {encoding: 'utf8'}); if (r.status !== 0) throw new Error(r.stderr);
}
const pcm = f => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a', '-f', 'md5', '-'], {encoding: 'utf8'}); return r.status === 0 ? r.stdout.trim() : 'erreur ' + r.stderr; };
const probe = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags:stream_tags', '-of', 'json', f], {encoding: 'utf8'}); const j = JSON.parse(r.stdout || '{}'); const o = {}; [j.format?.tags, ...(j.streams || []).map(s => s.tags)].forEach(x => Object.entries(x || {}).forEach(([k, v]) => { o[k.toLowerCase()] ??= v; })); return o; };

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : sauté'); return finish(); }
    if (!has('ffmpeg') || !has('ffprobe')) { console.log('— ffmpeg absent (il sert seulement à fabriquer les sons d’essai) : sauté'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'musique-ecrire-'));
    const dir = path.join(tmp, 'data'), music = path.join(tmp, 'Musique de la maison');
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); fs.mkdirSync(path.join(music, 'Bal'), {recursive: true}); fs.mkdirSync(path.join(music, 'Bizarres'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE, PHP_CLI_SERVER_WORKERS: '2'});
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db(); $pdo->exec("INSERT INTO persons(first_name, last_name, gender) VALUES('Jean', 'MAZAUD', 'male')"); echo 'ok';`); // une personne : sinon la page montre le tout premier lancement
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };

    // les sons d'essai : avec des étiquettes (dont une qu'on ne gère pas : le commentaire), et sans aucune étiquette
    const files = {};
    const META = {title: 'Ancien titre', artist: 'Vieil orchestre', comment: 'garder ce commentaire'};
    for (const k of ['mp3', 'mp3v4', 'flac', 'ogg', 'opus', 'm4a', 'm4afast', 'wav']) {
        files[k] = path.join(music, 'Bal', `${k}.${EXT(k)}`); make(files[k], k, META, 2, 300 + Object.keys(files).length * 20);
        files['nu-' + k] = path.join(music, 'Bal', `nu-${k}.${EXT(k)}`); make(files['nu-' + k], k, null, 1, 500 + Object.keys(files).length * 20);
    }
    // un FLAC avec une ID3v1 collée à la fin (certains logiciels le font) : accepté, la fin recopiée telle quelle
    const V1 = Buffer.concat([Buffer.from('TAG'), ...['Titre v1', 'Artiste v1', 'Album v1'].map(x => { const b = Buffer.alloc(30); b.write(x, 'latin1'); return b; }), Buffer.from('1950'), Buffer.alloc(30), Buffer.from([12])]);
    files['flac-tag'] = path.join(music, 'Bal', 'flac-tag.flac'); fs.writeFileSync(files['flac-tag'], Buffer.concat([fs.readFileSync(files.flac), V1]));
    // les cas inhabituels
    const odd = {};
    const trunc = (src, name, cut = 300) => { const b = fs.readFileSync(src); odd[name] = path.join(music, 'Bizarres', name); fs.writeFileSync(odd[name], b.subarray(0, b.length - cut)); };
    for (const k of ['mp3', 'flac', 'ogg', 'opus', 'm4a', 'wav']) trunc(files[k], `tronque-${k}.${EXT(k)}`);
    odd['enchaine.ogg'] = path.join(music, 'Bizarres', 'enchaine.ogg'); fs.writeFileSync(odd['enchaine.ogg'], Buffer.concat([fs.readFileSync(files.ogg), fs.readFileSync(files['nu-ogg'])]));
    odd['fragmente.m4a'] = path.join(music, 'Bizarres', 'fragmente.m4a'); make(odd['fragmente.m4a'], 'm4afrag', {title: 'Fragments'});
    { const tag = Buffer.from(M.buildId3({title: 'ID3 devant'}, 0)); odd['id3-devant.flac'] = path.join(music, 'Bizarres', 'id3-devant.flac'); fs.writeFileSync(odd['id3-devant.flac'], Buffer.concat([tag, fs.readFileSync(files.flac)])); }
    // une grande pochette (plus de 1 Mo : plusieurs pages Ogg) et une petite
    const bigJpg = path.join(tmp, 'grande.jpg');
    spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'nullsrc=s=1100x1100,geq=random(1)*255:random(2)*255:random(3)*255', '-frames:v', '1', '-q:v', '1', bigJpg]);
    const BIG = fs.readFileSync(bigJpg);
    const orig = {}; for (const [k, f] of [...Object.entries(files), ...Object.entries(odd)]) orig[k] = fs.readFileSync(f);

    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 200; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const LAN = {'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette'};
    const get = async (op, q = {}) => { const r = await fetch(`${base}api.php?action=musique&${new URLSearchParams({op, ...q})}`, {headers: {Cookie: cookie}}); assert.equal(r.status, 200); return r.json(); };
    const post = async (body, extra = {}) => { const r = await fetch(`${base}api.php?action=musique_write`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...extra}, body: JSON.stringify({...body, csrf})}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const w = async body => { const r = await post(body); assert.equal(r.status, 200, `${body.op} ${JSON.stringify(r.body)}`); return r.body; };
    const kiosk = async on => { const r = await fetch(`${base}api.php?action=${on ? 'kiosk_enter' : 'kiosk_exit'}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({password: 'secret1', csrf})}); assert.equal(r.status, 200, await r.text()); };
    const id = {}, afterFirst = {};
    const want = {title: 'Bourrée à l’accordéon « Œillet »', artist: 'Orchestre MAZAUD', album: 'Bal du village', album_artist: 'Famille LACOMBE', genre: 'Musette', year: '1925', track_no: '3', disc_no: '1'};
    const unchanged = (k, f) => assert.ok(fs.readFileSync(f).equals(orig[k]), `${k} : le fichier n’a pas bougé`);
    const noTmp = () => { for (const d of ['Bal', 'Bizarres']) assert.deepEqual(fs.readdirSync(path.join(music, d)).filter(f => f.includes('.lcnda-')), [], 'aucun fichier temporaire laissé'); };
    try {
        await t('📁 le dossier suivi est lu ; une GET ne crée pas la table des originaux', async () => {
            const f = await w({op: 'folder_add', path: music}); const s = await w({op: 'folder_scan', id: f.folder.id});
            assert.equal(s.added, Object.keys(files).length + Object.keys(odd).length);
            const lib = await get('library');
            for (const tr of lib.tracks) { const k = [...Object.entries(files), ...Object.entries(odd)].find(([, p]) => path.basename(p) === tr.file)?.[0]; if (k) id[k] = tr.id; }
            assert.equal(Object.keys(id).length, s.added, JSON.stringify(lib.tracks.map(x => x.file)));
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name='mm_write_backup'"), []);
            const r = await post({op: 'write_tags', id: id.mp3}); assert.equal(r.status, 422, 'étiquettes pas encore lues'); assert.match(r.body.error, /pas encore été lues/); unchanged('mp3', files.mp3);
        });
        const cover = 'data:image/jpeg;base64,' + BIG.toString('base64');
        await t('🔎 la liste avant d’écrire : chaque fichier d’un dossier suivi oui, un fichier rangé dans l’app non (avec la raison)', async () => {
            const up = new FormData(); up.append('op', 'upload'); up.append('csrf', csrf); up.append('file', new Blob([orig.wav]), 'copie.wav');
            const u = await (await fetch(`${base}api.php?action=musique_write`, {method: 'POST', headers: {Cookie: cookie, 'X-CSRF-Token': csrf}, body: up})).json(); id.upload = u.track.id;
            await w({op: 'edit', ids: Object.values(id), patch: {...want, cover}});
            const c = await w({op: 'write_check', ids: [...Object.values(id)]});
            const by = Object.fromEntries(c.items.map(x => [x.id, x]));
            for (const k of Object.keys(files)) assert.equal(by[id[k]].ok, true, k + ' ' + JSON.stringify(by[id[k]]));
            assert.equal(by[id.upload].ok, false); assert.match(by[id.upload].reason, /dossier de musique suivi/);
            assert.equal(by[id.mp3].fmt, 'mp3'); assert.equal(by[id.opus].fmt, 'ogg'); assert.equal(by[id.m4afast].fmt, 'm4a');
            assert.equal((await post({op: 'write_tags', id: id.upload})).status, 422);
        });
        await t('✍️ aller-retour par format (avec et sans étiquettes au départ) : relu par l’app et par ffprobe, accents, grande pochette, son identique', async () => {
            for (const k of Object.keys(files)) {
                const before = pcm(files[k]);
                const r = await w({op: 'write_tags', id: id[k]}); assert.equal(r.ok, true);
                const now = fs.readFileSync(files[k]); assert.ok(!now.equals(orig[k]), k + ' : écrit');
                assert.equal(pcm(files[k]), before, k + ' : le son décodé est identique');
                const g = await M.readTagsBuffer(now);
                assert.equal(g.title, want.title, k + ' titre (app)'); assert.equal(g.artist, want.artist, k); assert.equal(g.album, want.album, k); assert.equal(g.year, 1925, k); assert.equal(g.track, 3, k);
                if (!k.endsWith('wav')) { assert.ok(g.picture, k + ' pochette'); assert.equal(sha1(Buffer.from(g.picture.data)), sha1(BIG), k + ' pochette identique'); }
                const p = probe(files[k]);
                assert.equal(p.title, want.title, k + ' titre (ffprobe)'); assert.equal(p.artist, want.artist, k); assert.equal(p.album, want.album, k); assert.match(String(p.date || p.year || ''), /^1925/, k + ' année');
                assert.match(String(p.track || p.tracknumber || ''), /^3/, k + ' piste');
                if (!k.startsWith('nu-')) assert.equal(p.comment, 'garder ce commentaire', k + ' : une étiquette qu’on ne gère pas est gardée');
                const row = sql(`SELECT size FROM mm_tracks WHERE id=${id[k]}`)[0]; assert.equal(row.size, now.length, k + ' : taille tenue à jour');
                if (k === 'flac-tag') assert.ok(now.subarray(-128).equals(V1), 'l’ID3v1 de la fin est recopiée telle quelle');
            }
            noTmp();
            assert.equal(fs.readdirSync(path.join(dir, 'musique-originaux')).length, Object.keys(files).length, 'un original gardé par fichier');
        });
        await t('✍️ une deuxième écriture réutilise la place laissée (MP3, FLAC : le son ne bouge pas d’un octet ; M4A : le « free » après moov)', async () => {
            await w({op: 'edit', ids: [id.mp3, id.flac, id.m4afast], patch: {title: 'Valse VALOMBRE'}});
            for (const k of ['mp3', 'flac', 'm4afast']) { // M4A (moov avant mdat) : le « free » qui suit moov prend la différence
                const pcm0 = pcm(files[k]);
                const s0 = fs.statSync(files[k]).size; afterFirst[k] = fs.readFileSync(files[k]); await w({op: 'write_tags', id: id[k]});
                assert.equal(fs.statSync(files[k]).size, s0, k + ' même taille'); assert.equal((await M.readTagsBuffer(fs.readFileSync(files[k]))).title, 'Valse VALOMBRE');
                assert.equal(pcm(files[k]), pcm0, k + ' : le son décodé est identique');
            }
            assert.equal(fs.readdirSync(path.join(dir, 'musique-originaux')).length, Object.keys(files).length, 'toujours un seul original par fichier (celui d’avant la dernière écriture)');
        });
        await t('⛔ refusés avec un message clair, le fichier intact : tronqués, Ogg enchaîné, MP4 fragmenté, FLAC précédé d’ID3', async () => {
            const msgs = {};
            for (const k of Object.keys(odd)) { const r = await post({op: 'write_tags', id: id[k]}); assert.equal(r.status, 422, k + ' ' + JSON.stringify(r.body)); msgs[k] = r.body.error; unchanged(k, odd[k]); }
            for (const k of Object.keys(odd).filter(x => x.startsWith('tronque-'))) assert.match(msgs[k], /incomplet/, k + ' : ' + msgs[k]);
            assert.match(msgs['enchaine.ogg'], /enchaîné/); assert.match(msgs['fragmente.m4a'], /fragmenté/); assert.match(msgs['id3-devant.flac'], /ID3/);
            noTmp();
        });
        await t('🔒 invité du réseau et consultation : écriture refusée, rien ne bouge', async () => {
            const s0 = sha1(fs.readFileSync(files.wav));
            const g = await post({op: 'write_tags', id: id.wav}, LAN); assert.ok(g.status >= 400, 'invité ' + g.status);
            assert.ok((await post({op: 'write_check', ids: [id.wav]}, LAN)).status >= 400 || (await post({op: 'write_check', ids: [id.wav]}, LAN)).body.items.every(x => !x.ok));
            await kiosk(true);
            try { assert.equal((await post({op: 'write_tags', id: id.wav})).status, 423); assert.equal((await post({op: 'write_tags_undo', ids: [id.wav]})).status, 423); }
            finally { await kiosk(false); }
            assert.equal(sha1(fs.readFileSync(files.wav)), s0);
        });
        await t('↶ refusé pour un fichier changé depuis ; ↶ pour tous d’un coup : chaque fichier revient octet pour octet', async () => {
            const changed = fs.readFileSync(files.ogg); fs.writeFileSync(files.ogg, Buffer.concat([changed, Buffer.from('x')]));
            let r = await post({op: 'write_tags_undo', ids: [id.ogg]}); assert.equal(r.status, 422); assert.match(r.body.error, /changé depuis/);
            fs.writeFileSync(files.ogg, changed);
            r = await w({op: 'write_tags_undo', ids: Object.keys(files).map(k => id[k])});
            assert.equal(r.done.length, Object.keys(files).length, JSON.stringify(r.errors));
            for (const k of Object.keys(files)) if (!afterFirst[k]) unchanged(k, files[k]);
            for (const k of Object.keys(afterFirst)) assert.ok(fs.readFileSync(files[k]).equals(afterFirst[k]), k + ' : ↶ revient d’un pas (avant la dernière écriture), octet pour octet');
            assert.deepEqual(fs.readdirSync(path.join(dir, 'musique-originaux')), [], 'les originaux sont rendus');
            assert.equal((await post({op: 'write_tags_undo', ids: [id.mp3]})).status, 422, 'rien à annuler');
            noTmp();
        });
        /* ═════ le navigateur (Playwright ; sinon sauté) : la liste d'abord, puis l'avancée, un seul ↶ pour tous ═════ */
        let chromium = null;
        if (!process.env.MM_SKIP_BROWSER) try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) console.log('— Playwright absent : partie navigateur sautée');
        else await t('🖥 390 px : ✍️ la liste (oui / non avec la raison), puis l’avancée, puis ↶ pour tous ; aucune erreur, rien ne dépasse', async () => {
            const browser = await chromium.launch(); const errors = [];
            try {
                const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
                await ctx.addCookies([{name: cookie.split('=')[0], value: cookie.split('=').slice(1).join('='), url: base}]);
                const p = await ctx.newPage(); p.setDefaultTimeout(90000); p.setDefaultNavigationTimeout(180000);
                p.on('pageerror', e => errors.push('pageerror ' + e.message));
                p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource|favicon/.test(m.text())) errors.push('console ' + m.text()); });
                await p.addInitScript(() => { try { localStorage.setItem('genealogie-messages', '{"ms":20000}'); } catch (_) {} document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
                await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                await p.goto(base, {waitUntil: 'domcontentloaded'});
                await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_APP.state?.csrf && window.LCNDA_EXT?.musique?.open); // le jeton d’écriture arrive avec les données de départ
                await p.evaluate(() => window.LCNDA_EXT.musique.open('tracks')); await p.waitForSelector('.mm-page [data-mm-content]', {timeout: 60000});
                await p.waitForFunction(() => window.LCNDA_EXT.musiqueUI?.writeDialog);
                const pick = [id.wav, id['nu-flac'], id.upload, id['enchaine.ogg']];
                const before = {wav: fs.readFileSync(files.wav), flac: fs.readFileSync(files['nu-flac'])};
                await p.evaluate(ids => window.LCNDA_EXT.musiqueUI.writeDialog(ids), pick);
                await p.waitForSelector('dialog[open] .mm-wul li', {timeout: 30000}).catch(async e => { throw new Error(`la liste des fichiers : ${e.message.split('\n')[0]} (à l’écran : ${await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(d => d.innerText.replace(/\s+/g, ' ').slice(0, 400)).join(' | ') || 'aucune fenêtre')} ; erreurs : ${errors.join(' | ') || 'aucune'})`); });
                const list = await p.$$eval('dialog[open] .mm-wul li', l => l.map(x => ({ok: x.classList.contains('mm-wok'), text: x.textContent})));
                assert.equal(list.filter(x => x.ok).length, 3, JSON.stringify(list)); assert.match(list.find(x => !x.ok).text, /dossier de musique suivi/);
                assert.match(await p.textContent('dialog[open] [type=submit]'), /3 fichiers/);
                const o = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth, dw: document.querySelector('dialog[open]').scrollWidth, dc: document.querySelector('dialog[open]').clientWidth})); assert.ok(o.sw <= o.iw + 1 && o.dw <= o.dc + 1, JSON.stringify(o));
                await p.click('dialog[open] [type=submit]');
                await p.waitForFunction(() => document.querySelector('dialog[open] [data-mm-wprog] span')?.textContent.includes('laissé'), null, {timeout: 60000}); // l'Ogg enchaîné : refusé pendant l'écriture, la fenêtre reste ouverte
                const st = await p.$$eval('dialog[open] .mm-wul li .mm-wst', l => l.map(x => x.textContent)); assert.deepEqual(st.filter(x => x === '✅').length, 2, st.join(' '));
                assert.ok(!fs.readFileSync(files.wav).equals(before.wav) && !fs.readFileSync(files['nu-flac']).equals(before.flac), 'écrits');
                await p.click('dialog[open] [data-h-close] >> nth=-1');
                // la fenêtre fermée rend ses messages à la page un instant après (app.js, placeToastRegion)
                await p.locator('.toast', {hasText: 'Étiquettes écrites dans 2 fichiers'}).locator('button', {hasText: 'Annuler'}).click({timeout: 15000});
                for (let i = 0; i < 100 && !(fs.readFileSync(files.wav).equals(before.wav) && fs.readFileSync(files['nu-flac']).equals(before.flac)); i++) await new Promise(r => setTimeout(r, 200));
                assert.ok(fs.readFileSync(files.wav).equals(before.wav) && fs.readFileSync(files['nu-flac']).equals(before.flac), '↶ : les deux reviennent octet pour octet');
                unchanged('enchaine.ogg', odd['enchaine.ogg']);
                assert.deepEqual(await p.evaluate(() => window.__csp || []), []); assert.deepEqual(errors, []);
            } finally { await browser.close().catch(() => {}); }
        });
    } finally {
        proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
