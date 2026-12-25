/**
 * 📐 Mise en page — outils v1b (chargé AVANT heritage-layout.js, branché par ext.layoutV1b) :
 *  - 🔍 Rechercher et remplacer dans tout le document (ou la page), avec la liste des endroits trouvés ;
 *  - ▦ De vrais tableaux dans les blocs de texte (lignes, colonnes, ligne d’en-tête répétée quand le tableau continue) ;
 *  - ¶ Veuves et orphelines : pas une ligne seule en bas ou en haut d’un bloc, un titre jamais seul en bas ;
 *  - ↪ Renvois « voir page X » vers un titre, une personne ou une photo, mis à jour à chaque mise en pages ;
 *  - ⤒ Importer un texte DOCX, ODT, Markdown… (les lecteurs du traitement de texte, LCNDA_TEXT.readFile) ;
 *  - 🔢 Numérotation par sections (pages liminaires en chiffres romains, puis 1, 2, 3…) ;
 *  - 🖨 Sortie imprimeur : PDF/X-1a en CMJN (quadri), limite d’encre, fond perdu, avec des explications simples ;
 *  - 🏷 Légendes automatiques des photos (personnes, date, lieu) : les vivants et les confidentiels ne sont jamais nommés.
 * Purs (Node, essais) : module.exports = {toRoman, toAlpha, folio, cleanExtra, replaceInHtml, countInHtml, tableHtml, slugOf, xrefTargets,
 *   fillXrefs, captionText, rgbToCmyk, pdfx, docToHtml, countLines}.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (typeof window !== 'undefined' && window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m)) : s)); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
    const idOk = v => /^[a-z0-9_-]{1,40}$/i.test(String(v || ''));
    const fold = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const PREF_KEY = 'genealogie-layout-outils';
    const prefs = () => { try { return JSON.parse(root.localStorage?.getItem(PREF_KEY) || '{}') || {}; } catch (_) { return {}; } };
    const savePrefs = p => { try { root.localStorage?.setItem(PREF_KEY, JSON.stringify({...prefs(), ...p})); } catch (_) { /* navigation privée */ } };

    /* ═════════ 🔢 Numéros de page : sections (romains, arabes, lettres) ═════════ */
    function toRoman(n) {
        n = Math.floor(Number(n) || 0); if (n <= 0 || n >= 4000) return String(n);
        const T = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = '';
        T.forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s;
    }
    function toAlpha(n) { n = Math.floor(Number(n) || 0); if (n <= 0) return String(n); let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } return s; }
    const STYLES = ['arabic', 'roman', 'ROMAN', 'alpha', 'ALPHA', 'none'];
    const cleanPrefix = v => String(v || '').replace(/[<>&"'`]/g, '').slice(0, 12); // le folio va tel quel dans le HTML (gabarit {page}, sommaire, index)
    const fmtNum = (n, st) => st === 'roman' ? toRoman(n) : st === 'ROMAN' ? toRoman(n).toUpperCase() : st === 'alpha' ? toAlpha(n) : st === 'ALPHA' ? toAlpha(n).toUpperCase() : st === 'none' ? '' : String(n);
    /** Le numéro affiché de la page i (0 = première) : d’après la section où elle est, sinon i + le premier numéro du document */
    function folio(doc, i) {
        const secs = Array.isArray(doc?.sections) ? doc.sections : [], start = Number(doc?.page?.start) || 1;
        let s = null; secs.forEach(x => { if (x.at <= i && (!s || x.at >= s.at)) s = x; });
        if (!s) return String(i + start);
        const v = fmtNum((s.start || 1) + i - s.at, s.style); return v ? cleanPrefix(s.prefix) + v : '';
    }
    /** Ce que le document garde en plus (appelé par cleanDoc) : rien n’est ajouté si rien n’a été réglé */
    function cleanExtra(d) {
        const out = {};
        if (d && d.keep && typeof d.keep === 'object') out.keep = {on: !!d.keep.on, orphans: clamp(d.keep.orphans || 2, 1, 5), widows: clamp(d.keep.widows || 2, 1, 5), heads: d.keep.heads !== false};
        if (Array.isArray(d?.sections) && d.sections.length) {
            const seen = new Set();
            out.sections = d.sections.filter(s => s && typeof s === 'object').map(s => ({at: Math.round(clamp(s.at, 0, 5000)), style: STYLES.includes(s.style) ? s.style : 'arabic', start: Math.round(clamp(s.start || 1, 1, 9999)), prefix: cleanPrefix(s.prefix)}))
                .filter(s => !seen.has(s.at) && seen.add(s.at)).sort((a, b) => a.at - b.at).slice(0, 50);
        }
        if (d?.capmap && typeof d.capmap === 'object') { const m = {}; Object.entries(d.capmap).slice(0, 2000).forEach(([k, v]) => { if (idOk(k) && idOk(v)) m[k] = v; }); if (Object.keys(m).length) out.capmap = m; }
        return out;
    }

    /* ═════════ 🔍 Rechercher et remplacer : seulement dans le texte (jamais dans les balises) ═════════ */
    const ENT = {'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': '\u00a0', '&#160;': '\u00a0'};
    const unent = t => t.replace(/&(amp|lt|gt|quot|nbsp|#39|#160);/g, m => ENT[m]);
    const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    function makeRe(find, {cs = false, word = false} = {}) {
        let src = reEsc(String(find || '')).replace(/\s+/g, '\\s+'); if (!src) return null;
        if (word) src = `(?<![\\p{L}\\p{N}])${src}(?![\\p{L}\\p{N}])`;
        return new RegExp(src, 'gu' + (cs ? '' : 'i'));
    }
    /** Remplace dans le texte d’un HTML (les morceaux entre les balises) ; rend {html, n} */
    function replaceInHtml(html, find, rep, opts = {}) {
        const re = makeRe(find, opts); if (!re) return {html, n: 0};
        let n = 0;
        const out = String(html || '').split(/(<[^>]*>)/).map(part => {
            if (!part || part[0] === '<') return part;
            const t = unent(part); re.lastIndex = 0; if (!re.test(t)) return part; re.lastIndex = 0;
            return esc(t.replace(re, () => { n++; return String(rep ?? ''); })).replace(/\u00a0/g, '&nbsp;');
        }).join('');
        return {html: n ? out : html, n};
    }
    /** Les endroits trouvés (avec un peu de texte autour) */
    function countInHtml(html, find, opts = {}) {
        const re = makeRe(find, opts); if (!re) return [];
        const plain = unent(String(html || '').replace(/<\/(p|div|li|h\d|td|th|tr)>|<br\s*\/?>/gi, '$& ').replace(/<[^>]*>/g, '')), hits = []; let m;
        re.lastIndex = 0; while ((m = re.exec(plain)) && hits.length < 200) { hits.push({at: m.index, ctx: (m.index > 30 ? '…' : '') + plain.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' ') + '…'}); if (!m[0].length) re.lastIndex++; }
        return hits;
    }

    /* ═════════ ▦ Tableaux ═════════ */
    function tableHtml(rows, cols, {head = true, caption = '', cells = null, lines = 'all'} = {}) {
        rows = Math.round(clamp(rows, 1, 200)); cols = Math.round(clamp(cols, 1, 20));
        const cell = (r, c) => { const v = cells?.[r]?.[c]; return v ? esc(v) : '\u00a0'; }; // une case jamais vide : la coupe d’un tableau entre deux blocs garde ses colonnes
        const st = lines === 'rows' ? ' style="border-left-style:none"' : '';
        const tr = (r, tag) => `<tr>${Array.from({length: cols}, (_, c) => `<${tag}${st}>${cell(r, c)}</${tag}>`).join('')}</tr>`;
        let body = ''; for (let r = head ? 1 : 0; r < rows; r++) body += tr(r, 'td');
        return `<table>${caption ? `<caption>${esc(caption)}</caption>` : ''}${head ? `<thead>${tr(0, 'th')}</thead>` : ''}<tbody>${body}</tbody></table>`;
    }

    /* ═════════ ↪ Renvois « voir page X » ═════════ */
    const slugOf = t => fold(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    const HEAD_PS = /^(ps-chapter|ps-head|ps-name|ps-title|ps-subtitle)$/;
    /** Où est chaque cible, d’après les pages telles qu’elles sont (textes déjà répartis) : {titles, names (texte replié de chaque page), photos} */
    function xrefTargets(V) {
        const titles = new Map(), pageTxt = [], photos = new Map();
        (V.pages || []).forEach((p, i) => {
            let all = '';
            [...(p.items || [])].filter(x => !x.hidden).sort((a, b) => a.y - b.y || a.x - b.x).forEach(it => {
                if (it.type === 'text' && !it.auto) {
                    const h = String(it.html || '').replace(/<span\b[^>]*data-xref[^>]*>[\s\S]*?<\/span>/gi, ' ');
                    all += ' ' + unent(h.replace(/<\/(p|div|li|h\d|td|th)>|<br\s*\/?>/gi, '$& ').replace(/<[^>]*>/g, ''));
                    const re = /<(p|h[1-4]|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi; let m;
                    while ((m = re.exec(h))) { const ps = (m[2].match(/data-ps="([^"]+)"/) || [])[1] || '', cont = /data-cont=/.test(m[2]); if ((HEAD_PS.test(ps) || /^h/i.test(m[1])) && !cont) { const k = slugOf(unent(m[3].replace(/<[^>]*>/g, ''))); if (k && !titles.has(k)) titles.set(k, i); } }
                }
                if ((it.type === 'frame' || it.type === 'image') && (it.mediaId || it.src)) { const k = it.mediaId ? String(it.mediaId) : slugOf(String(it.src).split('/').pop()); if (!photos.has(k)) photos.set(k, i); if (!photos.has('i' + it.id)) photos.set('i' + it.id, i); }
            });
            pageTxt.push(' ' + slugOf(all).replace(/-/g, ' ') + ' ');
        });
        return {titles, pageTxt, photos};
    }
    /** La page d’une cible « t:titre », « n:nom-prenom », « m:12 » (photo de la base) ou « m:i<objet> » ; -1 si introuvable */
    function xrefPage(T, v) {
        const m = String(v || '').match(/^([tnm]):([a-z0-9_-]{1,60})$/i); if (!m) return -1;
        if (m[1] === 't') { if (T.titles.has(m[2])) return T.titles.get(m[2]); for (const [k, i] of T.titles) if (k.startsWith(m[2])) return i; return -1; }
        if (m[1] === 'm') return T.photos.has(m[2]) ? T.photos.get(m[2]) : -1;
        const words = ' ' + m[2].replace(/-/g, ' ') + ' ', rev = ' ' + m[2].split('-').reverse().join(' ') + ' ';
        return T.pageTxt.findIndex(t => t.includes(words) || t.includes(rev));
    }
    /** Remplit les renvois de tous les textes (V est déjà la copie de travail de resolveDoc) */
    function fillXrefs(V, lab = i => String(i + 1)) {
        let T = null;
        (V.pages || []).forEach(p => (p.items || []).forEach(it => {
            if (it.type !== 'text' || !String(it.html || '').includes('data-xref')) return;
            T = T || xrefTargets(V);
            it.html = String(it.html).replace(/(<span\b[^>]*\bdata-xref="([^"]+)"[^>]*>)([\s\S]*?)(<\/span>)/gi, (all, open, v, _old, close) => { const i = xrefPage(T, v); return open + (i >= 0 ? esc(lab(i)) : '?') + close; });
        }));
        return V;
    }

    /* ═════════ 🏷 Légendes ═════════ */
    /** {titre}, {date}, {lieu}, {personnes} ; les morceaux vides disparaissent avec leur ponctuation */
    function captionText(tpl, info = {}) {
        const people = (info.people || []).filter(Boolean), list = people.length > 1 ? people.slice(0, -1).join(', ') + ' ' + i18n('et') + ' ' + people.at(-1) : (people[0] || '');
        const v = {titre: info.title || '', date: info.date || '', lieu: info.place || '', personnes: list};
        // le modèle en morceaux : [texte avant, mot] … ; un mot vide part avec le texte qui le précède (sauf une parenthèse ouvrante)
        const parts = String(tpl || '{personnes}, {lieu}, {date}').split(/\{(titre|date|lieu|personnes)\}/);
        let out = '';
        for (let k = 1; k < parts.length; k += 2) { const sep = parts[k - 1], val = String(v[parts[k]] || '').trim(); if (!val) continue; out += (out ? sep : sep.replace(/[^([«“]/g, '')) + val; }
        out += parts.at(-1) || '';
        const bal = (o, c) => { while ((out.split(o).length - 1) < (out.split(c).length - 1)) out = out.replace(new RegExp(`\\s*\\${c}(?!.*\\${c})`), ''); };
        bal('(', ')'); bal('[', ']');
        return out.replace(/\(\s*\)|\[\s*\]/g, '').replace(/\s{2,}/g, ' ').replace(/^[\s,;·—–-]+|[\s,;·—–-]+$/g, '').trim();
    }

    /* ═════════ 🖨 PDF/X-1a en CMJN ═════════ */
    /** RVB (0-255) → CMJN (0-255) : noir par retrait des sous-couleurs, total d’encre limité (en %) */
    function rgbToCmyk(r, g, b, tac = 300) {
        const R = r / 255, G = g / 255, B = b / 255, k = 1 - Math.max(R, G, B);
        if (k >= 0.999) return [0, 0, 0, 255];
        let c = (1 - R - k) / (1 - k), m = (1 - G - k) / (1 - k), y = (1 - B - k) / (1 - k);
        // un noir dense : un peu de couleur sous le noir, comme les imprimeurs (noir riche), dans la limite d’encre
        if (k > 0.85) { const add = (k - 0.85) * 2; c += add * 0.6; m += add * 0.5; y += add * 0.5; }
        const lim = tac / 100, tot = c + m + y + k; if (tot > lim) { const f = Math.max(0, (lim - k) / (c + m + y)); c *= f; m *= f; y *= f; }
        return [c, m, y, k].map(v => Math.round(clamp(v, 0, 1) * 255));
    }
    const PROFILES = {fogra39: {id: 'FOGRA39', info: 'Coated FOGRA39 (ISO 12647-2:2004)', label: 'Papier couché (FOGRA39) — le plus courant en Europe'}, fogra52: {id: 'FOGRA52', info: 'PSO Uncoated v3 (FOGRA52)', label: 'Papier non couché (FOGRA52) — papier mat, livres de texte'}, gracol: {id: 'CGATS21_CRPC6', info: 'GRACoL 2013 (CRPC6)', label: 'GRACoL (imprimeurs nord-américains)'}};
    const pdfStr = s => '(' + String(s).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, '?') + ')';
    const pdfDate = d => `D:${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}${String(d.getUTCSeconds()).padStart(2, '0')}Z`;
    /** pages : [{data: Uint8Array (CMJN, compressé si flate), flate, w, h (pixels), trimW, trimH (points), bleed (points)}] ; meta : {title, author, profile} */
    function pdfx(pages, meta = {}) {
        const enc = new TextEncoder(), parts = []; const offs = []; let len = 0;
        const push = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
        const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
        const stream = (dict, data) => { const u = typeof data === 'string' ? enc.encode(data) : data; push(`<< ${dict} /Length ${u.length} >>\nstream\n`); push(u); push('\nendstream'); };
        const d = meta.date instanceof Date ? meta.date : new Date(), P = PROFILES[meta.profile] || PROFILES.fogra39, title = String(meta.title || 'Document').slice(0, 300);
        const n0 = 5, ids = pages.map((_, i) => n0 + i * 3);
        push('%PDF-1.3\n'); push(new Uint8Array([37, 0xe2, 0xe3, 0xcf, 0xd3, 10]));
        obj(1, () => push(`<< /Type /Catalog /Pages 2 0 R /OutputIntents [3 0 R] >>`));
        obj(2, () => push(`<< /Type /Pages /Kids [${ids.map(n => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`));
        // PDF/X-1a:2001 : l’imprimeur reconnaît la condition d’impression par son nom (registre ICC), sans profil intégré
        obj(3, () => push(`<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier ${pdfStr(P.id)} /OutputCondition ${pdfStr(P.info)} /RegistryName (http://www.color.org) /Info ${pdfStr(P.info)} >>`));
        obj(4, () => push(`<< /Title ${pdfStr(title)}${meta.author ? ` /Author ${pdfStr(meta.author)}` : ''} /Creator (LCNDA, mise en page) /Producer (LCNDA) /CreationDate (${pdfDate(d)}) /ModDate (${pdfDate(d)}) /Trapped /False /GTS_PDFXVersion (PDF/X-1:2001) /GTS_PDFXConformance (PDF/X-1a:2001) >>`));
        const f2 = v => +Number(v).toFixed(2);
        pages.forEach((p, i) => {
            const n = ids[i], b = f2(p.bleed || 0), W = f2(p.trimW + 2 * b), H = f2(p.trimH + 2 * b);
            obj(n, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /BleedBox [0 0 ${W} ${H}] /TrimBox [${b} ${b} ${f2(b + p.trimW)} ${f2(b + p.trimH)}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`));
            obj(n + 1, () => stream(`/Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceCMYK /BitsPerComponent 8${p.flate ? ' /Filter /FlateDecode' : ''}`, p.data));
            obj(n + 2, () => stream('', `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`));
        });
        const total = n0 + pages.length * 3, xref = len, id = Array.from({length: 16}, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('');
        push(`xref\n0 ${total}\n0000000000 65535 f \n${[...Array(total - 1)].map((_, k) => String(offs[k + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${total} /Root 1 0 R /Info 4 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${xref}\n%%EOF\n`);
        const out = new Uint8Array(len); let o = 0; parts.forEach(u => { out.set(u, o); o += u.length; }); return out;
    }

    /* ═════════ ⤒ Un document du traitement de texte → HTML de la mise en page ═════════ */
    const IMG_OK = s => /^media\/[A-Za-z0-9._%\-]{1,240}$/.test(s) || /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(s); // comme srcOk (heritage-layout.js)
    const LY_PS = {title: 'ps-title', subtitle: 'ps-subtitle', h1: 'ps-chapter', h2: 'ps-head', h3: 'ps-name', h4: 'ps-head', h5: 'ps-head', h6: 'ps-head', quote: 'ps-quote', caption: 'ps-caption'};
    function runsHtml(runs) {
        return (runs || []).map(r => {
            if (r.br) return '<br>'; if (r.tab) return ' '; if (r.tc?.k === 'del' || r.img || r.note) return '';
            let h = esc(r.x || r.fieldText || ''); if (!h) return '';
            if (r.sub) h = `<sub>${h}</sub>`; if (r.sup) h = `<sup>${h}</sup>`; if (r.s) h = `<s>${h}</s>`; if (r.u) h = `<u>${h}</u>`; if (r.i) h = `<i>${h}</i>`; if (r.b) h = `<b>${h}</b>`;
            if (r.href && /^https?:/i.test(r.href)) h = `<a href="${esc(r.href)}">${h}</a>`;
            return h;
        }).join('');
    }
    /** doc : {sections: [{blocks}]} (LCNDA_TEXT.readFile) → {html, images: [{src, cap}], tables} */
    function docToHtml(doc) {
        const out = [], images = []; let tables = 0, n = 0;
        const para = b => { const h = runsHtml(b.runs); const ps = LY_PS[b.st] || (b.list ? 'ps-list' : 'ps-body'); return h.replace(/<br>/g, '').trim() ? `<p data-ps="${ps}">${b.list ? (b.list.k === 'ol' ? `${++n}. ` : '• ') : ''}${h}</p>` : ''; };
        const cellHtml = c => (c?.blocks || []).map(b => b.t === 'p' || !b.t ? runsHtml(b.runs) : '').filter(Boolean).join('<br>') || '\u00a0';
        const walk = bs => (bs || []).forEach(b => {
            if (!b.list) n = 0;
            if (b.t === 'p' || (!b.t && b.runs)) { const h = para(b); if (h) out.push(h); (b.runs || []).forEach(r => { if (r.img?.src && IMG_OK(String(r.img.src))) images.push({src: r.img.src, cap: r.img.alt || ''}); }); }
            else if (b.t === 'table' && Array.isArray(b.rows)) {
                tables++; const head = b.head ? 1 : 0, span = c => `${c.cs > 1 ? ` colspan="${Math.min(20, c.cs)}"` : ''}${c.rs > 1 ? ` rowspan="${Math.min(200, c.rs)}"` : ''}`;
                const tr = (row, tag) => `<tr>${row.filter(c => c && !c.merged).map(c => `<${tag}${span(c)}>${cellHtml(c)}</${tag}>`).join('')}</tr>`;
                out.push(`<table>${head ? `<thead>${b.rows.slice(0, head).map(r => tr(r, 'th')).join('')}</thead>` : ''}<tbody>${b.rows.slice(head).map(r => tr(r, 'td')).join('')}</tbody></table>`);
            } else if (b.t === 'img') { if (IMG_OK(String(b.src || ''))) images.push({src: b.src, cap: b.cap || b.alt || ''}); }
            else if (b.t === 'hr') out.push('<p data-ps="ps-body" style="text-align:center">* * *</p>');
            else if (b.blocks) walk(b.blocks);
        });
        (doc?.sections || [{blocks: doc?.blocks}]).forEach(s => walk(s.blocks));
        return {html: out.join(''), images, tables};
    }

    /* ═════════ ¶ Lignes d’un paragraphe (pour les veuves et orphelines) ═════════ */
    /** rects : [{top, left, height}] ; colW : largeur d’une colonne → le nombre de lignes */
    function countLines(rects, colW = 1e9, x0 = 0) {
        const keys = new Set(), byCol = new Map();
        rects.filter(r => r.width > 0.5 && r.height > 0.5).forEach(r => { const col = Math.max(0, Math.floor((r.left - x0 + 1) / colW)); if (!byCol.has(col)) byCol.set(col, []); byCol.get(col).push(r); });
        byCol.forEach((list, col) => { list.sort((a, b) => a.top - b.top); let last = -1e9; list.forEach(r => { if (r.top > last + Math.max(2, r.height * 0.5)) { keys.add(col + ':' + r.top); last = r.top; } }); });
        return keys.size;
    }

    const API = {toRoman, toAlpha, fmtNum, folio, cleanExtra, replaceInHtml, countInHtml, tableHtml, slugOf, xrefTargets, xrefPage, fillXrefs, captionText, rgbToCmyk, pdfx, docToHtml, countLines, PROFILES, STYLES};
    if (typeof module === 'object' && module.exports) module.exports = API;
    if (typeof document === 'undefined') return;
    ext.layoutV1b = API;

    /* ═════════ Dans le navigateur ═════════ */
    API.CSS = '.ly-txt table{border-collapse:collapse;width:100%;margin:0 0 .5em;font-size:inherit}.ly-txt th,.ly-txt td{border:.6pt solid currentColor;padding:.5mm 1.2mm;vertical-align:top;text-align:left}.ly-txt th{font-weight:700;background:rgba(0,0,0,.07)}.ly-txt caption{caption-side:top;text-align:left;font-style:italic;padding:0 0 .8mm}.ly-txt tr{break-inside:avoid}.ly-txt [data-xref]{font-variant-numeric:lining-nums}';
    const BLOCK = 'p,h1,h2,h3,h4,li,blockquote';
    const isHead = el => el && (/^H[1-4]$/.test(el.tagName) || HEAD_PS.test(el.dataset?.ps || ''));
    /** Où couper un texte entre deux blocs chaînés (appelé par splitFit) : tableaux entre deux lignes, veuves, orphelines, titres */
    API.keepFit = ({doc, src, texts, at, part, total, k, measure, host}) => {
        if (!(k > 0 && k < total)) return k;
        const offOf = el => { for (const [n, o] of texts) if (el.contains(n)) return o; return -1; };
        const endOf = el => { let e = -1; for (const [n, o] of texts) if (el.contains(n)) e = o + n.data.length; return e; };
        const inSrc = el => el && el !== src && src.contains(el);
        const k0 = k;
        const node = at(k)[0], el0 = node?.parentElement;
        // ▦ un tableau se coupe entre deux lignes ; une première ligne qui ne tient pas : tout le tableau passe à la suite
        const tr = el0?.closest('tr');
        if (inSrc(tr)) { const rs = offOf(tr), tb = tr.closest('table'), ts = offOf(tb); if (rs >= 0 && rs < k) k = rs > ts ? rs : ts; const body = tr.closest('tbody') || tb; if (k === ts && body && tb.tHead && body.rows?.[0] !== tr && rs > ts) k = rs; return k > 0 ? k : k0; }
        const K = doc.keep; if (!K?.on) return k;
        const lines = (html, pick) => { measure(html); const t = host()?.querySelector('.ly-txt'); if (!t) return 99; const els = [...t.querySelectorAll(BLOCK)].filter(e => !e.querySelector(BLOCK)); const el = pick === 'last' ? els.at(-1) : els[0]; if (!el) return 99; const r = document.createRange(); r.selectNodeContents(el); const cc = parseInt(getComputedStyle(t).columnCount, 10) || 1, tb = t.getBoundingClientRect(); return countLines([...r.getClientRects()], tb.width / cc, tb.left); };
        const blk = el0?.closest(BLOCK);
        if (inSrc(blk)) {
            const bs = offOf(blk), be = endOf(blk);
            if (k > bs && k < be) {
                if (lines(part(null, k), 'last') < K.orphans) k = bs;
                else if (lines(part(k, be), 'first') < K.widows) {
                    let lo = bs, hi = k; // la plus grande coupe qui laisse assez de lignes à la suite
                    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (lines(part(mid, be), 'first') >= K.widows) lo = mid; else hi = mid; }
                    const plain = texts.map(t => t[0].data).join(''); let x = lo; while (x > bs && !/\s/.test(plain[x - 1])) x--;
                    k = x > bs && lines(part(null, x), 'last') >= K.orphans ? x : bs;
                }
            }
        }
        // un titre ne reste jamais seul en bas : il part avec son paragraphe
        if (K.heads !== false) for (let g = 0; g < 4 && k > 0; g++) {
            const cur = at(k)[0]?.parentElement?.closest(BLOCK); if (!inSrc(cur) || offOf(cur) !== k) break;
            const prev = at(k - 1)[0]?.parentElement?.closest(BLOCK); if (!inSrc(prev) || prev === cur || !isHead(prev)) break;
            k = offOf(prev);
        }
        return k > 0 ? k : k0;
    };
    /** Après la coupe : la ligne vide laissée en bas d’un tableau disparaît, l’en-tête du tableau se répète à la suite */
    API.fixSplit = (fit, rest, src, node) => {
        if (!/<t[dhr]\b/i.test(fit + rest)) return {fit, rest};
        const d = document.createElement('div'); d.innerHTML = fit;
        const lastTb = [...d.querySelectorAll('table')].at(-1);
        if (lastTb) { [...lastTb.querySelectorAll('tr')].reverse().some(r => { if ((r.textContent || '').trim()) return true; r.remove(); return false; }); if (!lastTb.querySelector('tr')) lastTb.remove(); fit = d.innerHTML; }
        const tb = node?.parentElement?.closest('table');
        if (tb && src.contains(tb) && tb.tHead && /^\s*<table\b/i.test(rest) && !/^\s*<table\b[^>]*>\s*(<caption[\s\S]*?<\/caption>)?\s*<thead/i.test(rest)) {
            const r = document.createElement('div'); r.innerHTML = rest; const t2 = r.querySelector('table');
            if (t2) { t2.querySelector('caption')?.remove(); t2.querySelector('thead')?.remove(); const th = tb.tHead.cloneNode(true); th.querySelectorAll('tr').forEach(x => x.setAttribute('data-cont', '1')); t2.prepend(th); rest = r.innerHTML; }
        }
        return {fit, rest};
    };
    API.afterResolve = (V, lab) => fillXrefs(V, lab);

    /* ═════════ Les menus et les commandes de l’atelier ═════════ */
    API.MENU = {
        fichier: [['-'], ['v1b_import', '⤒ Importer un texte (Word, ODT, Markdown…)…'], ['v1b_printer', '🖨 Sortie imprimeur (PDF/X, CMJN)…']],
        edition: [['-'], ['v1b_find', '🔍 Rechercher et remplacer…', '⌘F']],
        objet: [['-'], ['v1b_table', '▦ Tableau (insérer, lignes, colonnes)…'], ['v1b_xref', '↪ Renvoi « voir page… »…'], ['v1b_captions', '🏷 Légendes automatiques des photos…']],
        page: [['-'], ['v1b_sections', '🔢 Numérotation par sections (i, ii… puis 1, 2…)…'], ['v1b_keep', '¶ Veuves, orphelines et titres seuls…']],
    };
        const toast = (m, k) => window.LCNDA_APP?.toast?.(m, k);

    function attach(L) {
        const D = () => L.doc(), dialog = o => ext.openDialog(o);
        const isTarget = () => { const t = new Set(); D().pages.forEach(p => p.items.forEach(it => { if (it.next) t.add(it.next); })); D().masters.forEach(m => m.items.forEach(it => { if (it.next) t.add(it.next); })); return t; };
        const textItems = (scope, withMasters) => { const tg = isTarget(), out = []; D().pages.forEach((p, i) => { if (scope === 'page' && i !== L.cur()) return; p.items.forEach(it => { if (it.type === 'text' && !it.auto && !tg.has(it.id) && !it.dyn) out.push({it, page: i}); }); }); if (withMasters) D().masters.forEach(m => m.items.forEach(it => { if (it.type === 'text' && !it.auto) out.push({it, page: -1, master: m.name}); })); return out; };

        /* — 🔍 Rechercher et remplacer — */
        function findDialog() {
            L.stopEditing(); const p = prefs().find || {};
            const dg = dialog({eyebrow: i18n('ÉDITION'), title: i18n('🔍 Rechercher et remplacer'), wide: true, submitLabel: i18n('Remplacer tout'),
                body: `<div class="form-grid lyv1b-grid"><label><span>${esc(i18n('Chercher'))}</span><input name="find" autocomplete="off" required></label><label><span>${esc(i18n('Remplacer par'))}</span><input name="rep" autocomplete="off"></label></div>
                    <div class="lyv1b-row"><label class="checkbox-line"><input type="checkbox" name="cs"${p.cs ? ' checked' : ''}> ${esc(i18n('Majuscules exactes'))}</label><label class="checkbox-line"><input type="checkbox" name="word"${p.word ? ' checked' : ''}> ${esc(i18n('Mot entier'))}</label>
                    <label><span>${esc(i18n('Où'))}</span><select name="scope"><option value="all">${esc(i18n('Tout le document'))}</option><option value="page">${esc(i18n('Cette page'))}</option><option value="masters">${esc(i18n('Tout, gabarits compris'))}</option></select></label></div>
                    <p class="muted" data-lyv1b-count>${esc(i18n('Écris un mot : les endroits trouvés s’affichent ici.'))}</p><ol class="lyv1b-hits" data-lyv1b-hits></ol>`,
                onOpen: d => {
                    const f = d.querySelector('form'), list = d.querySelector('[data-lyv1b-hits]'), cnt = d.querySelector('[data-lyv1b-count]');
                    const opts = () => ({cs: f.cs.checked, word: f.word.checked});
                    const show = () => { const q = f.find.value; list.innerHTML = ''; if (!q.trim()) { cnt.textContent = i18n('Écris un mot : les endroits trouvés s’affichent ici.'); return; }
                        let n = 0; const rows = [];
                        textItems(f.scope.value === 'page' ? 'page' : 'all', f.scope.value === 'masters').forEach(({it, page, master}) => countInHtml(it.html, q, opts()).forEach(h => { n++; if (rows.length < 60) rows.push(`<li><button type="button" class="button small secondary" data-lyv1b-go="${page}" data-lyv1b-id="${esc(it.id)}">${esc(master ? i18n('Gabarit {name}', {name: master}) : i18n('Page {n}', {n: L.folio(page)}))}</button> <span>${esc(h.ctx)}</span></li>`); }));
                        cnt.textContent = n ? i18n('{n} endroit(s) trouvé(s).', {n: String(n)}) : i18n('Rien trouvé.'); list.innerHTML = rows.join(''); };
                    f.addEventListener('input', show); f.addEventListener('change', show);
                    list.addEventListener('click', e => { const b = e.target.closest('[data-lyv1b-go]'); if (!b) return; const pg = Number(b.dataset.lyv1bGo); if (pg >= 0) { L.goPage(pg); L.select([b.dataset.lyv1bId]); } });
                    setTimeout(() => f.find.focus(), 30);
                },
                onSubmit: f => {
                    const q = f.find.value; if (!q.trim()) return false; savePrefs({find: {cs: f.cs.checked, word: f.word.checked}});
                    let n = 0; textItems(f.scope.value === 'page' ? 'page' : 'all', f.scope.value === 'masters').forEach(({it}) => { const r = replaceInHtml(it.html, q, f.rep.value, {cs: f.cs.checked, word: f.word.checked}); if (r.n) { it.html = L.sanitize(r.html); n += r.n; } });
                    if (!n) { L.msg(i18n('Rien trouvé.')); return; }
                    L.commit(i18n('Remplacer « {a} »', {a: q.slice(0, 30)})); L.render(); L.undoable(i18n('{n} remplacement(s) : « {a} » → « {b} ».', {n: String(n), a: q.slice(0, 30), b: f.rep.value.slice(0, 30)}));
                }});
            return dg;
        }

        /* — ▦ Tableaux — */
        const caretCell = () => { const t = L.editEl(); const r = L.restoreRange(); const c = r ? (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement)?.closest('td,th') : null; return t && c && t.contains(c) ? c : null; };
        const syncEdit = () => { const t = L.editEl(); if (t) t.dispatchEvent(new Event('input', {bubbles: true})); };
        function tableOp(op) {
            const c = caretCell(); if (!c) return L.msg(i18n('Clique d’abord dans une case du tableau.'));
            const tr = c.parentElement, tb = c.closest('table'), ci = [...tr.children].indexOf(c), rows = [...tb.querySelectorAll('tr')];
            const blank = tag => { const x = document.createElement(tag); x.textContent = '\u00a0'; return x; };
            if (op === 'row+') { const n = document.createElement('tr'); [...tr.children].forEach(() => n.appendChild(blank('td'))); if (tr.parentElement.tagName === 'THEAD') (tb.tBodies[0] || tb.appendChild(document.createElement('tbody'))).prepend(n); else tr.after(n); }
            else if (op === 'col+') rows.forEach(r => { const ref = r.children[Math.min(ci, r.children.length - 1)]; ref?.after(blank(r.parentElement.tagName === 'THEAD' ? 'th' : 'td')); });
            else if (op === 'row-') { if (rows.length <= 1) tb.remove(); else tr.remove(); }
            else if (op === 'col-') { if (tr.children.length <= 1) tb.remove(); else rows.forEach(r => r.children[ci]?.remove()); }
            else if (op === 'head') { if (tb.tHead) { const th = tb.tHead; const b = tb.tBodies[0] || tb.appendChild(document.createElement('tbody')); [...th.rows].reverse().forEach(r => { [...r.children].forEach(x => { const y = document.createElement('td'); y.innerHTML = x.innerHTML; x.replaceWith(y); }); b.prepend(r); }); th.remove(); } else { const first = tb.querySelector('tr'); if (first) { const th = tb.createTHead(); [...first.children].forEach(x => { const y = document.createElement('th'); y.innerHTML = x.innerHTML; x.replaceWith(y); }); th.appendChild(first); } } }
            syncEdit(); L.msg(i18n('Tableau modifié.'));
        }
        function tableDialog() {
            const inCell = !!caretCell();
            if (inCell) return dialog({eyebrow: i18n('TABLEAU', {ctx: 'table'}), title: i18n('▦ Modifier le tableau'), submitLabel: i18n('Fermer'), onSubmit: () => true,
                body: `<p class="muted">${esc(i18n('Le changement se fait là où est le curseur.'))}</p><div class="lyv1b-row">${[['row+', '＋ Ligne dessous'], ['col+', '＋ Colonne à droite'], ['row-', '− Supprimer la ligne'], ['col-', '− Supprimer la colonne'], ['head', '⇅ Ligne d’en-tête oui / non']].map(([k, l]) => `<button type="button" class="button small secondary" data-lyv1b-top="${k}">${esc(i18n(l))}</button>`).join('')}</div>`,
                onOpen: d => d.addEventListener('click', e => { const b = e.target.closest('[data-lyv1b-top]'); if (b) tableOp(b.dataset.lyv1bTop); })});
            return dialog({eyebrow: i18n('TABLEAU', {ctx: 'table'}), title: i18n('▦ Insérer un tableau'), submitLabel: i18n('Insérer'),
                body: `<div class="form-grid lyv1b-grid"><label><span>${esc(i18n('Lignes'))}</span><input type="number" name="rows" min="1" max="200" value="4"></label><label><span>${esc(i18n('Colonnes'))}</span><input type="number" name="cols" min="1" max="20" value="3"></label>
                    <label><span>${esc(i18n('Titre du tableau (facultatif)'))}</span><input name="caption"></label><label><span>${esc(i18n('Traits'))}</span><select name="lines"><option value="all">${esc(i18n('Toutes les cases'))}</option><option value="rows">${esc(i18n('Seulement entre les lignes'))}</option></select></label></div>
                    <label class="checkbox-line"><input type="checkbox" name="head" checked> ${esc(i18n('Première ligne en en-tête (répétée si le tableau continue dans le bloc suivant)'))}</label>
                    <p class="muted">${esc(i18n('Ensuite : clique dans une case puis Objet → Tableau pour ajouter ou enlever des lignes et des colonnes.'))}</p>`,
                onSubmit: f => {
                    const html = tableHtml(f.rows.value, f.cols.value, {head: f.head.checked, caption: f.caption.value.trim(), lines: f.lines.value});
                    const t = L.editEl();
                    if (t) { const r = L.restoreRange(); const tmp = document.createElement('div'); tmp.innerHTML = html; const node = tmp.firstChild; const blk = r && (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement)?.closest('p,h1,h2,h3,h4,li,blockquote'); if (blk && t.contains(blk)) blk.after(node); else t.appendChild(node); syncEdit(); L.msg(i18n('Tableau inséré.')); return; }
                    const it = L.one();
                    if (it?.type === 'text' && !it.auto) it.html = L.sanitize(String(it.html || '') + html);
                    else { const b = L.box(L.cur()), n = L.textItem({x: b.x, y: b.y, w: b.w, h: Math.min(b.h, 12 + Number(f.rows.value) * 7), html: L.sanitize(html), name: i18n('Tableau')}); L.curList().push(n); L.select([n.id]); }
                    L.commit(i18n('Tableau inséré')); L.render();
                }});
        }

        /* — ↪ Renvois — */
        function xrefDialog() {
            const V = L.resolved(), T = xrefTargets(V), titles = [];
            V.pages.forEach(p => p.items.forEach(it => { if (it.type !== 'text' || it.auto) return; const re = /<(p|h[1-4])\b([^>]*)>([\s\S]*?)<\/\1>/gi; let m; while ((m = re.exec(String(it.html || '')))) { const ps = (m[2].match(/data-ps="([^"]+)"/) || [])[1] || ''; if ((HEAD_PS.test(ps) || /^h/i.test(m[1])) && !/data-cont/.test(m[2])) { const txt = unent(m[3].replace(/<[^>]*>/g, '')).trim(); if (txt && titles.length < 300 && !titles.some(x => x.k === slugOf(txt))) titles.push({k: slugOf(txt), txt}); } } }));
            const photos = []; V.pages.forEach((p, i) => p.items.forEach(it => { if ((it.type === 'frame' || it.type === 'image') && (it.mediaId || it.src) && photos.length < 300) photos.push({k: it.mediaId ? String(it.mediaId) : 'i' + it.id, txt: `${it.srcName || it.name || i18n('Photo')} (${i18n('page {n}', {n: folio(V, i)})})`}); }));
            const pre = prefs().xrefPrefix ?? 'voir page';
            return dialog({eyebrow: i18n('RENVOI'), title: i18n('↪ Renvoi « voir page… »'), submitLabel: i18n('Insérer'),
                body: `<p class="muted">${esc(i18n('Le numéro de page se met à jour tout seul quand les pages bougent.'))}</p>
                    <div class="form-grid one-column lyv1b-grid"><label><span>${esc(i18n('Vers'))}</span><select name="kind"><option value="t">${esc(i18n('Un titre du livre'))}</option><option value="n">${esc(i18n('Une personne (son nom dans le texte)'))}</option><option value="m">${esc(i18n('Une photo'))}</option></select></label>
                    <label data-lyv1b-k="t"><span>${esc(i18n('Titre'))}</span><select name="t">${titles.map(t => `<option value="${esc(t.k)}">${esc(t.txt.slice(0, 80))}</option>`).join('') || `<option value="">${esc(i18n('(aucun titre en style Chapitre, Intertitre ou Nom)'))}</option>`}</select></label>
                    <label data-lyv1b-k="n" hidden><span>${esc(i18n('Nom tel qu’il est écrit dans le livre'))}</span><input name="n" placeholder="Jeanne MAZAUD"></label>
                    <label data-lyv1b-k="m" hidden><span>${esc(i18n('Photo'))}</span><select name="m">${photos.map(t => `<option value="${esc(t.k)}">${esc(t.txt.slice(0, 80))}</option>`).join('') || `<option value="">${esc(i18n('(aucune photo dans le livre)'))}</option>`}</select></label>
                    <label><span>${esc(i18n('Texte avant le numéro'))}</span><input name="pre" value="${esc(pre)}"></label></div><p class="muted" data-lyv1b-prev></p>`,
                onOpen: d => { const f = d.querySelector('form'), up = () => { d.querySelectorAll('[data-lyv1b-k]').forEach(x => { x.hidden = x.dataset.lyv1bK !== f.kind.value; }); const v = key(f); const i = v ? xrefPage(T, v) : -1; d.querySelector('[data-lyv1b-prev]').textContent = v ? (i >= 0 ? i18n('Aujourd’hui : {p}', {p: `${f.pre.value} ${folio(V, i)}`.trim()}) : i18n('Pas encore trouvé dans le livre : le renvoi affichera « ? ».')) : ''; }; f.addEventListener('input', up); f.addEventListener('change', up); up(); },
                onSubmit: f => {
                    const v = key(f); if (!v) return false; savePrefs({xrefPrefix: f.pre.value});
                    const html = `${f.pre.value ? esc(f.pre.value) + ' ' : ''}<span data-xref="${esc(v)}">?</span>`;
                    const t = L.editEl();
                    if (t) { const r = L.restoreRange(); if (r && t.contains(r.startContainer)) { r.collapse(false); const tmp = document.createElement('span'); tmp.innerHTML = html; const frag = document.createDocumentFragment(); [...tmp.childNodes].forEach(x => frag.appendChild(x)); r.insertNode(frag); } else t.insertAdjacentHTML('beforeend', `<p data-ps="ps-body">${html}</p>`); syncEdit(); L.stopEditing(i18n('Renvoi inséré')); return; }
                    const it = L.one(); if (it?.type !== 'text' || it.auto) { L.msg(i18n('Choisis un bloc de texte, ou clique dans le texte, puis recommence.')); return false; }
                    it.html = L.sanitize(String(it.html || '').replace(/(<\/p>)\s*$/i, (m, end) => ` (${html})${end}`) || `<p data-ps="ps-body">${html}</p>`); L.commit(i18n('Renvoi inséré')); L.render();
                }});
            function key(f) { const k = f.kind.value, raw = k === 'n' ? slugOf(f.n.value) : f[k].value; return raw && /^[a-z0-9_-]{1,60}$/i.test(raw) ? `${k}:${raw}` : ''; }
        }

        /* — 🏷 Légendes automatiques — */
        async function captionsDialog() {
            const pics = []; D().pages.forEach((p, i) => p.items.forEach(it => { if ((it.type === 'frame' || it.type === 'image') && Number(it.mediaId) > 0) pics.push({it, page: i, list: p.items}); }));
            const selIds = new Set(L.selIds()), mine = pics.filter(x => selIds.has(x.it.id));
            if (!pics.length) return L.msg(i18n('Aucune photo de la base dans ce livre (les légendes viennent des fiches des photos).'));
            const p = prefs();
            return dialog({eyebrow: i18n('LÉGENDES'), title: i18n('🏷 Légendes automatiques des photos'), submitLabel: i18n('Créer les légendes'),
                body: `<p class="muted">${esc(i18n('D’après chaque photo de la base : les personnes reconnues, la date, le lieu. Les personnes vivantes ou confidentielles ne sont jamais nommées.'))}</p>
                    <div class="form-grid one-column lyv1b-grid"><label><span>${esc(i18n('Modèle'))}</span><input name="tpl" value="${esc(p.capTpl || '{personnes}, {lieu}, {date}')}"></label>
                    <p class="muted">${esc(i18n('Mots possibles : {titre}, {personnes}, {lieu}, {date}. Ce qui manque disparaît avec sa virgule.'))}</p>
                    <label><span>${esc(i18n('Photos'))}</span><select name="scope">${mine.length ? `<option value="sel">${esc(i18n('Les photos choisies ({n})', {n: String(mine.length)}))}</option>` : ''}<option value="all">${esc(i18n('Toutes les photos du livre ({n})', {n: String(pics.length)}))}</option></select></label>
                    <label><span>${esc(i18n('Place'))}</span><select name="pos"><option value="below">${esc(i18n('Sous la photo'))}</option><option value="above">${esc(i18n('Au-dessus de la photo'))}</option></select></label></div>`,
                onSubmit: async f => {
                    const list = f.scope.value === 'sel' ? mine : pics, tpl = f.tpl.value.trim() || '{personnes}, {lieu}, {date}'; savePrefs({capTpl: tpl});
                    let r; try { r = await L.api('layout_captions', {ids: [...new Set(list.map(x => x.it.mediaId))].join(',')}); } catch (e) { toast(e.message, 'error'); return false; }
                    const caps = r?.captions || {}, map = {...(D().capmap || {})}; let made = 0, hidden = 0;
                    list.forEach(({it, list: items}) => {
                        const c = caps[String(it.mediaId)]; if (!c) return; hidden += c.hidden || 0;
                        const txt = captionText(tpl, c); if (!txt) return;
                        const html = `<p data-ps="ps-caption">${esc(txt)}</p>`, old = map[it.id] && items.find(x => x.id === map[it.id]);
                        if (old) { old.html = html; old.x = it.x; old.w = it.w; old.y = f.pos.value === 'above' ? Math.max(0, it.y - old.h - 1.5) : it.y + it.h + 1.5; }
                        else { const n = L.textItem({x: it.x, w: it.w, h: 8, y: f.pos.value === 'above' ? Math.max(0, it.y - 9.5) : it.y + it.h + 1.5, html, layer: it.layer, name: i18n('Légende auto')}); items.push(n); map[it.id] = n.id; }
                        made++;
                    });
                    D().capmap = map;
                    if (!made) { L.msg(i18n('Rien à écrire : ces photos n’ont ni personnes, ni date, ni lieu.')); return; }
                    L.commit(i18n('Légendes automatiques')); L.render();
                    L.undoable(i18n('{n} légende(s) écrite(s).', {n: String(made)}) + (hidden ? ' ' + i18n('{n} personne(s) vivante(s) ou confidentielle(s) non nommée(s).', {n: String(hidden)}) : ''));
                }});
        }

        /* — ⤒ Importer un texte — */
        function importDialog() {
            const TX = window.LCNDA_TEXT; if (!TX?.readFile) return L.msg(i18n('Le traitement de texte n’est pas chargé : réessaie dans un instant.'));
            return dialog({eyebrow: i18n('IMPORTER'), title: i18n('⤒ Importer un texte'), submitLabel: i18n('Importer'),
                body: `<p class="muted">${esc(i18n('Word (.docx), OpenDocument (.odt), Markdown (.md), RTF ou texte : les titres deviennent des chapitres et des intertitres, les tableaux restent des tableaux, le texte coule sur de nouvelles pages.'))}</p>
                    <div class="form-grid one-column lyv1b-grid"><label><span>${esc(i18n('Fichier'))}</span><input type="file" name="file" accept=".docx,.odt,.md,.markdown,.txt,.rtf,.html,.htm" required></label>
                    <label><span>${esc(i18n('Où'))}</span><select name="where"><option value="after">${esc(i18n('Après cette page'))}</option><option value="end">${esc(i18n('À la fin du livre'))}</option></select></label></div>`,
                onSubmit: async f => {
                    const file = f.file.files?.[0]; if (!file) return false;
                    let res; try { res = await TX.readFile(file.name, await file.arrayBuffer()); } catch (e) { toast(i18n('Ce fichier n’a pas pu être lu : {e}', {e: e.message}), 'error'); return false; }
                    const doc = res?.doc || res; const {html, images, tables} = docToHtml(doc);
                    if (!html && !images.length) { toast(i18n('Ce fichier ne contient pas de texte.'), 'error'); return false; }
                    L.stopEditing(); const d = D(), at = f.where.value === 'end' ? d.pages.length : L.cur() + 1, master = d.pages[L.cur()]?.master || d.masters[0]?.id || '';
                    const np = {id: L.nid('p'), master, items: []}; d.pages.splice(at, 0, np);
                    const b = L.box(at), fr = L.textItem({x: b.x, y: b.y, w: b.w, h: b.h, html: L.sanitize(html || '<p data-ps="ps-body"><br></p>'), name: i18n('Texte importé')}); np.items.push(fr);
                    let after = at;
                    images.forEach(im => { const pg = {id: L.nid('p'), master, items: []}; d.pages.splice(++after, 0, pg); const bb = L.box(after); pg.items.push(L.shapeItem('frame', {x: bb.x, y: bb.y, w: bb.w, h: bb.h - (im.cap ? 14 : 0), src: im.src, srcName: im.cap || i18n('Image'), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Image importée')})); if (im.cap) pg.items.push(L.textItem({x: bb.x, y: bb.y + bb.h - 12, w: bb.w, h: 12, html: `<p data-ps="ps-caption">${esc(im.cap)}</p>`, name: i18n('Légende')})); });
                    L.commit(i18n('Texte importé : {name}', {name: file.name})); L.goPage(at); L.select([fr.id]);
                    await L.autoflow();
                    L.undoable(i18n('« {name} » importé ({t} tableau(x), {i} image(s)).', {name: file.name, t: String(tables), i: String(images.length)}));
                }});
        }

        /* — 🔢 Sections — */
        function sectionsDialog() {
            L.stopEditing(); const d = D(); let secs = (d.sections || []).map(s => ({...s}));
            const opt = st => STYLES.map(s => `<option value="${s}"${s === st ? ' selected' : ''}>${esc(i18n({arabic: '1, 2, 3', roman: 'i, ii, iii', ROMAN: 'I, II, III', alpha: 'a, b, c', ALPHA: 'A, B, C', none: 'sans numéro'}[s]))}</option>`).join('');
            const rows = () => secs.map((s, j) => `<div class="lyv1b-sec" data-j="${j}"><label><span>${esc(i18n('À partir de la page'))}</span><input type="number" min="1" max="${d.pages.length}" data-f="at" value="${s.at + 1}"></label><label><span>${esc(i18n('Chiffres'))}</span><select data-f="style">${opt(s.style)}</select></label><label><span>${esc(i18n('Commence à'))}</span><input type="number" min="1" max="9999" data-f="start" value="${s.start}"></label><label><span>${esc(i18n('Devant', {ctx: 'before'}))}</span><input data-f="prefix" maxlength="12" value="${esc(s.prefix || '')}" placeholder="A-"></label><button type="button" class="button small secondary" data-lyv1b-del="${j}" aria-label="${esc(i18n('Retirer'))}">✕</button></div>`).join('') || `${window.LCNDA_APP.empty(i18n('Aucune section : les pages sont numérotées 1, 2, 3… d’un bout à l’autre.'))}`;
            return dialog({eyebrow: i18n('PAGES'), title: i18n('🔢 Numérotation par sections'), wide: true, submitLabel: i18n('Enregistrer'),
                body: `<p class="muted">${esc(i18n('Comme dans les livres : les pages du début (titre, préface, sommaire) en chiffres romains, puis le récit à partir de 1. Le folio, le sommaire, l’index et les renvois suivent.'))}</p>
                    <div class="lyv1b-row"><button type="button" class="button small" data-lyv1b-preset>${esc(i18n('Pages du début en i, ii, iii… puis 1 à partir de la page {n}', {n: String(L.cur() + 1)}))}</button><button type="button" class="button small secondary" data-lyv1b-add>${esc(i18n('＋ Nouvelle section à cette page'))}</button></div>
                    <div data-lyv1b-secs>${rows()}</div><p class="muted" data-lyv1b-sprev></p>`,
                onOpen: dg => {
                    const box = dg.querySelector('[data-lyv1b-secs]'), prev = dg.querySelector('[data-lyv1b-sprev]');
                    const read = () => { box.querySelectorAll('[data-j]').forEach(r => { const s = secs[Number(r.dataset.j)]; r.querySelectorAll('[data-f]').forEach(x => { const k = x.dataset.f; s[k] = k === 'at' ? Math.max(0, Number(x.value) - 1) : k === 'start' ? Math.max(1, Number(x.value) || 1) : x.value; }); }); };
                    const show = () => { const t = {...d, sections: cleanExtra({sections: secs}).sections || []}; prev.textContent = i18n('Aperçu : {list}', {list: d.pages.slice(0, 14).map((_, i) => folio(t, i) || '—').join(' · ') + (d.pages.length > 14 ? ' …' : '')}); };
                    dg.addEventListener('input', () => { read(); show(); }); dg.addEventListener('change', () => { read(); show(); });
                    dg.addEventListener('click', e => {
                        if (e.target.closest('[data-lyv1b-preset]')) { secs = [{at: 0, style: 'roman', start: 1, prefix: ''}, ...(L.cur() > 0 ? [{at: L.cur(), style: 'arabic', start: 1, prefix: ''}] : [])]; }
                        else if (e.target.closest('[data-lyv1b-add]')) { read(); secs.push({at: L.cur(), style: 'arabic', start: 1, prefix: ''}); }
                        else if (e.target.closest('[data-lyv1b-del]')) { read(); secs.splice(Number(e.target.closest('[data-lyv1b-del]').dataset.lyv1bDel), 1); }
                        else return;
                        box.innerHTML = rows(); show();
                    });
                    show();
                },
                onSubmit: () => { const c = cleanExtra({sections: secs}).sections; if (c?.length) D().sections = c; else delete D().sections; L.commit(i18n('Numérotation par sections')); L.render(); }});
        }

        /* — ¶ Veuves et orphelines — */
        function keepDialog() {
            const k = D().keep || {on: false, orphans: 2, widows: 2, heads: true};
            return dialog({eyebrow: i18n('PAGES'), title: i18n('¶ Veuves, orphelines et titres seuls'), submitLabel: i18n('Enregistrer'),
                body: `<p class="muted">${esc(i18n('Quand un texte passe d’un bloc à l’autre (texte chaîné) : pas une ligne seule en bas (orpheline) ni en haut (veuve), et un titre part toujours avec son paragraphe.'))}</p>
                    <label class="checkbox-line"><input type="checkbox" name="on"${k.on ? ' checked' : ''}> ${esc(i18n('Activer pour ce livre'))}</label>
                    <div class="form-grid lyv1b-grid"><label><span>${esc(i18n('Lignes au moins en bas (orphelines)'))}</span><input type="number" name="orphans" min="1" max="5" value="${k.orphans}"></label><label><span>${esc(i18n('Lignes au moins en haut (veuves)'))}</span><input type="number" name="widows" min="1" max="5" value="${k.widows}"></label></div>
                    <label class="checkbox-line"><input type="checkbox" name="heads"${k.heads !== false ? ' checked' : ''}> ${esc(i18n('Un titre ne reste jamais seul en bas d’un bloc'))}</label>`,
                onSubmit: f => { D().keep = cleanExtra({keep: {on: f.on.checked, orphans: f.orphans.value, widows: f.widows.value, heads: f.heads.checked}}).keep; L.commit(i18n('Veuves et orphelines')); L.render(); L.msg(f.on.checked ? i18n('¶ Veuves et orphelines : réglées.') : i18n('¶ Veuves et orphelines : arrêté.')); }});
        }

        /* — 🖨 Sortie imprimeur (PDF/X-1a) — */
        async function deflate(u8) {
            if (typeof CompressionStream === 'undefined') return null;
            const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(u8); w.close();
            return new Uint8Array(await new Response(cs.readable).arrayBuffer());
        }
        async function printerPdf({profile = 'fogra39', tac = 300, dpi = 300, onStep} = {}) {
            const K = ext.layoutKit, PA = ext.layoutPdfA; if (!K?.pageHtml || !PA?.inline) throw new Error(i18n('la mise en page n’est pas chargée'));
            const doc = K.resolveDoc(L.docForExport()), css = K.BASE_CSS + K.docCss(doc, '.lyfo') + PA.fontsCss() + '.lyfo .ly-page{margin:0;box-shadow:none}', cache = new Map(), pages = [], k = dpi / 96;
            const bleedMm = Number(doc.page.bleed) || 0; let vivid = 0, all = 0;
            for (let i = 0; i < doc.pages.length; i++) {
                onStep?.(i / doc.pages.length);
                const PS = K.pageSize(doc, i), W = Math.max(1, K.px(PS.w)), H = Math.max(1, K.px(PS.h));
                const wrap = document.createElement('div'); wrap.className = 'lyfo'; wrap.innerHTML = K.pageHtml(doc, i, {print: true, preview: true, keyPrefix: 'x' + i});
                await PA.inline(wrap, cache); const st = document.createElement('style'); st.textContent = css; wrap.prepend(st);
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${new XMLSerializer().serializeToString(wrap)}</foreignObject></svg>`;
                const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
                try { await img.decode(); } catch (_) { throw new Error(i18n('la page {n} n’a pas pu être dessinée', {n: String(i + 1)})); }
                const pw = Math.round(W * k), ph = Math.round(H * k), bp = Math.round(bleedMm / 25.4 * dpi);
                const cv = document.createElement('canvas'); cv.width = pw + 2 * bp; cv.height = ph + 2 * bp; const g = cv.getContext('2d');
                g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, bp, bp, pw, ph);
                if (bp) { // fond perdu : les bords de la page prolongés (une photo à fond perdu continue au-delà du trait de coupe)
                    g.drawImage(cv, bp, bp, pw, 1, bp, 0, pw, bp); g.drawImage(cv, bp, bp + ph - 1, pw, 1, bp, bp + ph, pw, bp);
                    g.drawImage(cv, bp, 0, 1, cv.height, 0, 0, bp, cv.height); g.drawImage(cv, bp + pw - 1, 0, 1, cv.height, bp + pw, 0, bp, cv.height);
                }
                const px = g.getImageData(0, 0, cv.width, cv.height).data, out = new Uint8Array(cv.width * cv.height * 4);
                for (let p = 0, q = 0; p < px.length; p += 4, q += 4) {
                    const r = px[p], gg = px[p + 1], b = px[p + 2], c = rgbToCmyk(r, gg, b, tac); out[q] = c[0]; out[q + 1] = c[1]; out[q + 2] = c[2]; out[q + 3] = c[3];
                    if ((p & 63) === 0) { all++; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx > 200 && mx - mn > 170 && (b > r + 60 || gg > r + 60)) vivid++; } // bleus et verts très vifs : plus ternes en quadri
                }
                const z = await deflate(out);
                pages.push({data: z || out, flate: !!z, w: cv.width, h: cv.height, trimW: PS.w * 72 / 25.4, trimH: PS.h * 72 / 25.4, bleed: bleedMm * 72 / 25.4});
                await new Promise(r => setTimeout(r, 0));
            }
            onStep?.(1);
            return {blob: new Blob([pdfx(pages, {title: doc.info?.title || L.docName(), author: doc.info?.author, profile})], {type: 'application/pdf'}), vivid: all ? vivid / all : 0};
        }
        async function runPrinter(file, o) {
            L.msg(i18n('🖨 PDF imprimeur : dessin des pages…'));
            try {
                const {blob, vivid} = await printerPdf({...o, onStep: p => L.msg(i18n('🖨 PDF imprimeur : dessin des pages… {n} %', {n: Math.round(p * 100)}))});
                L.download(file || `${L.slug(L.docName())}-imprimeur.pdf`, blob);
                L.msg(i18n('🖨 PDF/X-1a prêt ({n} Mo).', {n: (blob.size / 1048576).toFixed(1).replace('.', ',')}) + (vivid > 0.02 ? ' ' + i18n('⚠️ Des couleurs très vives (bleus, verts) seront un peu plus ternes à l’impression.') : ''));
            } catch (e) { L.msg(''); toast(i18n('PDF imprimeur impossible : {e}', {e: e.message}), 'error'); }
        }
        function printerDialog() {
            L.stopEditing(); const p = prefs().printer || {}, bleed = Number(D().page.bleed) || 0;
            return dialog({eyebrow: i18n('SORTIE IMPRIMEUR'), title: i18n('🖨 PDF pour l’imprimeur (PDF/X-1a, CMJN)'), wide: true, submitLabel: i18n('Créer le PDF'),
                body: `<div class="lyv1b-help"><p>${esc(i18n('Un imprimeur n’utilise pas les couleurs de l’écran (rouge, vert, bleu) mais quatre encres : cyan, magenta, jaune et noir (CMJN, « quadri »). Ce PDF est déjà converti, dans la norme qu’ils demandent (PDF/X-1a).'))}</p>
                    <p>${esc(i18n('Le fond perdu ({n} mm) : ce qui touche le bord de la page dépasse un peu, pour ne pas avoir de liseré blanc après la coupe. Réglage dans Fichier → Format du document.', {n: String(bleed).replace('.', ',')}))}</p>
                    <p>${esc(i18n('Demande à ton imprimeur son papier (couché ou non) et sa limite d’encre : c’est souvent 300 % en couché, 260 % à 280 % en non couché.'))}</p></div>
                    <div class="form-grid lyv1b-grid"><label><span>${esc(i18n('Papier'))}</span><select name="profile">${Object.entries(PROFILES).map(([k, v]) => `<option value="${k}"${k === (p.profile || 'fogra39') ? ' selected' : ''}>${esc(i18n(v.label))}</option>`).join('')}</select></label>
                    <label><span>${esc(i18n('Limite d’encre'))}</span><select name="tac">${[340, 320, 300, 280, 260, 240].map(v => `<option value="${v}"${v === (p.tac || 300) ? ' selected' : ''}>${v} %</option>`).join('')}</select></label>
                    <label><span>${esc(i18n('Finesse'))}</span><select name="dpi">${[[200, '200 points par pouce (plus léger)'], [300, '300 points par pouce (conseillé)']].map(([v, l]) => `<option value="${v}"${v === (p.dpi || 300) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label></div>
                    <p class="muted">${esc(i18n('Les pages sont dessinées en image (comme le PDF/A) : le texte n’est plus modifiable dans le PDF, mais il s’imprime exactement comme à l’écran.'))}</p>`,
                onSubmit: f => { const o = {profile: f.profile.value, tac: Number(f.tac.value), dpi: Number(f.dpi.value)}; savePrefs({printer: o}); runPrinter('', o); }});
        }

        const cmds = {v1b_find: findDialog, v1b_table: tableDialog, v1b_xref: xrefDialog, v1b_captions: captionsDialog, v1b_import: importDialog, v1b_sections: sectionsDialog, v1b_keep: keepDialog, v1b_printer: printerDialog,
            v1b_rowadd: () => tableOp('row+'), v1b_coladd: () => tableOp('col+'), v1b_rowdel: () => tableOp('row-'), v1b_coldel: () => tableOp('col-')};
        const exportFormat = () => ({id: 'printer', label: '🖨 ' + i18n('Imprimeur (PDF/X)'), hint: i18n('CMJN, fond perdu, pour un imprimeur'), ext: 'pdf', quality: false, run: o => runPrinter(o.filename, prefs().printer || {})});
        return {cmds, exportFormat, printerPdf};
    }
    API.attach = attach;

    if (!document.getElementById('ly-v1b-css')) { const st = document.createElement('style'); st.id = 'ly-v1b-css';
        st.textContent = '.lyv1b-grid label{display:grid;gap:4px}.lyv1b-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.lyv1b-row label{display:grid;gap:4px}.lyv1b-hits{max-height:40vh;overflow:auto;margin:6px 0;padding:0 0 0 1.4em;display:grid;gap:4px}.lyv1b-hits li{overflow-wrap:anywhere}'
            + '.lyv1b-sec{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr)) auto;gap:8px;align-items:end;padding:8px 0;border-bottom:1px solid var(--line,#ccc)}.lyv1b-sec label{display:grid;gap:4px;min-width:0}.lyv1b-sec input,.lyv1b-sec select{min-width:0;width:100%}'
            + '.lyv1b-help{border:1px solid var(--ink,#111);background:var(--panel,#fff);box-shadow:3px 3px 0 #1473e6;padding:12px;margin:0 0 12px}.lyv1b-help p{margin:0 0 6px}.lyv1b-help p:last-child{margin:0}';
        document.head.appendChild(st); }
})(typeof window !== 'undefined' ? window : globalThis);
