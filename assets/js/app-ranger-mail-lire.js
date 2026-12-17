/* LCNDA — 📧 Ranger un mail reçu : la LECTURE d'un mail (maquette approuvée docs/design/ranger-un-mail.html).
 *  Pas de boîte mail : l'app ne se connecte à rien, n'envoie rien, ne va rien chercher. Elle lit seulement le mail qu'on lui donne :
 *   - un fichier .eml (RFC 822 / MIME) : en-têtes avec mots codés (RFC 2047), parties multiples, quoted-printable, base64, jeux de
 *     caractères (utf-8, iso-8859-1, windows-1252…), le texte simple de préférence, sinon le HTML ramené à du texte (DOMParser, qui ne
 *     charge rien et n'exécute rien), les pièces jointes avec leur nom (RFC 2231 compris) ;
 *   - un fichier .msg (Outlook) : msgreader (Apache-2.0, assets/vendor/msgreader), chargé seulement quand on dépose un .msg ;
 *   - un texte collé : les lignes De / From, Date / Envoyé, À / To, Objet / Subject (français, anglais) et les présentations des
 *     messageries sur le web (« Nom <adresse> » puis la date) ; dates en français et en anglais.
 *  Limites : 30 Mo, 300 parties, 10 niveaux, 60 pièces jointes, 500 000 caractères de texte. Le HTML du mail n'est JAMAIS affiché.
 *  window.LCNDA_MAIL = {parseEml, parseMsg, parsePasted, looksLikeMail, parseDate, decodeWords, htmlToText, isMailFile, …}
 *  (aussi require() dans Node, pour les essais : tests/test-ranger-mail.js).
 */
(function (root) {
    'use strict';
    const MAX_BYTES = 30 * 1024 * 1024, MAX_PARTS = 300, MAX_DEPTH = 10, MAX_ATT = 60, MAX_TEXT = 500000;

    /* ═════ octets ↔ texte ═════ */
    const toBytes = x => (x instanceof Uint8Array ? x : x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : null);
    /** des octets en « chaîne binaire » (un caractère par octet), par morceaux */
    function bin(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return s; }
    function binBytes(s) { const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 255; return out; }
    const CHARSET_ALIAS = {'latin1': 'windows-1252', 'latin-1': 'windows-1252', 'iso-8859-1': 'windows-1252', 'iso8859-1': 'windows-1252', 'us-ascii': 'utf-8', 'ascii': 'utf-8', 'ansi_x3.4-1968': 'utf-8', 'utf8': 'utf-8', 'cp1252': 'windows-1252', 'x-unknown': 'windows-1252', 'unknown-8bit': 'windows-1252', 'iso-8859-15': 'iso-8859-15', 'macintosh': 'macintosh'};
    function decodeText(bytes, charset) {
        let cs = String(charset || '').trim().toLowerCase().replace(/^["']|["']$/g, '');
        cs = CHARSET_ALIAS[cs] || cs || '';
        if (!cs) { // sans jeu de caractères : utf-8 s'il est valable, sinon windows-1252
            try { return new TextDecoder('utf-8', {fatal: true}).decode(bytes); } catch (_) { cs = 'windows-1252'; }
        }
        try { return new TextDecoder(cs).decode(bytes); } catch (_) { try { return new TextDecoder('utf-8').decode(bytes); } catch (__) { return bin(bytes); } }
    }
    /** des octets bruts dans un en-tête (sans mot codé) : utf-8 s'il est valable, sinon windows-1252 */
    const rawHeader = s => (/[\x80-\xff]/.test(s) ? decodeText(binBytes(s), '') : s);

    /* ═════ base64, quoted-printable ═════ */
    function b64(s) {
        s = String(s).replace(/[^A-Za-z0-9+/=_-]/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
        const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', out = new Uint8Array(Math.floor(s.length * 3 / 4));
        let buf = 0, bits = 0, j = 0;
        for (let i = 0; i < s.length; i++) { const v = T.indexOf(s[i]); if (v < 0) continue; buf = (buf << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; out[j++] = (buf >> bits) & 255; } }
        return out.subarray(0, j);
    }
    function qp(s, header = false) {
        if (header) s = s.replace(/_/g, ' ');
        else s = s.replace(/=\r?\n/g, '');
        const out = []; for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (c === '=' && /^[0-9A-Fa-f]{2}$/.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
            else out.push(s.charCodeAt(i) & 255);
        }
        return new Uint8Array(out);
    }

    /* ═════ RFC 2047 : les mots codés =?charset?B|Q?…?= ═════ */
    function decodeWords(v) {
        v = String(v ?? '');
        // deux mots codés séparés seulement par des blancs : collés
        v = v.replace(/(=\?[^?\s]+\?[BbQq]\?[^?\s]*\?=)\s+(?==\?[^?\s]+\?[BbQq]\?)/g, '$1');
        // les mots codés qui se suivent avec le même jeu de caractères sont décodés ensemble (un caractère utf-8 peut être coupé en deux)
        let out = '', last = 0;
        const re = /=\?([^?\s*]+)(?:\*[^?\s]*)?\?([BbQq])\?([^?\s]*)\?=/g; let m, pend = null;
        const flush = () => { if (pend) { out += decodeText(pend.bytes, pend.cs); pend = null; } };
        while ((m = re.exec(v))) {
            if (m.index > last) { flush(); out += rawHeader(v.slice(last, m.index)); }
            const bytes = m[2].toUpperCase() === 'B' ? b64(m[3]) : qp(m[3], true), cs = m[1].toLowerCase();
            if (pend && pend.cs === cs) { const a = new Uint8Array(pend.bytes.length + bytes.length); a.set(pend.bytes); a.set(bytes, pend.bytes.length); pend.bytes = a; }
            else { flush(); pend = {cs, bytes}; }
            last = re.lastIndex;
        }
        flush(); out += rawHeader(v.slice(last));
        return out;
    }

    /* ═════ en-têtes ═════ */
    function parseHeaders(block) {
        const lines = block.replace(/\r\n?/g, '\n').split('\n'), out = [];
        for (const l of lines) {
            if (/^[ \t]/.test(l) && out.length) { out[out.length - 1][1] += ' ' + l.trim(); continue; }
            const i = l.indexOf(':'); if (i <= 0) continue;
            out.push([l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()]);
        }
        return out;
    }
    const hget = (h, n) => (h.find(x => x[0] === n) || [])[1] || '';
    /** « text/plain; charset="utf-8"; name*=utf-8''acte%20n%C3%A9 » → {value, params} (RFC 2231 : suites *0*, *1…, jeu de caractères) */
    function parseParams(v) {
        const parts = []; let cur = '', q = false;
        for (const c of String(v || '')) { if (c === '"') q = !q; if (c === ';' && !q) { parts.push(cur); cur = ''; } else cur += c; }
        parts.push(cur);
        const value = (parts.shift() || '').trim().toLowerCase(), raw = {};
        for (const p of parts) { const i = p.indexOf('='); if (i < 0) continue; const k = p.slice(0, i).trim().toLowerCase(); let val = p.slice(i + 1).trim(); if (/^".*"$/s.test(val)) val = val.slice(1, -1).replace(/\\(.)/g, '$1'); raw[k] = val; }
        const params = {}, multi = {};
        for (const [k, val] of Object.entries(raw)) {
            const m = /^([^*]+)\*(\d+)?(\*)?$/.exec(k);
            if (!m) { params[k] = val; continue; }
            if (m[2] === undefined) { params[m[1]] = rfc2231(val, true); continue; } // name*=utf-8''…
            (multi[m[1]] ||= []).push({n: Number(m[2]), enc: !!m[3], val});
        }
        for (const [k, list] of Object.entries(multi)) {
            list.sort((a, b) => a.n - b.n);
            const first = list[0]; let cs = '';
            let bytes = [];
            list.forEach((x, i) => { let val = x.val;
                if (x.enc) { if (i === 0) { const mm = /^([^']*)'[^']*'(.*)$/s.exec(val); if (mm) { cs = mm[1]; val = mm[2]; } } val.replace(/%([0-9A-Fa-f]{2})|([^%]+|%)/g, (_, h, t) => { if (h) bytes.push(parseInt(h, 16)); else for (const ch of t) bytes.push(ch.charCodeAt(0) & 255); return ''; }); }
                else for (const ch of val) bytes.push(ch.charCodeAt(0) & 255); });
            params[k] = decodeText(new Uint8Array(bytes), cs || (first.enc ? 'utf-8' : ''));
        }
        return {value, params};
    }
    function rfc2231(val, enc) {
        if (!enc) return val;
        const m = /^([^']*)'[^']*'(.*)$/s.exec(val); if (!m) return val;
        const bytes = []; m[2].replace(/%([0-9A-Fa-f]{2})|([^%]+|%)/g, (_, h, t) => { if (h) bytes.push(parseInt(h, 16)); else for (const ch of t) bytes.push(ch.charCodeAt(0) & 255); return ''; });
        return decodeText(new Uint8Array(bytes), m[1] || 'utf-8');
    }
    /** « Mairie de Valombre <etat-civil@…> », « etat-civil@… (Mairie) », « "LACOMBE, Pierre" <p@…> » → {name, addr} */
    function parseAddress(v) {
        v = decodeWords(String(v || '')).trim();
        let m = /^(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/.exec(v);
        if (m) return {name: m[1].replace(/^["']|["']$/g, '').replace(/\\"/g, '"').trim(), addr: m[2].toLowerCase()};
        m = /^(.*?)\s*\[\s*mailto:\s*([^\]\s]+@[^\]\s]+)\s*\]\s*$/i.exec(v);
        if (m) return {name: m[1].replace(/^["']|["']$/g, '').trim(), addr: m[2].toLowerCase()};
        m = /([^\s<>"'(),;:]+@[^\s<>"'(),;:]+\.[a-z]{2,})/i.exec(v);
        if (m) { const rest = v.replace(m[0], '').replace(/[()<>"]/g, '').trim(); return {name: rest, addr: m[1].toLowerCase()}; }
        return {name: v.replace(/^["']|["']$/g, ''), addr: ''};
    }
    const addrText = a => (a.name && a.addr ? `${a.name} <${a.addr}>` : a.addr || a.name || '');
    function splitAddresses(v) { const out = []; let cur = '', q = false, br = 0; for (const c of decodeWords(String(v || ''))) { if (c === '"') q = !q; if (c === '<') br++; if (c === '>') br = Math.max(0, br - 1); if ((c === ',' || c === ';') && !q && !br) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur.trim()); return out.map(parseAddress); }

    /* ═════ les dates (français, anglais, RFC 2822) ═════ */
    const MONTHS = {janvier: 1, janv: 1, jan: 1, january: 1, fevrier: 2, fevr: 2, fev: 2, feb: 2, february: 2, mars: 3, mar: 3, march: 3, avril: 4, avr: 4, apr: 4, april: 4, mai: 5, may: 5,
        juin: 6, jun: 6, june: 6, juillet: 7, juil: 7, jul: 7, july: 7, aout: 8, aou: 8, aug: 8, august: 8, septembre: 9, sept: 9, sep: 9, september: 9, octobre: 10, oct: 10, october: 10,
        novembre: 11, nov: 11, november: 11, decembre: 12, dec: 12, december: 12};
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const pad = n => String(n).padStart(2, '0');
    const okDate = (y, m, d) => y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
    /** une date de mail → {iso: 'AAAA-MM-JJ', time: 'HH:MM', y, m, d} ou null ; l'heure est celle écrite (celle de l'expéditeur) */
    function parseDate(str, {now = new Date(), en = null} = {}) {
        const s = fold(str).replace(/\s+/g, ' ').trim(); if (!s) return null;
        let y = 0, mo = 0, d = 0, hh = -1, mi = 0, m;
        // l'heure : 10:42, 10 h 42, 10h42, 10.42 am, 10:42:05, 10:42 PM
        let tm = /(\d{1,2})\s*(?::|h)\s*(\d{2})(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?/.exec(s);
        if (!tm) { const t2 = /\b(\d{1,2})\s*(am|pm)\b/.exec(s); if (t2) tm = [t2[0], t2[1], '00', t2[2]]; }
        if (tm) { hh = Number(tm[1]); mi = Number(tm[2]); const ap = String(tm[3] || '').replace(/\./g, ''); if (ap === 'pm' && hh < 12) hh += 12; if (ap === 'am' && hh === 12) hh = 0; if (hh > 23 || mi > 59) hh = -1; }
        const sd = s.replace(/(\d{1,2})\s*(?::|h)\s*(\d{2})(?::\d{2})?/g, ' '); // sans l'heure (pour ne pas prendre 10:42 pour une date)
        if ((m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(sd))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
        else if ((m = /\b(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})\b/.exec(sd))) {
            let a = +m[1], b = +m[2]; y = +m[3]; if (y < 100) y += 2000;
            // jj/mm (français) d'habitude ; mm/jj si l'autre est impossible, ou si le texte est en anglais et que c'est possible
            const english = en ?? /\b(am|pm|sent|from|subject|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/.test(s);
            if (b > 12 && a <= 12) { mo = a; d = b; } else if (a > 12) { d = a; mo = b; } else if (english) { mo = a; d = b; } else { d = a; mo = b; }
        } else {
            const words = sd.replace(/[,.]/g, ' ').replace(/\b(\d{1,2})(?:er|st|nd|rd|th)\b/g, '$1').split(/\s+/).filter(Boolean);
            // le mois écrit en lettres ; « mar. » est aussi mardi (« mar. 15 déc. ») : écarté s'il y a un autre mois
            let cands = words.map((w, i) => (MONTHS[w] ? i : -1)).filter(i => i >= 0);
            if (cands.length > 1 && cands.some(i => words[i] !== 'mar')) cands = cands.filter(i => words[i] !== 'mar');
            const num = i => (/^\d{1,4}$/.test(words[i] || '') ? Number(words[i]) : NaN);
            for (const mIdx of cands) {
                const before = num(mIdx - 1), after = num(mIdx + 1), after2 = num(mIdx + 2);
                if (before >= 1 && before <= 31) { d = before; if (after >= 1000) y = after; } // 15 décembre 2026
                else if (after >= 1 && after <= 31) { d = after; if (after2 >= 1000) y = after2; } // December 15, 2026
                if (d) { mo = MONTHS[words[mIdx]]; break; }
            }
            if (d && !y) { const yy = words.map(w => (/^\d{4}$/.test(w) ? +w : 0)).find(v => v >= 1900); if (yy) y = yy; }
        }
        if (!mo || !d) { // « il y a 2 jours », « 3 hours ago » (Gmail, Outlook sur le web) : compté depuis aujourd'hui
            const ago = /il y a (\d+) (jour|heure|minute|min)|(\d+) (day|hour|minute|min)s? ago|\b(aujourd'hui|today)\b|\b(hier|yesterday)\b/.exec(s);
            if (!ago || s.length > 48) return null;
            const back = ago[5] ? 0 : ago[6] ? 1 : /^(jour|day)/.test(ago[2] || ago[4] || '') ? Number(ago[1] || ago[3]) : 0;
            const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back); y = t.getFullYear(); mo = t.getMonth() + 1; d = t.getDate();
        }
        if (!y) { y = now.getFullYear(); if (new Date(y, mo - 1, d) > new Date(now.getTime() + 2 * 86400000)) y--; } // « 15 déc. » sans année (Gmail) : la dernière fois
        if (!okDate(y, mo, d)) return null;
        return {iso: `${y}-${pad(mo)}-${pad(d)}`, time: hh >= 0 ? `${pad(hh)}:${pad(mi)}` : '', y, m: mo, d};
    }

    /* ═════ HTML → texte (jamais affiché) ═════ */
    function htmlToText(html) {
        html = String(html || '').slice(0, 4 * MAX_TEXT);
        if (typeof DOMParser !== 'undefined') {
            // DOMParser ne charge rien (ni image, ni feuille de style) et n'exécute aucun script
            const doc = new DOMParser().parseFromString(html, 'text/html');
            doc.querySelectorAll('script, style, head, title, noscript, template, iframe, object, embed, svg').forEach(e => e.remove());
            doc.querySelectorAll('br').forEach(e => e.replaceWith('\n'));
            doc.querySelectorAll('p, div, tr, li, h1, h2, h3, h4, h5, h6, blockquote, table, pre, hr').forEach(e => { e.prepend('\n'); e.append('\n'); });
            doc.querySelectorAll('li').forEach(e => e.prepend('• '));
            doc.querySelectorAll('td, th').forEach(e => e.append('\t'));
            return tidy(doc.body ? doc.body.textContent || '' : '');
        }
        let t = html.replace(/<(script|style|head|title|noscript|template)[\s\S]*?<\/\1\s*>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d|blockquote|table|pre)\s*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '');
        const ent = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ocirc: 'ô', ucirc: 'û', icirc: 'î', laquo: '«', raquo: '»', rsquo: '’', hellip: '…', euro: '€'};
        t = t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m0, e) => (e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' || e[1] === 'X' ? 2 : 1), e[1] === 'x' || e[1] === 'X' ? 16 : 10) || 32) : ent[e.toLowerCase()] ?? m0));
        return tidy(t);
    }
    const tidy = t => String(t).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);

    /* ═════ le .eml ═════ */
    const EXT_OF_TYPE = {'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'text/plain': 'txt', 'text/csv': 'csv', 'message/rfc822': 'eml',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.oasis.opendocument.text': 'odt', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/zip': 'zip', 'audio/mpeg': 'mp3', 'video/mp4': 'mp4'};
    function cleanName(n) { n = String(n || '').replace(/[\x00-\x1f\x7f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); return n.slice(0, 150); }
    function parseEml(input, {now} = {}) {
        let bytes = toBytes(input), s = '';
        if (typeof input === 'string') bytes = new TextEncoder().encode(input);
        if (!bytes) throw new Error('Fichier illisible.');
        if (bytes.length > MAX_BYTES) throw new Error('Mail trop gros (30 Mo au plus).');
        s = bin(bytes).replace(/^\xef\xbb\xbf/, '').replace(/^\s+/, '').replace(/^From [^\n]*\n/, ''); // la ligne « From … » d'une boîte mbox
        const headEnd = /\r?\n\r?\n/.exec(s), head = s.slice(0, headEnd ? Math.min(headEnd.index, 200000) : 200000);
        if (!/^[\w-]+[ \t]*:/.test(head) || !/^(?:from|date|subject|to|received|return-path|message-id|mime-version)[ \t]*:/im.test(head)) throw new Error('Ce n’est pas un mail reconnu (.eml).');
        const state = {parts: 0, atts: [], texts: [], htmls: [], warns: []};
        const top = splitPart(s);
        walk(top, state, 0, false);
        const h = top.headers;
        const from = parseAddress(hget(h, 'from') || hget(h, 'sender'));
        const dateRaw = decodeWords(hget(h, 'date'));
        let date = parseDate(dateRaw, {now, en: true});
        if (!date) { const rec = hget(h, 'received'), mm = /;\s*(.+)$/.exec(rec); if (mm) date = parseDate(mm[1], {now, en: true}); }
        const text = state.texts.length ? tidy(state.texts.join('\n\n')) : state.htmls.length ? htmlToText(state.htmls.join('\n')) : '';
        const out = {origin: 'eml', from, to: splitAddresses(hget(h, 'to')).map(addrText).join(', '), cc: splitAddresses(hget(h, 'cc')).map(addrText).join(', '),
            date, dateRaw, subject: decodeWords(hget(h, 'subject')).replace(/\s+/g, ' ').trim(), messageId: hget(h, 'message-id').replace(/[<>\s]/g, '').slice(0, 300),
            text, attachments: state.atts, warnings: state.warns, fromHtml: !state.texts.length && !!state.htmls.length};
        out.headersText = headerBlock(out);
        return out;
    }
    function splitPart(s) {
        const m = /\r?\n\r?\n/.exec(s);
        const head = m ? s.slice(0, m.index) : s, body = m ? s.slice(m.index + m[0].length) : '';
        return {headers: parseHeaders(head), body};
    }
    function walk(part, st, depth, inAttached) {
        if (++st.parts > MAX_PARTS) { if (!st.cut) { st.cut = true; st.warns.push('Le mail a trop de parties : la fin n’est pas lue.'); } return; }
        if (depth > MAX_DEPTH) return;
        const h = part.headers, ct = parseParams(hget(h, 'content-type') || 'text/plain'), cd = parseParams(hget(h, 'content-disposition')), cte = hget(h, 'content-transfer-encoding').toLowerCase().trim();
        const type = ct.value || 'text/plain';
        if (type.startsWith('multipart/')) {
            const b = ct.params.boundary; if (!b) return;
            const sep = '--' + b, chunks = part.body.split(new RegExp('(?:^|\\r?\\n)' + sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(--)?[ \\t]*(?=\\r?\\n|$)'));
            // chunks : [préambule, (fin?), partie, (fin?), partie, …]
            for (let i = 1; i < chunks.length; i += 2) { if (chunks[i] === '--') break; const c = chunks[i + 1]; if (c == null) break; walk(splitPart(c.replace(/^\r?\n/, '')), st, depth + 1, inAttached); }
            return;
        }
        const name = cleanName(decodeWords(cd.params.filename || ct.params.name || ''));
        const isAtt = cd.value === 'attachment' || (!!name && !type.startsWith('text/')) || (!!name && cd.value !== 'inline') || (!type.startsWith('text/') && type !== 'message/delivery-status');
        const raw = part.body, bytes = cte === 'base64' ? b64(raw) : cte === 'quoted-printable' ? qp(raw) : binBytes(raw);
        if (!isAtt && (type === 'text/plain' || type === 'text/html') && !inAttached) {
            const t = decodeText(bytes, ct.params.charset);
            (type === 'text/plain' ? st.texts : st.htmls).push(t);
            return;
        }
        if (st.atts.length >= MAX_ATT) { if (!st.cutA) { st.cutA = true; st.warns.push('Plus de 60 pièces jointes : les suivantes ne sont pas lues.'); } return; }
        const ext = (/\.([a-z0-9]{1,6})$/i.exec(name) || [])[1]?.toLowerCase() || EXT_OF_TYPE[type] || 'bin';
        const cid = hget(h, 'content-id').replace(/[<>\s]/g, '');
        st.atts.push({name: name || `piece-jointe-${st.atts.length + 1}.${ext}`, type, size: bytes.length, bytes, inline: cd.value === 'inline' || (!!cid && cd.value !== 'attachment'), cid});
    }
    function headerBlock(m) {
        return [m.from && addrText(m.from) ? `De : ${addrText(m.from)}` : '', m.date ? `Date : ${m.date.iso}${m.date.time ? ' ' + m.date.time : ''}` : (m.dateRaw ? `Date : ${m.dateRaw}` : ''),
            m.to ? `À : ${m.to}` : '', m.cc ? `Cc : ${m.cc}` : '', m.subject ? `Objet : ${m.subject}` : ''].filter(Boolean).join('\n');
    }

    /* ═════ le .msg (Outlook), avec msgreader chargé à la demande ═════ */
    let readerP = null;
    function loadMsgReader() {
        if (root.MsgReader) return Promise.resolve(root.MsgReader);
        if (typeof document === 'undefined') return Promise.reject(new Error('Lecteur .msg absent.'));
        if (!readerP) readerP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'assets/vendor/msgreader/msgreader.min.js?v=1'; sc.onload = () => (root.MsgReader ? res(root.MsgReader) : rej(new Error('Lecteur .msg absent.'))); sc.onerror = () => { readerP = null; rej(new Error('Le lecteur des mails d’Outlook (.msg) ne s’est pas chargé.')); }; document.head.appendChild(sc); });
        return readerP;
    }
    async function parseMsg(input, {now, Reader = null} = {}) {
        const bytes = toBytes(input); if (!bytes) throw new Error('Fichier illisible.');
        if (bytes.length > MAX_BYTES) throw new Error('Mail trop gros (30 Mo au plus).');
        if (!(bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0)) throw new Error('Ce n’est pas un mail d’Outlook (.msg) reconnu.');
        const R = Reader || await loadMsgReader();
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        let r, d; try { r = new R(ab); d = r.getFileData(); } catch (e) { throw new Error('Ce mail d’Outlook (.msg) est abîmé ou illisible.'); }
        if (!d || d.error) throw new Error('Ce mail d’Outlook (.msg) est abîmé ou illisible.');
        // la date : celle écrite dans les en-têtes (l'heure de l'expéditeur), sinon l'heure d'envoi enregistrée par Outlook
        let date = null, dateRaw = '';
        if (d.headers) { const hh = parseHeaders(String(d.headers)); dateRaw = decodeWords(hget(hh, 'date')); date = parseDate(dateRaw, {now, en: true}); }
        const when = d.messageDeliveryTime || d.clientSubmitTime || d.creationTime || '';
        if (!date && when) { const t = new Date(when); if (!isNaN(t)) { date = {iso: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`, time: `${pad(t.getHours())}:${pad(t.getMinutes())}`, y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate()}; dateRaw = when; } }
        const from = {name: String(d.senderName || '').trim(), addr: String(d.senderSmtpAddress || (/@/.test(d.senderEmail || '') ? d.senderEmail : '') || d.creatorSMTPAddress || '').trim().toLowerCase()};
        const rec = (d.recipients || []).map(x => ({kind: x.recipType || 'to', a: {name: String(x.name || '').trim(), addr: String(x.smtpAddress || (/@/.test(x.email || '') ? x.email : '') || '').toLowerCase()}}));
        let text = String(d.body || '');
        let fromHtml = false;
        if (!text.trim() && d.bodyHtml) { text = htmlToText(d.bodyHtml); fromHtml = true; }
        else if (!text.trim() && d.html) { text = htmlToText(decodeText(toBytes(d.html) || new Uint8Array(), '')); fromHtml = true; }
        const atts = [], warns = [];
        for (const a of (d.attachments || [])) {
            if (atts.length >= MAX_ATT) { warns.push('Plus de 60 pièces jointes : les suivantes ne sont pas lues.'); break; }
            if (a.innerMsgContent) { atts.push({name: cleanName((a.name || a.fileName || 'message') + '.msg'), type: 'application/vnd.ms-outlook', size: 0, bytes: new Uint8Array(), inline: false, cid: '', unreadable: true}); continue; }
            let got; try { got = r.getAttachment(a); } catch (_) { continue; }
            const b = toBytes(got?.content) || new Uint8Array();
            const name = cleanName(got?.fileName || a.fileName || a.fileNameShort || a.name || `piece-jointe-${atts.length + 1}`);
            atts.push({name, type: String(a.attachMimeTag || '').toLowerCase(), size: b.length, bytes: b, inline: !!a.attachmentHidden || !!a.pidContentId && /^image\//.test(a.attachMimeTag || ''), cid: String(a.pidContentId || '')});
        }
        const out = {origin: 'msg', from, to: rec.filter(x => x.kind === 'to').map(x => addrText(x.a)).join(', '), cc: rec.filter(x => x.kind === 'cc').map(x => addrText(x.a)).join(', '),
            date, dateRaw, subject: String(d.subject || '').replace(/\s+/g, ' ').trim(), messageId: String(d.messageId || d.internetMessageId || '').replace(/[<>\s]/g, '').slice(0, 300),
            text: tidy(text), attachments: atts, warnings: warns, fromHtml};
        out.headersText = headerBlock(out);
        return out;
    }

    /* ═════ un mail collé ═════ */
    const L_FROM = /^\s*(?:de|from|exp[ée]diteur|envoy[ée] par|von|da)\s*:\s*(.+)$/i;
    const L_DATE = /^\s*(?:date|envoy[ée](?: le)?|sent|re[çc]u(?: le)?|received|datum|data)\s*:\s*(.+)$/i;
    const L_TO = /^\s*(?:[àa]|to|destinataires?|pour|an|cc|cci|bcc)\s*:\s*(.*)$/i;
    const L_SUBJ = /^\s*(?:objet|subject|sujet|betreff|oggetto|assunto|asunto)\s*:\s*(.*)$/i;
    const ADDR_LINE = /^\s*("?[^<>\n]{0,120}?"?\s*<[^<>\s]+@[^<>\s]+>|[^\s<>@]+@[^\s<>@]+\.[a-z]{2,})/i;
    const NOISE = /^\s*(bo[iî]te de r[ée]ception|inbox|[àa] moi|to me|moi|me|r[ée]pondre|reply|transf[ée]rer|forward|imprimer|print|externe|external|\d+ pi[eè]ces? jointes?|\d+ attachments?|il y a .*|\(il y a .*\)|cc\s*:?)\s*$/i;
    function looksLikeMail(text) {
        const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 20);
        if (lines.length < 2 || String(text).length < 30) return false;
        const has = re => lines.some(l => re.test(l));
        const labels = [L_FROM, L_DATE, L_TO, L_SUBJ].filter(has).length;
        if (has(L_FROM) && labels >= 2) return true;
        // présentation d'une messagerie sur le web : « Nom <adresse> » puis une date tout près, et un texte après
        const i = lines.findIndex(l => ADDR_LINE.test(l) && /<[^>]+@[^>]+>/.test(l));
        if (i >= 0 && i < 8 && lines.slice(i, i + 3).some(l => !!parseDate(l)) && lines.length >= i + 3) return true;
        return false;
    }
    function parsePasted(text, {now} = {}) {
        const all = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').slice(0, MAX_TEXT);
        const lines = all.split('\n');
        let from = null, date = null, dateRaw = '', to = '', subject = '', cc = '', end = -1;
        // 1. les lignes « Étiquette : valeur » (Outlook, Apple Mail, Thunderbird, un mail transféré)
        const max = Math.min(lines.length, 40);
        let firstLabel = -1;
        for (let i = 0; i < max; i++) {
            const l = lines[i]; let m;
            if (!l.trim()) { if (end >= 0 && i > end) break; continue; }
            if ((m = L_FROM.exec(l)) && !from) { from = parseAddress(m[1]); end = i; }
            else if ((m = L_DATE.exec(l)) && !date) { const dd = parseDate(m[1], {now}); if (dd) { date = dd; dateRaw = m[1].trim(); end = i; } else continue; }
            else if ((m = L_SUBJ.exec(l)) && !subject) { subject = m[1].trim(); end = i; }
            else if ((m = L_TO.exec(l))) { if (/^\s*cc/i.test(l)) cc = m[1].trim(); else if (!to) to = m[1].trim(); end = i; }
            else if (end >= 0) break;
            else continue;
            if (firstLabel < 0) firstLabel = i;
        }
        let start = end + 1;
        if (!from) {
            // 2. la présentation des messageries sur le web : [objet] [Boîte de réception] « Nom <adresse> » [date] [À moi]
            const idx = lines.findIndex((l, i) => i < 15 && ADDR_LINE.test(l));
            if (idx >= 0) {
                const l = lines[idx], am = ADDR_LINE.exec(l);
                from = parseAddress(am[1]);
                const rest = l.slice(am.index + am[0].length);
                let j = idx; date = parseDate(rest, {now}); if (date) dateRaw = rest.trim();
                for (let k = idx + 1; k < Math.min(lines.length, idx + 4) && !date; k++) { if (!lines[k].trim()) continue; const dd = parseDate(lines[k], {now}); if (dd) { date = dd; dateRaw = lines[k].trim(); j = k; } else if (!NOISE.test(lines[k])) break; }
                if (!subject) { for (let k = idx - 1; k >= 0; k--) { const t = lines[k].trim(); if (!t || NOISE.test(t)) continue; subject = t.replace(/\s+(Boîte de réception|Inbox)\s*[×x]?\s*$/i, '').trim(); break; } }
                start = j + 1;
                while (start < lines.length && (NOISE.test(lines[start]) || L_TO.test(lines[start]) || !lines[start].trim())) { const m2 = L_TO.exec(lines[start]); if (m2 && !to) to = m2[1].trim(); start++; }
            }
        } else if (firstLabel > 0 && !subject) {
            // une ligne avant les étiquettes : l'objet (copie depuis l'aperçu d'Outlook)
            const t = lines.slice(0, firstLabel).map(x => x.trim()).filter(x => x && !NOISE.test(x)); if (t.length === 1) subject = t[0];
        }
        const body = tidy(lines.slice(Math.max(0, start)).join('\n'));
        const out = {origin: 'texte', from: from || {name: '', addr: ''}, to, cc, date, dateRaw, subject: subject.replace(/\s+/g, ' ').trim(), messageId: '', text: from || date || subject ? body : tidy(all), attachments: [], warnings: [], fromHtml: false};
        out.headersText = headerBlock(out);
        return out;
    }

    /** un fichier qui est un mail : par son nom, son type ou ses premiers octets */
    const isMailName = n => /\.(eml|msg|emlx)$/i.test(String(n || ''));
    const isMailFile = f => !!f && (isMailName(f.name) || /^message\/rfc822$/i.test(f.type || '') || /^application\/vnd\.ms-outlook$/i.test(f.type || ''));
    async function parseFile(file, o = {}) {
        if (file.size > MAX_BYTES) throw new Error('Mail trop gros (30 Mo au plus).');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const isMsg = bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;
        const m = isMsg ? await parseMsg(bytes, o) : /\.emlx$/i.test(file.name) ? parseEml(bytes.subarray(Math.max(0, (bin(bytes.subarray(0, 12)).indexOf('\n') + 1))), o) : parseEml(bytes, o);
        m.fileName = file.name;
        return m;
    }

    const api = {parseEml, parseMsg, parsePasted, parseFile, looksLikeMail, parseDate, decodeWords, parseParams, parseAddress, htmlToText, isMailFile, isMailName, loadMsgReader, addrText,
        LIMITS: {MAX_BYTES, MAX_PARTS, MAX_DEPTH, MAX_ATT, MAX_TEXT}};
    root.LCNDA_MAIL = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
