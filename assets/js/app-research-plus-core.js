/**
 * 📚 Atelier de recherche, la suite — le calcul seul, sans page (utilisable par Node : tests/test-atelier-recherche-suite.js).
 * L'écran : heritage-research-plus.js ; le serveur : lib/atelier_plus.php ; la maquette : docs/design/atelier-recherche-suite.html.
 *
 *  - 🎨 styles de citation : ISO 690 (à la française), Chicago (notes et bibliographie), APA (7e éd.). Écrits ici à la main d'après
 *    les règles publiées de chaque style (norme ISO 690:2021, Chicago Manual of Style 17e éd., APA Publication Manual 7e éd.) :
 *    aucun fichier de style CSL ni citeproc-js n'est livré, rien n'est cherché sur internet ;
 *  - 📋 lire une bibliographie collée (lignes à la française, APA, Chicago ; RIS ; BibTeX) ;
 *  - 👯 doublons, 💡 références voisines, 📎 quel PDF va avec quelle référence, 📅 rétroplanning, 📊 lectures par mois,
 *    🏛 la visite aux archives, 🕸 la carte des liens (placement), 🧑‍🏫 la copie hors ligne pour un relecteur.
 */
(function (root) {
    'use strict';
    const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/\p{Mn}+/gu, '').toLowerCase();
    const words = s => fold(s).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !STOP.has(w));
    const STOP = new Set(['les', 'des', 'une', 'aux', 'dans', 'pour', 'par', 'sur', 'avec', 'the', 'and', 'for', 'from', 'with', 'von', 'und', 'der', 'die', 'das', 'del', 'los', 'las', 'pdf', 'scan']);
    const yearOf = d => String(d?.year || d?.date || '').match(/\d{3,4}/)?.[0] || '';

    /* ═════════ 🎨 styles de citation ═════════ */
    const STYLES = [
        ['fr', 'À la française (celui de l’app)'], ['iso690', 'ISO 690'], ['chicago', 'Chicago (notes et bibliographie)'], ['apa', 'APA (7e édition)'],
    ];
    const AUTH_ROLES = ['auteur', 'graveur', 'photographe', 'illustrateur', 'autre'];
    function writer(mode) {
        const html = mode === true || mode === 'html', md = mode === 'md';
        return {it: t => t ? (html ? `<i>${escH(t)}</i>` : md ? `*${t}*` : String(t)) : '', tx: t => t ? (html ? escH(t) : String(t)) : '', html};
    }
    const people = (d, roles) => (d.creators || []).filter(c => c && (c.last || c.first) && (!roles || roles.includes(c.role || 'auteur')));
    const initials = first => String(first || '').split(/[\s-]+/).filter(Boolean).map(p => p[0].toUpperCase() + '.').join(' ');
    const joinList = (list, last, two = last) => list.length <= 1 ? (list[0] || '') : list.length === 2 ? list.join(two) : list.slice(0, -1).join(', ') + last + list[list.length - 1];
    const endDot = s => /[.!?…]$/.test(s) ? s : s + '.';
    const doiUrl = doi => doi ? 'https://doi.org/' + String(doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, '') : '';

    /** une référence {title, data} dans un style ; mode : true (HTML), 'md', false (texte) ; note : la forme « note de bas de page » (Chicago) */
    function formatRef(style, ref, mode = true, {note = false, page = ''} = {}) {
        const d = ref.data || {}, {it, tx} = writer(mode), title = ref.title || '';
        const y = yearOf(d), kind = d.kind || 'livre';
        const auth = people(d, AUTH_ROLES), dir = people(d, ['dir']);
        const pg = page ? String(page) : '';
        if (style === 'iso690') {
            const nm = c => [c.last ? c.last.toLocaleUpperCase('fr-FR') : '', c.first].filter(Boolean).join(', ');
            const A = auth.length > 3 ? nm(auth[0]) + ' et al.' : joinList(auth.map(nm), ' et ');
            const D = dir.length ? joinList(dir.map(nm), ' et ') + ' (dir.)' : '';
            const pub = [d.place && d.publisher ? `${d.place} : ${d.publisher}` : (d.place || d.publisher), y].filter(Boolean).join(', ');
            let parts;
            switch (kind) {
                case 'article': case 'presse': parts = [A && tx(A) + '.', tx(endDot(title)), it(d.container) + '.', [y, d.volume && 'vol. ' + d.volume, d.issue && 'n° ' + d.issue, (pg || d.pages) && 'p. ' + (pg || d.pages)].filter(Boolean).map(tx).join(', ') + '.']; break;
                case 'chapitre': parts = [A && tx(A) + '.', tx(endDot(title)), 'In : ' + [D && tx(D), it(d.container)].filter(Boolean).join('. ') + '.', tx(pub) + ((pg || d.pages) ? tx(', p. ' + (pg || d.pages)) : '') + '.']; break;
                case 'these': parts = [A && tx(A) + '.', it(title) + '.', tx('Thèse de doctorat') + '.', tx(pub) + '.']; break;
                case 'archive': parts = [tx(d.archive) + (d.call_number ? tx(', ' + d.call_number) : '') + '.', tx(endDot(title)), (d.date || y) && tx(endDot(String(d.date || y)))]; break;
                case 'web': parts = [A && tx(A) + '.', it(title) + ' ' + tx('[en ligne]') + '.', d.container && tx(endDot(d.container)), y && tx(y + '.'), d.accessed && tx(`[Consulté le ${d.accessed}].`), d.url && tx('Disponible à l’adresse : ' + d.url)]; break;
                default: parts = [(A || D) && tx(A || D) + '.', it(title) + '.', d.edition && tx(endDot(d.edition)), pub && tx(pub + '.'), (pg || d.pages) && tx((pg ? 'p. ' + pg : d.pages + (/\d$/.test(d.pages) ? ' p.' : '')) + '.'), d.isbn && tx('ISBN ' + d.isbn + '.')];
            }
            let out = parts.filter(Boolean).join(' ').replace(/\.\./g, '.').trim();
            if (d.doi) out += ' ' + tx('DOI : ' + d.doi + '.');
            return out;
        }
        if (style === 'chicago') {
            const inv = (c, i) => i === 0 ? [c.last, c.first].filter(Boolean).join(', ') : [c.first, c.last].filter(Boolean).join(' ');
            const dirN = c => [c.first, c.last].filter(Boolean).join(' ');
            const q = t => `“${t}”`;
            if (note) {
                const A = auth.length > 3 ? dirN(auth[0]) + ' et al.' : joinList(auth.map(dirN), ', and ', ' and ');
                const pages = pg || '';
                switch (kind) {
                    case 'article': case 'presse': return [A && tx(A) + ',', tx(q(title + ',')), it(d.container), tx([d.volume, d.issue && 'no. ' + d.issue].filter(Boolean).join(', ')), y && tx(`(${y})`) + (pages ? tx(': ' + pages) : ''), ].filter(Boolean).join(' ') + '.';
                    case 'chapitre': return [A && tx(A) + ',', tx(q(title + ',')), 'in ' + it(d.container) + (dir.length ? tx(', ed. ' + joinList(dir.map(dirN), ', and ', ' and ')) : ''), tx(`(${[d.place && d.publisher ? d.place + ': ' + d.publisher : d.place || d.publisher, y].filter(Boolean).join(', ')})`) + (pages ? tx(', ' + pages) : '')].filter(Boolean).join(' ') + '.';
                    case 'archive': return [tx(q(title + ',')), (d.date || y) && tx(String(d.date || y) + ','), tx([d.call_number, d.archive].filter(Boolean).join(', '))].filter(Boolean).join(' ') + '.';
                    case 'web': return [A && tx(A) + ',', tx(q(title + ',')), it(d.container) + (d.container ? ',' : ''), y && tx(y + ','), d.url && tx(d.url)].filter(Boolean).join(' ').replace(/,$/, '') + '.';
                    default: return [A && tx(A) + ',', it(title), tx(`(${[d.place && d.publisher ? d.place + ': ' + d.publisher : d.place || d.publisher, y].filter(Boolean).join(', ')})`) + (pages ? tx(', ' + pages) : '')].filter(Boolean).join(' ') + '.';
                }
            }
            const A = auth.length > 10 ? auth.slice(0, 7).map(inv).join(', ') + ', et al.' : joinList(auth.map(inv), ', and ', ', and ').replace(/^([^,]+, [^,]+), and /, '$1, and ');
            const A2 = auth.length === 2 ? `${inv(auth[0], 0)}, and ${inv(auth[1], 1)}` : A;
            const pubC = [d.place && d.publisher ? `${d.place}: ${d.publisher}` : (d.place || d.publisher), y].filter(Boolean).join(', ');
            let out;
            switch (kind) {
                case 'article': case 'presse': out = [A2 && tx(endDot(A2)), tx(q(endDot(title))), it(d.container) + tx([d.volume && ' ' + d.volume, d.issue && ', no. ' + d.issue].filter(Boolean).join('')) + (y ? tx(` (${y})`) : '') + (d.pages ? tx(': ' + d.pages) : '') + '.']; break;
                case 'chapitre': out = [A2 && tx(endDot(A2)), tx(q(endDot(title))), 'In ' + it(d.container) + (dir.length ? tx(', edited by ' + joinList(dir.map(dirN), ', and ', ' and ')) : '') + (d.pages ? tx(', ' + d.pages) : '') + '.', pubC && tx(pubC + '.')]; break;
                case 'these': out = [A2 && tx(endDot(A2)), tx(q(endDot(title))), tx(['PhD diss.', d.publisher, y].filter(Boolean).join(', ') + '.')]; break;
                case 'archive': out = [tx(q(endDot(title))), (d.date || y) && tx(endDot(String(d.date || y))), tx(endDot([d.call_number, d.archive].filter(Boolean).join('. ')))]; break;
                case 'web': out = [A2 && tx(endDot(A2)), tx(q(endDot(title))), d.container && it(d.container) + '.', y && tx(y + '.'), d.accessed && tx(`Accessed ${d.accessed}.`), d.url && tx(d.url + '.')]; break;
                default: out = [(A2 || (dir.length && joinList(dir.map(inv), ', and ') + ', ed.')) && tx(endDot(A2 || joinList(dir.map(inv), ', and ') + ', ed.')), it(title) + '.', d.edition && tx(endDot(d.edition)), pubC && tx(pubC + '.')];
            }
            let s = out.filter(Boolean).join(' ').replace(/\.\./g, '.');
            if (d.doi) s += ' ' + tx(doiUrl(d.doi) + '.');
            return s;
        }
        if (style === 'apa') {
            const nm = c => [c.last, initials(c.first)].filter(Boolean).join(', ');
            const A = auth.length > 20 ? auth.slice(0, 19).map(nm).join(', ') + ', … ' + nm(auth[auth.length - 1]) : joinList(auth.map(nm), ', & ', ', & ');
            const D = dir.length ? joinList(dir.map(nm), ', & ', ', & ') + (dir.length > 1 ? ' (Eds.)' : ' (Ed.)') : '';
            const who = A || D;
            const date = `(${y || 'n.d.'}).`;
            const tail = d.doi ? tx(' ' + doiUrl(d.doi)) : (d.url ? tx(' ' + d.url) : '');
            let s;
            switch (kind) {
                case 'article': case 'presse': s = [who && tx(endDot(who)), tx(date), tx(endDot(title)), it(d.container) + (d.volume ? ', ' + it(d.volume) : '') + (d.issue ? tx(`(${d.issue})`) : '') + (d.pages ? tx(', ' + d.pages) : '') + '.'].filter(Boolean).join(' ') + tail; break;
                case 'chapitre': { const eds = dir.map(c => [initials(c.first), c.last].filter(Boolean).join(' ')); s = [A && tx(endDot(A)), tx(date), tx(endDot(title)), 'In ' + (eds.length ? tx(joinList(eds, ', & ', ' & ') + (eds.length > 1 ? ' (Eds.), ' : ' (Ed.), ')) : '') + it(d.container) + (d.pages ? tx(` (pp. ${d.pages})`) : '') + '.', d.publisher && tx(d.publisher + '.')].filter(Boolean).join(' ') + tail; break; }
                case 'these': s = [who && tx(endDot(who)), tx(date), it(title) + ' ' + tx(`[Doctoral dissertation${d.publisher ? ', ' + d.publisher : ''}].`)].filter(Boolean).join(' ') + tail; break;
                case 'archive': s = [who && tx(endDot(who)), tx(`(${d.date || y || 'n.d.'}).`), it(title) + '.', tx(endDot([d.call_number, d.archive].filter(Boolean).join(', ')))].filter(Boolean).join(' '); break;
                default: s = [who && tx(endDot(who)), tx(date), it(title) + (d.edition ? tx(` (${d.edition})`) : '') + '.', d.publisher && tx(d.publisher + '.')].filter(Boolean).join(' ') + tail;
            }
            return s.replace(/\.\./g, '.');
        }
        return null; // 'fr' : la référence à la française de l'app (heritage-research.js)
    }
    /** l'appel dans le texte (APA) : (Nom, 1998, p. 12) */
    function inText(style, ref, page = '') {
        const d = ref.data || {}, a = people(d, AUTH_ROLES), y = yearOf(d) || 'n.d.';
        const who = a.length > 2 ? a[0].last + ' et al.' : a.map(c => c.last).join(' & ') || (ref.title || '').slice(0, 30);
        return `(${who}, ${y}${page ? ', p. ' + page : ''})`;
    }

    /* ═════════ 📋 lire une bibliographie collée ═════════ */
    const KIND_RIS = {BOOK: 'livre', JOUR: 'article', CHAP: 'chapitre', THES: 'these', MANSCPT: 'archive', ART: 'image', NEWS: 'presse', ELEC: 'web', WEB: 'web'};
    const KIND_BIB = {book: 'livre', article: 'article', incollection: 'chapitre', inbook: 'chapitre', phdthesis: 'these', mastersthesis: 'these', unpublished: 'archive', online: 'web', misc: 'autre'};
    function splitName(s) {
        s = String(s || '').trim().replace(/\s+/g, ' ');
        if (!s) return null;
        if (s.includes(',')) { const [l, f] = s.split(',', 2).map(x => x.trim()); return {last: l, first: f || '', role: 'auteur'}; }
        const p = s.split(' ');
        const caps = p.filter(w => w.length > 1 && w === w.toLocaleUpperCase('fr-FR') && /\p{Lu}/u.test(w) && !/\./.test(w));
        if (caps.length && caps.length < p.length) return {last: caps.map(w => w[0] + w.slice(1).toLocaleLowerCase('fr-FR')).join(' '), first: p.filter(w => !caps.includes(w)).join(' '), role: 'auteur'};
        const last = p.pop(); return {last, first: p.join(' '), role: 'auteur'};
    }
    const splitAuthors = s => String(s || '').split(/\s*(?:;|\s&\s|\set\s|\sand\s|\sund\s|\sy\s)\s*/).map(x => x.trim()).filter(Boolean)
        .flatMap(x => /^[^,]+,\s*[^,]+,\s*[^,]+,/.test(x) ? x.split(/,\s*(?=[^,]+,)/) : [x]).map(splitName).filter(Boolean).slice(0, 30);
    function common(text, d) {
        const doi = text.match(/\b(10\.\d{4,9}\/[^\s,;«»"<>]+)/)?.[1]?.replace(/[.)\]]+$/, '');
        const isbn = text.match(/ISBN[:\s]*([\dX][\d\sX-]{8,16}[\dX])/i)?.[1]?.replace(/[\s-]/g, '');
        const url = text.match(/\bhttps?:\/\/[^\s<>"«»]+/)?.[0]?.replace(/[.,;)]+$/, '');
        if (doi && !d.doi) d.doi = doi;
        if (isbn && !d.isbn) d.isbn = isbn;
        if (url && !d.url && !/doi\.org/.test(url)) d.url = url;
        return d;
    }
    function parseRis(text) {
        const out = []; let cur = null;
        text.split(/\r?\n/).forEach(line => {
            const m = line.match(/^([A-Z][A-Z0-9])\s{2}-\s?(.*)$/); if (!m) return;
            const [, k, v] = m;
            if (k === 'TY') { cur = {title: '', data: {kind: KIND_RIS[v.trim()] || 'autre', creators: []}}; return; }
            if (!cur) return;
            const d = cur.data;
            if (k === 'ER') { if (cur.title || d.creators.length) out.push(cur); cur = null; return; }
            if (['TI', 'T1'].includes(k)) cur.title = v.trim();
            else if (['AU', 'A1'].includes(k)) d.creators.push({...splitName(v), role: 'auteur'});
            else if (['ED', 'A2'].includes(k)) d.creators.push({...splitName(v), role: 'dir'});
            else if (['PY', 'Y1'].includes(k)) d.year = (v.match(/\d{4}/) || [''])[0];
            else if (['T2', 'JO', 'JF', 'BT'].includes(k)) d.container = d.container || v.trim();
            else if (k === 'PB') d.publisher = v.trim(); else if (k === 'CY') d.place = v.trim(); else if (k === 'VL') d.volume = v.trim(); else if (k === 'IS') d.issue = v.trim();
            else if (k === 'SP') d.pages = v.trim(); else if (k === 'EP') d.pages = (d.pages ? d.pages + '-' : '') + v.trim();
            else if (k === 'SN') d.isbn = v.trim(); else if (k === 'DO') d.doi = v.trim(); else if (k === 'UR') d.url = v.trim(); else if (k === 'AB') d.abstract = v.trim();
        });
        return out;
    }
    function parseBib(text) {
        const out = [];
        for (const m of text.matchAll(/@(\w+)\s*\{\s*[^,]*,([\s\S]*?)\n\s*\}\s*(?=@|$)/g)) {
            const f = {}; for (const x of m[2].matchAll(/(\w+)\s*=\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|(\d+))/g)) f[x[1].toLowerCase()] = (x[2] ?? x[3] ?? x[4] ?? '').replace(/[{}]/g, '').replace(/\\([&%#_$])/g, '$1').trim();
            const d = {kind: KIND_BIB[m[1].toLowerCase()] || 'autre', creators: [...String(f.author || '').split(/\s+and\s+/).filter(Boolean).map(splitName), ...String(f.editor || '').split(/\s+and\s+/).filter(Boolean).map(n => ({...splitName(n), role: 'dir'}))].filter(Boolean),
                year: f.year || '', container: f.journal || f.booktitle || '', publisher: f.publisher || f.school || '', place: f.address || '', volume: f.volume || '', issue: f.number || '', pages: (f.pages || '').replace('--', '-'), isbn: f.isbn || '', doi: f.doi || '', url: f.url || ''};
            if (f.title || d.creators.length) out.push({title: f.title || '', data: d});
        }
        return out;
    }
    /** une ligne libre (à la française, APA ou Chicago) */
    function parseLine(raw) {
        let s = raw.replace(/^\s*(?:\[\d+\]|\d+[.)]|[-–•*])\s+/, '').replace(/\s+/g, ' ').trim();
        if (s.length < 8) return null;
        const d = common(s, {kind: 'livre', creators: []});
        s = s.replace(/\s*(?:DOI|doi)\s*:?\s*10\.\S+/g, '').replace(/https?:\/\/\S+/g, '').replace(/ISBN[:\s]*[\dX][\d\sX-]{8,16}[\dX]/gi, '').replace(/[\s,.;]+$/, '');
        let title = '';
        // APA : Nom, P. (1998). Titre. Reste.
        let m = s.match(/^(.+?)\s*\((\d{4})[a-z]?(?:,[^)]*)?\)\.\s*(.+)$/);
        if (m) {
            d.creators = m[1].split(/,\s*(?=[\p{Lu}][^,]*,\s*[\p{Lu}]\.)|,?\s*&\s*/u).map(x => splitName(x.replace(/,\s*$/, ''))).filter(Boolean);
            d.year = m[2];
            const rest = m[3];
            const inM = rest.match(/^(.+?)\.\s+In\s+(.+)$/);
            if (inM) { title = inM[1]; d.kind = 'chapitre'; d.container = inM[2].replace(/^.*?\((?:Eds?|dir)\.\),\s*/i, '').replace(/\s*\(pp?\.\s*([^)]+)\)/, (x, p) => { d.pages = p; return ''; }).split('. ')[0]; }
            else {
                const parts = rest.split(/\.\s+/); title = parts[0];
                const tail = parts.slice(1).join('. ');
                const j = tail.match(/^(.+?),\s*(\d+)\s*(?:\((\d+)\))?(?:,\s*([\d–-]+))?/);
                if (j) { d.kind = 'article'; d.container = j[1]; d.volume = j[2]; d.issue = j[3] || ''; d.pages = j[4] || ''; } else if (tail) d.publisher = tail.replace(/\.$/, '');
            }
            return {title: title.replace(/^[«“"]\s*|\s*[»”"]$/g, '').trim(), data: d};
        }
        const quoted = s.match(/[«“"]\s*([^»”"]+?)\s*[»”"]/);
        d.year = (s.match(/\b(1[4-9]\d\d|20\d\d)\b/g) || []).pop() || '';
        // à la française : NOM Prénom, Titre, Lieu, Éditeur, 1998, 320 p.  /  Chicago : Nom, Prénom. Titre. Lieu: Éditeur, 1998.
        const chicago = !quoted && /^[^.,]+,\s*[^.,]+\.\s+\S/.test(s) && s.split(/\.\s+/).length >= 3;
        const parts = chicago ? s.split(/\.\s+/) : s.split(/,\s+/);
        let i = 0;
        const looksAuthor = p => p.length < 90 && (/\b\p{Lu}{2,}\b/u.test(p) || chicago || /\bet al\.?$/.test(p)) && !/[«“"]/.test(p) && !/^\d/.test(p);
        if (looksAuthor(parts[0])) { d.creators = splitAuthors(chicago ? parts[0] : parts[0].replace(/\s+et al\.?$/, '')); i = 1; }
        else if (!quoted && parts.length > 2 && /^\p{Lu}[\p{L}'’-]+$/u.test(parts[0]) && /^\p{Lu}[\p{L}.'’ -]+$/u.test(parts[1]) && parts[1].length < 30) { d.creators = [{last: parts[0], first: parts[1], role: 'auteur'}]; i = 2; }
        if (quoted) {
            title = quoted[1];
            const after = s.slice(s.indexOf(quoted[0]) + quoted[0].length).replace(/^[\s,.]+/, '');
            const dans = after.match(/^(?:dans|in|In)\s*:?\s*(.+)$/);
            if (dans) { d.kind = 'chapitre'; d.container = dans[1].split(/,\s+/).find(x => !/\(dir\.\)|\(éd\.\)|\(eds?\.\)/i.test(x) && !/^\p{Lu}{2,}/u.test(x)) || dans[1].split(/,\s+/)[0]; }
            else { d.kind = 'article'; d.container = after.split(/,\s+/)[0] || ''; }
            const vol = after.match(/\b(?:vol\.|t\.)\s*([\w-]+)/i)?.[1], no = after.match(/\b(?:n°|no\.?|nr\.?)\s*([\w-]+)/i)?.[1], pg = after.match(/\bpp?\.\s*([\d–-]+)/)?.[1];
            if (vol) d.volume = vol; if (no) d.issue = no; if (pg) d.pages = pg;
            if (d.kind === 'chapitre') { const pub = after.match(/,\s*([^,]+),\s*([^,]+),\s*(?:1[4-9]\d\d|20\d\d)/); if (pub) { d.place = pub[1]; d.publisher = pub[2]; } }
        } else {
            title = (parts[i] || '').replace(/^\*|\*$/g, '').trim(); i++;
            const rest = parts.slice(i).join(chicago ? '. ' : ', ');
            const pc = rest.match(/^([^:,]+?)\s*:\s*([^,]+),\s*(?:1[4-9]\d\d|20\d\d)/);
            if (pc) { d.place = pc[1].trim(); d.publisher = pc[2].trim(); }
            else { const seg = parts.slice(i).filter(p => !/^(?:1[4-9]\d\d|20\d\d)$/.test(p.trim()) && !/^\d+\s*p\.?$/.test(p.trim()) && !/^(?:t\.|vol\.)/i.test(p.trim())); if (seg[0]) d.place = seg[0].trim(); if (seg[1]) d.publisher = seg[1].trim(); }
            const np = rest.match(/\b(\d{2,4})\s*p\.?(?:\s|$)/)?.[1]; if (np) d.pages = np;
            if (/\bth[èe]se\b/i.test(s)) d.kind = 'these';
            if (/\b(?:AD|AN|ADM|BnF|Archives)\b/.test(parts[0]) && /\b[A-Z]{1,3}\s?\d|\/\d/.test(s) && !d.creators.length) d.kind = 'archive';
        }
        if (!title) return null;
        return {title: title.trim(), data: d};
    }
    function parseBiblio(text) {
        const t = String(text || '').replace(/\r\n?/g, '\n');
        if (/^\s*TY\s{2}-/m.test(t)) return {format: 'RIS', refs: parseRis(t)};
        if (/@\w+\s*\{/.test(t)) return {format: 'BibTeX', refs: parseBib(t)};
        const blocks = /\n\s*\n/.test(t) ? t.split(/\n\s*\n/).map(b => b.replace(/\n/g, ' ')) : t.split('\n');
        return {format: 'texte', refs: blocks.map(parseLine).filter(Boolean).slice(0, 500)};
    }

    /* ═════════ 👯 doublons · 💡 voisines · 📎 fichiers ═════════ */
    const bigrams = s => { const x = fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^\s*(?:le|la|les|l|un|une|the|a|an)\s+/, '').trim(), out = new Map(); for (let i = 0; i < x.length - 1; i++) { const b = x.slice(i, i + 2); out.set(b, (out.get(b) || 0) + 1); } return out; };
    function dice(a, b) { const A = bigrams(a), B = bigrams(b); let n = 0, ta = 0, tb = 0; A.forEach((v, k) => { ta += v; n += Math.min(v, B.get(k) || 0); }); B.forEach(v => { tb += v; }); return ta + tb ? 2 * n / (ta + tb) : 0; }
    const lastOf = r => fold(people(r.data || {}, null)[0]?.last || '');
    const isbnKey = s => String(s || '').replace(/[^\dX]/gi, '').toUpperCase();
    const doiKey = s => String(s || '').toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
    /** les paires probables : même DOI, même ISBN, ou titre presque pareil (et ni l'année ni l'auteur ne disent le contraire) */
    function duplicates(refs, ignored = []) {
        const ign = new Set(ignored.map(p => [...p].map(Number).sort((a, b) => a - b).join('-')));
        const out = [];
        for (let i = 0; i < refs.length; i++) for (let j = i + 1; j < refs.length; j++) {
            const a = refs[i], b = refs[j], da = a.data || {}, db = b.data || {};
            const key = [Number(a.id), Number(b.id)].sort((x, y) => x - y).join('-'); if (ign.has(key)) continue;
            let why = '';
            if (da.doi && db.doi && doiKey(da.doi) === doiKey(db.doi)) why = 'doi';
            else if (da.isbn && db.isbn && isbnKey(da.isbn) === isbnKey(db.isbn) && isbnKey(da.isbn).length >= 10) why = 'isbn';
            else {
                const ya = yearOf(da), yb = yearOf(db), la = lastOf(a), lb = lastOf(b);
                if ((!ya || !yb || ya === yb) && (!la || !lb || la === lb) && dice(a.title, b.title) >= 0.86) why = 'title';
            }
            if (why) out.push({a: Number(a.id), b: Number(b.id), why});
        }
        return out;
    }
    const fondsOf = cote => { const c = String(cote || '').trim(); if (!c) return ''; const m = c.match(/^(.*?)[\s/.-]+[^\s/.-]+$/); return (m ? m[1] : c).trim(); };
    /** 💡 les références voisines : même auteur, même revue, même dépôt, même série de cotes */
    function neighbours(ref, refs, max = 12) {
        const d = ref.data || {}, la = lastOf(ref), cont = fold(d.container), arch = fold(d.archive), fonds = fold(fondsOf(d.call_number));
        const out = [];
        refs.forEach(r => {
            if (Number(r.id) === Number(ref.id)) return;
            const x = r.data || {}, why = [];
            if (la && people(x, null).some(c => fold(c.last) === la)) why.push('author');
            if (cont && fold(x.container) === cont) why.push('container');
            if (arch && fold(x.archive) === arch) { if (fonds && fold(fondsOf(x.call_number)) === fonds) why.push('fonds'); else why.push('archive'); }
            if (why.length) out.push({id: Number(r.id), why, score: why.length + (why.includes('fonds') ? 1 : 0)});
        });
        return out.sort((a, b) => b.score - a.score).slice(0, max);
    }
    /** 📎 un nom de fichier → la référence la plus proche (titre, auteur, année), ou rien */
    function matchFiles(names, refs) {
        return names.map(name => {
            const base = String(name).replace(/\.[a-z0-9]{2,5}$/i, ''), w = new Set(words(base)), y = base.match(/\b(1[4-9]\d\d|20\d\d)\b/)?.[1] || '';
            let best = null;
            refs.forEach(r => {
                const tw = words(r.title); if (!tw.length) return;
                const hit = tw.filter(x => w.has(x)).length / Math.min(tw.length, 6);
                const la = lastOf(r), auth = la && w.has(la) ? 1 : 0, yr = y && yearOf(r.data) === y ? 1 : 0;
                const score = Math.min(1, hit) * 0.65 + auth * 0.25 + yr * 0.1;
                if (!best || score > best.score) best = {id: Number(r.id), score};
            });
            return {name, id: best && best.score >= 0.3 ? best.id : 0, score: best ? Math.round(best.score * 100) / 100 : 0};
        });
    }

    /* ═════════ 📅 rétroplanning · 📊 lectures · 🏛 archives ═════════ */
    const iso = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const addDays = (isoDate, n) => { const [y, m, d] = isoDate.split('-').map(Number); const dt = new Date(y, m - 1, d, 12); dt.setDate(dt.getDate() + n); return iso(dt); };
    const RETRO_STEPS = [['Rassembler la bibliographie', 21], ['Visites aux archives', 30], ['Dépouiller et prendre des notes', 45], ['Écrire le premier jet', 60], ['Relire, faire relire', 21], ['Mise en page, illustrations', 14], ['Dernière relecture', 7]];
    /** les étapes à rebours depuis l'échéance : la dernière finit le jour J, chacune finit quand la suivante commence */
    function retroplan(deadline, steps) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(deadline || ''))) return [];
        const out = []; let end = deadline;
        for (let k = steps.length - 1; k >= 0; k--) { const days = Math.max(1, Math.round(Number(steps[k][1]) || 1)); const start = addDays(end, -days); out.unshift({label: String(steps[k][0]), days, start, due: end}); end = start; }
        return out;
    }
    /** 📊 lu, par mois (12 derniers mois) ; à lire ; en cours */
    function readingStats(refs, today = iso(new Date())) {
        const months = []; const [y0, m0] = today.split('-').map(Number);
        for (let k = 11; k >= 0; k--) { const dt = new Date(y0, m0 - 1 - k, 1, 12); months.push({key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`, n: 0}); }
        const byKey = new Map(months.map(m => [m.key, m]));
        let toRead = 0, reading = 0, read = 0;
        refs.forEach(r => { const d = r.data || {}; if (d.read === 'a_lire') toRead++; if (d.read === 'en_cours') reading++; if (d.read === 'lu' || d.read === 'exploite') { read++; const k = String(d.read_at || '').slice(0, 7); if (byKey.has(k)) byKey.get(k).n++; } });
        return {months, toRead, reading, read};
    }
    /** 🏛 par dépôt : les cotes, et ce qu'il faut y chercher (le début des notes ; « à lire », « en cours ») */
    function visitPlan(refs, tasks = []) {
        const groups = new Map();
        refs.forEach(r => { const d = r.data || {}; const dep = String(d.archive || '').trim(); if (!dep) return;
            if (!groups.has(dep)) groups.set(dep, {archive: dep, rows: []});
            groups.get(dep).rows.push({id: Number(r.id), cote: String(d.call_number || '').trim(), title: r.title, look: String(d.notes || '').split('\n').map(s => s.trim()).filter(Boolean)[0] || '', read: d.read || ''}); });
        tasks.forEach(t => { const m = fold(t.title); groups.forEach(g => { if (m.includes(fold(g.archive))) g.rows.push({id: Number(t.id), cote: '', title: t.title, look: '', read: '', task: true}); }); });
        const out = [...groups.values()];
        out.forEach(g => g.rows.sort((a, b) => (a.task ? 1 : 0) - (b.task ? 1 : 0) || a.cote.localeCompare(b.cote, 'fr', {numeric: true})));
        return out.sort((a, b) => a.archive.localeCompare(b.archive, 'fr'));
    }

    /* ═════════ 🕸 carte des liens : placement simple (ressorts), toujours le même pour les mêmes données ═════════ */
    function layout(nodes, edges, w = 900, h = 600) {
        const n = nodes.length, pos = nodes.map((_, i) => ({x: w / 2 + Math.cos(i * 2.399963) * (40 + 12 * Math.sqrt(i) * 8), y: h / 2 + Math.sin(i * 2.399963) * (40 + 12 * Math.sqrt(i) * 6)}));
        const idx = new Map(nodes.map((x, i) => [x.id, i]));
        const E = edges.map(e => [idx.get(e.from), idx.get(e.to)]).filter(([a, b]) => a !== undefined && b !== undefined && a !== b);
        const linked = new Set(E.flat());
        const k = Math.sqrt((w * h) / Math.max(1, n)) * 0.6;
        for (let it = 0; it < (n > 150 ? 60 : 160); it++) {
            const disp = pos.map(() => ({x: 0, y: 0})), t = 30 * (1 - it / 160) + 1;
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = pos[i].x - pos[j].x || 0.01, dy = pos[i].y - pos[j].y || 0.01, d2 = Math.max(1, dx * dx + dy * dy), f = k * k / d2; disp[i].x += dx * f; disp[i].y += dy * f; disp[j].x -= dx * f; disp[j].y -= dy * f; }
            E.forEach(([a, b]) => { const dx = pos[a].x - pos[b].x, dy = pos[a].y - pos[b].y, d = Math.max(1, Math.hypot(dx, dy)), f = d / k; disp[a].x -= dx / d * f * d * 0.05; disp[a].y -= dy / d * f * d * 0.05; disp[b].x += dx / d * f * d * 0.05; disp[b].y += dy / d * f * d * 0.05; });
            pos.forEach((p, i) => { const d = Math.max(0.01, Math.hypot(disp[i].x, disp[i].y)); p.x += disp[i].x / d * Math.min(d, t); p.y += disp[i].y / d * Math.min(d, t); p.x = Math.min(w - 30, Math.max(30, p.x)); p.y = Math.min(h - 20, Math.max(20, p.y)); });
        }
        // les isolés : rangés en bas, en ligne, pour qu'on les voie
        let col = 0; nodes.forEach((x, i) => { if (!linked.has(i)) { pos[i] = {x: 40 + (col % 12) * ((w - 80) / 11), y: h - 24 - Math.floor(col / 12) * 26}; col++; } });
        return pos;
    }

    /* ═════════ 🧑‍🏫 copie hors ligne pour un relecteur ═════════ */
    const paragraphs = text => String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    function reviewerHtml({project, projectTitle, drafts, lang = 'fr', T}) {
        const meta = JSON.stringify({project: Number(project), format: 'lcnda-atelier-relecture'}).replace(/</g, '\\u003c');
        const body = drafts.map(d => `<section><h2>${escH(d.title)}</h2>${paragraphs(d.text).map((p, k) => `<div class="p"><p>${escH(p).replace(/\n/g, '<br>')}</p><textarea data-item="${Number(d.id)}" data-para="${k}" data-ex="${escH(p.slice(0, 120))}" rows="2" placeholder="${escH(T.comment)}" aria-label="${escH(T.comment)}"></textarea></div>`).join('')}</section>`).join('');
        return `<!doctype html><html lang="${escH(lang)}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(T.title)} — ${escH(projectTitle)}</title>
<style>body{font:17px/1.6 Georgia,serif;max-width:760px;margin:0 auto;padding:16px;color:#1d1d1f;background:#fff}h1{font:700 20px system-ui,sans-serif}h2{font:700 18px system-ui,sans-serif;border-bottom:2px solid #111;padding-bottom:4px;margin-top:28px}.p{margin:0 0 14px}.p p{margin:0 0 4px}textarea{width:100%;box-sizing:border-box;font:14px system-ui,sans-serif;border:1px solid #888;padding:6px;background:#fffbe6}textarea:not(:placeholder-shown){border:2px solid #0047ff}.bar{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #ccc;display:flex;gap:8px;flex-wrap:wrap;align-items:center}input{font:15px system-ui;padding:6px;border:1px solid #888}button{font:700 15px system-ui;padding:8px 14px;border:2px solid #111;background:#0047ff;color:#fff;cursor:pointer}.muted{color:#555;font:14px system-ui}@media (prefers-color-scheme:dark){body,.bar{background:#151515;color:#eee}textarea{background:#2a2611;color:#eee}}</style></head>
<body><h1>🧑‍🏫 ${escH(T.title)} — ${escH(projectTitle)}</h1><p class="muted">${escH(T.how)}</p><div class="bar"><label>${escH(T.name)} <input id="who" autocomplete="name"></label><button type="button" id="save">⤓ ${escH(T.save)}</button><span id="n" class="muted"></span></div>
${body}<script type="application/json" id="r-meta">${meta}</script>
<script>(function(){var meta=JSON.parse(document.getElementById('r-meta').textContent);var n=document.getElementById('n');
function count(){var k=0;document.querySelectorAll('textarea').forEach(function(t){if(t.value.trim())k++;});n.textContent=k?k+' ✎':'';}
document.addEventListener('input',count);
document.getElementById('save').addEventListener('click',function(){var c=[];document.querySelectorAll('textarea').forEach(function(t){if(t.value.trim())c.push({item:+t.getAttribute('data-item'),para:+t.getAttribute('data-para'),excerpt:t.getAttribute('data-ex'),text:t.value.trim()});});
var out={format:meta.format,version:1,project:meta.project,reviewer:document.getElementById('who').value.trim(),comments:c};var b=new Blob([JSON.stringify(out,null,1)],{type:'application/json'});
var l=document.createElement('a');l.href=URL.createObjectURL(b);l.download='remarques-relecture.json';document.body.appendChild(l);l.click();l.remove();});})();</script></body></html>`;
    }
    function readReview(text) {
        const s = String(text || '').trim();
        try { const j = JSON.parse(s); return j && j.format === 'lcnda-atelier-relecture' ? j : null; } catch (_) { return null; }
    }

    /* ═════════ 🔤 la clé de l'étiquette (une lettre ou un chiffre) ═════════ */
    const tagKeyOk = k => /^[a-z0-9]$/i.test(String(k || ''));

    const X = {STYLES, formatRef, inText, parseBiblio, parseLine, duplicates, dice, neighbours, matchFiles, RETRO_STEPS, retroplan, addDays, readingStats, visitPlan, layout, paragraphs, reviewerHtml, readReview, fold, tagKeyOk, yearOf};
    if (typeof module !== 'undefined' && module.exports) module.exports = X; else root.LCNDA_ATELIER_SUITE = X;
})(typeof self !== 'undefined' ? self : this);
