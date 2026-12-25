/* LCNDA — 📄 « Un document » : le moteur (sans écran, essayé par tests/test-document-lu.js ; l'écran : heritage-document-lu.js).
 * Il lit un document (PDF, Word, page web, texte) et propose SEULEMENT ce qui y est écrit : chaque valeur proposée est un morceau
 * du texte, avec sa page, sa ligne et sa place sur la page. Aucune IA, rien de deviné : ce que le document dit « hypothèse »
 * reste une hypothèse, ce qu'il dit « inconnu » devient une question. Une liste rendue par une IA passe par verify() :
 * une citation qui n'est pas dans le document est refusée. Rien ne part sur Internet. */
(function (root, make) {
    const M = make();
    if (typeof module === 'object' && module.exports) module.exports = M; else root.LCNDA_DOC_LU = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const fold = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const med = l => { const a = [...l].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };

    /* ═════════ 1. du PDF aux blocs ═════════ */
    /** pages = [{n, w, h, items: [{s, x, y (ligne de base, depuis le haut), w, h (corps), f}]}] → [{t, lvl, text, segs, page, cells, head}] */
    function fromPdf(pages) {
        const size = new Map(); for (const p of pages) for (const it of p.items) if (it.s.trim()) { const k = Math.round(it.h * 2) / 2; size.set(k, (size.get(k) || 0) + it.s.length); }
        const body = [...size].sort((a, b) => b[1] - a[1])[0]?.[0] || 11;
        // le texte courant peut être plus petit que le corps dominant (longues annexes en petit) : le corps est celui des lignes pleine largeur
        const wide = new Map(); for (const p of pages) for (const it of p.items) if (it.w > p.w * .55) { const k = Math.round(it.h * 2) / 2; wide.set(k, (wide.get(k) || 0) + 1); }
        const B = [...wide].sort((a, b) => b[1] - a[1])[0]?.[0] || body;
        const all = pages.map(p => ({p, lines: linesOf(p)}));
        // en-têtes et pieds de page : la même place, le même texte (au numéro près), sur plusieurs pages
        const seen = new Map(); for (const {p, lines} of all) for (const l of lines) if (l.y > p.h * .93 || l.y < p.h * .055) { const k = Math.round(l.y / 6) + '|' + fold(l.text).replace(/\d+/g, '').trim(); seen.set(k, (seen.get(k) || 0) + 1); }
        const blocks = []; let table = null;
        for (const {p, lines} of all) {
            const L = lines.filter(l => !((l.y > p.h * .93 || l.y < p.h * .055) && (/^\s*\d{1,4}\s*$/.test(l.text) || (seen.get(Math.round(l.y / 6) + '|' + fold(l.text).replace(/\d+/g, '').trim()) || 0) > 2 || /\s\d{1,4}$/.test(l.text) && l.y > p.h * .93)));
            const left = med(L.filter(l => l.x1 - l.x0 > p.w * .5).map(l => l.x0)) || Math.min(...L.map(l => l.x0), p.w);
            let i = 0; const contin = blocks[blocks.length - 1]?.t === 'tr' ? table : null; table = null;
            while (i < L.length) {
                const T = tableAt(L, i, p, B, i === 0 ? contin : null);
                if (T) { table = T; T.rows.forEach(r => blocks.push(r)); i = T.next; continue; }
                table = null;
                i = textAt(L, i, p, B, left, blocks);
            }
        }
        return finish(blocks, B);
    }
    /** les lignes d'une page : des morceaux séparés par de grands blancs */
    function linesOf(p) {
        const segs = []; let cur = null;
        for (const it of p.items) {
            if (!it.s.trim()) { if (cur && it.w > it.h * 1.6) cur = null; else if (cur && Math.abs(it.y - cur.y) < it.h * .4 && it.s) { cur.gap = true; } continue; }
            const same = cur && Math.abs(it.y - cur.y) < Math.max(it.h, cur.h) * .45, g = same ? it.x - cur.x1 : 0;
            if (same && g > -it.h * 1.2 && g < Math.max(it.h, cur.h) * 1.15) {
                const sp = (cur.gap || g > it.h * .17) && !/\s$/.test(cur.text) && !/^\s/.test(it.s) ? ' ' : ''; cur.parts.push({o: cur.text.length + sp.length, s: it.s, x: it.x, w: it.w}); cur.text += sp + it.s; cur.x1 = Math.max(cur.x1, it.x + it.w); if (it.s.length > (cur.big || 0)) { cur.big = it.s.length; cur.f = it.f; } cur.h = Math.max(cur.h, it.h); cur.gap = false;
            } else { cur = {text: it.s, parts: [{o: 0, s: it.s, x: it.x, w: it.w}], x0: it.x, x1: it.x + it.w, y: it.y, h: it.h, f: it.f, big: it.s.length}; segs.push(cur); }
        }
        segs.sort((a, b) => a.y - b.y || a.x0 - b.x0);
        const out = []; for (const s of segs) { const l = out[out.length - 1]; if (l && Math.abs(s.y - l.y) < Math.max(s.h, l.h) * .42) { l.segs.push(s); l.segs.sort((a, b) => a.x0 - b.x0); l.x0 = Math.min(l.x0, s.x0); l.x1 = Math.max(l.x1, s.x1); l.h = Math.max(l.h, s.h); } else out.push({segs: [s], x0: s.x0, x1: s.x1, y: s.y, h: s.h}); }
        for (const l of out) { l.text = l.segs.map(s => s.text).join('   '); l.f = l.segs[0].f; }
        return out;
    }
    const HEAD = /^(question|date|dates|annee|année|quand|evenement|événement|evenements|événements|source|sources|preuve|preuves|degre|degré|certitude|cote|cotes|intitule|intitulé|nom|noms|prenom|prénom|acte|document|graphie|forme|qui|lieu|action|demarche|démarche|priorite|priorité|age|âge|ce qu|ce que|affirmation|la version|c.est|resultat|résultat|temps|cout|coût|fait|reponse|réponse|photo|image|page|conclusion|nature|objet|type|metier|métier|domicile|personne|role|rôle|champ|valeur|info|information)/i;
    /** une case d'en-tête ne dit pas ça : un numéro, « P12 », une date avec son jour, un texte entre guillemets */
    const LIGNE = /^\s*(?:\d{1,3}[.)]?|\p{Lu}{1,3}\d{1,3}[a-z]?|[?—–-])\s*$|^\s*[«“"]|(?:^|\D)\d{1,2}(?:er)?\s+\p{L}{3,}\.?\s+1[4-9]\d\d(?!\d)|^\s*(?:vers\s+|avant\s+|après\s+)?1[4-9]\d\d\s*$/iu;
    function tableAt(L, i, p, B, prev) {
        const l = L[i]; let cols = null, head = null, start = i, by = null;
        if (l.segs.length >= 2 && !/^[•–-]$/.test(l.segs[0].text.trim())) { cols = l.segs.map(s => s.x0); head = l; }
        else if (prev && l.h < B * 1.16 && Math.abs(l.h - prev.h) < 1.4 && L[i + 1] && [l, L[i + 1], L[i + 2]].some(x => x && x.segs.length >= 2)) { cols = prev.cols; by = prev; }
        if (!cols) return null;
        // des points de conduite (table des matières) : ce n'est pas un tableau
        if (POINTS.test(l.text)) return null;
        if (!by && prev && prev.cols.length === cols.length && !l.segs.every(s => HEAD.test(s.text.trim())) && cols.every((c, k) => Math.abs(c - prev.cols[k]) < 14)) by = prev;
        const nx = c => { const k = cols.findIndex(z => z > c + 1); return k < 0 ? p.w : cols[k]; }, colOf = s => { let k = 0; for (let j = 0; j < cols.length; j++) if (cols[j] <= s.x0 + 7) k = j; return k; };
        const rows = []; let j = i, last = null, pitch = [];
        const lines = [];
        for (; j < L.length; j++) {
            let x = L[j]; if (POINTS.test(x.text)) break; if (j > start || by) x = serrees(x, cols, colOf);
            // une colonne de plus, qui commence plus loin que l'en-tête ne le disait (en-tête vide au début) : à gauche seulement
            if (x.segs.some(s => s.x0 < cols[0] - 7)) { if (lines.length <= 1 && x.segs.length >= 2 && x.segs[0].x1 < cols[0]) { cols = [x.segs[0].x0, ...cols]; } else break; }
            const ok = x.segs.every(s => s.x1 <= nx(cols[colOf(s)]) + 5); if (!ok) break;
            if (new Set(x.segs.map(colOf)).size < x.segs.length) break;
            const gap = last ? x.y - last.y : 0; if (last && gap > Math.max(46, B * 4.2)) break;
            if (last && x.segs.length === 1 && gap > B * 2.3 && !lines.slice(-3).some(z => z.segs.length === 1)) break;
            if (last && x.h > last.h * 1.22 && x.segs.length === 1) break; // un titre
            if (last) pitch.push(gap); lines.push(x); last = x;
        }
        if (lines.length < 2 && !by) return null;
        const small = Math.min(...pitch), rowGap = pitch.some(g => g > small * 1.24) && pitch.some(g => g < small * 1.12), H = by && !head ? null : by ? null : lines[0];
        let row = null; const put = (r, x) => x.segs.forEach(s => (r[colOf(s)] ??= []).push(s));
        lines.forEach((x, k) => { const g = k ? x.y - lines[k - 1].y : 99, first = x.segs.some(s => colOf(s) === 0); if (!row || (rowGap ? g > small * 1.24 : first || x.segs.length === cols.length)) rows.push(row = []); put(row, x); });
        // les en-têtes : la première ligne du tableau (sauf suite de la page d'avant)
        let headTxt = by ? by.head : null, tete = null; if (!by) { tete = rows.shift(); headTxt = cols.map((_, k) => (tete[k] || []).map(s => s.text).join(' ').trim()); }
        else if (rows.length && by.head.length === cols.length) { let acc = cols.map(() => []); for (let n = 0; n < Math.min(4, rows.length); n++) { rows[n].forEach((c, k) => c && acc[k].push(...c)); if (cols.every((_, k) => fold(acc[k].map(s => s.text).join(' ')) === fold(by.head[k]))) { rows.splice(0, n + 1); break; } } }
        if (!by && rows.length < 1) return null;
        if (!by && !headTxt.some(h => HEAD.test(h)) && rows.length < 2) return null;
        if (tete && !headTxt.some(h => HEAD.test(h)) && headTxt.some(h => LIGNE.test(h))) { rows.unshift(tete); headTxt = cols.map(() => ''); } // pas d'en-tête : la première ligne est une ligne comme les autres
        const out = rows.map(r => { const cells = cols.map((_, k) => join((r[k] || []), p.n)); return {t: 'tr', page: p.n, head: headTxt, cells, text: cells.map(c => c.text).join(' · ')}; }).filter(r => r.text.replace(/[ ·]/g, ''));
        return {rows: out, next: j, cols, head: headTxt, h: lines[0].h};
    }
    /** deux cases serrées, lues d'un seul tenant (« Pierre Durand » remplit sa colonne) : on recoupe là où une colonne commence, si le blanc y est plus large qu'entre deux mots */
    function serrees(l, cols, colOf) {
        const nx = s => cols[colOf(s) + 1] ?? Infinity; if (l.segs.every(s => s.x1 <= nx(s) + 5)) return l; const out = [];
        for (const s of l.segs) {
            const P = s.parts, vide = i => P[i].x - P[i - 1].x - P[i - 1].w, coupe = P.map((q, i) => i > 0 && vide(i) > s.h * .38 && cols.some(c => Math.abs(c - q.x) < 2)), mots = P.map((_, i) => (i && !coupe[i] ? vide(i) : 0)), large = Math.max(0, ...mots);
            if (s.x1 <= nx(s) + 5 || !coupe.some((c, i) => c && vide(i) > large * 1.3)) { out.push(s); continue; }
            let a = 0; for (let i = 1; i <= P.length; i++) if (i === P.length || coupe[i]) { const p = P.slice(a, i), o = p[0].o, f = p[p.length - 1]; out.push({...s, text: s.text.slice(o, i < P.length ? P[i].o : undefined).trimEnd(), parts: p.map(q => ({...q, o: q.o - o})), x0: p[0].x, x1: f.x + f.w}); a = i; }
        }
        return out.length > l.segs.length && out.every(s => s.x1 <= nx(s) + 5) && new Set(out.map(colOf)).size === out.length ? {...l, segs: out, text: out.map(s => s.text).join('   ')} : l;
    }
    /** des morceaux de ligne → un texte, et la place de chaque caractère */
    function join(segs, page) {
        let text = ''; const S = [];
        for (const s of segs) {
            if (text) { if (/\u2010$/.test(text)) { text = text.slice(0, -1); const q = S[S.length - 1]; if (q) q.s = q.s.slice(0, -1); } else if (/[a-zà-ÿ]-$/i.test(text)) { /* « Saint-Martin » coupé : le trait reste */ } else text += ' '; }
            const o = text.length; for (const q of s.parts) S.push({o: o + q.o, s: q.s, x: q.x, w: q.w, y: s.y, h: s.h, page}); text += s.text;
        }
        return {text: text.replace(/\s+$/, ''), segs: S};
    }
    function textAt(L, i, p, B, left, blocks) {
        const l = L[i], txt = l.text.trim();
        const push = (t, segs, x = {}) => { const j = join(segs, p.n); if (j.text.trim()) blocks.push({t, page: p.n, ...j, x0: segs[0].x0, h: segs[0].h, f: segs[0].f, y: segs[0].y, y1: segs[segs.length - 1].y, ...x}); };
        if (POINTS.test(txt)) { push('som', l.segs); return i + 1; }
        const big = l.h > B * 1.16;
        if (big) { const segs = [...l.segs]; let j = i + 1; while (j < L.length && Math.abs(L[j].h - l.h) < .6 && L[j].y - L[j - 1].y < l.h * 1.6) segs.push(...L[j++].segs); push('h', segs); return j; }
        const bullet = /^([•◦▪■☐☑✓–—-]|\d{1,2}[.)])\s+/.exec(txt) || (/^[•◦▪■☐☑–-]$/.test(l.segs[0].text.trim()) ? ['•'] : null);
        const segs = [...l.segs]; let j = i + 1; const x0 = l.x0, small = l.h < B * .9;
        while (j < L.length) {
            const n = L[j], g = n.y - L[j - 1].y, t = n.text.trim(); if (g > Math.max(n.h, l.h) * 1.72 || n.h > B * 1.16 || Math.abs(n.h - l.h) > 1.3) break;
            if (/^([•◦▪■☐☑✓–—]|\d{1,2}[.)])\s+/.test(t) && (bullet || n.x0 > x0 + 3 || /[.:;!?»…]$/.test(L[j - 1].text.trim()))) break;
            if (n.segs.length > 1 && !bullet) break;
            if (bullet ? n.x0 < x0 + 2 : Math.abs(n.x0 - x0) > 5) break;
            if (POINTS.test(t)) break;
            // la ligne d'avant finit loin du bord droit et finit une phrase : un nouveau paragraphe
            if (!bullet && n.f !== L[j - 1].f && L[j - 1].x1 < p.w * .62 && /[.:!?»]$/.test(L[j - 1].text.trim())) break;
            segs.push(...n.segs); j++;
        }
        push(bullet ? 'li' : small && segs.length < 4 ? 'cap' : l.x0 > left + 4 && l.h < B - .2 ? 'q' : l.x0 > left + 4 ? 'q' : 'p', segs, bullet ? {} : {ind: l.x0 - left});
        return j;
    }
    /** les titres prennent leur niveau, chaque bloc sait sous quels titres il est */
    function finish(blocks, B) {
        const hs = [...new Set(blocks.filter(b => b.t === 'h').map(b => Math.round(b.h)))].sort((a, b) => b - a), path = [];
        blocks.forEach((b, i) => { b.i = i; if (b.t === 'h') { b.lvl = b.lvl || hs.indexOf(Math.round(b.h)) + 1; b.text = b.text.trim(); while (path.length && path[path.length - 1].lvl >= b.lvl) path.pop(); path.push(b); } b.sect = path.filter(h => h !== b).map(h => h.i); });
        return {blocks, body: B};
    }

    /* ═════════ 1 bis. d'une page web, d'un Word lu en HTML, d'un texte ═════════ */
    /** nodes = [{t: 'h'|'p'|'li'|'q'|'cap'|'table', lvl, text, rows: [[…]]}] → le même modèle, sans page : la place est le numéro du paragraphe */
    function fromNodes(nodes) {
        const out = []; let n = 0;
        const cell = t => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return {text: s, segs: []}; };
        for (const x of nodes) {
            if (x.t === 'table') { const R = x.rows.filter(r => r.some(c => String(c || '').trim())); if (R.length < 2) { R.forEach(r => out.push({t: 'p', page: x.page || 0, n: ++n, ...cell(r.join(' · '))})); continue; } const head = R[0].map(c => cell(c).text); for (const r of R.slice(1)) { const cells = head.map((_, k) => cell(r[k])); out.push({t: 'tr', page: x.page || 0, n: ++n, head, cells, text: cells.map(c => c.text).join(' · '), node: x.node}); } continue; }
            const c = cell(x.text); if (c.text) out.push({t: x.t, lvl: x.lvl, page: x.page || 0, n: ++n, ...c, node: x.node});
        }
        return finish(out, 11);
    }
    /** un texte simple ou du Markdown → des nœuds */
    function nodesOfText(txt) {
        const N = [], L = String(txt || '').replace(/\r\n?/g, '\n').split('\n'); let p = [];
        const end = () => { if (p.length) { N.push({t: 'p', text: p.join(' ')}); p = []; } };
        for (let i = 0; i < L.length; i++) {
            const l = L[i], m = /^(#{1,6})\s+(.*)$/.exec(l);
            if (m) { end(); N.push({t: 'h', lvl: m[1].length, text: m[2].replace(/[*_`]/g, '')}); continue; }
            if (/^\s*\|.*\|\s*$/.test(l)) { end(); const rows = []; while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) { const c = L[i].trim().replace(/^\||\|$/g, '').split('|').map(x => x.replace(/\*\*|`/g, '').trim()); if (!c.every(x => /^:?-{2,}:?$/.test(x))) rows.push(c); i++; } i--; N.push({t: 'table', rows}); continue; }
            if (/^\s*([-*•–]|\d{1,2}[.)])\s+/.test(l)) { end(); let t = l.replace(/^\s*([-*•–])\s+/, ''); while (L[i + 1] && /^\s{2,}\S/.test(L[i + 1]) && !/^\s*([-*•–]|\d{1,2}[.)])\s+/.test(L[i + 1])) t += ' ' + L[++i].trim(); N.push({t: 'li', text: t.replace(/\*\*|`/g, '')}); continue; }
            if (/^\s*>/.test(l)) { end(); let t = l.replace(/^\s*>\s?/, ''); while (/^\s*>/.test(L[i + 1] || '')) t += ' ' + L[++i].replace(/^\s*>\s?/, ''); N.push({t: 'q', text: t}); continue; }
            if (!l.trim()) { end(); continue; }
            if (i + 1 < L.length && /^(=|-){4,}\s*$/.test(L[i + 1])) { end(); N.push({t: 'h', lvl: L[i + 1][0] === '=' ? 1 : 2, text: l.trim()}); i++; continue; }
            p.push(l.trim().replace(/\*\*|`/g, ''));
        }
        end(); return N;
    }

    /** le document du traitement de texte de l'app (Word, LibreOffice, RTF, Markdown) → des nœuds */
    function nodesOfDoc(doc) {
        const N = [], txt = b => (b.runs || []).map(r => r.x || '').join(''), inn = c => (c.blocks || []).map(b => b.t === 'table' ? b.rows.flat().map(inn).join(' ') : txt(b)).join(' ');
        for (const s of doc.sections || []) for (const b of s.blocks || []) {
            if (b.t === 'table') { N.push({t: 'table', rows: b.rows.map(r => r.map(inn))}); continue; } if (b.t !== 'p') continue; const h = /^h([1-6])$/.exec(b.st || ''), x = txt(b);
            N.push(h || b.st === 'title' ? {t: 'h', lvl: h ? +h[1] : 1, text: x} : {t: b.list ? 'li' : b.st === 'quote' ? 'q' : b.st === 'caption' ? 'cap' : 'p', text: x});
        }
        return N;
    }

    /* ═════════ 2. les dates, les noms, les renvois ═════════ */
    const MOIS = {jan: 1, janv: 1, janvier: 1, fev: 2, fevr: 2, fevrier: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12};
    const M_RE = 'janv(?:ier|\\.)?|jan\\.|f[ée]v(?:rier|r\\.?|\\.)|mars|avr(?:il|\\.)?|mai|juin|juil(?:let|l\\.?|\\.)?|ao[ûu]t|sept(?:embre|\\.)?|oct(?:obre|\\.)?|nov(?:embre|\\.)?|d[ée]c(?:embre|\\.)?';
    const D_RE = new RegExp(`(?:(vers|environ|env\\.|avant|après|apres|depuis|jusqu[’']en|fin|début|debut|été|printemps|automne|hiver)\\s+(?:l[’'](?:automne|été|hiver)\\s+|le printemps\\s+|le\\s+|l[’']an\\s+|de\\s+)?)?(?:\\b(\\d{1,2})\\s?(?:er|ᵉʳ|e)?\\s*(?:(?:-|–|et|au)\\s*(\\d{1,2})\\s+)?)?(?:\\b(${M_RE})\\s+)?\\b(1[4-9]\\d\\d|20[0-4]\\d)\\b(?!\\s*(?:hommes|noms|soldats|lignes|photos|pages|francs|habitants))`, 'gi');
    const pad = n => String(n).padStart(2, '0');
    /** « 08/02/1919 », « 8.2.1919 », « 1919-02-08 » (jour et mois possibles, sinon seule l'année est lue), et « 12 frimaire an XII » : gardées comme elles sont écrites */
    const AVANT = "(?:(vers|environ|avant|après|apres|depuis)\\s+(?:le\\s+)?)?", RMOIS = ['vend', 'brum', 'frim', 'niv', 'pluv', 'vent', 'germ', 'flor', 'prai', 'mess', 'ther', 'fruc'];
    const N_RE = new RegExp(`${AVANT}(?<![\\d/.,-])(?:(\\d{1,2})([/.-])(\\d{1,2})\\3(1[4-9]\\d\\d|20[0-4]\\d)|(1[4-9]\\d\\d|20[0-4]\\d)-(\\d\\d)-(\\d\\d))(?![\\d/-])`, 'gi');
    const R_RE = new RegExp(`${AVANT}(?<![\\d\\p{L}])(\\d{1,2})\\s?(?:er|ᵉʳ|e)?\\s+(vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor)\\s*,?\\s*(?:de\\s+l[’'])?an\\s+(X?(?:IX|IV|V?I{1,3}|V)|X|\\d{1,2})(?![\\p{L}\\d])`, 'giu');
    const ROM = {I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14}, AN1 = [22, 22, 22, 23, 22, 22, 22, 23, 23, 23, 23, 24, 23, 23]; // le 1er vendémiaire des ans I à XIV : 22, 23 ou 24 septembre
    function autres(t) {
        const out = [], jours = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), put = (m, y, mo, d) => out.push({i: m.index, j: m.index + m[0].length, raw: m[0], y, m: mo, d, d2: 0, pre: m[1] ? fold(m[1]) : '', iso: `${y}-${pad(mo)}-${pad(d)}`}); let m;
        N_RE.lastIndex = R_RE.lastIndex = 0;
        while ((m = N_RE.exec(t))) { const [y, mo, d] = m[5] ? [+m[5], +m[4], +m[2]] : [+m[6], +m[7], +m[8]]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= jours(y, mo)) put(m, y, mo, d); }
        while ((m = R_RE.exec(t))) { const an = ROM[m[4].toUpperCase()] || +m[4], mo = RMOIS.findIndex(z => fold(m[3]).startsWith(z)), d = +m[2]; if (!(an >= 1 && an <= 14) || d < 1 || d > 30 || mo < 0) continue; const g = new Date(Date.UTC(1791 + an, 8, AN1[an - 1] + mo * 30 + d - 1)); put(m, g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate()); }
        return out;
    }
    /** les dates écrites en toutes lettres : [{i, j, raw, y, m, d, d2, pre, txt}] ; txt = la forme de l'app */
    function dates(t) {
        t = String(t); const out = autres(t), pris = (i, j) => out.some(o => i < o.j && j > o.i); let m; D_RE.lastIndex = 0;
        while ((m = D_RE.exec(t))) {
            if (out.length && pris(m.index + m[0].length - 4, m.index + m[0].length)) continue; // l'année d'une date déjà lue
            let [raw, pre, d, d2, mo, y] = m; let i = m.index; if (d && !mo) { const k = raw.search(/\b(1[4-9]\d\d|20[0-4]\d)\b/); if (/^\d/.test(raw)) { i += k; raw = raw.slice(k); } d = d2 = undefined; }
            const M = mo ? MOIS[fold(mo).replace(/ /g, '')] || MOIS[fold(mo).slice(0, 4)] || MOIS[fold(mo).slice(0, 3)] : 0; if (d && +d > 31) d = undefined;
            const lead = raw.length - raw.trimStart().length; out.push({i: i + lead, j: i + raw.trimEnd().length, raw: raw.trim(), y: +y, m: M || 0, d: d && M ? +d : 0, d2: d2 && M ? +d2 : 0, pre: pre ? fold(pre) : '', iso: `${y}${M ? '-' + pad(M) : ''}${d && M ? '-' + pad(d) : ''}`});
        }
        out.sort((a, b) => a.i - b.i);
        // « 12 frimaire an XII (4 décembre 1803) » : une seule date, écrite deux fois
        for (let k = out.length - 1; k > 0; k--) if (out[k].iso === out[k - 1].iso && /^[\s,]*(?:\(|=|soit|ou|c[’']est[- ]à[- ]dire)\s*(?:le\s+|soit\s+(?:le\s+)?)?$/i.test(t.slice(out[k - 1].j, out[k].i))) out.splice(k, 1);
        return plages(t, out);
    }
    /** « entre 1809 et 1811 », « de la fin de 1805 au printemps de 1806 », « 1805-1806 » : une seule date, gardée entière comme elle est écrite */
    function plages(t, L) {
        for (let k = 0; k + 1 < L.length; k++) {
            const a = L[k], b = L[k + 1], mid = t.slice(a.j, b.i), av = t.slice(Math.max(0, a.i - 24), a.i); if (b.y < a.y) continue; let from = -1;
            if (/^\s?[-–]\s?$/.test(mid) && b.y - a.y < 60) from = a.i;
            else { const E = /^\s+et\s+(?:le |la |l[’'])?$/i.test(mid) && /(?<!\p{L})entre\s+(?:le |la |l[’']|les années )?$/iu.exec(av), R = !E && /^\s+(?:à|au|aux|jusqu[’'](?:en|à|au))\s+(?:la |l[’'])?$/i.test(mid) && /(?<!\p{L})(?:depuis|des années|dès|du|de)\s+(?:la |le |l[’'])?$/iu.exec(av), z = E || R; if (z) from = a.i - av.length + z.index; }
            if (from < 0) continue; L.splice(k, 2, {i: from, j: b.j, raw: t.slice(from, b.j), y: a.y, m: a.m && b.m ? a.m : 0, d: 0, d2: 0, pre: a.pre, y2: b.y, iso: a.iso + '/' + b.iso});
        }
        // « entre le 30 janvier et le 11 août 1779 » : l'année n'est écrite qu'une fois
        for (const b of L) { if (!b.d || b.y2) continue; const z = new RegExp(`(?<!\\p{L})(?:entre|du)\\s+(?:le\\s+)?\\d{1,2}(?:er|ᵉʳ)?\\s+(?:${M_RE})\\s+(?:et|au)\\s+(?:le\\s+)?$`, 'iu').exec(t.slice(0, b.i)); if (z) Object.assign(b, {i: z.index, raw: t.slice(z.index, b.j), d: 0, d2: 0, y2: b.y, iso: b.iso + '/1'}); }
        return L;
    }
    /** points de conduite d'un sommaire (« Le dépôt . .. .. .. 72 ») : ni un tableau, ni une phrase */
    const POINTS = /(?:\.\s{0,4}){6,}|(?:…\s?){3,}/;
    const PRENOMS = new Set('abel achille adam adele adelaide adolphe adrien agathe agnes albert alexandre alexis alfred alice alphonse amelie ambroise anastasie andre angele angelique anne annette antoine antoinette apolline armand arthur auguste augustin augustine aurelie barbe barthelemy baptiste basile bastien baptistine benoit bernard berthe bertrand blaise brigitte camille caroline casimir catherine cecile celestin celestine cesar charles charlotte christian christine christophe claire claude claudine clement clementine constance constant cyprien damien daniel david denis denise desire didier dominique edmond edouard eleonore elie elisabeth elise eloi emile emilie emma emmanuel ernest etienne eugene eugenie eulalie euphrasie eustache felicite felix ferdinand fernand firmin flavie florent florentin florentine francois francoise frederic gabriel gabrielle genevieve georges gerard germain germaine gertrude gervais gilbert gilles guillaume gustave guy helene henri henriette hilaire hippolyte honore honorine hubert hugues ignace irene isaac isabelle isidore jacob jacqueline jacques jan jean jeanne jerome joachim johann joseph josephe josephine jozef jules julie julien julienne juliette justin justine laurent laure lazare leon leonard leonie leopold louis louise luc lucie lucien madeleine magdeleine marc marcel marcelin margot marguerite marianne marie marthe martin martine mathieu mathilde mathurin mathurine maurice maximilien medard melanie michel mireille modeste nathalie nicolas nicole noel octave odile olivier pascal paul paule pauline perrine philibert philippe philomene pierre pierrette prosper raymond regine rene renee robert roch rodolphe romain rosalie rose sabine sebastien silvain simon simone sophie stanislas suzanne sylvain sylvie theodore therese thomas toussaint urbain ursule valentin valentine valerie veronique victoire victor vincent vital vivien xavier yves zoe franz friedrich georg heinrich josef karl wenzel adalbert albertine alix alphonsine anselme archange aristide arsene athanase athenais aubin aurore balthazar benjamin benigne bonaventure bruno calixte catin colette corentin crepin delphine denyse edme edmee emerence ernestine esther fabien faustine fiacre fidele flore fortune gaston gregoire hortense jacob jacquette jeannette joanny josse jude juste landry leger leocadie leontine liboire lievin lise loup lubin madelon magloire marcelle marin marion martial matthieu melchior nazaire nestor octavie onesime oscar pantaleon parfait perpetue petronille placide quentin radegonde raphael remi remy reine sidonie sixte solange stephane suzon symphorien tiburce ulysse valery venant vivant wilhelm'.split(' '));
    /** les noms de personnes : [{i, j, raw, prenom, nom}] ; un prénom connu suivi d'un nom à majuscule (ou un nom seul au même prénom) */
    function names(t) {
        const out = [], re = /[A-ZÀ-ÖØ-Þ][\p{L}’']+(?:-[A-ZÀ-ÖØ-Þ][\p{L}’']+)*/gu; let m, prev = null;
        while ((m = re.exec(t))) {
            const w = m[0], first = PRENOMS.has(fold(w).split(' ')[0]);
            if (prev && t.slice(prev.j, m.index) === ' ' && !(/[.!?]$/.test(prev.raw))) { if (first && !prev.nom) { prev.prenom += ' ' + w; prev.j = m.index + w.length; prev.raw = t.slice(prev.i, prev.j); continue; } if (!first && !prev.nom) { prev.nom = w; prev.j = m.index + w.length; prev.raw = t.slice(prev.i, prev.j); continue; } }
            else if (prev && !prev.nom && /^ (de|du|des|d’|de la|von|van|le|la) ?$/.test(t.slice(prev.j, m.index)) && /^ (von|van|le|la|de|du) $/.test(t.slice(prev.j, m.index)) && false) { /* « Marie de Limoges » : un lieu, pas un nom */ }
            if (first && !/^(rue|saint|sainte|place|avenue|puits|chapelle|eglise)$/i.test(fold(t.slice(0, m.index)).split(' ').pop() || '') && !/(Saint|Sainte|St|Ste)[- ]$/.test(t.slice(0, m.index))) { prev = {i: m.index, j: m.index + w.length, raw: w, prenom: w, nom: ''}; out.push(prev); } else prev = null;
        }
        return out;
    }
    const cleNom = n => fold(n.prenom).split(' ')[0] + ' ' + fold(n.nom);
    /** « P3 à P7, P41 ; chapitre 12 » → les renvois : [{i, j, raw, ids}] */
    function refs(t) {
        const out = []; let m; const re = /\b([A-Z]{1,2})\s?(\d{1,3})(?:\s*(?:à|a|-|–)\s*\1?\s?(\d{1,3}))?\b(?!\s*\d)/g;
        while ((m = re.exec(t))) { if (/\bim(age)?s?\.?\s*$|\d\s*$/i.test(t.slice(0, m.index))) continue; const a = +m[2], b = m[3] ? +m[3] : a, ids = []; if (b >= a && b - a < 60) for (let k = a; k <= b; k++) ids.push(m[1] + k); out.push({i: m.index, j: m.index + m[0].length, raw: m[0], ids}); }
        return out;
    }
    const COTE_RE = /\b(?:GR\s+)?\d{0,4}\s?(?:E[- ]?d[ée]p[ôo]t|[A-Z]{1,3}[a-z]?)\s?\/?\s?\d{1,5}(?:\s?[/_-]\s?\d{1,5})*(?:\s?[A-Z]\s?\d{1,4})?\b/g;
    const cote = t => { const l = (t.match(COTE_RE) || []).map(x => x.trim()).filter(x => !/^(P|V|N|LE|DU|AN|ET|LA)\s?\d/i.test(x) && (/^\d/.test(x) || /^GR/.test(x) || /\//.test(x) || /[A-Z] ?\d{2,}/.test(x))); return l[0] || ''; };

    /* ═════════ 3. ce qu'une phrase raconte ═════════ */
    const W = s => new RegExp(`(?<!\\p{L})(?:${s})(?!\\p{L})`, 'iu');
    const TYPES = [
        ['mort', '⚰️', 'Décès', W('(?<!(?:puni\\p{L}*|peine|danger|menac\\p{L}*|condamn\\p{L}*|risque|lit)\\s(?:de|à)\\s)mort|morte|décès|deces|décédée?s?|décède(?:nt)?|décéda|meurt|meurent|mourut|moururent|inhum\\p{L}+|sépulture|enterrée?'), 'DEAT'],
        ['mariage', '💍', 'Mariage', W('mariages?|mariée?s?|épouse(?:nt)?|épousa|épousèrent|se mari(?:e|ent|a|èrent)|noces|remari\\p{L}*'), 'MARR'],
        ['naissance', '👶', 'Naissance', W('naissances?|naît|nait|naissent|naquit|naquirent|née?s?|baptêmes?|baptisée?s?|bapteme'), 'BIRT'],
        ['recensement', '🏠', 'Recensement', W('recensements?|dénombrement|liste nominative'), 'CENS'],
        ['notoriete', '📜', 'Acte de notoriété', /\bnotoriété\b/i, 'EVEN'],
        ['succession', '⚖️', 'Succession', W('succession|testament|indigence|inventaire après|mutation|néant'), 'PROB'],
        ['armee', '🎖️', 'Armée', W('régiment|soldat|prisonnier|bataille|conscrit|tirage au sort|matricule|engagé|s.engage|dépôt|campagne|caserne'), 'MILI'],
        ['domicile', '🏡', 'Domicile', W('domicile|demeur\\p{L}+|habite\\p{L}*|vit (?:à|aux?|rue|chez)|réside\\p{L}*|logée?|s.installe|arrive|arrivée'), 'RESI'],
        ['metier', '🛠', 'Métier', W('métier|profession|maçons?|journali\\p{L}+|laboureurs?|tisserands?|cordonniers?|charpentiers?|vigneron\\p{L}*|meuniers?|forgerons?|tailleurs?|boulang\\p{L}+|domestique|menuisiers?|tonnelier\\p{L}*'), 'OCCU'],
        ['temoin', '✍️', 'Témoin', W('témoins?|témoigne\\p{L}*|parrain|marraine|déclarant|déclare'), 'EVEN'],
    ];
    const typeOf = t => { let best = null, at = 1e9; for (const T of TYPES) { const m = T[3].exec(t); if (m && (m.index < at - (T[0] === 'mort' || T[0] === 'mariage' || T[0] === 'naissance' ? 14 : 0))) { best = T; at = m.index; } } return best; };
    const VERBE = /(?<!\p{L})(?:déclar\p{L}+|dit|disent|donn\p{L}+|écri\p{L}+|signe\p{L}*|a|ont|est|sont|était|étaient|avait|avaient|montre\p{L}*|trouve\p{L}*|lit|permet\p{L}*|cite\p{L}*)(?!\p{L})/u; // en minuscules : « Montredon » n'est pas « montre »
    const VIE = /^(mort|mariage|naissance)$/, PLUSIEURS = /^(mariages|noces|naissances|baptêmes|sépultures)$/i;
    /**
     * l'événement d'une phrase et SA date : la plus proche, dans le même morceau de phrase, sans rien d'autre entre les deux. « ne s'est pas marié », « les baptêmes de
     * 1783 à 1840 », « la mort de l'un, les mariages des autres » : rien de sûr → {T: null, flou: true}, c'est à la personne qui lit de choisir
     */
    function couple(s, D) {
        const T0 = typeOf(s); if (!T0) return null; const vie = VIE.test(T0[0]), H = [];
        for (const T of vie ? TYPES.filter(z => VIE.test(z[0])) : [T0]) for (const m of s.matchAll(new RegExp(T[3].source, T[3].flags.includes('u') ? 'giu' : 'gi'))) H.push({T, i: m.index, j: m.index + m[0].length, w: m[0]});
        const coupe = z => /[;:.!?•]/.test(z.replace(/\(P?\d+\)/g, '')) || /«/.test(z) && /(?<!\p{L})et(?!\p{L})/iu.test(z) || (z.match(/«/g) || []).length !== (z.match(/»/g) || []).length || /[()]/.test(z.replace(/\([^()]*\)/g, '').replace(/\(\s*$/, ''));
        let best = null;
        for (const h of H) {
            const av = s.slice(0, h.i); if (vie && (PLUSIEURS.test(h.w) || /(?<!\p{L})(?:les|des|aux|ces|leurs|ses|(?<![\d\/.-])\d{1,3})\s+$/iu.test(av) && /^(décès|deces|mariages?|morts?|née?s)$/i.test(h.w) || /(?<!\p{L})(?:ne |n[’'])[^,;:.]{0,40}$/iu.test(av) || /(?<!\p{L})(?:lieux?|tables?|registres?|index|recherche|preuve)\s+(?:de |d[’']|des |du )$/iu.test(av))) continue;
            for (const d of D) {
                const ap = d.i >= h.j, mid = ap ? s.slice(h.j, d.i) : s.slice(d.j, h.i); if (d.i < h.j && d.j > h.i || coupe(mid) || VERBE.test(mid) || H.some(z => z !== h && z.T !== h.T && z.i >= Math.min(h.j, d.j) && z.j <= Math.max(h.i, d.i))) continue;
                if (ap ? mid.length > 75 : mid.length > (/^\W*(?:(?:le|la|en|vers|au|à|dès|dans|depuis)\s+)*$/i.test(s.slice(0, d.i)) ? 34 : 14) || /,/.test(mid) && !/^\W*(?:(?:le|la|en|vers|au|à|dès|dans|depuis)\s+)*$/i.test(s.slice(0, d.i))) continue;
                const n = mid.length + (ap ? 0 : 8) - (h.i < 4 ? 60 : 0); if (!best || n < best.n) best = {T: h.T, d, n, h};
            }
        }
        if (best) return {T: best.T, d: best.d, h: best.h, flou: false}; return vie ? {T: null, d: D[0], flou: true} : {T: T0, d: D[0], flou: false};
    }
    const DEGRES = [['etabli', /^(établi|etabli|prouvé|prouve|certain|sûr|sur|attesté|confirmé)\b/i], ['probable', /^(probable|très probable|vraisemblable)\b/i], ['hypothese', /^(hypothèse|hypothese|possible|supposé|à confirmer|incertain)\b/i], ['inconnu', /^(inconnu|inconnue|non trouvé|pas trouvé|absent|\?)/i]];
    const degre = t => DEGRES.find(d => d[1].test(String(t || '').trim()))?.[0] || '';
    /** les mots de prudence du document : ils restent collés à l'info */
    const PRUDENCE = /\b(vers|environ|peut-être|sans doute|probablement|semble|il se peut|je crois|à confirmer|à vérifier|autant qu.on sache|d.après|selon|supposé\w*|si l.hypothèse|\[\?\])/i;

    /* ═════════ de qui parle une info ; « né », « mort » d'une personne citée ═════════ */
    /** le même nom, dans un ordre ou dans l'autre, en entier ou en partie (deux mots au moins) */
    const memeNom = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.split(' ').every(z => b.split(' ').includes(z)) && a.split(' ').length > 1 || b.split(' ').every(z => a.split(' ').includes(z)) && b.split(' ').length > 1); };
    const LIEN = '(?:(?:beaux?|belles?|demi|petite?s?|arrière|grande?s?)[- ])*(?:mère|père|fils|filles?|frères?|s(?:œ|oe)urs?|enfants?|femme|épouse|mari|époux|oncle|tante|neveux?|nièces?|cousine?s?|parents|parrain|marraine|gendre|bru|jumeaux|jumelles?)', DELUI = `(?:sa|son|ses|leurs?)\\s+(?:\\p{L}+\\s+){0,2}?${LIEN}(?!\\p{L})`;
    const PAR1 = new RegExp(`(?<!\\p{L})(?:morts?|décès|naissances?|baptêmes?|mariages?|noces|inhumations?|sépultures?|enterrements?|obsèques)\\s+(?:de\\s+|d[’'])(?:[\\p{L}’']+\\s+(?:de\\s+|d[’']))?${DELUI}`, 'iu');
    const PAR2 = new RegExp(`(?<!\\p{L})(${DELUI})(?:\\s*,?\\s*[\\p{L}’'-]+){0,3}?\\s*,?\\s+(?:naît|nait|naissent|naquit|naquirent|(?:est|sont|serait|était)\\s+(?:née?s?|morte?s?|décédée?s?|mariée?s?|baptisée?s?|inhumée?s?)|meurt|meurent|mourut|moururent|décède(?:nt)?|décéda|épouse(?:nt)?|épousa|se\\s+mari(?:e|ent|a|èrent)|s[’']est\\s+mariée?|se\\s+sont\\s+mariée?s)(?!\\p{L})`, 'iu');
    /** « la mort de sa belle-mère », « sa fille Rose épouse… » : l'événement est celui d'un parent → {nom : écrit juste après, ou ''} ; sinon null */
    function parente(t) {
        t = String(t || ''); const a = PAR1.exec(t), b = a ? null : PAR2.exec(t); if (!a && !b) return null; const j = a ? a.index + a[0].length : b.index + b[1].length, n = names(t).find(n => n.i >= j && /^[\s,]{1,2}$/.test(t.slice(j, n.i))); return {nom: n ? n.raw : ''};
    }
    const NOMLIEU = "\\p{Lu}[\\p{L}’'-]*(?:[ -](?:(?:sur|sous|en|lès|les|le|la|de|du|des)[ -]|d[’']|l[’'])*\\p{Lu}[\\p{L}’'-]*)*", NOMDIT = /\p{Lu}[\p{L}’'-]+(?:\s+(?:(?:de|du|des|la|le)\s+|d[’'])?\p{Lu}[\p{L}’'-]+)*/u;
    const DEQUI = new RegExp(`(?<!\\p{L})([Mm]orts?|[Dd]écès|[Nn]aissances?|[Bb]aptêmes?|[Mm]ariages?|[Nn]oces|[Ii]nhumations?|[Ss]épultures?|[Ee]nterrements?|[Oo]bsèques)(\\s*,?\\s+à\\s+${NOMLIEU}\\s*,?)?(?:\\s*,?\\s+(?:le|en|vers)\\s+\\d[^.;:()]{0,22}?\\d{4}\\s*,?)?\\s+(?:de\\s+(?:la\\s+|l[’']\\s*)?|du\\s+|des\\s+|d[’']\\s*)(?!\\d|an\\s|année)([^.;:,()«»]+)`, 'u');
    const PARENT = new RegExp(`^(?:\\p{Ll}[\\p{L}’'-]*\\s+){0,3}?${LIEN}(?!\\p{L})`, 'u'), PARDE = new RegExp(`(?<!\\p{L})(?:(?:la|le|une?|sa|son)\\s+|l[’'])?(?:${LIEN}|veuve|veuf|fiancée?)\\s+(?:de\\s+|d[’'])(?:(?:feue?|défunte?|M\\.|Monsieur)\\s+)?$`, 'iu');
    /** l'événement dit de qui il est : « Mariage de Jean Durand à Tulle », « Naissance à Tulle d'un fils, Michel », « Rose, fille d'Étienne Mazaud, est née » → {nom} (ou {nom: ''} : un parent, sans son nom) ; null : il ne le dit pas, ou c'est bien lui */
    function pourQui(t, qui) {
        t = String(t || ''); const p = parente(t); if (p) return p; const moi = fold(qui || '').split(' ').filter(Boolean), lui = z => memeNom(z, qui) || fold(z).split(' ').every(w => moi.includes(w)), apres = j => { const n = names(t).find(n => n.i >= j && /^[\s,]{1,2}$/.test(t.slice(j, n.i))), m = n ? null : new RegExp('^[\\s,]{1,2}(' + NOMDIT.source + ')', 'u').exec(t.slice(j)); return n ? n.raw : m ? m[1] : ''; };
        const m = DEQUI.exec(t); if (m) {
            const c = m[3], k = PARENT.exec(c); if (k) return {nom: apres(m.index + m[0].length - c.length + k[0].length)}; const N = names(c), dit = m[2] ? null : NOMDIT.exec(c.replace(/\s+(?:à|en|le|vers|avant|après|avec|par|dans|chez|aux?)\s.*$/u, '')), nom = N[0]?.raw || dit?.[0] || '';
            if (nom) return lui(nom) || /^(?:mariage|noces)/i.test(m[1]) && N[1] && lui(N[1].raw) && !PARDE.test(c.slice(0, N[1].i)) ? null : {nom}; if (/^[nbm]a/i.test(m[1]) && !m[2]) return {nom: ''}; // « Mariage de l’aînée » (« mort de la fièvre » : c'est bien lui)
        }
        if (!moi.length) return null; const A = [...t.matchAll(new RegExp(`(?<!\\p{L})${String(qui).trim().split(/\s+/).map(z => z.replace(/[^\p{L}\p{N}]/gu, '\\$&')).join('\\s+')}(?!\\p{L})`, 'giu'))]; if (!A.length || !A.every(a => PARDE.test(t.slice(0, a.index)))) return null;
        const i = PARDE.exec(t.slice(0, A[0].index)).index, av = names(t).find(n => n.j <= i && /^[\s,]*$/.test(t.slice(n.j, i))); return {nom: av ? av.raw : apres(A[0].index + A[0][0].length)}; // il n'est là que comme père, mari, fils…
    }
    /** « jean Durand », dans un document sur Étienne Mazaud : un prénom est écrit, et ce n'est pas le sien */
    const autrePrenom = (n, qui) => { const w = fold(n).split(' ').filter(Boolean), moi = fold(qui).split(' '), p = w.filter(z => PRENOMS.has(z)); return w.length > 1 && p.length > 0 && !p.some(z => moi.includes(z)); };
    /** de qui parle une info : {lead: true} la personne du document · {nom} quelqu'un d'autre · {nom: ''} la phrase ne le dit pas, c'est à toi de choisir */
    function quiDe(x, qui) {
        const Q = x.F.filter(F => F.k === 'qui').map(F => F.v), vie = VIE.test(x.ty || '') || !!x.flou, il = /^(ils?|elles?|on)(?!\p{L})/iu.test(x.titre || '');
        if (x.s === 'nom') return qui && autrePrenom(x.titre, qui) ? {nom: x.titre} : {lead: true}; if (/^(date|fait|acte|libre)$/.test(x.s)) { const p = vie || x.s === 'libre' && VIE.test(typeOf(x.titre || '')?.[0] || '') ? pourQui(x.titre, qui) : parente(x.titre); if (p) return p; }
        if (/^(fait|corr)$/.test(x.s)) return {lead: true}; if (x.s === 'fam') return {nom: Q[0] || ''}; if (qui && (Q.some(q => memeNom(q, qui)) || fold(x.titre).includes(fold(qui)))) return {lead: true};
        if (x.phrase && vie && (x.flou || il || !Q.length)) return {nom: ''}; // « Il serait né entre 1785 et 1788. » : peut-être un autre
        if (!Q.length) return qui ? {lead: true} : {nom: ''}; return !qui || vie && !il ? {nom: Q[0]} : {lead: true};
    }
    const RIEN = /^(?:[\s?—–\-./…*]*|(?:date\s+|lieu\s+)?(?:inconnue?s?|incertaine?s?|non\s+(?:trouvé|connu|renseigné|indiqué|précisé|retrouvé|su|donné|dit)e?s?|pas\s+(?:trouvé|connu|retrouvé|su|dit)e?s?|(?:on|je)\s+ne\s+sai[ts]\s+pas|n\.?\s?c\.?|néant|aucune?|sans\s+date|à\s+(?:chercher|trouver|vérifier))[\s.?!]*)$/iu;
    const REPUB = /(?:(?<!\d)\d{1,2}(?:er)?\s+)?(?:vendémiaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|floréal|prairial|messidor|thermidor|fructidor)\s+an\s+(?:[IVX]+|\d{1,2})(?!\p{L})/iu, CHIFFRES = /(?<!\d)\d{1,2}[/.-]\d{1,2}[/.-]\d{4}(?!\d)/;
    const ESTLIEU = new RegExp(`^${NOMLIEU}(?:\\s*\\(\\s*${NOMLIEU}\\s*\\)|\\s*,\\s*${NOMLIEU})?$`, 'u');
    /** « Né », « Mort » d'une personne citée : « Valombre, 8 décembre 1843 » → {date, place} ; ce qu'on ne sait pas découper reste entier dans text ; « Inconnu », « ? », « vivant en 1840 » → {} */
    function vie(t) {
        t = String(t || '').trim(); if (RIEN.test(t) || /(?<!\p{L})(?:vivante?|en vie|vit encore)(?!\p{L})/iu.test(t)) return {}; const net = s => s.replace(/^[\s,;:.(–—-]+|[\s,;:(–—-]+$/g, '').trim();
        const D = dates(t), z = CHIFFRES.exec(t) || REPUB.exec(t); let i = -1, j = -1;
        if (z) { i = z.index; j = i + z[0].length; } else if (D.length) { i = D[0].i; j = D[0].j; if (D.length > 1) { if (/^\s*(?:ou|\/)\s*(?:en\s+|le\s+|vers\s+)?$/i.test(t.slice(j, D[1].i)) && D.length === 2) j = D[1].j; else return {date: D[0].raw, text: t}; } }
        const av = net((i < 0 ? t : t.slice(0, i)).replace(/(?:^|[\s,(])(?:le|en|l[’']an)\s*$/iu, '')), ap = i < 0 ? '' : net(t.slice(j)), R = [av, ap].map(s => net(s.replace(/^(?:née?|naît|morte?|décédée?|meurt)(?!\p{L})/iu, '')).replace(/^(?:à|au|aux|en)\s+(?=\p{Lu})/iu, '').replace(/\)$/, z => (s.includes('(') && !/^\(/.test(s) ? z : ''))).filter(Boolean);
        const o = i < 0 ? {} : {date: t.slice(i, j).trim()}; if (!R.length) return i < 0 ? {} : o; if (R.length === 1 && R[0].length <= 60 && ESTLIEU.test(R[0])) return {...o, place: R[0]}; return {...o, text: t};
    }

    /* ═════════ 4. le tri : ce que le document propose ═════════ */
    const LAB = {fait: ['👤', 'Ce qu’il dit de la personne'], gens: ['👥', 'Les gens cités'], fam: ['👪', 'Tes noms de famille'], date: ['📅', 'Dates et événements'], acte: ['📜', 'Actes cités, avec leur cote'], nom: ['✍️', 'Façons d’écrire le nom'], piste: ['🧭', 'À faire, à chercher'], question: ['❓', 'Ce qu’il ne sait pas'], vide: ['🚫', 'Cherché, pas trouvé'], corr: ['🩹', 'Erreurs corrigées'], lettre: ['✉️', 'Lettres prêtes'], livre: ['📚', 'Livres et sites cités'], releve: ['🗂', 'Grandes listes']};
    const hd = (h, re) => h.findIndex(x => re.test(fold(x)));
    function extract(model, o = {}) {
        const p0 = fold(o.qui || '').split(' ')[0]; if (p0.length > 2) PRENOMS.add(p0);
        const {blocks: Bk} = model, out = [], acts = new Map(), use = new Set(), under = (b, re) => b.sect.some(i => re.test(fold(Bk[i].text)));
        const at = (b, i, j, c) => ({b: b.i, c: c ?? -1, i, j});                                   // une place : bloc, cellule, du caractère i au caractère j
        const whole = (b, c) => c >= 0 ? at(b, 0, b.cells[c].text.length, c) : at(b, 0, b.text.length);
        const add = x => { x.id = out.length; const pl = x.ou.filter(a => a.j > a.i); if (pl.length) x.ou = pl; if (x.s === 'fait' && x.pers) x.s = 'gens'; x.page = Bk[x.ou[0].b].page; x.n = Bk[x.ou[0].b].n; out.push(x); return x; };
        const f = (k, nom, b, i, j, c, v) => { const t = c >= 0 ? b.cells[c].text : b.text; const raw = t.slice(i, j); return {k, nom, raw, v: v ?? raw, a: at(b, i, j, c)}; };
        const ref = (t, b, c) => refs(t).flatMap(r => r.ids).filter((x, i, a) => a.indexOf(x) === i);
        /* ── les actes : un titre « P7. Le décès, 2 juin 1822 », sa ligne de cote, sa transcription, son image ── */
        const H = Bk.filter(b => b.t === 'h');
        H.forEach((h, k) => {
            const m = /^(?:(?:Pièce|Piece|Acte|Document|Doc\.?|N°|Annexe)\s+)?([A-Z]{1,2})?\s?(\d{1,3})((?:\s*(?:à|et|-|–)\s*[A-Z]?\d{1,3})*)\s*[.:)–-]\s*(.+)$/.exec(h.text) || null, next = H.slice(k + 1).find(x => x.lvl <= h.lvl), end = next ? next.i : Bk.length, sec = Bk.slice(h.i + 1, end), src = sec.slice(0, 3).find(b => (b.t === 'cap' || b.t === 'p' && b.text.length < 260) && /\b(AD|AN|SHD|AM|Archives|archives|registre|image|folio|f°|cote|Mairie|minutes?|Juge de paix)\b/.test(b.text) && (cote(b.text) || /image|acte n|Juge|minute/i.test(b.text)));
            const D = dates(h.text)[0]; if (!m && !(src && D)) return; if (m && !m[1] && !src) return; if (!src && !D) return;
            const ids = m && m[1] ? [m[1] + m[2], ...refs(m[1] + m[2] + m[3]).flatMap(r => r.ids), ...(m[3].match(/[A-Z]\d{1,3}/g) || [])] : [], q = sec.filter(b => b.t === 'q' && b.text.length > 60), T = typeOf(m ? m[4] : h.text);
            const F = []; const ti = m ? h.text.indexOf(m[4]) : 0; if (T) { const z = T[3].exec(h.text.slice(ti)); F.push({...f('type', 'Quel acte', h, ti + z.index, ti + z.index + z[0].length, -1), v: T[2]}); }
            if (D) F.push(f('date', 'Date', h, D.i, D.j, -1)); names(h.text.slice(ti)).slice(0, 2).forEach(n => F.push(f('qui', 'Qui', h, ti + n.i, ti + n.j, -1)));
            if (src) { const c = cote(src.text), i = c ? src.text.indexOf(c) : -1; F.push(f('source', 'Source', src, 0, src.text.length, -1)); if (i >= 0) F.push(f('cote', 'Cote', src, i, i + c.length, -1)); const im = /\b(?:image|images|im\.|vue|photo|folio|f°)\s*n?°?\s*(\d+[a-z]*(?:\s?(?:dr\.|g\.|droite|gauche|recto|verso))?)/i.exec(src.text); if (im) F.push(f('image', 'Image', src, im.index, im.index + im[0].length, -1)); const ac = /\bacte\s*n?°?\s*(\d+)/i.exec(src.text); if (ac) F.push(f('num', 'Acte n°', src, ac.index, ac.index + ac[0].length, -1)); }
            if (q.length) F.push({k: 'texte', nom: 'Transcription', raw: q.map(b => b.text).join('\n'), v: q.map(b => b.text).join('\n'), a: whole(q[0]), long: 1, plus: q.slice(1).map(b => whole(b))});
            const x = add({s: 'acte', ty: T?.[0] || '', ico: T?.[1] || '📜', titre: h.text, F, ou: [whole(h), ...(src ? [whole(src)] : [])], refs: [], ids: [...new Set(ids)], sec: [h.i, end], doute: src && PRUDENCE.test(src.text) ? PRUDENCE.exec(src.text)[0] : ''});
            ids.forEach(id => acts.set(id, x.id)); sec.forEach(b => b.act = x.id);
        });
        /* ── les tableaux ── */
        const T = []; let t = null; for (const b of Bk) { if (b.t !== 'tr') { if (b.t !== 'cap') t = null; continue; } const k = b.head.map(fold).join('|'); if (!t || t.k !== k) T.push(t = {k, head: b.head, rows: []}); t.rows.push(b); }
        const merged = []; for (const x of T) { const y = merged.find(z => z.k === x.k && x.k.replace(/\|/g, '') && x.rows[0].page - z.rows[z.rows.length - 1].page < 2); y ? y.rows.push(...x.rows) : merged.push(x); }
        for (const tb of merged) {
            const h = tb.head, c = {q: hd(h, /^(question|champ|info|quoi|sujet)/), v: hd(h, /ce qu on peut dire|valeur|reponse|ce qu on sait/), d: hd(h, /degre|certitude|fiabilite/), p: hd(h, /preuve|source|reference/), date: hd(h, /^(date|dates|annee|quand)/), ev: hd(h, /evenement|fait|ce qui se passe|quoi/), g: hd(h, /graphie|^formes?$|orthographe|nom ecrit|ecrit ainsi/), age: hd(h, /^age/), doc: hd(h, /document|acte|registre/), cote: hd(h, /^cotes?\b/), act: hd(h, /action|demarche|a faire|que faire/), att: hd(h, /attend|ce qu elle peut donner|resultat|ce que je regarde/), pri: hd(h, /priorite|ordre/), faux: hd(h, /disait|affirmation|faux|erreur/), vrai: hd(h, /^c est|ce que disent|corrig/), nom: hd(h, /^(nom|noms|personne|homme|prenom)/), concl: hd(h, /conclusion|qui c est/)};
            const R = tb.rows, cx = (b, k) => k >= 0 && b.cells[k] ? b.cells[k].text : '';
            if (R.length > (o.grand || 80)) { add({s: 'releve', ico: '🗂', titre: under(R[0], /./) ? Bk[R[0].sect.at(-1)].text : h.join(' · '), F: [f('col', 'Colonnes', R[0], 0, 0, 0, h.filter(Boolean).join(' · ')), f('n', SENS('Lignes', 'lines'), R[0], 0, 0, 0, String(R.length))], ou: [whole(R[0])], n0: R.length, refs: []}); R.forEach(b => use.add(b.i)); continue; }
            const lire = (s, mk) => { for (const b of R) { const x = mk(b); if (x) { use.add(b.i); add({s, ...x, refs: x.refs || []}); } } };
            if (c.faux >= 0 && c.vrai >= 0) lire('corr', b => ({ico: '🩹', titre: cx(b, c.faux), F: [f('faux', 'Il disait', b, 0, cx(b, c.faux).length, c.faux), f('vrai', 'Il corrige', b, 0, cx(b, c.vrai).length, c.vrai)], ou: [whole(b, c.vrai), whole(b, c.faux)]}));
            else if (c.d >= 0 && (c.v >= 0 || c.q >= 0 || c.nom >= 0)) lire('fait', b => {
                const qk = c.q >= 0 ? c.q : c.nom >= 0 ? c.nom : 0, dg = degre(cx(b, c.d)), rf = ref(cx(b, c.p)), F = [], v = c.v >= 0 ? [c.v] : h.map((_, k) => k).filter(k => k !== qk && k !== c.d && k !== c.p); if (!cx(b, qk)) return null;
                for (const k of v) if (cx(b, k)) F.push(f(c.v >= 0 ? 'valeur' : 'val' + k, c.v >= 0 ? cx(b, qk) : h[k], b, 0, cx(b, k).length, k)); const D = c.v >= 0 ? dates(cx(b, c.v)) : []; const ty = typeOf(cx(b, qk)); if (ty && /mort|naissance|mariage/.test(ty[0]) && D.length) F.push(f('date', 'Date', b, D[0].i, D[0].j, c.v));
                if (c.p >= 0 && cx(b, c.p)) F.push(f('preuve', 'Preuve citée', b, 0, cx(b, c.p).length, c.p));
                const pers = c.nom >= 0 && c.q < 0 ? cx(b, c.nom) : ''; if (pers) { const n = names(pers)[0]; F.unshift(f('qui', SENS('Nom', 'surname'), b, 0, pers.length, c.nom)); return {s: 'gens', cle: n?.nom ? cleNom(n) : fold(pers), ico: '👤', titre: pers, pers, deg: dg, degTxt: cx(b, c.d), F, ou: [whole(b, c.nom), ...v.filter(k => cx(b, k)).map(k => whole(b, k))], refs: rf}; }
                return {ico: ty?.[1] || '👤', ty: ty?.[0] || '', titre: cx(b, qk), pers: '', deg: dg, degTxt: cx(b, c.d), F, ou: [...v.filter(k => cx(b, k)).map(k => whole(b, k)), whole(b, qk)], refs: rf, sous: Bk[b.sect.at(-1)]?.text || ''}; });
            else if (c.date >= 0 && c.g >= 0) lire('nom', b => cx(b, c.g) && ({ico: '✍️', titre: cx(b, c.g), F: [f('nom', 'Écrit ainsi', b, 0, cx(b, c.g).length, c.g), f('date', 'Date', b, 0, cx(b, c.date).length, c.date), ...(c.doc >= 0 && c.doc !== c.g ? [f('doc', 'Dans', b, 0, cx(b, c.doc).length, c.doc)] : [])], ou: [whole(b, c.g), whole(b, c.date)], refs: ref(b.text)}));
            else if (c.date >= 0 && (c.ev >= 0 || c.doc >= 0 || c.age >= 0)) lire('date', b => {
                const e = c.ev >= 0 ? c.ev : c.doc >= 0 ? c.doc : c.age, tx = cx(b, e), D = dates(cx(b, c.date))[0] || (/^\d{4}$/.test(cx(b, c.date).trim()) ? {i: 0, j: 4} : null), ty = typeOf(tx); if (!tx || !cx(b, c.date)) return null; const F = [f('date', 'Date', b, 0, cx(b, c.date).length, c.date), f('ev', 'Ce qui se passe', b, 0, tx.length, e)];
                names(tx).slice(0, 3).forEach(n => F.push(f('qui', 'Qui', b, n.i, n.j, e))); if (c.p >= 0 && cx(b, c.p)) F.push(f('preuve', 'Preuve citée', b, 0, cx(b, c.p).length, c.p)); if (c.age >= 0 && c.age !== e && cx(b, c.age)) F.push(f('age', 'Âge dit', b, 0, cx(b, c.age).length, c.age)); return {ico: ty?.[1] || '📅', ty: ty?.[0] || '', titre: tx, F, ou: [whole(b, e), whole(b, c.date)], refs: c.p >= 0 ? ref(cx(b, c.p)) : [], D: !!D}; });
            else if (c.cote >= 0 || c.act >= 0) lire('piste', b => { const m = c.act >= 0 ? c.act : c.att >= 0 ? c.att : hd(h, /intitule|objet|nature/), tt = h.map((_, k) => k).filter(k => k !== c.cote && k !== c.pri); const F = []; if (c.act >= 0) F.push(f('faire', 'À faire', b, 0, cx(b, c.act).length, c.act)); if (c.cote >= 0 && cx(b, c.cote)) F.push(f('cote', 'Cote', b, 0, cx(b, c.cote).length, c.cote)); tt.filter(k => k !== c.act && cx(b, k)).forEach(k => F.push(f('n' + k, h[k] || 'Note', b, 0, cx(b, k).length, k))); if (c.pri >= 0 && cx(b, c.pri)) F.push(f('pri', h[c.pri], b, 0, cx(b, c.pri).length, c.pri)); const k0 = c.act >= 0 ? c.act : tt.find(k => cx(b, k)) ?? m; return F.length ? {ico: c.cote >= 0 && c.act < 0 ? '🏛' : '🧭', titre: cx(b, k0) || cx(b, c.cote), F, ou: F.filter(x => x.k !== 'pri').map(x => x.a)} : null; });
            else if (c.concl >= 0 && c.nom >= 0) lire('vide', b => ({ico: '🚫', titre: cx(b, c.nom), F: [f('nom', h[c.nom], b, 0, cx(b, c.nom).length, c.nom), f('concl', h[c.concl], b, 0, cx(b, c.concl).length, c.concl)], ou: [whole(b, c.concl), whole(b, c.nom)]}));
        }
        /* ── les parties qui disent ce qu'on ne sait pas, ce qui n'a rien donné, ce qu'il faut faire, les lettres ── */
        const NOT = /^(ce que je n ai pas trouve|ce qui n a rien donne|recherches? sans resultat|pas trouve|cherche et pas trouve)/, Q = /^(ce que je ne sais pas|ce qu on ne sait pas|ce qui reste a trouver|questions? (ouvertes?|qui restent)|inconnu)/, FAIRE = /^(plan d action|a faire|prochaines? etapes?|etape \d|les \w+ demarches|ou chercher|demarches)/;
        for (const b of Bk) {
            if (b.t === 'h' || b.t === 'tr' || use.has(b.i) || b.act !== undefined) continue; const last = b.sect.length ? fold(Bk[b.sect.at(-1)].text) : '';
            if (Q.test(last) && (b.t === 'li' || b.t === 'p')) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'question', ico: '❓', titre: b.text.slice(k), F: [f('q', 'La question', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); }
            else if (NOT.test(last) && (b.t === 'li' || b.t === 'p') && b.text.length > 20) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'vide', ico: '🚫', titre: b.text.slice(k), F: [f('quoi', 'Cherché, pas trouvé', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); }
            else if (FAIRE.test(last) && b.t === 'li' && b.text.length > 12) { use.add(b.i); const k = /^([•\-–☐]|\d{1,2}[.)])\s*/.exec(b.text)?.[0].length || 0; add({s: 'piste', ico: '🧭', titre: b.text.slice(k), F: [f('faire', 'À faire', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: ref(b.text)}); }
        }
        H.forEach((h, k) => { if (!/^lettre \d+|^message pour|^courrier/.test(fold(h.text))) return; const next = H.slice(k + 1).find(x => x.lvl <= h.lvl), sec = Bk.slice(h.i + 1, next ? next.i : Bk.length).filter(b => b.t !== 'cap'); if (!sec.length) return; sec.forEach(b => use.add(b.i)); add({s: 'lettre', ico: '✉️', titre: h.text, F: [f('titre', 'À qui', h, 0, h.text.length, -1), {k: 'texte', nom: 'La lettre', raw: sec.map(b => b.text).join('\n'), v: sec.map(b => b.text).join('\n'), a: whole(sec[0]), long: 1, plus: sec.slice(1).map(b => whole(b))}], ou: [whole(h), whole(sec[0])], refs: []}); });
        for (const b of Bk) if ((b.t === 'li' || b.t === 'p') && !use.has(b.i) && b.sect.length && /^(sources?|bibliographie|livres|references|les sources)\b/.test(fold(Bk[b.sect.at(-1)].text)) && b.text.length > 25 && b.text.length < 700) { use.add(b.i); const k = /^[•\-–]\s*/.exec(b.text)?.[0].length || 0; add({s: 'livre', ico: '📚', titre: b.text.slice(k), F: [f('livre', 'Référence', b, k, b.text.length, -1)], ou: [at(b, k, b.text.length)], refs: []}); }
        /* ── les phrases du texte : une date et un événement, ou un renvoi de plus vers ce qui est déjà proposé ── */
        const key = (ty, D) => ty + '|' + D.iso, byKey = new Map(); out.forEach(x => { if (!x.ty) return; for (const F of x.F) if (F.k === 'date') for (const D of dates(F.raw)) if (D.d) byKey.set(key(x.ty, D), x); });
        for (const b of Bk) {
            if (b.t === 'h' || b.t === 'tr' || b.t === 'som' || use.has(b.i)) continue;
            const re = /[^.!?…]+(?:[.!?…]+(?=\s|$|[»”])|$)(?:\s?[»”])?/g; let m; const S = []; let from = 0; const txt = b.text;
            for (const cut of [...txt.matchAll(/[.!?…](?:\s?»)?\s+(?=[A-ZÀ-ÖØ-Þ«•])/g)].map(z => z.index + z[0].length)) { if (/\b(M|Mme|St|Ste|janv|févr|avr|juil|sept|oct|nov|déc|im|p|vol|t|n°|env|dr|g|cf|art)\.\s+$/i.test(txt.slice(from, cut))) continue; S.push([from, cut]); from = cut; } S.push([from, txt.length]);
            for (const [i, j] of S) {
                const s = txt.slice(i, j).trimEnd(), D = dates(s); if (!D.length || s.length < 14) continue; const lieu = o.lieu && b.t !== 'q' && D.find(d => d.m), cp = couple(s, D), ty = cp ? cp.T || ['', '📅'] : lieu && ['lieu', '🏘']; if (!ty) continue; const d = ty[0] === 'lieu' ? lieu : cp.d, old = d.d && ty[0] ? byKey.get(key(ty[0], d)) : null, place = at(b, i, i + s.length);
                if (old) { if (old.ou.length < 12) old.ou.push(place); continue; } if (b.t === 'q' || b.t === 'cap' || o.phrases === false) continue; if (b.act !== undefined && !o.tout) continue;
                const pr = n => cp?.h ? Math.min(Math.abs(n.j - cp.h.i), Math.abs(n.i - cp.h.j)) : 0, N = names(s).map((n, k) => [n, pr(n), k]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(z => z[0]), F = [f('phrase', 'La phrase', b, i, i + s.length, -1), f('date', 'Date', b, i + d.i, i + d.j, -1), ...N.slice(0, 2).map(n => f('qui', 'Qui', b, i + n.i, i + n.j, -1))], x = add({s: 'date', ico: ty[1], ty: ty[0], titre: s, F, ou: [place], refs: ref(s), phrase: 1, flou: cp?.flou ? 1 : 0, doute: PRUDENCE.exec(s)?.[0] || ''}); if (d.d && ty[0]) byKey.set(key(ty[0], d), x);
            }
        }
        /* ── les gens que le document nomme (prénom et nom), sauf la personne du document et les auteurs des livres ── */
        const moi = o.qui ? cleNom(names(o.qui)[0] || {prenom: o.qui, nom: ''}) : '', P = new Map(out.filter(x => x.s === 'gens').map(x => [x.cle, x])), autres = new Set(moi ? out.filter(x => x.s === 'nom').flatMap(x => { const w = fold(x.titre).split(' ').filter(Boolean); return w.length === 1 ? [moi.split(' ')[0] + ' ' + w[0]] : w.length === 2 && w[0] === moi.split(' ')[0] ? [w.join(' ')] : []; }) : []), big = new Set(out.filter(x => x.s === 'releve').flatMap(x => merged.find(m => m.rows[0].i === x.ou[0].b)?.rows.map(b => b.i) || []));
        for (const b of Bk) {
            if (b.t === 'som' || big.has(b.i) || b.sect.some(i => /^(sources?|bibliographie|livres|les sources)\b/.test(fold(Bk[i].text)))) continue;
            for (const [c, t] of b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]) for (const n of names(t)) {
                if (!n.nom || /^(roi|empereur|ier|ii|iii|iv|vi|xv|xvi|xviii)$/i.test(n.nom)) continue; const k = cleNom(n); if (k === moi || autres.has(k)) continue; const z = P.get(k);
                if (z) { z.fois = (z.fois || 0) + 1; if (z.ou.length < 40 && !z.ou.some(p => p.b === b.i && p.c === c && p.i <= n.i && p.j >= n.j)) z.ou.push(at(b, n.i, n.j, c)); continue; }
                const x = add({s: 'gens', cle: k, ico: '👤', titre: n.raw, pers: n.raw, F: [f('prenom', 'Prénom', b, n.i, n.i + n.prenom.length, c), f('nom', SENS('Nom', 'surname'), b, n.j - n.nom.length, n.j, c)], ou: [at(b, n.i, n.j, c)], refs: [], fois: 1}); P.set(k, x);
            }
        }
        /* ── deux dates différentes pour la même chose ── */
        const g = new Map(); out.forEach(x => { if (!/^(mort|mariage|naissance)$/.test(x.ty) || x.s === 'corr') return; const w = fold(x.F.find(F => F.k === 'qui')?.raw || '').split(' ')[0]; const D = x.F.filter(F => F.k === 'date').flatMap(F => dates(F.raw)).find(d => d.d); if (!D) return; x.jour = D.iso; const k = x.ty + '|' + (w || '-'); (g.get(k) || g.set(k, []).get(k)).push(x); });
        for (const l of g.values()) for (const x of l) for (const y of l) if (x !== y && w1(x) && x.jour !== y.jour && Math.abs(Date.parse(x.jour) - Date.parse(y.jour)) < 40 * 864e5) (x.autre ||= []).push(y.id);
        /* ── les noms de famille que tu cherches : chaque phrase où l'un d'eux est écrit ── */
        const vus = new Map(); for (const nom of [...new Set((o.noms || []).map(n => String(n).trim()).filter(n => fold(n).length > 2))]) for (const p of search(model, nom, 4000)) {
            const b = Bk[p.b]; if (b.t === 'som') continue; const t = p.c >= 0 ? b.cells[p.c].text : b.text, L = /\p{L}/u; if (L.test(t[p.i - 1] || '') || L.test(t[p.j] || '')) continue; const row = p.c >= 0; let i = 0, j = (row ? b.text : t).length; if (!row && t.length > 420) { const s = phrase(model, p); i = Math.max(0, t.lastIndexOf(s, p.i)); j = i + s.length; while (j - i < 160 && j < t.length) { const e = /[.!?…]+(?=\s|$)/.exec(t.slice(j + 1)); j = e ? j + 1 + e.index + e[0].length : t.length; } } const k = p.b + '|' + (row ? 'l' : i), z = vus.get(k); if (z) { if (!z.noms.includes(nom)) z.noms.push(nom); continue; }
            const n = names(t).find(n => n.nom && n.i <= p.i && n.j >= p.j), x = add({s: 'fam', ico: '👪', titre: (row ? b.text : t).slice(i, j), noms: [nom], F: [f('qui', 'De qui ça parle', b, n ? n.i : p.i, n ? n.j : p.j, p.c), {...f('phrase', row ? 'Ce que dit la ligne' : 'Ce que dit le document', b, i, j, -1), long: 1}], ou: [at(b, i, j)], refs: []}); vus.set(k, x);
        }
        out.acts = acts; return keys(out);
        function w1(x) { return x.F.some(F => F.k === 'qui'); }
    }

    /* ═════════ 5. rien d'inventé ═════════ */
    const flat = s => String(s ?? '').normalize('NFKC').replace(/[\u2010\u00ad]/g, '').replace(/[’‘]/g, "'").replace(/[“”«»"]/g, '').replace(/\s+/g, '').toLowerCase();
    /** où une phrase est écrite dans le document (aux espaces, guillemets et coupures de ligne près) : [{b, c, i, j}] */
    function find(model, quote, max = 20) {
        const q = flat(quote), out = []; if (q.length < 3) return out;
        for (const b of model.blocks) for (const [c, t] of b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]) {
            const map = []; let z = ''; for (let i = 0; i < t.length; i++) { const f1 = flat(t[i]); for (const ch of f1) { z += ch; map.push(i); } }
            let p = z.indexOf(q); while (p >= 0) { out.push({b: b.i, c, i: map[p], j: map[p + q.length - 1] + 1}); if (out.length >= max) return out; p = z.indexOf(q, p + q.length); }
        }
        return out;
    }
    /** chercher un mot partout, sans regarder les accents : [{b, c, i, j, page, avant, mot, apres}] */
    function search(model, q, max = 60) {
        const w = [...fold(q)].join(''), out = []; if (w.length < 2) return out;
        for (const b of model.blocks) for (const [c, t] of b.t === 'tr' ? b.cells.map((x, k) => [k, x.text]) : [[-1, b.text]]) {
            const map = []; let z = ''; for (let i = 0; i < t.length; i++) { let g = fold(t[i]); if (!g) g = z.endsWith(' ') || !z ? '' : ' '; for (const ch of g) { z += ch; map.push(i); } }
            let p = z.indexOf(w); while (p >= 0) { const i = map[p], j = map[p + w.length - 1] + 1; out.push({b: b.i, c, i, j, page: b.page, n: b.n, avant: (i > 46 ? '…' : '') + t.slice(Math.max(0, i - 46), i), mot: t.slice(i, j), apres: t.slice(j, j + 60) + (t.length > j + 60 ? '…' : '')}); if (out.length >= max) return out; p = z.indexOf(w, p + w.length); }
        }
        return out;
    }
    /** une clé par proposition, la même à chaque lecture du même document */
    function keys(items) { const n = new Map(); for (const x of items) { const k = x.s + '|' + fold(x.titre).slice(0, 70) + '|' + x.page, i = n.get(k) || 0; n.set(k, i + 1); x.key = k + (i ? '|' + i : ''); } return items; }
    /** la phrase qui contient une place (ou la case du tableau) */
    function phrase(model, a) { const b = model.blocks[a.b]; if (!b) return ''; const t = a.c >= 0 ? b.cells[a.c].text : b.text; if (a.c >= 0) return t; let i = a.i, j = a.j; while (i > 0 && !/[.!?…]\s$/.test(t.slice(Math.max(0, i - 2), i))) i--; while (j < t.length && !/[.!?…]/.test(t[j - 1])) j++; return t.slice(i, j).trim(); }
    /** une liste rendue par une IA : [{info, citation, page}] → chaque citation est retrouvée, ou refusée */
    function verify(model, list) { return (Array.isArray(list) ? list : []).slice(0, 5000).map(x => { const ou = find(model, x.citation || ''), v = String(x.info ?? ''), dit = ou.length ? model.blocks[ou[0].b] : null; return {...x, ou, ok: ou.length > 0, page: dit?.page || 0, pageOk: !x.page || !ou.length || ou.some(o => model.blocks[o.b].page === Number(x.page))}; }); }
    /** la valeur est-elle écrite telle quelle à sa place ? */
    const mot = (model, F) => { const b = model.blocks[F.a.b], t = F.a.c >= 0 ? b.cells[F.a.c].text : b.text; return flat(F.v) === flat(t.slice(F.a.i, F.a.j)) || F.long && flat(F.v).startsWith(flat(t.slice(F.a.i, F.a.j)).slice(0, 40)); };
    /** les rectangles d'une place, sur sa page : [{page, x, y, w, h}] (y = le haut) */
    function rects(model, a) {
        const b = model.blocks[a.b]; if (!b) return []; if (b.t === 'tr' && !(a.c >= 0)) { let o = 0; return b.cells.flatMap((c, k) => { const d = o; o += c.text.length + 3; return rects(model, {b: a.b, c: k, i: Math.max(0, a.i - d), j: Math.min(c.text.length, a.j - d)}); }); } const S = (a.c >= 0 ? b.cells[a.c] : b).segs || [], out = [];
        for (const s of S) { const i = Math.max(a.i, s.o), j = Math.min(a.j, s.o + s.s.length); if (j <= i) continue; const n = s.s.length || 1, x = s.x + s.w * (i - s.o) / n, w = s.w * (j - i) / n, l = out[out.length - 1]; if (l && Math.abs(l.b - s.y) < s.h * .4 && x - (l.x + l.w) < s.h * 1.6) { l.w = Math.max(l.w, x + w - l.x); continue; } out.push({page: s.page, x, y: s.y - s.h * .86, w, h: s.h * 1.14, b: s.y}); }
        return out;
    }

    /* ═════════ 6. le document en bref, et sa nouvelle version ═════════ */
    function about(model) {
        const B = model.blocks, h = B.filter(b => b.t === 'h'), first = B.filter(b => b.page < 2 || !b.page).slice(0, 12), all = first.map(b => b.text).join('\n'), v = /\bversion\s+(\d+(?:\.\d+)?)/i.exec(all), titre = h[0]?.text || B[0]?.text || '', top = new Map();
        for (const b of B.slice(0, 1200)) for (const n of names(b.text)) if (n.nom) { const k = fold(n.raw); const z = top.get(k) || {n: 0, raw: n.raw}; z.n++; top.set(k, z); }
        const seul = /^(\p{Lu}[\p{L}’'-]+)\s+(?:(?:de|du|des|d’|d'|de la|le|la)\s?)?\p{Lu}[\p{L}’'-]+\s*(?:[,:(–—-]|$)/u.exec(titre); if (seul) PRENOMS.add(fold(seul[1]));                       // « Untel Unnom, tailleur de pierre » : le titre apprend un prénom rare
        const T = names(titre).filter(n => n.nom)[0], best = T ? T.raw : [...top.values()].sort((a, b) => b.n - a.n)[0]?.raw || ''; const D = dates(all).filter(d => d.y > 1990).pop();
        return {titre, version: v ? v[1] : '', date: D?.raw || '', qui: best, mots: B.reduce((s, b) => s + (b.text.match(/\S+/g) || []).length, 0), titres: h.length, vide: !B.length};
    }
    /** deux versions du même document : ce qui est nouveau, changé, retiré */
    function compare(A, B) {
        const id = x => x.s + '|' + (x.s === 'gens' ? x.cle : x.s === 'nom' ? fold(x.titre) + '|' + fold(x.F[1]?.v) : x.s === 'acte' && x.ids?.[0] || (x.s === 'date' && !x.phrase ? fold(x.titre).slice(0, 60) : x.s === 'fait' ? fold(x.titre) + '|' + fold(x.pers || '') + fold(x.sous || '') : x.s === 'corr' ? fold(x.titre).slice(0, 60) : fold(x.titre).slice(0, 48))), val = x => fold([x.deg, ...x.F.filter(F => !/^(phrase|preuve|prenom|nom)$/.test(F.k)).map(F => F.v)].join(' '));
        const m = new Map(A.map(x => [id(x), x])), out = {neuves: [], changees: [], retirees: [], pareilles: 0, paires: []}, seen = new Set();
        for (const b of B) { const a = m.get(id(b)); if (!a) { out.neuves.push(b); continue; } seen.add(a); out.paires.push([a, b]); if (val(a) === val(b)) out.pareilles++; else { const d = b.F.map(F => [F, a.F.find(G => G.k === F.k && G.nom === F.nom)]).filter(([F, G]) => fold(F.v) !== fold(G?.v)); out.changees.push({a, b, d, deg: a.deg !== b.deg}); } }
        out.retirees = A.filter(x => !seen.has(x)); return out;
    }
    return {LAB, TYPES, fold, fromPdf, fromNodes, nodesOfText, nodesOfDoc, search, keys, phrase, cleNom, dates, couple, memeNom, parente, pourQui, autrePrenom, quiDe, vie, names, refs, cote, typeOf, degre, extract, find, verify, mot, rects, about, compare};
});
