'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = '1';
/**
 * Relecture : étiquettes des fichiers de musique, pages protégées du site, publication, sauvegarde vers un autre ordinateur, longues
 * conversations (sans navigateur, sans internet ; faux serveur WebDAV et deux ordinateurs sur 127.0.0.1) :   node tests/test-relecture-H.js
 *  Base et dossiers temporaires, noms inventés (MAZAUD, LACOMBE, DURAND). Les sons et la photo sont fabriqués ici, sans autre programme.
 */
const assert = require('node:assert/strict'), crypto = require('node:crypto'), fs = require('node:fs'), http = require('node:http'), net = require('node:net'), os = require('node:os'), path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {PhpServer, findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server.js'), {LanGate} = require('../electron/lan-gate.js');
const R = path.resolve(__dirname, '..'), PHP = findPhp([devBundledPhp()]);
if (!PHP) { console.log('— PHP absent : sauté'); process.exit(0); }
const ARGS = phpRuntimeArgs(PHP), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rh-')), WIN = process.platform === 'win32';
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n    ')); } };
const envOf = (dir, more = {}) => ({...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_TEST: '1', ...more});
/** du PHP dans un dossier temporaire ; `ko` : la taille permise d'un fichier (en Kio), pour faire comme un disque plein */
const php = (dir, code, {ko = 0, input = ''} = {}) => {
    const o = {cwd: R, env: envOf(dir), encoding: 'utf8', input, maxBuffer: 64e6, timeout: 90000};
    const p = ko ? spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f ${ko}; exec "$@"`, 'bash', PHP, ...ARGS, '-r', code], o) : spawnSync(PHP, [...ARGS, '-r', code], o);
    const i = p.stdout.lastIndexOf('@@'); if (i < 0) throw new Error((p.stdout + p.stderr).slice(0, 900)); return JSON.parse(p.stdout.slice(i + 2));
};
const mkdir = (...p) => { const d = path.join(TMP, ...p); fs.mkdirSync(d, {recursive: true}); return d; };
/** une base : des personnes MAZAUD et LACOMBE, une photo, un son */
const seed = (dir, name = 'MAZAUD') => { fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); return php(dir, `require 'lib/paths.php'; $p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
    $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES('Jean',?,'male','deceased',1),('Marie','LACOMBE','female','deceased',0)")->execute([${JSON.stringify(name)}]); echo '@@1';`); };
const SON = Buffer.concat(Array.from({length: 60}, (_, i) => { const f = Buffer.alloc(208, i); f.set([0xFF, 0xFB, 0x50, 0xC0]); return f; })); // des trames MP3 (64 kbit/s, mono)
const sync = n => Buffer.from([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]), be = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; }, txt = s => Buffer.concat([Buffer.from([3]), Buffer.from(s)]);
const id3 = (frames, size, snd = SON, pad = 100) => { const b = Buffer.concat([...frames.map(([id, x]) => Buffer.concat([Buffer.from(id), size(x.length), Buffer.alloc(2), x])), Buffer.alloc(pad)]); return Buffer.concat([Buffer.from('ID3\x04\0\0', 'latin1'), sync(b.length), b, snd]); };
const MUS = `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/musique.php'; require_once 'lib/musique_ecrire.php'; $W = ['title' => '', 'artist' => '', 'album' => '', 'albumArtist' => '', 'genre' => '', 'year' => 0, 'track' => 0, 'disc' => 0, 'lyrics' => '', 'cover' => '', 'mime' => '']; `;
/** écrire dans un fichier → {ok, fmt | error} */
const ecrire = (dir, file, want, o) => php(dir, MUS + `[$f, $w] = json_decode(stream_get_contents(STDIN), true); try { $r = ['ok' => true, 'fmt' => mmw_apply($f, $w + $W)]; } catch (Throwable $e) { $r = ['ok' => false, 'error' => $e->getMessage()]; } echo '@@', json_encode($r);`, {...o, input: JSON.stringify([file, want])});

const GATE = 'porte-essai-relecture-h', freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function serve(dir, more = {}) {
    const port = await freePort(), proc = spawn(PHP, [...ARGS, '-S', `127.0.0.1:${port}`, '-t', R, path.join(R, 'router.php')], {cwd: R, env: envOf(dir, {GENEALOGY_GATE_SECRET: GATE, ...more}), stdio: 'ignore'}), base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 200; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const r0 = await fetch(base), cookie = (r0.headers.get('set-cookie') || '').split(';')[0], csrf = JSON.parse((await r0.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const out = async r => { const buf = Buffer.from(await r.arrayBuffer()); let body = null; try { body = JSON.parse(buf.toString()); } catch (_) {} return {status: r.status, type: r.headers.get('content-type') || '', buf, body}; };
    return {stop: () => proc.kill(), get: async (a, q = {}) => out(await fetch(`${base}api.php?${new URLSearchParams({action: a, ...q})}`, {headers: {Cookie: cookie}})),
        post: async (a, b) => out(await fetch(`${base}api.php?action=${a}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({csrf, ...b})}))};
}
const unzip = (dir, buf) => { const z = path.join(dir, crypto.randomBytes(4).toString('hex') + '.zip'); fs.writeFileSync(z, buf); const l = php(dir, `$z = new ZipArchive(); $z->open(${JSON.stringify(z)}); $o = []; for ($i = 0; $i < $z->numFiles; $i++) { $o[$z->getNameIndex($i)] = base64_encode($z->getFromIndex($i)); } echo '@@', json_encode($o);`); return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Buffer.from(v, 'base64')])); };

async function musique() {
    console.log('🎵 Les étiquettes des fichiers de musique');
    const dir = mkdir('mus'), lib = mkdir('mus', 'Musique'); seed(dir);
    const M = require('../assets/js/app-musique-core.js'), JPG = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), crypto.randomBytes(5000)]);
    const titre = async f => (await M.readTagsBuffer(fs.readFileSync(f))).title;
    await t('ID3v2.4 aux tailles simples (comme iTunes) : pochette, compositeur et commentaire gardés en entier, le son intact', async () => {
        const f = path.join(lib, 'itunes.mp3'), pic = Buffer.concat([Buffer.from('\0image/jpeg\0\x03\0', 'latin1'), JPG]);
        fs.writeFileSync(f, id3([['TIT2', txt('Ancien titre')], ['APIC', pic], ['TCOM', txt('Zoé MAZAUD')], ['COMM', Buffer.concat([txt('fra'), Buffer.from('\0Le bal de 1925')])]], be));
        const r = ecrire(dir, f, {title: 'Valse du bal'}); assert.ok(r.ok, r.error);
        const b = fs.readFileSync(f); assert.equal(await titre(f), 'Valse du bal'); for (const x of [JPG, 'Zoé MAZAUD', 'Le bal de 1925']) assert.ok(b.includes(x), 'perdu : ' + String(x).slice(0, 20)); assert.ok(b.subarray(-SON.length).equals(SON), 'le son a changé');
    });
    await t('un cadre propre à ID3v2.4 (rôles, chapitre) reste tel quel ; des octets inconnus : le fichier n’est pas touché', () => {
        const f = path.join(lib, 'roles.mp3'), tipl = txt('accordéon\0Luc LACOMBE'), chap = Buffer.concat([Buffer.from('ch1\0'), be(0), be(1000), Buffer.alloc(8, 255)]);
        fs.writeFileSync(f, id3([['TIT2', txt('Ancien')], ['TIPL', tipl], ['CHAP', chap]], sync)); const r = ecrire(dir, f, {title: 'Neuf'}); assert.ok(r.ok, r.error);
        const b = fs.readFileSync(f); assert.equal(b[3], 4, 'version 2.4 gardée'); assert.ok(b.includes(Buffer.concat([Buffer.from('TIPL'), sync(tipl.length)])) && b.includes(tipl) && b.includes(chap), 'cadre perdu');
        const g = path.join(lib, 'bizarre.mp3'), raw = id3([['TIT2', txt('Ancien')]], sync, Buffer.concat([SON])); raw.set(Buffer.from('?!inconnu'), raw.length - SON.length - 60); fs.writeFileSync(g, raw);
        const x = ecrire(dir, g, {title: 'Neuf'}); assert.equal(x.ok, false, 'écrit quand même'); assert.ok(fs.readFileSync(g).equals(raw), 'fichier changé');
    });
    await t('deux artistes et deux genres (FLAC) : tous gardés quand seul le titre change', async () => {
        const f = path.join(lib, 'deux.flac'), le = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }, s = x => Buffer.concat([le(Buffer.byteLength(x)), Buffer.from(x)]);
        const c = ['TITLE=Valse', 'ARTIST=Zoé MAZAUD', 'ARTIST=Luc LACOMBE', 'GENRE=Valse', 'GENRE=Musette', 'COMPOSER=A'], vc = Buffer.concat([s('essai'), le(c.length), ...c.map(s)]);
        const info = Buffer.alloc(34); info.set([16, 0, 16, 0, 0, 0, 0, 0, 0, 0, 0x0A, 0xC4, 0x40, 0xF0, 0, 0, 0x10, 0]); const bl = (n, b) => Buffer.concat([Buffer.from([n]), be(b.length).subarray(1), b]);
        const tr = Buffer.concat([Buffer.from([0xFF, 0xF8, 0xC9, 0x08]), Buffer.alloc(3000, 7)]); let k = 0; for (const x of tr) { k ^= x << 8; for (let i = 0; i < 8; i++) k = (k & 0x8000 ? (k << 1) ^ 0x8005 : k << 1) & 0xFFFF; } const au = Buffer.concat([tr, Buffer.from([k >> 8, k & 255])]); /* une trame, son CRC-16 à la fin */ fs.writeFileSync(f, Buffer.concat([Buffer.from('fLaC'), bl(0, info), bl(0x84, vc), au]));
        const lu = await M.readTagsBuffer(fs.readFileSync(f)), r = ecrire(dir, f, {title: 'Valse corrigée', artist: lu.artist, genre: lu.genre}); assert.ok(r.ok, r.error);
        const b = fs.readFileSync(f); for (const x of ['Valse corrigée', 'Zoé MAZAUD', 'Luc LACOMBE', 'GENRE=Valse', 'GENRE=Musette', 'COMPOSER=A']) assert.ok(b.includes(x), 'perdu : ' + x); assert.ok(b.subarray(-au.length).equals(au));
    });
    await t('un nom de fichier de 240 octets s’écrit ; un disque plein : fichier intact, rien de laissé', async () => {
        const f = path.join(lib, 'a'.repeat(236) + '.mp3'); fs.writeFileSync(f, id3([['TIT2', txt('Ancien')]], sync)); const r = ecrire(dir, f, {title: 'Neuf'}); assert.ok(r.ok, r.error); assert.equal(await titre(f), 'Neuf'); fs.unlinkSync(f);
        if (WIN) return; const g = path.join(lib, 'gros.mp3'), raw = id3([['TIT2', txt('Ancien')]], sync, Buffer.concat(Array(20).fill(SON))); fs.writeFileSync(g, raw);
        const x = ecrire(dir, g, {title: 'Neuf'}, {ko: 40}); assert.equal(x.ok, false); assert.ok(fs.readFileSync(g).equals(raw)); assert.deepEqual(fs.readdirSync(lib).filter(n => n.endsWith('.tmp')), []);
    });
    await t('le reste d’une écriture coupée il y a plus d’une heure est enlevé ; une écriture en cours à côté ne l’est pas', () => {
        const old = path.join(lib, '.x.lcnda-0123abcd.tmp'), now = path.join(lib, '.y.lcnda-89abcdef.tmp'), f = path.join(lib, 'reste.mp3'); fs.writeFileSync(f, id3([['TIT2', txt('Ancien')]], sync));
        for (const x of [old, now]) fs.writeFileSync(x, 'reste'); const h = Date.now() / 1000 - 7200; fs.utimesSync(old, h, h); assert.ok(ecrire(dir, f, {title: 'Neuf'}).ok); assert.deepEqual([fs.existsSync(old), fs.existsSync(now)], [false, true]); fs.unlinkSync(now);
        const m = fs.statSync(f).mtimeMs, sha = fs.readFileSync(f), r = ecrire(dir, f, {title: 'Neuf'}); assert.equal(r.ok, false); assert.match(r.error, /dit déjà la même chose/); assert.ok(fs.readFileSync(f).equals(sha) && fs.statSync(f).mtimeMs === m, 'réécrit pour rien');
    });
    await t('↶ impossible à noter (la base refuse) : le fichier n’est pas remplacé ; sinon ↶ rend chaque octet', () => {
        const f = path.join(lib, 'annuler.mp3'), raw = id3([['TIT2', txt('Ancien')]], sync); fs.writeFileSync(f, raw);
        const pre = MUS + `$pdo = db(); mm_ensure($pdo); mmw_ensure($pdo); $f = ${JSON.stringify(f)}; `;
        const r = php(dir, pre + `$pdo->prepare("INSERT INTO mm_folders(path,name) VALUES(?,'Bal')")->execute([dirname($f)]); $fo = (int) $pdo->lastInsertId(); $pdo->prepare("INSERT INTO mm_tracks(src,folder_id,path,ext,title,tags_read,edited) VALUES('folder',?,?,'mp3','Neuf',1,'title')")->execute([$fo, $f]); $id = (int) $pdo->lastInsertId();
            $pdo->exec("CREATE TRIGGER non BEFORE INSERT ON mm_write_backup BEGIN SELECT RAISE(ABORT, 'base pleine'); END"); $a = sha1_file($f); try { mmw_write($pdo, ['id' => $id]); $o['refus'] = false; } catch (Throwable $e) { $o['refus'] = true; } clearstatcache(); $o['intact'] = sha1_file($f) === $a; $o['reste'] = count(glob(mmw_backup_dir() . '/*.orig'));
            $pdo->exec('DROP TRIGGER non'); if ($o['intact']) { mmw_write($pdo, ['id' => $id]); clearstatcache(); $o['ecrit'] = sha1_file($f) !== $a; mmw_undo($pdo, ['id' => $id]); clearstatcache(); $o['rendu'] = sha1_file($f) === $a; } echo '@@', json_encode($o);`);
        assert.deepEqual(r, {refus: true, intact: true, reste: 0, ecrit: true, rendu: true});
    });
    await t('des paroles de plus de 4 000 signes sont lues jusqu’au bout', async () => {
        const text = Array.from({length: 90}, (_, i) => `Couplet ${i + 1} : on danse au bal du village, chez Zoé MAZAUD`).join('\n') + '\nFIN';
        const x = await M.readTagsBuffer(Buffer.concat([Buffer.from(M.buildId3({title: 'Longue chanson', lyrics: text}, 0)), SON])); assert.equal(x.lyrics.length, text.length); assert.ok(x.lyrics.endsWith('FIN'));
    });
}

async function site() {
    console.log('🌐 Les pages protégées du site');
    const dir = mkdir('site'); seed(dir); fs.writeFileSync(path.join(dir, 'media', 'souvenir.mp3'), SON);
    php(dir, `require 'lib/bootstrap.php'; $im = imagecreatetruecolor(1200, 800); imagefill($im, 0, 0, imagecolorallocate($im, 180, 90, 40)); imagejpeg($im, MEDIA_DIR . '/photo.jpg'); db()->exec("INSERT INTO media(title,filename,media_type) VALUES('Photo','photo.jpg','photo'),('Souvenir','souvenir.mp3','audio')"); echo '@@1';`);
    const s = await serve(dir);
    try {
        const html = '<h1>Coffre</h1><p>Un texte NOIXCACHEE</p><img src="media/photo.jpg" alt=""><video controls><source src="media/souvenir.mp3" type="audio/mpeg"></video>', en = '<h1>Safe</h1><p>A text WALNUTHIDDEN</p><img src="media/photo.jpg" alt="">';
        const data = {settings: {title: 'Famille MAZAUD', lang: 'fr', desc: ''}, css: '', js: '', files: [], pages: [{id: 'p1', name: 'Accueil', slug: 'index', ext: 'html', html: '<h1>Bienvenue</h1>', title: '', desc: ''}, {id: 'p2', name: 'Coffre', slug: 'coffre', ext: 'html', html, title: 'TITRECACHE', desc: 'DESCRIPTIONCACHEE'}],
            v5a: {lock: true, url: 'https://famille-mazaud.example/', rss: true, og: true, sitemap: true, search: true}, avA: {locked: ['p2'], plan: true, light: {on: true, webp: true}},
            avb: {pwa: true, read: true, seo: {findable: true, jsonld: true}, tr: {langs: ['en'], pages: {coffre: {en: {name: 'Safe', html: en, src: ''}}}}}};
        const sv = await s.post('save_website', {name: 'Site', data}), id = sv.body.result.id, SECRET = /NOIXCACHEE|WALNUTHIDDEN|TITRECACHE|DESCRIPTIONCACHEE/;
        const clair = z => Object.entries(z).flatMap(([n, b]) => (SECRET.test(b.toString('latin1')) ? [n + ' : ' + b.toString('latin1').match(SECRET)[0]] : [])), cote = z => Object.keys(z).filter(n => /^(images|medias)\/m/.test(n));
        await t('sans mot de passe : ni le texte, ni la traduction, ni le titre, ni la description, ni la photo, ni le son ne sortent', async () => {
            const r = await s.get('website_export', {id}); assert.match(r.type, /zip/); const z = unzip(dir, r.buf); assert.ok(z['coffre.html'] && z['coffre.en.html']); assert.deepEqual(clair(z), []); assert.deepEqual(cote(z), []);
        });
        await t('avec un mot de passe : la page et sa traduction sont chiffrées ; ouvertes, elles ont leur texte, leur photo et leur vidéo', async () => {
            const r = await s.post('website_v5a', {id, mode: 'zip', password: 'motdepasse-solide'}); assert.match(r.type, /zip/); const z = unzip(dir, r.buf); assert.deepEqual(clair(z), []); assert.deepEqual(cote(z), []);
            const cle = JSON.parse(z['js/verrou-lcnda.js'].toString().match(/window\.LCNDA_VERROU_CLE=(\{.*?\});/)[1]), k = crypto.pbkdf2Sync('motdepasse-solide', Buffer.from(cle.s, 'base64'), cle.i, 32, 'sha256');
            const ouvre = n => { const h = z[n].toString(), iv = Buffer.from(h.match(/data-lc5-v="([^"]+)"/)[1], 'base64'), c = Buffer.from(h.match(/data-lc5-c="([^"]+)"/)[1], 'base64'), d = crypto.createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(c.subarray(-16)); return Buffer.concat([d.update(c.subarray(0, -16)), d.final()]).toString(); };
            const fr = ouvre('coffre.html'), an = ouvre('coffre.en.html'); assert.match(fr, /NOIXCACHEE/); assert.match(an, /WALNUTHIDDEN/); for (const x of [fr, an]) assert.match(x, /<img[^>]+src="data:image\/(jpeg|webp|png);base64,/);
            assert.match(fr, /<source[^>]+src="data:audio\/mpeg;base64,/, 'la vidéo a perdu son fichier');
        });
        await t('l’adresse d’une page change : ses traductions, son auteur et ses fichiers la suivent ; page supprimée : son fichier ne passe pas sur les autres', async () => {
            const js = fs.readFileSync(path.join(R, 'assets/js/heritage-site-web.js'), 'utf8'), a = js.indexOf('        relink(from, to'), relink = new Function(`return ({${js.slice(a, js.indexOf('        async pageAction(', a))}}).relink`)();
            const d = JSON.parse(JSON.stringify(data)); d.avb.authors = {coffre: {name: 'Sophie DURAND'}}; d.avb.tr.pages.index = {en: {name: 'Home', html: '<a href="coffre.html">Safe</a>', src: ''}};
            d.files = [{id: 'f1', path: 'css/coffre.css', kind: 'css', content: 'h1{color:#123456}', pages: ['coffre']}]; d.pages[1].slug = 'notre-coffre'; relink.call({site: d, codeTab: 'css'}, 'coffre', 'notre-coffre'); const n = (await s.post('save_website', {name: 'Renommé', data: d})).body.result.id, v = (await s.get('website', {id: n})).body.data.avb;
            assert.match(v.tr.pages['notre-coffre']?.en?.html || '', /WALNUTHIDDEN/, 'traduction perdue'); assert.equal(v.authors['notre-coffre']?.name, 'Sophie DURAND'); assert.match(v.tr.pages.index.en.html, /href="notre-coffre\.html"/);
            const lie = async () => { const z = unzip(dir, (await s.get('website_export', {id: n})).buf); return Object.keys(z).filter(f => /^(index|notre-coffre)\.html$/.test(f) && z[f].includes('coffre.css')); }; assert.deepEqual((await s.get('website', {id: n})).body.data.files[0].pages, ['notre-coffre']);
            assert.equal((await lie()).includes('index.html'), false); d.pages.splice(1, 1); await s.post('save_website', {id: n, name: 'Renommé', data: d}); assert.deepEqual(await lie(), []);
        });
    } finally { s.stop(); }
}

async function publication() {
    console.log('🚀 La publication (faux serveur WebDAV)');
    const dir = mkdir('pub'); seed(dir); const store = {}; let left = Infinity, refuse = false;
    const dav = http.createServer((q, r) => { const ch = []; q.on('data', d => ch.push(d)); q.on('end', () => {
        const k = Buffer.from((q.headers.authorization || '').replace('Basic ', ''), 'base64').toString().split(':')[0] + '|' + decodeURIComponent(q.url.replace('/dav/', '')), end = c => { r.writeHead(c); r.end(); };
        if (q.method === 'MKCOL') return end(201); if (q.method === 'PUT') { if (left-- <= 0) return end(507); store[k] = Buffer.concat(ch).length; return end(201); }
        if (q.method === 'DELETE') { if (refuse) return end(423); const had = k in store; delete store[k]; return end(had ? 204 : 404); } end(405); }); });
    await new Promise(r => dav.listen(0, '127.0.0.1', r)); const O = 'http://127.0.0.1:' + dav.address().port, s = await serve(dir, {LCNDA_TEST_SVK_ORIGIN: O});
    try {
        const P = (id, slug) => ({id, name: slug, slug, ext: 'html', html: `<h1>${slug}</h1>`, title: '', desc: ''}), mk = (pages, id) => ({id, name: 'Site', data: {settings: {title: 'MAZAUD', lang: 'fr', desc: ''}, css: '', js: '', files: [], pages}});
        const deux = [P('p1', 'index'), P('p2', 'a-retirer')], une = [deux[0]], id = (await s.post('save_website', mk(deux))).body.result.id;
        await s.post('website_publish_settings', {provider: 'webdav', url: 'https://nas.example/dav/', user: 'moi', pass: 'Mot de passe 1'}); const F = path.join(dir, 'site-publish.json');
        const conf = u => { const j = JSON.parse(fs.readFileSync(F)); j.webdav.url = O + '/dav/'; j.webdav.user = u; fs.writeFileSync(F, JSON.stringify(j)); }; conf('moi');
        const pub = async () => { const r = await s.post('website_publish', {id, provider: 'webdav'}); return {status: r.status, ...(r.body.result || r.body)}; }, en = u => Object.keys(store).filter(k => k.startsWith(u + '|')).map(k => k.split('|')[1]).sort();
        await t('publication coupée, puis une page retirée du site : elle s’en va aussi du serveur ; le « Lisez-moi » ne part pas', async () => {
            left = 2; const a = await pub(); assert.notEqual(a.status, 200); assert.ok(en('moi').length > 0, 'la coupure est arrivée trop tôt'); left = Infinity; const eux = en('moi');
            await s.post('save_website', mk(eux.includes('a-retirer.html') ? une : [deux[1]], id)); const b = await pub(); assert.equal(b.status, 200, JSON.stringify(b)); const l = en('moi');
            assert.ok(eux.some(x => !l.includes(x)), 'rien n’a été retiré : ' + l.join(' ')); assert.ok(!l.some(x => /LISEZ-MOI/i.test(x)), l.join(' '));
        });
        await t('un effacement refusé par le serveur est dit, et refait à la publication suivante', async () => {
            await s.post('save_website', mk(deux, id)); assert.equal((await pub()).status, 200); assert.ok(en('moi').includes('a-retirer.html')); await s.post('save_website', mk(une, id)); refuse = true; const a = await pub(); refuse = false;
            assert.equal(a.status, 422, JSON.stringify(a)); assert.match(a.error, /a-retirer\.html.*423/s); assert.equal((await pub()).status, 200); assert.ok(!en('moi').includes('a-retirer.html'));
        });
        await t('un autre identifiant sur le même serveur : tout part (rien n’y était)', async () => { conf('autre'); const r = await pub(); assert.equal(r.status, 200, JSON.stringify(r)); assert.ok(en('autre').includes('index.html'), 'rien en ligne'); });
    } finally { s.stop(); dav.close(); }
}

async function sauvegarde() {
    console.log('🖥️ La sauvegarde vers un autre ordinateur');
    if (!WIN) await t('disque plein pendant un retour : le fichier coupé n’est pas compté comme revenu', () => {
        const dir = mkdir('plein'), r = php(dir, `class LcndaBadInput extends RuntimeException {} function i18n_t($s, $v = []) { return $s; } define('SHARED_DATA_DIR', ${JSON.stringify(dir)}); require 'lib/sauvegarde_reseau.php'; $K = sr_keys('ABCDEFGHIJKLMNOPQRSTUVWX'); $x = str_repeat('photo de Jean MAZAUD ', 20000); [$id, $sha, $n] = sr_hash_string($K, $x);
            $b = sr_enc_range($K, hex2bin($id), random_bytes(8), static fn(int $k) => (string) substr($x, $k * SR_SEG, SR_SEG), $n, 0, sr_enc_size($n)); $fh = fopen(SHARED_DATA_DIR . '/p.part', 'wb'); try { $r = sr_decrypt($K, $id, ['size' => strlen($b), 'read' => static fn(int $o, int $l) => (string) substr($b, $o, $l)], $fh); } catch (LcndaBadInput $e) { $r = ['dit' => $e->getMessage()]; } echo '@@', json_encode($r);`, {ko: 100});
        assert.match(r.dit || '', /disque de cet ordinateur est plein/, JSON.stringify(r));
    });
    if (!WIN) await t('disque plein pendant la copie de la base : une phrase claire, rien de laissé', () => {
        const dir = mkdir('plein2'); seed(dir); php(dir, `require 'lib/bootstrap.php'; db()->prepare("INSERT INTO persons(first_name,last_name) VALUES('Paul',?)")->execute([bin2hex(random_bytes(300000))]); echo '@@1';`);
        const r = php(dir, `require 'lib/bootstrap.php'; require_once 'lib/inattendues3.php'; require_once 'lib/sauvegarde_reseau.php'; $s = i3_lan_state(); $s['target'] = ['host' => '192.168.1.20', 'port' => 8080, 'token' => 'x', 'name' => 'x']; $s['key'] = i3_lan_newkey(); i3_json_write(i3_lan_path(), $s);
            try { sr_push(true); $o = ['dit' => '']; } catch (Throwable $e) { $o = ['sorte' => get_class($e), 'dit' => $e->getMessage()]; } clearstatcache(); $o['reste'] = array_map('basename', glob(i3_lan_dir() . '/lcnda-*') ?: []); echo '@@', json_encode($o);`, {ko: 200});
        assert.equal(r.sorte, 'LcndaBadInput', JSON.stringify(r)); assert.match(r.dit, /copie de la base/); assert.deepEqual(r.reste, []);
    });
    const tmp = mkdir('lan'), rxDir = path.join(tmp, 'rx'), txDir = path.join(tmp, 'tx'), HOME = {ip: '192.168.1.20', prefix: 24}; seed(rxDir, 'LACOMBE'); seed(txDir); const old = {...process.env}; Object.assign(process.env, {GENEALOGY_TEST: '1'});
    const srv = async (name, dir) => { const p = new PhpServer({phpPath: PHP, appRoot: R, pool: 2, dataDir: dir, mediaDir: path.join(dir, 'media'), sessionDir: path.join(tmp, name + '-s'), logFile: path.join(tmp, name + '.log')}); p.on('error', () => {}); await p.start(); return p; };
    const main = p => { const jar = {}; let csrf = ''; const ask = async (u, o = {}) => { const r = await p.request(u, {timeout: 90000, ...o, headers: {...(o.headers || {}), cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')}}); for (const c of [].concat(r.headers['set-cookie'] || [])) { const kv = c.split(';')[0], i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); } return r; };
        return {reset: () => { csrf = ''; }, get: async (a, q = '') => JSON.parse((await ask(`/api.php?action=${a}${q}`)).body.toString() || '{}'), post: async b => { if (!csrf) csrf = JSON.parse((await ask('/')).body.toString().match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]); const r = await ask('/api.php?action=inat3_write', {method: 'POST', body: JSON.stringify({...b, csrf}), headers: {'content-type': 'application/json', 'x-csrf-token': csrf}}); const j = JSON.parse(r.body.toString()); if (r.status !== 200) throw new Error(b.op + ' : ' + JSON.stringify(j)); return j.result; }}; };
    const rx = await srv('rx', rxDir), gate = new LanGate({server: rx, dataDir: rxDir, appRoot: R, test: {bind: '127.0.0.1', address: HOME, peer: () => '192.168.1.52'}}); let tx = null;
    try {
        await gate.open({passwordOk: true}); process.env.LCNDA_I3_TEST_DIAL = `127.0.0.1:${gate.port}`; tx = await srv('tx', txDir); const S = main(tx); await main(rx).post({op: 'lan_receiver', on: true});
        await S.post({op: 'lan_pair_start', host: `${HOME.ip}:${gate.port}`, invite: gate.status().invite?.code || '', name: 'Portable'}); gate.accept(gate.status().requests.find(x => x.name === 'Portable').id, 'sauvegarde'); assert.equal((await S.post({op: 'lan_pair_poll'})).state, 'accepte');
        const stF = path.join(txDir, 'sauvegarde-reseau.json'), st = f => { const j = JSON.parse(fs.readFileSync(stF)); f(j); fs.writeFileSync(stF, JSON.stringify(j)); }, g2 = path.join(txDir, 'genealogies', 'durand'), reg = active => fs.writeFileSync(path.join(txDir, 'genealogies.json'), JSON.stringify({active, main_name: 'MAZAUD', list: [{id: 'durand', name: 'DURAND', created_at: '2026-12-01'}]}));
        for (const n of ['a.jpg', 'b.jpg', 'c.jpg']) fs.writeFileSync(path.join(txDir, 'media', n), crypto.randomBytes(1 << 20)); seed(g2, 'DURAND'); const dj = crypto.randomBytes(200000), ej = crypto.randomBytes(90000); fs.writeFileSync(path.join(g2, 'media', 'd.jpg'), dj); fs.writeFileSync(path.join(g2, 'media', 'e.jpg'), ej);
        await t('un envoi commencé dans une généalogie n’est jamais fini avec les photos d’une autre ; un retour repris recompte ce qui est déjà revenu', async () => {
            reg(''); st(j => { j.test_step = 0; }); let r = await S.post({op: 'lan_push', fresh: true}), n = 0; while (r.sent === 0 && n++ < 60) r = await S.post({op: 'lan_push'}); assert.ok(!r.done && r.sent > 0, 'l’envoi devait être en route : ' + JSON.stringify(r));
            reg('durand'); S.reset(); st(j => { delete j.test_step; }); assert.equal((await S.get('inat3', '&op=lan')).upload ?? null, null, '« Reprendre » proposé pour l’envoi d’une autre généalogie'); n = 0; do { r = await S.post({op: 'lan_push', fresh: false}); } while (!r.done && n++ < 200); assert.ok(r.done);
            const l = await S.post({op: 'lan_restore_list', source: 'remote'}); let x = await S.post({op: 'lan_restore_start', source: 'remote', name: l.copies[0].name, key: ''}); const gd = path.join(txDir, 'genealogies', x.gid); fs.mkdirSync(path.join(gd, 'media'), {recursive: true}); fs.writeFileSync(path.join(gd, 'media', 'd.jpg'), dj); // revenu juste avant une coupure
            while (!x.done) x = await S.post({op: 'lan_restore_step', key: ''}); assert.equal(php(gd, `$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); echo '@@', json_encode($p->query("SELECT last_name FROM persons ORDER BY id LIMIT 1")->fetchColumn());`), 'DURAND');
            assert.ok(fs.readFileSync(path.join(gd, 'media', 'd.jpg')).equals(dj) && fs.readFileSync(path.join(gd, 'media', 'e.jpg')).equals(ej)); assert.equal(x.n_skipped + x.n_missing + x.n_damaged, 0, JSON.stringify(x));
        });
    } finally { gate.close?.(); for (const p of [rx, tx]) { try { await p?.stop(); } catch (_) {} } for (const k of ['GENEALOGY_TEST', 'LCNDA_I3_TEST_DIAL']) { if (k in old) process.env[k] = old[k]; else delete process.env[k]; } }
}

async function conversation() {
    console.log('💬 Les longues conversations');
    await t('sauvegarde des SMS d’un téléphone : un brouillon ou un envoi raté n’est jamais mis dans la bouche du proche ; un « > » dans un message ne l’efface pas', () => {
        const C = require('../assets/js/app-inattendues-2a-core.js'), sms = (type, body) => `<sms address="0612345678" date="${1355000000000 + type}" type="${type}" body="${body}" contact_name="Rose" />`, mms = (box, text) => `<mms address="0612345678" date="${1355000000100 + box}" msg_box="${box}" contact_name="Rose"><parts><part ct="text/plain" text="${text}" /></parts></mms>`;
        const l = C.parseSmsXml(`<?xml version="1.0"?><smses>${[1, 2, 3, 4, 5, 6].map(k => sms(k, `n° ${k} :> j'arrive`)).join('')}${[1, 2, 3, 4].map(k => mms(k, `image ${k} > suite`)).join('')}</smses>`)[0].messages;
        assert.deepEqual(l.map(m => `${m.me ? 'moi' : m.sender} : ${m.body}`), ['Rose', 'moi', 'moi', 'moi', 'moi', 'moi'].map((w, i) => `${w} : n° ${i + 1} :> j'arrive`).concat(['Rose', 'moi', 'moi', 'moi'].map((w, i) => `${w} : image ${i + 1} > suite`)));
    });
    await t('🎬 les chapitres d’un film : une ligne qui ne commence pas par « minutes:secondes » est dite, jamais perdue sans un mot', () => {
        const {parseChapters} = require('../assets/js/app-inattendues-2a-core.js');
        assert.deepEqual(parseChapters('0:00 Le repas\n 1:02:10  Le gâteau \n\n25:00\n'), {chapters: [{t: 0, title: 'Le repas'}, {t: 3730, title: 'Le gâteau'}], lost: ''});
        for (const l of ['4.30 Les mariés sortent', 'La danse 12:05', '1h02:10 Le gâteau', '- 20:00 Le feu']) assert.equal(parseChapters('0:00 Le repas\n' + l).lost, l);
        assert.match(fs.readFileSync(path.join(R, 'assets/js/heritage-inattendues-2a.js'), 'utf8'), /parseChapters\(form\.elements\.chapters\.value\)/);
    });
    const dir = mkdir('conv'); seed(dir); const s = await serve(dir), mk = n => Array.from({length: n}, (_, i) => ({ts: new Date(Date.UTC(2012, 0, 1) + i * 6e5).toISOString().slice(0, 19), sender: i % 2 ? 'Rose' : 'Moi', me: 1 - i % 2, body: i === n - 1 ? 'Le dernier message' : 'message ' + i, kind: 'text'})), imp = n => s.post('i2a_write', {op: 'thread_import', title: 'Rose', me: 'Moi', source: 'text', messages: mk(n)});
    try {
        await t('60 000 messages : tous gardés, tous relus ; plus de 100 000 : refusé, rien n’est coupé sans le dire', async () => {
            const r = await imp(60000); assert.equal(r.body.n, 60000); const m = (await s.get('i2a', {op: 'thread', id: r.body.id})).body.messages; assert.equal(m.length, 60000); assert.equal(m.at(-1).body, 'Le dernier message');
            const x = await imp(100001); assert.equal(x.status, 422); assert.match(x.body.error, /100000/);
        });
        await t('l’atelier du roman et le wiki : un long texte revient en entier, ou il est refusé avec des mots (jamais coupé sans le dire)', async () => {
            const sc = text => ({title: '', year: 1912, place: '', persons: [], text}), save = data => s.post('i2a_write', {op: 'roman_save', id: 0, title: 'Les Moulins', data}), acts = n => Array.from({length: n}, () => ({title: 'Acte', scenes: [sc('x')]}));
            const r = await save({acts: [{title: 'Acte I', scenes: [sc('é'.repeat(100000))]}], era: 'Corrèze. '.repeat(60).trim(), notes: 'n'.repeat(20000)}); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200));
            const d = (await s.get('i2a', {op: 'roman', id: r.body.id})).body.roman.data; assert.equal(d.acts[0].scenes[0].text.length, 100000); assert.equal(d.era, 'Corrèze. '.repeat(60).trim()); assert.equal(d.notes.length, 20000);
            for (const [quoi, x] of [['scène', {acts: [{title: 'A', scenes: [sc('é'.repeat(100001) + 'fin')]}]}], ['notes', {acts: [], notes: 'n'.repeat(20001)}], ['31 actes', {acts: acts(31)}], ['121 scènes', {acts: [{title: 'A', scenes: Array.from({length: 121}, () => sc('x'))}]}]]) { const e = await save(x); assert.equal(e.status, 422, quoi); assert.match(e.body.error, /rien n’a été enregistré/, quoi); }
            const w = await s.post('i2a_write', {op: 'wiki_save', title: 'Le moulin', body: 'é'.repeat(200001)}); assert.equal(w.status, 422); assert.equal((await s.get('i2a', {op: 'romans'})).body.romans.length, 1);
        });
    } finally { s.stop(); }
}

(async () => {
    const seul = process.argv[2] || ''; // node tests/test-relecture-H.js musique : cette partie seulement
    try { for (const f of [musique, site, publication, sauvegarde, conversation]) { if (!seul || f.name === seul) await f(); } } catch (e) { fail++; console.error(e); } finally { fs.rmSync(TMP, {recursive: true, force: true}); }
    console.log(`\n${pass} réussi(s), ${fail} échec(s)`); process.exit(fail ? 1 : 0);
})();
