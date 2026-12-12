/* LCNDA — 🏷 Écrire les informations DANS le fichier photo (EXIF, XMP, IPTC) : date de prise, lieu (GPS), personnes, légende, droits.
 * Écriture binaire maison, sans bibliothèque, sans toucher aux pixels :
 *   - JPEG : le bloc EXIF (APP1) est relu entrée par entrée puis réécrit (les autres informations de l'appareil sont gardées,
 *     la vignette aussi si elle tient), le paquet XMP (APP1) est complété (les propriétés qu'on écrit remplacées, le reste gardé),
 *     l'IPTC (APP13, Photoshop 3.0) mis à jour (les autres ressources 8BIM gardées, l'empreinte 0x0425 retirée car périmée) ;
 *   - PNG : morceaux eXIf (EXIF) et iTXt « XML:com.adobe.xmp » (XMP), avant les données de l'image (CRC recalculé) ;
 *   - les autres formats (WebP, GIF, AVIF, TIFF…) : rien n'est écrit, la raison est rendue (« pas pour ce format »).
 * Si quoi que ce soit est mal formé, le fichier n'est pas touché (erreur claire) : on ne casse jamais une photo.
 * Décaler les dates d'un appareil mal réglé (Traitements par lot) : DateTime, DateTimeOriginal, DateTimeDigitized (+ XMP, IPTC).
 * Aussi require() dans Node pour les essais (tests/test-outils-pdf.js). Relecture : LCNDA_PHOTOMETA.readEmbedded (app-photos-meta.js).
 */
(function (root, factory) {
    const S = (root && root.LCNDA_SHEET) || (typeof require === 'function' ? (() => { try { return require('./app-tableur-engine.js'); } catch (_) { return null; } })() : null);
    const M = factory(() => (root && root.LCNDA_SHEET) || S);
    if (typeof module === 'object' && module.exports) module.exports = M;
    if (root) root.LCNDA_METAW = M;
})(typeof window !== 'undefined' ? window : null, function (sheet) {
    'use strict';
    const enc = new TextEncoder();
    const u8of = b => (b instanceof Uint8Array ? b : new Uint8Array(b));
    const ascii = (u, a, n) => { let s = ''; for (let i = 0; i < n && a + i < u.length; i++) s += String.fromCharCode(u[a + i]); return s; };
    const concat = parts => { const n = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
    const fail = (m, v) => { const e = new Error(v ? m.replace(/\{(\w+)\}/g, (x, k) => (k in v ? v[k] : x)) : m); e.metaw = true; e.key = m; e.vars = v; throw e; }; // e.key + e.vars : pour i18n()

    /** le format d'après les premiers octets */
    function formatOf(u8) {
        const u = u8of(u8);
        if (u[0] === 0xff && u[1] === 0xd8) return 'jpg';
        if (u[0] === 0x89 && ascii(u, 1, 3) === 'PNG') return 'png';
        if (ascii(u, 0, 4) === 'RIFF' && ascii(u, 8, 4) === 'WEBP') return 'webp';
        if (ascii(u, 0, 3) === 'GIF') return 'gif';
        if (ascii(u, 4, 4) === 'ftyp') return /avif|avis/.test(ascii(u, 8, 4)) ? 'avif' : 'heic';
        if ((u[0] === 0x49 && u[1] === 0x49) || (u[0] === 0x4d && u[1] === 0x4d)) return 'tiff';
        return '';
    }
    const WRITABLE = ['jpg', 'png'];

    /* ═════════ CRC32 (PNG) ═════════ */
    let CRC = null;
    function crc32(u) { if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

    /* ═════════ TIFF (le cœur de l'EXIF) ═════════ */
    const TSIZE = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8};
    const PTR = {exif: 0x8769, gps: 0x8825, interop: 0xa005};
    const DROP = [0x0111, 0x0117, 0x014a, 0x0201, 0x0202, 0x8769, 0x8825, 0xa005]; // décalages qu'on recalcule (ou qu'on ne sait pas déplacer)
    /** lit un TIFF (le contenu d'un bloc EXIF) → arbre {le, ifd0, exif, gps, interop, ifd1, thumb} ; null si illisible */
    function parseTiff(t) {
        t = u8of(t); if (t.length < 8) return null;
        const le = t[0] === 0x49 && t[1] === 0x49; if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
        const dv = new DataView(t.buffer, t.byteOffset, t.byteLength), u16 = o => dv.getUint16(o, le), u32 = o => dv.getUint32(o, le);
        if (u16(2) !== 42) return null;
        const seen = new Set();
        const ifd = off => {
            const m = new Map(); if (!off || off + 2 > t.length || seen.has(off)) return {m, next: 0}; seen.add(off);
            const n = u16(off); if (n > 1000 || off + 2 + n * 12 + 4 > t.length) return {m, next: 0, bad: true};
            for (let i = 0; i < n; i++) {
                const e = off + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4), sz = (TSIZE[type] || 0) * cnt;
                if (!TSIZE[type] || sz > 4 * 1048576) continue;
                const at = sz <= 4 ? e + 8 : u32(e + 8); if (at + sz > t.length) continue;
                m.set(tag, {type, cnt, data: t.slice(at, at + sz)});
            }
            return {m, next: u32(off + 2 + n * 12)};
        };
        const ptr = (m, tag) => { const x = m.get(tag); if (!x || x.data.length < 4) return 0; return new DataView(x.data.buffer).getUint32(0, le); };
        const i0 = ifd(u32(4)); if (i0.bad) return null;
        const tree = {le, ifd0: i0.m, exif: new Map(), gps: new Map(), interop: new Map(), ifd1: new Map(), thumb: null};
        if (i0.m.has(PTR.exif)) tree.exif = ifd(ptr(i0.m, PTR.exif)).m;
        if (i0.m.has(PTR.gps)) tree.gps = ifd(ptr(i0.m, PTR.gps)).m;
        if (tree.exif.has(PTR.interop)) tree.interop = ifd(ptr(tree.exif, PTR.interop)).m;
        if (i0.next) {
            const i1 = ifd(i0.next).m, off = ptr(i1, 0x0201), len = ptr(i1, 0x0202);
            if (off && len && off + len <= t.length) { tree.thumb = t.slice(off, off + len); tree.ifd1 = i1; }
        }
        for (const m of [tree.ifd0, tree.exif, tree.ifd1]) DROP.forEach(k => m.delete(k));
        return tree;
    }
    const emptyTree = () => ({le: true, ifd0: new Map(), exif: new Map(), gps: new Map(), interop: new Map(), ifd1: new Map(), thumb: null});
    /** l'arbre → un TIFF (même ordre des octets qu'au départ) */
    function buildTiff(tree, {thumb = true} = {}) {
        const le = tree.le, hasT = thumb && tree.thumb && tree.thumb.length && tree.ifd1.size;
        const sorted = m => [...m.entries()].sort((a, b) => a[0] - b[0]);
        const ext = (list, extra) => sorted(new Map([...list, ...extra]));
        const ifdSize = ents => 2 + ents.length * 12 + 4 + ents.reduce((s, [, v]) => s + (v.data.length > 4 ? v.data.length + (v.data.length & 1) : 0), 0);
        const long = v => { const d = new Uint8Array(4); new DataView(d.buffer).setUint32(0, v >>> 0, le); return {type: 4, cnt: 1, data: d}; };
        const ph = long(0);
        const exifE = tree.exif.size || tree.interop.size ? ext(tree.exif, tree.interop.size ? [[PTR.interop, ph]] : []) : [];
        const interE = tree.interop.size ? sorted(tree.interop) : [];
        const gpsE = tree.gps.size ? sorted(tree.gps) : [];
        const i0E = ext(tree.ifd0, [...(exifE.length ? [[PTR.exif, ph]] : []), ...(gpsE.length ? [[PTR.gps, ph]] : [])]);
        const i1E = hasT ? ext(tree.ifd1, [[0x0201, ph], [0x0202, ph]]) : [];
        let o = 8; const at = {};
        at.i0 = o; o += ifdSize(i0E);
        if (exifE.length) { at.exif = o; o += ifdSize(exifE); }
        if (interE.length) { at.inter = o; o += ifdSize(interE); }
        if (gpsE.length) { at.gps = o; o += ifdSize(gpsE); }
        if (hasT) { at.i1 = o; o += ifdSize(i1E); at.th = o; o += tree.thumb.length; }
        const fix = (ents, tag, v) => { const k = ents.findIndex(x => x[0] === tag); if (k >= 0) ents[k] = [tag, long(v)]; };
        fix(i0E, PTR.exif, at.exif || 0); fix(i0E, PTR.gps, at.gps || 0); fix(exifE, PTR.interop, at.inter || 0);
        if (hasT) { fix(i1E, 0x0201, at.th); fix(i1E, 0x0202, tree.thumb.length); }
        const out = new Uint8Array(o), dv = new DataView(out.buffer);
        out[0] = out[1] = le ? 0x49 : 0x4d; dv.setUint16(2, 42, le); dv.setUint32(4, 8, le);
        const write = (ents, start, next) => {
            dv.setUint16(start, ents.length, le); let data = start + 2 + ents.length * 12 + 4;
            ents.forEach(([tag, v], i) => {
                const e = start + 2 + i * 12; dv.setUint16(e, tag, le); dv.setUint16(e + 2, v.type, le); dv.setUint32(e + 4, v.cnt, le);
                if (v.data.length <= 4) out.set(v.data, e + 8); else { dv.setUint32(e + 8, data, le); out.set(v.data, data); data += v.data.length + (v.data.length & 1); }
            });
            dv.setUint32(start + 2 + ents.length * 12, next, le);
        };
        write(i0E, at.i0, hasT ? at.i1 : 0);
        if (exifE.length) write(exifE, at.exif, 0);
        if (interE.length) write(interE, at.inter, 0);
        if (gpsE.length) write(gpsE, at.gps, 0);
        if (hasT) { write(i1E, at.i1, 0); out.set(tree.thumb, at.th); }
        return out;
    }
    /* valeurs */
    const vAscii = s => { const b = enc.encode(String(s)); const d = new Uint8Array(b.length + 1); d.set(b); return {type: 2, cnt: d.length, data: d}; };
    const vUcs2 = s => { const str = String(s) + '\0', d = new Uint8Array(str.length * 2); for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); d[i * 2] = c & 255; d[i * 2 + 1] = c >> 8; } return {type: 1, cnt: d.length, data: d}; };
    const vRat = (le, list) => { const d = new Uint8Array(list.length * 8), dv = new DataView(d.buffer); list.forEach(([a, b], i) => { dv.setUint32(i * 8, a >>> 0, le); dv.setUint32(i * 8 + 4, b >>> 0, le); }); return {type: 5, cnt: list.length, data: d}; };
    const vShort = (le, v) => { const d = new Uint8Array(2); new DataView(d.buffer).setUint16(0, v, le); return {type: 3, cnt: 1, data: d}; };
    const getAscii = v => { if (!v || v.type !== 2) return ''; let n = v.data.length; while (n && !v.data[n - 1]) n--; try { return new TextDecoder('utf-8', {fatal: true}).decode(v.data.subarray(0, n)); } catch (_) { return ascii(v.data, 0, n); } };
    const getRat = (le, v, i) => { if (!v || v.type !== 5 || v.data.length < (i + 1) * 8) return NaN; const dv = new DataView(v.data.buffer, v.data.byteOffset); const b = dv.getUint32(i * 8 + 4, le); return b ? dv.getUint32(i * 8, le) / b : NaN; };

    /* ═════════ Les dates ═════════ */
    const pad = (n, d = 2) => String(n).padStart(d, '0');
    /** « 1954:07:14 10:22:05 » ↔ Date (UTC, pour compter sans fuseau ni heure d'été) */
    const exifToDate = s => { const m = String(s || '').match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/); if (!m || m[1] === '0000') return null; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])); return Number.isNaN(d.getTime()) ? null : d; };
    const dateToExif = d => `${pad(d.getUTCFullYear(), 4)}:${pad(d.getUTCMonth() + 1)}:${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    /**
     * une date de fiche (« 7 mai 1925 », « mai 1925 », « vers 1900 », « 1925-05-07 », « 07/05/1925 », « 1925-05-07 14:30 ») →
     * {y, m, d, h, mi, s, full: jour connu, partial: « 1925 » / « 1925-05 » / « 1925-05-07 », exif: « 1925:05:07 14:30:00 » si le jour est connu}
     */
    function parseDate(text) {
        const s = norm(text).replace(/\b(le|vers|environ|ca\.?|circa|avant|apres|en|1er)\b/g, m => (m === '1er' ? '1' : ' ')).replace(/\s+/g, ' ').trim();
        let y = 0, mo = 0, d = 0, h = 0, mi = 0, se = 0, hasTime = false, m;
        if ((m = s.match(/(\d{4})[-:/](\d{1,2})[-:/](\d{1,2})(?:[ t](\d{1,2})[:h](\d{2})(?::(\d{2}))?)?/))) { [y, mo, d] = [+m[1], +m[2], +m[3]]; if (m[4]) { h = +m[4]; mi = +m[5]; se = +(m[6] || 0); hasTime = true; } }
        else if ((m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?: (\d{1,2})[:h](\d{2}))?/))) { [d, mo, y] = [+m[1], +m[2], +m[3]]; if (m[4]) { h = +m[4]; mi = +m[5]; hasTime = true; } }
        else {
            const mm = MONTHS.map(norm).findIndex(x => new RegExp(`\\b${x}\\b`).test(s)) + 1;
            const yy = s.match(/\b(\d{4})\b/); if (yy) y = +yy[1];
            if (mm && y) { mo = mm; const dd = s.match(new RegExp(`\\b(\\d{1,2}) ${norm(MONTHS[mm - 1])}\\b`)); if (dd) d = +dd[1]; }
            const tt = s.match(/\b(\d{1,2})[:h](\d{2})\b/); if (tt && d) { h = +tt[1]; mi = +tt[2]; hasTime = true; }
        }
        if (!y || y < 1000 || y > 2999 || mo > 12 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
        if (d && !mo) d = 0;
        const partial = d ? `${y}-${pad(mo)}-${pad(d)}` : mo ? `${y}-${pad(mo)}` : String(y);
        return {y, m: mo, d, h, mi, s: se, full: !!d, hasTime, partial, exif: d ? `${y}:${pad(mo)}:${pad(d)} ${pad(h)}:${pad(mi)}:${pad(se)}` : ''};
    }
    /** décalage : {sign: 1|-1, years, days, hours, minutes, seconds} appliqué à une date EXIF */
    function shiftExif(s, off) {
        const d = exifToDate(s); if (!d) return '';
        const k = off.sign < 0 ? -1 : 1;
        if (off.years) d.setUTCFullYear(d.getUTCFullYear() + k * Math.trunc(off.years));
        d.setTime(d.getTime() + k * (((Number(off.days) || 0) * 86400) + ((Number(off.hours) || 0) * 3600) + ((Number(off.minutes) || 0) * 60) + (Number(off.seconds) || 0)) * 1000);
        return d.getUTCFullYear() >= 1000 && d.getUTCFullYear() <= 9999 ? dateToExif(d) : '';
    }
    const offsetText = off => { const k = off.sign < 0 ? '−' : '+', parts = []; if (off.years) parts.push(`${off.years} an${off.years > 1 ? 's' : ''}`); if (off.days) parts.push(`${off.days} j`); if (off.hours) parts.push(`${off.hours} h`); if (off.minutes) parts.push(`${off.minutes} min`); return parts.length ? `${k} ${parts.join(' ')}` : '0'; };

    /* ═════════ GPS ═════════ */
    const goodCoord = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    function setGps(tree, lat, lon) {
        const le = tree.le, dms = v => { v = Math.abs(v); const d = Math.floor(v), mf = (v - d) * 60, mn = Math.floor(mf), sec = Math.round((mf - mn) * 60 * 10000); return [[d, 1], [mn, 1], [sec, 10000]]; };
        const g = tree.gps; g.clear();
        g.set(0x0000, {type: 1, cnt: 4, data: new Uint8Array([2, 3, 0, 0])});
        g.set(0x0001, vAscii(lat < 0 ? 'S' : 'N')); g.set(0x0002, vRat(le, dms(lat)));
        g.set(0x0003, vAscii(lon < 0 ? 'W' : 'E')); g.set(0x0004, vRat(le, dms(lon)));
    }
    /** « 48,51.2345N » (forme XMP) */
    const xmpCoord = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a); return `${d},${((a - d) * 60).toFixed(4)}${v < 0 ? neg : pos}`; };

    /* ═════════ Ce que le fichier dit déjà (EXIF) ═════════ */
    function treeSummary(tree) {
        if (!tree) return {};
        const out = {date: getAscii(tree.exif.get(0x9003)) || getAscii(tree.exif.get(0x9004)) || getAscii(tree.ifd0.get(0x0132)), description: getAscii(tree.ifd0.get(0x010e)), artist: getAscii(tree.ifd0.get(0x013b)), copyright: getAscii(tree.ifd0.get(0x8298)),
            camera: [getAscii(tree.ifd0.get(0x010f)), getAscii(tree.ifd0.get(0x0110))].filter(Boolean).join(' ')};
        const g = tree.gps; if (g.size) { const dm = tag => getRat(tree.le, g.get(tag), 0) + getRat(tree.le, g.get(tag), 1) / 60 + getRat(tree.le, g.get(tag), 2) / 3600; let lat = dm(2), lon = dm(4); if (getAscii(g.get(1)) === 'S') lat = -lat; if (getAscii(g.get(3)) === 'W') lon = -lon; if (goodCoord(lat, lon)) { out.lat = Math.round(lat * 1e6) / 1e6; out.lon = Math.round(lon * 1e6) / 1e6; } }
        return out;
    }

    /* ═════════ XMP ═════════ */
    const NS = {x: 'adobe:ns:meta/', rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', dc: 'http://purl.org/dc/elements/1.1/', photoshop: 'http://ns.adobe.com/photoshop/1.0/', exif: 'http://ns.adobe.com/exif/1.0/',
        xmp: 'http://ns.adobe.com/xap/1.0/', xmpRights: 'http://ns.adobe.com/xap/1.0/rights/', Iptc4xmpCore: 'http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/', Iptc4xmpExt: 'http://iptc.org/std/Iptc4xmpExt/2008-02-29/'};
    const xe = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    /** les propriétés XMP à écrire : [[ns, local, xml intérieur]] */
    function xmpProps(info) {
        const P = [], alt = v => `<rdf:Alt><rdf:li xml:lang="x-default">${xe(v)}</rdf:li></rdf:Alt>`, bag = (l, k = 'Bag') => `<rdf:${k}>${l.map(v => `<rdf:li>${xe(v)}</rdf:li>`).join('')}</rdf:${k}>`;
        if (info.title !== undefined) P.push(['dc', 'title', info.title ? alt(info.title) : null]);
        if (info.description !== undefined) P.push(['dc', 'description', info.description ? alt(info.description) : null]);
        if (info.rights !== undefined) { P.push(['dc', 'rights', info.rights ? alt(info.rights) : null]); P.push(['xmpRights', 'Marked', info.rights ? 'True' : null]); }
        if (info.creator !== undefined) P.push(['dc', 'creator', info.creator ? bag([info.creator], 'Seq') : null]);
        if (info.people !== undefined) P.push(['Iptc4xmpExt', 'PersonInImage', info.people?.length ? bag(info.people) : null]);
        if (info.date !== undefined) {
            const d = info.date; P.push(['photoshop', 'DateCreated', d ? xe(d.full ? `${d.partial}${d.hasTime ? `T${pad(d.h)}:${pad(d.mi)}:${pad(d.s)}` : ''}` : d.partial) : null]);
            P.push(['exif', 'DateTimeOriginal', d && d.full ? xe(`${d.partial}T${pad(d.h)}:${pad(d.mi)}:${pad(d.s)}`) : null]);
        }
        if (info.gps !== undefined) {
            const g = info.gps, ok = g && goodCoord(g.lat, g.lon);
            P.push(['exif', 'GPSVersionID', ok ? '2.3.0.0' : null]); P.push(['exif', 'GPSLatitude', ok ? xmpCoord(g.lat, 'N', 'S') : null]); P.push(['exif', 'GPSLongitude', ok ? xmpCoord(g.lon, 'E', 'W') : null]);
        }
        if (info.city !== undefined) P.push(['photoshop', 'City', info.city ? xe(info.city) : null]);
        if (info.country !== undefined) P.push(['photoshop', 'Country', info.country ? xe(info.country) : null]);
        if (info.location !== undefined) P.push(['Iptc4xmpCore', 'Location', info.location ? xe(info.location) : null]);
        return P;
    }
    const usedNs = P => [...new Set(P.filter(p => p[2] !== null).map(p => p[0]))];
    const descXml = P => `<rdf:Description rdf:about=""${usedNs(P).map(k => ` xmlns:${k}="${NS[k]}"`).join('')}>${P.filter(p => p[2] !== null).map(([k, l, v]) => `<${k}:${l}>${v}</${k}:${l}>`).join('')}</rdf:Description>`;
    const wrapXmp = inner => `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="LCNDA"><rdf:RDF xmlns:rdf="${NS.rdf}">${inner}</rdf:RDF></x:xmpmeta>\n${' '.repeat(1024)}\n<?xpacket end="w"?>`;
    /* un petit écrivain XML pour l'arbre de LCNDA_SHEET.parseXml ({n, a, c}) */
    const toXml = el => (typeof el === 'string' ? xe(el) : `<${el.n}${Object.entries(el.a || {}).map(([k, v]) => ` ${k}="${xe(v)}"`).join('')}${(el.c || []).length ? `>${el.c.map(toXml).join('')}</${el.n}>` : '/>'}`);
    /**
     * le paquet XMP : celui du fichier complété (les propriétés écrites ici sont retirées de ses rdf:Description puis remises
     * dans une rdf:Description à nous ; tout le reste est gardé), sinon un paquet neuf
     */
    function buildXmp(oldText, info) {
        const P = xmpProps(info); if (!P.length && !oldText) return '';
        const S = sheet && sheet();
        if (oldText && S?.parseXml) {
            try {
                let t = String(oldText); const a = t.indexOf('<x:xmpmeta'), b = t.lastIndexOf('</x:xmpmeta>');
                const r1 = t.indexOf('<rdf:RDF'), r2 = t.lastIndexOf('</rdf:RDF>');
                if (/<!DOCTYPE|<!ENTITY/i.test(t)) throw new Error('xmp');
                t = a >= 0 && b > a ? t.slice(a, b + 12) : r1 >= 0 && r2 > r1 ? t.slice(r1, r2 + 10) : '';
                if (!t) throw new Error('xmp');
                const doc = S.parseXml(t.replace(/<\?xpacket[^>]*\?>/g, ''));
                const pre = {}; const walk = (el, fn) => { if (el && typeof el === 'object') { fn(el); (el.c || []).forEach(x => walk(x, fn)); } };
                walk(doc, el => Object.entries(el.a || {}).forEach(([k, v]) => { if (k.startsWith('xmlns:')) pre[k.slice(6)] = v; }));
                const uri = n => { const i = n.indexOf(':'); return i < 0 ? ['', n] : [pre[n.slice(0, i)] || '', n.slice(i + 1)]; };
                const managed = new Set(P.map(([k, l]) => `${NS[k]}|${l}`)), isManaged = n => { const [u, l] = uri(n); return managed.has(`${u}|${l}`); };
                let rdf = null;
                walk(doc, el => {
                    if (!rdf && uri(el.n || '')[0] === NS.rdf && uri(el.n)[1] === 'RDF') rdf = el;
                    if (uri(el.n || '')[0] === NS.rdf && uri(el.n)[1] === 'Description') {
                        Object.keys(el.a || {}).forEach(k => { if (!k.startsWith('xmlns:') && isManaged(k)) delete el.a[k]; });
                        el.c = (el.c || []).filter(x => typeof x !== 'object' || !isManaged(x.n));
                    }
                });
                if (!rdf) throw new Error('xmp');
                const root = (doc.c || []).find(x => typeof x === 'object');
                const mine = S.parseXml(`<r xmlns:rdf="${NS.rdf}">${descXml(P)}</r>`).c[0].c.find(x => typeof x === 'object');
                if (usedNs(P).length) rdf.c.push(mine);
                const inner = root === rdf ? rdf.c.map(toXml).join('') : (rdf.c || []).map(toXml).join('');
                // les espaces de noms déclarés plus haut (x:xmpmeta, rdf:RDF) : reportés sur rdf:RDF
                const rdfNs = Object.entries(pre).filter(([k]) => k !== 'x').map(([k, v]) => ` xmlns:${k}="${xe(v)}"`).join('');
                return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="LCNDA"><rdf:RDF${rdfNs.includes('xmlns:rdf=') ? '' : ` xmlns:rdf="${NS.rdf}"`}${rdfNs}>${inner}</rdf:RDF></x:xmpmeta>\n${' '.repeat(1024)}\n<?xpacket end="w"?>`;
            } catch (_) { /* illisible : un paquet neuf */ }
        }
        return usedNs(P).length ? wrapXmp(descXml(P)) : '';
    }

    /* ═════════ IPTC (IIM) ═════════ */
    function iptcRecords(u8) {
        const recs = []; for (let i = 0; i + 5 <= u8.length && recs.length < 4000;) {
            if (u8[i] !== 0x1c) { i++; continue; }
            const rec = u8[i + 1], ds = u8[i + 2]; let len = (u8[i + 3] << 8) | u8[i + 4], at = i + 5;
            if (len & 0x8000) { const n = len & 0x7fff; if (n > 4) break; len = 0; for (let k = 0; k < n; k++) len = len * 256 + u8[at + k]; at += n; }
            if (at + len > u8.length) break; recs.push([rec, ds, u8.slice(at, at + len)]); i = at + len;
        }
        return recs;
    }
    const iptcRec = (r, d, bytes) => { const b = bytes.length > 32767 ? bytes.subarray(0, 32767) : bytes; return concat([new Uint8Array([0x1c, r, d, b.length >> 8, b.length & 255]), b]); };
    const cut = (s, n) => { let b = enc.encode(String(s)); if (b.length <= n) return b; let t = String(s); while (enc.encode(t).length > n) t = t.slice(0, -1); return enc.encode(t); };
    function buildIptc(oldIim, info) {
        const set = new Map(); // dataset → [valeurs]
        if (info.title !== undefined) set.set(5, info.title ? [cut(info.title, 64)] : []);
        if (info.description !== undefined) set.set(120, info.description ? [cut(info.description, 2000)] : []);
        if (info.rights !== undefined) set.set(116, info.rights ? [cut(info.rights, 128)] : []);
        if (info.creator !== undefined) set.set(80, info.creator ? [cut(info.creator, 32)] : []);
        if (info.city !== undefined) set.set(90, info.city ? [cut(info.city, 32)] : []);
        if (info.country !== undefined) set.set(101, info.country ? [cut(info.country, 64)] : []);
        if (info.location !== undefined) set.set(92, info.location ? [cut(info.location, 32)] : []);
        if (info.date !== undefined) { const d = info.date; set.set(55, d ? [enc.encode(`${pad(d.y, 4)}${pad(d.m || 0)}${pad(d.d || 0)}`)] : []); if (!d || !d.hasTime) set.set(60, []); else set.set(60, [enc.encode(`${pad(d.h)}${pad(d.mi)}${pad(d.s)}+0000`)]); }
        if (!set.size && !oldIim) return null;
        const old = oldIim ? iptcRecords(oldIim) : [];
        const keep = old.filter(([r, d]) => !(r === 1 && d === 90) && !(r === 2 && (d === 0 || set.has(d))));
        const parts = [iptcRec(1, 90, new Uint8Array([0x1b, 0x25, 0x47])), iptcRec(2, 0, new Uint8Array([0, 4]))];
        keep.filter(([r]) => r === 1).forEach(([r, d, b]) => parts.splice(1, 0, iptcRec(r, d, b)));
        keep.filter(([r]) => r !== 1).forEach(([r, d, b]) => parts.push(iptcRec(r, d, b)));
        [...set.entries()].sort((a, b) => a[0] - b[0]).forEach(([d, vals]) => vals.forEach(v => parts.push(iptcRec(2, d, v))));
        return parts.length > 2 ? concat(parts) : null;
    }
    /** le contenu d'un APP13 « Photoshop 3.0 » : ressources 8BIM, 0x0404 (IPTC) remplacée, 0x0425 (empreinte) retirée */
    function buildApp13(oldBody, iim) {
        const res = [];
        if (oldBody) {
            for (let p = 14; p + 12 <= oldBody.length;) {
                if (ascii(oldBody, p, 4) !== '8BIM') break;
                const id = (oldBody[p + 4] << 8) | oldBody[p + 5], nl = oldBody[p + 6], q = p + 6 + ((nl + 2) & ~1);
                if (q + 4 > oldBody.length) break;
                const sz = ((oldBody[q] << 24) | (oldBody[q + 1] << 16) | (oldBody[q + 2] << 8) | oldBody[q + 3]) >>> 0, d = q + 4;
                if (d + sz > oldBody.length) break;
                if (id !== 0x0404 && id !== 0x0425) res.push(oldBody.slice(p, d + sz + (sz & 1)));
                p = d + sz + (sz & 1);
            }
        }
        if (iim) { const head = new Uint8Array([0x38, 0x42, 0x49, 0x4d, 0x04, 0x04, 0, 0, iim.length >>> 24, (iim.length >> 16) & 255, (iim.length >> 8) & 255, iim.length & 255]); res.push(concat([head, iim, iim.length & 1 ? new Uint8Array(1) : new Uint8Array(0)])); }
        if (!res.length) return null;
        return concat([enc.encode('Photoshop 3.0\0'), ...res]);
    }

    /* ═════════ JPEG ═════════ */
    const XMP_HEAD = 'http://ns.adobe.com/xap/1.0/\0';
    function jpegSegments(u8) {
        if (u8[0] !== 0xff || u8[1] !== 0xd8) fail('Ce n’est pas un JPEG.');
        const segs = []; let i = 2;
        while (i + 4 <= u8.length) {
            if (u8[i] !== 0xff) fail('JPEG mal formé : rien n’a été écrit.');
            const m = u8[i + 1];
            if (m === 0xff) { i++; continue; }
            if (m === 0xda) return {segs, rest: u8.subarray(i)};
            if (m === 0xd9) return {segs, rest: u8.subarray(i)};
            if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { segs.push({m, raw: u8.subarray(i, i + 2), body: new Uint8Array(0)}); i += 2; continue; }
            const len = (u8[i + 2] << 8) | u8[i + 3]; if (len < 2 || i + 2 + len > u8.length) fail('JPEG mal formé : rien n’a été écrit.');
            segs.push({m, raw: u8.subarray(i, i + 2 + len), body: u8.subarray(i + 4, i + 2 + len)}); i += 2 + len;
        }
        fail('JPEG incomplet : rien n’a été écrit.');
    }
    const seg = (m, body) => { if (body.length > 65533) fail('Informations trop longues pour un JPEG (64 Ko au plus).'); return concat([new Uint8Array([0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255]), body]); };
    const isExif = s => s.m === 0xe1 && ascii(s.body, 0, 6) === 'Exif\0\0';
    const isXmp = s => s.m === 0xe1 && ascii(s.body, 0, 29) === XMP_HEAD;
    const isPs = s => s.m === 0xed && ascii(s.body, 0, 14) === 'Photoshop 3.0\0';
    /** le contenu (arbre EXIF, texte XMP, IIM, APP13) d'une image JPEG ou PNG */
    function extract(u8) {
        u8 = u8of(u8); const f = formatOf(u8), out = {format: f, tree: null, xmp: '', iim: null, app13: null};
        if (f === 'jpg') {
            const {segs} = jpegSegments(u8);
            for (const s of segs) {
                if (isExif(s) && !out.tree) out.tree = parseTiff(s.body.subarray(6));
                else if (isXmp(s) && !out.xmp) out.xmp = new TextDecoder('utf-8').decode(s.body.subarray(29));
                else if (isPs(s) && !out.app13) { out.app13 = s.body; for (let p = 14; p + 12 <= s.body.length;) { if (ascii(s.body, p, 4) !== '8BIM') break; const id = (s.body[p + 4] << 8) | s.body[p + 5], nl = s.body[p + 6], q = p + 6 + ((nl + 2) & ~1), sz = ((s.body[q] << 24) | (s.body[q + 1] << 16) | (s.body[q + 2] << 8) | s.body[q + 3]) >>> 0, d = q + 4; if (d + sz > s.body.length) break; if (id === 0x0404) out.iim = s.body.slice(d, d + sz); p = d + sz + (sz & 1); } }
            }
        } else if (f === 'png') {
            for (const c of pngChunks(u8)) {
                if (c.type === 'eXIf' && !out.tree) out.tree = parseTiff(c.data);
                if (c.type === 'iTXt' && ascii(c.data, 0, 18) === 'XML:com.adobe.xmp\0') out.xmp = pngItxtText(c.data);
            }
        }
        return out;
    }
    function writeJpeg(u8, {tree, xmp, app13}) {
        const {segs, rest} = jpegSegments(u8);
        const keep = segs.filter(s => !isExif(s) && !isXmp(s) && !isPs(s));
        const jfif = keep.filter(s => s.m === 0xe0 && ascii(s.body, 0, 5) === 'JFIF\0'), others = keep.filter(s => !jfif.includes(s));
        const parts = [new Uint8Array([0xff, 0xd8]), ...jfif.map(s => s.raw)];
        if (tree) { let t = buildTiff(tree); if (t.length + 6 > 65533) t = buildTiff(tree, {thumb: false}); parts.push(seg(0xe1, concat([enc.encode('Exif\0\0'), t]))); }
        if (xmp) parts.push(seg(0xe1, concat([enc.encode(XMP_HEAD), enc.encode(xmp)])));
        if (app13) parts.push(seg(0xed, app13));
        others.forEach(s => parts.push(s.raw));
        parts.push(rest);
        return concat(parts);
    }

    /* ═════════ PNG ═════════ */
    function pngChunks(u8) {
        const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]; if (!sig.every((b, k) => u8[k] === b)) fail('Ce n’est pas un PNG.');
        const out = []; let i = 8;
        while (i + 12 <= u8.length) {
            const len = ((u8[i] << 24) | (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3]) >>> 0, type = ascii(u8, i + 4, 4);
            if (i + 12 + len > u8.length) fail('PNG mal formé : rien n’a été écrit.');
            out.push({type, data: u8.subarray(i + 8, i + 8 + len), raw: u8.subarray(i, i + 12 + len)}); i += 12 + len;
            if (type === 'IEND') return out;
        }
        fail('PNG incomplet : rien n’a été écrit.');
    }
    const pngChunk = (type, data) => { const t = enc.encode(type), body = concat([t, data]), c = crc32(body), head = new Uint8Array(4), tail = new Uint8Array(4); new DataView(head.buffer).setUint32(0, data.length); new DataView(tail.buffer).setUint32(0, c); return concat([head, body, tail]); };
    function pngItxtText(d) { let p = 18; const comp = d[p]; p += 2; while (p < d.length && d[p]) p++; p++; while (p < d.length && d[p]) p++; p++; return comp ? '' : new TextDecoder('utf-8').decode(d.subarray(p)); }
    function writePng(u8, {tree, xmp}) {
        const chunks = pngChunks(u8);
        const keep = chunks.filter(c => c.type !== 'eXIf' && !(c.type === 'iTXt' && ascii(c.data, 0, 18) === 'XML:com.adobe.xmp\0'));
        const add = [];
        if (tree) add.push(pngChunk('eXIf', buildTiff(tree)));
        if (xmp) add.push(pngChunk('iTXt', concat([enc.encode('XML:com.adobe.xmp\0'), new Uint8Array([0, 0, 0, 0]), enc.encode(xmp)])))
        ;
        return concat([u8.subarray(0, 8), keep[0].raw, ...add, ...keep.slice(1).map(c => c.raw)]);
    }

    /* ═════════ Écrire ═════════ */
    /**
     * écrire des informations dans une photo (JPEG ou PNG), sans toucher aux pixels.
     * info : {title, description, rights, creator, people: [noms], date: parseDate(…) | null, gps: {lat, lon} | null, city, country, location}
     *        (une clé absente : laissée comme elle est ; vide ou null : effacée)
     * rend {bytes, format, wrote: [« date », « GPS »…], notes: []}
     */
    function writeMeta(input, info = {}) {
        const u8 = u8of(input), f = formatOf(u8), notes = [], wrote = [];
        if (!WRITABLE.includes(f)) fail(f ? '{fmt} : les informations ne s’écrivent pas dans ce format (seulement JPEG et PNG). Convertis d’abord la photo en JPEG (Traitements par lot → Changer de format).' : 'Format d’image inconnu : rien n’a été écrit.', f ? {fmt: f.toUpperCase()} : undefined);
        const x = extract(u8);
        const tree = x.tree || emptyTree();
        if (info.description !== undefined) { if (info.description) { tree.ifd0.set(0x010e, vAscii(info.description)); tree.ifd0.set(0x9c9c, vUcs2(info.description)); } else { tree.ifd0.delete(0x010e); tree.ifd0.delete(0x9c9c); } wrote.push('légende'); }
        if (info.title !== undefined) { if (info.title) tree.ifd0.set(0x9c9b, vUcs2(info.title)); else tree.ifd0.delete(0x9c9b); wrote.push('titre'); }
        if (info.creator !== undefined) { if (info.creator) tree.ifd0.set(0x013b, vAscii(info.creator)); else tree.ifd0.delete(0x013b); }
        if (info.rights !== undefined) { if (info.rights) tree.ifd0.set(0x8298, vAscii(info.rights)); else tree.ifd0.delete(0x8298); wrote.push('droits'); }
        if (info.people !== undefined) { const v = (info.people || []).join('; '); if (v) tree.ifd0.set(0x9c9e, vUcs2(v)); else tree.ifd0.delete(0x9c9e); wrote.push('personnes'); }
        if (info.date !== undefined) {
            const d = info.date;
            if (d && d.full) { tree.ifd0.set(0x0132, vAscii(d.exif)); tree.exif.set(0x9003, vAscii(d.exif)); tree.exif.set(0x9004, vAscii(d.exif)); }
            else { [0x9003, 0x9004].forEach(k => tree.exif.delete(k)); tree.ifd0.delete(0x0132); if (d) notes.push('Date incomplète : écrite seulement en XMP et IPTC (l’EXIF demande le jour exact).'); }
            if (!tree.exif.has(0x9000)) tree.exif.set(0x9000, {type: 7, cnt: 4, data: enc.encode('0232')});
            wrote.push('date');
        }
        if (info.gps !== undefined) { if (info.gps && goodCoord(info.gps.lat, info.gps.lon)) setGps(tree, info.gps.lat, info.gps.lon); else tree.gps.clear(); wrote.push('lieu (GPS)'); }
        const touched = tree.ifd0.size || tree.exif.size || tree.gps.size;
        const xmp = buildXmp(x.xmp, info);
        const bytes = f === 'jpg' ? writeJpeg(u8, {tree: touched ? tree : null, xmp, app13: buildApp13(x.app13, buildIptc(x.iim, info))}) : writePng(u8, {tree: touched ? tree : null, xmp});
        if (f === 'png') notes.push('PNG : EXIF (eXIf) et XMP écrits ; l’IPTC n’existe pas en PNG (les mêmes informations sont dans le XMP).');
        return {bytes, format: f, wrote, notes};
    }
    /** décaler toutes les dates d'une photo (appareil mal réglé) ; rend {bytes, format, changed, before, after} — changed 0 : rien à décaler */
    function shiftDates(input, off) {
        const u8 = u8of(input), f = formatOf(u8);
        if (!WRITABLE.includes(f)) fail(f ? '{fmt} : les dates ne se décalent que dans un JPEG ou un PNG.' : 'Format d’image inconnu.', f ? {fmt: f.toUpperCase()} : undefined);
        const x = extract(u8); if (!x.tree) return {bytes: u8, format: f, changed: 0, before: '', after: ''};
        let changed = 0, before = '', after = '';
        for (const [m, tag] of [[x.tree.exif, 0x9003], [x.tree.exif, 0x9004], [x.tree.ifd0, 0x0132]]) {
            const v = getAscii(m.get(tag)), s = v ? shiftExif(v, off) : '';
            if (s) { if (tag === 0x9003 || !before) { before = v; after = s; } m.set(tag, vAscii(s)); changed++; }
        }
        if (!changed) return {bytes: u8, format: f, changed: 0, before: '', after: ''};
        const info = {}; const d = parseDate(after.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3'));
        if (x.xmp && /DateTimeOriginal|DateCreated|CreateDate/.test(x.xmp)) info.date = d;
        const xmp = info.date ? buildXmp(x.xmp, info) : x.xmp;
        const iimInfo = x.iim ? {date: d} : {};
        const bytes = f === 'jpg' ? writeJpeg(u8, {tree: x.tree, xmp, app13: x.app13 || x.iim ? buildApp13(x.app13, x.iim ? buildIptc(x.iim, iimInfo) : null) : null}) : writePng(u8, {tree: x.tree, xmp});
        return {bytes, format: f, changed, before, after};
    }
    /** l'EXIF d'une photo recopié dans une autre (après un recadrage ou un changement de taille) : vignette, orientation et taille retirées */
    function copyExif(fromBytes, toBytes) {
        const src = extract(u8of(fromBytes)), f = formatOf(u8of(toBytes));
        if (!src.tree || !WRITABLE.includes(f)) return u8of(toBytes);
        const t = src.tree; t.thumb = null; t.ifd1 = new Map(); t.ifd0.set(0x0112, vShort(t.le, 1)); [0xa002, 0xa003].forEach(k => t.exif.delete(k)); [0x0100, 0x0101].forEach(k => t.ifd0.delete(k));
        return f === 'jpg' ? writeJpeg(u8of(toBytes), {tree: t, xmp: '', app13: null}) : writePng(u8of(toBytes), {tree: t, xmp: ''});
    }
    /** ce que dit la photo (EXIF) : {date, description, artist, copyright, camera, lat, lon} */
    function readMeta(input) { try { return treeSummary(extract(u8of(input)).tree); } catch (_) { return {}; } }

    return {formatOf, WRITABLE, parseTiff, buildTiff, parseDate, shiftExif, offsetText, exifToDate, dateToExif, buildXmp, buildIptc, extract, writeMeta, shiftDates, copyExif, readMeta, crc32, goodCoord};
});
