/* LCNDA — 🖼 « Les photos dont il parle » : le moteur (sans écran, essayé par tests/test-photos-citees.js ; l'écran : heritage-document-lu-photos.js).
 * Il relie un document lu (le modèle d'app-document-lu-core.js) aux photos qu'il cite, et dit comment il le sait :
 *   nom      le nom du fichier est écrit (IMG_3196, DSC00012.JPG)
 *   mot      « photo(s), image(s), vue(s), cliché(s), fichier(s) » suivi d'un numéro, d'une liste ou d'une suite
 *   colonne  une colonne de tableau intitulée Photo, Image, Vue, Fichier (même quand le tableau continue page suivante)
 *   page     une image montrée par une page web, avec sa légende
 *   index    une page d'index : au moins 20 nombres seuls, presque tous des numéros de photos (« MAZAUD Jean · n° 12 · 3245-46 »)
 *   nombre   un nombre seul qui est aussi le numéro d'une photo : toujours « à vérifier »
 * « 3 E 214, image 88 », « bobine 4512, images 9 à 45 » : l'image d'un registre lu sur un site d'archives. Elle reste avec son acte : ce n'est pas
 * une de tes photos, et elle ne « manque » pas (archives) ; sauf si tu dis que tes photos sont numérotées comme ça (vues).
 * Rien n'est inventé. Une seule passe, des Map ; rien ne part sur Internet. */
(function (root, make) {
    if (typeof module === 'object' && module.exports) module.exports = make(require('./app-registre-entier-core.js'));
    else root.LCNDA_PHOTOS_CITEES = make(root.LCNDA_REGISTRE);
})(typeof globalThis !== 'undefined' ? globalThis : this, R => {
    'use strict';
    const EXT = '(?:jpe?g|png|webp|tiff?|heic|heif|gif|bmp|avif)';
    /** un nom de fichier écrit : IMG_3196, DSC00012.JPG, scan-12.png */
    const NOM_SRC = `(?:(?:IMG|DSC[NF]?|PXL|MVIMG|GOPR|SAM|PHOTO)[_-]\\d+(?:_\\d+)*(?:\\.${EXT})?|(?:IMG|DSC[NF]?)\\d{3,}(?:\\.${EXT})?|[\\p{L}\\d_-]*\\d[\\p{L}\\d_-]*\\.${EXT})(?![\\p{L}\\d_])`;
    const NOM = new RegExp(`(?<![\\p{L}\\d_-])${NOM_SRC}`, 'giu');
    const MOT = /(?<![\p{L}\d_])(?:photos?|photographies?|images?|vues?|clich[ée]s?|fichiers?)(?![\p{L}\d_])\s*(?:\(s\))?\s*(?:n[°º]s?|nos?\.|num[ée]ros?)?\s*[:#]?\s*\(?\s*(?:de\s+)?/giu;
    const ITEM = new RegExp(`(?:n[°º]s?\\s*)?(?:(${NOM_SRC})|(\\d{1,6})(?![\\p{L}\\d_]))`, 'iyu');
    const SEP = /\s*(?:[,;/&+]|et(?![\p{L}])|puis(?![\p{L}])|ainsi que(?![\p{L}]))\s*/iyu, SUITE = /\s*(?:à(?![\p{L}])|au(?![\p{L}])|[-–—→]|\.\.+)\s*/iyu;
    /** ce qui suit un nombre et dit que ce n'est pas un numéro de photo */
    const APRES = /^(?:\s*(?:€|%|°|francs?(?![\p{L}])|fr\.|F(?![\p{L}])|livres?(?![\p{L}])|euros?|sous(?![\p{L}])|ans?(?![\p{L}])|habitants|hommes|femmes|soldats|lignes|noms|mots|pages?(?![\p{L}])|personnes|kg|km|cm|mètres|m(?![\p{L}])|heures|h(?![\p{L}])|er(?![\p{L}])|e(?![\p{L}])|ème|janv|févr|fevr|mars(?![\p{L}])|avril|mai(?![\p{L}])|juin|juil|août|aout|sept|octobre|novembre|décembre)|[./:]\d)/iu, COTE = /^\s+\p{Lu}{1,3}\s*\d/u; // « 214 J 5 »
    /** ce qui précède et dit : une cote, une page, un numéro d'acte, une date, un montant */
    const AVANT = /(?:(?<![\p{L}])(?:p|pp|pages?|n|no|num|numéro|f|fol|folio|art|actes?|cotes?|lot|vol|tome|t|matricule|rang|ligne|article|registre|liasse|boîte|série|dossier)\.?\s*[°º]?\s*|[°º#§€]\s*|(?<![\p{L}])\p{Lu}{1,3}\s*|\d\s*(?:\p{Lu}\p{Ll}?)\s+|\d[./:,]|(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|an)\s+)$/u;
    const AVANT_I = /(?<![\p{L}])(?:p|pp|pages?|n|no|num|numéro|folio|art|actes?|cotes?|lot|tome|matricule|ligne|article|liasse|boîte|série|dossier)\.?\s*[°º]?\s*$/iu;
    const NOMBRE = /(?<![\p{L}\d_])\d{3,6}(?![\p{L}\d_])/gu;
    const COL = /^((n|no|nos|num|numero|numeros) (de |d )?)?(photos?|photographies?|images?|vues?|fichiers?|cliches?)\b/;
    const fold = s => R.fold(s).replace(/[^a-z0-9]+/g, ' ').trim();
    /* une image d'archives : « image », « vue » (jamais « photo »), après une cote, une bobine ou un registre — dans la phrase, la case ou la ligne */
    const VUE = /^(?:images?|vues?)/i, FACE = /^\s*(?:dr?\.|g\.|droite|gauche|recto|verso)(?![\p{L}])/iu;
    const DEPOT = /(?<![\p{L}])(?:bobines?|microfilms?|films?|rouleaux?|registres?|reg\.|cotes?|liasses?|archives|minutes|paroissiaux|matricules?)(?![\p{L}])/iu, SIGLE = /(?<![\p{L}\d])(?:AD|AN|AM|AC|ANOM|SHD|GR|BMS|NMD)(?![\p{L}\d])/u;
    const COTEE = /(?<![\p{L}\d/])(?:\d{1,4}\s?\p{Lu}{1,3}\s?(?:\p{Lu}\s?)?\/?\s?\d{1,5}|\p{Lu}{1,3}\s?\d{3,6}|\d{2,4}\/\d{2,5}|(?:E[- ]?d[ée]p[ôo]t)\s?\d*)(?![\p{L}])/u, LONGUE = /(?<!\d)\d{6,}(?!\d)/;
    const depot = s => DEPOT.test(s) || SIGLE.test(s) || COTEE.test(s);
    /** la phrase, jusqu'à la place i (les points de « im. », « dr. », « reg. » ne la finissent pas) */
    const phraseAvant = (t, i) => { const s = t.slice(Math.max(0, i - 260), i); let a = 0; for (const m of s.matchAll(/[.!?…;](?:\s?»)?\s+(?=[\p{Lu}«\d])/gu)) if (!/(?<![\p{L}])(?:im|dr|g|reg|p|f|fol|vol|t|n|art|st|ste|env)\.\s*$/iu.test(s.slice(0, m.index + 1))) a = m.index + m[0].length; return s.slice(a); };
    const annee = n => n >= 1000 && n <= 2100;
    const unite = b => b.page || Math.floor(((b.n || 1) - 1) / 45) + 1;
    const at = (re, t, i) => { re.lastIndex = i; return re.exec(t); };

    /* ═════════ les photos qu'on a ═════════ */
    /** les clés d'une photo : son titre, la fin d'un titre « Registre 1793 — IMG_3196 », son numéro dans le registre, son nom de fichier */
    function cles(p) {
        const n = String(p.name ?? p.title ?? ''), d = n.lastIndexOf(' — '), out = [R.photoKey(n)];
        if (d >= 0) out.push(R.photoKey(n.slice(d + 3)));
        if (p.k) out.push(String(p.k));
        if (p.file && !/^[0-9a-f]{20,}\./i.test(p.file)) out.push(R.photoKey(p.file));
        return [...new Set(out.filter(Boolean))];
    }
    /** [{id, name, k?, file?}] → {m: Map(clé → [id]), by: Map(id → photo)} ; deux photos pour une clé : les deux sont gardées */
    function index(photos) {
        const m = new Map(), by = new Map();
        for (const p of photos || []) { by.set(p.id, p); for (const k of cles(p)) { const l = m.get(k); if (!l) m.set(k, [p.id]); else if (!l.includes(p.id)) l.push(p.id); } }
        return {m, by};
    }

    /** « 3245-46 », « 3298 à 302 » : la fin d'une suite écrite en court → 3246, 3302 ; 0 si ce n'en est pas une */
    const abrege = (a, raw) => { const s = String(a); if (raw.length < 2 || raw.length >= s.length) return 0; let v = Number(s.slice(0, -raw.length) + raw); if (v <= a && raw.length >= 3) return 0; if (v < a) v += 10 ** raw.length; return v > a && v - a <= 60 ? v : 0; };
    const COURT = /^\s?[-–—]\s?(\d{2,4})(?![\d\p{L}]|[/.]\d)/u;

    /* ═════════ lire une liste : « 3213, 3369 et 3371 », « 3230 à 3232 » ═════════ */
    /** à partir de la place i ; has(clé) : la photo existe ; rend les citations et la place où la liste s'arrête */
    function liste(t, i, has, put) {
        let prev = null, long = 0, range = false, j = i;
        for (let n = 0; n < 400; n++) {
            const m = at(ITEM, t, j); if (!m) break;
            const raw = m[1] || m[2], e = ITEM.lastIndex, s = e - raw.length; let key = R.photoKey(raw), v = m[2] ? Number(m[2]) : 0;
            if (range && m[2] && prev?.v && !APRES.test(t.slice(e, e + 16))) { const p = abrege(prev.v, raw); if (p) { for (let k = prev.v + 1; k <= p; k++) put(String(k), prev.s, e); prev = {v: p, key: String(p), s}; j = e; const b = at(SEP, t, j); if (!b) break; range = false; j = b.index + b[0].length; continue; } }
            if (m[2]) {
                const apres = t.slice(e, e + 16);
                if (COTE.test(apres) || APRES.test(apres) && !/^\/\d{3}/.test(apres)) break;
                if (long && raw.length < long - 1) break;
                if (annee(v) && !has(key)) break;
                long ||= raw.length;
            }
            if (range && prev && m[2] && prev.v && v > prev.v && v - prev.v <= 200) for (let k = prev.v + 1; k < v; k++) put(String(k), prev.s, e);
            else if (range && prev && m[1]) { const a = Number(prev.key), b = Number(key); if (b > a && b - a <= 200) for (let k = a + 1; k < b; k++) put(String(k), prev.s, e); }
            if (!(m[2] && raw.length < 3 && !has(key))) put(key, s, e); // « vue 2 » sans photo 2 : ne pas la dire manquante
            prev = {v, key, s}; j = e;
            const a = at(SUITE, t, j); if (a && at(ITEM, t, SUITE.lastIndex)) { range = true; j = a.index + a[0].length; continue; }
            const b = at(SEP, t, j); if (b) { range = false; j = b.index + b[0].length; continue; }
            break;
        }
        return j;
    }

    /* ═════════ une passe sur le document ═════════ */
    /** → {sur: [citations écrites], seuls: [nombres seuls]} ; chaque citation {key, b, c, i, j, u, how} */
    function lire(model, has) {
        const sur = [], seuls = []; let col = null, cotes = null;
        for (const b of model?.blocks || []) {
            const u = unite(b), tr = b.t === 'tr';
            let cols = null; const tete = tr ? b.head || [] : [], ligne = tr ? (cotes?.h === b.head ? cotes : cotes = {h: b.head, k: tete.map((h, k) => (depot(h) || LONGUE.test(h) ? k : -1)).filter(k => k >= 0)}).k : []; // les colonnes « Cote », « Bobine », « Registre » du tableau
            if (tr) {
                const head = b.head || [], ici = head.map((h, k) => (COL.test(fold(h)) ? k : -1)).filter(k => k >= 0);
                if (ici.length) cols = ici;
                else if (col && b.i === col.i + 1 && b.cells.length === col.n && head.every(h => !h || /^[\d\s,;à-]+$/.test(h))) cols = col.cols; // le tableau continue
                col = cols ? {i: b.i, n: b.cells.length, cols} : null;
            } else col = null;
            // dans un PDF, un titre centré tombe souvent à côté de ses cases : case vide sous « Photo » → la voisine faite de numéros seuls
            const ou = cols?.map(k => (b.cells[k]?.text.trim() ? k : [k - 1, k + 1].find(v => /^\s*\d{3,6}(?:\s*(?:[,;/&+–—-]|et|à)\s*\d{1,6})*\s*$/.test(b.cells[v]?.text || '') && !annee(Number(b.cells[v].text))) ?? k));
            for (let c = tr ? 0 : -1; c < (tr ? b.cells.length : 0); c++) {
                const t = tr ? b.cells[c].text : b.text; if (!t || !/\d/.test(t)) continue;
                const pris = [], vu = new Set(), put = (how, vue) => (key, i, j) => { const k = key + '|' + i; if (key && !vu.has(k)) { vu.add(k); sur.push({key, b: b.i, c, i, j, u, how, ...(vue ? {vue: 1, arch: vue(i, j)} : {})}); pris.push([i, j]); } };
                const voisine = () => tr && b.cells.some((z, k) => k !== c && (ligne.includes(k) && /\d/.test(z.text) || COTEE.test(z.text) && !/^\s*\d{1,2}\s/.test(z.text))); let vois = null; // une autre case de la ligne donne la cote
                let m;
                if (ou?.includes(c)) { // la case d'une colonne « Photo » : seulement si elle ressemble à une liste de photos
                    const reste = t.replace(NOM, '').replace(/photos?|images?|vues?|fichiers?|clich[ée]s?|n[°º]s?|et|puis|à|au/giu, '').replace(/[\d\s,;/&+().?✓*–—→-]/g, '');
                    if (reste.length <= 6 && !/(?<![\p{L}])p\.\s*\d/iu.test(t)) { const re = /[\d\p{L}]/gu; for (let i = 0; i < t.length;) { re.lastIndex = i; const d = re.exec(t); if (!d) break; const h = tete[c] || '', f = liste(t, d.index, has, put('colonne', VUE.test(fold(h).replace(/^(?:n|no|nos|num|numeros?) (?:de |d )?/, '')) ? () => (depot(h) || LONGUE.test(h) || ligne.length > 0 || (vois ??= voisine()) ? 1 : 0) : null)); i = f > d.index ? f : d.index + (/^[\p{L}\d_]+/u.exec(t.slice(d.index))?.[0].length || 1); } }
                }
                NOM.lastIndex = 0;
                MOT.lastIndex = 0;
                while ((m = MOT.exec(t))) { const from = MOT.lastIndex; const av = VUE.test(m[0]) ? phraseAvant(t, m.index) : null; liste(t, from, has, put('mot', av === null ? null : (i, j) => (depot(av) || FACE.test(t.slice(j, j + 9)) || (vois ??= voisine()) ? 1 : 0))); MOT.lastIndex = from; }
                NOM.lastIndex = 0;
                while ((m = NOM.exec(t))) { if (!pris.some(([i, j]) => m.index < j && m.index + m[0].length > i)) put('nom')(R.photoKey(m[0]), m.index, m.index + m[0].length); }
                NOMBRE.lastIndex = 0;
                while ((m = NOMBRE.exec(t))) {
                    const i = m.index, j = i + m[0].length; if (annee(Number(m[0])) || pris.some(([a, z]) => i < z && j > a)) continue;
                    const av = t.slice(Math.max(0, i - 16), i), ap = t.slice(j, j + 16);
                    if (APRES.test(ap) || COTE.test(ap) || AVANT.test(av) || AVANT_I.test(av) || (m[0].length === 3 && (/\d[\s\u00a0\u202f]$/.test(av) || /^[\s\u00a0\u202f]\d{3}(?!\d)/.test(ap)))) continue;
                    const de = q => seuls.push({key: String(q), b: b.i, c, i, j, u, how: 'nombre', len: m[0].length}), n = Number(m[0]), co = COURT.exec(t.slice(j, j + 12));
                    seuls.push({key: R.photoKey(m[0]), b: b.i, c, i, j, u, how: 'nombre', len: m[0].length});
                    if (co) { const p = abrege(n, co[1]) || (co[1].length === m[0].length && Number(co[1]) > n && Number(co[1]) - n <= 60 ? Number(co[1]) : 0); if (p) for (let q = n + 1; q <= p; q++) de(q); if (p) NOMBRE.lastIndex = j + co[0].length; } // « 3245-46 » : 3245 et 3246
                }
            }
        }
        const V = sur.filter(x => x.vue), oui = V.filter(x => x.arch).length; if (V.length > 5 && oui >= V.length * .8) for (const x of V) x.arch = 1; // un document qui dit « image » pour les archives, et « photo » pour les siennes
        return {sur, seuls};
    }
    const memo = new WeakMap(); // le même document et les mêmes photos : une seule lecture
    function tout(model, ix, vues = false) {
        const z = memo.get(model); if (z && z.ix === ix && z.vues === vues) return z.r;
        const has = k => ix.m.has(k), lu = lire(model, has), {seuls} = lu;
        // une image d'archives n'est pas une de tes photos ; un numéro long que tu as pourtant : gardé, à vérifier
        const arch = vues ? [] : lu.sur.filter(x => x.arch && !(x.key.length > 3 && has(x.key))), retirees = new Set(arch), sur = arch.length ? lu.sur.filter(x => !retirees.has(x)) : lu.sur;
        // un nombre seul : seulement si le document cite déjà 5 photos pour de sûr, ou si les nombres du même genre sont surtout des photos
        const cinq = new Set(sur.filter(x => has(x.key)).map(x => x.key)).size >= 5, genre = new Map();
        for (const x of seuls) { const g = genre.get(x.len) || genre.set(x.len, new Map()).get(x.len); g.set(x.key, has(x.key)); }
        const oui = len => { const g = genre.get(len); if (cinq) return true; if (g.size < 3) return false; let n = 0; for (const v of g.values()) if (v) n++; return n >= g.size * .6; };
        // une page d'index : ses nombres seuls sont presque tous des photos → ce sont des numéros de photos, sans doute possible
        // (on compte à part les nombres de chaque longueur : « reg. 12 · 3245 », le 12 n'y change rien)
        const pages = new Map(), de = x => x.u + '|' + x.len; for (const x of seuls) { const p = pages.get(de(x)) || pages.set(de(x), [0, 0]).get(de(x)); p[0]++; if (has(x.key)) p[1]++; }
        const index = x => { const p = pages.get(de(x)); return p[0] >= 20 && p[1] >= p[0] * .95; };
        // « image 315 » d'un autre registre : elle ne manque pas, elle n'est pas de ces photos (leurs numéros n'ont pas cette longueur)
        const longs = new Set(sur.filter(x => has(x.key)).map(x => x.key.length));
        const r = {sur: cinq ? sur.filter(x => has(x.key) || longs.has(x.key.length) || x.how === 'nom') : sur, seuls: seuls.filter(x => has(x.key) && oui(x.len)).map(x => (index(x) ? {...x, how: 'index'} : x)), arch};
        memo.set(model, {ix, vues, r}); return r;
    }
    /** les citations reliées à une photo : [{id, key, b, c, i, j, u, how, sure}] */
    function cites(model, ix, vues = false) {
        const r = tout(model, ix, vues), out = [];
        for (const x of [...r.sur, ...r.seuls]) { const l = ix.m.get(x.key); if (l) for (const id of l) out.push({id, key: x.key, b: x.b, c: x.c, i: x.i, j: x.j, u: x.u, how: x.how, sure: x.how !== 'nombre' && !(x.arch && !vues) && l.length === 1}); }
        return out.sort((a, b) => a.b - b.b || a.c - b.c || a.i - b.i);
    }
    const parNum = (a, b) => String(a).localeCompare(String(b), 'fr', {numeric: true});
    /** les numéros cités pour de sûr qui n'ont pas de photo */
    const missing = (model, ix, vues = false) => [...new Set(sans(model, ix, vues).map(x => x.key))].sort(parNum);
    /** les mêmes, avec leurs places : [{key, b, c, i, j, u, how}] */
    const sans = (model, ix, vues = false) => tout(model, ix, vues).sur.filter(x => !ix.m.has(x.key));
    /** les images d'archives citées, laissées avec leur acte : [{key, b, c, i, j, u, how}] */
    const archives = (model, ix) => tout(model, ix, false).arch;
    /** toutes les clés que le document pourrait citer : pour demander à l'app les photos qui leur répondent */
    const candidats = model => { const r = lire(model, () => true); return new Set([...r.sur, ...r.seuls].map(x => x.key)); };

    /* ═════════ une page web : ses images, avec leur légende ═════════ */
    /** doc : la page lue par DOMParser (rien n'est exécuté, rien n'est chargé) → [{name, texte}] */
    function images(doc) {
        const out = [], vu = new Set(), IMG = new RegExp(`\\.${EXT}$`, 'i'), net = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
        const nom = u => { u = String(u || '').trim(); if (!u || /^data:/i.test(u)) return ''; const s = u.split(/[?#]/)[0].split(/[\\/]/).pop(); try { return decodeURIComponent(s); } catch (_) { return s; } };
        doc.querySelectorAll('script,style,template,noscript').forEach(e => e.remove());
        for (const el of doc.querySelectorAll('img, a[href]')) {
            const img = el.tagName === 'IMG';
            const urls = img ? [el.getAttribute('src'), el.getAttribute('data-src'), ...String(el.getAttribute('srcset') || '').split(',').map(s => s.trim().split(/\s+/)[0])] : [el.getAttribute('href')];
            const noms = urls.map(nom).filter(n => IMG.test(n)); if (!noms.length) continue;
            const cap = el.closest('figure')?.querySelector('figcaption'), alt = img ? el : el.querySelector('img');
            const texte = net(cap?.textContent) || net(alt?.getAttribute('alt')) || net(el.getAttribute('title') || alt?.getAttribute('title')) || net((img ? el.closest('p,li,td,dd,figure,div') : el.closest('p,li,td,dd,div') || el)?.textContent);
            const n = noms[0], k = n + '|' + texte; if (!vu.has(k) && out.length < 5000) { vu.add(k); out.push({name: n, texte}); }
        }
        return out;
    }
    /** les images d'une page web → {cites: [{id, key, b, c, i, j, u, how: 'page', sure, phrase, name}], missing: [{key, name, texte}]} */
    function pageCites(imgs, ix, model) {
        const par = new Map(), out = [], sans = [], vu = new Set();
        for (const b of model?.blocks || []) if (b.t !== 'tr' && !par.has(fold(b.text))) par.set(fold(b.text), b); // la légende est aussi dans le texte
        for (const x of imgs || []) {
            const key = R.photoKey(x.name), l = ix.m.get(key), b = par.get(fold(x.texte)), texte = x.texte || x.name;
            if (!l) { if (/\d{3}/.test(key) && !vu.has(key)) { vu.add(key); sans.push({key, name: x.name, texte}); } continue; }
            for (const id of l) out.push({id, key, b: b ? b.i : -1, c: -1, i: 0, j: 0, u: b ? unite(b) : 1, how: 'page', sure: l.length === 1, phrase: texte, name: x.name});
        }
        return {cites: out, missing: sans};
    }

    return {index, cites, missing, sans, archives, candidats, images, pageCites, cles, parNum};
});
