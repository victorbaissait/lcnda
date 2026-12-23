/* LCNDA — 💡 Idées inattendues, suite (lot « a ») : le CALCUL, sans écran (maquette VALIDÉE : docs/design/idees-inattendues-2.html).
 *  Aussi require() dans Node, pour les essais (tests/test-inattendues-2a.js). Rien ici ne touche au réseau ni à la page.
 *   - 📖 EPUB : container.xml → le fichier OPF ; titre, auteur, l'ordre de lecture (spine), la table des matières (nav ou NCX) ;
 *     🔒 un livre protégé contre la copie (META-INF/rights.xml, ou un chiffrement qui n'est pas le simple brouillage des polices)
 *     est reconnu : on dit qu'il ne s'ouvre pas ; les chemins internes (../, %20, #ancre) ; les balises et attributs gardés à l'affichage.
 *   - 📨 .mbox : un découpeur PAR MORCEAUX (les très grosses boîtes ne sont jamais lues d'un coup) : les débuts « From … » (après une
 *     ligne vide, ou avec une date), l'en-tête de chaque message ; « >From » remis en « From » (mboxrd).
 *   - 💬 messages : la sauvegarde XML des SMS / MMS d'un téléphone (format répandu : <sms address date type body …/>) et les
 *     conversations exportées en texte (« 12/03/2021, 14:05 - Jeanne : … », « [12/03/2021 14:05:33] Jeanne: … », « 2021-03-12 14:05 Jeanne: … »).
 *   - ✍️ roman : l'âge de chacun à la date d'une scène (« il avait 12 ans »), pas encore né, déjà mort.
 *   - 📚 wiki : le texte des pages (titres « ## », listes « - », **gras**, liens [[Page]] et [[Page|texte]]) en HTML sûr.
 *   - ⏰ réveil : le réveil qui sonne à cette minute-ci.
 *  window.LCNDA_I2A_CORE */
(function (root) {
    'use strict';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0'};
    const unent = s => String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => { if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; } catch (_) { return ''; } } return ENT[e.toLowerCase()] ?? m; });
    /** les attributs d'une balise (<item id="a" href='b'/>) → {id, href} (noms en minuscules, sans préfixe) */
    function attrs(tag) {
        const out = {}; const re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g; let m;
        while ((m = re.exec(tag))) { const k = m[1].toLowerCase(); out[k] = unent(m[3] ?? m[4] ?? ''); const p = k.split(':').pop(); if (!(p in out)) out[p] = out[k]; }
        return out;
    }
    const pad = n => String(n).padStart(2, '0');

    /* ═════════ 📖 EPUB ═════════ */
    /** un chemin interne : base (le dossier du fichier qui cite) + href (relatif) → chemin dans le zip, sans #ancre */
    function resolvePath(base, href) {
        let h = String(href || '').split('#')[0]; try { h = decodeURIComponent(h); } catch (_) {}
        if (!h || /^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('//')) return '';
        const parts = (h.startsWith('/') ? [] : String(base || '').split('/').slice(0, -1)).concat(h.replace(/^\/+/, '').split('/'));
        const out = []; parts.forEach(p => { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); });
        return out.join('/');
    }
    const fragOf = href => { const i = String(href || '').indexOf('#'); return i >= 0 ? String(href).slice(i + 1) : ''; };
    /** une adresse qui sortirait de l'ordinateur (http, //, data… pour un lien) : jamais chargée */
    const isRemote = href => /^\s*([a-z][a-z0-9+.-]*:|\/\/)/i.test(String(href || ''));
    function containerPath(xml) { const m = /<rootfile\b[^>]*>/i.exec(String(xml || '')); return m ? attrs(m[0])['full-path'] || '' : ''; }
    function parseOpf(xml, opfPath) {
        const s = String(xml || '');
        const tagText = re => { const m = re.exec(s); return m ? unent(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() : ''; };
        const title = tagText(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i), author = tagText(/<dc:creator\b[^>]*>([\s\S]*?)<\/dc:creator>/i), lang = tagText(/<dc:language\b[^>]*>([\s\S]*?)<\/dc:language>/i);
        const manifest = {}; (s.match(/<item\b[^>]*>/gi) || []).forEach(t => { const a = attrs(t); if (a.id) manifest[a.id] = {id: a.id, href: resolvePath(opfPath, a.href), type: a['media-type'] || '', props: a.properties || ''}; });
        const spineTag = (/<spine\b[^>]*>/i.exec(s) || [''])[0], spineA = attrs(spineTag);
        const spine = (s.match(/<itemref\b[^>]*>/gi) || []).map(t => attrs(t)).filter(a => manifest[a.idref] && a.linear !== 'no').map(a => manifest[a.idref]);
        const nav = Object.values(manifest).find(i => /\bnav\b/.test(i.props)) || null, ncx = manifest[spineA.toc] || Object.values(manifest).find(i => /ncx/.test(i.type)) || null;
        const cover = Object.values(manifest).find(i => /\bcover-image\b/.test(i.props)) || null;
        return {title, author, lang, manifest, spine, nav: nav ? nav.href : '', ncx: ncx ? ncx.href : '', cover: cover ? cover.href : ''};
    }
    /** la table des matières : [{label, href (chemin), frag}] — d'un fichier nav (EPUB 3) ou NCX (EPUB 2) */
    function parseToc(xml, path, kind) {
        const s = String(xml || ''), out = [];
        if (kind === 'ncx') {
            const re = /<navPoint\b[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<content\b([^>]*)>/gi; let m;
            while ((m = re.exec(s))) { const a = attrs(m[2]); out.push({label: unent(m[1]).replace(/\s+/g, ' ').trim(), href: resolvePath(path, a.src), frag: fragOf(a.src)}); }
            return out;
        }
        const navM = /<nav\b[^>]*(epub:)?type\s*=\s*["'][^"']*\btoc\b[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i.exec(s) || /<nav\b[^>]*>([\s\S]*?)<\/nav>/i.exec(s);
        const body = navM ? navM[navM.length - 1] : '';
        const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
        while ((m = re.exec(body))) { const a = attrs(m[1]); if (!a.href) continue; out.push({label: unent(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(), href: resolvePath(path, a.href), frag: fragOf(a.href)}); }
        return out;
    }
    /** les algorithmes qui ne font que brouiller les polices (le livre reste lisible) */
    const FONT_OBF = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#rc'];
    /** 🔒 protégé contre la copie ? names : les fichiers du zip ; encryptionXml : META-INF/encryption.xml (ou '') */
    function drmOf(names, encryptionXml) {
        const set = new Set((names || []).map(n => String(n).toLowerCase()));
        if (set.has('meta-inf/rights.xml')) return true;
        const algs = (String(encryptionXml || '').match(/<(?:\w+:)?EncryptionMethod\b[^>]*>/gi) || []).map(t => String(attrs(t).algorithm || '').toLowerCase());
        return algs.some(a => a && !FONT_OBF.includes(a));
    }
    /** les balises gardées à l'affichage d'un chapitre (tout le reste disparaît, son texte reste) ; jamais script, style, iframe, form… */
    const KEEP_TAGS = new Set('p h1 h2 h3 h4 h5 h6 em strong i b u s small sub sup span div br hr blockquote q cite ul ol li dl dt dd a img figure figcaption table thead tbody tfoot tr td th caption section article aside header footer pre code abbr ruby rt rp mark del ins'.split(' '));
    const DROP_TAGS = new Set('script style noscript iframe frame frameset object embed applet form input button select textarea link meta base svg math video audio source track canvas template head title'.split(' '));
    const KEEP_ATTRS = {'*': ['id', 'lang', 'dir', 'title'], img: ['alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], ol: ['start'], a: []};

    /* ═════════ 📨 .mbox ═════════ */
    /** une ligne « From … » d'un début de message (avec une adresse ou « - », puis une date) */
    const isFromLine = l => /^From \S+ .*\d{4}/.test(l) || /^From - \w/.test(l);
    /**
     * Le découpeur, par morceaux : push(Uint8Array) autant de fois que nécessaire, puis end(). Chaque message : {start, end, head}
     * (positions en octets dans le fichier ; head : les lignes d'en-tête, 32 Ko au plus). onMessage(msg) est appelé à chaque message fini.
     */
    function mboxSplitter(onMessage = null, {maxHead = 32768} = {}) {
        let pos = 0, line = '', lineStart = 0, lineLen = 0, prevBlank = true, cur = null; const all = [];
        const close = endAt => { if (!cur) return; cur.end = endAt; all.push(cur); if (onMessage) onMessage(cur); cur = null; };
        const lineEnd = () => {
            const l = line.replace(/\r$/, '');
            if (l.startsWith('From ') && isFromLine(l) && (prevBlank || !cur || /\d\d:\d\d/.test(l))) { close(lineStart); cur = {start: lineStart, end: 0, fromLine: l, head: '', inHead: true}; }
            else if (cur && cur.inHead) { if (l === '') cur.inHead = false; else if (cur.head.length < maxHead) cur.head += l + '\n'; }
            prevBlank = l === ''; line = ''; lineLen = 0;
        };
        return {
            push(bytes) {
                for (let i = 0; i < bytes.length; i++, pos++) {
                    const b = bytes[i];
                    if (lineLen === 0) lineStart = pos;
                    if (b === 10) { lineEnd(); continue; }
                    lineLen++;
                    // on ne garde le texte de la ligne que s'il peut servir : un « From » possible, ou un en-tête
                    if ((cur && cur.inHead) ? line.length < 4000 : (lineLen <= 5 || line.startsWith('From ')) && line.length < 300) line += String.fromCharCode(b);
                }
            },
            end() { if (lineLen) lineEnd(); close(pos); return all.map(m => ({start: m.start, end: m.end, fromLine: m.fromLine, head: m.head})); },
            get count() { return all.length + (cur ? 1 : 0); },
        };
    }
    /** les en-têtes utiles d'un bloc (lignes repliées recollées) : {from, to, subject, date} — décodés par decode (les mots codés RFC 2047) */
    function mailHead(head, decode = x => x) {
        const out = {}; const lines = String(head || '').replace(/\r/g, '').replace(/\n[ \t]+/g, ' ').split('\n');
        lines.forEach(l => { const m = /^(from|to|subject|date|message-id)\s*:\s*(.*)$/i.exec(l); if (m && !(m[1].toLowerCase() in out)) out[m[1].toLowerCase()] = decode(m[2].trim()); });
        return {from: out.from || '', to: out.to || '', subject: out.subject || '', date: out.date || '', id: out['message-id'] || ''};
    }
    /** un message tiré de la boîte → le mail seul (.eml) : sans la ligne « From … », « >From » → « From » (mboxrd) */
    function mboxMessageText(binStr) {
        let s = String(binStr || '');
        if (s.startsWith('From ')) { const i = s.indexOf('\n'); s = i >= 0 ? s.slice(i + 1) : ''; }
        return s.replace(/^>(>*From )/gm, '$1');
    }

    /* ═════════ 💬 messages ═════════ */
    const isoOf = ms => { const d = new Date(Number(ms)); if (!Number.isFinite(d.getTime())) return ''; return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
    /**
     * La sauvegarde XML des messages d'un téléphone : <sms address date type body contact_name/> (type 1 reçu, 2 envoyé) et
     * <mms address date msg_box contact_name><part ct="text/plain" text="…"/></mms> → [{key, name, address, messages:[{ts, me, body, sender}]}]
     */
    function parseSmsXml(xml) {
        const s = String(xml || ''); if (!/<(smses|sms|mms)\b/i.test(s)) throw new Error('Ce fichier n’est pas une sauvegarde de messages (XML).');
        const threads = new Map();
        const add = (address, name, msg) => { const dg = String(address || '').replace(/\D/g, ''), key = dg.length >= 9 ? dg.slice(-9) : (dg || name || '?'); /* +33 6 12… et 06 12… : le même numéro (les 9 derniers chiffres) */ if (!threads.has(key)) threads.set(key, {key, name: name && name !== '(Unknown)' ? name : '', address: address || '', messages: []}); const t = threads.get(key); if (!t.name && name && name !== '(Unknown)') t.name = name; t.messages.push(msg); };
        const tag = n => new RegExp(`<${n}\\b((?:[^>"']|"[^"<]*"|'[^'<]*')*|[^>]*)>`, 'gi'); // un « > » écrit dans un message (permis dans un attribut) ne coupe pas la balise
        const reSms = tag('sms'); let m;
        while ((m = reSms.exec(s))) { const a = attrs(m[1]); const me = /^[2-6]$/.test(a.type || ''); /* 1 reçu ; 2 envoyé, 3 brouillon, 4 à envoyer, 5 échec, 6 en attente : écrits ici */ add(a.address, a.contact_name, {ts: isoOf(a.date), me, body: a.body || '', sender: me ? '' : (a.contact_name || a.address || '')}); }
        const reMms = new RegExp(`${tag('mms').source}([\\s\\S]*?)</mms>`, 'gi');
        while ((m = reMms.exec(s))) {
            const a = attrs(m[1]); const texts = (m[2].match(tag('part')) || []).map(attrs).filter(p => /^text\/plain/i.test(p.ct || '') && p.text).map(p => p.text);
            const media = (m[2].match(tag('part')) || []).map(attrs).filter(p => /^(image|video|audio)\//i.test(p.ct || '')).length;
            const me = /^[2-5]$/.test(a.msg_box || ''); let body = texts.join('\n'); if (media) body += (body ? '\n' : '') + `[${media} 📎]`;
            add((a.address || '').split('~')[0], a.contact_name, {ts: isoOf(a.date), me, body, sender: me ? '' : (a.contact_name || a.address || '')});
        }
        const out = [...threads.values()]; out.forEach(t => t.messages.sort((x, y) => (x.ts < y.ts ? -1 : x.ts > y.ts ? 1 : 0)));
        return out.sort((x, y) => y.messages.length - x.messages.length);
    }
    const INVIS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
    // la date et l'heure en tête de ligne : 3 formes répandues (avec ou sans crochets, avec ou sans « - »)
    const CHAT_RE = [
        /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.h](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\]?\s*(?:-|–)?\s*(.*)$/,
    ];
    /** une conversation exportée en texte → {participants:[{name, n}], messages:[{ts, sender, body, kind}], order:'dmy'|'mdy'|'ymd'} */
    function parseChatText(text) {
        const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
        const raw = []; let cur = null;
        for (const l0 of lines) {
            const l = l0.replace(INVIS, '').replace(/\u202f|\u00a0/g, ' ');
            const m = CHAT_RE[0].exec(l);
            if (m && (m[1].length === 4 || m[3].length >= 2)) { cur = {a: +m[1], b: +m[2], c: +m[3], ya: m[1].length === 4, h: +m[4], mi: +m[5], s: +(m[6] || 0), ap: (m[7] || '').toLowerCase().replace(/[^ap]/g, ''), rest: m[8]}; raw.push(cur); }
            else if (cur) cur.rest += '\n' + l;
        }
        if (!raw.length) throw new Error('Aucun message reconnu : la conversation doit avoir une date et une heure au début de chaque message.');
        const ymd = raw.every(r => r.ya), mdy = !ymd && raw.some(r => r.b > 12) && !raw.some(r => r.a > 12);
        const order = ymd ? 'ymd' : mdy ? 'mdy' : 'dmy';
        const counts = new Map();
        const messages = raw.map(r => {
            let y, mo, d; if (order === 'ymd') [y, mo, d] = [r.a, r.b, r.c]; else if (order === 'mdy') [mo, d, y] = [r.a, r.b, r.c]; else [d, mo, y] = [r.a, r.b, r.c];
            if (y < 100) y += 2000; let h = r.h; if (r.ap === 'p' && h < 12) h += 12; if (r.ap === 'a' && h === 12) h = 0;
            const ts = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(r.mi)}:${pad(r.s)}`;
            const sm = /^([^:\n]{1,60}?)\s?:\s([\s\S]*)$/.exec(r.rest.trim()) || /^([^:\n]{1,60}?):()$/.exec(r.rest.trim());
            if (!sm) return {ts, sender: '', body: r.rest.trim(), kind: 'system'};
            const sender = sm[1].trim(); counts.set(sender, (counts.get(sender) || 0) + 1);
            return {ts, sender, body: sm[2].trim(), kind: 'text'};
        });
        return {participants: [...counts].map(([name, n]) => ({name, n})).sort((x, y) => y.n - x.n), messages, order};
    }

    /** 🎬 les chapitres d'un film, un par ligne (« 4:30 Les mariés ») → {chapters: [{t, title}], lost: la première ligne écrite autrement ('' : aucune)} ; une heure sans titre ne compte pas */
    function parseChapters(text) {
        const chapters = []; let lost = '';
        String(text || '').split('\n').map(l => l.trim()).filter(l => l && !/^[\d:]+$/.test(l)).forEach(l => { const m = /^([\d:]+)\s+(.+)$/.exec(l); if (m) chapters.push({t: m[1].split(':').reduce((a, n) => a * 60 + Number(n), 0), title: m[2]}); else lost = lost || l; });
        return {chapters, lost};
    }

    /* ═════════ ✍️ roman : l'âge à la date d'une scène ═════════ */
    /** persons : {id: {name, by, dy, gender}} → [{id, name, kind:'age'|'unborn'|'dead', age, by, dy}] */
    function sceneAges(scene, persons) {
        const y = Number(scene?.year) || 0; if (!y) return [];
        return (scene.persons || []).map(id => persons[id]).filter(Boolean).map(p => {
            if (p.by && y < p.by) return {id: p.id, name: p.name, gender: p.gender, kind: 'unborn', by: p.by};
            if (p.dy && y > p.dy) return {id: p.id, name: p.name, gender: p.gender, kind: 'dead', dy: p.dy};
            return p.by ? {id: p.id, name: p.name, gender: p.gender, kind: 'age', age: y - p.by} : {id: p.id, name: p.name, gender: p.gender, kind: 'unknown'};
        });
    }
    /** les scènes dans l'ordre des dates : celles qui remontent le temps (un retour en arrière voulu, ou une erreur) */
    function timelineJumps(acts) {
        const out = []; let last = 0, lastT = '';
        (acts || []).forEach((a, ai) => (a.scenes || []).forEach((s, si) => { const y = Number(s.year) || 0; if (!y) return; if (last && y < last) out.push({ai, si, year: y, after: last, afterTitle: lastT}); last = y; lastT = s.title || ''; }));
        return out;
    }
    const words = t => (String(t || '').trim().match(/\S+/g) || []).length;

    /* ═════════ 📚 wiki : le texte d'une page en HTML sûr ═════════ */
    function wikiHtml(body) {
        const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
            .replace(/\[\[([^\]|]{1,120})(?:\|([^\]]{1,120}))?\]\]/g, (m, page, label) => `<button type="button" class="link-button i2a-wlink" data-i2a-wiki-go="${page.trim()}">${(label || page).trim()}</button>`);
        const out = []; let list = null, para = [];
        const flushP = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
        const flushL = () => { if (list) { out.push(`<ul>${list.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); list = null; } };
        String(body || '').replace(/\r/g, '').split('\n').forEach(l => {
            const h = /^(#{1,3})\s+(.+)$/.exec(l), li = /^\s*[-*•]\s+(.+)$/.exec(l);
            if (h) { flushP(); flushL(); const n = Math.min(4, h[1].length + 1); out.push(`<h${n}>${inline(h[2])}</h${n}>`); }
            else if (li) { flushP(); (list = list || []).push(li[1]); }
            else if (!l.trim()) { flushP(); flushL(); }
            else { flushL(); para.push(l); }
        });
        flushP(); flushL();
        return out.join('');
    }
    /** les pages citées par [[…]] */
    const wikiLinks = body => [...new Set([...String(body || '').matchAll(/\[\[([^\]|]{1,120})(?:\|[^\]]{0,120})?\]\]/g)].map(m => m[1].trim()))];

    /* ═════════ ⏰ réveil ═════════ */
    /** le réveil à faire sonner maintenant (même minute, bon jour, pas déjà sonné cette minute-ci) */
    function alarmDue(alarms, now = new Date(), fired = {}) {
        const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`, stamp = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()} ${hm}`;
        const alarm = (alarms || []).find(a => a && a.on && a.time === hm && (!a.days || !a.days.length || a.days.includes(now.getDay())) && fired[a.id] !== stamp);
        return alarm ? {alarm, stamp} : null;
    }
    /** le prochain réveil (pour l'afficher) : {alarm, at: Date} ou null */
    function nextAlarm(alarms, now = new Date()) {
        let best = null;
        (alarms || []).filter(a => a && a.on && /^\d\d:\d\d$/.test(a.time)).forEach(a => {
            const [h, m] = a.time.split(':').map(Number);
            for (let k = 0; k < 8; k++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, h, m, 0); if (d <= now) continue; if (a.days?.length && !a.days.includes(d.getDay())) continue; if (!best || d < best.at) best = {alarm: a, at: d}; break; }
        });
        return best;
    }

    const api = {esc, unent, attrs, resolvePath, fragOf, isRemote, containerPath, parseOpf, parseToc, drmOf, KEEP_TAGS, DROP_TAGS, KEEP_ATTRS,
        isFromLine, mboxSplitter, mailHead, mboxMessageText, parseSmsXml, parseChatText, isoOf, parseChapters, sceneAges, timelineJumps, words, wikiHtml, wikiLinks, alarmDue, nextAlarm};
    root.LCNDA_I2A_CORE = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
