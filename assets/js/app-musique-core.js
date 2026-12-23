/* LCNDA — 🎵 Ma musique : les calculs, sans écran (navigateur et Node, pour les essais). Maquette VALIDÉE : docs/design/lecteur-musique.html.
 *  - Étiquettes lues dans le fichier, SUR CET ORDINATEUR (petit lecteur écrit ici, aucune bibliothèque) : ID3v2.2/2.3/2.4 et ID3v1 (MP3,
 *    WAV), commentaires Vorbis (Ogg Vorbis, Opus, FLAC), atomes MP4 (M4A/AAC), FLAC (STREAMINFO, PICTURE), RIFF INFO (WAV) ; la pochette
 *    intégrée ; la durée (MP3 : en-tête Xing/VBRI ou débit constant ; FLAC ; Ogg : dernière page ; MP4 : mvhd ; WAV : bloc data).
 *    Le lecteur ne lit que des morceaux du fichier (readRange) : le début, et la fin ou l'atome moov au besoin.
 *  - Une étiquette « Latin-1 » qui est en fait de l'UTF-8 (fréquent) est relue en UTF-8.
 *  - Listes d'autres applications (fichiers ouverts) : M3U / M3U8, PLS, XSPF, la bibliothèque XML d'un ancien logiciel de musique
 *    (liste de propriétés XML), CSV (colonnes titre / artiste / album, en-têtes devinés, n'importe quel séparateur) ; encodages :
 *    UTF-8, UTF-16 (BOM), sinon Windows-1252. Le XML est lu sans entités ni DTD (une entité déclarée est refusée).
 *  - Retrouver les morceaux chez soi : titre + artiste normalisés (accents, « (Remastered) », « feat. »…), durée à ±N s ;
 *    ceux qu'on n'a pas restent « manquants » avec leur titre.
 *  - Listes automatiques (règles), aléatoire (vrai, sans le même artiste deux fois de suite, pondéré par les favoris, « mes ancêtres »),
 *    paroles .lrc synchronisées, export M3U / XSPF, volume égal (gain d'après la sonie LUFS), phrases de 📻 la radio de la famille
 *    (jamais une personne vivante ou confidentielle, sauf si le propriétaire l'a voulu), une étiquette ID3v2.3 à écrire (MP3).
 * API : window.LCNDA_MUSIQUE_CORE (navigateur) ; module.exports (Node). Essai : tests/test-musique-core.js */
(function (root, factory) {
    'use strict';
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) root.LCNDA_MUSIQUE_CORE = m;
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';
    const T = (s, v) => { const I = typeof window !== 'undefined' ? window.LCNDA_I18N : null; if (I) return I.t(s, v); return v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : String(s); };

    /* ═════════ octets et textes ═════════ */
    const u8 = b => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(0));
    const ascii = (b, o, n) => { let s = ''; for (let i = o; i < o + n && i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
    const be32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
    const le32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
    const be24 = (b, o) => (b[o] << 16) + (b[o + 1] << 8) + b[o + 2];
    const be16 = (b, o) => (b[o] << 8) + b[o + 1];
    const le16 = (b, o) => b[o] | (b[o + 1] << 8);
    const be64 = (b, o) => be32(b, o) * 4294967296 + be32(b, o + 4);
    const le64 = (b, o) => le32(b, o + 4) * 4294967296 + le32(b, o);
    const syncsafe = (b, o) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
    const dec = (enc, b) => { try { return new TextDecoder(enc).decode(b); } catch (_) { let s = ''; for (const c of b) s += String.fromCharCode(c); return s; } };
    function isUtf8(b) { try { new TextDecoder('utf-8', {fatal: true}).decode(b); return true; } catch (_) { return false; } }
    const hasHigh = b => { for (const c of b) if (c >= 0x80) return true; return false; };
    /** du « Latin-1 » : relu en UTF-8 s'il en a toutes les marques (un « Ã© » à l'écran devient « é ») */
    const latin = b => (hasHigh(b) && isUtf8(b) ? dec('utf-8', b) : dec('windows-1252', b));
    const clean = s => String(s ?? '').replace(/\u0000+$/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
    /** les octets d'un fichier texte → texte (BOM UTF-8 / UTF-16, UTF-8 valide, sinon Windows-1252) */
    function decodeText(input) {
        if (typeof input === 'string') return input.replace(/^\uFEFF/, '');
        const b = u8(input);
        if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return dec('utf-8', b.subarray(3));
        if (b[0] === 0xFF && b[1] === 0xFE) return dec('utf-16le', b.subarray(2));
        if (b[0] === 0xFE && b[1] === 0xFF) return dec('utf-16be', b.subarray(2));
        // UTF-16 sans BOM : un octet nul sur deux
        if (b.length >= 4 && b[1] === 0 && b[3] === 0 && b[0] && b[2]) return dec('utf-16le', b);
        if (b.length >= 4 && b[0] === 0 && b[2] === 0 && b[1] && b[3]) return dec('utf-16be', b);
        if (isUtf8(b)) return dec('utf-8', b);
        const kept = dec('utf-8', b); return kept.replace(/[\x00-\x7f\ufffd]+/g, '').length > kept.split('\ufffd').length - 1 ? kept : dec('windows-1252', b); // quelques octets abîmés dans un fichier UTF-8 (coupé au milieu d'un « é »…) : ses autres accents restent bons
    }
    function b64(bytes) {
        const b = u8(bytes); if (typeof Buffer !== 'undefined') return Buffer.from(b).toString('base64');
        let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s);
    }
    function unb64(s) { if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(String(s), 'base64')); const x = atob(String(s).replace(/\s+/g, '')); const o = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x.charCodeAt(i); return o; }

    /* ═════════ genres ID3v1 (les 80 de départ, puis ceux qui ont suivi) ═════════ */
    const GENRES = ['Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge', 'Hip-Hop', 'Jazz', 'Metal', 'New Age', 'Oldies', 'Other', 'Pop', 'R&B', 'Rap', 'Reggae', 'Rock', 'Techno', 'Industrial',
        'Alternative', 'Ska', 'Death Metal', 'Pranks', 'Soundtrack', 'Euro-Techno', 'Ambient', 'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance', 'Classical', 'Instrumental', 'Acid', 'House', 'Game', 'Sound Clip', 'Gospel', 'Noise',
        'Alternative Rock', 'Bass', 'Soul', 'Punk', 'Space', 'Meditative', 'Instrumental Pop', 'Instrumental Rock', 'Ethnic', 'Gothic', 'Darkwave', 'Techno-Industrial', 'Electronic', 'Pop-Folk', 'Eurodance', 'Dream', 'Southern Rock', 'Comedy', 'Cult', 'Gangsta',
        'Top 40', 'Christian Rap', 'Pop/Funk', 'Jungle', 'Native American', 'Cabaret', 'New Wave', 'Psychedelic', 'Rave', 'Showtunes', 'Trailer', 'Lo-Fi', 'Tribal', 'Acid Punk', 'Acid Jazz', 'Polka', 'Retro', 'Musical', 'Rock & Roll', 'Hard Rock',
        'Folk', 'Folk-Rock', 'National Folk', 'Swing', 'Fast Fusion', 'Bebop', 'Latin', 'Revival', 'Celtic', 'Bluegrass', 'Avantgarde', 'Gothic Rock', 'Progressive Rock', 'Psychedelic Rock', 'Symphonic Rock', 'Slow Rock', 'Big Band', 'Chorus', 'Easy Listening', 'Acoustic',
        'Humour', 'Speech', 'Chanson', 'Opera', 'Chamber Music', 'Sonata', 'Symphony', 'Booty Bass', 'Primus', 'Porn Groove', 'Satire', 'Slow Jam', 'Club', 'Tango', 'Samba', 'Folklore', 'Ballad', 'Power Ballad', 'Rhythmic Soul', 'Freestyle',
        'Duet', 'Punk Rock', 'Drum Solo', 'A capella', 'Euro-House', 'Dance Hall'];
    /** « (13) », « 13 », « (13)Pop », « Rock;Pop » → un nom de genre */
    function genreName(g) {
        const s = clean(g); if (!s) return '';
        const m = s.match(/^\((\d{1,3})\)(.*)$/); if (m) return clean(m[2]) || GENRES[Number(m[1])] || '';
        if (/^\d{1,3}$/.test(s)) return GENRES[Number(s)] || '';
        if (s === '(RX)') return 'Remix'; if (s === '(CR)') return 'Cover';
        return s.split(/\u0000/)[0];
    }
    const num = s => { const m = String(s ?? '').match(/\d+/); return m ? Number(m[0]) : 0; };
    const yearOf = s => { const m = String(s ?? '').match(/(1[0-9]{3}|20[0-9]{2})/); return m ? Number(m[1]) : 0; };

    /* ═════════ ID3v2 ═════════ */
    function id3Text(b) {
        if (!b.length) return '';
        const e = b[0], d = b.subarray(1);
        let s;
        if (e === 1) s = d[0] === 0xFE && d[1] === 0xFF ? dec('utf-16be', d.subarray(2)) : d[0] === 0xFF && d[1] === 0xFE ? dec('utf-16le', d.subarray(2)) : dec('utf-16le', d);
        else if (e === 2) s = dec('utf-16be', d);
        else if (e === 3) s = dec('utf-8', d);
        else s = latin(d);
        // v2.4 : plusieurs valeurs séparées par un nul → « ; »
        return clean(s.replace(/\u0000+$/g, '').split('\u0000').filter(Boolean).join(' ; '));
    }
    /** position de la fin d'un texte terminé par un nul (1 ou 2 octets selon l'encodage) */
    function nulEnd(b, o, enc) {
        if (enc === 1 || enc === 2) { for (let i = o; i + 1 < b.length; i += 2) if (b[i] === 0 && b[i + 1] === 0) return i; return b.length; }
        for (let i = o; i < b.length; i++) if (b[i] === 0) return i; return b.length;
    }
    function decEnc(enc, b) { const u = new Uint8Array(b.length + 1); u[0] = enc; u.set(b, 1); return id3Text(u); } // en entier : des paroles coupées ici seraient récrites coupées dans le fichier
    /** la taille d'un cadre v2.4 : 7 bits par octet, mais iTunes et d'autres y ont écrit un nombre simple, reconnu parce que lui seul mène au cadre suivant (ou à la fin) */
    function v4size(b, o) {
        const a = syncsafe(b, o + 4), n = be32(b, o + 4); if (a === n) return a;
        const ok = q => q === b.length || (q < b.length && (/^[A-Z][A-Z0-9]{3}$/.test(ascii(b, q, 4)) || !b.subarray(q, q + 10).some(x => x)));
        return !ok(o + 10 + a) && ok(o + 10 + n) ? n : a;
    }
    function unsync(b) { const o = []; for (let i = 0; i < b.length; i++) { o.push(b[i]); if (b[i] === 0xFF && b[i + 1] === 0) i++; } return Uint8Array.from(o); }
    const ID3MAP = {TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TALB: 'album', TAL: 'album', TPE2: 'albumArtist', TP2: 'albumArtist', TCON: 'genre', TCO: 'genre',
        TYER: 'year', TYE: 'year', TDRC: 'year', TDOR: 'year0', TORY: 'year0', TRCK: 'track', TRK: 'track', TPOS: 'disc', TPA: 'disc', TLEN: 'tlen', TLE: 'tlen', TCOM: 'composer', TCM: 'composer'};
    /** une étiquette ID3v2 qui commence à b[0] → {tags, size} (null si ce n'en est pas une) */
    function readId3v2(b) {
        if (b.length < 10 || ascii(b, 0, 3) !== 'ID3') return null;
        const ver = b[3], flags = b[5], size = syncsafe(b, 6), total = size + 10 + (flags & 0x10 ? 10 : 0);
        if (ver < 2 || ver > 4) return {tags: {}, size: total};
        let body = b.subarray(10, Math.min(b.length, 10 + size));
        if (flags & 0x80 && ver < 4) body = unsync(body);
        let o = 0;
        if (flags & 0x40 && ver >= 3) o += ver === 4 ? syncsafe(body, 0) : be32(body, 0) + 4;
        const t = {}, idLen = ver === 2 ? 3 : 4, hLen = ver === 2 ? 6 : 10;
        while (o + hLen <= body.length) {
            const id = ascii(body, o, idLen); if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
            const fs = ver === 2 ? be24(body, o + 3) : ver === 4 ? v4size(body, o) : be32(body, o + 4);
            const fflags = ver === 2 ? 0 : be16(body, o + 8);
            if (fs <= 0 || o + hLen + fs > body.length) break;
            let d = body.subarray(o + hLen, o + hLen + fs);
            if (ver === 4 && (fflags & 0x0002)) d = unsync(d);
            if (ver === 4 && (fflags & 0x0001)) d = d.subarray(4); // longueur des données ajoutée
            o += hLen + fs;
            if ((ver === 3 && (fflags & 0x00C0)) || (ver === 4 && (fflags & 0x000C))) continue; // compressé ou chiffré : ignoré
            const k = ID3MAP[id];
            if (k) { const v = id3Text(d); if (v && !t[k]) t[k] = v; continue; }
            if (id === 'APIC' || id === 'PIC') {
                if (t.picture && t.picture.type === 3) continue;
                const enc = d[0]; let p = 1, mime;
                if (id === 'PIC') { const f = ascii(d, 1, 3).toUpperCase(); mime = f === 'PNG' ? 'image/png' : 'image/jpeg'; p = 4; }
                else { const e = nulEnd(d, 1, 0); mime = ascii(d, 1, e - 1).toLowerCase() || 'image/jpeg'; p = e + 1; if (!mime.includes('/')) mime = 'image/' + (mime === 'png' ? 'png' : 'jpeg'); }
                const ptype = d[p]; p += 1; const de = nulEnd(d, p, enc); p = de + (enc === 1 || enc === 2 ? 2 : 1);
                const data = d.subarray(p); if (data.length > 16) t.picture = {mime: sniffImage(data) || mime, data, type: ptype};
                continue;
            }
            if ((id === 'USLT' || id === 'ULT') && !t.lyrics) { const enc = d[0]; const e = nulEnd(d, 4, enc); const skip = enc === 1 || enc === 2 ? 2 : 1; t.lyrics = clean(decEnc(enc, d.subarray(e + skip)).replace(/\r\n?/g, '\n')); continue; }
            if ((id === 'COMM' || id === 'COM') && !t.comment) { const enc = d[0]; const e = nulEnd(d, 4, enc); const skip = enc === 1 || enc === 2 ? 2 : 1; t.comment = clean(decEnc(enc, d.subarray(e + skip))); continue; }
        }
        return {tags: t, size: total};
    }
    function readId3v1(tail) {
        if (!tail || tail.length < 128) return null;
        const b = tail.subarray(tail.length - 128); if (ascii(b, 0, 3) !== 'TAG') return null;
        const s = (o, n) => clean(latin(b.subarray(o, o + n)).replace(/\u0000.*$/s, ''));
        const t = {title: s(3, 30), artist: s(33, 30), album: s(63, 30), year: s(93, 4), comment: s(97, 28)};
        if (b[125] === 0 && b[126]) t.track = String(b[126]);
        if (b[127] < GENRES.length) t.genre = GENRES[b[127]];
        return t;
    }
    function sniffImage(d) {
        if (d[0] === 0xFF && d[1] === 0xD8) return 'image/jpeg';
        if (d[0] === 0x89 && d[1] === 0x50 && d[2] === 0x4E && d[3] === 0x47) return 'image/png';
        if (ascii(d, 0, 4) === 'RIFF' && ascii(d, 8, 4) === 'WEBP') return 'image/webp';
        if (ascii(d, 0, 3) === 'GIF') return 'image/gif';
        return '';
    }

    /* ═════════ MP3 : la durée ═════════ */
    const BR = {1: {1: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448], 2: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384], 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]},
        2: {1: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], 3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}};
    const SR = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]};
    function mpegHeader(b, o) {
        if (b[o] !== 0xFF || (b[o + 1] & 0xE0) !== 0xE0) return null;
        const v = (b[o + 1] >> 3) & 3, l = (b[o + 1] >> 1) & 3, bi = b[o + 2] >> 4, si = (b[o + 2] >> 2) & 3, pad = (b[o + 2] >> 1) & 1, ch = b[o + 3] >> 6;
        if (v === 1 || l === 0 || bi === 0 || bi === 15 || si === 3) return null;
        const layer = 4 - l, ver = v === 3 ? 1 : 2, br = BR[ver][layer][bi] * 1000, sr = SR[v][si];
        const spf = layer === 1 ? 384 : layer === 3 && ver === 2 ? 576 : 1152;
        const len = layer === 1 ? Math.floor((12 * br / sr + pad) * 4) : Math.floor(spf / 8 * br / sr) + pad;
        return {ver, layer, br, sr, spf, len, mono: ch === 3, v};
    }
    function mp3Info(b, start, size) {
        let o = start, h = null;
        for (let n = 0; o + 4 < b.length && n < 65536; o++, n++) { h = mpegHeader(b, o); if (h && h.len > 0) { const h2 = o + h.len + 4 <= b.length ? mpegHeader(b, o + h.len) : h; if (h2) break; } h = null; }
        if (!h) return {};
        const side = h.ver === 1 ? (h.mono ? 17 : 32) : (h.mono ? 9 : 17), x = o + 4 + side, tag = ascii(b, x, 4);
        if (tag === 'Xing' || tag === 'Info') { const fl = be32(b, x + 4); if (fl & 1) { const frames = be32(b, x + 8); if (frames) return {duration: frames * h.spf / h.sr, sampleRate: h.sr, bitrate: h.br, vbr: tag === 'Xing'}; } }
        if (ascii(b, o + 36, 4) === 'VBRI') { const frames = be32(b, o + 36 + 14); if (frames) return {duration: frames * h.spf / h.sr, sampleRate: h.sr, bitrate: h.br, vbr: true}; }
        const audio = Math.max(0, (size || b.length) - o);
        return {duration: h.br ? audio * 8 / h.br : 0, sampleRate: h.sr, bitrate: h.br};
    }

    /* ═════════ commentaires Vorbis, bloc PICTURE (FLAC) ═════════ */
    const VMAP = {TITLE: 'title', ARTIST: 'artist', ALBUM: 'album', ALBUMARTIST: 'albumArtist', 'ALBUM ARTIST': 'albumArtist', GENRE: 'genre', DATE: 'year', YEAR: 'year', ORIGINALDATE: 'year0', TRACKNUMBER: 'track', TRACKTOTAL: 'trackTotal', DISCNUMBER: 'disc', LYRICS: 'lyrics', UNSYNCEDLYRICS: 'lyrics', COMMENT: 'comment', DESCRIPTION: 'comment', COMPOSER: 'composer'};
    function readVorbis(b, o = 0) {
        const t = {}; if (o + 8 > b.length) return t;
        const vl = le32(b, o); o += 4 + vl; if (o + 4 > b.length) return t;
        const n = Math.min(le32(b, o), 5000); o += 4;
        for (let i = 0; i < n && o + 4 <= b.length; i++) {
            const l = le32(b, o); o += 4; if (o + l > b.length) break;
            const s = dec('utf-8', b.subarray(o, o + l)); o += l;
            const eq = s.indexOf('='); if (eq < 1) continue;
            const key = s.slice(0, eq).toUpperCase(), v = s.slice(eq + 1);
            if (key === 'METADATA_BLOCK_PICTURE') { if (!t.picture) { try { const p = readFlacPicture(unb64(v)); if (p) t.picture = p; } catch (_) {} } continue; }
            const k = VMAP[key]; if (k && !t[k] && v.trim()) t[k] = clean(v);
        }
        return t;
    }
    function readFlacPicture(b) {
        let o = 0; const type = be32(b, o); o += 4; const ml = be32(b, o); o += 4; const mime = ascii(b, o, ml); o += ml;
        const dl = be32(b, o); o += 4 + dl; o += 16; const len = be32(b, o); o += 4;
        const data = b.subarray(o, o + len); if (data.length < 16) return null;
        return {mime: sniffImage(data) || mime || 'image/jpeg', data, type};
    }
    function readFlac(b, size) {
        const t = {}; let o = 4, last = false;
        while (!last && o + 4 <= b.length) {
            const h = b[o]; last = !!(h & 0x80); const type = h & 0x7f, len = be24(b, o + 1); o += 4;
            if (o + len > b.length) { if (type === 0 || type === 4 || (type === 6 && !t.picture && len <= 16777215)) return {tags: t, need: o + len}; break; }
            const d = b.subarray(o, o + len);
            if (type === 0 && len >= 18) {
                const sr = (d[10] << 12) | (d[11] << 4) | (d[12] >> 4), ch = ((d[12] >> 1) & 7) + 1;
                const total = (d[13] & 0x0f) * 4294967296 + be32(d, 14);
                t.sampleRate = sr; t.channels = ch; if (sr && total) t.duration = total / sr;
            } else if (type === 4) Object.assign(t, Object.fromEntries(Object.entries(readVorbis(d)).filter(([k]) => !(k in t))));
            else if (type === 6 && !t.picture) { const p = readFlacPicture(d); if (p) t.picture = p; }
            o += len;
        }
        return {tags: t};
    }

    /* ═════════ Ogg (Vorbis, Opus, FLAC dans Ogg) ═════════ */
    function oggPackets(b, max = 3) {
        const packets = []; let cur = [], o = 0, serial = null;
        while (o + 27 <= b.length && packets.length < max) {
            if (ascii(b, o, 4) !== 'OggS') { o++; continue; }
            const segs = b[o + 26], ser = le32(b, o + 14); if (o + 27 + segs > b.length) break;
            if (serial === null) serial = ser;
            let p = o + 27 + segs; const lace = b.subarray(o + 27, o + 27 + segs);
            if (ser !== serial) { o = p + lace.reduce((s, x) => s + x, 0); continue; }
            for (const l of lace) {
                if (p + l > b.length) return {packets, partial: true};
                cur.push(b.subarray(p, p + l)); p += l;
                if (l < 255) { const len = cur.reduce((s, x) => s + x.length, 0), out = new Uint8Array(len); let q = 0; for (const c of cur) { out.set(c, q); q += c.length; } packets.push(out); cur = []; if (packets.length >= max) break; }
            }
            o = p;
        }
        return {packets, partial: cur.length > 0};
    }
    function oggLastGranule(tail) {
        if (!tail) return null;
        for (let o = tail.length - 27; o >= 0; o--) if (tail[o] === 0x4F && ascii(tail, o, 4) === 'OggS' && tail[o + 4] === 0) { const g = le64(tail, o + 6); if (g > 0 && g < 2 ** 52) return g; }
        return null;
    }
    function readOgg(b, tail) {
        const {packets} = oggPackets(b, 3), t = {}; let rate = 0, preskip = 0, codec = '';
        const p0 = packets[0];
        if (!p0) return {tags: t, codec};
        if (ascii(p0, 1, 6) === 'vorbis') { codec = 'vorbis'; rate = le32(p0, 12); if (packets[1] && ascii(packets[1], 1, 6) === 'vorbis') Object.assign(t, readVorbis(packets[1], 7)); }
        else if (ascii(p0, 0, 8) === 'OpusHead') { codec = 'opus'; rate = 48000; preskip = le16(p0, 10); if (packets[1] && ascii(packets[1], 0, 8) === 'OpusTags') Object.assign(t, readVorbis(packets[1], 8)); }
        else if (ascii(p0, 1, 4) === 'FLAC') { codec = 'flac'; const f = readFlac(p0.subarray(9), 0).tags; Object.assign(t, f); rate = f.sampleRate || 0; if (packets[1]) Object.assign(t, Object.fromEntries(Object.entries(readVorbis(packets[1], 4)).filter(([k]) => !(k in t)))); }
        if (rate) t.sampleRate = rate;
        const g = oggLastGranule(tail); if (g && rate && !t.duration) t.duration = Math.max(0, (g - preskip) / rate);
        return {tags: t, codec};
    }

    /* ═════════ MP4 / M4A (atomes) ═════════ */
    const MP4MAP = {'©nam': 'title', '©ART': 'artist', '©alb': 'album', aART: 'albumArtist', '©gen': 'genre', '©day': 'year', '©lyr': 'lyrics', '©cmt': 'comment', '©wrt': 'composer'};
    const atomName = (b, o) => { let s = ''; for (let i = 0; i < 4; i++) s += b[o + i] === 0xA9 ? '©' : String.fromCharCode(b[o + i]); return s; };
    function atoms(b, start, end, fn) {
        let o = start;
        while (o + 8 <= end) {
            let size = be32(b, o), hdr = 8; const name = atomName(b, o + 4);
            if (size === 1) { size = be64(b, o + 8); hdr = 16; } else if (size === 0) size = end - o;
            if (size < hdr) break;
            if (fn(name, o, o + hdr, Math.min(end, o + size), size) === false) return;
            o += size;
        }
    }
    function readMoov(b, off, end) {
        const t = {};
        atoms(b, off, end, (n, s, ds, e) => {
            if (n === 'mvhd') { const v = b[ds]; const ts = v === 1 ? be32(b, ds + 20) : be32(b, ds + 12), du = v === 1 ? be64(b, ds + 24) : be32(b, ds + 16); if (ts) t.duration = du / ts; }
            if (n === 'udta') atoms(b, ds, e, (n2, s2, d2, e2) => {
                if (n2 !== 'meta') return;
                atoms(b, d2 + 4, e2, (n3, s3, d3, e3) => {
                    if (n3 !== 'ilst') return;
                    atoms(b, d3, e3, (key, s4, d4, e4) => {
                        atoms(b, d4, e4, (dn, s5, d5, e5) => {
                            if (dn !== 'data') return; const type = be32(b, d5) & 0xffffff, v = b.subarray(d5 + 8, e5);
                            if (MP4MAP[key] && !t[MP4MAP[key]]) t[MP4MAP[key]] = clean(dec('utf-8', v));
                            else if (key === 'trkn' && v.length >= 6) { t.track = String(be16(v, 2)); if (be16(v, 4)) t.trackTotal = String(be16(v, 4)); }
                            else if (key === 'disk' && v.length >= 4) t.disc = String(be16(v, 2));
                            else if (key === 'gnre' && v.length >= 2 && !t.genre) t.genre = GENRES[be16(v, 0) - 1] || '';
                            else if (key === 'covr' && !t.picture && v.length > 16) t.picture = {mime: sniffImage(v) || (type === 14 ? 'image/png' : 'image/jpeg'), data: v, type: 3};
                        });
                    });
                });
            });
        });
        return t;
    }

    /* ═════════ WAV (RIFF) ═════════ */
    function readWav(b, size) {
        const t = {}; let o = 12, fmt = null;
        while (o + 8 <= b.length) {
            const id = ascii(b, o, 4), len = le32(b, o + 4), d = o + 8;
            if (id === 'fmt ' && d + 16 <= b.length) { fmt = {ch: le16(b, d + 2), sr: le32(b, d + 4), byteRate: le32(b, d + 8)}; t.sampleRate = fmt.sr; t.channels = fmt.ch; }
            else if (id === 'data') { if (fmt && fmt.byteRate) t.duration = Math.min(len, Math.max(0, (size || b.length) - d)) / fmt.byteRate; if (d + len > b.length) return {tags: t, after: d + len + (len & 1)}; }
            else if (id === 'LIST' && ascii(b, d, 4) === 'INFO') {
                const W = {INAM: 'title', IART: 'artist', IPRD: 'album', IGNR: 'genre', ICRD: 'year', ITRK: 'track', IPRT: 'track', ICMT: 'comment'};
                let p = d + 4; const e = Math.min(b.length, d + len);
                while (p + 8 <= e) { const k = ascii(b, p, 4), l = le32(b, p + 4); const v = clean(latin(b.subarray(p + 8, Math.min(e, p + 8 + l))).replace(/\u0000.*$/s, '')); if (W[k] && v && !t[W[k]]) t[W[k]] = v; p += 8 + l + (l & 1); }
            } else if ((id === 'id3 ' || id === 'ID3 ') && d + len <= b.length) { const r = readId3v2(b.subarray(d, d + len)); if (r) for (const [k, v] of Object.entries(r.tags)) if (!t[k]) t[k] = v; }
            o = d + len + (len & 1);
        }
        return {tags: t};
    }

    /* ═════════ lire un fichier son (par morceaux) ═════════ */
    /** le format d'après les premiers octets : mp3, flac, ogg, mp4, wav (ou '') */
    function sniff(b) {
        b = u8(b);
        if (ascii(b, 0, 3) === 'ID3') { const r = syncsafe(b, 6) + 10; if (ascii(b, r, 4) === 'fLaC') return 'flac'; return 'mp3'; }
        if (ascii(b, 0, 4) === 'fLaC') return 'flac';
        if (ascii(b, 0, 4) === 'OggS') return 'ogg';
        if (ascii(b, 4, 4) === 'ftyp') return 'mp4';
        if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WAVE') return 'wav';
        if (mpegHeader(b, 0)) return 'mp3';
        return '';
    }
    const EXT = {mp3: 'mp3', flac: 'flac', ogg: 'ogg', mp4: 'm4a', wav: 'wav'};
    /** l'étiquette lue → les champs de l'app (texte propre, année, numéros) */
    function normalize(t, format) {
        const o = {format: format || '', title: clean(t.title), artist: clean(t.artist), album: clean(t.album), albumArtist: clean(t.albumArtist), genre: genreName(t.genre),
            year: yearOf(t.year) || yearOf(t.year0), track: num(t.track), disc: num(t.disc), duration: Number(t.duration) || (t.tlen ? num(t.tlen) / 1000 : 0),
            lyrics: clean(t.lyrics).slice(0, 60000), comment: clean(t.comment).slice(0, 500), composer: clean(t.composer)};
        if (o.duration > 0) o.duration = Math.round(o.duration * 1000) / 1000;
        if (t.sampleRate) o.sampleRate = Number(t.sampleRate) || 0;
        if (t.picture && t.picture.data && t.picture.data.length) o.picture = {mime: t.picture.mime || 'image/jpeg', data: t.picture.data};
        return o;
    }
    /**
     * readRange(start, end) → Promise<Uint8Array> (end exclu) ; size : la taille du fichier.
     * Lit le début (256 Ko), puis la fin (ID3v1, dernière page Ogg) ou l'atome moov d'un M4A rangé en fin de fichier.
     */
    async function readTags(readRange, size, {head = 262144} = {}) {
        const n = size ? Math.min(size, head) : head;
        let b = u8(await readRange(0, n));
        const fmt = sniff(b);
        const tailOf = async () => (size > b.length ? u8(await readRange(Math.max(0, size - 65536), size)) : b);
        if (fmt === 'mp3') {
            let id = readId3v2(b);
            if (id && id.size > b.length && size) { b = u8(await readRange(0, Math.min(size, id.size + 8192))); id = readId3v2(b); }
            const start = id ? id.size : 0, info = mp3Info(b, start, size), tags = {...(id ? id.tags : {})};
            if (!tags.title || !tags.artist) { const v1 = readId3v1(await tailOf()); if (v1) for (const [k, v] of Object.entries(v1)) if (v && !tags[k]) tags[k] = v; }
            if (!tags.duration && info.duration) tags.duration = info.duration;
            if (info.sampleRate) tags.sampleRate = info.sampleRate;
            return normalize(tags, 'mp3');
        }
        if (fmt === 'flac') {
            let off = 0; if (ascii(b, 0, 3) === 'ID3') off = syncsafe(b, 6) + 10;
            let r = readFlac(b.subarray(off), size);
            if (r.need && size && off + r.need > b.length) { b = u8(await readRange(0, Math.min(size, off + r.need + 1024))); r = readFlac(b.subarray(off), size); }
            return normalize(r.tags, 'flac');
        }
        if (fmt === 'ogg') {
            let {partial} = oggPackets(b, 3);
            if (partial && size > b.length) b = u8(await readRange(0, Math.min(size, 4 * 1048576)));
            const r = readOgg(b, await tailOf());
            return normalize(r.tags, r.codec === 'opus' ? 'opus' : 'ogg');
        }
        if (fmt === 'mp4') {
            let moov = null, mdatEnd = 0;
            atoms(b, 0, b.length, (name, s, ds, e, sz) => { if (name === 'moov') { moov = [s, s + sz]; return false; } mdatEnd = s + sz; });
            if (!moov && size && mdatEnd && mdatEnd < size) {
                const h = u8(await readRange(mdatEnd, Math.min(size, mdatEnd + 16)));
                let o = mdatEnd, hh = h;
                for (let i = 0; i < 64 && o + 8 <= size; i++) {
                    let sz = be32(hh, 0); if (sz === 1) sz = be64(hh, 8); const nm = atomName(hh, 4);
                    if (nm === 'moov') { moov = [o, o + sz]; break; }
                    if (sz < 8) break; o += sz; if (o + 8 > size) break; hh = u8(await readRange(o, Math.min(size, o + 16)));
                }
            }
            if (!moov) return normalize({}, 'm4a');
            let mb = b, base = 0;
            if (moov[1] > b.length) { if (moov[1] - moov[0] > 32 * 1048576) return normalize({}, 'm4a'); mb = u8(await readRange(moov[0], Math.min(size || moov[1], moov[1]))); base = moov[0]; }
            const s = moov[0] - base;
            return normalize(readMoov(mb, s + 8, Math.min(mb.length, moov[1] - base)), 'm4a');
        }
        if (fmt === 'wav') {
            let r = readWav(b, size);
            if (r.after && size > r.after) { const rest = u8(await readRange(r.after, Math.min(size, r.after + 1048576))); const both = new Uint8Array(12 + rest.length); both.set(b.subarray(0, 12)); both.set(rest, 12); const r2 = readWav(both, 0); r = {tags: {...r2.tags, ...r.tags}}; }
            return normalize(r.tags, 'wav');
        }
        return normalize({}, '');
    }
    /** pour Node et les essais : tout le fichier est là */
    const readTagsBuffer = (buf, o) => { const b = u8(buf); return readTags((s, e) => Promise.resolve(b.subarray(s, e)), b.length, o); };
    /** le titre et l'artiste devinés depuis un nom de fichier « 03 - Artiste - Titre.mp3 » */
    function fromFilename(name) {
        let s = String(name || '').split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').trim();
        const out = {title: s, artist: '', track: 0};
        const m = s.match(/^(\d{1,3})[\s.\-_)]+(.+)$/); if (m) { out.track = Number(m[1]); s = m[2]; out.title = s; }
        const p = s.split(/\s+[-–]\s+/); if (p.length >= 2) { out.artist = p[0].trim(); out.title = p.slice(1).join(' - ').trim(); }
        return out;
    }

    /* ═════════ une étiquette ID3v2.3 à écrire (MP3, « écrire dans le fichier ») ═════════ */
    function id3Frame(id, data) { const h = new Uint8Array(10 + data.length); for (let i = 0; i < 4; i++) h[i] = id.charCodeAt(i); h[4] = (data.length >>> 24) & 255; h[5] = (data.length >>> 16) & 255; h[6] = (data.length >>> 8) & 255; h[7] = data.length & 255; h.set(data, 10); return h; }
    function utf16(s) { const o = [0xFF, 0xFE]; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xFFFF) { const v = c - 0x10000; const hi = 0xD800 + (v >> 10), lo = 0xDC00 + (v & 0x3FF); o.push(hi & 255, hi >> 8, lo & 255, lo >> 8); } else o.push(c & 255, c >> 8); } return o; }
    /** {title, artist, album, albumArtist, genre, year, track, disc, lyrics, picture:{mime, data}} → les octets d'une étiquette ID3v2.3 (UTF-16 avec BOM), avec 1 Ko de marge */
    function buildId3(t, pad = 1024) {
        const frames = [];
        const txt = (id, v) => { if (v == null || v === '' || v === 0) return; frames.push(id3Frame(id, Uint8Array.from([1, ...utf16(v)]))); };
        txt('TIT2', t.title); txt('TPE1', t.artist); txt('TALB', t.album); txt('TPE2', t.albumArtist); txt('TCON', t.genre); txt('TYER', t.year ? String(t.year) : ''); txt('TRCK', t.track ? String(t.track) : ''); txt('TPOS', t.disc ? String(t.disc) : '');
        if (t.lyrics) frames.push(id3Frame('USLT', Uint8Array.from([1, 0x66, 0x72, 0x61, 0xFF, 0xFE, 0, 0, ...utf16(t.lyrics).slice(2)])));
        if (t.picture && t.picture.data && t.picture.data.length) { const m = [...String(t.picture.mime || 'image/jpeg')].map(c => c.charCodeAt(0) & 127); const pd = u8(t.picture.data); const f = new Uint8Array(1 + m.length + 1 + 1 + 1 + pd.length); f[0] = 0; f.set(m, 1); let p = 1 + m.length; f[p++] = 0; f[p++] = 3; f[p++] = 0; f.set(pd, p); frames.push(id3Frame('APIC', f)); }
        const body = frames.reduce((s, f) => s + f.length, 0) + pad, out = new Uint8Array(10 + body);
        out.set([0x49, 0x44, 0x33, 3, 0, 0, (body >> 21) & 127, (body >> 14) & 127, (body >> 7) & 127, body & 127]);
        let o = 10; for (const f of frames) { out.set(f, o); o += f.length; }
        return out;
    }

    /* ═════════ listes d'autres applications ═════════ */
    const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
    const unent = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m));
    /** un petit lecteur XML (balises, texte, CDATA) ; refuse <!ENTITY (pas d'entités, pas de DTD, rien de chargé) */
    function xmlTree(text) {
        const s = decodeText(text);
        if (/<!ENTITY/i.test(s)) throw new Error(T('Ce fichier déclare des entités XML : refusé par sécurité.'));
        const rootN = {name: '#root', kids: [], text: ''}, stack = [rootN];
        const rx = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>|<\/\s*([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"(?=[\s>]|\/>)|'[^']*'(?=[\s>]|\/>)|(?!(?:"[^"]*"|'[^']*')(?:[\s>]|\/>))[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g; // un attribut ne se lit que d'une façon : une balise coupée ne fige plus la lecture
        let m;
        while ((m = rx.exec(s))) {
            const top = stack[stack.length - 1];
            if (m[1] != null) top.text += m[1];
            else if (m[3]) { const nm = m[3].replace(/^.*:/, ''); for (let i = stack.length - 1; i > 0; i--) if (stack[i].name === nm) { stack.length = i; break; } }
            else if (m[4]) {
                const attrs = {}; String(m[5] || '').replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g, (x, k, v, a, b2, c) => { attrs[k.replace(/^.*:/, '')] = unent(a ?? b2 ?? c ?? ''); return ''; });
                const n = {name: m[4].replace(/^.*:/, ''), attrs, kids: [], text: ''}; top.kids.push(n); if (!m[6]) stack.push(n);
            } else if (m[7] != null) top.text += unent(m[7]);
        }
        return rootN;
    }
    const kid = (n, name) => (n ? n.kids.find(k => k.name === name) : null);
    const kidsOf = (n, name) => (n ? n.kids.filter(k => k.name === name) : []);
    const txt = n => (n ? clean(n.text) : '');
    const fileName = p => { let s = String(p || ''); try { if (/^file:/i.test(s)) s = decodeURIComponent(s.replace(/^file:\/\/(localhost)?/i, '')); } catch (_) {} return s; };
    const isUrl = p => /^[a-z][a-z0-9+.-]*:\/\//i.test(String(p || '')) && !/^file:/i.test(String(p || ''));
    function splitArtistTitle(s) { const p = String(s || '').split(/\s+[-–]\s+/); return p.length >= 2 ? {artist: p[0].trim(), title: p.slice(1).join(' - ').trim()} : {artist: '', title: String(s || '').trim()}; }
    function parseM3U(text, name) {
        const out = {format: 'm3u', name: '', items: []}; let inf = null, alb = '', art = '';
        for (const raw of decodeText(text).split(/\r\n|\n|\r/)) {
            const l = raw.trim(); if (!l) continue;
            if (/^#EXTINF:/i.test(l)) { const m = l.match(/^#EXTINF:\s*(-?[\d.]+)[^,]*,(.*)$/i); inf = m ? {duration: Math.max(0, Number(m[1]) || 0), ...splitArtistTitle(m[2])} : {}; continue; }
            if (/^#PLAYLIST:/i.test(l)) { out.name = l.slice(10).trim(); continue; }
            if (/^#EXTALB:/i.test(l)) { alb = l.slice(8).trim(); continue; }
            if (/^#EXTART:/i.test(l)) { art = l.slice(8).trim(); continue; }
            if (l[0] === '#') continue;
            const path = fileName(l), f = fromFilename(path);
            out.items.push({title: inf?.title || f.title, artist: inf?.artist || art || f.artist, album: alb, duration: inf?.duration || 0, path: isUrl(l) ? '' : path, url: isUrl(l)});
            inf = null; alb = '';
        }
        out.items = out.items.filter(x => !x.url || x.title);
        return out;
    }
    function parsePLS(text) {
        const kv = {}; let name = '';
        for (const raw of decodeText(text).split(/\r\n|\n|\r/)) { const m = raw.match(/^\s*([A-Za-z]+)(\d*)\s*=\s*(.*)$/); if (!m) continue; const k = m[1].toLowerCase(); if (!m[2]) { if (k === 'x-gnome-title' || k === 'playlistname') name = m[3].trim(); continue; } (kv[m[2]] = kv[m[2]] || {})[k] = m[3].trim(); }
        const items = Object.keys(kv).sort((a, b) => a - b).map(n => { const e = kv[n], path = fileName(e.file || ''), f = fromFilename(path), st = e.title ? splitArtistTitle(e.title) : f; return {title: st.title || f.title, artist: st.artist || f.artist, album: '', duration: Math.max(0, Number(e.length) || 0), path: isUrl(e.file) ? '' : path}; }).filter(x => x.title || x.path);
        return {format: 'pls', name, items};
    }
    function parseXSPF(text) {
        const r = xmlTree(text), pl = kid(r, 'playlist'); if (!pl) throw new Error(T('Ce n’est pas une liste XSPF lisible.'));
        const items = kidsOf(kid(pl, 'trackList'), 'track').map(tr => { const loc = fileName(txt(kid(tr, 'location'))), f = fromFilename(loc); return {title: txt(kid(tr, 'title')) || f.title, artist: txt(kid(tr, 'creator')) || f.artist, album: txt(kid(tr, 'album')), duration: (Number(txt(kid(tr, 'duration'))) || 0) / 1000, path: isUrl(loc) ? '' : loc}; });
        return {format: 'xspf', name: txt(kid(pl, 'title')), items};
    }
    function plistValue(n) {
        if (!n) return null;
        switch (n.name) {
            case 'dict': { const o = {}; for (let i = 0; i < n.kids.length - 1; i++) if (n.kids[i].name === 'key') { o[txt(n.kids[i])] = plistValue(n.kids[i + 1]); i++; } return o; }
            case 'array': return n.kids.map(plistValue);
            case 'integer': case 'real': return Number(txt(n));
            case 'true': return true; case 'false': return false;
            default: return txt(n);
        }
    }
    /** la bibliothèque XML d'un ancien logiciel de musique → plusieurs listes (les listes « système » sont laissées de côté) */
    function parsePlist(text) {
        const r = xmlTree(text), pl = kid(r, 'plist'); const top = plistValue(kid(pl, 'dict'));
        if (!top || typeof top !== 'object' || !top.Tracks) throw new Error(T('Ce n’est pas une bibliothèque XML lisible.'));
        const tracks = top.Tracks || {};
        const item = id => { const t = tracks[String(id)] || {}; const p = fileName(t.Location || ''); return {title: clean(t.Name) || fromFilename(p).title, artist: clean(t.Artist), album: clean(t.Album), duration: (Number(t['Total Time']) || 0) / 1000, year: Number(t.Year) || 0, genre: clean(t.Genre), path: isUrl(t.Location) ? '' : p}; };
        const lists = (Array.isArray(top.Playlists) ? top.Playlists : []).filter(p => p && !p.Master && !p['Distinguished Kind'] && !p.Folder && Array.isArray(p['Playlist Items']) && p.Visible !== false)
            .map(p => ({format: 'xml', name: clean(p.Name), items: p['Playlist Items'].map(x => item(x['Track ID'])).filter(x => x.title)}));
        return {format: 'xml', lists, all: Object.keys(tracks).map(item).filter(x => x.title)};
    }
    /** une ligne CSV avec ce séparateur (guillemets, guillemets doublés) */
    function csvRows(text, sep) {
        const rows = []; let row = [], cur = '', q = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
            if (c === '"' && cur === '') { q = true; continue; }
            if (c === sep) { row.push(cur); cur = ''; continue; }
            if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim())) rows.push(row); row = []; continue; }
            cur += c;
        }
        row.push(cur); if (row.some(x => x.trim())) rows.push(row);
        return rows.map(r => r.map(x => x.trim()));
    }
    function guessSep(text) {
        const lines = text.split(/\r\n|\n|\r/).filter(l => l.trim()).slice(0, 12);
        let best = ',', score = -1;
        for (const s of [',', ';', '\t', '|']) {
            const counts = lines.map(l => { let n = 0, q = false; for (const c of l) { if (c === '"') q = !q; else if (c === s && !q) n++; } return n; });
            if (!counts.length || !counts[0]) continue;
            const same = counts.filter(n => n === counts[0]).length, sc = same * 10 + counts[0];
            if (sc > score) { score = sc; best = s; }
        }
        return best;
    }
    const HEAD = {
        title: /^(title|titre|track ?name|song|song ?name|name|nom|morceau|nom du morceau|titel|t[ií]tulo|titolo|tytu[lł]|track)$/i,
        artist: /^(artist|artists|artiste|artistes|artist ?name\(?s?\)?|interpr[eè]te|performer|creator|k[uü]nstler|artista|wykonawca|band)$/i,
        album: /^(album|album ?name|album ?title|disque)$/i,
        duration: /^(duration|dur[ée]e|length|time|dauer|duraci[oó]n|durata|track ?duration|duration ?\(ms\)|track ?duration ?\(ms\)|czas)$/i,
        path: /^(path|chemin|file|fichier|location)$/i,
    };
    function parseCSV(text) {
        const s = decodeText(text), sep = guessSep(s), rows = csvRows(s, sep); if (!rows.length) return {format: 'csv', name: '', items: [], sep};
        const h = rows[0].map(x => x.replace(/^\uFEFF/, '').trim());
        const col = {}; h.forEach((x, i) => { for (const [k, rx] of Object.entries(HEAD)) if (col[k] == null && rx.test(x)) col[k] = i; });
        const hasHead = col.title != null || col.artist != null;
        const body = hasHead ? rows.slice(1) : rows;
        if (!hasHead) Object.assign(col, {title: 0, artist: rows[0].length > 1 ? 1 : null, album: rows[0].length > 2 ? 2 : null});
        const msCol = col.duration != null && /ms/i.test(h[col.duration] || '');
        const dur = v => { if (!v) return 0; if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(v)) return v.split(':').reduce((a, x) => a * 60 + Number(x), 0); const n = Number(String(v).replace(',', '.')) || 0; return msCol || n > 10000 ? n / 1000 : n; };
        const items = body.map(r => ({title: r[col.title] || '', artist: col.artist != null ? (r[col.artist] || '').split(/\s*[,;]\s*(?=\S)/)[0] : '', album: col.album != null ? r[col.album] || '' : '', duration: col.duration != null ? dur(r[col.duration]) : 0, path: col.path != null ? r[col.path] || '' : ''})).filter(x => x.title);
        return {format: 'csv', name: '', items, sep, header: hasHead};
    }
    /** un fichier de liste → {format, name, items} ; une bibliothèque XML → {format:'xml', lists:[…]} */
    function parsePlaylist(input, filename = '') {
        const ext = String(filename).toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || '';
        const s = decodeText(input), head = s.slice(0, 2000);
        if (ext === 'pls' || /^\s*\[playlist\]/i.test(head)) return parsePLS(s);
        if (ext === 'xspf' || /<playlist[\s>][\s\S]*xspf/i.test(head)) return parseXSPF(s);
        if (ext === 'xml' || /<plist[\s>]/i.test(head)) return parsePlist(s);
        if (ext === 'csv' || ext === 'tsv' || ext === 'txt' && !/^#EXTM3U/.test(head) && /[,;\t]/.test(head.split(/\n/)[0] || '')) return parseCSV(s);
        return parseM3U(s);
    }

    /* ═════════ retrouver ses morceaux ═════════ */
    function norm(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/\s*[([][^)\]]*(remaster|version|live|mono|stereo|edit|mix|bonus|demo|deluxe|feat|ft\.|radio)[^)\]]*[)\]]/g, ' ')
            .replace(/\s+-\s+(\d{4}\s+)?(remaster(ed)?|live|mono|stereo|radio edit|single version)( version)?( \d{4})?$/g, ' ')
            .replace(/\s(feat\.?|ft\.?|featuring)\s.*$/g, ' ').replace(/&/g, ' et ').replace(/\b(and|the|le|la|les|et|l)\b/g, ' ')
            .replace(/[^a-z0-9]+/g, ' ').trim();
    }
    const firstArtist = s => norm(String(s || '').split(/\s*(?:,|;|\/|&| feat\.? | ft\.? | et | and | x )\s*/i)[0]);
    const base = p => norm(String(p || '').split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, ''));
    /**
     * items : [{title, artist, album, duration, path}] ; tracks : [{id, title, artist, album, duration, path}] → items avec track_id (0 = manquant).
     * tol : écart permis sur la durée, en secondes (les deux durées connues).
     */
    function matchItems(items, tracks, {tol = 4} = {}) {
        const byTitle = new Map(), byFile = new Map();
        for (const t of tracks) { const k = norm(t.title); if (k) { if (!byTitle.has(k)) byTitle.set(k, []); byTitle.get(k).push(t); } const f = base(t.path); if (f) { if (!byFile.has(f)) byFile.set(f, []); byFile.get(f).push(t); } }
        const okDur = (a, b) => !(a > 0 && b > 0) || Math.abs(a - b) <= tol;
        return items.map(it => {
            let cands = (byTitle.get(norm(it.title)) || []);
            const fa = firstArtist(it.artist);
            if (fa) { const same = cands.filter(t => { const ta = norm(t.artist), tf = firstArtist(t.artist); return tf === fa || ta.includes(fa) || fa.includes(tf) && tf.length > 2; }); cands = same; }
            cands = cands.filter(t => okDur(Number(it.duration) || 0, Number(t.duration) || 0));
            if (!cands.length && it.path) cands = (byFile.get(base(it.path)) || []).filter(t => okDur(Number(it.duration) || 0, Number(t.duration) || 0));
            if (cands.length > 1 && it.album) { const na = norm(it.album), al = cands.filter(t => norm(t.album) === na); if (al.length) cands = al; }
            if (cands.length > 1 && it.duration > 0) cands = [...cands].sort((a, b) => Math.abs((a.duration || 0) - it.duration) - Math.abs((b.duration || 0) - it.duration));
            return {...it, track_id: cands[0] ? cands[0].id : 0};
        });
    }

    /* ═════════ listes automatiques ═════════ */
    const FIELDS = ['title', 'artist', 'album', 'genre', 'year', 'linked', 'person', 'fav', 'plays', 'never', 'added', 'family', 'duration', 'lastPlayed'];
    /** rules = {all: true, conds: [{f, op, v, v2}], order: 'random'|'added'|'plays'|'title'|'year'|'artist', limit} ; ctx = {links: Map(track_id → [{person_id, …}]), now: ms} */
    function ruleTest(t, c, ctx) {
        const s = v => norm(v), L = (ctx.links && ctx.links.get ? ctx.links.get(t.id) : ctx.links?.[t.id]) || [];
        const days = d => (d ? (ctx.now - Date.parse(String(d).replace(' ', 'T') + (String(d).includes('Z') ? '' : 'Z'))) / 864e5 : Infinity);
        switch (c.f) {
            case 'title': case 'artist': case 'album': case 'genre': {
                const a = s(c.f === 'artist' ? `${t.artist} ${t.album_artist || ''}` : t[c.f]), b = s(c.v);
                return c.op === 'is' ? a === b : c.op === 'not' ? !a.includes(b) : c.op === 'starts' ? a.startsWith(b) : a.includes(b);
            }
            case 'year': { const y = Number(t.year) || 0; if (!y) return false; const a = Number(c.v) || 0, b = Number(c.v2) || 0; return c.op === 'before' ? y < a : c.op === 'after' ? y > a : c.op === 'between' ? y >= Math.min(a, b) && y <= Math.max(a, b) : y === a; }
            case 'linked': return c.v === false || c.v === 'no' ? L.length === 0 : L.length > 0;
            case 'person': return L.some(l => Number(l.person_id) === Number(c.v));
            case 'fav': return !!t.fav === !(c.v === false || c.v === 'no');
            case 'never': return !Number(t.plays);
            case 'plays': { const n = Number(t.plays) || 0, a = Number(c.v) || 0; return c.op === 'lt' ? n < a : c.op === 'is' ? n === a : n > a; }
            case 'added': return days(t.added_at) <= (Number(c.v) || 30);
            case 'lastPlayed': return c.op === 'not' ? days(t.last_played) > (Number(c.v) || 30) : days(t.last_played) <= (Number(c.v) || 30);
            case 'family': return !!t.family === !(c.v === false || c.v === 'no');
            case 'duration': { const d = Number(t.duration) || 0, a = (Number(c.v) || 0) * 60; return c.op === 'lt' ? d < a : d > a; }
            default: return true;
        }
    }
    function smartList(tracks, rules, ctx = {}, rand = Math.random) {
        const r = rules && typeof rules === 'object' ? rules : {}, conds = (Array.isArray(r.conds) ? r.conds : []).filter(c => c && FIELDS.includes(c.f));
        const c2 = {now: Date.now(), ...ctx};
        let out = tracks.filter(t => !conds.length || (r.all === false ? conds.some(c => ruleTest(t, c, c2)) : conds.every(c => ruleTest(t, c, c2))));
        const by = {added: (a, b) => String(b.added_at).localeCompare(String(a.added_at)), plays: (a, b) => (b.plays || 0) - (a.plays || 0), title: (a, b) => String(a.title).localeCompare(String(b.title), 'fr'),
            year: (a, b) => (a.year || 9999) - (b.year || 9999), artist: (a, b) => String(a.artist).localeCompare(String(b.artist), 'fr') || String(a.album).localeCompare(String(b.album), 'fr') || (a.disc || 0) - (b.disc || 0) || (a.track || 0) - (b.track || 0)};
        if (r.order === 'random') out = shuffle(out, 'true', {rand}); else if (by[r.order]) out = [...out].sort(by[r.order]);
        const lim = Math.max(0, Math.min(5000, Number(r.limit) || 0)); return lim ? out.slice(0, lim) : out;
    }

    /* ═════════ l'aléatoire ═════════ */
    const artistKey = t => norm(t.artist || t.album_artist || '') || `#${t.id}`;
    /**
     * mode : 'true' (vrai hasard), 'artist' (jamais le même artiste deux fois de suite, quand c'est possible), 'fav' (les ⭐ plus souvent en tête),
     * 'ancestors' (seulement les morceaux liés à une personne, sans le même artiste de suite). opts : {rand, linked: Set(track_id)}
     */
    function shuffle(tracks, mode = 'true', {rand = Math.random, linked = null} = {}) {
        let a = [...tracks];
        if (mode === 'ancestors') { a = a.filter(t => linked && linked.has(t.id)); mode = 'artist'; }
        if (mode === 'fav') { const w = t => (t.fav ? 4 : 1) + Math.min(2, (Number(t.rating) || 0) / 2); return a.map(t => [Math.pow(Math.max(1e-12, rand()), 1 / w(t)), t]).sort((x, y) => y[0] - x[0]).map(x => x[1]); }
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        if (mode !== 'artist') return a;
        const groups = new Map(); for (const t of a) { const k = artistKey(t); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
        const out = []; let prev = null, left = a.length;
        while (left) {
            const keys = [...groups.keys()].filter(k => groups.get(k).length);
            let maxK = keys[0]; for (const k of keys) if (groups.get(k).length > groups.get(maxK).length) maxK = k;
            let pick;
            if (groups.get(maxK).length > (left + 1) / 2 - (maxK === prev ? 0 : 0.5) && maxK !== prev) pick = maxK;
            else { const ok = keys.filter(k => k !== prev); if (!ok.length) pick = keys[0]; else { let tot = ok.reduce((s, k) => s + groups.get(k).length, 0), r = rand() * tot; pick = ok[ok.length - 1]; for (const k of ok) { r -= groups.get(k).length; if (r < 0) { pick = k; break; } } } }
            out.push(groups.get(pick).shift()); prev = pick; left--;
        }
        return out;
    }
    /** combien de fois le même artiste se suit (0 = parfait) */
    const sameArtistRuns = l => l.reduce((n, t, i) => n + (i && artistKey(t) === artistKey(l[i - 1]) ? 1 : 0), 0);

    /* ═════════ paroles .lrc ═════════ */
    function parseLRC(text) {
        const s = decodeText(text); let off = 0; const lines = [], meta = {};
        for (const raw of s.split(/\r\n|\n|\r/)) {
            const mo = raw.match(/^\s*\[(ar|ti|al|by|offset|length|au|re|ve):([^\]]*)\]\s*$/i); if (mo) { if (mo[1].toLowerCase() === 'offset') off = Number(mo[2]) || 0; else meta[mo[1].toLowerCase()] = mo[2].trim(); continue; }
            const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)]; if (!stamps.length) continue;
            const textPart = raw.replace(/\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/g, '').replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim();
            for (const m of stamps) { const frac = m[3] ? Number(m[3]) / Math.pow(10, m[3].length) : 0; lines.push({t: Number(m[1]) * 60 + Number(m[2]) + frac, text: textPart}); }
        }
        lines.sort((a, b) => a.t - b.t); lines.forEach(l => { l.t = Math.max(0, Math.round((l.t - off / 1000) * 1000) / 1000); });
        return lines.length ? {synced: true, lines, meta} : {synced: false, lines: s.split(/\r\n|\n|\r/).map(x => ({t: -1, text: x})), meta};
    }
    function lineAt(lines, t) { let i = -1; for (let k = 0; k < lines.length; k++) { if (lines[k].t <= t) i = k; else break; } return i; }

    /* ═════════ exporter ═════════ */
    const xesc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const fileUri = p => (/^\//.test(p) ? 'file://' + encodeURI(p) : /^[A-Za-z]:[\\/]/.test(p) ? 'file:///' + encodeURI(p.replace(/\\/g, '/')) : encodeURI(p));
    /** items : [{title, artist, album, duration, path}] → texte M3U (UTF-8, extension .m3u8) */
    function exportM3U(items, name = '') {
        const out = ['#EXTM3U']; if (name) out.push(`#PLAYLIST:${name}`);
        for (const it of items) { out.push(`#EXTINF:${Math.round(Number(it.duration) || -1)},${it.artist ? `${it.artist} - ` : ''}${it.title || ''}`); out.push(it.path || `${it.artist ? `${it.artist} - ` : ''}${it.title || 'piste'}`); }
        return out.join('\n') + '\n';
    }
    function exportXSPF(items, name = '') {
        return `<?xml version="1.0" encoding="UTF-8"?>\n<playlist version="1" xmlns="http://xspf.org/ns/0/">\n${name ? `  <title>${xesc(name)}</title>\n` : ''}  <trackList>\n${items.map(it => `    <track>${it.path ? `<location>${xesc(fileUri(it.path))}</location>` : ''}<title>${xesc(it.title)}</title>${it.artist ? `<creator>${xesc(it.artist)}</creator>` : ''}${it.album ? `<album>${xesc(it.album)}</album>` : ''}${it.duration ? `<duration>${Math.round(it.duration * 1000)}</duration>` : ''}</track>`).join('\n')}\n  </trackList>\n</playlist>\n`;
    }
    /** un nom de fichier sûr pour la clé : « 01 Artiste - Titre.mp3 » */
    function zipName(i, it, ext) { const s = `${String(i + 1).padStart(2, '0')} ${it.artist ? `${it.artist} - ` : ''}${it.title || 'piste'}`.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); return `${s}.${ext || 'mp3'}`; }

    /* ═════════ volume égal ═════════ */
    /** le gain (linéaire) qui amène la sonie mesurée à la cible, sans dépasser −1 dB de crête ni +12 dB */
    function normGain(lufs, peak, target = -16) {
        if (!isFinite(lufs) || lufs == null || lufs <= -70) return 1;
        let db = target - lufs; db = Math.max(-24, Math.min(12, db));
        let g = Math.pow(10, db / 20); if (peak > 0 && g * peak > 0.891) g = Math.max(Math.min(1, g), 0.891 / peak);
        return Math.round(g * 1000) / 1000;
    }

    /* ═════════ les raisons d'un lien, la radio de la famille ═════════ */
    const REASONS = [['favorite', '⭐', 'sa musique préférée'], ['wedding', '💍', 'chantée à son mariage'], ['played', '🎻', 'jouée par lui ou elle'], ['sung', '🎤', 'chantée par lui ou elle'],
        ['danced', '💃', 'il ou elle dansait dessus'], ['country', '🗺️', 'de son pays'], ['youth', '🌱', 'de sa jeunesse'], ['other', '📝', 'autre raison']];
    const reasonLabel = k => (REASONS.find(r => r[0] === k) || REASONS[REASONS.length - 1]);
    /** « probablement vivant » comme l'app : vivant, ou statut inconnu sans décès et né il y a moins de 100 ans (ou sans naissance connue) */
    function hiddenPerson(p, nowYear = new Date().getFullYear()) {
        if (!p) return true;
        if (p.priv) return true;
        if (p.living === true || p.status === 'living') return true;
        if (p.status === 'deceased' || p.dy) return false;
        return !(p.by && p.by <= nowYear - 100);
    }
    const NOUN = [[/valse|waltz/i, 'cette valse'], [/tango/i, 'ce tango'], [/java/i, 'cette java'], [/polka/i, 'cette polka'], [/marche|march/i, 'cette marche'], [/chanson|song/i, 'cette chanson'], [/jazz|swing/i, 'cet air de swing']];
    const nounOf = t => { const s = `${t?.genre || ''} ${t?.title || ''}`; for (const [rx, n] of NOUN) if (rx.test(s)) return T(n); return T('ce morceau'); };
    const joinNames = names => (names.length <= 1 ? names[0] || '' : T('{a} et {b}', {a: names.slice(0, -1).join(', '), b: names[names.length - 1]}));
    /**
     * Une phrase dite entre deux morceaux : « Jeanne MAZAUD dansait sur cette valse en 1925. »
     * links : [{person_id, reason, note, year}] ; persons : {id: {name, by, dy, living, priv, status}} ; track ; opts : {allowLiving}
     * Rend '' si personne n'est montrable (une personne vivante ou confidentielle n'est jamais nommée, sauf allowLiving).
     */
    function radioSentence(links, persons, track, {allowLiving = false, nowYear = new Date().getFullYear()} = {}) {
        const ok = (links || []).filter(l => { const p = persons[l.person_id]; return p && p.name && (allowLiving || !hiddenPerson(p, nowYear)); });
        if (!ok.length) return '';
        const reason = ok[0].reason || 'other', same = ok.filter(l => (l.reason || 'other') === reason);
        const names = joinNames(same.map(l => persons[l.person_id].name)), many = same.length > 1;
        const yr = Number(same[0].year) || yearOf(same[0].note) || 0, noun = nounOf(track), title = track?.title || '';
        const p0 = persons[same[0].person_id] || {};
        const v = {name: names, y: String(yr), noun, title, age: String(p0.by && track?.year ? track.year - p0.by : '')};
        switch (reason) {
            case 'favorite': return T(many ? '« {title} » : la musique préférée de {name}.' : '« {title} » : la musique préférée de {name}.', v);
            case 'wedding': return yr ? T('{name} : {noun} a été chantée à leur mariage, en {y}.', v) : T('{name} : {noun} a été chantée à leur mariage.', v);
            case 'played': return yr ? T(many ? '{name} jouaient {noun} en {y}.' : '{name} jouait {noun} en {y}.', v) : T(many ? '{name} jouaient {noun}.' : '{name} jouait {noun}.', v);
            case 'sung': return yr ? T(many ? '{name} chantaient {noun} en {y}.' : '{name} chantait {noun} en {y}.', v) : T(many ? '{name} chantaient {noun}.' : '{name} chantait {noun}.', v);
            case 'danced': return yr ? T(many ? '{name} dansaient sur {noun} en {y}.' : '{name} dansait sur {noun} en {y}.', v) : T(many ? '{name} dansaient sur {noun}.' : '{name} dansait sur {noun}.', v);
            case 'country': return T('{noun} vient du pays de {name}.', {...v, noun: v.noun[0].toUpperCase() + v.noun.slice(1)});
            case 'youth': return p0.by && track?.year && track.year > p0.by ? T('{name} avait {age} ans quand « {title} » est sorti.', v) : T('Un air de la jeunesse de {name}.', v);
            default: return same[0].note ? T('Pour {name} : {note}', {...v, note: String(same[0].note).slice(0, 200)}) : T('Un morceau lié à {name}.', v);
        }
    }
    /** les morceaux de « l'année de ses 20 ans » (±win ans) */
    const year20 = (tracks, by, win = 1) => (by ? tracks.filter(t => t.year && Math.abs(t.year - (by + 20)) <= win).sort((a, b) => a.year - b.year || String(a.title).localeCompare(String(b.title), 'fr')) : []);
    /** le morceau de l'ancêtre du jour : toujours le même toute la journée */
    function ofTheDay(pairs, day = new Date()) {
        if (!pairs.length) return null; const k = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`; let h = 2166136261; for (const c of k) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
        return pairs[h % pairs.length];
    }

    /* ═════════ l'égaliseur ═════════ */
    const EQ_FREQ = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    const EQ_PRESETS = {flat: ['Plat', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], voice: ['Voix', [-4, -3, -1, 1, 3, 4, 4, 2, 0, -2]], old: ['Vieux disques', [-6, -4, -1, 1, 2, 3, 2, 0, -4, -8]],
        bass: ['Plus de graves', [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]], treble: ['Plus d’aigus', [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]], classical: ['Classique', [3, 2, 1, 0, 0, 0, -1, 1, 2, 3]],
        accordion: ['Bal musette', [2, 1, 0, 1, 3, 3, 2, 1, 0, 0]], night: ['Le soir (doux)', [2, 1, 0, 0, -1, -2, -3, -4, -5, -6]]};

    const fmtTime = s => { s = Math.max(0, Math.floor(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
    const AUDIO_EXT = ['mp3', 'flac', 'ogg', 'oga', 'opus', 'm4a', 'mp4', 'aac', 'wav'];

    return {u8, decodeText, isUtf8, latin, b64, unb64, GENRES, genreName, sniff, sniffImage, EXT, readId3v2, readId3v1, readFlac, readOgg, readMoov, readWav, mp3Info, readTags, readTagsBuffer, fromFilename, buildId3,
        xmlTree, parseM3U, parsePLS, parseXSPF, parsePlist, parseCSV, csvRows, guessSep, parsePlaylist, norm, matchItems, FIELDS, smartList, ruleTest, shuffle, sameArtistRuns, artistKey,
        parseLRC, lineAt, exportM3U, exportXSPF, zipName, normGain, REASONS, reasonLabel, hiddenPerson, radioSentence, nounOf, year20, ofTheDay, EQ_FREQ, EQ_PRESETS, fmtTime, AUDIO_EXT};
});
