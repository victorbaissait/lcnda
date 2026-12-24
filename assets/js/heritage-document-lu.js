/* LCNDA — 📄 « Un document » (Listes → 📚 Ranger ce qu'on a trouvé) : « Mes documents lus », ouvrir un document et son étape 1.
 * L'app lit le document dans la page (rien ne part, aucune IA), propose seulement ce qui y est écrit, et montre à chaque fois la page et
 * la phrase. Les étapes 2 à 4 (vérifier, le suivi, l'enquête) : heritage-document-lu-b.js. Le moteur, sans écran : app-document-lu-core.js.
 * Le serveur : lib/document_lu.php (dlu_*) ; une info vérifiée est rangée par lib/ranger_dest.php, avec sa source, sa page et sa phrase.
 *   LCNDA_EXT.documentLu : l'état du document ouvert (D), les réglages (O), et ce que les deux fichiers partagent.
 * Le fichier reste dans l'app : un PDF devient un média (Documents) ; un Word, un LibreOffice, une page web ou un texte devient un
 * document du Traitement de texte. Le document d'origine n'est jamais modifié. Essai : tests/test-document-lu.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, M = () => window.LCNDA_DOC_LU;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => !!ext.rangerTrouve?.RO?.() || document.body.classList.contains('is-kiosk');
    const api = (a, p = {}) => A().api(a, p);
    const post = body => A().api('dlu_write', {}, {method: 'POST', body});
    const lang = () => document.documentElement.lang || 'fr', nb = n => (Number(n) || 0).toLocaleString(lang()), pl = (n, a, b) => A().plural(n, a, b || a + 's');
    const de = n => (window.LCNDA_I18N?.de ? window.LCNDA_I18N.de(n) : 'de ' + n);
    const court = (s, n = 90) => (s = String(s || '').replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s;
    const toast = (m, k) => A().toast?.(m, k), pause = (ms = 0) => new Promise(r => setTimeout(r, ms));

    /* ═════════ réglages (ils suivent l'app : genealogie-document-lu) ═════════ */
    const ORD = ['fait', 'acte', 'date', 'gens', 'fam', 'nom', 'piste', 'question', 'vide', 'corr', 'lettre', 'livre', 'releve', 'libre'];
    const KEY = 'genealogie-document-lu', DEF = {montre: 'surligne', couleur: '#ffd400', tout: true, auto: true, prob: 'enq', hypo: 'enq', grand: 80, phrases: true, sans: []};
    const readO = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { o = {}; } o = {...DEF, ...o}; if (!/^#[0-9a-f]{6}$/i.test(o.couleur)) o.couleur = DEF.couleur; if (!Array.isArray(o.sans)) o.sans = []; o.grand = [40, 80, 200].includes(+o.grand) ? +o.grand : 80; return o; };
    let O = readO();
    const setO = patch => { O = X.O = {...O, ...patch}; try { if (JSON.stringify(O) === JSON.stringify(DEF)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(O)); } catch (_) { /* navigation privée */ } };

    /** D : le document ouvert. st[clé] = ce que tu as décidé pour une proposition */
    const D = {step: 1, doc: null, model: null, all: [], items: [], libres: [], fant: [], st: {}, vues: new Set(), coches: new Set(), list: [], by: new Map(), ix: new Map(), q: 'reste', zoom: 1, page: 1, n: 1, max: 150, home: true};
    const X = ext.documentLu = {ext, A, UI, M, T, esc, RO, api, post, nb, pl, de, court, toast, pause, lang, D, O, DEF, ORD, setO, root: null};
    const $ = k => X.root?.querySelector(`[data-z="${k}"]`) || null; X.$ = $;
    const sx = x => D.st[x.key] || {}, B = i => D.model.blocks[i]; Object.assign(X, {sx, B});
    /** redessiner une fois ton geste fini : sinon le champ où tu vas, ou le bouton que tu presses, disparaît sous ton doigt */
    let appui = false; for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) document.addEventListener(n, () => { appui = v; }, true);
    X.apres = f => { if (!appui) return void setTimeout(f, 0); const go = () => { document.removeEventListener('pointerup', go, true); document.removeEventListener('pointercancel', go, true); setTimeout(f, 0); }; document.addEventListener('pointerup', go, true); document.addEventListener('pointercancel', go, true); };
    /** redessiner sans perdre le champ où tu es : ce que tu tapes, le curseur */
    X.sansPerdre = (el, dessine) => {
        const f = document.activeElement, q = f && el?.contains(f) ? [...f.attributes].filter(a => /^(data-|name$)/.test(a.name) || a.name === 'value' && f.type === 'radio').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : '', txt = q && f.matches('textarea,input:not([type="checkbox"],[type="radio"],[type="file"],[type="color"])'), v = txt ? f.value : '', at = txt ? [f.selectionStart, f.selectionEnd] : null; let sc = el?.scrollTop || 0;
        dessine(); if (el && sc) el.scrollTop = sc; const n = q ? el.querySelector(q) : null; if (!n) return; if (txt && n.value !== v) n.value = v; n.focus({preventScroll: true}); try { if (at && at[0] != null) n.setSelectionRange(at[0], at[1]); } catch (_) { /* pas un champ de texte */ }
    };
    X.LAB = () => ({...M().LAB, libre: ['✂️', 'Pris à la main']});
    X.KINDS = [['livre', 'Un livre ou une revue'], ['gens', 'Quelqu’un'], ['asso', 'Une association'], ['ia', 'Une IA'], ['moi', 'Moi'], ['', 'Je ne sais pas']];
    const PQ = {livre: 'Auteur', gens: 'Son nom', asso: 'Laquelle', ia: 'Laquelle'};

    /* ═════════ lire un fichier ═════════ */
    let crcT = null;
    const crc = u8 => { if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8); return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); };
    let libP = null;
    const pdfLib = () => (libP ||= (async () => { const m = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href); m.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href; return ext.clearPdf?.(m) || m; })().catch(e => { libP = null; throw e; }));
    const dit = (m, part = null) => { const e = $('lu'); if (e) e.innerHTML = m ? (UI().spinner ? UI().spinner(m) : esc(m)) + (part == null ? '' : `<div class="dlu-av"><i style="width:${Math.round(part * 100)}%"></i></div>`) : ''; };
    /** un PDF : le texte de chaque page, avec sa place ; la page se dessine plus tard, seulement quand on la regarde */
    async function readPdf(u8, alive = () => true) {
        const doc = await (await pdfLib()).getDocument({data: u8, verbosity: 0, isEvalSupported: false, enableXfa: false}).promise, P = []; let t0 = performance.now();
        for (let n = 1; n <= doc.numPages; n++) {
            const pg = await doc.getPage(n), v = pg.getViewport({scale: 1}), tc = await pg.getTextContent(), m = v.transform, at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; // (une page tournée aussi)
            P.push({n, w: v.width, h: v.height, items: tc.items.filter(i => i.str !== undefined).map(i => ({i, p: at(i.transform[4], i.transform[5])})).map(({i, p}) => ({s: i.str, x: p[0], y: p[1], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]) || i.height || 10, f: i.fontName}))}); pg.cleanup();
            if (performance.now() - t0 > 60) { dit(T('Je lis la page {n} sur {t}…', {n: nb(n), t: nb(doc.numPages)}), n / doc.numPages); await pause(); t0 = performance.now(); if (!alive()) { doc.destroy?.(); throw Object.assign(new Error(''), {name: 'AbortError'}); } }
        }
        dit(T('Je trie ce qu’il dit…'), 1); await pause(20);
        return {model: M().fromPdf(P), pdf: doc, dims: P.map(p => [p.w, p.h])};
    }
    /** une page de texte (Word, LibreOffice, page web, texte) : les titres, les paragraphes, les listes, les tableaux */
    function nodesOfHtml(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html'), N = []; doc.querySelectorAll('script,style,nav,template,noscript').forEach(e => e.remove());
        const walk = e => { for (const c of e.children) { const t = c.tagName.toLowerCase(), h = /^h([1-6])$/.exec(t); if (h) N.push({t: 'h', lvl: +h[1], text: c.textContent}); else if (t === 'table') N.push({t: 'table', rows: [...c.rows].map(r => [...r.cells].map(x => x.textContent.replace(/\s+/g, ' ').trim()))}); else if (t === 'p') N.push({t: 'p', text: c.textContent}); else if (t === 'li') N.push({t: 'li', text: c.textContent}); else if (t === 'blockquote') N.push({t: 'q', text: c.textContent}); else if (t === 'figcaption' || t === 'caption') N.push({t: 'cap', text: c.textContent}); else if (c.children.length) walk(c); else if (c.textContent.trim()) N.push({t: 'p', text: c.textContent}); } }; walk(doc.body); return N;
    }
    const readText = data => ({model: M().fromNodes((data?.sections || []).flatMap(s => nodesOfHtml(s.html || '')))});
    const isPdf = u8 => String.fromCharCode(...u8.subarray(0, 5)).startsWith('%PDF');
    X.readable = /\.(pdf|docx|odt|rtf|md|txt|html?|lcnda-texte)$/i;
    /** un fichier choisi → {R (le texte lu), finger, file, pdf:true|false, data (texte)} */
    async function readFile(file, alive) {
        if (!X.readable.test(file.name) && !/pdf|text|word|opendocument|rtf/i.test(file.type || '')) throw new Error(T('Je ne sais pas lire ce fichier. Donne un PDF, un Word (.docx), un LibreOffice (.odt), une page web ou un texte.'));
        dit(T('Je lis le document…')); await pause(20);
        const u8 = new Uint8Array(await file.arrayBuffer()); if (!u8.length) throw new Error(T('Ce fichier est vide.'));
        const finger = `${u8.length}-${crc(u8)}`, same = await api('dlu_same', {size: u8.length, crc: finger.split('-')[1]}).catch(() => ({}));
        if (/\.html?$/i.test(file.name)) X.photos?.lirePage(finger, u8); // 🖼 ses images, avant qu’elles soient enlevées
        if (isPdf(u8)) return {pdf: true, finger, same, file, lire: () => readPdf(u8, alive)};
        if (/\.pdf$/i.test(file.name)) throw new Error(T('Ce fichier porte le nom d’un PDF, mais ce n’en est pas un.'));
        if (!ext.textDocTools?.readAny) throw new Error(T('Cet écran n’a pas pu se charger. Recharge la page.'));
        let r; try { r = await ext.textDocTools.readAny(file); } catch (e) { throw new Error(T('Je n’arrive pas à lire ce fichier : {e}', {e: e?.message || T('format inconnu')})); }
        return {pdf: false, finger, same, file, data: r.data, name: r.name || file.name.replace(/\.[^.]+$/, ''), lire: async () => { dit(T('Je trie ce qu’il dit…')); await pause(20); return readText(r.data); }};
    }
    async function fetchMedia(m) { const r = await fetch(`media/${encodeURIComponent(m.file || m.filename)}`, {cache: 'default'}); if (!r.ok) throw new Error(T('Le fichier de ce document n’est plus dans l’app.')); return new Uint8Array(await r.arrayBuffer()); }
    /** ranger le PDF dans Documents, par le chemin d'envoi habituel ; accroché à la source du document */
    async function upload(file, source) {
        const fd = new FormData(), h = {'X-CSRF-Token': A().state.csrf}; if (typeof window.LCNDA_GENEALOGY === 'string') h['X-Genealogy'] = window.LCNDA_GENEALOGY;
        fd.append('files[]', file, file.name || 'document.pdf'); fd.append('csrf', A().state.csrf); if (source) fd.append('source_id', source);
        const r = await fetch('upload.php', {method: 'POST', body: fd, headers: h}), j = await r.json().catch(() => ({error: T('Réponse illisible du serveur.')}));
        const id = Number(j.media?.[0]?.id ?? j.media?.[0]) || 0; if (!r.ok || j.error || !id) throw new Error(j.error || T('Le fichier n’a pas pu être gardé.')); return id; // (upload.php rend la liste des numéros)
    }
    Object.assign(X, {crc, pdfLib, readPdf, readText, readFile, nodesOfHtml, upload, dit});

    /* ═════════ le document ouvert ═════════ */
    /** les pages (ou les parties de 45 paragraphes quand le document n'a pas de pages) */
    function unites(model, pdf) { const pages = model.blocks.some(b => b.page), U = new Map(); model.blocks.forEach(b => { b.u = pages ? b.page : Math.floor((b.n - 1) / 45) + 1; (U.get(b.u) || U.set(b.u, []).get(b.u)).push(b); }); let n = pdf ? pdf.numPages : 1; if (!pdf) for (const k of U.keys()) if (k > n) n = k; return {U, unit: pages ? 'page' : 'partie', n}; }
    const p1 = () => Math.max(1, Number(D.doc?.page_one) || 1), num = u => (u >= p1() ? nb(u - p1() + 1) : T('garde {n}', {n: u}));
    const wh = u => (D.unit === 'page' ? (u >= p1() ? T('p. {n}', {n: num(u)}) : num(u)) : T('partie {n}', {n: nb(u)}));
    /** la page telle qu'elle part dans la source (en français simple, sans chiffre groupé) */
    const pageTxt = u => (D.unit === 'page' ? (u >= p1() ? String(u - p1() + 1) : T('garde {n}', {n: u})) : T('partie {n}', {n: u}));
    const source = () => { const d = D.doc || {}, q = d.kind; return `« ${court(d.title, 60)} »${[q === 'ia' ? (d.author ? T('fait par une IA ({n})', {n: d.author}) : T('fait par une IA')) : q === 'moi' ? T('écrit par toi') : d.author, d.year, d.version && T('version {v}', {v: d.version})].filter(Boolean).map(s => ', ' + s).join('')}`; };
    const lead = () => String(D.doc?.lead_name || '').trim(), noms = () => String(D.doc?.names || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 60);
    const extraire = m => M().extract(m, {qui: lead() || ' ', grand: O.grand, phrases: O.phrases, noms: noms(), lieu: D.doc?.kind === 'livre'});
    Object.assign(X, {unites, p1, num, wh, pageTxt, source, lead, noms, extraire});
    const KEPT = ['v', 'dos', 'fiche', 'person', 'choix', 'acte', 'pan', 'maj', 'lieu', 'type', 'avec', 'avecP', 'lead', 'first', 'last', 'viv', 'fam', 'com', 'libre'];
    const dataOf = s => { const o = {}; for (const k of KEPT) if (s[k] !== undefined && s[k] !== null && s[k] !== '' && s[k] !== false) o[k] = s[k]; return Object.keys(o).length ? o : {}; };
    const ofRow = r => ({...(r.data || {}), s: r.state || '', dest: r.dest || undefined, et: r.follow || undefined, label: r.label || '', open: r.open || null, it: r.it || null, pid: r.person_id || 0, quand: r.taken_at ? Date.parse(r.taken_at.replace(' ', 'T')) || 0 : 0});
    Object.assign(X, {dataOf, ofRow});

    function batir() { D.raw = extraire(D.model); D.items = D.raw.filter(x => !O.sans.includes(x.s)); relier(); }
    /** une proposition que tu as prise à la main (ou écrite par l'IA et retrouvée dans le texte) : relue depuis l'app */
    function libreDe(r) {
        const l = r.data?.libre; if (!l) return null; const ok = (l.ou || []).every(a => { const b = B(a.b), t = b && (a.c >= 0 ? b.cells?.[a.c]?.text : b.text); return typeof t === 'string' && a.j <= t.length; });
        let ou = l.ou || []; if (!ok || !ou.length || M().fold(ou.map(txt).join(' ')) !== M().fold(l.mots || ou.map(txt).join(' '))) { ou = M().find(D.model, l.mots || r.phrase, 1); if (!ou.length) return null; }
        return {s: 'libre', ico: '✂️', titre: r.title || court(l.mots, 200), F: (l.F || []).map(F => ({...F, a: F.a ? ou[0] : null, ...(F.plus ? {plus: ou.slice(1)} : {})})), ou, refs: l.refs || [], key: r.key, ia: l.ia ? 1 : 0};
    }
    const txt = a => { const b = B(a.b); return b ? (a.c >= 0 ? b.cells[a.c].text : b.text).slice(a.i, a.j) : ''; };
    function relier() {
        D.all = [...D.items, ...D.libres]; D.by = new Map(D.all.map(x => [x.key, x])); D.ix = new Map();
        // ce que tu avais rangé et que l'app ne propose plus (réglage changé, nouvelle version) : gardé, avec sa phrase
        D.fant = (D.rows || []).filter(r => (D.st[r.key]?.s || D.st[r.key]?.et) && !D.by.has(r.key)).map(r => { const f = r.phrase ? M().find(D.model, r.phrase, 1) : []; return {s: ORD.includes(r.kind) ? r.kind : 'libre', ico: (X.LAB()[r.kind] || ['📌'])[0], titre: r.title, F: [{k: 'texte', nom: 'Ce que tu as rangé', raw: r.phrase || r.title, v: r.title, a: f[0] || null}], ou: f, refs: [], key: r.key, fant: r.orphan ? 2 : 1, deg: r.degree || '', fp: r.file_page}; }).filter(x => sx(x).s === 'pris' || x.ou.length);
        D.all.push(...D.fant); for (const x of D.fant) D.by.set(x.key, x);
        D.all.forEach((x, no) => { x.no = no; x.u = x.ou.length ? B(x.ou[0].b)?.u || 1 : Math.min(D.n, Math.max(1, x.fp || 1)); for (const a of [...x.ou, ...x.F.flatMap(F => F.plus || [])]) (D.ix.get(a.b) || D.ix.set(a.b, []).get(a.b)).push([x, a]); });
        D.actPar = new Map(); D.all.forEach(x => (x.ids || []).forEach(i => D.actPar.set(i, x)));
    }
    Object.assign(X, {batir, relier, txt});

    /** installer un document lu : son texte (R), sa ligne (row), ce que tu y as fait (items) */
    function installer(R, row, items = [], o = {}) {
        X.flush?.(); // ce qui n’est pas encore gardé du document d’avant part avec lui
        D.pdf?.destroy?.(); // le document d'avant libère sa mémoire
        Object.assign(D, {demo: o.demo || 0, doc: row, model: R.model, pdf: R.pdf || null, dims: R.dims || null, st: {}, rows: items, libres: [], fant: [], vues: new Set(row.seen || []), coches: new Set(), sel: null, pass: null, pris: '', place: 0, page: 1, step: 1, q: 'reste', max: 150, nv: null, home: false, fiches: new Map(), gens: new Map(), checks: new Map(), arbre: null,
            mesNoms: null, com: '', comNom: '', comId: 0, sansEnq: false, leadNeuf: null, newd: null, iav: null, iaTxt: '', iaHtml: '', tui: 'app', maxS: 300}, unites(R.model, R.pdf)); X.iaOpen = false; // rien ne passe d’un document à l’autre
        D.about = M().about(R.model); for (const r of items) D.st[r.key] = ofRow(r);
        if (D.doc.lead_name == null) D.doc.lead_name = D.doc.kind === 'livre' ? '' : D.about.qui || '';
        D.libres = items.map(libreDe).filter(Boolean); batir();
    }
    /** ouvrir au bon endroit : là où tu en étais, ou la page demandée (« voir la page ») */
    function placer(o = {}) {
        const pos = D.doc.pos || {};
        X.liste(pos.list || 'reste'); D.sel = D.by.has(pos.key) ? pos.key : D.list[0]?.key || null; D.page = D.sel ? D.by.get(D.sel).u : 1; D.step = o.step || (RO() ? 3 : pos.step || 1);
        if (o.phrase || o.page) {
            // d'abord ce que tu y as pris (la même phrase), sinon la phrase dans le texte (une ligne de tableau : son plus long morceau), sinon la page
            const F = M().fold, q = F(o.phrase || ''), pg = Number(o.page) || 0, ici = z => !pg || z.u === pg || z.ou.some(w => B(w.b)?.u === pg); D.step = 2;
            const x = q ? D.all.find(z => { if (sx(z).s !== 'pris' || !ici(z)) return false; const t = F(X.phraseDe(z)); return t && (t.startsWith(q.slice(0, 300)) || q.startsWith(t.slice(0, 300))); }) : null; let a = null;
            if (!x && q) for (const m of [o.phrase, ...String(o.phrase).split(/ · |\n/).filter(w => w.length > 3).sort((v, w) => w.length - v.length)]) { const f = M().find(D.model, m, 40); a = f.find(z => B(z.b).u === pg) || f[0]; if (a) break; }
            if (x) { X.liste('pris'); D.sel = x.key; D.page = pg && x.ou.some(w => B(w.b)?.u === pg) ? pg : x.u; } else if (a) { D.pass = {...a, u: B(a.b).u}; D.page = D.pass.u; } else { D.sel = null; D.page = Math.min(D.n, Math.max(1, pg || 1)); }
        }
    }
    /** l'écran d'attente, puis le document */
    function attente(m) { X.root.innerHTML = `<div class="dlu-attente" data-z="lu"></div><p class="dlu-row"><button type="button" class="button secondary" data-f="stop">${esc(T('Arrêter'))}</button></p>`; dit(m); }
    let go = 0; const jeton = () => { const me = ++go; return () => me === go && !!X.root?.isConnected; };
    X.stop = () => { go++; };
    async function openDoc(id, o = {}) {
        const alive = jeton(); attente(T('Ouverture du document…'));
        try {
            const g = await api('dlu_get', {id}); if (!alive()) return; let R = null;
            if (D.model && !D.demo && D.doc?.id === g.doc.id && D.doc.finger === g.doc.finger && !o.fresh) R = {model: D.model, pdf: D.pdf, dims: D.dims}; // déjà lu : pas une deuxième fois
            else if (g.doc.media && (/\.pdf$/i.test(g.doc.media.file) || !g.doc.textdoc)) { const u8 = await fetchMedia(g.doc.media); if (!isPdf(u8)) return demander(g, o); R = await readPdf(u8, alive); }
            else if (g.doc.textdoc) { const t = await api('textdoc', {id: g.doc.textdoc.id}); R = readText(t.data); }
            else return demander(g, o);
            if (!alive()) return; if (R.pdf && R.pdf === D.pdf) D.pdf = null;
            installer(R, g.doc, g.items); placer(o); X.draw(); X.accueilFiche?.();
        } catch (e) { if (alive()) erreur(e); }
    }
    const erreur = e => { if (e?.name === 'AbortError') return; const m = /password/i.test(e?.name || '') ? T('Ce PDF est protégé par un mot de passe : enlève-le d’abord, puis redonne le fichier.') : e?.message || T('Je n’arrive pas à lire ce fichier.'); D.home = true; home({erreur: m}); };
    /** le fichier n'est plus dans l'app : on le redemande (le même : son empreinte est gardée), et tout ce que tu avais fait est là */
    function demander(g, o) {
        D.home = true; X.root.innerHTML = `${UI().notice('warning', T('Le fichier de « {n} » n’est plus dans l’app. Redonne-le : tu retrouveras tout ce que tu avais fait.', {n: court(g.doc.title, 80)}))}<p class="dlu-row"><button type="button" class="button" data-f="choisir">${esc(T('Choisir le fichier'))}</button><button type="button" class="button secondary" data-f="maison">← ${esc(T('Mes documents lus'))}</button></p><input type="file" data-z="in" hidden accept=".pdf,.docx,.odt,.rtf,.md,.txt,.html,.htm"><div data-z="lu"></div>`; X.redonner = {doc: g.doc, o};
    }
    async function openMedia(mid, o = {}) {
        const alive = jeton(); attente(T('Ouverture du document…'));
        try {
            const s = await api('dlu_same', {media_id: mid}); if (!alive()) return; if (s.doc_id) return openDoc(s.doc_id, o);
            if (RO()) throw new Error(T('Ce document n’a pas encore été lu.'));
            const m = (await api('dlu_choices', {media_id: mid})).media?.[0]; if (!m) throw new Error(T('Ce fichier n’est plus dans l’app.'));
            const u8 = await fetchMedia(m);
            if (!isPdf(u8)) { // un Word, une page web rangés dans Documents : le fichier reste où il est, son texte va dans le Traitement de texte
                const x = (/\.[a-z0-9]+$/i.exec(m.file) || [''])[0], f = await readFile(new File([u8], (m.title || 'document').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150) + x), alive); if (!alive()) return; if (f.same.doc_id) return openDoc(f.same.doc_id, o);
                return await donnerTexte(f, {media_id: mid, finger: f.finger, file_name: m.title || m.file}, o, m.title, alive);
            }
            const finger = `${u8.length}-${crc(u8)}`, R = await readPdf(u8, alive); if (!alive()) return;
            await creer(R, {media_id: mid, finger, file_name: m.name || m.file}, o, m.title);
        } catch (e) { if (alive()) erreur(e); }
    }
    async function openText(tid, o = {}) {
        const alive = jeton(); attente(T('Ouverture du document…'));
        try {
            const s = await api('dlu_same', {textdoc_id: tid}); if (!alive()) return; if (s.doc_id) return openDoc(s.doc_id, o);
            if (RO()) throw new Error(T('Ce document n’a pas encore été lu.'));
            const t = await api('textdoc', {id: tid}), R = readText(t.data); if (!alive()) return; await creer(R, {textdoc_id: tid, file_name: t.name}, o, t.name);
        } catch (e) { if (alive()) erreur(e); }
    }
    /** ce que l'on sait du document au premier jour : seulement ce qui est écrit dedans, et d'où tu viens (une fiche, une enquête) */
    function depart(R, ids, o, name) {
        const a = M().about(R.model), u = unites(R.model, R.pdf);
        return {op: 'open', ...ids, title: court(a.titre || name || T('Document sans titre'), 400), version: a.version || '', doc_date: a.date || '', unit: u.unit, pages: u.n, words: a.mots || 0, page_one: 1, names: '', lead_name: o.person ? o.name || a.qui || '' : a.qui || '', person_id: o.person || 0, investigation_id: o.investigation || 0, source: 1};
    }
    /** le document entre dans l'app : sa ligne, sa source, son fichier. Un PDF sans texte n'entre pas : on le dit. */
    async function creer(R, ids, o, name, garder = null) {
        const a = M().about(R.model); if (a.vide) return sansTexte(R, ids);
        dit(T('Je garde le document…')); const r = await post(depart(R, ids, o, name)); let row = r.doc;
        if (garder) { try { row = (await post({op: 'save', id: r.id, ...(await garder(r.source_id))})).doc; } catch (e) { toast(T('Le document est lu, mais son fichier n’a pas pu être gardé : {e}', {e: e.message}), 'error'); } }
        const g = r.new ? {doc: row, items: []} : await api('dlu_get', {id: r.id}); installer(R, g.doc, g.items); placer(r.new ? {step: 1} : o); X.save({total: D.all.length}); X.draw(); X.accueilFiche?.(); ext.rangerEnsemble?.fait?.('document', r.id); // 🗂 Tout d'un coup : cette étape est faite
        if (r.new && garder) A().undoToast?.(T('« {n} » est gardé dans l’app.', {n: court(row.title, 60)}), {undo: async () => { await X.flush(); await post({op: 'delete', id: r.id}); const m = ids.media_id ? 0 : row.media_id || row.media?.id, t = row.textdoc?.id; if (m) await A().api('delete_media', {}, {method: 'POST', body: {media_id: m}}); if (t) await A().api('delete_textdoc', {}, {method: 'POST', body: {id: t}}); D.model = null; home(); }});
    }
    function sansTexte(R, ids) {
        const n = R.pdf?.numPages || 1; D.home = true; D.model = null;
        X.root.innerHTML = `<div class="dlu-b no"><h4>${esc(T('Ce document n’a pas de texte'))}</h4><span>${esc(!R.pdf ? T('Il ne contient aucun mot.') : T(n > 1 ? 'Ses {n} sont des images. Passe par la transcription, puis reviens avec le texte.' : 'Sa page est une image. Passe par la transcription, puis reviens avec le texte.', {n: pl(n, 'page')}))}</span></div><p class="dlu-row"><button type="button" class="button secondary" data-f="maison">← ${esc(T('Mes documents lus'))}</button>${ids.media_id ? `<button type="button" class="button secondary" data-f="voirmedia" data-id="${Number(ids.media_id)}">${esc(T('Ouvrir le document'))}</button>` : ''}</p>${ids.media_id ? '' : UI().notice('info', T('Rien n’a été gardé.'))}`;
    }
    /** un fichier donné par toi : déjà lu → on le rouvre ; déjà dans l'app → pas de copie ; sinon il est gardé */
    async function recevoir(file, o = {}) {
        if (!file || RO()) return; const alive = jeton(), redo = X.redonner; X.redonner = null; attente(T('Je lis le document…'));
        try {
            const f = await readFile(file, alive); if (!alive()) return;
            if (redo) { // le fichier manquant d'un document déjà lu
                if (redo.doc.finger && redo.doc.finger !== f.finger && !(await memeQuandMeme())) { X.redonner = redo; return demander({doc: redo.doc}, redo.o); }
                const R = await f.lire(); if (!alive()) return; const ids = f.pdf ? {media_id: f.same.media_id || await upload(file, redo.doc.source_id)} : {textdoc_id: await garderTexte(f)}; await post({op: 'save', id: redo.doc.id, ...ids, finger: f.finger}); return openDoc(redo.doc.id, redo.o || {});
            }
            if (f.same.doc_id) { toast(T('Tu as déjà lu ce document : tu retrouves ce que tu avais fait.')); ext.rangerEnsemble?.fait?.('document', f.same.doc_id); return openDoc(f.same.doc_id, o); }
            if (f.same.media_id) toast(T('Ce fichier était déjà dans l’app : pas de deuxième copie.')); const nom = file.name.replace(/\.[^.]+$/, ''), ids = {finger: f.finger, file_name: file.name, ...(f.same.media_id ? {media_id: f.same.media_id} : {})};
            if (!f.pdf) return await donnerTexte(f, ids, o, nom, alive);
            const R = await f.lire(); if (!alive()) return;
            await creer(R, ids, o, nom, f.same.media_id ? null : async src => ({media_id: await upload(file, src)}));
        } catch (e) { if (alive()) erreur(e); }
    }
    /** un Word, un LibreOffice, une page web, un texte : gardé dans le Traitement de texte, puis relu tel qu'il y est (les phrases ne bougeront plus) ; un texte vide n'y entre pas */
    async function donnerTexte(f, ids, o, nom, alive) {
        const lu = await f.lire(); if (!alive()) return; if (M().about(lu.model).vide) return sansTexte(lu, ids);
        const id = await garderTexte(f), R = readText((await api('textdoc', {id})).data); if (!alive()) return;
        await creer(R, {...ids, textdoc_id: id}, o, nom, async () => ({}));
    }
    const garderTexte = async f => { const r = await A().api('save_textdoc', {}, {method: 'POST', body: {name: court(f.name || f.file.name, 190), kind: 'doc', data: f.data}}); return Number((r.result || r).id); };
    const memeQuandMeme = () => new Promise(res => { let ok = false; const d = ext.openDialog({eyebrow: T('UN DOCUMENT'), title: T('Ce n’est pas le même fichier'), body: `<p>${esc(T('Ce fichier n’est pas exactement celui que tu avais donné. S’il a changé, les phrases peuvent avoir bougé.'))}</p>`, submitLabel: T('Le prendre quand même'), onSubmit: () => { ok = true; }}); d.addEventListener('close', () => res(ok)); });
    Object.assign(X, {openDoc, openMedia, openText, recevoir, installer, placer, garderTexte, jeton, erreur, attente, fetchMedia});

    /* ═════════ garder : tes décisions, où tu en es ═════════ */
    const Q = new Map(); let docQ = null, qt = 0, qp = Promise.resolve();
    /** ce que la page dit d'une proposition au serveur (pour la retrouver plus tard sans relire le document) */
    const fiche = x => ({key: x.key, kind: x.s, title: X.titre(x), phrase: X.phraseDe(x), page: pageTxt(x.u), file_page: x.u, degree: x.deg || '', data: {...dataOf(sx(x)), ...(x.s === 'libre' && !x.fant ? {libre: {mots: x.ou.map(txt).join(' '), ou: x.ou, F: x.F.map(F => ({k: F.k, nom: F.nom, raw: F.raw, v: F.v, a: F.a ? 1 : 0, ...(F.long ? {long: 1} : {}), ...(F.plus ? {plus: 1} : {})})), refs: x.refs, ia: x.ia ? 1 : 0}} : {})}});
    /** noter une proposition (corrections, panier, suite d'une recherche) ; state : seulement quand il change */
    function mark(x, what = {}) { if (D.demo || RO()) return; Q.set(x.key, {...(Q.get(x.key) || {}), ...fiche(x), ...what}); clearTimeout(qt); qt = setTimeout(flush, 500); }
    function save(f = {}) { if (D.demo || RO() || !D.doc?.id) return; docQ = {...(docQ || {}), ...f}; clearTimeout(qt); qt = setTimeout(flush, 500); }
    const posNow = () => ({step: D.step, page: D.page, list: D.q, key: D.sel || ''});
    function flush() {
        clearTimeout(qt); if (!Q.size && !docQ) return qp; const id = D.doc?.id, items = [...Q.values()], f = docQ; Q.clear(); docQ = null; if (!id) return qp;
        qp = qp.then(async () => { try { if (items.length) for (let i = 0; i < items.length; i += 400) { const r = await post({op: 'mark', id, items: items.slice(i, i + 400)}); if (D.doc?.id !== id) continue; X.partis(r.gone, r.also); if (r.kept?.length) X.garder(r.kept); } if (f) await post({op: 'save', id, ...f}); } catch (e) { toast(e.message, 'error'); } }); return qp;
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    Object.assign(X, {mark, save, flush, posNow, ligne: fiche});

    /* ═════════ « Mes documents lus » ═════════ */
    const PART = {pris: ['info prise', 'infos prises'], voir: ['à voir', 'à voir']};
    async function home(o = {}) {
        X.stop(); const garde = flush(); D.home = true; const alive = jeton(), ro = RO(), ctx = X.ctx || {};
        X.root.innerHTML = `${o.erreur ? UI().notice('error', o.erreur) : ''}${ro ? '' : `${ctx.name ? UI().notice('info', T('Le document que tu vas donner parlera surtout de {n}.', {n: ctx.name})) : ctx.enq ? UI().notice('info', T('Ce que tu prendras ira dans l’enquête « {n} ».', {n: ctx.enq})) : ''}<div class="dlu-depot" data-z="depot"><b>${esc(T('Dépose ici ton document'))}</b><div class="dlu-row"><button type="button" class="button" data-f="choisir">${esc(T('Choisir un fichier'))}</button><button type="button" class="button secondary" data-f="deja">${esc(T('Un document déjà dans l’app'))}</button></div><p>${esc(T('PDF, Word, LibreOffice, page web ou texte. Rien n’est envoyé sur Internet : il est lu ici, sans IA.'))}</p></div><input type="file" data-z="in" hidden accept=".pdf,.docx,.odt,.rtf,.md,.txt,.html,.htm">`}
<div class="dlu-hl"><h3 class="dlu-h">${esc(T('Mes documents lus'))}</h3><span data-z="nl"></span></div><div data-z="docs">${UI().spinner ? UI().spinner(T('Ouverture…')) : ''}</div>
<details class="dlu-adv"><summary>${esc(T('Essayer avec un exemple'))}</summary><p>${esc(T('Un rapport et un livre inventés, pour essayer. Rien n’est ajouté dans ta base : tout s’efface quand tu quittes.'))}</p><div class="dlu-row"><button type="button" class="button secondary" data-f="ex" data-v="2">${esc(T('Un rapport d’exemple'))}</button><button type="button" class="button secondary" data-f="ex" data-v="livre">${esc(T('Un livre d’exemple'))}</button></div></details>`;
        let r; try { await garde; if (!alive()) return; r = await api('dlu_list'); } catch (e) { if (alive() && $('docs')) $('docs').innerHTML = UI().notice('error', e.message); return; }
        if (!alive() || !$('docs')) return; X.docs = r.docs || []; lister();
    }
    function lister(q = '') {
        const el = $('docs'); if (!el) return; const f = M().fold(q), L = X.docs.filter(d => !f || M().fold([d.title, d.author, d.year, d.person?.name, d.investigation?.title, d.file_name].filter(Boolean).join(' ')).includes(f)), many = X.docs.length > 8, nl = $('nl');
        if (nl && many && !nl.firstChild) nl.innerHTML = `<input type="search" data-z="chdoc" placeholder="${esc(T('Chercher un document…'))}" aria-label="${esc(T('Chercher un document'))}" autocomplete="off">`;
        if (!X.docs.length) { el.innerHTML = A().empty ? A().empty(T('Aucun document lu pour l’instant.')) : esc(T('Aucun document lu pour l’instant.')); return; }
        el.innerHTML = L.length ? `<div class="dlu-l">${L.map(d => {
            const c = d.counts || {}, vu = (c.pris || 0) + (c.doute || 0) + (c.non || 0), left = Math.max(0, d.total - vu), w = d.follow || {}, who = d.kind === 'ia' ? (d.author ? T('fait par une IA ({n})', {n: d.author}) : T('fait par une IA')) : d.kind === 'moi' ? T('écrit par toi') : d.author;
            return `<div data-doc="${d.id}"><div><h5>${esc(d.title)}${d.version ? ` <small class="dlu-v">${esc(T('version {v}', {v: d.version}))}</small>` : ''}</h5><small>${esc([who, d.year, d.person?.name && '👤 ' + d.person.name, d.investigation?.title && '🕵️ ' + d.investigation.title].filter(Boolean).join(' · '))}</small><div class="dlu-av s"><i style="width:${d.total ? Math.min(100, vu / d.total * 100) : 0}%"></i></div><small><b>${esc(pl(c.pris || 0, ...PART.pris))}</b>${d.total && !RO() ? ` · ${esc(T('{n} à voir', {n: nb(left)}))}` : ''}${w.dem ? ` · ${esc(pl(w.dem, 'recherche demandée', 'recherches demandées'))}` : ''} · ${UI().when(d.updated_at)}${d.missing ? ` · <b class="dlu-ko">${esc(T('fichier manquant'))}</b>` : ''}</small></div><div class="a"><button type="button" class="button small" data-doc-go="${d.id}">${esc(RO() ? T('Voir') : vu ? T('Reprendre') : T('Commencer'))}</button>${RO() ? '' : `<button type="button" class="button secondary small" data-doc-plus="${d.id}" aria-label="${esc(T('Plus d’actions pour « {n} »', {n: court(d.title, 40)}))}">⋯</button>`}</div></div>`; }).join('')}</div>` : (A().empty ? A().empty(T('Aucun document ne correspond.')) : '');
    }
    function menuDoc(btn, id) {
        const d = X.docs.find(x => x.id === id); if (!d) return;
        UI().menuAt(btn, [{icon: '👁', label: T('Reprendre'), run: () => openDoc(id)}, {icon: '📊', label: T('Voir le suivi'), run: () => openDoc(id, {step: 3})}, ...(d.media_id || d.textdoc_id ? [{icon: '📄', label: T('Ouvrir le document d’origine'), run: () => original(d)}] : []), ...(d.investigation ? [{icon: '🕵️', label: T('Ouvrir l’enquête'), run: () => ext.openInvestigation?.(d.investigation.id)}] : []), '-', {icon: '🗑', label: T('Oublier ce document…'), danger: true, run: () => oublier(d)}], {title: court(d.title, 60)});
    }
    /** oublier : le suivi s'en va ; ce que tu as rangé reste, le fichier reste dans Documents */
    async function oublier(d) {
        try { await X.flush(); await post({op: 'delete', id: d.id}); if (D.doc?.id === d.id) { D.model = null; D.doc = null; } await home(); A().undoToast?.(T('« {n} » est oublié. Ce que tu as rangé reste dans l’app, et le fichier aussi.', {n: court(d.title, 50)}), {undo: async () => { await post({op: 'restore', id: d.id}); if (D.home && X.root?.isConnected) home(); }}); } catch (e) { toast(e.message, 'error'); }
    }
    async function original(d) {
        const mid = d.media_id || d.media?.id, tid = d.textdoc_id || d.textdoc?.id;
        try { // un PDF s’ouvre dans la visionneuse ; un Word ou une page web, dans le Traitement de texte où il a été lu
            const m = mid ? (await api('dlu_choices', {media_id: mid})).media?.[0] : null; if (m && (m.pdf || !tid)) return void A().openLightbox?.([{id: m.id, filename: m.file, title: m.title, media_type: m.pdf ? 'pdf' : 'document', thumbnail: m.thumb || ''}], 0, RO());
            if (!tid) throw new Error(T('Ce fichier n’est plus dans l’app.')); ext.openTextDoc?.({id: tid});
        } catch (e) { toast(e.message, 'error'); }
    }
    /** un PDF ou un texte déjà dans l'app */
    async function deja(cb = null) {
        let t = 0; const d = ext.openDialog({eyebrow: T('UN DOCUMENT'), title: T('Un document déjà dans l’app'), body: `<label>${esc(T('Chercher'))}<input type="search" data-z2="q" autocomplete="off" placeholder="${esc(T('Un titre, un nom de fichier…'))}"></label><div class="dlu-choix" data-z2="l">${UI().spinner ? UI().spinner(T('Ouverture…')) : ''}</div>`, submitLabel: T('Fermer'), onSubmit: () => true});
        const el = d.querySelector('[data-z2="l"]'), q = d.querySelector('[data-z2="q"]'), draw = async () => { let r; try { r = await api('dlu_choices', {q: q.value.trim()}); } catch (e) { el.innerHTML = UI().notice('error', e.message); return; } const L = [...(r.media || []).map(m => ['m', m.id, '📄', m.title || m.file, [m.pdf ? T('PDF') : (/\.(\w+)$/.exec(m.file) || [])[1]?.toUpperCase(), m.people].filter(Boolean).join(' · '), m.read]), ...(r.texts || []).map(m => ['t', m.id, '📝', m.name, T('Traitement de texte'), m.read])]; el.innerHTML = L.length ? `<div class="dlu-l">${L.map(([k, id, ico, n, s, read]) => `<div><div><h5>${ico} ${esc(court(n, 120))}</h5><small>${esc(s)}${read ? ` · <b>${esc(T('déjà lu'))}</b>` : ''}</small></div><div class="a"><button type="button" class="button small" data-pick="${k}${id}">${esc(cb ? T('Prendre') : read ? T('Reprendre') : T('Lire'))}</button></div></div>`).join('')}</div>${r.more ? `<p class="muted">${esc(T('Il y en a d’autres : précise ta recherche.'))}</p>` : ''}` : A().empty(T('Aucun PDF et aucun texte ici.')); };
        q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 250); }); el.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; d.close(); const id = Number(b.dataset.pick.slice(1)), m = b.dataset.pick[0] === 'm'; if (cb) return cb(m ? {media: id} : {textdoc: id}); m ? openMedia(id, X.ctx || {}) : openText(id, X.ctx || {}); });
        draw();
    }
    async function exemple(v) {
        if (!window.LCNDA_DOC_DEMO && !(await window.LCNDA_LAZY?.load('documentLuExemple'))) return toast(T('Cet écran n’a pas pu se charger. Recharge la page.'), 'error');
        const P = window.LCNDA_DOC_PAR[v] || {}; const R = {model: M().fromNodes(window.LCNDA_DOC_DEMO(v))}, a = M().about(R.model);
        installer(R, {id: 0, title: a.titre, version: a.version || '', doc_date: a.date || '', kind: P.q || '', author: P.nom || '', year: P.an || '', page_one: P.p1 || 1, names: P.noms || '', lead_name: v === 'livre' ? '' : a.qui, person_id: 0, investigation_id: 0, investigation: null, folder_id: 0, seen: [], pos: null, versions: []}, [], {demo: v});
        D.enq = v === 'livre' ? T('D’où vient Étienne Mazaud ?') : T('D’où vient {n} ?', {n: a.qui}); X.liste('reste'); D.sel = D.list[0]?.key || null; D.page = D.list[0]?.u || 1; X.draw();
    }
    Object.assign(X, {home, lister, original, oublier, deja, exemple});

    /* ═════════ 1 · le document ═════════ */
    const comptes = () => { const c = {}; D.all.forEach(x => { if (!x.fant) c[x.s] = (c[x.s] || 0) + 1; }); return c; };
    X.d1 = () => X.sansPerdre($('d1'), dessineD1);
    const dessineD1 = () => {
        const a = D.about, d = D.doc, c = comptes(), L = X.LAB(), pris = D.all.filter(x => sx(x).s === 'pris').length, sans = [], ro = RO() || false; if (D.pdf) for (let n = 1; n <= D.n; n++) if (!D.U.has(n)) sans.push(n);
        const total = D.all.length - D.fant.length, kind = X.KINDS.find(k => k[0] === d.kind) || X.KINDS[5], dis = ro ? ' disabled' : '';
        $('d1').innerHTML = `<div class="dlu-3"><div class="dlu-b"><h4>📄 ${esc(T('Le document'))}</h4><b class="t">${esc(d.title)}</b><span>${[d.version && T('version {v}', {v: d.version}), d.doc_date, D.unit === 'page' ? pl(D.n, 'page') : pl(D.n, 'partie'), T('{n} mots', {n: nb(a.mots)})].filter(Boolean).map(esc).join(' · ')}</span>${sans.length ? `<span>${esc(T(sans.length > 1 ? '{n} sans texte, des images seules : {l}' : '{n} sans texte, une image seule : {l}', {n: pl(sans.length, 'page'), l: sans.slice(0, 12).map(wh).join(', ') + (sans.length > 12 ? '…' : '')}))}</span>` : ''}</div>
<div class="dlu-b"><h4>${esc(T('Ce qu’il dit'))}</h4><b>${esc(pl(total, 'proposition'))}</b><div class="dlu-b2">${ORD.filter(k => c[k]).map(k => `<span>${L[k][0]} ${esc(T(L[k][1]))} : <b>${nb(c[k])}</b></span>`).join('')}</div></div>
<div class="dlu-b"><h4>${esc(T('Dans l’app'))}</h4><b>${esc(pris ? pl(pris, 'info prise', 'infos prises') : T('Rien encore'))}</b><span>${esc(pris ? T('{n} à voir. Tu reprends où tu en étais.', {n: pl(D.all.filter(X.reste).length, 'proposition')}) : T('Rien n’est ajouté tant que tu n’as pas vérifié.'))}</span></div></div>
<div class="dlu-f"><label>${esc(T('Qui l’a fait ?'))}<select data-doc-f="kind"${dis}>${X.KINDS.map(([k, t]) => `<option value="${k}"${k === kind[0] ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>${PQ[d.kind] ? `<label>${esc(T(PQ[d.kind]))}<input type="text" data-doc-f="author" value="${esc(d.author)}" autocomplete="off" maxlength="300"${dis}></label>` : '<span class="v"></span>'}<label>${esc(T('Année'))}<input type="text" data-doc-f="year" value="${esc(d.year)}" autocomplete="off" maxlength="40"${dis}></label>${d.kind === 'livre' && D.unit === 'page' ? `<label>${esc(T('La page 1 du livre est'))}<select data-doc-f="page_one"${dis}>${Array.from({length: Math.min(D.n, 80)}, (_, i) => `<option value="${i + 1}"${i + 1 === p1() ? ' selected' : ''}>${esc(T('page {n} du fichier', {n: i + 1}))}</option>`).join('')}</select></label>` : ''}</div>
<div class="dlu-f"><label class="d">${esc(T('Son titre'))}<input type="text" data-doc-f="title" value="${esc(d.title)}" autocomplete="off" maxlength="400"${dis}></label><label class="d">${esc(T('Tes noms de famille à y chercher'))}<input type="text" data-doc-f="names" value="${esc(d.names)}" placeholder="Mazaud, Lacombe" autocomplete="off" spellcheck="false" maxlength="4000"${dis}><small data-z="mesnoms"></small></label>
<label class="d">${esc(T('Il parle surtout de'))}<input type="text" data-doc-f="lead_name" value="${esc(lead())}" placeholder="${esc(T('Personne en particulier'))}" autocomplete="off" maxlength="200"${dis}></label><div class="d dlu-lien"><b>${esc(T('Sa fiche'))}</b><div class="dlu-row" data-z="safiche"></div></div>
<div class="d dlu-lien"><b>${esc(T('Tout va dans l’enquête'))}</b><div class="dlu-row">${d.investigation || D.demo ? `<span class="dlu-pris">🕵️ ${esc(d.investigation?.title || D.enq)}</span>` : `<span class="muted">${esc(T('Aucune pour l’instant'))}</span>`}${ro || D.demo ? '' : `<button type="button" class="button secondary small" data-f="enq">${esc(d.investigation ? T('Changer') : T('Choisir une enquête'))}</button>${d.investigation ? `<button type="button" class="button secondary small" data-f="enqsans">✕ ${esc(T('Retirer'))}</button>` : ''}`}</div></div>
<div class="d dlu-lien"><b>${esc(T('Dossier pour les gens cités'))}</b><div class="dlu-row"><span class="dlu-pris">📁 ${esc(X.dosNom())}</span>${ro ? '' : `<button type="button" class="button secondary small" data-f="dosdoc">${esc(T('Changer'))}</button>`}</div></div></div>
${ro ? '' : `<details class="dlu-adv"${X.iaOpen ? ' open' : ''} data-z="iad"><summary>${esc(T('Tu veux aussi faire lire le document par une IA ?'))}</summary><p>${esc(T('Colle sa réponse : l’app cherche chaque phrase citée dans le document.'))} <b>${esc(T('Une phrase qui n’y est pas est refusée.'))}</b></p><textarea data-z="ia" rows="5" aria-label="${esc(T('La réponse de l’IA'))}">${esc(D.iaTxt || '')}</textarea><div class="dlu-row"><button type="button" class="button secondary" data-f="cons">📋 ${esc(T('Copier la consigne'))}</button>${D.demo ? `<button type="button" class="button secondary" data-f="iaex">${esc(T('Essayer avec une réponse d’exemple'))}</button>` : ''}<button type="button" class="button" data-f="iago">${esc(T('Vérifier sa réponse'))}</button></div><div data-z="iar">${D.iaHtml || ''}</div></details>`}`;
        X.safiche(); mesNoms(); X.photos?.cadre($('d1')); // 🖼 les photos dont il parle
    };
    /** « Tes noms de famille à y chercher » : ceux de ta base qui sont écrits dans ce document (rien n'est rempli sans ton clic quand il parle de quelqu'un) */
    async function mesNoms() {
        const el = $('mesnoms'); if (!el || RO() || D.demo) return; const doc = D.doc;
        if (!D.mesNoms) {
            let L = []; try { L = (await api('dlu_names')).names || []; } catch (_) { return; } if (D.doc !== doc) return;
            const F = M().fold, seen = new Map(), all = []; // un mot du document avec une majuscule, pas seulement en début de phrase
            for (const b of D.model.blocks) { const s = b.t === 'tr' ? b.cells.map(c => c.text).join(' · ') : b.text; all.push(F(s)); for (const m of s.matchAll(/(^|[.!?:•«»·]\s*)?(\p{Lu}[\p{L}’'-]+)/gu)) { const k = F(m[2]); if (k.length > 2 && (m[1] === undefined || /^\p{Lu}{3,}$/u.test(m[2]) || b.t === 'tr')) seen.set(k, (seen.get(k) || 0) + 1); } }
            const hay = ' ' + all.join(' ') + ' '; D.mesNoms = L.map(n => [n, F(n)]).filter(([, f]) => f.length > 2 && f.split(' ').some(w => w.length > 2 && seen.has(w)) && hay.includes(` ${f} `)).map(([n, f]) => [n, Math.max(...f.split(' ').map(w => seen.get(w) || 0))]).sort((a, b) => b[1] - a[1]).slice(0, 40).map(z => z[0]);
        }
        const have = new Set(noms().map(M().fold)), left = D.mesNoms.filter(n => !have.has(M().fold(n))); if (!$('mesnoms')) return;
        $('mesnoms').innerHTML = left.length ? `<button type="button" class="dlu-p" data-f="mesnoms">＋ ${esc(T(left.length > 1 ? 'Mettre les {n} de ma base écrits dans ce document' : 'Mettre le nom de ma base écrit dans ce document', {n: pl(left.length, 'nom')}))}</button> <span>${esc(left.slice(0, 4).join(', '))}${left.length > 4 ? '…' : ''}</span>` : '';
    }
    X.mesNoms = mesNoms;

    /* ═════════ la page « 📚 Ranger ce qu'on a trouvé » → 📄 Un document ═════════ */
    async function render(box, opts = {}, env = {}) {
        O = X.O = readO(); X.stop(); X.root = document.createElement('div'); X.root.className = 'dlu'; box.replaceChildren(X.root); X.env = env; X.bind?.(X.root);
        const o = opts || {}; X.photosOpt = o.photos || null; X.ctx = o.person ? {person: Number(o.person), name: o.name || ''} : o.investigation ? {investigation: Number(o.investigation), enq: o.title || ''} : null; X.redonner = null;
        const at = {page: o.page, phrase: o.phrase, step: o.step};
        if (o.doc) return openDoc(Number(o.doc), at); if (o.media) return openMedia(Number(o.media), {...at, ...(X.ctx || {})}); if (o.textdoc) return openText(Number(o.textdoc), {...at, ...(X.ctx || {})});
        if (o.file) return recevoir(o.file, X.ctx || {});
        return home();
    }
    ext.rangerParts = ext.rangerParts || {}; ext.rangerParts.document = {render};
    Object.assign(X, {render, menuDoc, PQ});
})();
