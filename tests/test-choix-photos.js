'use strict';
/**
 * Photos (choix 22 à 25), dans le vrai navigateur et avec de vraies petites photos fabriquées ici :
 *  - tourner garde l’original, la date et le lieu (EXIF comparé octet par octet, orientations 1, 3, 6, 8) ; 4 quarts de tour = le fichier de départ ;
 *  - une photo HEIC (iPhone) devient un JPEG à l’import (date et lieu gardés), le HEIC d’origine est gardé ;
 *  - les noms compliqués reçoivent un nom simple partout où ils sont cités ; coupure au milieu reprise ; annulable ;
 *  - « Page web (.html) » : les images sont dans le fichier, les confidentielles jamais.
 * Lancer : bash …/nav.sh -t 300 node -r …/patient.js tests/test-choix-photos.js
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const R = require('./robot-maladroit.js');

let n = 0;
const ok = (v, what) => { assert.ok(v, what); n++; };
const eq = (a, b, what) => { assert.deepStrictEqual(a, b, what); n++; };
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/* ── un bloc EXIF : orientation, date de prise, position GPS ── */
function tiff(orientation) {
    const b = Buffer.alloc(256); b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4);
    const entry = (at, tag, type, count, value) => { b.writeUInt16LE(tag, at); b.writeUInt16LE(type, at + 2); b.writeUInt32LE(count, at + 4); b.writeUInt32LE(value, at + 8); };
    b.writeUInt16LE(3, 8); entry(10, 0x0112, 3, 1, orientation); entry(22, 0x8769, 4, 1, 50); entry(34, 0x8825, 4, 1, 90); b.writeUInt32LE(0, 46);
    b.writeUInt16LE(1, 50); entry(52, 0x9003, 2, 20, 150); b.writeUInt32LE(0, 64);
    b.writeUInt16LE(4, 90); entry(92, 1, 2, 2, 0); b.write('N', 100); entry(104, 2, 5, 3, 170); entry(116, 3, 2, 2, 0); b.write('E', 124); entry(128, 4, 5, 3, 194); b.writeUInt32LE(0, 140);
    b.write('1962:07:14 15:30:00\0', 150);
    [[48, 1], [51, 1], [2400, 100]].forEach(([a, c], i) => { b.writeUInt32LE(a, 170 + i * 8); b.writeUInt32LE(c, 174 + i * 8); });
    [[2, 1], [21, 1], [700, 100]].forEach(([a, c], i) => { b.writeUInt32LE(a, 194 + i * 8); b.writeUInt32LE(c, 198 + i * 8); });
    return b.subarray(0, 220);
}
const DATE = Buffer.from('1962:07:14 15:30:00');
const gpsBytes = t => Buffer.from(t.subarray(170, 218));
function exifOf(file) {
    const b = fs.readFileSync(file), i = b.indexOf('Exif\0\0');
    if (i < 0) return null;
    const len = b.readUInt16BE(i - 2);
    return b.subarray(i + 6, i - 2 + len);
}

/* ── un HEIC minimal (une image HEVC 64 × 64, la même que tests/test-convertir.js) avec son bloc EXIF ── */
const HEVC64 = /const HEVC64 = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, 'test-convertir.js'), 'utf8'))[1];
function heic(exif) {
    const u = Buffer.from(HEVC64, 'base64'), starts = [];
    for (let k = 0; k + 3 < u.length; k++) if (u[k] === 0 && u[k + 1] === 0 && (u[k + 2] === 1 || (u[k + 2] === 0 && u[k + 3] === 1))) { const s = u[k + 2] === 1 ? k + 3 : k + 4; starts.push([k, s]); k = s - 1; }
    const nals = starts.map(([, s], j) => u.subarray(s, j + 1 < starts.length ? starts[j + 1][0] : u.length));
    const typ = x => (x[0] >> 1) & 63, of = t => nals.filter(x => typ(x) === t);
    const B = (...a) => Buffer.concat(a.map(x => (Buffer.isBuffer(x) ? x : Buffer.from(x))));
    const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }, u16 = v => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
    const box = (t, ...k) => { const body = B(...k); return B(u32(body.length + 8), Buffer.from(t), body); }, full = (t, v, f, ...k) => box(t, [v, 0, 0, f], ...k);
    const ptl = Buffer.from(of(33)[0].subarray(3, 15)), arr = (t, list) => B([0x80 | t], u16(list.length), ...list.map(x => B(u16(x.length), x)));
    const hvcC = box('hvcC', [1], ptl, [0xf0, 0x00, 0xfc, 0xfd, 0xf8, 0xf8, 0, 0, 0x0f, 3], arr(32, of(32)), arr(33, of(33)), arr(34, of(34)));
    const data = B(...nals.filter(x => typ(x) < 32).map(x => B(u32(x.length), x))), ftyp = box('ftyp', 'heic', u32(0), 'mif1', 'heic');
    const ex = B(u32(6), 'Exif\0\0', exif);
    const mk = off => full('meta', 0, 0, full('hdlr', 0, 0, u32(0), 'pict', u32(0), u32(0), u32(0), [0]), full('pitm', 0, 0, u16(1)),
        full('iloc', 0, 0, [0x44, 0x00], u16(2), u16(1), u16(0), u16(1), u32(off), u32(data.length), u16(2), u16(0), u16(1), u32(off + data.length), u32(ex.length)),
        full('iinf', 0, 0, u16(2), full('infe', 2, 0, u16(1), u16(0), 'hvc1', [0]), full('infe', 2, 0, u16(2), u16(0), 'Exif', [0])),
        box('iprp', box('ipco', hvcC, full('ispe', 0, 0, u32(64), u32(64))), full('ipma', 0, 0, u32(1), u16(1), [2, 0x81, 0x02])));
    const off = ftyp.length + mk(0).length + 8;
    return B(ftyp, mk(off), u32(data.length + ex.length + 8), 'mdat', data, ex);
}

(async () => {
    const B = await R.start({base: 'famille'});
    const media = f => path.join(B.data, 'media', f), origs = () => { try { return fs.readdirSync(path.join(B.data, 'originaux-photos')).map(f => path.join(B.data, 'originaux-photos', f)); } catch (_) { return []; } };
    const inject = async () => { for (const [g, f] of [['LCNDA_HEIC', 'app-heic.js'], ['LCNDA_PAGE_IMAGES', 'app-page-images.js'], [null, 'app-originaux.js']]) { if (!await B.page.evaluate(([x, y]) => (x ? !!window[x] : !!window.LCNDA_EXT?.originaux), [g, f])) await B.page.addScriptTag({url: `assets/js/${f}`}).catch(() => {}); } };
    const post = (a, body) => B.page.evaluate(async ([x, y]) => { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r; }, [a, body]);
    const submit = async () => { await B.page.waitForSelector('dialog[open] [type=submit]', {timeout: 30000}); await B.page.click('dialog[open]:last-of-type [type=submit]'); };
    /* envoyer des fichiers par la porte ordinaire des médias */
    const send = (files, extra = {}, url = 'upload.php') => B.page.evaluate(async ([files, extra, url]) => {
        const fd = new FormData(); fd.append('csrf', window.LCNDA_APP.state.csrf); Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
        files.forEach(f => fd.append(url === 'upload.php' ? 'files[]' : 'file', new File([Uint8Array.from(atob(f.b), c => c.charCodeAt(0))], f.name), f.name));
        const r = await fetch(url, {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf}}); return await r.json();
    }, [files, extra, url]);
    const file = (name, buf) => ({name, b: buf.toString('base64')});
    try {
        await inject();
        const pid = Number(B.sql('SELECT min(id) FROM persons')[0][0]);
        const fname = id => B.sql(`SELECT filename FROM media WHERE id=${Number(id)}`)[0][0];

        /* ═════ 22 · tourner ═════ */
        // des JPEG 120 × 80 avec un carré rouge en haut à gauche de ce qu’on VOIT, rangés selon l’orientation
        B.php(`foreach ([1=>0, 3=>180, 6=>90, 8=>270] as $o => $back) { $i = imagecreatetruecolor(120, 80); imagefill($i, 0, 0, imagecolorallocate($i, 255, 255, 255)); imagefilledrectangle($i, 0, 0, 29, 29, imagecolorallocate($i, 220, 0, 0)); if ($back) $i = imagerotate($i, $back, 0); imagejpeg($i, getenv('GENEALOGY_DATA_DIR') . "/src$o.jpg", 95); }`);
        const red = (f, x, y) => B.php(`$i = imagecreatefromstring(file_get_contents('${f}')); $c = imagecolorat($i, ${x}, ${y}); echo (($c >> 16) & 255) > 150 && (($c >> 8) & 255) < 90 ? 1 : 0;`).trim() === '1';
        const dims = f => B.php(`$s = getimagesize('${f}'); echo $s[0], 'x', $s[1];`).trim();
        for (const o of [1, 3, 6, 8]) {
            const jpg = fs.readFileSync(path.join(B.data, `src${o}.jpg`)), t = tiff(o);
            const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0, t.length + 8]), Buffer.from('Exif\0\0'), t]);
            const src = Buffer.concat([jpg.subarray(0, 2), app1, jpg.subarray(2)]);
            const up = await send([file(`o${o}.jpg`, src)], {person_id: pid});
            const id = up.media[0], f = media(fname(id));
            const start = sha(f);
            await post('rotate_media_image', {media_id: id, direction: 'right'});
            const x = exifOf(f);
            eq(x.readUInt16LE(18), 1, `orientation ${o} : remise à 1`);
            const same = Buffer.from(t); same.writeUInt16LE(1, 18);
            ok(x.equals(same), `orientation ${o} : tout le bloc EXIF est celui d’origine, sauf l’orientation`);
            ok(x.includes(DATE) && gpsBytes(x).equals(gpsBytes(t)), `orientation ${o} : date et position GPS identiques octet par octet`);
            eq(dims(f), '80x120', `orientation ${o} : tournée d’un quart de tour à partir de ce qu’on voyait`);
            ok(red(f, 70, 10) && !red(f, 10, 10), `orientation ${o} : le carré est passé en haut à droite`);
            ok(origs().some(q => sha(q) === start), `orientation ${o} : l’original est gardé, octet pour octet`);
            const before = origs().length;
            for (let k = 0; k < 3; k++) await post('rotate_media_image', {media_id: id, direction: 'right'});
            eq(sha(f), start, `orientation ${o} : quatre quarts de tour redonnent le fichier de départ`);
            eq(origs().length, before, `orientation ${o} : un seul original, jamais remplacé`);
            if (o === 6) {
                await post('rotate_media_image', {media_id: id, direction: 'left'});
                const turned = sha(f);
                eq((await B.api('photo_orig_info', {media_id: id})).revert, true, 'la fiche propose de revenir à l’original');
                await post('photo_orig_restore', {media_id: id});
                eq(sha(f), start, '↺ Revenir à l’original');
                await post('photo_orig_restore', {media_id: id, undo: 1});
                eq(sha(f), turned, '↶ Annuler ce retour');
            }
        }
        // PNG et WebP : original gardé, EXIF et profil recopiés
        B.php(`foreach (['png', 'webp'] as $e) { $i = imagecreatetruecolor(40, 20); imagefill($i, 0, 0, imagecolorallocate($i, 0, 90, 200)); $f = 'image' . $e; $f($i, getenv('GENEALOGY_DATA_DIR') . "/p.$e"); }`);
        for (const e of ['png', 'webp']) {
            let src = fs.readFileSync(path.join(B.data, `p.${e}`));
            const t = tiff(1);
            if (e === 'png') { const c = Buffer.alloc(t.length + 12); c.writeUInt32BE(t.length, 0); c.write('eXIf', 4); t.copy(c, 8); c.writeUInt32BE(require('zlib').crc32 ? require('zlib').crc32(c.subarray(4, 8 + t.length)) : 0, 8 + t.length); src = Buffer.concat([src.subarray(0, 33), c, src.subarray(33)]); }
            else { const img = src.subarray(12), vp8x = Buffer.from([0x56, 0x50, 0x38, 0x58, 10, 0, 0, 0, 0x08, 0, 0, 0, 39, 0, 0, 19, 0, 0]), ex = Buffer.alloc(8); ex.write('EXIF'); ex.writeUInt32LE(t.length, 4); const body = Buffer.concat([Buffer.from('WEBP'), vp8x, img, ex, t]); const h = Buffer.alloc(8); h.write('RIFF'); h.writeUInt32LE(body.length, 4); src = Buffer.concat([h, body]); }
            const up = await send([file(`p.${e}`, src)], {person_id: pid});
            const f = media(fname(up.media[0])), start = sha(f);
            await post('rotate_media_image', {media_id: up.media[0], direction: 'left'});
            const after = fs.readFileSync(f);
            ok(after.includes(DATE) && after.includes(gpsBytes(t)), `${e} : date et lieu gardés après rotation`);
            eq(dims(f), '20x40', `${e} : tournée`);
            ok(origs().some(q => sha(q) === start), `${e} : original gardé`);
        }
        const stats = await B.api('photo_orig_stats');
        ok(stats.rotate.n === 6 && stats.rotate.bytes > 1000, 'la place prise par les originaux est comptée');
        const side = JSON.parse(B.php(`require 'lib/bootstrap.php'; require 'lib/backup.php'; echo json_encode(array_keys(backup_side_files(db())));`));
        ok(side.filter(x => x.startsWith('originaux-photos/')).length === origs().length, 'les originaux entrent dans les sauvegardes');
        // une photo du téléphone tournée dans « À trier » : original gardé, quatre quarts de tour le redonnent
        const tw = B.php(`require 'lib/bootstrap.php'; require 'lib/telephone_wifi.php'; $pdo = db(); tw_schema($pdo); $f = str_repeat('a', 32) . '.jpg'; copy(getenv('GENEALOGY_DATA_DIR') . '/src1.jpg', tw_dir() . '/' . $f);
            $pdo->prepare("INSERT INTO phone_inbox(created_ts, device_id, device_name, batch, note, for_kind, for_id, file, ext, size, width, height, taken_at, had_gps, lat, lon) VALUES(1,'d','t','b','','',0,?,'jpg',1,120,80,'',0,NULL,NULL)")->execute([$f]); $id = (int) $pdo->lastInsertId();
            $a = md5_file(tw_dir() . '/' . $f); tw_rotate($pdo, $id, 'right'); $b = md5_file(tw_dir() . '/' . $f); for ($i = 0; $i < 3; $i++) tw_rotate($pdo, $id, 'right'); echo json_encode([$a !== $b, md5_file(tw_dir() . '/' . $f) === $a]);`);
        eq(JSON.parse(tw), [true, true], '« À trier » : tourner garde l’original');

        /* ═════ 23 · HEIC ═════ */
        const t = tiff(6), H = heic(t), hh = crypto.createHash('sha256').update(H).digest('hex');
        const count = () => Number(B.sql('SELECT count(*) FROM media')[0][0]);
        let c0 = count();
        const no = send([file('IMG_0001.HEIC', H)], {person_id: pid});
        await B.page.waitForSelector('dialog[open]', {timeout: 30000});
        ok((await B.page.textContent('dialog[open]')).includes('Convertir en JPEG et importer'), 'un HEIC : « 🔄 Convertir en JPEG et importer » est proposé');
        await B.page.click('dialog[open] [data-h-close]');
        ok(/rien n’a été ajouté/.test((await no).error || ''), 'refusé : une phrase claire');
        eq(count(), c0, 'refusé : rien n’entre');
        await B.page.waitForTimeout(4200);
        const yes = send([file('IMG_0001.HEIC', H), file('IMG_0002.HEIC', heic(tiff(1)))], {person_id: pid});
        await submit();
        const up = await yes;
        eq((up.media || []).length, 2, 'deux HEIC d’un coup, convertis et importés : ' + (up.error || ''));
        const jf = media(fname(up.media[0]));
        ok(/\.jpg$/.test(jf) && dims(jf) === '64x64', 'la photo rangée est un JPEG lisible');
        const x = exifOf(jf), want = Buffer.from(t); want.writeUInt16LE(1, 18);
        ok(x && x.equals(want), 'HEIC → JPEG : le bloc EXIF (date, GPS) est recopié octet pour octet, orientation 1');
        await B.page.waitForTimeout(800);
        ok(origs().some(q => q.endsWith('.heic') && sha(q) === hh), 'le HEIC d’origine est gardé');
        eq((await B.api('photo_orig_info', {media_id: up.media[0]})).heic, 'IMG_0001.HEIC', 'la fiche de la photo propose le HEIC d’origine');
        const dup = await post('lot_dup_check', {items: [{size: H.length, sha256: hh}]});
        eq(dup.result.dups[hh], up.media[0], 'le même HEIC est reconnu comme déjà importé');
        // « Importer des photos » (lot_item) passe par la même porte
        const tok = (await post('lot_begin', {count: 1, name: 'essai'})).result.token;
        const lot = await send([file('IMG_0003.heic', heic(tiff(3)))], {token: tok, mode: 'new', name: 'IMG_0003.heic', title: 'IMG 3'}, 'api.php?action=lot_item');
        ok(lot.result?.media_id && /\.jpg$/.test(fname(lot.result.media_id)), 'lot_item : converti aussi ' + (lot.error || ''));
        // le dossier « Scans » sans outil de conversion : la page convertit
        const scans = path.join(B.tmp, 'scans'); fs.mkdirSync(scans); fs.writeFileSync(path.join(scans, 'mamie.heic'), heic(tiff(1))); fs.utimesSync(path.join(scans, 'mamie.heic'), new Date(Date.now() - 60000), new Date(Date.now() - 60000)); // un fichier encore en train d’être écrit attend
        await post('save_scan_inbox_settings', {dir: scans, enabled: false, move_imported: true});
        c0 = count();
        const sc = B.page.evaluate(() => window.LCNDA_HEIC.scan(['mamie.heic'], {again: true}));
        await B.page.waitForTimeout(500); if (await B.page.$('dialog[open]')) await submit();
        eq(await sc, 1, 'dossier « Scans » : le HEIC est converti et importé');
        ok(count() === c0 + 1 && fs.existsSync(path.join(scans, 'Importés dans LCNDA', 'mamie.heic')), 'le fichier HEIC du dossier est rangé, pas perdu');

        /* ═════ 24 · noms simples ═════ */
        const bad = ['Acte (Zoé) #2.jpg', 'é.jpg', 'bébé.jpg', 'photo 100%.JPG'];
        bad.forEach((f, i) => fs.writeFileSync(media(f), Buffer.concat([fs.readFileSync(path.join(B.data, 'src1.jpg')), Buffer.from([i])])));
        const hashes = bad.map(f => sha(media(f)));
        fs.writeFileSync(path.join(B.data, 'cit.json'), JSON.stringify(bad));
        B.php(`require 'lib/bootstrap.php'; $pdo = db(); $b = json_decode(file_get_contents(getenv('GENEALOGY_DATA_DIR') . '/cit.json'));
            foreach ([...$b, 'parti d’ici.jpg'] as $f) $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute([$f, $f, $f]);
            $pdo->exec('CREATE TABLE IF NOT EXISTS essai_citations(id INTEGER PRIMARY KEY, v TEXT)');
            foreach ($b as $f) foreach (["media/$f", 'media/' . rawurlencode($f), '<img src="media/' . htmlspecialchars($f, ENT_QUOTES) . '">', json_encode(['src' => "media/$f", 'filename' => $f, 'o' => new stdClass()]), json_encode(['d' => json_encode(['src' => "media/$f"])]), $f] as $v) $pdo->prepare('INSERT INTO essai_citations(v) VALUES(?)')->execute([$v]);
            $pdo->exec("INSERT INTO essai_citations(v) VALUES('une phrase qui parle de é.jpg sans le citer comme un chemin')");
            file_put_contents(DATA_DIR . '/site-defaults.json', json_encode(['x' => "media/{$b[0]}"]));`);
        const cells = () => B.sql('SELECT v FROM essai_citations ORDER BY id').map(r => r[0]);
        const before = cells();
        const run = await post('media_names_run', {});
        const map = run.result.renamed;
        eq(Object.keys(map).sort(), [...bad].sort(), 'les quatre noms compliqués sont changés (le fichier absent est laissé tel quel)');
        ok(Object.values(map).every(v => /^[A-Za-z0-9._-]+$/.test(v)), 'des noms que les récits et les diaporamas acceptent');
        ok(bad.every((f, i) => !fs.existsSync(media(f)) && sha(media(map[f])) === hashes[i]), 'les fichiers sont là, identiques');
        const after = cells().join('\n');
        ok(bad.every(f => !after.replace(before[before.length - 1], '').includes(f) && !after.includes('media/' + encodeURIComponent(f))), 'plus aucun endroit ne cite un ancien chemin');
        ok(after.includes('une phrase qui parle de é.jpg'), 'une phrase qui n’est pas un chemin reste comme elle est');
        eq(B.sql(`SELECT title FROM media WHERE filename='${map['bébé.jpg']}'`)[0][0], 'bébé.jpg', 'le titre de la photo, écrit par quelqu’un, reste le même');
        ok(after.includes(`media/${map['bébé.jpg']}`) && after.includes('"o":{}'), 'chemins réécrits, JSON intact');
        ok(fs.readFileSync(path.join(B.data, 'site-defaults.json'), 'utf8').includes(map[bad[0]]), 'les réglages gardés en fichier suivent');
        eq(B.sql("SELECT count(*) FROM media WHERE filename='parti d’ici.jpg'")[0][0], 1, 'média absent du disque : rien n’est touché');
        eq((await B.api('photo_orig_info', {media_id: B.sql(`SELECT id FROM media WHERE filename='${map['é.jpg']}'`)[0][0]})).old_name, 'é.jpg', 'le nom d’origine reste visible');
        eq(Object.keys((await post('media_names_run', {})).result.renamed).length, 0, 'un second passage ne fait rien');
        await post('media_names_undo', {});
        ok(bad.every((f, i) => sha(media(f)) === hashes[i]) && JSON.stringify(cells()) === JSON.stringify(before), '↺ les anciens noms reviennent, partout, à l’identique');
        eq(Object.keys((await post('media_names_run', {})).result.renamed).length, 0, 'annulé : pas renommé de nouveau tout seul');
        // coupure au milieu : copie faite mais base pas changée, puis base changée mais ancien fichier pas effacé
        fs.copyFileSync(media('é.jpg'), media('e.jpg'));
        B.php(`require 'lib/bootstrap.php'; $pdo = db(); $pdo->exec("DELETE FROM media_renames"); $pdo->exec("INSERT INTO media_renames(old, new, state) VALUES('é.jpg', 'e.jpg', 'copy')");
            require 'lib/noms_simples.php'; copy(MEDIA_DIR . '/bébé.jpg', MEDIA_DIR . '/bebe.jpg'); $pdo->exec("INSERT INTO media_renames(old, new, state) VALUES('bébé.jpg', 'bebe.jpg', 'db')"); ns_rewrite($pdo, ['bébé.jpg' => 'bebe.jpg']);`);
        await post('media_names_run', {});
        ok(!fs.existsSync(media('é.jpg')) && !fs.existsSync(media('bébé.jpg')) && fs.existsSync(media('e.jpg')) && fs.existsSync(media('bebe.jpg')), 'reprise après une coupure : terminé, rien de perdu');
        ok(cells().join('\n').includes('media/e.jpg') && cells().join('\n').includes('media/bebe.jpg'), 'et les citations sont à jour');

        /* ═════ 25 · page web ═════ */
        const secret = 'secret.jpg'; fs.copyFileSync(path.join(B.data, 'src1.jpg'), media(secret));
        B.php(`require 'lib/bootstrap.php'; require 'lib/visibilite.php'; $pdo = db(); vis_ensure($pdo);
            $pdo->exec("INSERT INTO media(title, media_type, filename, thumbnail) VALUES('secret', 'image', 'secret.jpg', 'secret.jpg')"); $m = (int) $pdo->lastInsertId();
            $pdo->exec("INSERT INTO " . VIS_TABLE . "(entity_type, entity_id, confidential) VALUES('media', $m, 1)");`);
        await inject();
        const page = `<!doctype html><html><head><link rel="stylesheet" href="${B.url}assets/css/app.css"></head><body><img src="media/e.jpg"><img src="media/secret.jpg"><a href="media/e.jpg">x</a></body></html>`;
        const dl = async (html, click) => {
            const wait = B.page.waitForEvent('download', {timeout: 120000});
            await B.page.evaluate(h => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([h], {type: 'text/html;charset=utf-8'})); a.download = 'fiche.html'; a.click(); }, html);
            await click();
            const d = await wait, to = path.join(B.tmp, d.suggestedFilename()); await d.saveAs(to); return to;
        };
        let out = await dl(page, async () => {
            await B.page.waitForFunction(() => /Poids du fichier/.test(document.querySelector('dialog[open]')?.textContent || ''), null, {timeout: 60000});
            await submit();
        });
        let text = fs.readFileSync(out, 'utf8');
        ok(text.includes('<img src="data:image/jpeg;base64,'), 'l’image est dans le fichier');
        ok(!text.includes('media/secret.jpg') && (text.match(/data:image\/jpeg/g) || []).length === 1, 'une image confidentielle n’y entre jamais');
        ok(text.includes('<style>') && !text.includes('<link rel="stylesheet"'), 'la mise en forme est dans le fichier');
        ok(text.includes('<a href="media/e.jpg">'), 'un lien ne porte pas une deuxième fois le poids');
        out = await dl('<p>sans image</p>', async () => {});
        eq(fs.readFileSync(out, 'utf8'), '<p>sans image</p>', 'une page sans image se télécharge comme avant');

        eq(B.take().filter(e => !/422/.test(e)), [], 'aucune erreur');
        console.log(`✓ ${n} vérifications`);
    } finally { await B.stop(); }
})().catch(e => { console.error(`✗ après ${n} vérifications :`, String(e && e.message || e).slice(0, 900)); process.exit(1); });
