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
    const ORD = ['fait', 'acte', 'date', 'gens', 'fam', 'menage', 'nom', 'pas', 'piste', 'question', 'vide', 'lu', 'corr', 'essai', 'lettre', 'livre', 'releve', 'tableau', 'libre'];
    const KEY = 'genealogie-document-lu', DEF = {montre: 'surligne', couleur: '#ffd400', tout: true, auto: true, prob: 'enq', hypo: 'enq', anonyme: 'repere', apart: 'oui', coche: 'etabli', pareils: 'oui', rangs: 'sujet', vues: false, grand: 80, phrases: true, sans: [], titres: 'sommaire', colonnes: 'auto', ordre: 'auto', chapitres: true};
    const readO = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { o = {}; } o = {...DEF, ...o}; if (!/^#[0-9a-f]{6}$/i.test(o.couleur)) o.couleur = DEF.couleur; if (!Array.isArray(o.sans)) o.sans = []; if (!/^(repere|demander|cote)$/.test(o.anonyme)) o.anonyme = DEF.anonyme; if (o.titres !== 'lettres') o.titres = 'sommaire'; if (!/^(toujours|jamais)$/.test(o.colonnes)) o.colonnes = 'auto'; if (!/^(doc|sorte)$/.test(o.ordre)) o.ordre = 'auto'; o.chapitres = o.chapitres !== false; o.grand = [40, 80, 200].includes(+o.grand) ? +o.grand : 80; return o; };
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
    const PQ = {livre: 'Auteur', gens: 'Nom de la personne', asso: 'Laquelle', ia: 'Laquelle'};

    /* ═════════ lire un fichier ═════════ */
    let crcT = null;
    const crc = u8 => { if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8); return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); };
    const LIRE = () => window.LCNDA_LIRE_PDF;
    /** l'empreinte d'un fichier, par morceaux : un très gros fichier ne fige pas la page */
    async function empreinte(u8) { crc(new Uint8Array(0)); let c = 0xFFFFFFFF, t0 = performance.now(); for (let i = 0; i < u8.length; i += 4e6) { for (let k = i, z = Math.min(u8.length, i + 4e6); k < z; k++) c = crcT[(c ^ u8[k]) & 255] ^ (c >>> 8); if (performance.now() - t0 > 60) { await pause(); t0 = performance.now(); } } return `${u8.length}-${((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0')}`; }
    const dit = (m, part = null) => { const e = $('lu'); if (e) e.innerHTML = m ? (UI().spinner ? UI().spinner(m) : esc(m)) + (part == null ? '' : `<div class="dlu-av"><i style="width:${Math.round(part * 100)}%"></i></div>`) : ''; };
    /** un PDF : le texte de chaque page, avec sa place ; la page se dessine plus tard, seulement quand on la regarde. Une page qui résiste ne bloque pas les autres (app-lire-pdf.js). */
    const souffle = () => (window.scheduler?.yield ? window.scheduler.yield() : pause()), lecture = (signets, doc) => ({signets, titres: O.titres, colonnes: O.colonnes, pages: doc?.choix?.cols || {}});
    async function readPdf(src, alive = () => true, doc = null) {
        const R = await LIRE().lire(src, {alive, dire: dit, motDePasse: LIRE().demander()}); if (!R.pages.length) { R.lecteur.fermer(); throw new Error(T('Ce PDF ne contient aucune page.')); }
        dit(T('Je trie ce qu’il dit…'), 1); await pause(20); return {...R, model: await M().fromPdfDoux(R.pages, lecture(R.signets, doc), souffle)};
    }
    /** une page de texte (Word, LibreOffice, page web, texte) : les titres, les paragraphes, les listes, les tableaux */
    function nodesOfHtml(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html'), N = []; doc.querySelectorAll('script,style,nav,template,noscript').forEach(e => e.remove());
        const walk = e => { for (const c of e.children) { const t = c.tagName.toLowerCase(), h = /^h([1-6])$/.exec(t); if (h) N.push({t: 'h', lvl: +h[1], text: c.textContent}); else if (t === 'table') N.push({t: 'table', rows: [...c.rows].map(r => [...r.cells].map(x => x.textContent.replace(/\s+/g, ' ').trim()))}); else if (t === 'p') N.push({t: 'p', text: c.textContent}); else if (t === 'li') N.push({t: 'li', text: c.textContent}); else if (t === 'blockquote') N.push({t: 'q', text: c.textContent}); else if (t === 'figcaption' || t === 'caption') N.push({t: 'cap', text: c.textContent}); else if (c.children.length) walk(c); else if (c.textContent.trim()) N.push({t: 'p', text: c.textContent}); } }; walk(doc.body); return N;
    }
    const readText = data => ({model: M().fromNodes((data?.sections || []).flatMap(s => nodesOfHtml(s.html || '')))});
    const isPdf = u8 => LIRE().estPdf(u8);
    X.readable = /\.(pdf|docx|odt|rtf|md|txt|html?|lcnda-texte)$/i;
    /** un fichier choisi → {R (le texte lu), finger, file, pdf:true|false, data (texte)} */
    async function readFile(file, alive) {
        dit(T('Je lis le document…')); await pause(20); if (!file.size) throw new Error(T('Ce fichier est vide.')); // ce qu'il est vraiment, avant son nom : un PDF sans « .pdf » s'ouvre
        const tete = LIRE().nature(new Uint8Array(await file.slice(0, 1024).arrayBuffer())), pdf = tete === 'pdf'; if (!pdf && /\.pdf$/i.test(file.name)) throw LIRE().fauxPdf(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
        if (!pdf && !X.readable.test(file.name) && !/text|word|opendocument|rtf/i.test(file.type || '')) throw new Error(T('Je ne sais pas lire ce fichier. Donne un PDF, un Word (.docx), un LibreOffice (.odt), une page web ou un texte.'));
        if (file.size > 1.9e9) throw Object.assign(new Error('taille'), {name: 'RangeError'}); const u8 = new Uint8Array(await file.arrayBuffer()), finger = await empreinte(u8), same = await api('dlu_same', {size: u8.length, crc: finger.split('-')[1]}).catch(() => ({})); if (alive && !alive()) throw Object.assign(new Error(''), {name: 'AbortError'});
        if (/\.html?$/i.test(file.name)) X.photos?.lirePage(finger, u8); // 🖼 ses images, avant qu’elles soient enlevées
        if (pdf) return {pdf: true, finger, same, file, lire: () => readPdf(file, alive)};
        if (!ext.textDocTools?.readAny) throw new Error(T('Cet écran n’a pas pu se charger. Recharge la page.'));
        let r; try { r = await ext.textDocTools.readAny(file); } catch (e) { throw new Error(LIRE().dire(e) || T('Je n’arrive pas à lire ce fichier.')); }
        return {pdf: false, finger, same, file, data: r.data, name: r.name || file.name.replace(/\.[^.]+$/, ''), lire: async () => { dit(T('Je trie ce qu’il dit…')); await pause(20); return readText(r.data); }};
    }
    async function fetchMedia(m) { const r = await fetch(`media/${encodeURIComponent(m.file || m.filename)}`, {cache: 'default'}); if (!r.ok) throw new Error(T('Le fichier de ce document n’est plus dans l’app.')); return new Uint8Array(await r.arrayBuffer()); }
    /** ranger le PDF dans Documents, par le chemin d'envoi habituel ; accroché à la source du document */
    async function upload(file, source) {
        const fd = new FormData(), h = {'X-CSRF-Token': A().state.csrf}; if (typeof window.LCNDA_GENEALOGY === 'string') h['X-Genealogy'] = window.LCNDA_GENEALOGY;
        fd.append('files[]', file, file.name || 'document.pdf'); fd.append('csrf', A().state.csrf); if (source) fd.append('source_id', source); else fd.append('document_lu', '1');
        const r = await fetch('upload.php', {method: 'POST', body: fd, headers: h}), j = await r.json().catch(() => ({error: T('Réponse illisible du serveur.')}));
        const id = Number(j.media?.[0]?.id ?? j.media?.[0]) || 0; if (!r.ok || j.error || !id) throw new Error(j.error || T('Le fichier n’a pas pu être gardé.')); upload.avis = j.notice || ''; return id; // (upload.php rend la liste des numéros)
    }
    Object.assign(X, {crc, empreinte, LIRE, readPdf, readText, readFile, nodesOfHtml, upload, dit});

    /* ═════════ le document ouvert ═════════ */
    /** les pages (ou les parties de 45 paragraphes quand le document n'a pas de pages) */
    function unites(model, pdf) { const pages = model.blocks.some(b => b.page), U = new Map(); model.blocks.forEach(b => { b.u = pages ? b.page : Math.floor((b.n - 1) / 45) + 1; (U.get(b.u) || U.set(b.u, []).get(b.u)).push(b); }); let n = pdf ? pdf.numPages : 1; if (!pdf) for (const k of U.keys()) if (k > n) n = k; return {U, unit: pages ? 'page' : 'partie', n}; }
    const p1 = () => Math.max(1, Number(D.doc?.page_one) || 1), num = u => (u >= p1() ? nb(u - p1() + 1) : T('garde {n}', {n: u}));
    const wh = u => (D.unit === 'page' ? (u >= p1() ? T('p. {n}', {n: num(u)}) : num(u)) : T('partie {n}', {n: nb(u)}));
    /** la page telle qu'elle part dans la source (en français simple, sans chiffre groupé) */
    const pageTxt = u => (D.unit === 'page' ? (u >= p1() ? String(u - p1() + 1) : T('garde {n}', {n: u})) : T('partie {n}', {n: u}));
    const source = () => { const d = D.doc || {}, q = d.kind; return `« ${court(d.title, 60)} »${[q === 'ia' ? (d.author ? T('fait par une IA ({n})', {n: d.author}) : T('fait par une IA')) : q === 'moi' ? T('écrit par toi') : d.author, d.year, d.version && T('version {v}', {v: d.version})].filter(Boolean).map(s => ', ' + s).join('')}`; };
    const lead = (d = D.doc) => String(d?.lead_name || '').trim(), noms = (d = D.doc) => String(d?.names || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 60);
    const demande = d => ({qui: lead(d) || ' ', grand: O.grand, phrases: O.phrases, noms: noms(d), lieu: d?.kind === 'livre', separes: d?.choix?.separes || [], moi: Object.values(d?.choix?.qui?.pas || {}).filter(z => typeof z === 'string')});
    const extraire = m => { const o = demande(D.doc), t = m.tri; m.tri = null; return t?.o === JSON.stringify(o) ? t.x : M().extract(m, o); };
    /** le tri, fait par petits bouts pendant l'écran d'attente : l'écran ne se fige pas ; batir() le prend, s'il répond aux mêmes questions */
    async function preparer(R, doc) { const o = demande({...doc, lead_name: doc.lead_name ?? (doc.kind === 'livre' ? '' : M().about(R.model).qui || '')}); R.model.tri = {o: JSON.stringify(o), x: await M().extractDoux(R.model, o, souffle)}; return R; }
    Object.assign(X, {unites, p1, num, wh, pageTxt, source, lead, noms, extraire, preparer, lecture, souffle});
    const KEPT = ['v', 'dos', 'fiche', 'person', 'choix', 'acte', 'pan', 'maj', 'lieu', 'type', 'avec', 'avecP', 'lead', 'nomme', 'lno', 'lv', 'memo', 'first', 'last', 'viv', 'fam', 'com', 'libre', 'fa', 'rel', 'par', 'nf', 'mb', 'es', 'ec', 'qui', 'gone'];
    const dataOf = s => { const o = {}; for (const k of KEPT) if (s[k] !== undefined && s[k] !== null && s[k] !== '' && s[k] !== false) o[k] = s[k]; return Object.keys(o).length ? o : {}; };
    const ofRow = r => ({...(r.data || {}), s: r.state || '', dest: r.dest || undefined, et: r.follow || undefined, label: r.label || '', open: r.open || null, it: r.it || null, pid: r.person_id || 0, quand: r.taken_at ? Date.parse(r.taken_at.replace(' ', 'T')) || 0 : 0});
    Object.assign(X, {dataOf, ofRow});

    /** une recherche déjà proposée sous la même cote n'a pas sa propre carte (sauf si tu avais déjà décidé quelque chose pour elle) */
    const groupee = x => x.dans !== undefined && !(D.st[x.key]?.s || D.st[x.key]?.et); X.groupee = groupee;
    function batir() { D.raw = extraire(D.model); retrier(); }
    /** la liste, sans relire le document : « Qui est qui » (-g.js) réunit les noms, puis tes réglages laissent des sortes de côté */
    function retrier() { X.quiPoser?.(); D.items = D.raw.filter(x => !groupee(x) && !(x.lie && !(D.st[x.key]?.s || D.st[x.key]?.et)) && !X.quiCache?.(x) && !O.sans.includes(x.s) && !(O.anonyme === 'cote' && x.s === 'date' && X.quide(x).repere)); relier(); }
    /** une proposition que tu as prise à la main (ou écrite par l'IA et retrouvée dans le texte) : relue depuis l'app */
    function libreDe(r) {
        const l = r.data?.libre; if (!l) return null; const ok = (l.ou || []).every(a => { const b = B(a.b), t = b && (a.c >= 0 ? b.cells?.[a.c]?.text : b.text); return typeof t === 'string' && a.j <= t.length; });
        let ou = l.ou || []; if (!ok || !ou.length || M().fold(ou.map(txt).join(' ')) !== M().fold(l.mots || ou.map(txt).join(' '))) { ou = M().find(D.model, l.mots || r.phrase, 1); if (!ou.length) return null; }
        return {s: 'libre', ico: '✂️', titre: r.title || court(l.mots, 200), F: (l.F || []).map(F => ({...F, a: F.a ? ou[0] : null, ...(F.plus ? {plus: ou.slice(1)} : {})})), ou, refs: l.refs || [], key: r.key, ia: l.ia ? 1 : 0};
    }
    const txt = a => { const b = B(a.b); return b ? (a.c >= 0 ? b.cells[a.c].text : b.text).slice(a.i, a.j) : ''; };
    /** l'app lit mieux qu'avant (un titre plus juste, un autre champ) : ce que tu avais décidé suit la même phrase de la même page, sous sa clé d'avant */
    function apparier() {
        const la = new Set(D.items.map(x => x.key)), rows = D.rows || [], perdus = rows.filter(r => !la.has(r.key) && !r.data?.libre && D.st[r.key]); if (!perdus.length) return;
        const pris = new Set(rows.map(r => r.key)), la0 = new Set(), par = new Map(), f = s => M().fold(s || ''), sorte = k => (k === 'lu' ? 'vide' : k), ici = x => (x.ou[0] ? B(x.ou[0].b)?.u : 0) || 0; for (const x of D.items) if (!pris.has(x.key)) (par.get(ici(x)) || par.set(ici(x), []).get(ici(x))).push(x);
        for (const r of perdus) { const L = par.get(Number(r.file_page) || 0) || [], p = f(r.phrase), t = f(r.title), S = L.map(x => (sorte(x.s) === sorte(r.kind) ? f(X.phraseDe(x)) : null)); let i = p ? S.indexOf(p) : L.findIndex((x, k) => S[k] !== null && f(x.titre) === t); if (i < 0 && p.length > 24) i = S.findIndex(s => s && s.length > 24 && (p.includes(s) || s.includes(p))); /* la phrase a perdu, ou gagné, un morceau voisin */ if (i >= 0) { L.splice(i, 1)[0].key = r.key; continue; } if (r.kind !== 'gens' || !t) continue; const x = D.items.find(x => x.s === 'gens' && !pris.has(x.key) && !la0.has(x) && f(x.titre) === t); if (x) { x.key = r.key; la0.add(x); } /* quelqu'un que l'app rencontre maintenant plus tôt, ou plus loin, dans le document : c'est toujours sa carte */ }
    }
    function relier() {
        apparier(); D.all = [...D.items, ...D.libres]; D.by = new Map(D.all.map(x => [x.key, x])); D.ix = new Map();
        // ce que tu avais rangé et que l'app ne propose plus (réglage changé, nouvelle version) : gardé, avec sa phrase
        D.fant = (D.rows || []).filter(r => (D.st[r.key]?.s || D.st[r.key]?.et) && !D.by.has(r.key)).map(r => { const f = r.phrase ? M().find(D.model, r.phrase, 1) : []; return {s: ORD.includes(r.kind) ? r.kind : 'libre', ico: (X.LAB()[r.kind] || ['📌'])[0], titre: r.title, F: [{k: 'texte', nom: 'Ce que tu as rangé', raw: r.phrase || r.title, v: r.title, a: f[0] || null}], ou: f, refs: [], key: r.key, fant: r.orphan ? 2 : 1, deg: r.degree || '', fp: r.file_page}; }).filter(x => sx(x).s === 'pris' || x.ou.length);
        D.all.push(...D.fant); for (const x of D.fant) D.by.set(x.key, x);
        D.all.forEach((x, no) => { x.no = no; x.u = x.ou.length ? B(x.ou[0].b)?.u || 1 : Math.min(D.n, Math.max(1, x.fp || 1)); for (const a of [...x.ou, ...x.F.flatMap(F => F.plus || [])]) (D.ix.get(a.b) || D.ix.set(a.b, []).get(a.b)).push([x, a]); });
        D.actPar = new Map(); D.all.forEach(x => (x.ids || []).forEach(i => D.actPar.set(i, x))); X.chapitrer?.(); // -e.js
    }
    Object.assign(X, {batir, retrier, relier, txt});

    /** installer un document lu : son texte (R), sa ligne (row), ce que tu y as fait (items) */
    function installer(R, row, items = [], o = {}) {
        X.flush?.(); // ce qui n’est pas encore gardé du document d’avant part avec lui
        if (D.lecteur && D.lecteur !== R.lecteur) D.lecteur.fermer(); // le document d'avant libère sa mémoire
        Object.assign(D, {demo: o.demo || 0, doc: row, model: R.model, pdf: R.pdf || null, dims: R.dims || null, lecteur: R.lecteur || null, pages: R.pages || null, signets: R.signets || [], joints: R.joints || [], xfa: !!R.xfa, sansDessin: new Set(), st: {}, rows: items, libres: [], fant: [], vues: new Set(row.seen || []), coches: new Set(), sel: null, pass: null, pris: '', place: 0, page: 1, step: 1, q: 'reste', max: 150, nv: null, home: false, fiches: new Map(), quis: new Map(), moi: new Set(), gens: new Map(), checks: new Map(), arbre: null,
            mesNoms: null, com: '', comNom: '', comId: 0, sansEnq: false, leadNeuf: null, newd: null, iav: null, iaTxt: '', iaHtml: '', tui: 'app', maxS: 300, ch: undefined, lis: false, mbr: null}, unites(R.model, R.pdf)); X.iaOpen = false; // rien ne passe d’un document à l’autre
        D.about = M().about(R.model); for (const r of items) D.st[r.key] = ofRow(r);
        if (D.doc.lead_name == null) D.doc.lead_name = D.doc.kind === 'livre' ? '' : D.about.qui || '';
        D.libres = items.map(libreDe).filter(Boolean); batir();
    }
    /** ouvrir au bon endroit : là où tu en étais, ou la page demandée (« voir la page ») */
    function placer(o = {}) {
        const pos = D.doc.pos || {}, la = D.by.get(pos.key); D.ch = X.chPos(pos.ch || ''); if (D.ch === undefined && la && pos.step === 2) D.ch = X.chDe(la); // gardé avant les chapitres : celui de la ligne où tu étais
        X.liste(pos.list || 'reste'); D.sel = la ? pos.key : D.list[0]?.key || null; D.page = D.sel ? D.by.get(D.sel).u : 1; D.step = o.step || (RO() ? 3 : pos.step || 1);
        if (o.phrase || o.page) {
            // d'abord ce que tu y as pris (la même phrase), sinon la phrase dans le texte (une ligne de tableau : son plus long morceau), sinon la page
            const F = M().fold, q = F(o.phrase || ''), pg = Number(o.page) || 0, ici = z => !pg || z.u === pg || z.ou.some(w => B(w.b)?.u === pg); D.step = 2;
            const x = q ? D.all.find(z => { if (sx(z).s !== 'pris' || !ici(z)) return false; const t = F(X.phraseDe(z)); return t && (t.startsWith(q.slice(0, 300)) || q.startsWith(t.slice(0, 300))); }) : null; let a = null; D.ch = null; X.liste('reste');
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
            if (D.model && !D.demo && D.doc?.id === g.doc.id && D.doc.finger === g.doc.finger && !o.fresh) R = {model: D.model, pdf: D.pdf, dims: D.dims, lecteur: D.lecteur, pages: D.pages, signets: D.signets, joints: D.joints, xfa: D.xfa}; // déjà lu : pas une deuxième fois
            else if (g.doc.media && (/\.pdf$/i.test(g.doc.media.file) || !g.doc.textdoc)) { const u8 = await fetchMedia(g.doc.media); if (!isPdf(u8)) return demander(g, o); R = await readPdf(u8, alive, g.doc); }
            else if (g.doc.textdoc) { const t = await api('textdoc', {id: g.doc.textdoc.id}); R = readText(t.data); }
            else return demander(g, o);
            if (!alive()) return R.lecteur !== D.lecteur && R.lecteur?.fermer();
            if (R.model !== D.model) { await preparer(R, g.doc); if (!alive()) return R.lecteur?.fermer(); } installer(R, g.doc, g.items); placer(o); X.draw(); X.accueilFiche?.();
        } catch (e) { if (alive()) erreur(e); }
    }
    const erreur = e => { const m = LIRE().dire(e); if (!m) return; D.home = true; home({erreur: m}); };
    /** le fichier n'est plus dans l'app : on le redemande (le même : son empreinte est gardée), et tout ce que tu avais fait est là */
    function demander(g, o) {
        D.home = true; X.root.innerHTML = `${UI().notice('warn', T('Le fichier de « {n} » n’est plus dans l’app. Redonne-le : tu retrouveras tout ce que tu avais fait.', {n: court(g.doc.title, 80)}))}<p class="dlu-row"><button type="button" class="button" data-f="choisir">${esc(T('Choisir le fichier'))}</button><button type="button" class="button secondary" data-f="maison">← ${esc(T('Mes documents lus'))}</button></p><input type="file" data-z="in" hidden accept=".pdf,.docx,.odt,.rtf,.md,.txt,.html,.htm"><div data-z="lu"></div>`; X.redonner = {doc: g.doc, o};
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
            const finger = await empreinte(u8), R = await readPdf(u8, alive); if (!alive()) return R.lecteur.fermer();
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
    /** le document entre dans l'app : sa ligne, sa source, son fichier. Un PDF sans texte n'est pas trié : on le dit. neuf : ce qui vient d'entrer avec lui ({media} ou {texte}), que ↶ retire aussi */
    async function creer(R, ids, o, name, neuf = null) {
        if (M().about(R.model).vide) return sansTexte(R, ids, neuf);
        dit(T('Je garde le document…')); const r = await post(depart(R, ids, o, name)), row = r.doc; if (neuf?.err) toast(T('Le document est lu, mais son fichier n’a pas pu être gardé : {e}', {e: neuf.err.message}), 'error');
        const g = r.new ? {doc: row, items: []} : await api('dlu_get', {id: r.id}); await preparer(R, g.doc); installer(R, g.doc, g.items); placer(r.new ? {step: 1} : o); X.save({total: D.all.length}); X.draw(); X.accueilFiche?.(); ext.rangerEnsemble?.fait?.('document', r.id); // 🗂 Tout d'un coup : cette étape est faite
        if (r.new && neuf) A().undoToast?.(T('« {n} » est gardé dans l’app.', {n: court(row.title, 60)}), {undo: async () => { await X.flush(); await post({op: 'delete', id: r.id}); await enlever(neuf); D.model = null; home(); }});
    }
    /** ce que ce document avait fait entrer dans l'app s'en va : son fichier, ou son texte */
    async function enlever(neuf) { if (neuf?.media) await A().api('delete_media', {}, {method: 'POST', body: {media_id: neuf.media}}); if (neuf?.texte) await A().api('delete_textdoc', {}, {method: 'POST', body: {id: neuf.texte}}); }
    /** le fichier entre dans Documents dès que tu le déposes, pendant qu'il est lu : si la lecture s'arrête, il est quand même là */
    const garderTot = file => { const g = {media: 0, err: null, avis: ''}; g.p = upload(file).then(id => { g.media = id; g.avis = upload.avis; }, e => { g.err = e; }); return g; };
    /** ce qui suit une lecture qui n'a rien donné : où est le fichier, et de quoi l'enlever */
    async function suiteFichier(neuf, mid) {
        const el = $('garde'); if (!el) return; if (neuf?.p) await neuf.p; if (!el.isConnected) return; const id = neuf?.media || mid;
        el.innerHTML = `${neuf?.avis ? UI().notice('warn', neuf.avis) : ''}${neuf?.err ? UI().notice('warn', T('Le fichier n’a pas pu être gardé : {e}', {e: neuf.err.message})) : id ? UI().notice('info', T('Le fichier est gardé dans Documents.')) : UI().notice('info', T('Rien n’a été gardé.'))}<p class="dlu-row"><button type="button" class="button secondary" data-f="maison">← ${esc(T('Mes documents lus'))}</button>${id ? `<button type="button" class="button secondary" data-f="voirmedia" data-id="${Number(id)}">${esc(T('Ouvrir le document'))}</button>` : ''}${neuf?.media ? `<button type="button" class="button secondary" data-f="pasgarder">🗑 ${esc(T('Ne pas le garder'))}</button>` : ''}</p>`; X.rate = neuf;
    }
    X.pasGarder = async () => { const neuf = X.rate; X.rate = null; if (neuf) await enlever(neuf); await home(); toast(T('Le fichier n’est plus dans l’app.')); };
    const attend = () => `<div data-z="garde">${UI().spinner ? UI().spinner(T('Je garde le fichier…')) : ''}</div>`;
    function sansTexte(R, ids, neuf = null) {
        const n = R.pages?.length || 1, mal = R.model.soucis?.length === n; R.lecteur?.fermer(); D.home = true; D.model = null;
        X.root.innerHTML = `<div class="dlu-b no"><h4>${esc(T(mal ? 'Ce document n’a pas pu être lu' : 'Ce document n’a pas de texte'))}</h4><span>${esc(!R.pdf ? T('Il ne contient aucun mot.') : mal ? T('Aucune de ses pages n’a pu être lue : il est sans doute abîmé.') : T(n > 1 ? 'Ses {n} sont des images, ou des pages blanches. Passe par la transcription, puis reviens avec le texte.' : 'Sa page est une image, ou une page blanche. Passe par la transcription, puis reviens avec le texte.', {n: pl(n, 'page')}))}</span></div>${attend()}`; return suiteFichier(neuf, ids.media_id);
    }
    /** la lecture d'un fichier déposé s'est arrêtée : pourquoi, en français ; le fichier, lui, est déjà dans Documents */
    async function rate(e, file, neuf, mid, vivant) {
        const m = LIRE().dire(e);
        if (!m || !vivant) { if (neuf) { await neuf.p; if (neuf.media) A().undoToast?.(T('Lecture arrêtée. Le fichier est gardé dans Documents.'), {undo: async () => { await enlever(neuf); if (D.home && X.root?.isConnected) home(); }}); } return; }
        D.home = true; X.encore = file; X.root.innerHTML = `<div class="dlu-b no"><h4>${esc(T('Ce document n’a pas pu être lu'))}</h4><span>${esc(m)}</span></div>${/^(MotDePasse|PasswordException|TropLong|Chargement)$/.test(e?.name || '') ? `<p class="dlu-row"><button type="button" class="button" data-f="relire">${esc(T('Réessayer'))}</button></p>` : ''}${attend()}`; await suiteFichier(neuf, mid);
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
            const neuf = f.same.media_id ? null : garderTot(file); let R; try { R = await f.lire(); } catch (e) { return await rate(e, file, neuf, f.same.media_id, alive()); }
            if (neuf) { dit(T('Je garde le document…')); await neuf.p; } if (!alive()) { R.lecteur.fermer(); return await rate(null, file, neuf, 0, false); }
            await creer(R, neuf?.media ? {...ids, media_id: neuf.media} : ids, o, nom, neuf);
        } catch (e) { if (alive()) erreur(e); }
    }
    /** un Word, un LibreOffice, une page web, un texte : gardé dans le Traitement de texte, puis relu tel qu'il y est (les phrases ne bougeront plus) ; un texte vide n'y entre pas */
    async function donnerTexte(f, ids, o, nom, alive) {
        const lu = await f.lire(); if (!alive()) return; if (M().about(lu.model).vide) return sansTexte(lu, ids);
        const id = await garderTexte(f), R = readText((await api('textdoc', {id})).data); if (!alive()) return;
        await creer(R, {...ids, textdoc_id: id}, o, nom, {texte: id});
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
    const posNow = () => ({step: D.step, page: D.page, list: D.q, key: D.sel || '', ch: X.chNom()});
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
    /** ce qui a résisté pendant la lecture, page par page : le reste est lu normalement */
    const SOUCI = {simple: '{p} : lu comme un texte simple. L’app n’a pas compris sa mise en page, des colonnes peuvent y être mélangées.', illisible: '{p} : abîmé dans le fichier, son texte n’a pas pu être lu.', long: '{p} : trop long à lire, l’app est passée à la suite.', lettres: '{p} : le fichier ne dit pas quelles lettres sont dessinées, son texte n’a pas de sens. Passe par la transcription.', tri: '{p} : un passage n’a pas pu être trié. Il reste lisible dans la page, mais rien n’en est proposé.', arret: '{p} : le tri s’est arrêté ici, il manque des propositions. Tout le texte reste lisible : cherche un mot, ou sélectionne un passage pour le prendre toi-même.'};
    function soucis() {
        const Z = [...(D.model.soucis || []), ...(D.raw?.soucis || [])], G = new Map(); for (const z of Z) (G.get(z.k) || G.set(z.k, []).get(z.k)).push(z.p); if (!G.size && !D.xfa) return ''; const n = new Set(Z.map(z => z.p)).size;
        return `<div class="dlu-souci" role="status"><b>⚠️ ${esc(D.xfa && !G.size ? T('Ce PDF est un ancien formulaire') : T(n > 1 ? 'Des pages ont résisté : les autres sont lues normalement' : 'Une page a résisté : les autres sont lues normalement'))}</b>${D.xfa ? `<p>${esc(T('Ses réponses ne se voient que dans Adobe Reader. Ouvre-le là, imprime-le en PDF, puis donne cette copie.'))}</p>` : ''}${[...G].filter(([k]) => SOUCI[k]).map(([k, l]) => `<div><p>${esc(T(SOUCI[k], {p: l.length > 1 ? pl(l.length, 'page') : D.unit === 'page' ? T('Page {n}', {n: num(l[0])}) : wh(l[0])}))}</p><span class="dlu-row">${l.slice(0, 12).map(p => `<button type="button" class="button secondary small" data-page="${p}">${esc(l.length > 1 ? wh(p) : T('Voir la page'))}</button>`).join('')}${l.length > 12 ? `<small class="muted">${esc(T('et {n} autres', {n: nb(l.length - 12)}))}</small>` : ''}</span></div>`).join('')}</div>`;
    }
    X.d1 = () => X.sansPerdre($('d1'), dessineD1);
    const dessineD1 = () => {
        const a = D.about, d = D.doc, c = comptes(), L = X.LAB(), pris = D.all.filter(x => sx(x).s === 'pris').length, mal = new Set((D.model.soucis || []).map(z => z.p)), sans = [], ro = RO() || false; if (D.pdf) for (let n = 1; n <= D.n; n++) if (!D.U.has(n) && !mal.has(n)) sans.push(n);
        const total = D.all.length - D.fant.length, kind = X.KINDS.find(k => k[0] === d.kind) || X.KINDS[5], dis = ro ? ' disabled' : '';
        $('d1').innerHTML = `${soucis()}<div class="dlu-dequi"><h4>${esc(T('De qui parle surtout ce document ?'))}</h4><div class="dlu-f"><label class="d"><span class="sr-only">${esc(T('Il parle surtout de'))}</span><input type="text" data-doc-f="lead_name" value="${esc(lead())}" placeholder="${esc(T('Personne en particulier'))}" autocomplete="off" maxlength="200"${dis}></label><div class="d dlu-lien"><div class="dlu-row" data-z="safiche"></div></div></div></div>${X.chapHtml()}<div class="dlu-3"><div class="dlu-b"><h4>📄 ${esc(T('Le document'))}</h4><b class="t">${esc(d.title)}</b><span>${[d.version && T('version {v}', {v: d.version}), d.doc_date, D.unit === 'page' ? pl(D.n, 'page') : pl(D.n, 'partie'), T('{n} mots', {n: nb(a.mots)})].filter(Boolean).map(esc).join(' · ')}</span>${sans.length ? `<span>${esc(T(sans.length > 1 ? '{n} sans texte, blanches ou faites d’images : {l}' : '{n} sans texte, blanche ou faite d’une image : {l}', {n: pl(sans.length, 'page'), l: sans.slice(0, 12).map(wh).join(', ') + (sans.length > 12 ? '…' : '')}))}</span>` : ''}${D.joints?.length ? `<span>📎 ${esc(T('Des fichiers sont joints à ce PDF, l’app ne les lit pas : {l}', {l: D.joints.slice(0, 6).join(', ') + (D.joints.length > 6 ? '…' : '')}))}</span>` : ''}</div>
<div class="dlu-b"><h4>${esc(T('Ce qu’il dit'))}</h4><b>${esc(pl(total, 'proposition'))}</b><div class="dlu-b2">${ORD.filter(k => c[k]).map(k => `<span>${L[k][0]} ${esc(T(L[k][1]))} : <b>${nb(c[k])}</b></span>`).join('')}</div></div>
<div class="dlu-b"><h4>${esc(T('Dans l’app'))}</h4><b>${esc(pris ? pl(pris, 'info prise', 'infos prises') : T('Rien encore'))}</b><span>${esc(pris ? T('{n} à voir. Tu reprends où tu en étais.', {n: pl(D.all.filter(X.reste).length, 'proposition')}) : T('Rien n’est ajouté tant que tu n’as pas vérifié.'))}</span></div></div>
<div class="dlu-f"><label>${esc(T('Qui l’a fait ?'))}<select data-doc-f="kind"${dis}>${X.KINDS.map(([k, t]) => `<option value="${k}"${k === kind[0] ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>${PQ[d.kind] ? `<label>${esc(T(PQ[d.kind]))}<input type="text" data-doc-f="author" value="${esc(d.author)}" autocomplete="off" maxlength="300"${dis}></label>` : '<span class="v"></span>'}<label>${esc(T('Année'))}<input type="text" data-doc-f="year" value="${esc(d.year)}" autocomplete="off" maxlength="40"${dis}></label>${d.kind === 'livre' && D.unit === 'page' ? `<label>${esc(T('La page 1 du livre est'))}<select data-doc-f="page_one"${dis}>${Array.from({length: Math.min(D.n, 80)}, (_, i) => `<option value="${i + 1}"${i + 1 === p1() ? ' selected' : ''}>${esc(T('page {n} du fichier', {n: i + 1}))}</option>`).join('')}</select></label>` : ''}</div>
<div class="dlu-f"><label class="d">${esc(T('Son titre'))}<input type="text" data-doc-f="title" value="${esc(d.title)}" autocomplete="off" maxlength="400"${dis}></label><label class="d">${esc(T('Tes noms de famille à y chercher'))}<input type="text" data-doc-f="names" value="${esc(d.names)}" placeholder="Mazaud, Lacombe" autocomplete="off" spellcheck="false" maxlength="4000"${dis}><small data-z="mesnoms"></small></label>
<div class="d dlu-lien"><b>${esc(T('Tout va dans l’enquête'))}</b><div class="dlu-row">${d.investigation || D.demo ? `<span class="dlu-pris">🕵️ ${esc(d.investigation?.title || D.enq)}</span>` : `<span class="muted">${esc(T('Aucune pour l’instant'))}</span>`}${ro || D.demo ? '' : `<button type="button" class="button secondary small" data-f="enq">${esc(d.investigation ? T('Changer') : T('Choisir une enquête'))}</button>${d.investigation ? `<button type="button" class="button secondary small" data-f="enqsans">✕ ${esc(T('Retirer'))}</button>` : ''}`}</div></div>
<div class="d dlu-lien"><b>${esc(T('Dossier pour les gens cités'))}</b><div class="dlu-row"><span class="dlu-pris">📁 ${esc(X.dosNom())}</span>${ro ? '' : `<button type="button" class="button secondary small" data-f="dosdoc">${esc(T('Changer'))}</button>`}</div></div></div>
${ro ? '' : `${X.lectHtml()}<details class="dlu-adv"${X.iaOpen ? ' open' : ''} data-z="iad"><summary>${esc(T('Tu veux aussi faire lire le document par une IA ?'))}</summary><p>${esc(T('Colle sa réponse : l’app cherche chaque phrase citée dans le document.'))} <b>${esc(T('Une phrase qui n’y est pas est refusée.'))}</b></p><textarea data-z="ia" rows="5" aria-label="${esc(T('La réponse de l’IA'))}">${esc(D.iaTxt || '')}</textarea><div class="dlu-row"><button type="button" class="button secondary" data-f="cons">📋 ${esc(T('Copier la consigne'))}</button>${D.demo ? `<button type="button" class="button secondary" data-f="iaex">${esc(T('Essayer avec une réponse d’exemple'))}</button>` : ''}<button type="button" class="button" data-f="iago">${esc(T('Vérifier sa réponse'))}</button></div><div data-z="iar">${D.iaHtml || ''}</div></details>`}`;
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
