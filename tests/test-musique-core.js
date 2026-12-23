'use strict';
/**
 * 🎵 Ma musique — les calculs, sans serveur ni navigateur (assets/js/app-musique-core.js) :
 *     node tests/test-musique-core.js
 * Étiquettes lues dans de petits fichiers fabriqués ici (MP3 ID3v2.3 / v2.4 / v2.2 / v1, FLAC, Ogg Vorbis, Opus, M4A en tête et en
 * queue, WAV avec INFO), pochettes, durées ; listes d'autres applications (M3U / M3U8, PLS, XSPF, bibliothèque XML, CSV avec
 * séparateurs et encodages variés, UTF-16, Windows-1252, entités refusées) ; retrouver ses morceaux ; listes automatiques ;
 * aléatoire (contraintes) ; paroles LRC ; exports ; phrases de la radio (vivants masqués) ; volume égal ; étiquette ID3 écrite.
 */
const assert = require('node:assert/strict');
const M = require('../assets/js/app-musique-core.js');
let failed = 0, n = 0;
const tests = [];
const t = (name, fn) => tests.push([name, fn]);

/* ───────── fabriquer des fichiers ───────── */
const cat = (...parts) => { const len = parts.reduce((s, p) => s + p.length, 0), o = new Uint8Array(len); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const ascii = s => Uint8Array.from([...s].map(c => c.charCodeAt(0) & 255));
const utf8 = s => new Uint8Array(Buffer.from(s, 'utf8'));
const be32 = v => Uint8Array.from([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
const le32 = v => Uint8Array.from([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]);
const le16 = v => Uint8Array.from([v & 255, (v >>> 8) & 255]);
const be16 = v => Uint8Array.from([(v >>> 8) & 255, v & 255]);
const syncsafe = v => Uint8Array.from([(v >> 21) & 127, (v >> 14) & 127, (v >> 7) & 127, v & 127]);
const JPEG = Uint8Array.from([0xFF, 0xD8, 0xFF, 0xE0, ...new Array(40).fill(7), 0xFF, 0xD9]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ...new Array(40).fill(3)]);
/** n trames MPEG-1 couche III, 128 kbit/s, 44,1 kHz (417 octets) */
function mpegFrames(count) { const f = new Uint8Array(417); f.set([0xFF, 0xFB, 0x90, 0x00]); const out = new Uint8Array(417 * count); for (let i = 0; i < count; i++) out.set(f, i * 417); return out; }
function id3v24utf8(frames) {
    const body = cat(...frames.map(([id, s]) => { const d = cat(Uint8Array.of(3), utf8(s)); return cat(ascii(id), syncsafe(d.length), Uint8Array.of(0, 0), d); }));
    return cat(ascii('ID3'), Uint8Array.of(4, 0, 0), syncsafe(body.length), body);
}
function id3v22(frames) {
    const body = cat(...frames.map(([id, s]) => { const d = cat(Uint8Array.of(0), ascii(s)); return cat(ascii(id), Uint8Array.of((d.length >> 16) & 255, (d.length >> 8) & 255, d.length & 255), d); }));
    return cat(ascii('ID3'), Uint8Array.of(2, 0, 0), syncsafe(body.length), body);
}
function id3v1({title, artist, album, year, track, genre}) {
    const b = new Uint8Array(128); b.set(ascii('TAG'));
    const put = (o, n2, s) => b.set(Uint8Array.from(Buffer.from(s, 'latin1')).subarray(0, n2), o);
    put(3, 30, title); put(33, 30, artist); put(63, 30, album); put(93, 4, year); b[125] = 0; b[126] = track; b[127] = genre; return b;
}
function vorbisComment(vendor, pairs) { return cat(le32(vendor.length), ascii(vendor), le32(pairs.length), ...pairs.map(p => { const u = utf8(p); return cat(le32(u.length), u); })); }
function flacPicture(mime, data) { return cat(be32(3), be32(mime.length), ascii(mime), be32(0), be32(10), be32(10), be32(24), be32(0), be32(data.length), data); }
function flacFile({sr = 44100, total = 441000, comments, picture}) {
    const si = new Uint8Array(34); si.set(be16(4096), 0); si.set(be16(4096), 2);
    si[10] = (sr >> 12) & 255; si[11] = (sr >> 4) & 255; si[12] = ((sr & 15) << 4) | (1 << 1); si[13] = 0x00 | ((total / 4294967296) & 15); si.set(be32(total >>> 0), 14);
    const blocks = [[0, si], [4, vorbisComment('lcnda', comments)]]; if (picture) blocks.push([6, picture]);
    return cat(ascii('fLaC'), ...blocks.map(([type, d], i) => cat(Uint8Array.of((i === blocks.length - 1 ? 0x80 : 0) | type, (d.length >> 16) & 255, (d.length >> 8) & 255, d.length & 255), d)), new Uint8Array(200));
}
/** une page Ogg (sans somme de contrôle : le lecteur ne la vérifie pas) */
function oggPage(packet, {serial = 1234, seq = 0, granule = 0, flags = 0} = {}) {
    const segs = []; let left = packet.length; while (left >= 255) { segs.push(255); left -= 255; } segs.push(left);
    const g = new Uint8Array(8); let gv = granule; for (let i = 0; i < 8; i++) { g[i] = gv % 256; gv = Math.floor(gv / 256); }
    return cat(ascii('OggS'), Uint8Array.of(0, flags), g, le32(serial), le32(seq), le32(0), Uint8Array.of(segs.length), Uint8Array.from(segs), packet);
}
function oggVorbis({rate = 48000, samples, comments}) {
    const id = cat(Uint8Array.of(1), ascii('vorbis'), le32(0), Uint8Array.of(2), le32(rate), le32(0), le32(128000), le32(0), Uint8Array.of(0xB8, 1));
    const com = cat(Uint8Array.of(3), ascii('vorbis'), vorbisComment('lcnda', comments), Uint8Array.of(1));
    return cat(oggPage(id, {flags: 2}), oggPage(com, {seq: 1}), oggPage(new Uint8Array(300), {seq: 2, granule: samples, flags: 4}));
}
function oggOpus({samples, preskip = 312, comments}) {
    const head = cat(ascii('OpusHead'), Uint8Array.of(1, 2), le16(preskip), le32(48000), le16(0), Uint8Array.of(0));
    const tags = cat(ascii('OpusTags'), vorbisComment('lcnda', comments));
    return cat(oggPage(head, {flags: 2}), oggPage(tags, {seq: 1}), oggPage(new Uint8Array(100), {seq: 2, granule: samples + preskip, flags: 4}));
}
const atom = (name, ...kids) => { const body = cat(...kids); const nm = Uint8Array.from([...name].map(c => (c === '©' ? 0xA9 : c.charCodeAt(0)))); return cat(be32(body.length + 8), nm, body); };
const dataAtom = (type, bytes) => atom('data', be32(type), be32(0), bytes);
function m4a({moovFirst = true, title, artist, album, year, trk, cover}) {
    const mvhd = atom('mvhd', Uint8Array.of(0, 0, 0, 0), be32(0), be32(0), be32(1000), be32(183500), new Uint8Array(80));
    const ilst = atom('ilst', atom('©nam', dataAtom(1, utf8(title))), atom('©ART', dataAtom(1, utf8(artist))), atom('©alb', dataAtom(1, utf8(album))), atom('©day', dataAtom(1, utf8(year))), atom('trkn', dataAtom(0, Uint8Array.of(0, 0, 0, trk, 0, 12, 0, 0))), atom('covr', dataAtom(13, cover)));
    const moov = atom('moov', mvhd, atom('udta', atom('meta', Uint8Array.of(0, 0, 0, 0), atom('hdlr', new Uint8Array(25)), ilst)));
    const ftyp = atom('ftyp', ascii('M4A '), be32(0), ascii('isomM4A '));
    const mdat = atom('mdat', new Uint8Array(300000));
    return moovFirst ? cat(ftyp, moov, mdat) : cat(ftyp, mdat, moov);
}
function wav({sec = 1, sr = 8000, info}) {
    const data = new Uint8Array(sr * 2 * sec);
    const fmt = cat(ascii('fmt '), le32(16), le16(1), le16(1), le32(sr), le32(sr * 2), le16(2), le16(16));
    const parts = Object.entries(info).map(([k, v]) => { let u = cat(utf8(v), Uint8Array.of(0)); if (u.length & 1) u = cat(u, Uint8Array.of(0)); return cat(ascii(k), le32(u.length), u); });
    const infoBody = cat(ascii('INFO'), ...parts), list = cat(ascii('LIST'), le32(infoBody.length), infoBody);
    const body = cat(ascii('WAVE'), fmt, list, ascii('data'), le32(data.length), data);
    return cat(ascii('RIFF'), le32(body.length), body);
}

/* ───────── étiquettes ───────── */
t('MP3 : ID3v2.3 écrite par buildId3 (UTF-16, pochette, paroles) puis relue, durée par débit constant', async () => {
    const tag = M.buildId3({title: 'La Valse à Mazaud', artist: 'Orchestre LACOMBE', album: 'Bals d’autrefois', albumArtist: 'Divers', genre: 'Valse', year: 1925, track: 3, disc: 1, lyrics: 'Tourne, tourne…', picture: {mime: 'image/jpeg', data: JPEG}});
    const file = cat(tag, mpegFrames(383)); // 383 × 1152 / 44100 ≈ 10 s
    const r = await M.readTagsBuffer(file);
    assert.equal(r.format, 'mp3'); assert.equal(r.title, 'La Valse à Mazaud'); assert.equal(r.artist, 'Orchestre LACOMBE'); assert.equal(r.album, 'Bals d’autrefois');
    assert.equal(r.albumArtist, 'Divers'); assert.equal(r.genre, 'Valse'); assert.equal(r.year, 1925); assert.equal(r.track, 3); assert.equal(r.lyrics, 'Tourne, tourne…');
    assert.equal(r.picture.mime, 'image/jpeg'); assert.equal(r.picture.data.length, JPEG.length);
    assert.ok(Math.abs(r.duration - 10) < 0.2, `durée ${r.duration}`);
});
t('MP3 : ID3v2.4 en UTF-8, genre « (13) », ID3v2.2 (3 lettres), ID3v1 seul en Latin-1', async () => {
    let r = await M.readTagsBuffer(cat(id3v24utf8([['TIT2', 'Chanson de Léon'], ['TPE1', 'Jeanne DURAND'], ['TCON', '(13)'], ['TDRC', '1958-05-01'], ['TRCK', '4/12']]), mpegFrames(10)));
    assert.equal(r.title, 'Chanson de Léon'); assert.equal(r.genre, 'Pop'); assert.equal(r.year, 1958); assert.equal(r.track, 4);
    r = await M.readTagsBuffer(cat(id3v22([['TT2', 'Old tune'], ['TP1', 'VALOMBRE'], ['TAL', 'Disque'], ['TYE', '1931']]), mpegFrames(10)));
    assert.equal(r.title, 'Old tune'); assert.equal(r.artist, 'VALOMBRE'); assert.equal(r.year, 1931);
    r = await M.readTagsBuffer(cat(mpegFrames(20), id3v1({title: 'Été indien', artist: 'MAZAUD', album: 'Souvenirs', year: '1975', track: 7, genre: 8})));
    assert.equal(r.title, 'Été indien'); assert.equal(r.artist, 'MAZAUD'); assert.equal(r.track, 7); assert.equal(r.genre, 'Jazz'); assert.equal(r.year, 1975);
});
t('MP3 : un « Latin-1 » qui est en fait de l’UTF-8 est relu correctement', async () => {
    const body = cat(ascii('TIT2'), be32(1 + utf8('Noël à Valombre').length), Uint8Array.of(0, 0), Uint8Array.of(0), utf8('Noël à Valombre'));
    const tag = cat(ascii('ID3'), Uint8Array.of(3, 0, 0), syncsafe(body.length), body);
    const r = await M.readTagsBuffer(cat(tag, mpegFrames(5)));
    assert.equal(r.title, 'Noël à Valombre');
});
t('FLAC : commentaires Vorbis, bloc PICTURE, durée exacte', async () => {
    const r = await M.readTagsBuffer(flacFile({total: 44100 * 125, comments: ['TITLE=Le Temps des cerises', 'ARTIST=Chorale DURAND', 'ALBUM=Veillées', 'DATE=1966', 'TRACKNUMBER=2', 'GENRE=Chanson'], picture: flacPicture('image/png', PNG)}));
    assert.equal(r.format, 'flac'); assert.equal(r.title, 'Le Temps des cerises'); assert.equal(r.artist, 'Chorale DURAND'); assert.equal(r.year, 1966); assert.equal(r.track, 2);
    assert.equal(r.duration, 125); assert.equal(r.picture.mime, 'image/png');
});
t('Ogg Vorbis et Opus : étiquettes et durée (dernière page), pochette METADATA_BLOCK_PICTURE', async () => {
    const pic = M.b64(flacPicture('image/jpeg', JPEG));
    let r = await M.readTagsBuffer(oggVorbis({samples: 48000 * 61, comments: ['TITLE=Java bleue', 'ARTIST=Accordéon LACOMBE', 'DATE=1939', `METADATA_BLOCK_PICTURE=${pic}`]}));
    assert.equal(r.format, 'ogg'); assert.equal(r.title, 'Java bleue'); assert.equal(r.year, 1939); assert.equal(Math.round(r.duration), 61); assert.equal(r.picture.mime, 'image/jpeg');
    r = await M.readTagsBuffer(oggOpus({samples: 48000 * 30, comments: ['title=Berceuse', 'artist=Mamie MAZAUD']}));
    assert.equal(r.format, 'opus'); assert.equal(r.title, 'Berceuse'); assert.equal(r.artist, 'Mamie MAZAUD'); assert.equal(Math.round(r.duration), 30);
});
t('M4A : atomes en tête et moov en fin de fichier (lu par morceaux)', async () => {
    for (const moovFirst of [true, false]) {
        const f = m4a({moovFirst, title: 'Mon amant de Saint-Jean', artist: 'Lucienne VALOMBRE', album: 'Les années 40', year: '1942', trk: 5, cover: JPEG});
        let reads = 0; const r = await M.readTags((s, e) => { reads++; return Promise.resolve(f.subarray(s, e)); }, f.length, {head: 4096});
        assert.equal(r.title, 'Mon amant de Saint-Jean', `moovFirst=${moovFirst}`); assert.equal(r.artist, 'Lucienne VALOMBRE'); assert.equal(r.year, 1942); assert.equal(r.track, 5);
        assert.ok(Math.abs(r.duration - 183.5) < 0.01); assert.equal(r.picture.mime, 'image/jpeg');
        assert.ok(reads <= 6, `${reads} lectures`);
    }
});
t('WAV : bloc LIST INFO et durée', async () => {
    const r = await M.readTagsBuffer(wav({sec: 2, info: {INAM: 'Voix de Pépé', IART: 'Pierre MAZAUD', ICRD: '1972', IGNR: 'Parole'}}));
    assert.equal(r.format, 'wav'); assert.equal(r.title, 'Voix de Pépé'); assert.equal(r.artist, 'Pierre MAZAUD'); assert.equal(r.year, 1972); assert.equal(r.duration, 2);
});
t('Un fichier inconnu : rien, sans erreur ; nom de fichier deviné', async () => {
    const r = await M.readTagsBuffer(utf8('pas un son'));
    assert.equal(r.format, ''); assert.equal(r.title, '');
    assert.deepEqual(M.fromFilename('/musique/03 - Orchestre LACOMBE - La Valse.mp3'), {title: 'La Valse', artist: 'Orchestre LACOMBE', track: 3});
});

/* ───────── listes d'autres applications ───────── */
t('M3U étendu (EXTINF, PLAYLIST, chemins Windows, adresses de flux ignorées)', () => {
    const r = M.parsePlaylist('#EXTM3U\n#PLAYLIST:Dimanche\n#EXTINF:183,Orchestre LACOMBE - La Valse\nC:\\Musique\\valse.mp3\n#EXTINF:-1,Radio\nhttp://exemple.invalid/flux\n/home/jeanne/chanson.flac\n', 'a.m3u8');
    assert.equal(r.name, 'Dimanche'); assert.equal(r.items.length, 3);
    assert.deepEqual([r.items[0].title, r.items[0].artist, r.items[0].duration], ['La Valse', 'Orchestre LACOMBE', 183]);
    assert.equal(r.items[1].path, ''); assert.equal(r.items[2].title, 'chanson');
});
t('M3U en Windows-1252 et en UTF-16 (BOM) : les accents passent', () => {
    const w1252 = Uint8Array.from(Buffer.from('#EXTM3U\n#EXTINF:100,MAZAUD - Été\nete.mp3\n', 'latin1'));
    assert.equal(M.parsePlaylist(w1252, 'x.m3u').items[0].title, 'Été');
    const u16 = cat(Uint8Array.of(0xFF, 0xFE), new Uint8Array(Buffer.from('#EXTM3U\n#EXTINF:100,MAZAUD - Noël\nnoel.mp3\n', 'utf16le')));
    assert.equal(M.parsePlaylist(u16, 'x.m3u').items[0].title, 'Noël');
});
t('PLS', () => {
    const r = M.parsePlaylist('[playlist]\nFile1=/m/a.mp3\nTitle1=DURAND - Chanson A\nLength1=200\nFile2=/m/b.ogg\nNumberOfEntries=2\nVersion=2\n', 'l.pls');
    assert.equal(r.format, 'pls'); assert.equal(r.items.length, 2); assert.equal(r.items[0].artist, 'DURAND'); assert.equal(r.items[0].duration, 200); assert.equal(r.items[1].title, 'b');
});
t('XSPF (durée en millisecondes, file:// décodé, entités)', () => {
    const r = M.parsePlaylist('<?xml version="1.0"?><playlist version="1" xmlns="http://xspf.org/ns/0/"><title>Bal &amp; guinguette</title><trackList><track><location>file:///m/Ma%20valse.mp3</location><title>Ma valse</title><creator>LACOMBE</creator><duration>183000</duration></track></trackList></playlist>', 'b.xspf');
    assert.equal(r.name, 'Bal & guinguette'); assert.equal(r.items[0].duration, 183); assert.equal(r.items[0].path, '/m/Ma valse.mp3'); assert.equal(r.items[0].artist, 'LACOMBE');
});
t('XML d’un ancien logiciel de musique : plusieurs listes, listes système laissées de côté', () => {
    const x = `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//x//DTD PLIST 1.0//EN" "x"><plist version="1.0"><dict><key>Tracks</key><dict>
        <key>11</key><dict><key>Track ID</key><integer>11</integer><key>Name</key><string>La Valse</string><key>Artist</key><string>LACOMBE</string><key>Total Time</key><integer>183000</integer><key>Location</key><string>file:///m/valse.mp3</string></dict>
        <key>12</key><dict><key>Track ID</key><integer>12</integer><key>Name</key><string>Inconnue</string><key>Artist</key><string>Personne</string></dict></dict>
        <key>Playlists</key><array><dict><key>Name</key><string>Bibliothèque</string><key>Master</key><true/><key>Playlist Items</key><array><dict><key>Track ID</key><integer>11</integer></dict></array></dict>
        <dict><key>Name</key><string>Mariage de Jeanne</string><key>Playlist Items</key><array><dict><key>Track ID</key><integer>11</integer></dict><dict><key>Track ID</key><integer>12</integer></dict></array></dict></array></dict></plist>`;
    const r = M.parsePlaylist(x, 'Library.xml');
    assert.equal(r.lists.length, 1); assert.equal(r.lists[0].name, 'Mariage de Jeanne'); assert.equal(r.lists[0].items.length, 2); assert.equal(r.lists[0].items[0].duration, 183);
    assert.throws(() => M.parsePlaylist('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><plist><dict><key>Tracks</key><dict/></dict></plist>', 'e.xml'), /entités/);
});
t('CSV : en-têtes devinés, séparateurs « ; », tabulation, « | », guillemets, durée en ms, sans en-tête', () => {
    let r = M.parsePlaylist('"Track Name";"Artist Name(s)";"Album Name";"Track Duration (ms)"\n"La Valse; la vraie";"LACOMBE, DURAND";"Bals";183000\n', 'export.csv');
    assert.equal(r.items[0].title, 'La Valse; la vraie'); assert.equal(r.items[0].artist, 'LACOMBE'); assert.equal(r.items[0].duration, 183);
    r = M.parseCSV('Titre\tArtiste\tDurée\nNoël\tMAZAUD\t3:05\n'); assert.equal(r.sep, '\t'); assert.equal(r.items[0].duration, 185);
    r = M.parseCSV('title|artist\nA|B\n'); assert.equal(r.items[0].artist, 'B');
    r = M.parseCSV('Chanson A,DURAND,Album\nChanson B,MAZAUD,Album\n'); assert.equal(r.header, false); assert.equal(r.items.length, 2); assert.equal(r.items[1].artist, 'MAZAUD');
    r = M.parseCSV(Uint8Array.from(Buffer.from('titre;artiste\nÉté;Gérard\n', 'latin1'))); assert.equal(r.items[0].title, 'Été');
});

/* ───────── retrouver ses morceaux ───────── */
const LIB = [
    {id: 1, title: 'La Valse', artist: 'Orchestre LACOMBE', album: 'Bals', duration: 183, path: '/m/valse.mp3'},
    {id: 2, title: 'La Valse', artist: 'DURAND', album: 'Autre', duration: 240},
    {id: 3, title: 'Été indien (Remastered 2011)', artist: 'MAZAUD feat. VALOMBRE', album: 'Souvenirs', duration: 245},
    {id: 4, title: 'Chanson', artist: 'MAZAUD', album: 'Live', duration: 200},
    {id: 5, title: 'Chanson', artist: 'MAZAUD', album: 'Studio', duration: 180}];
t('Retrouver : titre + artiste normalisés, durée à ±4 s, album départage, manquants gardés', () => {
    const r = M.matchItems([
        {title: 'la valse', artist: 'orchestre lacombe', duration: 185},
        {title: 'La Valse', artist: 'DURAND', duration: 200},          // durée trop loin → manquant
        {title: 'Ete Indien', artist: 'Mazaud', duration: 0},           // accents, « (Remastered) », « feat. »
        {title: 'Chanson', artist: 'MAZAUD', album: 'Studio', duration: 0},
        {title: 'Inconnue', artist: 'Personne'},
        {title: 'xx', artist: '', path: 'C:\\autre\\valse.mp3', duration: 183}], LIB);
    assert.deepEqual(r.map(x => x.track_id), [1, 0, 3, 5, 0, 1]);
    assert.equal(r[4].title, 'Inconnue');
});

/* ───────── listes automatiques ───────── */
const SM = [
    {id: 1, title: 'A', artist: 'X', genre: 'Valse', year: 1925, fav: 1, plays: 0, added_at: '2026-12-20 10:00:00', duration: 180},
    {id: 2, title: 'B', artist: 'Y', genre: 'Jazz', year: 1950, fav: 0, plays: 5, added_at: '2020-01-01 10:00:00', duration: 300},
    {id: 3, title: 'C', artist: 'Z', genre: 'Valse musette', year: 1962, fav: 0, plays: 1, added_at: '2026-12-01 10:00:00', duration: 150, family: 1}];
const links = new Map([[1, [{person_id: 9}]], [3, [{person_id: 7}]]]);
t('Listes automatiques : lié à un ancêtre, à une personne, années, genre, favoris, jamais écouté, « au moins une », limite', () => {
    const now = Date.parse('2026-12-22T00:00:00Z');
    const ids = r => M.smartList(SM, r, {links, now}).map(t => t.id);
    assert.deepEqual(ids({conds: [{f: 'linked', v: true}]}), [1, 3]);
    assert.deepEqual(ids({conds: [{f: 'linked', v: false}]}), [2]);
    assert.deepEqual(ids({conds: [{f: 'person', v: 7}]}), [3]);
    assert.deepEqual(ids({conds: [{f: 'year', op: 'between', v: 1920, v2: 1955}]}), [1, 2]);
    assert.deepEqual(ids({conds: [{f: 'genre', op: 'contains', v: 'valse'}, {f: 'fav', v: true}]}), [1]);
    assert.deepEqual(ids({all: false, conds: [{f: 'never'}, {f: 'family', v: true}]}), [1, 3]);
    assert.deepEqual(ids({conds: [{f: 'added', v: 30}], order: 'year'}), [1, 3]);
    assert.deepEqual(ids({conds: [], order: 'plays', limit: 2}), [2, 3]);
    assert.deepEqual(ids({conds: [{f: 'plays', op: 'gt', v: 0}, {f: 'duration', op: 'lt', v: 4}]}), [3]);
});

/* ───────── l'aléatoire ───────── */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t2 = a; t2 = Math.imul(t2 ^ (t2 >>> 15), t2 | 1); t2 ^= t2 + Math.imul(t2 ^ (t2 >>> 7), t2 | 61); return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296; }; } // mulberry32
const MANY = [];
['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'].forEach((a, k) => { for (let i = 0; i < [8, 6, 5, 3][k]; i++) MANY.push({id: MANY.length + 1, title: `${a} ${i}`, artist: a, fav: i === 0 ? 1 : 0}); });
t('Aléatoire : toujours une permutation ; « sans le même artiste » n’en a aucun à la suite (quand c’est possible)', () => {
    for (let seed = 1; seed < 60; seed++) {
        const r = M.shuffle(MANY, 'artist', {rand: rng(seed)});
        assert.equal(r.length, MANY.length); assert.deepEqual([...r.map(x => x.id)].sort((a, b) => a - b), MANY.map(x => x.id));
        assert.equal(M.sameArtistRuns(r), 0, `graine ${seed}`);
    }
    // impossible (un seul artiste presque partout) : le moins possible
    const hard = [...Array(6)].map((_, i) => ({id: i + 1, artist: 'MAZAUD'})).concat([{id: 7, artist: 'DURAND'}]);
    assert.equal(M.sameArtistRuns(M.shuffle(hard, 'artist', {rand: rng(3)})), 4);
});
t('Aléatoire : vrai hasard (toutes les positions possibles), favoris d’abord, « mes ancêtres » seulement', () => {
    const firsts = new Set(); for (let s = 1; s < 200; s++) firsts.add(M.shuffle(MANY.slice(0, 5), 'true', {rand: rng(s)})[0].id);
    assert.equal(firsts.size, 5);
    let favFirst = 0; for (let s = 1; s < 200; s++) { const r = M.shuffle(MANY, 'fav', {rand: rng(s)}); if (r.slice(0, 4).some(x => x.fav)) favFirst++; }
    assert.ok(favFirst > 150, `favoris en tête : ${favFirst}/199`);
    const r = M.shuffle(MANY, 'ancestors', {rand: rng(5), linked: new Set([1, 2, 9, 15])});
    assert.deepEqual(r.map(x => x.id).sort((a, b) => a - b), [1, 2, 9, 15]); assert.equal(M.sameArtistRuns(r), 0);
});

/* ───────── paroles, exports, volume, radio ───────── */
t('Paroles LRC : repères multiples, décalage, centièmes, ligne en cours', () => {
    const r = M.parseLRC('[ti:Valse]\n[offset:500]\n[00:01.50][00:10.00]Tourne\n[00:05.250]Encore\nsans repère\n');
    assert.equal(r.synced, true); assert.equal(r.meta.ti, 'Valse');
    assert.deepEqual(r.lines.map(l => [l.t, l.text]), [[1, 'Tourne'], [4.75, 'Encore'], [9.5, 'Tourne']]);
    assert.equal(M.lineAt(r.lines, 0.5), -1); assert.equal(M.lineAt(r.lines, 5), 1); assert.equal(M.lineAt(r.lines, 99), 2);
    assert.equal(M.parseLRC('juste\ndu texte').synced, false);
});
t('Exporter M3U et XSPF puis relire : rien ne se perd', () => {
    const items = [{title: 'La Valse & moi', artist: 'LACOMBE', album: 'Bals', duration: 183, path: '/m/la valse.mp3'}, {title: 'Manquant', artist: 'DURAND', duration: 0, path: ''}];
    const a = M.parsePlaylist(M.exportM3U(items, 'Ma liste'), 'x.m3u8');
    assert.equal(a.name, 'Ma liste'); assert.equal(a.items[0].title, 'La Valse & moi'); assert.equal(a.items[0].path, '/m/la valse.mp3'); assert.equal(a.items[0].duration, 183);
    const b = M.parsePlaylist(M.exportXSPF(items, 'Ma <liste>'), 'x.xspf');
    assert.equal(b.name, 'Ma <liste>'); assert.equal(b.items[0].path, '/m/la valse.mp3'); assert.equal(b.items[1].title, 'Manquant');
    assert.equal(M.zipName(0, {title: 'A/B: c?', artist: 'X'}, 'mp3'), '01 X - A B c.mp3');
});
t('Volume égal : gain vers la cible, plafonné par la crête et à +12 dB', () => {
    assert.equal(M.normGain(-16, 0.5, -16), 1);
    assert.ok(Math.abs(M.normGain(-22, 0.3, -16) - 1.995) < 0.01);
    assert.ok(M.normGain(-30, 0.8, -16) <= 1.12);
    assert.ok(Math.abs(M.normGain(-10, 1, -16) - 0.501) < 0.01);
    assert.equal(M.normGain(-90, 1), 1);
});
t('Radio : la phrase, et une personne vivante ou confidentielle n’est jamais nommée (sauf si le propriétaire le veut)', () => {
    const persons = {1: {name: 'Jeanne MAZAUD', by: 1902, dy: 1980, status: 'deceased'}, 2: {name: 'Paul LACOMBE', by: 1990, status: 'living'}, 3: {name: 'Rose DURAND', by: 1950, status: 'unknown'}, 4: {name: 'Louis VALOMBRE', by: 1880, status: 'deceased', priv: true}, 5: {name: 'Marie DURAND', by: 1904, dy: 1990}};
    const valse = {title: 'La Valse', genre: 'Valse', year: 1924};
    assert.equal(M.radioSentence([{person_id: 1, reason: 'danced', year: 1925}], persons, valse, {nowYear: 2026}), 'Jeanne MAZAUD dansait sur cette valse en 1925.');
    assert.equal(M.radioSentence([{person_id: 2, reason: 'danced'}], persons, valse, {nowYear: 2026}), '');
    assert.equal(M.radioSentence([{person_id: 3, reason: 'favorite'}], persons, valse, {nowYear: 2026}), '', 'statut inconnu, né il y a moins de 100 ans');
    assert.equal(M.radioSentence([{person_id: 4, reason: 'played'}], persons, valse, {nowYear: 2026}), '', 'confidentielle');
    assert.equal(M.radioSentence([{person_id: 2, reason: 'played'}, {person_id: 1, reason: 'played'}], persons, valse, {nowYear: 2026}), 'Jeanne MAZAUD jouait cette valse.');
    assert.equal(M.radioSentence([{person_id: 1, reason: 'sung'}, {person_id: 5, reason: 'sung'}], persons, {title: 'X', genre: 'Chanson'}, {nowYear: 2026}), 'Jeanne MAZAUD et Marie DURAND chantaient cette chanson.');
    assert.match(M.radioSentence([{person_id: 2, reason: 'favorite'}], persons, valse, {nowYear: 2026, allowLiving: true}), /Paul LACOMBE/);
    assert.equal(M.radioSentence([{person_id: 1, reason: 'youth'}], persons, valse, {nowYear: 2026}), 'Jeanne MAZAUD avait 22 ans quand « La Valse » est sorti.');
});
t('L’année de ses 20 ans, le morceau du jour (le même toute la journée)', () => {
    const ts = [{id: 1, year: 1921, title: 'b'}, {id: 2, year: 1922, title: 'a'}, {id: 3, year: 1930}, {id: 4, year: 0}];
    assert.deepEqual(M.year20(ts, 1902).map(x => x.id), [1, 2]);
    const pairs = [1, 2, 3, 4, 5]; const d = new Date(2026, 11, 22, 8), e = new Date(2026, 11, 22, 23);
    assert.equal(M.ofTheDay(pairs, d), M.ofTheDay(pairs, e));
});

(async () => {
    for (const [name, fn] of tests) { n++; try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } }
    console.log(`\n${n - failed}/${n} réussis`);
    process.exit(failed ? 1 : 0);
})();
