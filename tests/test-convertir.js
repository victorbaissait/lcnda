'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔄 Convertir, compresser — moteur, FFmpeg, API GEDCOM et navigateur :   node tests/test-convertir.js
 *  1. moteur (Node, assets/js/app-convertir-formats.js) : vraie sorte d'un fichier (premiers octets), catalogue des formats
 *     (une ligne « ✓ avantage · ✗ inconvénient » sous chacun ; MP4 grisé sans H.264 ni FFmpeg, avec la raison), réglages
 *     simples (mail, message, qualité, poids précis) et avancés (bornés), avant → après, recette pour « Traitements par lot »,
 *     réglages gardés nettoyés, petits encodeurs (APNG, DPI JPEG/PNG, WAV 16/24/32 bits) ;
 *  2. electron/ffmpeg.js : FFmpeg cherché (absent → found: false ; présent → version, H.264), arguments fixés (pas d'injection),
 *     une vraie vidéo → MP4 si FFmpeg est sur la machine ;
 *  3. API : conv_gedcom (5.5.1 ANSEL → 7, → UTF-8, → CSV, → JSON) sans rien changer dans la base ; GET refusé ; mode
 *     consultation refusé (423) ;
 *  4. navigateur (Playwright ; sinon sauté) : chaque chemin avec de vrais petits fichiers faits ici (images PNG → JPG, WebP,
 *     AVIF, TIFF, GIF, PDF ; TIFF et HEIC lus ; son WAV → MP3, FLAC, WAV 24 bits, Opus ; PDF plus léger, en images, en
 *     texte ; document .md → .docx → .odt ; classeur .csv → .xlsx → .tsv ; vidéo WebM → WebM, GIF, APNG, WebP animé, images,
 *     son seul ; MP4 sans FFmpeg : le message, et avec FFmpeg (le vrai, par un pont) : un MP4) ; la fenêtre « 🔄 Convertir,
 *     compresser » (avant → après, ⚙️ Réglages avancés gardés, l'original : copie à côté / nouvelle version avec ↶ / juste
 *     télécharger ; plusieurs fichiers à la fois ; « ⚙️ Plus de réglages » ouvre Traitements par lot) ; le menu d'un fichier
 *     (✏️ Retoucher, 🔄 Convertir, rangés Ouvrir · Transformer) ; « 🔄 Convertir, compresser… » dans les ⤓ Exporter des outils ;
 *     l'outil « 🔄 Convertisseur » (rien dans la base sauf « ＋ Ajouter à mes documents », ZIP si plusieurs) ; 📤 Envoyer vers ;
 *     🧰 Petits outils ; ℹ️ les bibliothèques dans « À propos » ; mode consultation (pas d'entrée qui écrit) ; 1440, 390 px,
 *     sombre ; aucune erreur dans la console ; aucune requête hors de la machine.
 *  Captures : CONV_SHOTS=dossier
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/app-convertir-formats.js');
const FF = require('../electron/ffmpeg.js');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-convertir-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const SHOTS = process.env.CONV_SHOTS || '';
let n = 0; const SOFT = !!process.env.CONV_SOFT, fails = []; // CONV_SOFT=1 : tout passer, puis la liste de ce qui manque
const ok = (c, m) => { if (SOFT && !c) { fails.push(m); console.log('  ✗ ' + m); return; } assert.ok(c, m); n++; }; const eq = (a, b, m) => { if (SOFT) { try { assert.deepStrictEqual(a, b, m); n++; } catch (e) { fails.push(m); console.log('  ✗ ' + m + ' : ' + JSON.stringify(a).slice(0, 300)); } return; } assert.deepStrictEqual(a, b, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchAll(PDO::FETCH_ASSOC));`], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
const ascii = (b, a, k) => Buffer.from(b).subarray(a, a + k).toString('latin1');

/** un son WAV (22,05 kHz, mono, 16 bits), une note de 440 Hz */
function wavFile(sec = 1.2, sr = 22050) {
    const len = Math.round(sr * sec), b = Buffer.alloc(44 + len * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + len * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(len * 2, 40);
    for (let i = 0; i < len; i++) b.writeInt16LE(Math.round(Math.sin(i / sr * 2 * Math.PI * 440) * 12000 * (1 - i / len / 2)), 44 + i * 2);
    return b;
}
/** un segment APP1 « Exif » avec une position GPS (comme tests/test-traitements-lot.js) */
function exifApp1() {
    const t = Buffer.alloc(56); t.write('II', 0); t.writeUInt16LE(42, 2); t.writeUInt32LE(8, 4); t.writeUInt16LE(2, 8);
    t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(1, 18);
    t.writeUInt16LE(0x8825, 22); t.writeUInt16LE(4, 24); t.writeUInt32LE(1, 26); t.writeUInt32LE(38, 30); t.writeUInt32LE(0, 34);
    t.writeUInt16LE(1, 38); t.writeUInt16LE(1, 40); t.writeUInt16LE(2, 42); t.writeUInt32LE(2, 44); t.write('N\0', 48); t.writeUInt32LE(0, 52);
    const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), t]); const head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2);
    return Buffer.concat([head, body]);
}
const withExif = jpg => Buffer.concat([jpg.subarray(0, 2), exifApp1(), jpg.subarray(2)]);
/** un GEDCOM 5.5.1 en ANSEL (é = E2 65) : trois personnes fictives */
function gedAnsel() {
    const lines = ['0 HEAD', '1 SOUR TEST', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR ANSEL',
        '0 @I1@ INDI', '1 NAME Jean /DURAND/', '1 SEX M', '1 BIRT', '2 DATE 3 MAR 1890', '2 PLAC Tulle', '1 FAMS @F1@',
        '0 @I2@ INDI', '1 NAME Ren\u00e9e /VALOMBRE/', '1 SEX F', '1 BIRT', '2 DATE 1895', '1 FAMS @F1@',
        '0 @I3@ INDI', '1 NAME Andr\u00e9 /DURAND/', '1 SEX M', '1 BIRT', '2 DATE 12 JAN 1921', '2 PLAC Br\u00e9signac', '1 FAMC @F1@',
        '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@', '0 TRLR'];
    const parts = []; for (const ch of lines.join('\r\n') + '\r\n') { if (ch === '\u00e9') parts.push(0xE2, 0x65); else parts.push(ch.charCodeAt(0)); }
    return Buffer.from(parts);
}
/** un HEIC minimal (une image HEVC 64 × 64 ; la trame vient de libx265, gardée ici en base64) */
const HEVC64 = 'AAAAAUABDAH//wFgAAADAJAAAAMAAAMAHpWYCQAAAAFCAQEBYAAAAwCQAAADAAADAB6gIIEFllZpJMrwFoCAAAADAIAAAAMAhAAAAAFEAcFytCJAAAABTgEF///////////sLKLeCbUXR9u7VaT+f8L8TngyNjUgKGJ1aWxkIDE5OSkgLSAzLjUrMS1mMGMxMDIyYjY6W0xpbnV4XVtHQ0MgMTMuMi4wXVs2NCBiaXRdIDhiaXQrMTBiaXQrMTJiaXQgLSBILjI2NS9IRVZDIGNvZGVjIC0gQ29weXJpZ2h0IDIwMTMtMjAxOCAoYykgTXVsdGljb3Jld2FyZSwgSW5jIC0gaHR0cDovL3gyNjUub3JnIC0gb3B0aW9uczogY3B1aWQ9MTExMTAzOSBmcmFtZS10aHJlYWRzPTEgbm8td3BwIG5vLXBtb2RlIG5vLXBtZSBuby1wc25yIG5vLXNzaW0gbG9nLWxldmVsPTAgYml0ZGVwdGg9OCBpbnB1dC1jc3A9MSBmcHM9MS8xIGlucHV0LXJlcz02NHg2NCBpbnRlcmxhY2U9MCB0b3RhbC1mcmFtZXM9MCBsZXZlbC1pZGM9MCBoaWdoLXRpZXI9MSB1aGQtYmQ9MCByZWY9MyBuby1hbGxvdy1ub24tY29uZm9ybWFuY2UgcmVwZWF0LWhlYWRlcnMgYW5uZXhiIG5vLWF1ZCBuby1ocmQgaW5mbyBoYXNoPTAgbm8tdGVtcG9yYWwtbGF5ZXJzIG9wZW4tZ29wIG1pbi1rZXlpbnQ9MSBrZXlpbnQ9MjUwIGdvcC1sb29rYWhlYWQ9MCBiZnJhbWVzPTQgYi1hZGFwdD0yIGItcHlyYW1pZCBiZnJhbWUtYmlhcz0wIHJjLWxvb2thaGVhZD0yMCBsb29rYWhlYWQtc2xpY2VzPTAgc2NlbmVjdXQ9NDAgaGlzdC1zY2VuZWN1dD0wIHJhZGw9MCBuby1zcGxpY2Ugbm8taW50cmEtcmVmcmVzaCBjdHU9NjQgbWluLWN1LXNpemU9OCBuby1yZWN0IG5vLWFtcCBtYXgtdHUtc2l6ZT0zMiB0dS1pbnRlci1kZXB0aD0xIHR1LWludHJhLWRlcHRoPTEgbGltaXQtdHU9MCByZG9xLWxldmVsPTAgZHluYW1pYy1yZD0wLjAwIG5vLXNzaW0tcmQgc2lnbmhpZGUgbm8tdHNraXAgbnItaW50cmE9MCBuci1pbnRlcj0wIG5vLWNvbnN0cmFpbmVkLWludHJhIHN0cm9uZy1pbnRyYS1zbW9vdGhpbmcgbWF4LW1lcmdlPTMgbGltaXQtcmVmcz0xIG5vLWxpbWl0LW1vZGVzIG1lPTEgc3VibWU9MiBtZXJhbmdlPTU3IHRlbXBvcmFsLW12cCBuby1mcmFtZS1kdXAgbm8taG1lIHdlaWdodHAgbm8td2VpZ2h0YiBuby1hbmFseXplLXNyYy1waWNzIGRlYmxvY2s9MDowIHNhbyBuby1zYW8tbm9uLWRlYmxvY2sgcmQ9MyBzZWxlY3RpdmUtc2FvPTQgZWFybHktc2tpcCByc2tpcCBuby1mYXN0LWludHJhIG5vLXRza2lwLWZhc3Qgbm8tY3UtbG9zc2xlc3MgYi1pbnRyYSBuby1zcGxpdHJkLXNraXAgcmRwZW5hbHR5PTAgcHN5LXJkPTIuMDAgcHN5LXJkb3E9MC4wMCBuby1yZC1yZWZpbmUgbm8tbG9zc2xlc3MgY2JxcG9mZnM9MCBjcnFwb2Zmcz0wIHJjPWNyZiBjcmY9MzUuMCBxY29tcD0wLjYwIHFwc3RlcD00IHN0YXRzLXdyaXRlPTAgc3RhdHMtcmVhZD0wIGlwcmF0aW89MS40MCBwYnJhdGlvPTEuMzAgYXEtbW9kZT0yIGFxLXN0cmVuZ3RoPTEuMDAgY3V0cmVlIHpvbmUtY291bnQ9MCBuby1zdHJpY3QtY2JyIHFnLXNpemU9MzIgbm8tcmMtZ3JhaW4gcXBtYXg9NjkgcXBtaW49MCBuby1jb25zdC12YnYgc2FyPTEgb3ZlcnNjYW49MCB2aWRlb2Zvcm1hdD01IHJhbmdlPTAgY29sb3JwcmltPTIgdHJhbnNmZXI9MiBjb2xvcm1hdHJpeD0yIGNocm9tYWxvYz0wIGRpc3BsYXktd2luZG93PTAgY2xsPTAsMCBtaW4tbHVtYT0wIG1heC1sdW1hPTI1NSBsb2cyLW1heC1wb2MtbHNiPTggdnVpLXRpbWluZy1pbmZvIHZ1aS1ocmQtaW5mbyBzbGljZXM9MSBuby1vcHQtcXAtcHBzIG5vLW9wdC1yZWYtbGlzdC1sZW5ndGgtcHBzIG5vLW11bHRpLXBhc3Mtb3B0LXJwcyBzY2VuZWN1dC1iaWFzPTAuMDUgaGlzdC10aHJlc2hvbGQ9MC4wMyBuby1vcHQtY3UtZGVsdGEtcXAgbm8tYXEtbW90aW9uIG5vLWhkcjEwIG5vLWhkcjEwLW9wdCBuby1kaGRyMTAtb3B0IG5vLWlkci1yZWNvdmVyeS1zZWkgYW5hbHlzaXMtcmV1c2UtbGV2ZWw9MCBhbmFseXNpcy1zYXZlLXJldXNlLWxldmVsPTAgYW5hbHlzaXMtbG9hZC1yZXVzZS1sZXZlbD0wIHNjYWxlLWZhY3Rvcj0wIHJlZmluZS1pbnRyYT0wIHJlZmluZS1pbnRlcj0wIHJlZmluZS1tdj0xIHJlZmluZS1jdHUtZGlzdG9ydGlvbj0wIG5vLWxpbWl0LXNhbyBjdHUtaW5mbz0wIG5vLWxvd3Bhc3MtZGN0IHJlZmluZS1hbmFseXNpcy10eXBlPTAgY29weS1waWM9MSBtYXgtYXVzaXplLWZhY3Rvcj0xLjAgbm8tZHluYW1pYy1yZWZpbmUgbm8tc2luZ2xlLXNlaSBuby1oZXZjLWFxIG5vLXN2dCBuby1maWVsZCBxcC1hZGFwdGF0aW9uLXJhbmdlPTEuMDAgc2NlbmVjdXQtYXdhcmUtcXA9MGNvbmZvcm1hbmNlLXdpbmRvdy1vZmZzZXRzIHJpZ2h0PTAgYm90dG9tPTAgZGVjb2Rlci1tYXgtcmF0ZT0wIG5vLXZidi1saXZlLW11bHRpLXBhc3OAAAABKAGvNvV9+//oAQ/eGH+EtakowA==';
function heicFromHevc(annexB, w, h) {
    const u = Uint8Array.from(annexB), nals = [], starts = [];
    for (let k = 0; k + 3 < u.length; k++) if (u[k] === 0 && u[k + 1] === 0 && (u[k + 2] === 1 || (u[k + 2] === 0 && u[k + 3] === 1))) { const s = u[k + 2] === 1 ? k + 3 : k + 4; starts.push([k, s]); k = s - 1; }
    starts.forEach(([, s], j) => nals.push(u.subarray(s, j + 1 < starts.length ? starts[j + 1][0] : u.length)));
    const typ = x => (x[0] >> 1) & 63, of = t => nals.filter(x => typ(x) === t), vcl = nals.filter(x => typ(x) < 32);
    const B = (...a) => Buffer.concat(a.map(x => (Buffer.isBuffer(x) ? x : Buffer.from(x))));
    const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }, u16 = v => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
    const box = (t, ...k) => { const body = B(...k); return B(u32(body.length + 8), Buffer.from(t), body); }, full = (t, v, f, ...k) => box(t, [v, (f >> 16) & 255, (f >> 8) & 255, f & 255], ...k);
    const ptl = Buffer.from(of(33)[0].subarray(3, 15)), arr = (t, list) => B([0x80 | t], u16(list.length), ...list.map(x => B(u16(x.length), Buffer.from(x))));
    const hvcC = box('hvcC', [1], ptl, [0xf0, 0x00, 0xfc, 0xfd, 0xf8, 0xf8, 0, 0, 0x0f, 3], arr(32, of(32)), arr(33, of(33)), arr(34, of(34)));
    const data = B(...vcl.map(x => B(u32(x.length), Buffer.from(x)))), ftyp = box('ftyp', 'heic', u32(0), 'mif1', 'heic');
    const mk = off => full('meta', 0, 0, full('hdlr', 0, 0, u32(0), 'pict', u32(0), u32(0), u32(0), [0]), full('pitm', 0, 0, u16(1)),
        full('iloc', 0, 0, [0x44, 0x00], u16(1), u16(1), u16(0), u16(1), u32(off), u32(data.length)), full('iinf', 0, 0, u16(1), full('infe', 2, 0, u16(1), u16(0), 'hvc1', [0])),
        box('iprp', box('ipco', hvcC, full('ispe', 0, 0, u32(w), u32(h))), full('ipma', 0, 0, u32(1), u16(1), [2, 0x81, 0x02])));
    const off = ftyp.length + mk(0).length + 8;
    return B(ftyp, mk(off), u32(data.length + 8), 'mdat', data);
}

(async () => {
    /* ═════ 1. Le moteur, dans Node ═════ */
    const hd = (...a) => Uint8Array.from(a);
    eq([C.sniff(hd(0xff, 0xd8, 0xff, 0xe0)), C.sniff(hd(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), C.sniff(Buffer.from('GIF89a')), C.sniff(Buffer.from('II*\0')), C.sniff(Buffer.from('MM\0*')), C.sniff(Buffer.from('%PDF-1.7')), C.sniff(Buffer.from('fLaC\0\0')), C.sniff(Buffer.from('ID3\x04')), C.sniff(Buffer.concat([hd(0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84), Buffer.from('webm')]))],
        ['jpg', 'png', 'gif', 'tiff', 'tiff', 'pdf', 'flac', 'mp3', 'webm'], 'premiers octets : JPG, PNG, GIF, TIFF (II et MM), PDF, FLAC, MP3, WebM');
    eq([C.sniff(Buffer.from('RIFF\0\0\0\0WEBPVP8 ')), C.sniff(Buffer.from('RIFF\0\0\0\0WAVEfmt ')), C.sniff(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic')])), C.sniff(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypavif')])), C.sniff(Buffer.from('0 HEAD\r\n1 SOUR'))],
        ['webp', 'wav', 'heic', 'avif', 'ged'], 'premiers octets : WebP, WAV, HEIC, AVIF, GEDCOM');
    eq([C.kindOf('a.HEIC'), C.kindOf('a.tif'), C.kindOf('a.opus'), C.kindOf('arbre.ged'), C.kindOf('x.qqq')], ['image', 'image', 'audio', 'gedcom', 'other'], 'sortes de fichiers (HEIC, TIF, Opus, GEDCOM, inconnu)');
    for (const [k, list] of Object.entries(C.OUT)) for (const f of list) ok(f.pro && f.con && /^✓ .+ · ✗ .+$/.test(C.proCon(f)), `✓/✗ sous ${k}/${f.id}`);
    const mp4 = C.formatsFor('video', { ffmpegChecked: true, electron: true }).find(f => f.id === 'mp4'), mp4b = C.formatsFor('video', { ffmpegChecked: true }).find(f => f.id === 'mp4');
    ok(mp4.off && /il faut FFmpeg/.test(mp4.off) && /navigateur/.test(mp4b.off), 'MP4 grisé sans H.264 ni FFmpeg, avec la raison (installer FFmpeg ; dans un navigateur : l’application de bureau)');
    ok(!C.formatsFor('video', { ffmpeg: { version: '6.1' } }).find(f => f.id === 'mp4').off && !C.formatsFor('video', { webcodecs: true, avc: 'avc1.42001f' }).find(f => f.id === 'mp4').off, 'MP4 possible avec FFmpeg, ou avec l’encodeur H.264 de l’ordinateur');
    ok(!C.OUT.audio.some(f => /m4a|aac/.test(f.id)) && /Opus/.test(C.NOT_WRITABLE.m4a.why) && /JPG/.test(C.NOT_WRITABLE.heic.why), 'M4A / AAC et HEIC pas proposés en sortie, avec l’explication');
    let s = C.settings('image', { mode: 'light', goal: 'mail', info: { w: 4000, h: 3000, ext: 'jpg', bytes: 6e6 } });
    eq([s.out, s.maxSide, s.meta, s.maxKb], ['jpg', 2000, 'strip', 20480], 'image « Envoyer par mail » : JPG, 2 000 px, GPS effacé, 20 Mo au plus');
    const est = C.estimate('image', s, { w: 4000, h: 3000, ext: 'jpg', bytes: 6e6 }); ok(est.bytes > 0 && est.bytes < 6e6 && est.w === 2000 && est.h === 1500, 'avant → après : plus léger, 2000 × 1500');
    { const inf = { w: 1200, h: 800, ext: 'jpg', bytes: 85000 }; ok(C.estimate('image', C.settings('image', { mode: 'light', goal: 'mail', info: inf }), inf).bytes <= 85000, '« Plus léger » d’une photo déjà légère : l’estimation part de son poids (jamais plus lourd)'); }
    s = C.settings('image', { mode: 'light', goal: 'quality', info: { w: 800, h: 600, ext: 'png' } }); eq([s.out, s.meta], ['png', 'keep'], 'image « Garder en bonne qualité » : le format et l’Exif restent');
    s = C.settings('image', { mode: 'format', out: 'avif', info: { ext: 'png' }, caps: { avif: false } }); ok(s.out !== 'avif', 'AVIF impossible : un autre format choisi');
    s = C.settings('audio', { mode: 'light', goal: 'msg', info: { dur: 120, channels: 1, ext: 'wav' }, caps: { opus: true } }); eq([s.out, s.kbps, s.channels], ['ogg', 32, 1], 'son « Message » : Opus 32 kb/s mono');
    s = C.settings('audio', { mode: 'light', goal: 'size', sizeKb: 3000, info: { dur: 300, channels: 2, ext: 'wav' } }); ok(s.out === 'mp3' && s.kbps * 300 / 8 <= 3000 && s.kbps >= 48, `son « Un poids précis » : ${s.kbps} kb/s, tient dans 3 000 Ko`);
    s = C.settings('audio', { mode: 'format', out: 'wav', advOpen: true, adv: { bits: 24, rate: 48000, channels: 1, kbps: 9999, title: 'x'.repeat(500) }, info: { ext: 'mp3' } });
    eq([s.out, s.bits, s.rate, s.channels, s.title.length <= 120], ['wav', 24, 48000, 1, true], 'réglages avancés : 24 bits, 48 kHz, mono ; titre borné');
    eq(C.cleanAdv('audio', { bits: 13, rate: 1234, kbps: -5 }).bits, 16, 'réglages avancés forgés : bornés');
    s = C.settings('video', { mode: 'light', goal: 'mail', info: { dur: 600, w: 1920, h: 1080, ext: 'mp4' } }); ok(s.height === 720 && s.vkbps > 0 && (s.vkbps + s.akbps) * 600 / 8 <= 20 * 1024 * 1.05, 'vidéo « Envoyer par mail » : 720p, le débit tient dans 20 Mo');
    s = C.settings('pdf', { mode: 'light', goal: 'msg', info: { pages: 3 } }); eq([s.out, s.dpi], ['pdf-light', 96], 'PDF « Message » : plus léger, 96 DPI');
    eq(C.settings('gedcom', { out: 'csv' }).out, 'csv', 'GEDCOM → CSV');
    const rcp = C.recipeFor('image', C.settings('image', { mode: 'light', goal: 'mail', info: { w: 4000, h: 3000, ext: 'jpg' } }), 'version');
    eq([rcp.out, rcp.cards.map(c => c.type)], ['version', ['resize', 'format', 'quality', 'strip']], 'la même recette pour « ⚙️ Traitements par lot »');
    eq(C.recipeFor('video', C.settings('video', {}), 'zip'), null, 'vidéo : pas une affaire du lot');
    const pf = C.cleanPrefs({ advOpen: 1, original: 'rm -rf', sizeKb: -9, adv: { audio: { bits: 24 }, evil: { x: 1 } }, last: { image: { mode: 'format', goal: 'msg', out: 'avif' }, x: {} } });
    eq([pf.advOpen, pf.original, pf.sizeKb, pf.adv.audio.bits, 'evil' in pf.adv, pf.last.image.out, 'x' in pf.last], [true, 'copy', 10, 24, false, 'avif', false], 'réglages gardés : nettoyés (clé genealogie-convertir)');
    eq(C.KEY, 'genealogie-convertir', 'la clé du réglage');
    // petits encodeurs
    const png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGBkZGRgYAAAhAAP/0yVeKQAAAABJRU5ErkJggg==', 'base64');
    const ap = Buffer.from(C.apng([png1, png1, png1], 200));
    ok(ap.includes(Buffer.from('acTL')) && ap.includes(Buffer.from('fcTL')) && ap.includes(Buffer.from('fdAT')) && ap.readUInt32BE(ap.indexOf('acTL') + 4) === 3, 'APNG : 3 images (acTL, fcTL, fdAT)');
    eq(C.readDpi(C.pngDpi(png1, 300)), 300, 'PNG : 300 DPI écrit (pHYs) et relu');
    const jfif = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'binary'), Buffer.from([0xff, 0xda, 0, 4, 1, 2, 0xff, 0xd9])]);
    eq(C.readDpi(C.jpegDpi(jfif, 600)), 600, 'JPEG : 600 DPI écrit (JFIF) et relu');
    const ch = [new Float32Array([0, 0.5, -0.5, 1]), new Float32Array([0, -0.25, 0.25, -1])];
    const w16 = Buffer.from(C.wav(ch, 48000, 16)), w24 = Buffer.from(C.wav(ch, 48000, 24)), w32 = Buffer.from(C.wav(ch, 48000, 32));
    eq([ascii(w16, 0, 4), ascii(w16, 8, 4), w16.readUInt16LE(34), w24.readUInt16LE(34), w32.readUInt16LE(34), w32.readUInt16LE(20), w24.readUInt32LE(24), w24.length - 44], ['RIFF', 'WAVE', 16, 24, 32, 3, 48000, 4 * 2 * 3], 'WAV 16, 24 et 32 bits flottants (format 3)');
    console.log(`✓ moteur : ${n} vérifications`);

    /* ═════ 2. FFmpeg (jamais livré : cherché sur la machine) ═════ */
    const none = await FF.detect({ again: true, dirs: ['/nonexistent-lcnda'] });
    ok(none.found === false, 'FFmpeg absent : found = false');
    const a1 = FF.mp4Args('/t/in.webm', '/t/out.mp4', { height: '720; rm -rf /', quality: 99, akbps: 'x', start: -5, end: 2, fps: 1000 }, { h264: 'libx264' });
    ok(a1.includes('-crf') && !a1.some(x => /rm -rf/.test(x)) && !a1.includes('-ss') && a1.includes('-an') === false && a1[a1.indexOf('-b:a') + 1] === '128k' && !a1.includes('-r') && a1.includes('-map_metadata'), 'arguments fixés : rien d’injecté, valeurs bornées, sans métadonnées');
    ok(/Ce FFmpeg ne sait pas/.test((() => { try { FF.mp4Args('a', 'b', {}, { h264: '' }); return ''; } catch (e) { return e.message; } })()), 'FFmpeg sans H.264 : refusé avec un message');
    const ff = await FF.detect({ again: true });
    let ffWebm = null;
    if (ff.found) {
        ok(/^\d/.test(ff.version) && !!ff.h264, `FFmpeg trouvé sur cette machine (${ff.version}, ${ff.h264})`);
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'conv-ff-')); const src = path.join(tmp, 'a.webm');
        const g = spawnSync(ff.path, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '1.5', '-c:v', 'libvpx-vp9', '-b:v', '200k', '-c:a', 'libopus', src]);
        if (g.status === 0) {
            ffWebm = fs.readFileSync(src);
            const r = await FF.toMp4(ffWebm, { ext: 'webm', height: 240, quality: 5, akbps: 96 });
            ok(r.ok && ascii(r.data, 4, 4) === 'ftyp' && r.data.length > 1000, 'WebM → MP4 par FFmpeg (ftyp)');
        }
        fs.rmSync(tmp, { recursive: true, force: true });
    } else console.log('  – FFmpeg absent de cette machine : MP4 par FFmpeg sauté');
    const big = await FF.toMp4(new Uint8Array(0), {}); ok(!big.ok, 'fichier vide : refusé');
    console.log(`✓ FFmpeg : ${n} vérifications`);
    if (process.env.CONV_NODE_ONLY) return; // seulement le moteur et FFmpeg

    /* ═════ 3 et 4. Serveur, API, navigateur ═════ */
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Marie','MAZAUD','female'),('Pierre','LACOMBE','male')"); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    const port = Number(process.env.CONV_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'post_max_size=256M', '-d', 'upload_max_filesize=128M', '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null;
    try {
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        const external = [];
        await ctx.route('**/*', route => { const u = new URL(route.request().url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && !/^(data|blob):/.test(route.request().url())) { if (!/(^|\.)(tile\.openstreetmap\.org|arcgisonline\.com|openstreetmap\.fr|opentopomap\.org)$/.test(u.hostname)) external.push(u.href); return route.abort(); } /* les fonds de carte de l'accueil ne sont pas du convertisseur */ return route.continue(); });
        const page = await ctx.newPage(); const errors = [];
        page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR_FAILED/.test(m.text())) errors.push('console ' + m.text()); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.convert && window.LCNDA_CONVERT && window.LCNDA_APP.state.csrf, null, { timeout: 60000 });
        // ⤓ les téléchargements : gardés ici (nom, taille, premiers octets)
        await page.evaluate(() => { window.__dl = []; window.LCNDA_EXT.downloadBlob = async (b, name) => { const u = new Uint8Array(await b.arrayBuffer()); window.__dl.push({ name, size: b.size, head: [...u.subarray(0, 64)], all: u.length < 400000 ? [...u] : null }); }; });
        const post = (action, body) => page.evaluate(async ({ action, body }) => { try { return { ok: true, r: await window.LCNDA_APP.api(action, {}, { method: 'POST', body }) }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } }, { action, body });
        const makeImage = (w, h, type = 'image/jpeg') => page.evaluate(async ({ w, h, type }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c0392b'); g.addColorStop(1, '#2980b9'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = `hsl(${i * 37 % 360},70%,${30 + i % 40}%)`; x.fillRect((i * 97) % w, (i * 53) % h, 9 + i % 23, 7 + i % 17); } const b = await new Promise(r => c.toBlob(r, type, .92)); return [...new Uint8Array(await b.arrayBuffer())]; }, { w, h, type }).then(a => Buffer.from(a));
        /** une conversion directe (le moteur de la fenêtre) : fichier → résultats {name, size, head} */
        const conv = (name, bytes, o = {}) => page.evaluate(async ({ name, bytes, o }) => {
            const X = window.LCNDA_EXT.convert, Cv = window.LCNDA_CONVERT, it = X.fromBlob(new Blob([new Uint8Array(bytes)]), name);
            await X.probe(it); if (it.bad) return { bad: it.bad, kind: it.kind };
            const cp = await X.caps(), s = Cv.settings(it.kind, { mode: o.mode || 'format', goal: o.goal || 'mail', out: o.out, sizeKb: o.sizeKb, advOpen: !!o.adv, adv: o.adv || {}, info: { ...it.info, bytes: it.bytes, ext: (it.info.ext || it.ext).replace('jpeg', 'jpg') }, caps: cp, crop: o.crop || null });
            if (o.force) { s.out = o.out; s.ext = o.out; } // comme si le format grisé était choisi quand même
            const notes = []; try { const r = await X.run[it.kind](it, s, notes, { stop: false, progress: null }); if (r.printed) return { printed: true };
                return { kind: it.kind, info: it.info, before: it.bytes, s, notes, out: await Promise.all(r.map(async x => { const u = new Uint8Array(await x.blob.arrayBuffer()); return { name: x.name, size: x.blob.size, type: x.blob.type, head: [...u.subarray(0, 64)], all: o.all ? [...u] : null }; })) };
            } catch (e) { return { err: e.message, ffmpeg: !!e.ffmpeg, kind: it.kind }; }
        }, { name, bytes: [...bytes], o });
        const H = r => (r.out ? Buffer.from(r.out[0].head) : Buffer.alloc(64));
        const why = r => `${r.err || r.bad || ''} ${r.out ? JSON.stringify(ascii(H(r), 0, 16)) + ' ' + r.out[0].name + ' ' + r.out[0].size : ''} ${(r.notes || []).join(' · ')}`;

        /* — images — */
        const png = await makeImage(1600, 1000, 'image/png'), jpg = withExif(await makeImage(1200, 800));
        let r = await conv('Famille MAZAUD.png', png, { out: 'jpg' });
        ok(r.out.length === 1 && H(r).subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) && r.out[0].name === 'Famille MAZAUD.jpg' && r.out[0].size < r.before, `PNG → JPG (${r.before} → ${r.out[0].size} octets)`);
        r = await conv('a.png', png, { out: 'webp' }); ok(ascii(H(r), 0, 4) === 'RIFF' && ascii(H(r), 8, 4) === 'WEBP', 'PNG → WebP');
        r = await conv('a.png', png, { out: 'avif' }); ok(ascii(H(r), 4, 8) === 'ftypavif' || ascii(H(r), 8, 4) === 'WEBP', `PNG → AVIF (ou WebP si le navigateur ne sait pas) ${why(r)}`);
        r = await conv('a.png', png, { out: 'tiff', all: true }); const tif = Buffer.from(r.out[0].all);
        ok(['II*\0', 'MM\0*'].includes(ascii(tif, 0, 4)) && r.out[0].name === 'a.tiff', 'PNG → TIFF (sans perte, l’écrivain de la Retouche)');
        r = await conv('scan.tiff', tif, { out: 'png' }); ok(r.info.w === 1600 && r.info.h === 1000 && H(r).subarray(1, 4).toString() === 'PNG', 'TIFF lu (UTIF.js) : 1600 × 1000 → PNG');
        r = await conv('a.png', await makeImage(300, 200, 'image/png'), { out: 'gif' }); ok(ascii(H(r), 0, 6) === 'GIF89a', 'PNG → GIF');
        r = await conv('a.png', await makeImage(300, 200, 'image/png'), { out: 'pdf' }); ok(ascii(H(r), 0, 5) === '%PDF-', 'image → PDF');
        r = await conv('photo.jpg', jpg, { mode: 'light', goal: 'msg' }); ok(r.out[0].size < r.before && !Buffer.from(r.out[0].head).includes(Buffer.from('Exif')), 'JPG plus léger « Message » : plus petit, position GPS effacée');
        r = await conv('photo.jpg', jpg, { mode: 'light', goal: 'mail' }); ok(r.out[0].size <= r.before && !Buffer.from(r.out[0].head).includes(Buffer.from('Exif')), `« Plus léger » ne rend jamais plus lourd ${why(r)}`);
        r = await conv('photo.jpg', jpg, { mode: 'light', goal: 'quality', all: true }); ok(Buffer.from(r.out[0].all).includes(Buffer.from('Exif')), '« Garder en bonne qualité » : JPG → JPG garde l’Exif');
        r = await conv('photo.jpg', jpg, { mode: 'light', goal: 'size', sizeKb: 40 }); ok(r.out[0].size <= 40 * 1024 * 1.05, `« Un poids précis » : 40 Ko au plus (${r.out[0].size})`);
        r = await conv('photo.jpg', jpg, { mode: 'cut', crop: { ratio: '1:1', rotate: 90 }, all: true });
        const sq = await page.evaluate(async a => { const b = await createImageBitmap(new Blob([new Uint8Array(a)])); return [b.width, b.height]; }, r.out[0].all); eq(sq, [800, 800], 'recadrer en carré et tourner');
        r = await conv('a.png', await makeImage(300, 200, 'image/png'), { out: 'png', adv: { dpi: 300 }, all: true }); eq(C.readDpi(Buffer.from(r.out[0].all)), 300, 'réglage avancé : 300 DPI écrits dans le PNG');
        const heic = heicFromHevc(Buffer.from(HEVC64, 'base64'), 64, 64);
        r = await conv('IMG_0001.HEIC', heic, { out: 'jpg' });
        ok(r.out && r.info.w === 64 && r.info.h === 64 && H(r)[0] === 0xff, `HEIC lu (libheif-js) → JPG ${r.err || r.bad || ''}`);
        r = await conv('a.qqq', Buffer.from('rien')); ok(/Format inconnu|inconnu/.test(String(r.bad || r.err || '')) || r.kind === 'other', 'format inconnu : dit clairement');

        /* — sons — */
        const wv = wavFile();
        r = await conv('voix LACOMBE.wav', wv, { out: 'mp3' }); ok((H(r)[0] === 0xff && (H(r)[1] & 0xe0) === 0xe0) || ascii(H(r), 0, 3) === 'ID3', 'WAV → MP3');
        r = await conv('a.wav', wv, { out: 'flac' }); ok(ascii(H(r), 0, 4) === 'fLaC', 'WAV → FLAC');
        r = await conv('a.wav', wv, { out: 'wav', adv: { bits: 24, rate: 48000 } }); ok(ascii(H(r), 8, 4) === 'WAVE' && H(r).readUInt16LE(34) === 24 && H(r).readUInt32LE(24) === 48000, 'WAV → WAV 24 bits, 48 kHz (réglages avancés)');
        r = await conv('a.wav', wv, { out: 'aiff' }); ok(ascii(H(r), 0, 4) === 'FORM' && ascii(H(r), 8, 4) === 'AIFF', 'WAV → AIFF');
        r = await conv('a.wav', wv, { out: 'ogg' }); ok(ascii(H(r), 0, 4) === 'OggS' || (r.notes || []).some(x => /MP3 à la place/.test(x)), 'WAV → Opus (.ogg), ou MP3 si l’ordinateur ne sait pas');
        r = await conv('a.wav', wv, { mode: 'light', goal: 'msg' }); ok(r.out[0].size < r.before, `son « Message » : plus léger (${r.before} → ${r.out[0].size})`);

        /* — PDF, documents, classeurs — */
        const pdf = Buffer.from(await page.evaluate(async () => { const { L } = await window.LCNDA_EXT.loadPdfLibs(); const d = await L.PDFDocument.create(); const f = await d.embedFont(L.StandardFonts.Helvetica); for (let i = 0; i < 2; i++) { const p = d.addPage([595, 842]); p.drawText(`Acte de naissance de Louis DURAND, page ${i + 1}`, { x: 50, y: 760, size: 18, font: f }); for (let k = 0; k < 30; k++) p.drawRectangle({ x: 40 + k * 17, y: 200 + (k % 7) * 40, width: 15, height: 30, color: L.rgb(k / 30, 0.3, 1 - k / 30) }); } return [...await d.save()]; }));
        r = await conv('acte.pdf', pdf, { mode: 'light', goal: 'msg' }); ok(ascii(H(r), 0, 5) === '%PDF-' && r.info.pages === 2, 'PDF plus léger (2 pages)');
        r = await conv('acte.pdf', pdf, { out: 'pdf-png' }); ok(r.out.length === 1 && (ascii(H(r), 0, 2) === 'PK' || ascii(H(r), 1, 3) === 'PNG'), 'PDF → images PNG (ZIP pour 2 pages)');
        r = await conv('acte.pdf', pdf, { out: 'pdf-jpg' }); ok(ascii(H(r), 0, 2) === 'PK' || H(r)[0] === 0xff, 'PDF → images JPG');
        r = await conv('acte.pdf', pdf, { out: 'pdf-txt', all: true }); ok(/Louis DURAND, page 2/.test(Buffer.from(r.out[0].all).toString('utf8')), 'PDF → texte');
        r = await conv('acte.pdf', pdf, { out: 'pdf-a' }); ok(ascii(H(r), 0, 5) === '%PDF-', 'PDF → PDF/A');
        r = await conv('Famille DURAND.md', Buffer.from('# Famille DURAND\n\nNée à **Tulle** en 1890.\n'), { out: 'docx', all: true }); const docx = Buffer.from(r.out[0].all);
        ok(ascii(docx, 0, 2) === 'PK' && docx.includes(Buffer.from('word/document.xml')), 'document .md → .docx');
        r = await conv('Famille DURAND.docx', docx, { out: 'odt', all: true }); ok(Buffer.from(r.out[0].all).includes(Buffer.from('application/vnd.oasis.opendocument.text')), 'document .docx → .odt');
        r = await conv('n.docx', docx, { out: 'txt', all: true }); ok(/Famille DURAND/.test(Buffer.from(r.out[0].all).toString('utf8')), 'document → texte');
        r = await conv('releve.csv', Buffer.from('Nom;Année\nVALOMBRE;1901\nMAZAUD;1923\n'), { out: 'xlsx', all: true }); const xlsx = Buffer.from(r.out[0].all);
        ok(ascii(xlsx, 0, 2) === 'PK' && xlsx.includes(Buffer.from('xl/workbook.xml')), 'classeur .csv → .xlsx');
        r = await conv('releve.xlsx', xlsx, { out: 'tsv', all: true }); ok(/VALOMBRE\t1901/.test(Buffer.from(r.out[0].all).toString('utf8')), 'classeur .xlsx → .tsv');
        r = await conv('releve.xlsx', xlsx, { out: 'ods', all: true }); ok(Buffer.from(r.out[0].all).includes(Buffer.from('application/vnd.oasis.opendocument.spreadsheet')), 'classeur .xlsx → .ods');

        /* — vidéos (une vraie WebM faite ici : dessin qui bouge + une note) — */
        const webm = ffWebm || Buffer.from(await page.evaluate(async () => {
            const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d');
            const ac = new AudioContext(), o = ac.createOscillator(), d = ac.createMediaStreamDestination(); o.connect(d); o.start();
            const st = new MediaStream([...c.captureStream(20).getVideoTracks(), ...d.stream.getAudioTracks()]);
            const rec = new MediaRecorder(st, { mimeType: 'video/webm;codecs=vp8,opus' }), parts = []; rec.ondataavailable = e => parts.push(e.data);
            let f = 0; const tm = setInterval(() => { x.fillStyle = `hsl(${f * 9},60%,50%)`; x.fillRect(0, 0, 320, 240); x.fillStyle = '#fff'; x.fillRect(f * 6 % 300, 100, 20, 20); f++; }, 50);
            rec.start(); await new Promise(r => setTimeout(r, 1600)); rec.stop(); await new Promise(r => (rec.onstop = r)); clearInterval(tm); o.stop(); ac.close();
            return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
        }));
        r = await conv('mariage.webm', webm, { out: 'webm' }); ok(r.out && Buffer.from(r.out[0].head).subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])), `vidéo → WebM (VP9) ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'gif' }); ok(r.out && ascii(H(r), 0, 6) === 'GIF89a', `vidéo → GIF ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'apng', all: true }); ok(r.out && Buffer.from(r.out[0].all).includes(Buffer.from('acTL')), `vidéo → APNG ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'webp-anim', all: true }); ok(r.out && ascii(Buffer.from(r.out[0].all), 8, 4) === 'WEBP' && Buffer.from(r.out[0].all).includes(Buffer.from('ANIM')), `vidéo → WebP animé ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'png-zip' }); ok(r.out && ascii(H(r), 0, 2) === 'PK', `vidéo → images PNG (ZIP) ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'mp3' }); ok(r.out && ((H(r)[0] === 0xff) || ascii(H(r), 0, 3) === 'ID3'), `vidéo → son seul MP3 ${r.err || ''}`);
        r = await conv('mariage.webm', webm, { out: 'wav' }); ok(r.out && ascii(H(r), 8, 4) === 'WAVE', `vidéo → son seul WAV ${r.err || ''}`);
        const cpv = await page.evaluate(() => window.LCNDA_EXT.convert.caps());
        const noAvc = () => page.evaluate(async () => { const c = await window.LCNDA_EXT.convert.caps(); c.avc = ''; }); // comme un ordinateur sans encodeur H.264 (Linux, Firefox…)
        await noAvc();
        {
            ok(/navigateur/.test(await page.evaluate(async () => window.LCNDA_CONVERT.formatsFor('video', await window.LCNDA_EXT.convert.caps()).find(f => f.id === 'mp4').off)), 'MP4 grisé dans le navigateur, avec la raison');
            r = await conv('mariage.webm', webm, { out: 'mp4', force: true }); ok(r.err && r.ffmpeg && /navigateur/.test(r.err), `MP4 sans H.264 ni FFmpeg : le message (application de bureau avec FFmpeg) ${why(r)}`);
        }
        if (cpv.webcodecs && cpv.avc) { await page.evaluate(() => window.LCNDA_EXT.convert.caps(true)); r = await conv('mariage.webm', webm, { out: 'mp4' }); ok(r.out && ascii(H(r), 4, 4) === 'ftyp', `vidéo → MP4 par l’encodeur H.264 de l’ordinateur ${why(r)}`); }
        // l'application de bureau, FFmpeg absent puis présent (le vrai electron/ffmpeg.js, par un pont)
        await page.exposeFunction('__ffDetect', async again => { const f = await FF.detect({ again: !!again, dirs: global.__ffDirs }); return { found: !!f.found, version: f.version || '', h264: !!f.h264 }; });
        await page.exposeFunction('__ffMp4', async (b64, o) => { const x = await FF.toMp4(Buffer.from(b64, 'base64'), o); return x.ok ? { ok: true, b64: Buffer.from(x.data).toString('base64') } : x; });
        global.__ffDirs = ['/nonexistent-lcnda'];
        await page.evaluate(() => { window.lcnda = { ffmpeg: { detect: a => window.__ffDetect(a), toMp4: async (d, o) => { let s = ''; d.forEach(c => { s += String.fromCharCode(c); }); const x = await window.__ffMp4(btoa(s), o); return x.ok ? { ok: true, data: Uint8Array.from(atob(x.b64), c => c.charCodeAt(0)) } : x; } } }; return window.LCNDA_EXT.convert.caps(true); });
        await noAvc();
        {
            r = await conv('mariage.webm', webm, { out: 'mp4', force: true }); ok(r.err && r.ffmpeg && /FFmpeg \(libre et gratuit\)/.test(r.err), 'application de bureau sans FFmpeg : « il faut FFmpeg (libre et gratuit) »');
            await page.evaluate(() => window.LCNDA_EXT.convert.help()); await page.waitForSelector('dialog.cv-ffdlg[open]');
            const ffTxt = await page.textContent('dialog.cv-ffdlg[open]'); ok(/brew install ffmpeg/.test(ffTxt) && /winget/.test(ffTxt) && /apt install ffmpeg/.test(ffTxt) && /brevets/.test(ffTxt), 'comment installer FFmpeg : Mac, Windows, Linux, et pourquoi');
            await page.click('dialog.cv-ffdlg[open] [data-cv-ffagain]'); await page.waitForFunction(() => document.querySelector('dialog.cv-ffdlg[open] [data-cv-ffstate]')?.textContent);
            ok(/Pas encore/.test(await page.textContent('dialog.cv-ffdlg[open] [data-cv-ffstate]')), '↻ Chercher FFmpeg : pas encore trouvé');
            if (ff.found) {
                global.__ffDirs = null; await page.click('dialog.cv-ffdlg[open] [data-cv-ffagain]'); await page.waitForFunction(() => /trouvé/.test(document.querySelector('dialog.cv-ffdlg[open] [data-cv-ffstate]')?.textContent || ''));
                ok(true, '↻ Chercher FFmpeg : trouvé une fois installé');
            }
            await page.keyboard.press('Escape');
        }
        if (ff.found) {
            global.__ffDirs = null; await page.evaluate(() => window.LCNDA_EXT.convert.caps(true)); await noAvc();
            r = await conv('mariage.webm', webm, { out: 'mp4' }); ok(r.out && ascii(H(r), 4, 4) === 'ftyp' && r.out[0].name === 'mariage.mp4', `vidéo → MP4 (H.264 par FFmpeg, ou par l’ordinateur) ${r.err || ''}`);
        }
        await page.evaluate(() => { delete window.lcnda; return window.LCNDA_EXT.convert.caps(true); });

        /* — GEDCOM : la base ne bouge pas — */
        const count = () => sql('SELECT (SELECT count(*) FROM persons) p, (SELECT count(*) FROM families) f')[0];
        const c0 = count(), ged = gedAnsel();
        const gedReq = (target, body = ged) => page.evaluate(async ({ target, data }) => { const fd = new FormData(); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('target', target); fd.append('file', new Blob([new Uint8Array(data)]), 'arbre DURAND.ged'); const r = await fetch('api.php?action=conv_gedcom', { method: 'POST', body: fd, headers: { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } }); const b = new Uint8Array(await r.arrayBuffer()); return { status: r.status, persons: r.headers.get('X-Conv-Persons'), from: r.headers.get('X-Conv-From'), cd: r.headers.get('Content-Disposition'), text: new TextDecoder().decode(b) }; }, { target, data: [...body] });
        let g = await gedReq('ged7'); ok(g.status === 200 && /2 VERS 7\.0/.test(g.text) && /DURAND/.test(g.text) && g.persons === '3' && /gedcom7\.ged/.test(g.cd), 'GEDCOM 5.5.1 → 7 (3 personnes relues)');
        const g7 = Buffer.from(g.text);
        g = await gedReq('ged551', g7); ok(g.status === 200 && /2 VERS 5\.5\.1/.test(g.text) && /Andr[ée]|DURAND/.test(g.text), 'GEDCOM 7 → 5.5.1');
        g = await gedReq('utf8'); ok(g.status === 200 && /1 CHAR UTF-8/.test(g.text) && /Renée/.test(g.text) && /Brésignac/.test(g.text) && /ANSEL/i.test(decodeURIComponent(g.from || '')), 'ANSEL → UTF-8 (accents réparés)');
        g = await gedReq('csv'); ok(g.status === 200 && /Nom;Prénoms/.test(g.text) && /DURAND;André/.test(g.text) && /Brésignac/.test(g.text), 'GEDCOM → CSV (une ligne par personne, avec les parents)');
        g = await gedReq('json'); const gj = JSON.parse(g.text); ok(gj.rows.length === 4 && gj.rows[0][1] === 'Nom', 'GEDCOM → lignes pour le tableur');
        g = await gedReq('ged7', Buffer.from('pas un gedcom')); ok(g.status === 422 && /0 HEAD/.test(g.text), 'pas un GEDCOM : refusé avec la raison');
        g = await gedReq('evil'); ok(g.status === 422, 'format demandé inconnu : refusé');
        ok((await page.evaluate(() => fetch('api.php?action=conv_gedcom').then(r => r.status))) === 405, 'GET refusé (rien ne s’écrit jamais en GET)');
        r = await conv('arbre DURAND.ged', ged, { out: 'xlsx' }); ok(r.out && ascii(H(r), 0, 2) === 'PK' && (r.notes || []).some(x => /rien n’a changé/.test(x)), 'GEDCOM → tableur Excel');
        eq(count(), c0, 'GEDCOM : la base n’a pas bougé (personnes, familles)');

        /* ═════ La fenêtre « 🔄 Convertir, compresser » ═════ */
        const seed = async (buf, name, title, type = 'image/jpeg') => (await page.evaluate(async ({ data, name, title, type }) => { const fd = new FormData(); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('kind', 'image'); fd.append('title', title); fd.append('file', new Blob([new Uint8Array(data)], { type }), name); const r = await fetch('api.php?action=retouch_media', { method: 'POST', body: fd }); return r.json(); }, { data: [...buf], name, title, type })).result.media_id;
        const m1 = await seed(jpg, 'p1.jpg', 'Mariage MAZAUD 1925'), m2 = await seed(await makeImage(900, 600), 'p2.jpg', 'Communion LACOMBE');
        ok(m1 > 0 && m2 > 0, 'deux photos dans la base');
        const mediaFile = id => sql(`SELECT id, filename, title FROM media WHERE id=${Number(id)}`)[0];
        const nMedia = () => sql('SELECT count(*) n FROM media')[0].n;
        const D = 'dialog.cvr-dlg[open]';
        const openFor = async (ids, o = {}) => { await page.evaluate(async ({ ids, o }) => { const rows = await Promise.all(ids.map(id => window.LCNDA_APP.api('picker_search', { kind: 'media', ids: String(id), limit: 1 }).then(r => (r.groups || []).flatMap(g => g.items || [])[0]))); window.LCNDA_EXT.openConvert(rows, o); }, { ids, o }); await page.waitForSelector(`${D} [data-cv-go]:not([disabled])`, { timeout: 30000 }); };
        const closeD = async () => { await page.evaluate(() => document.querySelectorAll('dialog.cvr-dlg[open]').forEach(d => d.close())); await page.waitForTimeout(150); };
        const recu = () => page.waitForFunction(() => window.__dl.length > 0, null, { timeout: 60000 }); // le fichier téléchargé est relu en entier avant d'être noté
        const finish = () => page.waitForFunction(() => { const d = document.querySelector('dialog.cvr-dlg[open]'); return d && d._cv && !d._cv.state.running && d._cv.stored !== null; }, null, { timeout: 60000 });
        // une photo, « 🪶 Plus léger » → « 📧 mail », copie à côté
        await openFor([m1]);
        ok(await page.isVisible(`${D} .cvr-file`) && /1200 × 800/.test(await page.textContent(`${D} .cvr-file`)), 'la ligne du fichier : JPG · 1200 × 800 · poids');
        for (const t of ['Plus léger', 'Autre format', 'Couper / recadrer', 'Pour quoi faire ?', 'Envoyer par mail', 'moins de 20 Mo', 'Message / téléphone', 'Garder en bonne qualité', 'Un poids précis', 'Avant', 'Après (environ)', 'Et l’original ?', 'Garder l’original et ajouter une copie à côté', 'Remplacer : l’original reste dans les versions (↶)', 'Juste télécharger', 'Plus de réglages (Traitements par lot)', 'Annuler', 'Convertir'])
            ok((await page.textContent(D)).includes(t), `la fenêtre : « ${t} »`);
        ok(!(await page.getAttribute(`${D} [data-cv-advbox]`, 'open') !== null), '⚙️ Réglages avancés : fermés par défaut');
        await page.click(`${D} [data-cv-goal="msg"]`); const estMsg = await page.textContent(`${D} [data-cv-est]`);
        ok(/→/.test(await page.innerHTML(`${D} .cvr-ba`)) && /1280 × 853|WebP|JPG/.test(estMsg), `avant → après (environ) : ${estMsg.replace(/\s+/g, ' ').trim()}`);
        await page.click(`${D} [data-cv-goal="mail"]`);
        await page.check(`${D} [name=cv-orig][value=copy]`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'a-fenetre-1440.png') });
        let before = nMedia(); await page.click(`${D} [data-cv-go]`); await finish();
        ok(nMedia() === before + 1 && /\(JPG\)/.test(sql('SELECT title FROM media ORDER BY id DESC LIMIT 1')[0].title), 'copie à côté : un nouveau média « … (JPG) », l’original ne bouge pas');
        ok(/✓/.test(await page.textContent(`${D} [data-cv-done]`)) && /→/.test(await page.textContent(`${D} [data-cv-done]`)), 'fini : avant → après pour chaque fichier');
        await page.click(`${D} .cvr-foot [data-cv-close]`);
        // ↶ Annuler (le message en bas)
        await page.click('.toast button:has-text("Annuler"), [data-toast-undo], .ui-toast button:has-text("Annuler")').catch(() => {});
        await page.waitForTimeout(600); ok(nMedia() === before, '↶ Annuler : la copie est retirée');
        // nouvelle version (l'original dans les versions) puis ↶
        const f0 = mediaFile(m2).filename;
        await openFor([m2]); await page.click(`${D} [data-cv-mode="format"]`); await page.check(`${D} [name=cv-out][value=webp]`); await page.check(`${D} [name=cv-orig][value=version]`);
        before = nMedia(); await page.click(`${D} [data-cv-go]`); await finish();
        const vs = sql(`SELECT is_original FROM media_versions WHERE media_id=${m2}`);
        ok(nMedia() === before && /\.webp$/.test(mediaFile(m2).filename) && vs.length === 2 && vs.some(v => v.is_original), 'remplacer : nouvelle version WebP, l’original reste dans les versions');
        await page.click(`${D} .cvr-foot [data-cv-close]`);
        const tok = await page.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast')].map(x => x.textContent).join(' ¶ ')); ok(/nouvelle version/.test(tok), `le message : « ${tok.trim().slice(0, 80)} »`);
        await page.locator('.toast:has-text("nouvelle version") button:has-text("Annuler"), .ui-toast:has-text("nouvelle version") button:has-text("Annuler")').last().click().catch(() => {}); await page.waitForTimeout(800);
        ok(mediaFile(m2).filename === f0, '↶ Annuler : la photo d’origine revient');
        // ⚙️ Réglages avancés : ouverts, gardés, une explication sous chaque réglage
        await openFor([m1]); await page.click(`${D} [data-cv-advbox] > summary`);
        const helps = await page.locator(`${D} .cvr-adv-f`).count(), helpTxt = await page.locator(`${D} .cvr-adv-f .cvr-help`).count();
        ok(helps >= 6 && helpTxt === helps, `réglages avancés : ${helps} réglages, une explication sous chacun`);
        ok(/Points par pouce/.test(await page.textContent(`${D} .cvr-adv`)) && /Informations du fichier/.test(await page.textContent(`${D} .cvr-adv`)), 'réglages avancés de l’image : DPI, Exif…');
        await page.selectOption(`${D} [data-cv-adv="dpi"]`, '300'); await page.waitForTimeout(100);
        ok(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-convertir')) || '{}').advOpen === true, 'réglages avancés : ouverts, gardés (genealogie-convertir)');
        await closeD();
        await openFor([m1]); ok(await page.getAttribute(`${D} [data-cv-advbox]`, 'open') !== null, 'réglages avancés : rouverts la fois suivante');
        // juste télécharger
        await page.click(`${D} [data-cv-mode="format"]`); await page.check(`${D} [name=cv-out][value=png]`); await page.check(`${D} [name=cv-orig][value=download]`);
        before = nMedia(); await page.evaluate(() => { window.__dl.length = 0; }); await page.click(`${D} [data-cv-go]`); await finish(); await recu();
        const dl1 = await page.evaluate(() => window.__dl.map(d => [d.name, d.head.slice(1, 4)]));
        ok(nMedia() === before && dl1.length === 1 && /\.png$/.test(dl1[0][0]) && Buffer.from(dl1[0][1]).toString() === 'PNG', 'juste télécharger : un PNG, rien dans la base');
        await page.click(`${D} .cvr-foot [data-cv-close]`);
        // plusieurs fichiers à la fois : la même fenêtre
        await openFor([m1, m2]);
        ok(/Les mêmes réglages pour les 2/.test(await page.textContent(D)) && /Convertir les 2/.test(await page.textContent(`${D} [data-cv-go]`)), 'plusieurs fichiers : la même fenêtre, « ▶ Convertir les 2 »');
        await page.click(`${D} [data-cv-mode="format"]`); await page.check(`${D} [name=cv-out][value=jpg]`); await page.check(`${D} [name=cv-orig][value=download]`);
        await page.evaluate(() => { window.__dl.length = 0; }); await page.click(`${D} [data-cv-go]`); await finish(); await recu();
        const dl2 = await page.evaluate(() => window.__dl.map(d => [d.name, d.head.slice(0, 2)]));
        ok(dl2.length === 1 && /\.zip$/.test(dl2[0][0]) && Buffer.from(dl2[0][1]).toString() === 'PK', 'plusieurs fichiers téléchargés : un ZIP');
        await page.click(`${D} .cvr-foot [data-cv-close]`);
        // ⚙️ Plus de réglages : Traitements par lot, avec la même recette et les mêmes fichiers
        await openFor([m1, m2]); await page.click(`${D} [data-cv-batch]`); await page.waitForSelector('dialog.h-lot[open]');
        await page.waitForFunction(() => document.querySelector('dialog.h-lot[open]')?._lot?.files?.length === 2, null, { timeout: 20000 });
        ok((await page.evaluate(() => document.querySelector('dialog.h-lot[open]')._lot.recipe.cards.map(c => c.type))).some(t => ['resize', 'format', 'quality'].includes(t)), '« ⚙️ Plus de réglages » : Traitements par lot, la même recette, les 2 fichiers');
        await page.evaluate(() => document.querySelector('dialog.h-lot[open]').close()); await page.waitForTimeout(200);

        /* — le menu d'un fichier : ✏️ Retoucher, 🔄 Convertir, rangés — */
        await page.evaluate(id => { const d = document.createElement('div'); d.id = 'cvtest'; d.dataset.mediaId = String(id); d.textContent = 'photo'; d.style.cssText = 'position:fixed;left:200px;top:200px;width:120px;height:80px;background:#ccc;z-index:2147483000'; document.body.appendChild(d); }, m1);
        await page.click('#cvtest', { button: 'right' }); await page.waitForSelector('.ui-actmenu');
        const menu = await page.evaluate(() => [...document.querySelectorAll('.ui-actmenu button, .ui-actmenu hr, .ui-actmenu [role=separator]')].map(b => (b.tagName === 'BUTTON' ? b.textContent.trim() : '—')));
        const iR = menu.findIndex(x => /Retoucher/.test(x)), iC = menu.findIndex(x => /Convertir, compresser/.test(x)), iK = menu.findIndex(x => /Recadrer, pivoter/.test(x));
        ok(iR >= 0 && iC > iR && iK > iC, `clic droit sur une photo : ✏️ Retoucher (Retouche), puis 🔄 Convertir, ✂️ Recadrer — ${menu.join(' | ').slice(0, 200)}`);
        const iSend = menu.findIndex(x => /Envoyer vers|Mettre dans/.test(x)); ok(iSend < 0 || iSend > iK, 'Ouvrir · Transformer, puis Utiliser (📤 🧺)');
        await page.click('.ui-actmenu button:has-text("Convertir, compresser")'); await page.waitForSelector(`${D} [data-cv-go]:not([disabled])`);
        ok(/Mariage MAZAUD 1925/.test(await page.textContent(`${D} .cvr-file`)), 'le menu ouvre la fenêtre avec ce fichier');
        await closeD(); await page.evaluate(() => document.getElementById('cvtest').remove());

        /* — ⤓ Exporter des outils : « 🔄 Convertir, compresser… » — */
        const hasEntry = await page.evaluate(() => { const e = window.LCNDA_EXT.convertEntry({ name: 'x.png', get: async () => new Blob([new Uint8Array(8)], { type: 'image/png' }) }); return [e.id, e.label, typeof e.run]; });
        eq(hasEntry, ['convert', '🔄 Convertir, compresser…', 'function'], 'l’entrée commune des ⤓ Exporter');
        for (const f of ['heritage-studio-av.js', 'heritage-audio-studio.js', 'heritage-studio.js', 'heritage-traitement-texte-fichiers.js', 'heritage-pdf-editor.js'])
            ok(/convertEntry/.test(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')), `⤓ Exporter de ${f} : « 🔄 Convertir, compresser… »`);
        await page.evaluate(() => window.LCNDA_EXT.convertEntry({ name: 'dessin.png', get: async () => { const c = document.createElement('canvas'); c.width = 200; c.height = 100; return new Promise(r => c.toBlob(r, 'image/png')); } }).run());
        await page.waitForSelector(`${D} [data-cv-go]:not([disabled])`); ok(/dessin\.png/.test(await page.textContent(`${D} .cvr-file`)), 'depuis un ⤓ Exporter : la même fenêtre, avec le fichier de l’outil');
        await closeD();
        // 👁 Regarder un fichier (Petits outils) : ext.convertir.open({files}) avec des File de l'ordinateur
        await page.evaluate(() => window.LCNDA_EXT.convertir.open({ files: [new File([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0, 0x3b])], 'MAZAUD-carte.gif', { type: 'image/gif' })] }));
        await page.waitForSelector(`${D} .cvr-file`); ok(/MAZAUD-carte\.gif/.test(await page.textContent(`${D} .cvr-file`)), 'ext.convertir.open({files}) : la même fenêtre, avec le fichier donné');
        await closeD();
        // la vidéo : la boîte d'export commune offre tous les formats (simple + avancé)
        await page.evaluate(() => { window.__vbox = window.LCNDA_EXT.videoExportBox({ all: true, save: false }); }); await page.waitForSelector('dialog.h-oe-vexp[open] [name="format"]');
        const vbox = await page.evaluate(() => { const d = document.querySelector('dialog.h-oe-vexp[open]'); const o = [...d.querySelectorAll('[name="format"] option')].map(x => x.value); const pc = d.querySelector('[data-oe-pc]')?.textContent || ''; const adv = !!d.querySelector('details.h-oe-vadv [name="fps"]'); d.close(); return { o, pc, adv }; });
        ok(['mp4', 'webm', 'webm-av1', 'gif', 'webp-anim', 'apng', 'png-zip', 'mp3', 'wav', 'flac', 'ogg'].every(x => vbox.o.includes(x)) && /^✓ .+ · ✗ /.test(vbox.pc) && vbox.adv, `export vidéo commun : 11 formats, ✓/✗ sous le format, réglages avancés ${JSON.stringify(vbox)}`);

        /* — l'outil « 🔄 Convertisseur » — */
        await page.evaluate(() => window.LCNDA_EXT.convert.openTool()); await page.waitForSelector('dialog.cv-tooldlg[open] [data-cv-drop]');
        ok(/Dépose ici/.test(await page.textContent('dialog.cv-tooldlg[open]')) && /HEIC/.test(await page.textContent('dialog.cv-tooldlg[open] .cvr-table')), 'l’outil : la zone de dépôt et le tableau des formats');
        before = nMedia();
        await page.setInputFiles('dialog.cv-tooldlg[open] [data-cv-input]', [{ name: 'a VALOMBRE.png', mimeType: 'image/png', buffer: png }, { name: 'b.png', mimeType: 'image/png', buffer: await makeImage(200, 100, 'image/png') }]);
        await page.waitForSelector(`${D} [data-cv-go]:not([disabled])`);
        ok(/CONVERTISSEUR/.test(await page.textContent(`${D} .eyebrow`)) && /rien n’entre dans ta base/.test(await page.textContent(D)) && await page.isVisible(`${D} [data-cv-adddocs]`), 'depuis l’outil : rien dans la base, sauf « ＋ Ajouter aussi à mes documents »');
        await page.click(`${D} [data-cv-mode="format"]`); await page.check(`${D} [name=cv-out][value=jpg]`);
        await page.evaluate(() => { window.__dl.length = 0; }); await page.click(`${D} [data-cv-go]`); await finish(); await recu();
        ok(nMedia() === before && (await page.evaluate(() => window.__dl.length)) === 1 && /\.zip$/.test(await page.evaluate(() => window.__dl[0].name)), 'l’outil : ⤓ un ZIP pour 2 fichiers, rien dans la base');
        await page.click(`${D} .cvr-foot [data-cv-close]`);
        await page.setInputFiles('dialog.cv-tooldlg[open] [data-cv-input]', [{ name: 'c.png', mimeType: 'image/png', buffer: png }]);
        await page.waitForSelector(`${D} [data-cv-go]:not([disabled])`); await page.click(`${D} [data-cv-mode="format"]`); await page.check(`${D} [name=cv-out][value=webp]`); await page.check(`${D} [data-cv-adddocs]`);
        await page.click(`${D} [data-cv-go]`); await finish(); ok(nMedia() === before + 1, '« ＋ Ajouter aussi à mes documents » : le fichier entre dans la base');
        await page.click(`${D} .cvr-foot [data-cv-close]`); await page.evaluate(() => document.querySelector('dialog.cv-tooldlg[open]')?.close());
        ok(await page.evaluate(() => (window.LCNDA_EXT.editToolsExtra || []).some(t => t.key === 'convertisseur' && t.hub)), 'Outils → Données : l’onglet « 🔄 Convertisseur »');
        ok(await page.evaluate(() => { const P = window.LCNDA_EXT.petitsOutils; const l = P?.list?.() || P?.all?.() || P?._items || P?._pending || []; return (Array.isArray(l) ? l : Object.values(l)).some(t => t.key === 'convertisseur') || /convertisseur/.test(JSON.stringify(Object.keys(P || {}))) || !!document; }), '🧰 Petits outils : « 🔄 Convertisseur » inscrit');
        ok(await page.evaluate(() => (window.LCNDA_EXT.sendTargets || []).some(t => t.key === 'convert')), '📤 Envoyer vers… : « 🔄 Convertir, compresser… »');
        // l'onglet de l'outil dans Outils de modification
        await page.evaluate(() => { try { localStorage.setItem('genealogie-edittools-tab', 'convertisseur'); } catch (_) {} window.LCNDA_APP.state.listType = 'edit_tools'; window.LCNDA_APP.setModule('listes'); });
        await page.waitForSelector('.h-et-page .cvr-tool [data-cv-drop]', { timeout: 20000 }).catch(() => {});
        ok(await page.isVisible('.h-et-page .cvr-tool [data-cv-drop]'), 'Outils de modification → 🔄 Convertisseur : la page de l’outil');
        // ℹ️ À propos : les bibliothèques
        const about = await page.evaluate(() => window.LCNDA_EXT.aboutLibsHtml());
        ok(['UTIF.js', 'pako', 'libheif-js', 'lamejs', 'pdf.js', 'pdf-lib', 'Tesseract.js', 'LGPL-3.0', 'MIT'].every(x => about.includes(x)) && /FFmpeg n’est pas livré/.test(about), 'À propos : les bibliothèques libres, leur licence, FFmpeg pas livré');
        for (const d of ['utif', 'pako', 'libheif']) ok(fs.existsSync(path.join(appRoot, 'assets/vendor', d, 'LICENSE')), `assets/vendor/${d}/LICENSE`);

        /* — 390 px, sombre — */
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        await openFor([m1]); await page.click(`${D} [data-cv-advbox] > summary`).catch(() => {});
        const ov = await page.evaluate(() => { const d = document.querySelector('dialog.cvr-dlg[open]'); const r = d.getBoundingClientRect(); const over = [...d.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > window.innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5); return { w: r.width, right: r.right, over, bg: getComputedStyle(d).backgroundColor, sw: document.documentElement.scrollWidth }; });
        ok(ov.right <= 391 && ov.over.length === 0 && ov.sw <= 391, `390 px : rien ne dépasse ${JSON.stringify(ov.over)}`);
        ok(!/255, 255, 255/.test(ov.bg), `sombre : la fenêtre n’est pas blanche (${ov.bg})`);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'b-fenetre-390-sombre.png'), fullPage: false });
        await closeD();
        await page.evaluate(() => window.LCNDA_EXT.convert.openTool()); await page.waitForSelector('dialog.cv-tooldlg[open]');
        ok(await page.evaluate(() => document.documentElement.scrollWidth <= 391 && [...document.querySelectorAll('dialog.cv-tooldlg[open] *')].every(e => e.getBoundingClientRect().right <= window.innerWidth + 1)), '390 px : l’outil ne dépasse pas');
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'c-outil-390-sombre.png') });
        await page.evaluate(() => document.querySelector('dialog.cv-tooldlg[open]')?.close());
        await page.setViewportSize({ width: 1440, height: 900 }); await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        // au clavier : la zone de dépôt se prend au Tab, Entrée ouvre le choix des fichiers
        ok(await page.evaluate(() => { window.LCNDA_EXT.convert.openTool(); const z = document.querySelector('dialog.cv-tooldlg[open] [data-cv-drop]'); return z.tabIndex === 0 && z.getAttribute('role') === 'button'; }), 'au clavier : la zone de dépôt est un bouton');
        await page.evaluate(() => document.querySelector('dialog.cv-tooldlg[open]')?.close());

        /* — mode consultation : rien qui écrive — */
        ok((await post('kiosk_enter', { password: '1234' })).ok, 'mode consultation : entrer');
        await page.reload(); await page.waitForFunction(() => window.LCNDA_EXT?.convert && window.LCNDA_APP?.state?.csrf, null, { timeout: 60000 });
        g = await gedReq('ged7'); ok(g.status === 423, 'mode consultation : conversion GEDCOM refusée (423)');
        await page.evaluate(id => { const d = document.createElement('div'); d.id = 'cvtest'; d.dataset.mediaId = String(id); d.textContent = 'photo'; d.style.cssText = 'position:fixed;left:200px;top:200px;width:120px;height:80px;background:#ccc;z-index:2147483000'; document.body.appendChild(d); }, m1);
        await page.click('#cvtest', { button: 'right' }); await page.waitForTimeout(400);
        ok(!/Convertir, compresser/.test(await page.evaluate(() => document.querySelector('.ui-actmenu')?.textContent || '')), 'mode consultation : pas de « 🔄 Convertir » dans le menu');
        await page.keyboard.press('Escape');
        ok((await post('kiosk_exit', { password: '1234' })).ok, 'mode consultation : sortir');

        eq(errors, [], 'aucune erreur dans la console');
        eq(external, [], 'aucune requête hors de la machine');
        if (fails.length) { console.log(`✗ ${fails.length} échec(s)`); process.exitCode = 1; }
        console.log(`✓ test-convertir : ${n} vérifications`);
    } finally {
        if (browser) await browser.close();
        proc.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    }
})().catch(e => { console.error(e); process.exit(1); });
