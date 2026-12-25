#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ℹ️ Infos du fichier — node tests/test-infos-fichier.js (navigateur : flock …/browser.lock node tests/test-infos-fichier.js)
 *  Node (assets/js/app-infos-fichier-lire.js + assets/vendor/exifr) : des images fabriquées ici (GD, puis EXIF/GPS/vignette/ICC/IPTC/XMP
 *   écrits par app-meta-ecrire.js ou à la main) — JPEG, PNG (iCCP, tEXt), WebP (VP8X, EXIF, XMP, ICCP), GIF (commentaire), TIFF ;
 *   les noms en clair, les unités, le résumé, les octets montrés sans danger, une image sans rien.
 *  Navigateur : le volet sous l'image (Replié, Ouvert, Jamais, retenu) ; exifr chargé seulement à l'ouverture ; 🔎 Tout voir (rubriques,
 *   nombres, recherche, noms techniques, vignette cachée, tout copier, exporter) ; le ⋯ (copier, 🧺 prendre, 📥 mettre dans, 📅 la date
 *   « probable » et ↶, ✏️ corriger) ; 🧹 effacer (Traitements par lot) ; le clic droit ; les Réglages ; une image masquée : rien ;
 *   👁 Regarder un fichier ; consultation : lecture seule, GPS d'une photo de vivant caché ; 1440, 390, sombre ; une info du fichier n'est
 *   jamais lue comme du HTML ; lire ne fait que des GET ; aucune requête externe ; aucune erreur.
 *  Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE. Aucune photo téléchargée.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const attendre = require('./lib/attendre.js'); // (waitForFunction n’attend pas une promesse)
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-infos-fichier-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0;
const t = async (name, fn) => { if (process.env.IF_ONLY && !new RegExp(process.env.IF_ONLY).test(name)) return; try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n   ', e && e.stack ? e.stack.split("\n").slice(0, process.env.IF_LONG ? 30 : 4).join("\n    ") : e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const finish = () => { console.log(`\n${count} réussi(s), ${failed} échec(s)`); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} process.exit(failed ? 1 : 0); };

/* ═════ les images d'essai : GD, puis les infos écrites ici ═════ */
const phpPath = findPhp([devBundledPhp()]);
function baseImages() {
    const dir = fs.mkdtempSync(path.join(tmp, 'base-'));
    const r = spawnSync(phpPath || 'php', [...(phpPath ? phpRuntimeArgs(phpPath) : []), '-r', String.raw`$d = $argv[1]; $im = imagecreatetruecolor(32, 24); imagefill($im, 0, 0, imagecolorallocate($im, 180, 160, 120)); imagefilledrectangle($im, 4, 4, 20, 14, imagecolorallocate($im, 90, 60, 40));
imagejpeg($im, "$d/b.jpg", 85); imagepng($im, "$d/b.png"); if (function_exists('imagewebp')) imagewebp($im, "$d/b.webp", 80); imagetruecolortopalette($im, false, 16); imagegif($im, "$d/b.gif");`, dir], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const rd = f => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f)) : null);
    return { jpg: rd('b.jpg'), png: rd('b.png'), webp: rd('b.webp'), gif: rd('b.gif') };
}
function fixtures(W, base) {
    const le = true;
    const A = s => { const b = Buffer.from(String(s) + '\0', 'utf8'); return { type: 2, cnt: b.length, data: new Uint8Array(b) }; };
    const R = list => { const d = new Uint8Array(list.length * 8), dv = new DataView(d.buffer); list.forEach(([a, b], i) => { dv.setUint32(i * 8, a, le); dv.setUint32(i * 8 + 4, b, le); }); return { type: 5, cnt: list.length, data: d }; };
    const S = v => { const d = new Uint8Array(2); new DataView(d.buffer).setUint16(0, v, le); return { type: 3, cnt: 1, data: d }; };
    const U = bytes => ({ type: 7, cnt: bytes.length, data: new Uint8Array(bytes) });
    const tree = { le, ifd0: new Map([[0x010f, A('Canon')], [0x0110, A('Canon EOS 300')], [0x013b, A('J. LACOMBE')], [0x0131, A('LCNDA essai')], [0x0112, S(1)]]),
        exif: new Map([[0x829a, R([[1, 250]])], [0x829d, R([[8, 1]])], [0x8827, S(100)], [0x9003, A('1998:08:14 16:22:05')], [0x9004, A('2009:03:02 10:11:40')], [0x920a, R([[50, 1]])], [0x927c, U(Array.from({ length: 64 }, (_, i) => i))]]),
        gps: new Map([[0x0000, { type: 1, cnt: 4, data: new Uint8Array([2, 3, 0, 0]) }], [0x0001, A('N')], [0x0002, R([[45, 1], [45, 1], [5112, 100]])], [0x0003, A('E')], [0x0004, R([[4, 1], [50, 1], [852, 100]])]]),
        interop: new Map(), ifd1: new Map([[0x0103, S(6)]]), thumb: new Uint8Array(base.jpg) };
    const tiff = W.buildTiff(tree);
    const seg = (m, body) => { const h = Buffer.alloc(4); h[0] = 0xff; h[1] = m; h.writeUInt16BE(body.length + 2, 2); return Buffer.concat([h, body]); };
    const icc = (() => { const desc = Buffer.alloc(12 + 16 + 67); desc.write('desc', 0); desc.writeUInt32BE(17, 8); desc.write('LCNDA essai sRGB', 12, 'latin1');
        const tags = Buffer.alloc(16); tags.writeUInt32BE(1, 0); tags.write('desc', 4); tags.writeUInt32BE(144, 8); tags.writeUInt32BE(desc.length, 12);
        const h = Buffer.alloc(128); h.writeUInt32BE(128 + 16 + desc.length, 0); h.write('lcms', 4); h.writeUInt32BE(0x02100000, 8); h.write('mntr', 12); h.write('RGB ', 16); h.write('XYZ ', 20);
        h.writeUInt16BE(2020, 24); h.writeUInt16BE(1, 26); h.writeUInt16BE(2, 28); h.write('acsp', 36); h.write('APPL', 40); h.writeInt32BE(63190, 68); h.writeInt32BE(65536, 72); h.writeInt32BE(54061, 76); h.write('lcms', 80);
        return Buffer.concat([h, tags, desc]); })();
    const jbase = Buffer.from(base.jpg);
    const raw = Buffer.concat([jbase.subarray(0, 2), seg(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), Buffer.from(tiff)])), seg(0xe2, Buffer.concat([Buffer.from('ICC_PROFILE\0', 'latin1'), Buffer.from([1, 1]), icc])), jbase.subarray(2)]);
    const info = { title: 'Maison VALOMBRE', description: 'La maison familiale, été', rights: '© Famille DURAND', people: ['Jean MAZAUD'], city: 'Valombre', country: 'France' };
    const jpg = Buffer.from(W.writeMeta(new Uint8Array(raw), info).bytes); // une copie : app-meta-ecrire lit x.data.buffer (pas un Buffer de Node mis en commun)
    const evil = Buffer.from(W.writeMeta(new Uint8Array(raw), { ...info, title: '<img src=x onerror="window.__pwned=1">VALOMBRE', description: '<script>window.__pwned=2</script>' }).bytes);
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(W.crc32(td)); return Buffer.concat([len, td, c]); };
    const pbase = Buffer.from(base.png);
    const png = Buffer.from(W.writeMeta(new Uint8Array(Buffer.concat([pbase.subarray(0, 33), chunk('iCCP', Buffer.concat([Buffer.from('LCNDA sRGB\0\0', 'latin1'), zlib.deflateSync(icc)])), chunk('tEXt', Buffer.from('Author\0J. LACOMBE', 'latin1')), pbase.subarray(33)])), { ...info, date: W.parseDate('14 août 1998 16:22'), gps: { lat: 45.7642, lon: 4.8357 } }).bytes);
    let webp = null;
    if (base.webp) {
        const xmp = Buffer.from('<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:lr="http://ns.adobe.com/lightroom/1.0/"><dc:subject><rdf:Bag><rdf:li>maison familiale</rdf:li><rdf:li>été</rdf:li></rdf:Bag></dc:subject><lr:hierarchicalSubject><rdf:Bag><rdf:li>Familles|DURAND</rdf:li></rdf:Bag></lr:hierarchicalSubject></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>', 'utf8');
        const wb = Buffer.from(base.webp), wch = []; for (let i = 12; i + 8 <= wb.length;) { const len = wb.readUInt32LE(i + 4); wch.push(wb.subarray(i, i + 8 + len + (len & 1))); i += 8 + len + (len & 1); }
        const rc = (type, data) => { const h = Buffer.alloc(8); h.write(type, 0, 'latin1'); h.writeUInt32LE(data.length, 4); return Buffer.concat([h, data, data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
        const vp8x = Buffer.alloc(10); vp8x[0] = 0x20 | 0x08 | 0x04; vp8x.writeUIntLE(31, 4, 3); vp8x.writeUIntLE(23, 7, 3);
        const body = Buffer.concat([rc('VP8X', vp8x), rc('ICCP', icc), ...wch, rc('EXIF', Buffer.from(tiff)), rc('XMP ', xmp)]);
        const sz = Buffer.alloc(4); sz.writeUInt32LE(body.length + 4);
        webp = Buffer.concat([Buffer.from('RIFF'), sz, Buffer.from('WEBP'), body]);
    }
    const g = Buffer.from(base.gif), gi = g.length - 1;
    const gif = Buffer.concat([g.subarray(0, gi), Buffer.from([0x21, 0xfe, 14]), Buffer.from('Ferme VALOMBRE', 'latin1'), Buffer.from([0]), g.subarray(gi)]);
    return { jpg, evil, png, webp, gif, tiff: Buffer.from(tiff), bare: Buffer.from(base.png) };
}

(async () => {
    /* ═════ Node : la lecture ═════ */
    const W = require('../assets/js/app-meta-ecrire.js');
    require('../assets/js/app-photos-meta.js');
    const L = require('../assets/js/app-infos-fichier-lire.js');
    const exifr = require('../assets/vendor/exifr/exifr.full.umd.js');
    if (!phpPath) { console.log('— PHP absent : images d’essai impossibles'); return finish(); }
    const FX = fixtures(W, baseImages());
    const read = (k, name) => L.read(FX[k], { exifr, name, size: FX[k].length });
    const F = (r, id) => r.fields.find(f => f.id === id);
    const grp = (r, id) => r.groups.find(g => g.id === id).fields.length;

    await t('vendor : exifr 7.1.3 avec sa licence MIT et son README, jamais chargé d’office par index.php', () => {
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/vendor/exifr/LICENSE'), 'utf8'), /MIT License[\s\S]*Mike Kova/);
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/vendor/exifr/README.txt'), 'utf8'), /7\.1\.3/);
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
        assert.ok(!/src="[^"]*vendor\/exifr/.test(idx), 'chargé à la demande seulement');
        assert.match(idx, /app-infos-fichier-lire\.js\?v=\d+/); assert.match(idx, /app-infos-fichier\.js\?v=\d+/); assert.match(idx, /infos-fichier\.css\?v=\d+/);
        assert.equal(typeof exifr.parse, 'function');
    });
    await t('JPEG : EXIF, GPS, IPTC, XMP, ICC, fichier — rangés, noms en clair, unités', async () => {
        const r = await read('jpg', 'maison.jpg');
        assert.equal(r.format, 'jpg'); assert.equal(r.formatName, 'JPEG');
        for (const g of ['exif', 'gps', 'iptc', 'xmp', 'icc', 'file']) assert.ok(grp(r, g) > 0, g);
        assert.equal(F(r, 'ifd0.Model').text, 'Canon EOS 300'); assert.equal(F(r, 'ifd0.Model').label, 'Modèle de l’appareil');
        assert.equal(F(r, 'exif.ExposureTime').text, '1/250 s'); assert.equal(F(r, 'exif.FNumber').text, 'f/8'); assert.equal(F(r, 'exif.ISO').text, '100 ISO'); assert.equal(F(r, 'exif.FocalLength').text, '50 mm');
        assert.equal(F(r, 'exif.DateTimeOriginal').text, '14 août 1998, 16 h 22'); assert.equal(F(r, 'exif.CreateDate').label, 'Date de numérisation');
        assert.equal(F(r, 'gps.GPSLatitude').text, '45° 45′ 51,12″'); assert.equal(F(r, 'gps.latitude').text, '45,7642');
        assert.equal(F(r, 'iptc.City').text, 'Valombre'); assert.equal(F(r, 'iptc.CopyrightNotice').text, '© Famille DURAND', 'IPTC en UTF-8');
        assert.equal(F(r, 'xmp-dc.dc:title').text, 'Maison VALOMBRE'); assert.equal(F(r, 'xmp-Iptc4xmpExt.Iptc4xmpExt:PersonInImage').text, 'Jean MAZAUD');
        assert.ok(F(r, 'xmp-raw.XMP').text.startsWith('<?xpacket'), 'le paquet XMP brut');
        assert.equal(F(r, 'icc.ProfileDescription').text, 'LCNDA essai sRGB'); assert.equal(F(r, 'icc.ProfileClass').text, 'Écran');
        assert.equal(F(r, 'file.Dimensions').text, '32 × 24 px'); assert.match(F(r, 'file.FileSize').text, /Ko \([\d\s ]+ octets\)/); assert.match(F(r, 'file.SHA256').text, /^[0-9a-f]{64}$/);
        assert.ok(r.thumbnail && r.thumbnail.length > 100 && r.thumbnail[0] === 0xff && r.thumbnail[1] === 0xd8, 'la vignette cachée (IFD1)');
        assert.equal(r.count, r.fields.length); assert.ok(r.count >= 60, String(r.count));
    });
    await t('JPEG : le résumé (date de prise, appareil, réglages, lieu, auteur, mots-clés, image) et le GPS', async () => {
        const r = await read('jpg', 'maison.jpg'), s = r.summary;
        assert.equal(s.date.text, '14 août 1998, 16 h 22'); assert.equal(s.date.iso, '1998-08-14 16:22:05');
        assert.equal(s.camera.text, 'Canon EOS 300'); assert.equal(s.settings.text, '1/250 s · f/8 · 100 ISO · 50 mm');
        assert.equal(s.place.text, '45,7642 N · 4,8357 E — Valombre, France'); assert.equal(s.author.text, 'J. LACOMBE');
        assert.match(s.image.text, /^32 × 24 px · JPEG · \d+ Ko · LCNDA essai sRGB$/);
        assert.ok(Math.abs(r.gps.lat - 45.7642) < 1e-4 && Math.abs(r.gps.lon - 4.8357) < 1e-4);
    });
    await t('des octets montrés sans danger : ‹ 64 octets › et le début en hexadécimal', async () => {
        const r = await read('jpg', 'maison.jpg'), m = F(r, 'makerNote.MakerNote');
        assert.equal(m.binary, true); assert.match(m.text, /^‹ 64 octets › 00 01 02 03 04 05/); assert.ok(m.text.length < 120);
    });
    await t('PNG : profil ICC compressé (iCCP), texte tEXt, EXIF et XMP écrits par l’app', async () => {
        const r = await read('png', 'maison.png');
        assert.equal(r.formatName, 'PNG'); assert.equal(F(r, 'icc.ProfileDescription').text, 'LCNDA essai sRGB');
        assert.ok(r.fields.some(f => f.tech === 'Author' && f.text === 'J. LACOMBE'), 'tEXt Author');
        assert.equal(r.summary.date.text, '14 août 1998, 16 h 22'); assert.match(r.summary.place.text, /^45,7642 N · 4,8357 E/);
        assert.equal(F(r, 'xmp-photoshop.photoshop:City').text, 'Valombre');
    });
    await t('WebP (lu à part) : morceaux VP8X/ICCP/EXIF/XMP, mots-clés XMP, appareil', async () => {
        if (!FX.webp) return console.log('  (GD sans WebP : sauté)');
        const r = await read('webp', 'maison.webp');
        assert.equal(r.formatName, 'WebP'); assert.equal(F(r, 'file.Chunks').text, 'VP8X, ICCP, VP8, EXIF, XMP');
        assert.equal(r.summary.camera.text, 'Canon EOS 300'); assert.deepEqual(r.summary.keywords.list, ['maison familiale', 'été']);
        assert.equal(F(r, 'xmp-lr.lr:hierarchicalSubject').text, 'Familles|DURAND'); assert.equal(F(r, 'icc.ProfileDescription').text, 'LCNDA essai sRGB');
    });
    await t('GIF (lu à part) : version, images, commentaire ; TIFF : EXIF, GPS, vignette', async () => {
        const g = await read('gif', 'ferme.gif');
        assert.equal(g.formatName, 'GIF'); assert.ok(g.fields.some(f => f.tech === 'Comment' && f.text === 'Ferme VALOMBRE')); assert.equal(g.summary.image.text, `32 × 24 px · GIF · ${FX.gif.length} octets`);
        assert.equal(F(g, 'file.FileSize').text, `${FX.gif.length} octets`, 'pas « 77 octets (77 octets) »');
        const tf = await read('tiff', 'scan.tif');
        assert.equal(tf.formatName, 'TIFF'); assert.equal(tf.summary.camera.text, 'Canon EOS 300'); assert.ok(tf.gps && tf.thumbnail);
    });
    await t('une image sans rien : « hidden » à 0, juste le fichier', async () => {
        const r = await read('bare', 'vide.png');
        assert.equal(r.hidden, 0); assert.equal(grp(r, 'exif') + grp(r, 'gps') + grp(r, 'iptc') + grp(r, 'xmp') + grp(r, 'icc'), 0); assert.ok(grp(r, 'file') >= 4);
        assert.equal(r.summary.date, undefined); assert.equal(r.gps, null);
    });
    await t('pas une image, ou abîmée : lu sans planter (le fichier seulement)', async () => {
        const r = await L.read(new Uint8Array(Buffer.from('Bonjour, rien d’une image')), { exifr, name: 'note.txt' });
        assert.ok(r.fields.some(f => f.tech === 'FileName')); assert.equal(r.gps, null);
        const cut = await L.read(new Uint8Array(FX.jpg.subarray(0, 300)), { exifr, name: 'coupe.jpg' }); assert.ok(cut.fields.length >= 1);
    });

    /* ═════ Navigateur ═════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw) { console.log('— navigateur : Playwright absent, partie sautée'); return finish(); }
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const q = sql => JSON.parse(php(`require 'lib/bootstrap.php'; echo json_encode(db()->query(base64_decode('${Buffer.from(sql).toString('base64')}'))->fetchAll(PDO::FETCH_ASSOC));`));
    const files = { 'maison.jpg': FX.jpg, 'vivant.jpg': FX.jpg, 'masque.jpg': FX.jpg, 'vide.png': FX.bare, 'piege.jpg': FX.evil };
    for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(tmp, 'media', n), b);
    const ID = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status) VALUES(1,'Jean','MAZAUD','male',1,'deceased'),(2,'Paul','LACOMBE','male',0,'living'),(3,'Louise','DURAND','female',0,'deceased'),(4,'Anne','VALOMBRE','female',0,'deceased')");
$pdo->exec("INSERT OR REPLACE INTO app_settings(key, value) VALUES('start_person_id', '1')");
$ids = [];
foreach ([['maison.jpg', 'Maison VALOMBRE', 1], ['vivant.jpg', 'Paul LACOMBE au jardin', 2], ['masque.jpg', 'Ferme DURAND', 3], ['vide.png', 'Carte VALOMBRE', 4], ['piege.jpg', 'Grange LACOMBE', 1]] as [$f, $t, $who]) {
    $pdo->prepare("INSERT INTO media(title, media_type, filename, source_type) VALUES(?, 'image', ?, 'upload')")->execute([$t, $f]); $id = (int) $pdo->lastInsertId(); $ids[$f] = $id;
    $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$id, $who]);
}
echo json_encode($ids);`).trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [], natives = [], writes = [];
    let watchWrites = false;
    const newPage = async ({ width = 1440, height = 950, dark = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', permissions: ['clipboard-read', 'clipboard-write'] });
        await ctx.addInitScript(dk => { try { if (dk) { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...cur, preset: 'dark' })); } } catch (_) {} }, dark);
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort());
        const page = await ctx.newPage(); page.setDefaultTimeout(12000);
        page.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        page.on('dialog', d => { natives.push(d.type()); d.dismiss().catch(() => {}); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/([a-c]\.)?(tile\.openstreetmap\.(org|fr)|server\.arcgisonline\.com)\//.test(u)) outside.push(u); if (watchWrites && r.method() !== 'GET' && !/action=save_settings/.test(u)) writes.push(`${r.method()} ${u}`); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.infosFichier && window.LCNDA_INFOSF && window.LCNDA_EXT?.openDialog && window.LCNDA_UI?.menuAt, null, { timeout: 30000 });
        if (dark) await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        return page;
    };
    const item = (f, title) => ({ id: ID[f], title, filename: f, media_type: 'image' });
    const IT = { maison: item('maison.jpg', 'Maison VALOMBRE'), vivant: item('vivant.jpg', 'Paul LACOMBE au jardin'), masque: item('masque.jpg', 'Ferme DURAND'), vide: item('vide.png', 'Carte VALOMBRE'), piege: item('piege.jpg', 'Grange LACOMBE') };
    const openLb = (p, it, ro = false) => p.evaluate(([x, r]) => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_APP.openLightbox([x], 0, r); }, [it, ro]).then(() => sleep(300));
    const BOX = '#lightbox .lightbox-details > [data-if-box]';
    const closeAll = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].reverse().forEach(d => d.close())).then(() => sleep(150));
    const closeTop = p => p.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1)?.close()).then(() => sleep(150));
    const menuItems = p => p.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
    const pick = (p, re) => p.evaluate(src => { const r = new RegExp(src); const b = [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => r.test(x.textContent)); b?.click(); return !!b; }, re.source);
    const toasts = p => p.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast')].map(x => x.textContent.replace(/\s+/g, ' ')).join(' | '));
    const undoLast = p => p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [data-undo]')].filter(x => /Annuler/.test(x.textContent)).at(-1); b?.click(); return !!b; });
    const clip = p => p.evaluate(() => navigator.clipboard.readText());
    const fits = p => p.evaluate(() => { const vw = document.documentElement.clientWidth, d = [...document.querySelectorAll('dialog[open]')].at(-1); const all = [...(d || document).querySelectorAll('.if-box, .if-box *, .if-dlg *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > vw + 1 && !e.closest('.if-raw'); }).map(e => e.outerHTML.slice(0, 80));
        return { page: document.documentElement.scrollWidth, vw, over: all, dsw: d ? d.scrollWidth : 0, dcw: d ? d.clientWidth : 0 }; });
    try {
        const page = await newPage();
        const post = (a, b) => page.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, {}, { method: 'POST', body: y }); } catch (e) { return { error: e.message }; } }, [a, b]);

        await t('Replié (proposé) : une ligne sous l’image, exifr pas encore chargé', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-chip]`);
            const s = await page.evaluate(sel => { const b = document.querySelector(sel); return { chip: b.querySelector('[data-if-chip]').textContent, exp: b.querySelector('[data-if-chip]').getAttribute('aria-expanded'), body: b.querySelector('[data-if-body]').hidden, after: !!(document.getElementById('lightbox-caption').compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING), ex: !!window.exifr || !!document.querySelector('script[data-if-exifr]') }; }, BOX);
            assert.match(s.chip, /ℹ️ Infos du fichier ▸/); assert.equal(s.exp, 'false'); assert.equal(s.body, true); assert.equal(s.after, true, 'sous le titre'); assert.equal(s.ex, false, 'exifr chargé seulement à l’ouverture');
        });
        await t('ouvert : le résumé (date, appareil, réglages, lieu, auteur), la phrase GPS juste ; lire ne fait que des GET ; retenu', async () => {
            watchWrites = true;
            await page.click(`${BOX} [data-if-chip]`); await page.waitForSelector(`${BOX} [data-if-v="date"]`);
            const s = await page.evaluate(sel => { const b = document.querySelector(sel); const v = k => b.querySelector(`[data-if-v="${k}"]`)?.textContent; return { date: v('date'), camera: v('camera'), settings: v('settings'), place: v('place'), author: v('author'), warn: b.querySelector('.if-warn')?.textContent || '', all: b.querySelector('[data-if-all]')?.textContent, fix: !!b.querySelector('[data-if-fix]'), strip: !!b.querySelector('[data-if-strip]'), ex: !!document.querySelector('script[data-if-exifr]'), html: b.innerHTML }; }, BOX);
            watchWrites = false;
            assert.equal(s.date, '14 août 1998, 16 h 22'); assert.equal(s.camera, 'Canon EOS 300'); assert.equal(s.settings, '1/250 s · f/8 · 100 ISO · 50 mm');
            assert.equal(s.place, '45,7642 N · 4,8357 E — Valombre, France'); assert.equal(s.author, 'J. LACOMBE');
            assert.match(s.warn, /contient sa position GPS\. Elle est retirée d’office quand on partage .*pas quand on télécharge le fichier lui-même ni dans une sauvegarde/);
            assert.match(s.all, /🔎 Tout voir \(\d{2}\)/); assert.ok(s.fix && s.strip); assert.ok(s.ex);
            assert.ok(!/Personne #|fiche n°/.test(s.html));
            assert.deepEqual(writes, [], 'aucune écriture pour lire');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-infos-fichier')).open), true);
            await openLb(page, IT.vide); await page.waitForSelector(`${BOX} .if-none`);
            assert.match(await page.textContent(`${BOX} .if-body`), /Pas d’infos cachées dans ce fichier/);
            assert.equal(await page.$(`${BOX} [data-if-strip]`), null, 'rien à effacer');
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-v="date"]`); // retenu pour toutes les images
        });
        await t('une info du fichier n’est jamais lue comme du HTML', async () => {
            await openLb(page, IT.piege); await page.waitForSelector(`${BOX} [data-if-all]`);
            await page.click(`${BOX} [data-if-all]`); await page.waitForSelector('.if-dlg[open] .if-row'); await sleep(300);
            assert.equal(await page.evaluate(() => window.__pwned), undefined);
            assert.equal(await page.locator('.if-dlg[open] .if-row img').count(), 0);
            await page.fill('.if-dlg[open] [data-if-q]', 'onerror'); await sleep(200);
            assert.match(await page.textContent('.if-dlg[open] [data-if-groups]'), /<img src=x onerror/);
            await closeAll(page);
        });
        await t('⋯ d’une ligne : 📋 Copier, 🧺 Prendre, 📥 Mettre dans…, 📅 la date, ✏️ Corriger — et Copier copie', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-line="date"]`);
            await page.click(`${BOX} [data-if-line="date"]`); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            const it = await menuItems(page);
            for (const re of [/Copier/, /Prendre/, /Mettre dans/, /En faire la date de cette photo/, /Corriger dans le fichier/]) assert.ok(it.some(x => re.test(x)), `${re} ∉ ${it.join(' / ')}`);
            assert.ok(await pick(page, /Copier/)); await sleep(200);
            assert.equal(await clip(page), '14 août 1998, 16 h 22');
            await page.click(`${BOX} [data-if-line="camera"]`); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            const cam = await menuItems(page); assert.ok(!cam.some(x => /date de cette photo|Corriger/.test(x)), 'pas de date ni de correction pour l’appareil');
            await page.keyboard.press('Escape'); await sleep(150);
        });
        await t('🧺 Prendre la date : dans le panier, « probable » (jamais « certaine »)', async () => {
            await page.click(`${BOX} [data-if-line="date"]`); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok(await pick(page, /Prendre/));
            let b; for (let i = 0; i < 40; i++) { b = await page.evaluate(() => window.LCNDA_APP.api('cx_basket')); if ((b.items || []).length) break; await sleep(200); } // (waitForFunction n’attend pas une promesse)
            const x = b.items.at(-1); assert.match(x.value, /^14 août 1998, 16 h 22 \(probable : l’horloge de l’appareil peut être fausse/); assert.match(x.title, /Prise le/);
            assert.ok(!/certain/.test(x.value));
            await closeAll(page);
        });
        await t('📥 Mettre dans… : la fenêtre des connexions s’ouvre avec l’information', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-line="author"]`);
            await page.click(`${BOX} [data-if-line="author"]`); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok(await pick(page, /Mettre dans… \(fiche/)); await page.waitForSelector('dialog.cx-put[open]');
            assert.match(await page.textContent('dialog.cx-put[open]'), /J\. LACOMBE|Auteur/);
            await closeTop(page);
        });
        await t('📅 En faire la date de cette photo : la date du média, « probable », et ↶ la remet', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-line="date"]`);
            await page.click(`${BOX} [data-if-line="date"]`); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok(await pick(page, /En faire la date/));
            await attendre(page, id => window.LCNDA_APP.api('media_meta_info', { id }).then(r => r.date_text === '14 août 1998'), ID['maison.jpg'], { timeout: 8000, polling: 300 }).catch(() => {});
            assert.equal(q(`SELECT date_text FROM media WHERE id=${ID['maison.jpg']}`)[0].date_text, '14 août 1998');
            assert.match(await toasts(page), /Date de la photo : 14 août 1998 — probable/);
            assert.ok(await undoLast(page)); await sleep(1200);
            assert.equal(q(`SELECT date_text FROM media WHERE id=${ID['maison.jpg']}`)[0].date_text, '');
        });
        await t('✏️ Corriger la date ou le lieu : la fenêtre qui existe (🏷 Écrire les informations dans le fichier)', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-fix]`);
            await page.click(`${BOX} [data-if-fix]`);
            await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /Écrire les informations dans le fichier/.test(d.textContent)));
            await closeTop(page);
        });
        await t('🧹 Effacer les infos… : Traitements par lot, action « Effacer les métadonnées », cette photo', async () => {
            await page.click(`${BOX} [data-if-strip]`); await page.waitForSelector('dialog.h-lot[open]');
            const s = await page.textContent('dialog.h-lot[open]'); assert.match(s, /Effacer les métadonnées/);
            await closeTop(page);
        });
        await t('🔎 Tout voir : rubriques et nombres, vignette cachée, recherche « a sur b », noms techniques, tout copier', async () => {
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-all]`);
            await page.click(`${BOX} [data-if-all]`); await page.waitForSelector('.if-dlg[open] .if-row');
            await page.waitForFunction(() => document.querySelector('.if-dlg[open] [data-if-thumb]')?.naturalWidth > 0, null, { timeout: 5000 }).catch(() => {});
            const s = await page.evaluate(() => { const d = document.querySelector('.if-dlg[open]'); return { groups: [...d.querySelectorAll('details.if-grp')].map(x => [x.dataset.ifGroup, x.querySelector('summary').textContent]), sum: d.querySelector('.if-sumbox').textContent, th: d.querySelector('[data-if-thumb]')?.src || '', thOk: (d.querySelector('[data-if-thumb]')?.naturalWidth || 0) > 0, keys: [...d.querySelectorAll('.if-row .if-k')].map(k => k.textContent).slice(0, 5), title: d.querySelector('h2')?.textContent }; });
            assert.deepEqual(s.groups.map(g => g[0]), ['exif', 'gps', 'iptc', 'xmp', 'icc', 'file']);
            assert.match(s.groups[0][1], /EXIF.*\(\d+\)/); assert.match(s.groups[1][1], /GPS.*\(7\)/);
            assert.match(s.sum, /Canon EOS 300/); assert.match(s.th, /^blob:/); assert.ok(s.thOk, 'la vignette s’affiche'); assert.equal(s.title, 'Maison VALOMBRE');
            assert.ok(s.keys.some(k => /Description \(ImageDescription\)|Marque de l’appareil \(Make\)/.test(k)), s.keys.join(' / '));
            await page.fill('.if-dlg[open] [data-if-q]', 'valombre'); await sleep(200);
            const f = await page.evaluate(() => [...document.querySelectorAll('.if-dlg[open] details.if-grp')].map(x => [x.dataset.ifGroup, x.open, x.querySelector('summary').textContent]));
            assert.match(f.find(x => x[0] === 'iptc')[2], /\(\d+ sur 5\)/); assert.ok(f.find(x => x[0] === 'iptc')[1], 'ouverte quand elle a des résultats');
            assert.match(f.find(x => x[0] === 'gps')[2], /\(0 sur 7\)/);
            await page.fill('.if-dlg[open] [data-if-q]', ''); await page.click('.if-dlg[open] [data-if-tech]'); await sleep(150);
            assert.equal(await page.getAttribute('.if-dlg[open] [data-if-tech]', 'aria-pressed'), 'true');
            assert.equal(await page.textContent('.if-dlg[open] [data-if-field="ifd0.Model"] .if-k'), 'Model');
            await page.click('.if-dlg[open] [data-if-tech]'); await sleep(100);
            await page.click('.if-dlg[open] [data-if-copyall]'); await sleep(250);
            const c = await clip(page); assert.match(c, /Modèle de l’appareil \(Model\) : Canon EOS 300/); assert.match(c, /📍 GPS/); assert.match(c, /Nom du profil \(ProfileDescription\) : LCNDA essai sRGB/);
        });
        await t('🔎 Tout voir : ⋯ d’une information (octets) → Copier ; ⤓ Exporter : la fenêtre commune', async () => {
            await page.evaluate(() => { document.querySelector('.if-dlg[open] details.if-grp[data-if-group="exif"]').open = true; });
            await page.click('.if-dlg[open] [data-if-f="makerNote.MakerNote"]'); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok(await pick(page, /Copier/)); await sleep(200); assert.match(await clip(page), /^‹ 64 octets › 00 01 02/);
            await page.click('.if-dlg[open] [data-if-export]');
            await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /Exporter les infos du fichier/.test(d.textContent)));
            const ex = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1).textContent);
            assert.match(ex, /JSON/); assert.match(ex, /Informations : \d+/);
            await closeAll(page);
        });
        await t('clic droit sur l’image : « ℹ️ Infos du fichier » → Tout voir', async () => {
            await openLb(page, IT.maison); await page.waitForSelector('#lightbox-image');
            await page.click('#lightbox-image', { button: 'right' }); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok(await pick(page, /Infos du fichier/)); await page.waitForSelector('.if-dlg[open] .if-row');
            await closeAll(page);
        });
        await t('Réglages → Visionneuse d’images : Jamais / Replié / Ouvert (✓ · ✗), Jamais cache le volet, ↶', async () => {
            await page.evaluate(async () => { const A = window.LCNDA_APP; document.querySelectorAll('dialog[open]').forEach(d => d.close()); A.state.maintenanceTab = 'viewer_prefs'; await A.setModule('maintenance'); });
            await page.waitForSelector('#workspace .lb-prefs [data-if-prefs] [data-if-mode]', { timeout: 15000 });
            const s = await page.evaluate(() => { const x = document.querySelector('[data-if-prefs]'); return { first: x.parentElement.firstElementChild === x, modes: [...x.querySelectorAll('[data-if-mode]')].map(b => [b.dataset.ifMode, b.getAttribute('aria-checked')]), pc: (x.innerHTML.match(/✓ [^<]+<\/span> · <span class="if-n">✗ /g) || []).length, txt: x.textContent }; });
            assert.ok(s.first, 'en haut de la page'); assert.deepEqual(s.modes, [['never', 'false'], ['folded', 'true'], ['open', 'false']]); assert.equal(s.pc, 3); assert.match(s.txt, /proposé/);
            await page.click('[data-if-prefs] [data-if-mode="never"]'); await sleep(200);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-infos-fichier')).show), 'never');
            assert.match(await toasts(page), /Infos du fichier : Jamais/);
            await openLb(page, IT.maison);
            assert.equal(await page.evaluate(sel => document.querySelector(sel)?.hidden, BOX), true, 'Jamais : rien sous l’image');
            await page.click('#lightbox-image', { button: 'right' }); await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            assert.ok((await menuItems(page)).some(x => /Infos du fichier/.test(x)), 'le clic droit reste'); await page.keyboard.press('Escape');
            await closeAll(page);
            await page.evaluate(async () => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'viewer_prefs'; await A.setModule('maintenance'); });
            await page.waitForSelector('[data-if-prefs] [data-if-mode="open"]');
            await page.click('[data-if-prefs] [data-if-mode="open"]'); await sleep(200);
            await openLb(page, IT.maison); await page.waitForSelector(`${BOX} [data-if-v="date"]`); // Ouvert : tout de suite
            await closeAll(page);
            assert.ok(await undoLast(page)); await sleep(200);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-infos-fichier')).show), 'never', '↶ remet le choix d’avant');
            await page.evaluate(() => window.LCNDA_EXT.infosFichier.setPrefs({ show: 'folded', open: true }));
            assert.ok(await page.evaluate(() => (window.LCNDA_APP.SITE_DEFAULT_KEYS || []).length === 0 || window.LCNDA_APP.SITE_DEFAULT_KEYS.includes('genealogie-infos-fichier')));
        });
        await t('une image masquée (🙈) : rien, pas même le volet, ni le clic droit', async () => {
            assert.ok(!(await post('vis_set', { kind: 'media', id: ID['masque.jpg'], masked: 1 })).error);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.infosFichier && window.LCNDA_VIS?.state, null, { timeout: 30000 });
            await page.waitForFunction(id => Object.prototype.hasOwnProperty.call(window.LCNDA_VIS.state().masked || {}, String(id)), ID['masque.jpg'], { timeout: 8000 });
            await openLb(page, IT.masque); await sleep(300);
            assert.equal(await page.evaluate(sel => { const b = document.querySelector(sel); return !b || b.hidden; }, BOX), true);
            if (await page.isVisible('#lightbox-image')) { await page.click('#lightbox-image', { button: 'right' }); await sleep(300); assert.ok(!(await menuItems(page)).some(x => /Infos du fichier/.test(x))); await page.keyboard.press('Escape'); }
            await closeAll(page);
        });
        await t('👁 Regarder un fichier : le volet sous l’image (WebP, mots-clés)', async () => {
            if (!FX.webp) return;
            await page.evaluate(() => window.LCNDA_EXT.outilsB.openRegarder()); await page.waitForSelector('.ob-dlg[open] [data-ob-view]', { state: 'attached' });
            await page.setInputFiles('.ob-dlg[open] .ui-drop input[type=file]', { name: 'maison.webp', mimeType: 'image/webp', buffer: FX.webp });
            await page.waitForSelector('.ob-dlg[open] [data-ob-view] [data-if-box] [data-if-chip]');
            if ((await page.getAttribute('.ob-dlg[open] [data-if-chip]', 'aria-expanded')) !== 'true') await page.click('.ob-dlg[open] [data-if-chip]');
            await page.waitForSelector('.ob-dlg[open] [data-if-v="keywords"]');
            assert.equal(await page.textContent('.ob-dlg[open] [data-if-v="keywords"]'), 'maison familiale, été');
            assert.equal(await page.$('.ob-dlg[open] [data-if-fix]'), null, 'pas de média : rien à corriger');
            await closeAll(page);
        });

        await t('390 px et sombre : le volet et « Tout voir » tiennent, rien ne déborde', async () => {
            const p2 = await newPage({ width: 390, height: 844, dark: true });
            await p2.evaluate(() => window.LCNDA_EXT.infosFichier.setPrefs({ show: 'open', open: true }));
            await openLb(p2, IT.maison); await p2.waitForSelector(`${BOX} [data-if-v="place"]`);
            await p2.evaluate(sel => document.querySelector(sel).scrollIntoView(), BOX);
            let f = await fits(p2); assert.deepEqual(f.over, []); assert.ok(f.page <= f.vw + 1, JSON.stringify(f));
            const bg = await p2.evaluate(sel => getComputedStyle(document.querySelector(`${sel} .if-body`)).backgroundColor, BOX);
            assert.ok(!/rgb\(255, 255, 255\)/.test(bg), `fond sombre : ${bg}`);
            await p2.click(`${BOX} [data-if-all]`); await p2.waitForSelector('.if-dlg[open] .if-row');
            await p2.evaluate(() => document.querySelectorAll('.if-dlg[open] details.if-grp').forEach(d => { d.open = true; }));
            f = await fits(p2); assert.deepEqual(f.over, []); assert.ok(f.dsw <= f.dcw + 1, JSON.stringify(f));
            await p2.context().close();
        });
        await t('consultation : lecture seule (ni prendre, ni corriger, ni exporter), GPS d’une photo de vivant caché', async () => {
            assert.ok(!(await post('kiosk_enter', { password: '1234' })).error);
            const p3 = await newPage(); await p3.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 15000 });
            await p3.evaluate(() => window.LCNDA_EXT.infosFichier.setPrefs({ show: 'open', open: true }));
            const rv = await p3.evaluate(([u, id]) => window.LCNDA_EXT.infosFichier.load({ key: 'k:v', url: u, name: 'vivant.jpg', mediaId: id }).then(r => ({ hidden: !!r.gpsHidden, gps: r.fields.filter(f => f.group === 'gps' || /GPS|latitude/i.test(f.tech)).length, place: r.summary.place?.text || '' })).catch(e => ({ err: e.message })), ['media/vivant.jpg', ID['vivant.jpg']]);
            if (process.env.IF_LONG) console.log('  kiosque, photo d’un vivant :', JSON.stringify(rv));
            if (rv.err) { assert.match(rv.err, /pas pu être lu/, 'le fichier d’un vivant n’est même pas servi'); } else { assert.equal(rv.hidden, true); assert.equal(rv.gps, 0); assert.equal(rv.place, 'Valombre, France'); }
            await openLb(p3, IT.maison, true); await p3.waitForSelector(`${BOX} [data-if-v="date"]`);
            const s = await p3.evaluate(sel => { const b = document.querySelector(sel); return { place: b.querySelector('[data-if-v="place"]')?.textContent, fix: !!b.querySelector('[data-if-fix]'), strip: !!b.querySelector('[data-if-strip]') }; }, BOX);
            assert.match(s.place, /45,7642 N/, 'photo d’un défunt : le lieu reste'); assert.equal(s.fix, false); assert.equal(s.strip, false);
            await p3.click(`${BOX} [data-if-line="date"]`); await p3.waitForSelector('.ui-actmenu .ui-actmenu-i');
            const mi = await menuItems(p3); assert.equal(mi.length, 1, mi.join(' / ')); assert.match(mi[0], /Copier/); await p3.keyboard.press('Escape');
            await p3.click(`${BOX} [data-if-all]`); await p3.waitForSelector('.if-dlg[open] .if-row');
            assert.equal(await p3.$('.if-dlg[open] [data-if-export]'), null); assert.ok(await p3.$('.if-dlg[open] [data-if-copyall]'));
            await closeAll(p3);
            await p3.evaluate(async () => { await fetch('api.php?action=kiosk_exit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify({ password: '1234', csrf: window.LCNDA_APP.state.csrf }) }); });
            await p3.context().close();
        });
        await t('media_meta_info (GET) dit s’il y a un vivant, sans rien écrire', async () => {
            const r1 = await page.evaluate(id => window.LCNDA_APP.api('media_meta_info', { id }), ID['vivant.jpg']); assert.equal(r1.has_living, true);
            const r2 = await page.evaluate(id => window.LCNDA_APP.api('media_meta_info', { id }), ID['maison.jpg']); assert.equal(r2.has_living, false);
        });
        await t('aucune requête externe, aucune erreur, aucune fenêtre native', async () => {
            assert.deepEqual(outside, []); assert.deepEqual(errors, []); assert.deepEqual(natives, []);
        });
    } finally {
        await browser.close().catch(() => {}); srv.kill();
    }
    finish();
})().catch(e => { console.error(e); failed++; finish(); });
