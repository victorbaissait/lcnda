/* LCNDA — 🧩 « Des trouvailles » (Listes › Ranger ce qu'on a trouvé) : ce qu'une IA, un cousin, une association ou un forum a trouvé
 * entre dans l'app, ligne par ligne, après vérification.
 *   Ici : le faire entrer (coller, un fichier, un .zip d'images), la consigne et le résumé à donner à une IA, vérifier chaque ligne (déjà
 *   là, pas pareil, plus précis, sans preuve), les images, « Ce que ça donne », ajouter, tout reprendre.
 *   heritage-trouvailles-b.js : 📬 À vérifier, 🗂 Ce qui est arrivé, 🔗 Sans rien copier (le lien, la clé), ⚙️ Réglages, la marque sur la fiche.
 *   Le moteur : app-trouvailles-core.js (LCNDA_TROUVAILLES) ; le serveur : lib/trouvailles.php (rangement et reprise : lib/ranger_dest.php).
 * Rien n'est écrit avant « Ajouter ». Rien ne part sur Internet, sauf un lien qu'on ouvre, qu'on vérifie, ou une image qu'on demande.
 * Maquette validée : docs/design/ranger-ce-que-l-ia-a-trouve.html#trouvailles. Essai : tests/test-trouvailles.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, X = window.LCNDA_TROUVAILLES;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** une phrase avec des morceaux en HTML : H('Il y a {n} ici', {n: '<b>3</b>'}) — la phrase est protégée, les morceaux non */
    const H = (s, v = {}) => esc(T(s, Object.fromEntries(Object.keys(v).map(k => [k, `\u0001${k}\u0002`])))).replace(/\u0001(\w+)\u0002/g, (_, k) => v[k]);
    const bold = s => `<b>${esc(T(s))}</b>`, pl = (n, un, des) => A().plural(n, un, des), RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (a, q = {}) => A().api(a, q);
    const post = (a, body = {}) => A().api(a, {}, {method: 'POST', body});
    const say = (m, kind = '', o) => A().toast?.(m, kind, o), oops = e => say(e?.message || String(e), 'error');
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const day = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return ''; try { return window.LCNDA_I18N.fmtDate(new Date(+m[1], +m[2] - 1, +m[3], 12), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    const pc = (a, b) => `<small class="trv-pc">✓ ${esc(T(a))} · ✗ ${esc(T(b))}</small>`;

    /* ═════════ les réglages ═════════ */
    const KEY = 'genealogie-trouvailles';
    const readS = () => { try { return X.cleanSettings(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) { return X.cleanSettings(null); } };
    let S = readS();
    const saveS = o => { S = X.cleanSettings({...S, ...o}); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { /* plein : les réglages de la séance */ } };

    /* ═════════ ce qui est en cours (gardé tant que l'app est ouverte, et un rechargement) ═════════ */
    const blank = (o = {}) => ({text: '', who: 'ia', name: '', date: today(), via: 'coller', person: null, inv: 0, newInv: '', invs: [], how: '', L: [], left: [], cut: false, lot: 0, pics: [], f: 'tout', open: new Set(), edit: -1, demo: false, done: null, known: null, knowns: new Map(), guess: null, folders: [], more: 150, asked: false, title: '', ...o});
    let V = blank(), view = 'new', box = null, tok = null, count = {pending: 0, todo: 0}, draftT = 0;
    const DRAFT = 'lcnda-trouvailles-brouillon';
    const clean = t => { const o = {}; ['k', 'type', 'qui', 'lien', 'date', 'lieu', 'texte', 'ou', 'vu', 'citation', 'source', 'image', 'vivant', 'mort', 'reste', 'quoi', 'avis', 'par', 'autre', 'sujet'].forEach(k => { if (t[k] !== undefined && t[k] !== '') o[k] = t[k]; }); if (!o.citation && t.brut && t.brut !== o.texte && !X.flat(o.texte || '').includes(X.flat(t.brut))) o.citation = t.brut; return o; }; // la phrase du message reste avec la ligne
    const busy = () => V.L.length > 0 && !V.demo && V.L.some(t => !t.fait);
    /** le brouillon de la séance (jamais dans localStorage : c'est un texte privé) */
    function draft() {
        clearTimeout(draftT); if (!V.text && !V.L.length) { try { sessionStorage.removeItem(DRAFT); } catch (_) { /* stockage fermé */ } return; } // vidé : tout de suite, un retour ne ramène pas l'ancien
        draftT = setTimeout(() => {
            try { if (V.demo || (!V.text && !V.L.length)) { sessionStorage.removeItem(DRAFT); return; }
                const s = JSON.stringify({g: window.LCNDA_GENEALOGY || '', text: V.text, who: V.who, name: V.name, date: V.date, via: V.via, person: V.person, inv: V.inv, newInv: V.newInv, how: V.how, title: V.title, left: V.left, cut: V.cut, lot: V.lot, L: V.L.map(t => ({...clean(t), id: t.id, on: t.on, dest: t.dest, choix: t.choix, gens: t.gens, pid: t.pid, fait: t.fait, brut: t.brut}))});
                if (s.length < 3e6) sessionStorage.setItem(DRAFT, s); else sessionStorage.removeItem(DRAFT); } catch (_) { /* plein : il reste en mémoire */ }
        }, 400);
    }
    function undraft() {
        try { const o = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (!o || (o.g || '') !== (window.LCNDA_GENEALOGY || '') || !Array.isArray(o.L)) return false; const fix = t => ({...t, source: {titre: '', auteur: '', depot: '', cote: '', page: '', adresse: '', ...(t.source || {})}, qui: t.qui || '', lien: t.lien || '', date: t.date || '', lieu: t.lieu || '', texte: t.texte || '', ou: t.ou || '', vu: t.vu || '', citation: t.citation || '', image: t.image || '', reste: t.reste || ''}); V = blank({...o, L: o.L.map(fix)}); return true; } catch (_) { return false; }
    }

    const $ = s => box?.querySelector(s), $$ = s => (box ? [...box.querySelectorAll(s)] : []);
    const live = () => V.L.map((t, i) => [t, i]).filter(([t]) => t.fait || S.ty[X.kindOf(t)]);
    const icon = t => (t.k === 'rien' ? '🚫' : t.k === 'piste' ? '🧭' : X.TYPES[t.type][0]), named = t => (t.k === 'rien' ? T('Cherché') : t.k === 'piste' ? T('Piste') : T(X.TYPES[t.type][1]));
    const DEST = {fiche: '👤 Sa fiche', enq: '🕵️ L’enquête', deux: '👤 Sa fiche et 🕵️ l’enquête', note: '📝 Une note', piste: '🧭 Pistes à suivre', panier: '🧺 Le panier', rien: '🚫 Recherches sans résultat'};
    const hostOf = u => { try { return new URL(u).hostname; } catch (_) { return String(u).slice(0, 60); } };
    const srcLine = s => [s.titre, s.auteur, s.depot, s.cote, s.page].filter(Boolean).join(', ');
    const whoName = () => V.name || (V.who === 'ia' ? T('l’IA') : V.who === 'moi' ? T('moi') : T('cette personne'));
    const picsOf = i => V.pics.filter(p => p.rows.includes(i));

    /* ═════════ comparer à la fiche ═════════ */
    async function load(id) { if (!id) return null; if (V.knowns.has(id)) return V.knowns.get(id); const r = await get('trv_person', {id}); V.knowns.set(id, {...r.known, person: r.person, out: r.out}); return V.knowns.get(id); }
    /** qui est à côté (un frère, un conjoint, quelqu'un d'autre) et pas encore reconnu dans la famille */
    const sideOf = t => { if (t.fait) return null; const s = X.sideOf(t, V.known); return s && !(s.role === 'personne' && (t.cmp?.s === 'pareil' || t.cmp?.champ === 'parent')) ? s : null; };
    const twin = (t, i) => (t.type === 'personne' ? -1 : V.L.findIndex((x, j) => j !== i && x.type === 'personne' && x.k === 'fait' && X.sameName(x.qui, sideOf(t)?.name || '')));
    /** il manque une réponse avant de pouvoir ajouter cette ligne */
    const need = (t, i) => { const s = sideOf(t); if (!s || s.lien || t.gens || ['piste', 'rien', 'note', 'panier', 'enq'].includes(X.destOf(t, S))) return ''; return t.ress?.length && !(twin(t, i) >= 0 && s.role !== 'personne') ? T('Dis d’abord si c’est la même personne.') : ''; };
    async function compareAll() {
        const v = V, g = v.guess, k = v.known = v.demo ? X.EXAMPLE_KNOWN : v.person ? await load(v.person.id) : g?.last ? {name: `${g.first} ${g.last}`, events: [], links: []} : null; if (v !== V) return; // sans fiche choisie : la personne dont parle le texte
        const ask = new Map();
        for (const t of v.L) {
            if (t.fait) continue; X.facing(t, k); const s = X.sideOf(t, k), base = t.pid ? await load(t.pid) : k; t.tiers = !t.pid && (!!X.otherThan(t, k) || !!t.flou || (t.k === 'fait' && !!t.qui && !!t.brut && !X.splitName(t.qui).last && !X.sideOf(t, k)?.lien)); // la phrase parle de quelqu'un d'autre, ou le nom de famille manque : jamais cochée toute seule
            if (s?.role === 'autre') { const id = t.gens?.how === 'fiche' ? t.gens.id : t.gens ? 0 : s.lien?.id || 0, o = id ? await load(id) : null; t.cmp = o ? X.compare({...t, qui: ''}, o) : {s: 'nouveau', ev: null}; t.doute = X.doubts(t, o, undefined, k); }
            else { t.cmp = base ? X.compare(t, base) : {s: 'nouveau', ev: null}; t.doute = X.doubts(t, base); }
            const u = t.fait ? null : s && !s.lien && !(s.role === 'personne' && t.cmp.s === 'pareil') ? X.splitName(s.name) : null; if (u?.last) { const key = X.flat(`${u.first} ${u.last}`); if (!ask.has(key)) ask.set(key, {...u, L: []}); ask.get(key).L.push(t); } else t.ress = [];
        }
        if (v.demo) { ask.forEach((p, key) => p.L.forEach(t => { t.ress = X.EXAMPLE_KNOWN.people[key] || []; })); return; }
        const L = [...ask.values()]; for (let i = 0; i < L.length; i += 60) { const part = L.slice(i, i + 60); let r = null; try { r = await post('trv_match', {people: part.map((p, j) => ({key: `r${j}`, first: p.first, last: p.last}))}); } catch (_) { /* pas de rapprochement : on créera ou on choisira à la main */ } if (v !== V) return; part.forEach((p, j) => p.L.forEach(t => { t.ress = (r?.people?.[`r${j}`] || []).filter(x => x.id !== v.person?.id); })); }
    }
    const checkAll = () => V.L.forEach((t, i) => { if (!t.fait) t.on = X.checked(t, S) && !need(t, i); });
    /** un proche qui a déjà sa fiche : sa naissance et son décès vont chez lui (à chaque lecture, et quand on change de personne) */
    async function kin() { const v = V, k = v.demo ? X.EXAMPLE_KNOWN : v.person ? await load(v.person.id) : null; if (v !== V) return; const keep = v.L.filter(t => !t.copie || t.fait); if (keep.length < v.L.length) { const at = new Map(keep.map((t, i) => [v.L.indexOf(t), i])); v.pics.forEach(p => { p.rows = p.rows.map(i => at.get(i)).filter(i => i !== undefined); }); v.L = keep; } v.L.slice().forEach(t => { const b = X.relative(t, k); if (b) v.L.push({...b, id: 0, copie: true}); }); }
    async function refresh(first = false) { try { if (first) await kin(); await compareAll(); } catch (e) { oops(e); } if (first) checkAll(); paintNew(); draft(); }

    /* ═════════ lire ce qu'on donne ═════════ */
    function read(text, {via = 'coller', demo = false} = {}) {
        const old = V, r = X.parse(text), had = busy(); if (!r.rows.length) { const o = $('[data-trv-read]'); V.text = text; if (o) { o.textContent = T('Rien trouvé dans ce texte : colle la réponse à la consigne, ou un texte avec des dates, des noms ou des liens.'); o.className = 'trv-read is-no'; } return false; }
        V = blank({...old, text, via, demo, L: r.rows, left: r.left || [], cut: r.cut, how: r.how, lot: 0, done: null, pics: demo ? [] : old.pics.map(p => ({...p, rows: []})), knowns: old.knowns, edit: -1, open: new Set(), asked: false});
        if (r.who && !(old.name && old.who !== 'ia')) V.who = r.who; if (r.ia) V.name = r.ia; if (r.date) V.date = r.date; if (r.from && r.who !== 'ia') { if (V.who === 'ia') { V.who = 'proche'; V.name = r.from; } else if (!V.name) V.name = r.from; } /* l'en-tête du mail dit qui a écrit */
        if (demo) { V.person = {id: 0, name: X.EXAMPLE_KNOWN.name, years: X.EXAMPLE_KNOWN.years}; V.guess = null; } else { if (old.demo) { V.person = null; } V.guess = r.personne; }
        match(); if (!demo && !V.person) guess(); else V.guess = null;
        refresh(true).then(() => { $('[data-trv-check]')?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start'}); });
        if (had && !demo) A().undoToast?.(T('Nouvelle lecture : les lignes d’avant sont remplacées.'), {undo: async () => { V = old; paintNew(); draft(); }});
        return true;
    }
    /** la personne dont parle la réponse : proposée, jamais choisie toute seule */
    async function guess() {
        const v = V, g = v.guess; if (!g || !g.last) return; try { const r = await post('trv_match', {people: [{key: 'p', first: g.first, last: g.last}]}); if (v !== V || V.person) return; g.ress = r.people?.p || []; paintCtx(); } catch (_) { /* on choisira à la main */ }
    }
    const IMG = /\.(jpe?g|png|gif|webp|heic|heif|tiff?|bmp|avif)$/i;
    async function files(list) {
        const imgs = [], texts = [], todo = [...list], SH = window.LCNDA_SHEET, TXT = /\.(json|txt|md|markdown|csv|tsv|eml|docx|odt|rtf|html?)$/i;
        for (const f of todo) { // un dossier zippé ajoute ce qu'il contient à la suite
            try {
                if (/\.zip$/i.test(f.name)) { if (f.size > 600e6 || f.dansZip) throw new Error(T('ce fichier est trop gros')); const z = await SH.unzip(await f.arrayBuffer(), {maxTotal: 900 * 1048576, maxEntry: 200 * 1048576, maxFile: 600 * 1048576}); let n = 0; for (const name of z.names) { const b = name.split('/').pop(); if (!b || /(^|\/)(__MACOSX|\.)/.test(name) || !(IMG.test(b) || TXT.test(b))) continue; const u8 = await z.read(name); if (u8) { n++; todo.push(new File([u8], b, {type: IMG.test(b) ? mime(b) : ''})); } } if (!n) throw new Error(T('ce dossier zippé n’a ni image ni texte')); }
                else if (IMG.test(f.name) || /^image\//.test(f.type)) imgs.push(f);
                else if (/\.(docx|odt|rtf|html?)$/i.test(f.name)) { const d = await window.LCNDA_TEXT.readFile(f.name, await f.arrayBuffer()); texts.push(d.html ? new DOMParser().parseFromString(d.html, 'text/html').body.innerText || new DOMParser().parseFromString(d.html, 'text/html').body.textContent : docText(d)); }
                else if (TXT.test(f.name) || /^text\//.test(f.type)) { if (f.size > 3e6 && !/\.eml$/i.test(f.name)) throw new Error(T('ce fichier est trop gros')); const u8 = new Uint8Array(await f.arrayBuffer()); texts.push(/\.eml$/i.test(f.name) ? X.mailText(u8) : SH.decodeBytes(u8).text); }
                else throw new Error(T('ce genre de fichier ne se lit pas ici (essaie .json, .txt, .md, .docx, .csv, .zip ou une image)'));
            } catch (e) { say(T('« {nom} » : {pourquoi}', {nom: f.name, pourquoi: e?.message || e}), 'error'); }
        }
        if (texts.length) { const t = texts.join('\n\n'); if (read(t, {via: 'fichier'})) { const a = $('[data-trv-text]'); if (a) a.value = t; } }
        if (imgs.length) await addPics(imgs);
    }
    const mime = n => ({png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif'}[n.split('.').pop().toLowerCase()] || 'image/jpeg');
    const docText = d => { const t = window.LCNDA_TEXT, m = t.toMarkdown ? t.toMarkdown(d.doc || d) : ''; return typeof m === 'string' ? m : m?.text || ''; };

    /* ═════════ les images ═════════ */
    async function sha(blob) { try { const h = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (_) { return ''; } }
    async function addPics(list, more = {}) {
        const v = V, add = []; for (const f of list.slice(0, 200)) { if (f.size > 200e6) { say(T('« {nom} » : {pourquoi}', {nom: f.name, pourquoi: T('ce fichier est trop gros')}), 'error'); continue; } const h = await sha(f); const same = h && v.pics.find(p => p.sha === h); if (same) { if (more.row !== undefined && !same.rows.includes(more.row)) same.rows.push(more.row); continue; } add.push({name: f.name, blob: f, sha: h, url: URL.createObjectURL(f), rows: more.row !== undefined ? [more.row] : [], why: '', dup: 0, legend: '', credit: more.credit || ''}); }
        if (v !== V) return; V.pics.push(...add); if (more.row === undefined) match(add);
        try { const r = add.length ? await post('lot_dup_check', {items: add.filter(p => p.sha).map(p => ({size: p.blob.size, sha256: p.sha}))}) : null, d = r?.result?.dups || r?.dups || {}; add.forEach(p => { p.dup = Number(d[p.sha]) || 0; }); } catch (_) { /* doublons non vérifiés : le serveur garde les deux */ }
        if (v === V) paintNew(); if (add.length) say(pl(add.length, 'image reçue', 'images reçues'));
    }
    function match(only = V.pics) { const L = X.matchImages(only.map(p => p.name), V.L); only.forEach((p, i) => { if (!p.rows.length) { p.rows = L[i].rows.slice(); p.why = L[i].why; } }); }
    /** la preuve de chaque ligne cochée : envoyée une seule fois, jamais deux fois la même image */
    async function sendPics() {
        const on = new Set(V.L.map((t, i) => (t.on && !t.fait ? i : -1))), want = V.pics.filter(p => p.rows.some(i => on.has(i))), made = []; let token = '';
        want.forEach(p => { if (p.dup) p.id = p.dup; });
        const up = want.filter(p => !p.id); if (up.length) token = (await post('lot_begin', {count: up.length, name: T('Trouvailles')})).result.token;
        try {
            for (const [n, p] of up.entries()) {
                const t = V.L[p.rows.find(i => on.has(i))], b = $('[data-trv-add]'); if (b) b.textContent = T('Images : {a} sur {b}…', {a: String(n + 1), b: String(up.length)});
                const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('token', token); fd.append('mode', 'new'); fd.append('name', p.name); fd.append('title', (p.legend || (t.type === 'image' ? t.texte : '') || srcLine(t.source) || p.name.replace(/\.[^.]+$/, '')).slice(0, 200));
                const d = [srcLine(t.source) && T('Source : {x}', {x: srcLine(t.source)}), t.source.adresse, p.credit && T('Droits : {x}', {x: p.credit})].filter(Boolean).join('\n'); if (d) fd.append('description', d);
                fd.append('file', p.blob, p.name);
                const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf, ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}}), j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
                if (!r.ok || j.error) throw new Error(T('« {nom} » : {pourquoi}', {nom: p.name, pourquoi: j.error || r.status})); p.id = Number(j.result?.media_id) || 0; if (p.id) made.push(p.id);
            }
        } catch (e) { up.forEach(p => { p.id = 0; }); if (token) await post('lot_undo', {token}).catch(() => {}); throw e; }
        return {made, back: async () => { up.forEach(p => { p.id = 0; }); if (token) await post('lot_undo', {token}).catch(() => {}); }};
    }

    /* ═════════ ajouter, garder, reprendre ═════════ */
    const lotOf = () => ({person_id: V.person?.id || 0, investigation_id: V.inv > 0 ? V.inv : 0, who: V.who, who_name: V.name, via: V.via, date: V.date, title: V.title || '', keep: S.cv, raw: S.cv === 'tout' ? V.text : ''});
    const checkedRows = () => live().filter(([t]) => t.on && !t.fait);
    const wantInv = t => ['enq', 'deux'].includes(X.destOf(t, S));
    /** ce qui empêche d'ajouter, en clair ; '' : on peut */
    function stop() {
        const on = checkedRows(); if (V.demo) return T('Exemple : rien n’est écrit'); if (!on.length) return T('Coche au moins une ligne');
        const n = on.filter(([t, i]) => need(t, i)).length; if (n) return n > 1 ? T('Il manque un choix sur {n} lignes', {n}) : T('Il manque un choix sur 1 ligne');
        if (on.some(([t]) => wantInv(t)) && !V.inv) return T('Choisis d’abord l’enquête'); if (!V.person && on.some(([t]) => !t.pid && X.destOf(t, S) !== 'panier' && !(V.inv && ['enq', 'piste', 'rien', 'note'].includes(X.destOf(t, S))))) return T('Choisis d’abord la personne');
        return '';
    }
    async function add(b) {
        const why = stop(); if (why) { const i = checkedRows().find(([t, j]) => need(t, j))?.[1]; (i !== undefined ? $(`[data-row="${i}"]`) : $('[data-trv-ctx]'))?.scrollIntoView({behavior: 'smooth', block: 'center'}); return; }
        const v = V; b.disabled = true; let pics = null; const old = b.textContent; b.textContent = T('Rangement…');
        try {
            pics = await sendPics(); if (v !== V) { await pics.back(); return; }
            const rows = V.L.map((t, i) => ({t, i})).filter(({t}) => !t.fait), body = rows.map(({t, i}) => { const go = t.on && S.ty[X.kindOf(t)]; t.medias = picsOf(i).map(p => p.id).filter(Boolean); return {id: t.id || 0, row: X.maybeAlive(t) ? {...clean(t), vivant: true} : clean(t), state: t.cmp?.s === 'pareil' ? 'deja' : t.non ? 'ecarte' : 'a_verifier', ask: go ? X.askOf(t, S, V.known) : t.pid ? {pid: t.pid} : null}; });
            const r = await post('trv_write', {op: 'ranger', lot_id: V.lot, lot: lotOf(), rows: body, medias: pics.made, folders: V.folders.map(f => f.id), enquete: V.inv === -1 ? V.newInv || T('Trouvailles : {nom}', {nom: V.person?.name || ''}) : '', journal: !!S.id.journal});
            V.lot = r.lot_id; (r.done || []).forEach(d => { const t = rows[d.i].t; Object.assign(t, {fait: true, on: false, id: d.id, dit: d.label, ouvre: d.open, deja: d.already}); }); (r.problems || []).forEach(p => { const t = rows[p.i].t; t.id = p.id; t.refus = p.error; });
            rows.forEach(({t}, k) => { if (!t.id) t.id = r.ids?.[k] || 0; }); V.done = {n: r.filed, already: r.already, bad: (r.problems || []).length, left: V.L.filter(t => !t.fait && t.cmp?.s !== 'pareil').length}; V.knowns.clear(); A().state && (A().state.peopleDirty = true);
            const fresh = r.new_lot, lot = r.lot_id; await compareAll().catch(() => {}); paintNew(); draft(); state(); marks();
            A().undoToast?.(r.filed ? T('✓ {n} dans l’app.', {n: pl(r.filed, 'ligne rangée', 'lignes rangées')}) : T('Tout était déjà dans l’app.'), {undo: async () => { const x = await back(lot, fresh); kept(x); return x; }});
        } catch (e) { if (pics) await pics.back(); if (v === V) { b.disabled = false; b.textContent = old; paintSheet(); } oops(e); }
    }
    /** ce que « ↶ » a laissé, parce que tu l'as changé toi-même depuis : toujours dit, avec ce qui reste */
    function kept(r) {
        const K = r?.kept || []; if (!K.length) return false;
        M.show({eyebrow: T('↶ Tout reprendre'), title: T(K.every(k => k.on === 'fiche') ? 'Gardé : tu l’as changé toi-même sur la fiche.' : 'Gardé : tu l’as changé toi-même.'), wide: false, body: `${r.undone ? `<p>${esc(pl(r.undone, 'ligne reprise', 'lignes reprises'))}.</p>` : ''}<ul>${K.map(k => `<li>${esc(k.label)}</li>`).join('')}</ul><p class="trv-hint">${esc(T('Pour l’enlever aussi, supprime-le toi-même.'))}</p>`}); return true;
    }
    /** ↶ tout reprendre ; un arrivage qui n'existait pas avant s'en va aussi de la liste, les lignes restent à l'écran */
    async function back(lot, was = false) {
        const r = await post('trv_write', {op: 'annuler', lot_id: lot}), still = new Set(r.still || []), fresh = was && !still.size && !r.kept?.length; if (fresh) await post('trv_write', {op: 'retirer', lot_id: lot});
        if (V.lot === lot) { V.L.forEach(t => { if (t.fait && !still.has(t.id)) { t.fait = false; t.on = !t.deja; } delete t.refus; if (fresh) t.id = 0; }); if (fresh) V.lot = 0; V.pics.forEach(p => { p.id = 0; }); V.done = null; V.knowns.clear(); await compareAll().catch(() => {}); }
        if (box?.isConnected) { if (view === 'new') paintNew(); else go(view); } draft(); state(); marks(); return r;
    }
    async function park(b) {
        if (V.demo) return; b.disabled = true;
        try { const left = V.L.filter(t => !t.fait); if (!left.length) return; const r = await post('trv_write', {op: 'garder', lot_id: V.lot, lot: lotOf(), rows: V.L.filter(t => !t.fait).map(t => ({id: t.id || 0, row: clean(t), state: t.cmp?.s === 'pareil' ? 'deja' : 'a_verifier', ask: t.pid ? {pid: t.pid} : null}))}), old = V;
            const fresh = !V.lot; V = blank(); draft(); await state(); go('wait');
            A().undoToast?.(T('{n} : elles t’attendent dans « 📬 À vérifier ».', {n: pl(left.length, 'ligne gardée', 'lignes gardées')}), {undo: async () => { if (fresh) await post('trv_write', {op: 'retirer', lot_id: r.lot_id}); V = old; await state(); go('new'); draft(); }});
        } catch (e) { oops(e); } finally { b.disabled = false; }
    }
    /** une ligne venue du lien n'est pas passée par l'écran : dates, types, sources et vivants sont relus ici, comme un collage */
    const again = t => { try { const j = t.k === 'rien' ? {sans_resultat: [{ou: t.ou, cherche: t.texte, periode: t.date}]} : t.k === 'piste' ? {pistes: [{texte: t.texte, ou: t.ou}]} : {trouvailles: [t]}, r = X.parse(JSON.stringify({format: 'lcnda-trouvailles', ...j})).rows; return r.length === 1 ? r[0] : t; } catch (_) { return t; } };
    /** rouvrir un arrivage : ses lignes à vérifier, et celles déjà rangées */
    async function reopen(id) {
        if (busy() && V.lot !== id) { const old = V; A().undoToast?.(T('Tes lignes en cours sont mises de côté.'), {undo: async () => { V = old; go('new'); draft(); }}); }
        const r = await get('trv_lot', {id, raw: 1}), l = r.lot; V = blank({lot: l.id, title: l.title, who: l.who, name: l.who_name, date: l.date, via: l.via, person: l.person, inv: l.investigation?.id || 0, how: 'lot', text: r.raw || '',
            L: r.items.filter(x => x.state !== 'ecarte').map(x => ({...(l.via === 'lien' && x.state !== 'range' && !x.changed ? again(x.row) : x.row), id: x.id, pid: x.state === 'a_verifier' && x.person_id && x.person_id !== l.person?.id ? x.person_id : 0, fait: x.state === 'range', dit: x.label, ouvre: x.open}))});
        go('new'); await refresh(true); await invs();
    }

    /* ═════════ l'écran : en haut, de qui, et qui l'a trouvé ═════════ */
    async function invs() { const v = V, mine = L => { if (v.inv > 0 && v.invT && !L.some(x => x.id === v.inv)) L.unshift({id: v.inv, title: v.invT}); return L; }; if (!v.person?.id) { V.invs = mine([]); paintCtx(); return; } try { const r = await get('cx_person_investigations', {person_id: v.person.id}); if (v === V) { V.invs = mine((r.investigations || []).filter(x => !x.locked).map(x => ({id: x.id, title: x.title}))); paintCtx(); } } catch (_) { /* pas d'enquête à proposer */ } }
    async function setPerson(p) { V.person = p; V.guess = null; V.inv = 0; V.invs = []; V.L.forEach(t => { if (!t.fait) { delete t.gens; delete t.choix; } }); if (V.L.length) await refresh(true); else { paintNew(); draft(); } await invs(); }
    async function pick(title, query = '') { const P = window.LCNDA_PICKER || A(); if (!P.openPicker) return null; const it = await P.openPicker({kind: 'person', title, query}); return it?.id ? {id: Number(it.id), name: it.title || '', years: it.years || it.subtitle || ''} : null; }
    const personChip = p => `<span class="trv-chip">👤 <b>${esc(p.name)}</b>${p.years ? ` <small>${esc(p.years)}</small>` : ''}${V.demo ? '' : `<button type="button" data-trv-noone aria-label="${esc(T('Retirer cette personne'))}" title="${esc(T('Retirer cette personne'))}">✕</button>`}</span>`;
    function paintCtx() {
        const o = $('[data-trv-ctx]'); if (!o) return; const g = V.guess, who = X.WHO[V.who], ph = {ia: 'Claude, ChatGPT, Mistral…', proche: 'Son nom', asso: 'Son nom', forum: 'Le nom du site', moi: ''}[V.who];
        const inv = (V.person || V.invs.length) && (V.invs.length || V.L.length) && !V.demo ? `<div class="trv-inv"><label class="trv-lab" for="trv-inv">🕵️ ${esc(T('Dans quelle enquête ? (facultatif)'))}</label><div class="trv-line"><select id="trv-inv" data-trv-inv><option value="0">${esc(T('Aucune enquête'))}</option>${V.invs.map(x => `<option value="${x.id}"${V.inv === x.id ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}<option value="-1"${V.inv === -1 ? ' selected' : ''}>${esc(T('＋ Nouvelle enquête…'))}</option></select>${V.inv === -1 ? `<label class="trv-in1">${esc(T('Son titre'))}<input type="text" maxlength="200" data-trv-newinv value="${esc(V.newInv)}" placeholder="${esc(T('Trouvailles : {nom}', {nom: V.person?.name || ''}))}"></label>` : ''}</div><small class="trv-hint">${esc(T('Les pistes et les recherches sans résultat vont dans l’enquête ; sans enquête, dans son journal de recherche.'))}</small></div>` : '';
        o.innerHTML = `<div class="trv-f"><b class="trv-lab">👤 ${esc(T('De qui ça parle ?'))}</b><div class="trv-line">${V.person ? personChip(V.person) : ''}${V.demo ? '' : `<button type="button" class="button small${V.person || g?.ress?.length ? ' secondary' : ''}" data-trv-who>${esc(V.person ? T('Changer…') : T('Choisir la personne…'))}</button>`}</div>
                ${!V.person && g?.last ? `<div class="trv-ask is-p"><b>${esc(T(V.who === 'ia' ? 'Cette réponse parle de {nom}.' : 'Ce message parle de {nom}.', {nom: [g.first, g.last, [g.birth, g.death].filter(Boolean).length ? `(${[g.birth, g.death].filter(Boolean).join('–')})` : ''].filter(Boolean).join(' ')}))}</b>${(g.ress || []).map(r => `<button type="button" class="button small secondary" data-trv-is="${r.id}">${esc(T('C’est cette fiche : {nom}', {nom: r.name + (r.years ? ', ' + r.years : '')}))}</button>`).join('')}<small>${esc(g.ress?.length ? T('Deux personnes peuvent porter le même nom : regarde les dates avant de choisir.') : T('Aucune fiche ne porte ce nom : choisis-en une, ou crée-la.'))}</small></div>` : ''}
                ${V.person ? '' : `<small class="trv-hint">${esc(T('L’app compare alors chaque ligne avec sa fiche.'))}</small>`}${inv}</div>
            <div class="trv-f"><b class="trv-lab">${esc(T('Qui l’a trouvé ?'))}</b><div class="trv-seg" role="radiogroup" aria-label="${esc(T('Qui l’a trouvé ?'))}">${Object.entries(X.WHO).map(([k, [i, n]]) => `<button type="button" role="radio" data-trv-q="${k}" aria-checked="${V.who === k}">${i} ${esc(T(n))}</button>`).join('')}</div>
                <div class="trv-line">${V.who === 'moi' ? '' : `<label class="trv-in1">${esc(V.who === 'forum' ? T('Lequel ?') : V.who === 'ia' ? T('Laquelle ?') : T('Son nom'))}<input type="text" maxlength="120" data-trv-name value="${esc(V.name)}" placeholder="${esc(ph && V.who !== 'ia' ? T(ph) : ph)}"></label>`}<label class="trv-in1">${esc(T('Quand ?'))}<input type="date" data-trv-date value="${esc(V.date)}" max="2100-12-31"></label></div></div>`;
    }

    /* ═════════ 1 · le faire entrer ═════════ */
    function paintIn() {
        const o = $('[data-trv-in]'); if (!o) return; const ia = V.who === 'ia', name = V.person?.name || '';
        if (V.L.length && !V.asked) {
            o.innerHTML = `<div class="trv-sum"><span>${esc(V.how === 'lot' ? T('Arrivage rouvert : {n}.', {n: pl(V.L.length, 'ligne', 'lignes')}) : V.how === 'json' || V.how === 'tableau' ? T('Lu : {n}, sans rien perdre.', {n: pl(V.L.length, 'ligne', 'lignes')}) : T(ia ? 'Lu sans la consigne : {n}. Relis chaque ligne.' : 'Lu : {n}. Relis chaque ligne.', {n: pl(V.L.length, 'info repérée', 'infos repérées')}))}</span>
                ${V.how === 'lot' ? '' : `<button type="button" class="button small secondary" data-trv-again>✎ ${esc(T('Revoir le texte'))}</button>`}${S.id.deux && ia && !V.demo && !V.L.some(t => t.avis) ? `<button type="button" class="button small secondary" data-trv-two>⚖️ ${esc(T('Comparer avec une autre IA…'))}</button>` : ''}<button type="button" class="button small secondary" data-trv-clear>＋ ${esc(T('Autre chose'))}</button></div>
                ${V.demo ? UI().notice('info', T('C’est un exemple inventé : essaie tout, rien ne sera écrit.')) : ''}${V.cut ? UI().notice('warn', T('La réponse est coupée : la fin manque. Demande-lui de continuer, puis colle la suite avec le début.')) : ''}${leftHtml()}`; return;
        }
        o.innerHTML = `<h2>1 · ${esc(T('Le faire entrer'))}</h2><p>${esc(ia ? T('Ça marche avec toutes les IA et avec ton abonnement actuel, sans clé. Tu copies une consigne, l’IA répond avec une liste bien rangée, tu colles sa réponse.') : T('Colle son message tel quel : un mail, une lettre, une discussion, un tableau. L’app repère les phrases qui ont une date, un nom ou un lien, et tu vérifies chaque ligne.'))}</p>
            <div class="trv-two"><div><ol class="trv-steps">${ia ? `${S.id.sait ? `<li><div>${H('{b} : donne-lui ce que tu sais déjà, elle ne le refera pas.', {b: bold('Avant de chercher (facultatif)')})}<div class="trv-line"><button type="button" class="button small secondary" data-trv-sait>🔁 ${esc(T('Préparer le résumé…'))}</button></div></div></li>` : ''}
                <li><div>${H('{b} et colle-la à la fin de ta conversation.', {b: bold('Copie la consigne')})}<div class="trv-line"><button type="button" class="button small" data-trv-cons>📋 ${esc(T('Copier la consigne'))}</button><span role="status" data-trv-cons-t></span></div><details class="trv-see"><summary>${esc(T('Voir la consigne'))}</summary><textarea class="trv-code" rows="14" readonly aria-label="${esc(T('La consigne à donner à l’IA'))}">${esc(X.consigne(S))}</textarea></details></div></li>
                <li><div>${H('{b} et colle-la dans la case. Tu peux aussi y glisser le fichier qu’elle t’a préparé.', {b: bold('Copie sa réponse')})}</div></li>` : `<li><div>${H('{b} et colle-le dans la case. Tu peux aussi y glisser un fichier : texte, Word, tableau.', {b: bold('Copie son message')})}</div></li>`}
                <li><div>${H(ia ? '{b}, celles que tu lui avais montrées : l’app met chacune avec le bon fait.' : '{b}, celles qu’on t’a envoyées : l’app met chacune avec le bon fait. Un dossier zippé marche aussi.', {b: bold('Ajoute tes images')})}</div></li></ol>
                ${ia ? `<p class="trv-note">${esc(T('Tu as oublié la consigne ? Colle la conversation telle quelle : l’app repère les phrases qui ont une date. C’est moins précis, chaque ligne est à relire.'))}</p>` : ''}</div>
            <div><label class="trv-lab" for="trv-text">${esc(ia ? T('Colle ici la réponse, ou toute la conversation') : T('Colle ici son message'))}</label><textarea class="trv-code" id="trv-text" data-trv-text rows="13" spellcheck="false">${esc(V.text.slice(0, 400000))}</textarea>
                <div class="trv-line"><button type="button" class="button" data-trv-go>${esc(T('Lire'))}</button><label class="button secondary trv-file">⤒ ${esc(T('Un fichier…'))}<input type="file" class="sr-only" data-trv-file multiple accept=".json,.txt,.md,.csv,.tsv,.docx,.odt,.rtf,.html,.eml,.zip,image/*"></label><button type="button" class="button small secondary" data-trv-ex>${esc(T('Voir un exemple'))}</button>${V.L.length ? `<button type="button" class="button small secondary" data-trv-shut>${esc(T('Revenir aux lignes'))}</button>` : ''}</div>
                <p class="trv-read" role="status" data-trv-read></p><small class="trv-hint">${esc(T('Lire et vérifier se font sur ton ordinateur, sans Internet.'))}</small></div></div>`;
        const ta = o.querySelector('[data-trv-text]'); ta.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); ta.classList.add('is-over'); } }); ta.addEventListener('dragleave', () => ta.classList.remove('is-over'));
        ta.addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])]; if (!f.length) return; e.preventDefault(); e.stopPropagation(); ta.classList.remove('is-over'); files(f); });
        ta.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); files(f); } });
    }
    const leftHtml = () => { const L = V.left.filter(x => !x.done); return L.length ? `<details class="trv-left"><summary>${esc(L.length > 1 ? T('{n} phrases ne sont pas dans les lignes : les regarder', {n: L.length}) : T('1 phrase n’est pas dans les lignes : la regarder'))}</summary><ul>${V.left.map((x, i) => (x.done ? '' : `<li><span>${esc(x.text.slice(0, 400))}</span>${x.why === 'moi' ? ` <small>${esc(T('(écrit par toi)'))}</small>` : ''} <button type="button" class="button small secondary" data-trv-take="${i}">＋ ${esc(T('En faire une ligne'))}</button></li>`)).slice(0, 200).join('')}</ul></details>` : ''; };

    /* ═════════ 2 · vérifier ═════════ */
    const FIL = [['tout', 'Tout'], ['n', 'Nouveau'], ['c', 'Pas pareil'], ['d', 'Déjà là'], ['s', 'Sans preuve'], ['r', 'Rien trouvé'], ['p', 'Pistes et personnes'], ['x', 'Se contredisent'], ['y', 'Dit par les deux']];
    const inF = (t, f) => f === 'tout' || (f === 'x' ? t.avis === 'contredit' : f === 'y' ? t.avis === 'deux' : X.state(t)[0] === f);
    function paintCheck() {
        const o = $('[data-trv-check]'); if (!o) return; o.hidden = !V.L.length; if (!V.L.length) { o.innerHTML = ''; return; }
        const n = V.L.filter(t => t.source.adresse && !t.fait).length, weak = live().filter(([t]) => !t.fait && t.k === 'fait' && !t.dest && !t.vu && t.cmp?.s !== 'pareil').length, folk = V.who !== 'ia' && weak > 0;
        o.innerHTML = `<h2>2 · ${esc(T('Vérifier, ligne par ligne'))}</h2><p>${esc(T('Rien n’est écrit tant que tu n’as pas cliqué « Ajouter ». Une ligne sans preuve n’est jamais cochée d’avance.'))}</p>
            ${V.person || V.demo ? '' : UI().notice('warn', T('Choisis d’abord de qui ça parle, tout en haut : l’app compare alors chaque ligne avec sa fiche.'))}
            ${folk ? `<div class="trv-ask"><b>${esc(weak > 1 ? T('{n} lignes arrivent sans dire d’où elles viennent.', {n: weak}) : T('1 ligne arrive sans dire d’où elle vient.'))}</b><small>${esc(T('Au départ, elles vont dans les pistes. Si tu fais confiance à ce message, il devient leur source.'))}</small><button type="button" class="button small secondary" data-trv-trust>${esc(T('Les mettre sur la fiche, avec « {source} » comme source', {source: T(V.who === 'moi' ? 'Mes recherches' : 'Message de {nom}', {nom: whoName()})}))}</button></div>` : ''}
            <div class="trv-line" role="group" aria-label="${esc(T('Montrer'))}" data-trv-fil></div>
            <div class="trv-line"><button type="button" class="button small secondary" data-trv-all="src">✓ ${esc(T('Tout ce qui a une source'))}</button><button type="button" class="button small secondary" data-trv-all="0">${esc(T('Tout décocher'))}</button><button type="button" class="button small secondary" data-trv-fold>${esc(V.open.size ? T('Tout replier') : T('Tout déplier'))}</button>${S.id.liens && n ? `<button type="button" class="button small secondary" data-trv-links title="${esc(T('Un clic, et l’app dit quels liens s’ouvrent. Demande Internet.'))}">🔗 ${esc(T('Vérifier les liens ({n})', {n}))}</button>` : ''}<button type="button" class="button small secondary" data-trv-row>＋ ${esc(T('Une ligne à la main'))}</button></div>
            <div class="trv-two is-l"><div data-trv-list></div><div class="trv-stick"><h3>${esc(T('Ce que ça donne'))}</h3><div class="trv-sheet" data-trv-sheet></div><div class="trv-line" data-trv-end></div></div></div>`;
        paintFilters(); paintList(); paintSheet();
    }
    function paintFilters() { const o = $('[data-trv-fil]'); if (!o) return; const L = live(), n = k => L.filter(([t]) => inF(t, k)).length; o.innerHTML = FIL.filter(([k]) => k === 'tout' || n(k)).map(([k, l]) => `<button type="button" class="trv-tab" data-trv-f="${k}" aria-pressed="${V.f === k}">${esc(T(l))} · ${n(k)}</button>`).join(''); }
    function paintList() {
        const o = $('[data-trv-list]'); if (!o) return; const L = live().filter(([t]) => inF(t, V.f)), act = document.activeElement, key = o.contains(act) ? [...act.attributes].find(a => a.name.startsWith('data-r')) : null, at = key ? `[${key.name}="${CSS.escape(key.value)}"]${act.value !== undefined && act.type === 'radio' ? `[value="${CSS.escape(act.value)}"]` : ''}` : '';
        o.innerHTML = L.length ? L.slice(0, V.more).map(([t, i]) => rowHtml(t, i)).join('') + (L.length > V.more ? `<button type="button" class="button small secondary" data-trv-more>${esc(T('Voir les {n} suivantes', {n: L.length - V.more}))}</button>` : '') : A().empty(T('Aucune ligne ici')); if (at) o.querySelector(at)?.focus();
    }
    const elle = g => (g === 'female' ? 1 : g === 'male' ? 0 : 2);
    /** « C'est lui : le relier comme frère » */
    const itIs = (t, r) => { const l = t.lien || T('proche'), g = X.relOf(t.lien)?.gender || ''; return t.type === 'personne' ? T(['C’est lui : le relier comme {lien}', 'C’est elle : la relier comme {lien}', 'C’est cette personne : la relier comme {lien}'][elle(g)], {lien: l}) : T(['C’est lui', 'C’est elle', 'C’est cette personne'][elle(g)]); };
    function sideHtml(t, i) {
        const s = sideOf(t); if (!s || ['piste', 'rien', 'note', 'panier', 'enq'].includes(X.destOf(t, S))) return ''; const g = t.gens || {}, rad = (v, l, on) => `<label><input type="radio" name="trv-g${i}" data-rg="${i}" value="${v}"${on ? ' checked' : ''}>${esc(l)}</label>`, tw = twin(t, i);
        if (s.role === 'conjoint' && s.lien) return ''; const R = t.ress || [], known = s.role === 'autre' && s.lien ? [s.lien] : [], L = [...known, ...R.filter(r => r.id !== known[0]?.id)], mine = g.how === 'fiche' && !L.some(r => r.id === g.id) ? [{id: g.id, name: g.name || T('la fiche choisie'), years: ''}] : [];
        const head = s.role === 'autre' ? T('Ce fait parle de {nom}{lien}.', {nom: s.name, lien: t.lien ? ', ' + t.lien : ''}) : L.length ? T('Dans ta base :') : s.role === 'conjoint' ? T('Marié·e avec {nom}.', {nom: s.name}) : T('Aucune fiche ne porte ce nom.');
        const par = (V.known?.links || []).filter(x => x.role === 'parent').map(x => x.name), bro = t.type === 'personne' && X.relationOf(t) === 'fratrie' ? `<small>${esc(par.length ? T('Un frère, une sœur : enfant des mêmes parents ({parents}).', {parents: par.join(', ')}) : T('Ses parents ne sont pas connus : le lien est écrit, sans famille.'))}</small>` : '';
        const non = g.how === undefined && !(R.length && !(tw >= 0 && s.role !== 'personne')) && !known.length;
        return `<div class="trv-ask is-p" role="radiogroup" aria-label="${esc(s.name)}"><b>${esc(head)}</b>${tw >= 0 ? rad('creer', T('La même fiche que la ligne « {nom} »', {nom: V.L[tw].qui}), g.how === 'creer' || non) : ''}
            ${[...L, ...mine].map((r, j) => rad('f' + r.id, `${r.name}${r.years ? ', ' + r.years : ''} — ${itIs(t, r)}`, g.how === 'fiche' ? g.id === r.id : g.how === undefined && known.length && j === 0)).join('')}
            ${tw >= 0 ? '' : rad('creer', L.length ? T('Quelqu’un d’autre : créer une fiche') : T('Créer sa fiche'), g.how === 'creer' || non)}${s.role === 'conjoint' ? rad('sans', T('Écrire le mariage, sans fiche pour cette personne'), g.how === 'sans') : ''}${s.role === 'autre' && V.person ? rad('main', T('Non, ce fait est bien celui de {nom}', {nom: V.person.name}), g.how === 'main') : ''}
            ${V.demo ? '' : `<button type="button" class="trv-lk" data-rp="${i}">${esc(T('Choisir une autre fiche…'))}</button>`}${bro}${need(t, i) && t.on ? `<span class="trv-warn">⚠ ${esc(need(t, i))}</span>` : ''}</div>`;
    }
    function gapHtml(t, i) {
        if (t.fait || !['ecart', 'plus'].includes(t.cmp?.s) || !['fiche', 'deux'].includes(X.destOf(t, S)) || (sideOf(t)?.role === 'autre' && t.gens?.how === 'creer')) return ''; const c = t.choix || X.choice(t, S), rad = (v, l) => `<label><input type="radio" name="trv-c${i}" data-rc="${i}" value="${v}"${c === v ? ' checked' : ''}>${esc(l)}</label>`;
        if (t.cmp.champ === 'parent') return `<div class="trv-ask"><b>${esc(T('Ta fiche dit : {x}', {x: `${t.cmp.dit} (${t.cmp.lien.rel})`}))}</b>${rad('mine', T('Garder ma fiche, écrire l’autre nom en note'))}${rad('lui', T('C’est la même personne, écrite autrement'))}</div>`;
        if (t.cmp.s === 'plus') return `<div class="trv-ask is-p"><b>${esc(T('Ta fiche dit : {x}', {x: t.cmp.dit}))}</b><small>${esc(T('Cette ligne est plus précise. Coche-la pour compléter ta fiche.'))}</small>${rad('new', T('Compléter ma fiche'))}${rad('mine', T('Garder ma fiche, noter l’autre'))}</div>`;
        const lieu = t.cmp.champ === 'lieu'; return `<div class="trv-ask"><b>${esc(T('Ta fiche dit : {x}', {x: t.cmp.dit}))}</b>${rad('mine', lieu ? T('Garder mon lieu, noter l’autre') : T('Garder ma date, noter l’autre'))}${rad('both', T('Garder les deux, avec leurs sources'))}${rad('new', T('Prendre celle-ci'))}</div>`;
    }
    const canTake = u => /^https?:\/\/(?:gallica\.bnf\.fr\/|(?:[a-z]+\.)?(?:commons\.)?(?:wikimedia|wikipedia)\.org\/)/i.test(u) && /ark:\/|\/wiki\/[^/]+:.+\.(?:jpe?g|png|gif|tiff?|webp)|upload\.wikimedia\.org\/.+\.(?:jpe?g|png|gif|webp)/i.test(u);
    /** ce qui est à vérifier sur une ligne ; la phrase parle de quelqu'un d'autre et la question n'est pas posée dessous (une piste, une note) : on dit de qui */
    function warns(t, dest) {
        if (t.fait) return []; const s = sideOf(t), L = t.doute || []; if (s?.role !== 'autre' || s.lien || t.gens || !['piste', 'rien', 'note', 'panier', 'enq'].includes(dest) || X.otherThan(t, V.known)) return L;
        const no = T('Son nom de famille n’est pas écrit : ajoute-le avec « ✎ Corriger », ou choisis sa fiche.'); return [T('Cette phrase parle de {nom} : vérifie à qui va cette ligne.', {nom: s.name}), ...L.filter(x => x !== no)];
    }
    function rowHtml(t, i) {
        const [c, w] = X.state(t), src = srcLine(t.source), P = picsOf(i), v = X.VU[t.vu || ''], ed = V.edit === i, more = t.k === 'fait' && (t.citation || P.length || src || t.source.adresse || t.reste || t.brut), o = V.open.has(i), title = t.k === 'rien' ? [t.ou, t.texte].filter(Boolean).join(' : ') : t.texte || named(t), dest = X.destOf(t, S), weak = X.weak(t) && !t.dest;
        return `<article class="trv-row${t.on || t.fait ? '' : ' is-off'}${t.fait ? ' is-in' : ''}" data-row="${i}"><label class="trv-ck"><span class="sr-only">${esc(T('Garder : {x}', {x: title}))}</span><input type="checkbox" data-ron="${i}"${t.on ? ' checked' : ''}${X.locked(t) ? ' disabled' : ''}></label><div class="trv-b"><div class="trv-h"><b>${icon(t)} ${esc(title)}</b><span class="trv-st is-${c}">${esc(w)}</span>${t.avis ? `<span class="trv-st is-${t.avis === 'deux' ? 'd' : t.avis === 'contredit' ? 'c' : 's'}">${esc(t.avis === 'deux' ? T('dit par les deux') : t.avis === 'contredit' ? T('elles se contredisent') : T('dit seulement par {nom}', {nom: t.par || ''}))}</span>` : ''}</div>
            <div class="trv-m"><span class="trv-d">${esc([t.date, t.lieu, t.k === 'piste' ? t.ou : ''].filter(Boolean).join(' · ') || named(t))}${t.k !== 'fait' ? '' : `<br>${v[0]} ${esc(T(v[1]))}${t.source.page ? ', ' + esc(t.source.page) : ''}`}${t.lk ? `<br>${t.lk.ok ? '🔗 ' + esc(T('le lien s’ouvre')) : t.lk.doubtful ? '🔗 ' + esc(T('le site refuse d’être vérifié : ouvre le lien toi-même')) : `<span class="trv-warn">⚠ ${esc(T('ce lien ne s’ouvre pas : adresse fausse ou page disparue'))}</span>`}` : ''}</span>${more ? `<button type="button" class="trv-tab" data-rv="${i}" aria-expanded="${o}">${esc(T('Relire'))} ${o ? '▾' : '▸'}</button>` : ''}${X.locked(t) ? '' : `<button type="button" class="trv-tab" data-re="${i}" aria-expanded="${ed}">${ed ? '✓ ' + esc(T('Fini')) : '✎ ' + esc(T('Corriger'))}</button>`}${t.fait && t.ouvre && ['person', 'investigation'].includes(t.ouvre.kind) ? `<button type="button" class="trv-tab" data-rop="${i}">${esc(T('Ouvrir'))} ▸</button>` : ''}</div>
            ${t.fait && t.dit ? `<div class="trv-d">${t.deja ? '✓ ' + esc(T('Déjà dans l’app, rien écrit en double')) : '✓ ' + esc(t.dit)}</div>` : ''}${t.refus ? `<div class="trv-warn">⚠ ${esc(T('Pas rangée : {pourquoi}', {pourquoi: t.refus}))}</div>` : ''}${ed ? editHtml(t, i) : ''}
            ${more && o ? `${t.citation ? `<blockquote class="trv-q">« ${esc(t.citation)} »</blockquote>` : t.brut && t.brut !== t.texte ? `<blockquote class="trv-q">« ${esc(t.brut)} »</blockquote>` : ''}<div class="trv-th">${P.map(p => `<img src="${esc(p.url)}" alt="${esc(p.name)}" data-rz="${esc(p.sha || p.name)}">`).join('')}<span class="trv-d">${esc(src)}${t.reste ? `<br>${esc(T('Aussi écrit : {x}', {x: t.reste}))}` : ''}${t.source.adresse ? `<br><a href="${esc(t.source.adresse)}" target="_blank" rel="noopener noreferrer">${esc(T('Ouvrir'))} ↗</a> <small>${esc(hostOf(t.source.adresse))}</small>` : ''}${t.lk && !t.lk.ok && /^https?:/.test(t.lk.archive_url || '') ? ` · <a href="${esc(t.lk.archive_url)}" target="_blank" rel="noopener noreferrer">${esc(T('Une copie ancienne'))} ↗</a>` : ''}</span></div>` : ''}
            ${warns(t, dest).map(x => `<div class="trv-warn">⚠ ${esc(x)}</div>`).join('')}${t.autre ? `<div class="trv-d">⚖️ ${esc(t.autre)}</div>` : ''}
            ${t.k === 'fait' && t.image && !P.length && t.vu === 'image' && !t.fait ? `<div class="trv-d">🖼 ${esc(T('Il manque l’image « {nom} » : dépose-la plus bas.', {nom: t.image}))}</div>` : ''}${t.k === 'fait' && !t.fait && !P.length && canTake(t.source.adresse) && !V.demo ? `<button type="button" class="trv-lk" data-rt="${i}">⤓ ${esc(T('Prendre l’image sur le site'))}</button>` : ''}
            ${!t.fait && t.k === 'fait' && weak && t.cmp?.s !== 'pareil' ? `<div class="trv-d">${esc(T('Sans preuve : ira dans les pistes, pas sur la fiche.'))} <button type="button" class="trv-lk" data-rf="${i}">${esc(T('Sur la fiche quand même'))}</button></div>` : ''}${X.maybeAlive(t) && !t.fait ? `<div class="trv-d">🔒 ${esc(T('Peut-être vivante : ni invité, ni export ne la verra.'))}</div>` : ''}
            ${gapHtml(t, i)}${sideHtml(t, i)}${dest !== S.ou && t.dest && !t.fait && !ed ? `<div class="trv-d">${esc(T('Ira dans : {x}', {x: T(DEST[dest])}))}</div>` : ''}</div></article>`;
    }
    function editHtml(t, i) {
        const inp = (k, l, v, w = '') => `<label class="${w}">${esc(T(l))}<input type="text" data-rx="${k}" data-rxi="${i}" value="${esc(v)}" maxlength="${k === 'texte' ? 4000 : 400}"></label>`, fact = t.k === 'fait', opt = (L, cur) => L.map(([k, l]) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
        return `<div class="trv-ed"><label class="is-w">${esc(T('Ce qui sera écrit'))}<textarea rows="2" data-rx="texte" data-rxi="${i}" maxlength="8000">${esc(t.texte)}</textarea></label>${fact ? `${inp('date', 'Date', t.date)}${inp('lieu', 'Lieu', t.lieu)}<label>${esc(T('Sorte'))}<select data-rx="type" data-rxi="${i}">${opt(Object.entries(X.TYPES).map(([k, [a, b]]) => [k, `${a} ${T(b)}`]), t.type)}</select></label>${['personne', 'mariage'].includes(t.type) || t.qui ? inp('qui', t.type === 'mariage' ? 'Avec qui' : 'Qui', t.qui) : ''}${t.type === 'personne' ? inp('lien', 'Lien (frère, mère, témoin…)', t.lien) : ''}<label>${esc(T('D’où ça vient'))}<select data-rx="vu" data-rxi="${i}">${opt(Object.entries(X.VU).map(([k, [a, b]]) => [k, `${a} ${T(b)}`]), t.vu)}</select></label>${inp('source.titre', 'Titre de la source', t.source.titre, 'is-w')}${inp('source.cote', 'Cote', t.source.cote)}${inp('source.page', 'Page, vue, acte', t.source.page)}${inp('source.adresse', 'Adresse du lien', t.source.adresse, 'is-w')}` : inp('ou', 'Où', t.ou, 'is-w')}
            <label class="is-w">${esc(T('Ira dans'))}<select data-rx="dest" data-rxi="${i}">${opt((fact ? ['fiche', 'enq', 'deux', 'note', 'piste', 'panier'] : t.k === 'rien' ? ['rien', 'note', 'panier'] : ['piste', 'note', 'panier']).map(k => [k, T(DEST[k])]), X.destOf(t, S))}</select></label>${fact ? `<label class="trv-cb is-w"><input type="checkbox" data-rx="vivant" data-rxi="${i}"${X.maybeAlive(t) ? ' checked' : ''}>${esc(T('Cette personne est peut-être en vie'))}</label>` : ''}
            ${fact && !V.demo ? `<div class="is-w trv-line"><button type="button" class="button small secondary" data-rw="${i}">👤 ${esc(t.pid ? T('Sur la fiche de {nom}', {nom: V.knowns.get(t.pid)?.name || T('la fiche choisie')}) : T('Sur la fiche de quelqu’un d’autre…'))}</button>${t.pid ? `<button type="button" class="trv-lk" data-rw0="${i}">${esc(T('Non, celle de {nom}', {nom: V.person?.name || T('la personne choisie en haut')}))}</button>` : ''}<button type="button" class="trv-lk" data-rk="${i}">🗑 ${esc(T('Enlever cette ligne'))}</button></div>` : ''}</div>`;
    }

    /* ═════════ « Ce que ça donne » ═════════ */
    const ink = h => { const n = parseInt(h.slice(1), 16), f = v => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) > .3 ? '#111' : '#fff'; };
    function markEl(el, who, text = '') { el.className = 'trv-mk'; el.style.setProperty('--trv-mk', S.mkc); el.style.setProperty('--trv-mki', ink(S.mkc)); const m = text || X.markText(S, who); el.textContent = window.LCNDA_I18N?.translateText?.(m) ?? m; return el; }
    function paintSheet() {
        const o = $('[data-trv-sheet]'); if (!o) return; const on = checkedRows().map(([t]) => t), mk = S.mkv && V.who !== 'moi' ? '<span data-mk></span>' : '', to = t => X.destOf(t, S), file = t => ['fiche', 'deux'].includes(to(t)), key = d => { const x = X.dateOf(d); return x ? x.y * 10000 + (x.m || 0) * 100 + (x.d || 0) : 99999999; };
        const other = t => sideOf(t)?.role === 'autre' && t.gens?.how !== 'main', R = (V.known?.events || []).map(e => ({d: e.date, t: [e.label, e.with ? T('avec {nom}', {nom: e.with}) : '', e.place].filter(Boolean).join(', '), o: key(e.date), id: e.id}));
        on.filter(t => t.k === 'fait' && file(t) && !['image', 'personne', 'note', 'transcription', 'lieu'].includes(t.type) && !other(t) && !t.pid).forEach(t => {
            const c = t.choix || X.choice(t, S), b = t.cmp?.ev ? R.find(r => r.id === t.cmp.ev.id) : null; if (b && c === 'mine') { b.note = T('Autre version notée : {x}', {x: [t.date, t.lieu].filter(Boolean).join(', ')}); return; } if (b && c === 'new') R.splice(R.indexOf(b), 1);
            R.push({d: t.date, t: [`${named(t)}${X.extraText(t) ? ' : ' + t.texte : ''}`, t.type === 'mariage' && t.qui && !X.extraText(t) ? T('avec {nom}', {nom: t.qui}) : '', t.lieu && !X.flat(t.texte).includes(X.flat(t.lieu)) ? t.lieu : ''].filter(Boolean).join(', '), o: key(t.date), nv: 1, s: srcLine(t.source), i: picsOf(V.L.indexOf(t)).length});
        });
        R.sort((a, b) => a.o - b.o); const li = (h, L, f) => (L.length ? `<h4>${esc(T(h))}</h4>${L.map(f).join('')}` : ''), one = (d, t) => `<div class="trv-ev is-nv"><b>${esc(d)}</b><span>${esc(t)}</span></div>`, fact = on.filter(t => t.k === 'fait');
        const gens = fact.filter(t => t.type === 'personne' && file(t)), side = t => t.gens?.how === 'fiche' ? T('fiche reliée') : t.cmp?.champ === 'parent' ? T('en note') : T('nouvelle fiche');
        o.innerHTML = `<div class="trv-id"><i aria-hidden="true">👤</i><div><b>${esc(V.person?.name || T('La personne à choisir'))}</b><small>${esc(V.person?.years || '')}</small></div></div>${li('Sa vie', R, r => `<div class="trv-ev${r.nv ? ' is-nv' : ''}"><b>${esc(r.d || '—')}</b><span>${esc(r.t)}${r.nv ? ' ' + mk : ''}${r.nv && r.s ? `<small>${r.i ? '🖼 ' : ''}${esc(r.s)}</small>` : ''}${r.note ? `<small>${esc(r.note)}</small>` : ''}</span></div>`)}
            ${li('Sa famille', gens, t => one(t.lien || T('lien'), `${t.qui || t.texte}, ${side(t)}`))}${li('D’autres personnes', fact.filter(t => (other(t) || t.pid) && file(t) && t.type !== 'personne'), t => one(sideOf(t)?.name || V.knowns.get(t.pid)?.name || '', [named(t), t.date].filter(Boolean).join(', ')))}${li('Images', fact.filter(t => t.type === 'image' && to(t) !== 'piste'), t => one(t.date || '🖼', t.texte + (picsOf(V.L.indexOf(t)).length ? '' : ', ' + T('le lien seulement'))))}
            ${li('En note', fact.filter(t => to(t) === 'note' || (file(t) && ['note', 'transcription', 'lieu'].includes(t.type))), t => one(t.date || '📝', t.texte.slice(0, 160)))}${li('Dans l’enquête', fact.filter(wantInv), t => one(t.date || icon(t), t.texte.slice(0, 160)))}${li('Dans le panier', on.filter(t => to(t) === 'panier'), t => one('🧺', t.texte.slice(0, 160)))}${li('Pistes à suivre', on.filter(t => to(t) === 'piste'), t => one(t.k === 'piste' ? '🧭' : '💭', [t.texte.slice(0, 200), t.ou].filter(Boolean).join(' : ')))}${li('Recherches sans résultat', on.filter(t => to(t) === 'rien'), t => one('🚫', [t.ou, t.texte].filter(Boolean).join(' : ')))}
            ${!on.length && !R.length ? A().empty(T('Aucune ligne cochée')) : ''}${S.cv === 'non' || !on.length ? '' : `<p class="trv-hint">${esc(S.cv === 'tout' ? T('🔒 Le texte entier est gardé avec l’arrivage, jamais publié.') : T('Pour chaque ligne, la phrase d’origine est gardée.'))}</p>`}`;
        o.querySelectorAll('[data-mk]').forEach(e => markEl(e, V.who));
        const why = stop(), n = on.length, e = $('[data-trv-end]'), D = ext.dossiersPersonnes, mint = gens.some(t => side(t) === T('nouvelle fiche')), done = V.done;
        e.innerHTML = `${done ? `<div class="trv-done" role="status"><b>✓ ${esc(done.n ? T('{n} dans l’app.', {n: pl(done.n, 'ligne rangée', 'lignes rangées')}) : T('Tout était déjà dans l’app.'))}</b>${done.bad ? `<span class="trv-warn">⚠ ${esc(T('{n} : regarde la raison sous chaque ligne.', {n: pl(done.bad, 'ligne refusée', 'lignes refusées')}))}</span>` : ''}${done.left ? `<span>${esc(T('Le reste t’attend dans « 📬 À vérifier ».'))}</span>` : ''}<span class="trv-line">${V.person?.id ? `<button type="button" class="button small secondary" data-trv-open>${esc(T('Ouvrir sa fiche'))} ▸</button>` : ''}<button type="button" class="button small secondary" data-trv-back>↶ ${esc(T('Tout reprendre'))}</button><button type="button" class="button small secondary" data-trv-clear>＋ ${esc(T('Autre chose'))}</button></span></div>` : ''}
            ${D?.choose && mint && !V.demo ? `<button type="button" class="trv-lk" data-trv-dos>📁 ${esc(V.folders.length ? T('Nouvelles fiches dans : {x}', {x: V.folders.map(f => f.name).join(', ')}) : T('Mettre les nouvelles fiches dans un dossier de personnes…'))}</button>` : ''}
            ${done && !n ? '' : `<button type="button" class="button" data-trv-add${why && !/choix/.test(why) && (V.demo || !n) ? ' disabled' : ''}>${esc(why || T('＋ Ajouter {n}', {n: pl(n, 'ligne cochée', 'lignes cochées')}))}</button>`}${V.demo || !busy() ? '' : `<button type="button" class="button small secondary" data-trv-park title="${esc(T('Rien n’est écrit sur la fiche : les lignes t’attendent dans « 📬 À vérifier ».'))}">⏸ ${esc(T('Garder pour plus tard'))}</button>`}
            ${done ? '' : `<small class="trv-hint">${esc(T('Après, « ↶ Annuler » enlève tout d’un coup, images comprises.'))}</small>`}`;
    }

    /* ═════════ 3 · les images ═════════ */
    function paintPics() {
        const o = $('[data-trv-pics]'); if (!o) return; o.hidden = !V.L.length || V.demo; if (o.hidden) { o.innerHTML = ''; return; } const opt = V.L.map((t, i) => (t.k === 'fait' && !t.fait ? `<option value="${i}">${esc(`${named(t)} : ${t.texte.slice(0, 60)}`)}</option>` : '')).join('');
        o.innerHTML = `<h2>3 · ${esc(T('Les images'))}</h2><p>${esc(T('Dépose toutes les images d’un coup. L’app les reconnaît à leur nom, ou au numéro de page écrit dans la source. Sinon, tu choisis dans la liste.'))}</p><div data-trv-drop></div>
            <div class="trv-pics">${V.pics.map((p, k) => { const n = p.rows.filter(i => V.L[i]); return `<div class="trv-pic"><img src="${esc(p.url)}" alt="" data-rz="${esc(p.sha || p.name)}"><div><b>${esc(p.name)}</b><small>${n.length ? '✓ ' + esc(T('Va avec {n}', {n: pl(n.length, 'fait', 'faits')})) : esc(T('Pas reconnue : elle n’entrera pas toute seule'))}${p.dup ? `<br>${esc(T('Déjà dans tes documents : elle ne sera pas mise deux fois.'))}` : ''}</small><select data-pw="${k}" aria-label="${esc(T('Va avec quel fait ?'))}"><option value="">${esc(n.length ? T('Changer…') : T('Choisir le fait…'))}</option>${opt}<option value="new">${esc(T('＋ Une ligne pour cette image'))}</option></select>
                ${p.dup ? '' : `<label>${esc(T('Légende'))}<input type="text" maxlength="200" data-pl="${k}" value="${esc(p.legend)}" placeholder="${esc(T('Ce qu’on y voit'))}"></label><label>${esc(T('Droits'))}<input type="text" maxlength="200" data-pc="${k}" value="${esc(p.credit)}" placeholder="${esc(T('À qui elle est, si tu le sais'))}"></label>`}<button type="button" class="trv-lk" data-px="${k}">✕ ${esc(T('Retirer'))}</button></div></div>`; }).join('')}</div>
            <div class="trv-two"><div><h3>${esc(T('Une image que tu as'))}</h3><ul><li>${esc(T('Rangée dans tes documents, avec la source et la page.'))}</li><li>${esc(T('L’original reste entier ; tu peux recadrer la ligne utile plus tard, depuis l’image.'))}</li><li>${esc(T('Déjà dans ta base ? L’app le voit et ne la met pas deux fois.'))}</li></ul></div>
            <div><h3>${esc(T('Une image vue sur un site'))}</h3><ul><li>${esc(T('Seul le lien arrive, avec « Ouvrir ↗ ».'))}</li><li>${esc(T('Sur Gallica et Wikimedia Commons, « ⤓ Prendre l’image » la télécharge, sur ton clic.'))}</li><li>${esc(T('Sinon, tu l’enregistres toi-même et tu la déposes ici.'))}</li></ul></div></div>`;
        const z = UI().dropZone?.({accept: 'image/*,.zip', multiple: true, text: T('🖼 Glisse ici tes images, ou un dossier zippé'), hint: T('Rien n’est rangé avant « Ajouter ».'), onFiles: f => files(f)}); if (z) $('[data-trv-drop]').append(z);
    }

    /* ═════════ l'écran ═════════ */
    const VIEWS = [['new', '＋', 'Nouveau'], ['wait', '📬', 'À vérifier'], ['log', '🗂', 'Ce qui est arrivé'], ['auto', '🔗', 'Sans rien copier'], ['set', '⚙️', 'Réglages']];
    function paintBar() { const o = $('[data-trv-bar]'); if (o) o.innerHTML = VIEWS.filter(([k]) => k !== 'log' || S.id.apporte || count.lots).map(([k, i, l]) => `<button type="button" class="trv-tab" data-trv-view="${k}" aria-pressed="${view === k}">${i} ${esc(T(l))}${k === 'wait' && count.pending ? ` <b class="trv-n">${count.pending}</b>` : k === 'log' && count.todo && S.id.apporte ? ` <b class="trv-n">${count.todo}</b>` : ''}</button>`).join(''); }
    function paintNew() { const b = $('[data-trv-body]'); if (!b || view !== 'new') return; if (!b.querySelector('[data-trv-ctx]')) b.innerHTML = '<section class="trv-card trv-ctx" data-trv-ctx></section><section class="trv-card" data-trv-in></section><section class="trv-card" data-trv-check hidden></section><section class="trv-card" data-trv-pics hidden></section>'; paintCtx(); paintIn(); paintCheck(); paintPics(); }
    async function state() { try { const r = await get('trv_state'); count = {pending: r.pending, todo: r.todo, lots: r.lots.length, list: r.lots}; paintBar(); } catch (_) { /* compteurs absents */ } return count; }
    function go(k) { view = k; const b = $('[data-trv-body]'); if (!b) return; b.innerHTML = ''; paintBar(); if (k === 'new') paintNew(); else M.views[k]?.(b); }
    const marks = () => M.refreshMarks?.();
    async function render(where, opts = {}, ctx = {}) {
        box = where; tok = ctx; S = readS(); if (RO()) { box.innerHTML = UI().notice('info', T('En consultation, rien ne peut être ajouté : cet écran est fermé.')); return; }
        if (!V.L.length && !V.text) undraft(); box.innerHTML = '<div class="trv"><div class="trv-bar" role="group" data-trv-bar></div><div data-trv-body></div></div>'; box.firstElementChild.setAttribute('aria-label', T('Des trouvailles')); if (!box._trv) { box._trv = 1; bind(box); }
        let inv0 = Number(opts.inv) || 0, invT = '', p = Number(opts.person) || 0; if (inv0) { try { const q = (await get('investigation', {id: inv0})).investigation || {}; invT = q.title || ''; if (!p) p = Number(q.person_id) || 0; } catch (e) { oops(e); inv0 = 0; } if (ctx.stale?.()) return; }
        const want = opts.view || (opts.lot ? 'new' : 'new'); view = want; if (opts.text) { V = blank({text: String(opts.text).slice(0, X.MAX.text)}); }
        if (p && p !== V.person?.id) { if (busy()) { const old = V; V = blank(); A().undoToast?.(T('Tes lignes en cours sont mises de côté.'), {undo: async () => { V = old; go('new'); draft(); }}); } else V = blank({text: V.text}); try { const k = await load(p); V.person = {id: p, name: k.name, years: k.years}; } catch (e) { oops(e); } if (ctx.stale?.()) return; }
        if (opts.who && X.WHO[opts.who]) V.who = opts.who; if (opts.answer && M.answer) { const a = M.answer; M.answer = null; V = blank({person: V.person, knowns: V.knowns, title: a.q}); go('new'); if (read(a.text, {via: 'cle'})) { V.name = a.name; paintCtx(); } state(); invs(); return; } go(want); state(); if (opts.lot) { try { await reopen(Number(opts.lot)); } catch (e) { oops(e); } } else if (V.person?.id) { invs(); if (V.L.length && !V.known) refresh(); } if (inv0) { V.inv = inv0; V.invT = invT; await invs(); }
    }

    /* ═════════ les gestes ═════════ */
    const setRow = () => { const was = V.L.map(t => !!t.tiers); compareAll().catch(() => {}).then(() => { V.L.forEach((t, i) => { if (was[i] && !t.tiers && !t.fait && !t.on) t.on = X.checked(t, S) && !need(t, i); }); paintFilters(); paintList(); paintSheet(); draft(); }); };
    async function links(b) {
        const L = V.L.filter(t => t.source.adresse && !t.fait), u = [...new Set(L.map(t => t.source.adresse))], v = V; b.disabled = true; b.textContent = T('Vérification…');
        try { for (let i = 0; i < u.length; i += 20) { const r = await post('check_links', {urls: u.slice(i, i + 20)}); if (v !== V) return; (r.result?.checked || r.checked || []).forEach(c => L.forEach(t => { if (t.source.adresse === c.url) t.lk = c; })); } const bad = L.filter(t => t.lk && !t.lk.ok && !t.lk.doubtful).length; say(bad ? T('{n} : regarde avant de cocher.', {n: pl(bad, 'lien ne s’ouvre pas', 'liens ne s’ouvrent pas')}) : T('Les liens vérifiés s’ouvrent.'), bad ? 'error' : ''); } catch (e) { oops(e); } paintCheck();
    }
    async function takeImage(i, b) { const t = V.L[i], v = V; b.disabled = true; try { const r = await post('trv_image', {url: t.source.adresse}); if (v !== V) return; const u8 = Uint8Array.from(atob(r.base64), c => c.charCodeAt(0)); await addPics([new File([u8], r.name, {type: r.type})], {row: i, credit: r.credit}); } catch (e) { oops(e); b.disabled = false; } }
    async function resumeDialog() {
        if (!V.person?.id) { const p = await pick(T('Sur qui vas-tu chercher ?')); if (!p) return; await setPerson(p); } let r; try { r = await get('trv_share', {id: V.person.id}); } catch (e) { oops(e); return; }
        const txt = r.ok ? X.resume(r.known) : ''; ext.openDialog({eyebrow: T('🔁 Ce que tu sais déjà'), title: V.person.name, wide: true, submitLabel: r.ok ? T('📋 Copier') : T('Fermer'), body: r.ok ? `<div class="trv-dlg"><p>${esc(T('Relis, enlève ce que tu veux, puis copie : ce texte se colle au début de ta conversation. Il part chez l’IA seulement quand tu le colles.'))}</p><textarea class="trv-code" rows="16" data-trv-res>${esc(txt)}</textarea><p class="trv-hint">${esc(T('Sans personne vivante, sans fiche ni fait confidentiel, et sans tes notes.'))}</p></div>` : UI().notice('warn', r.why === 'private' ? T('Cette fiche est confidentielle : rien n’en sort.') : T('Cette personne est peut-être vivante : rien n’en sort. Si elle est morte, écris son décès sur sa fiche.')),
            onSubmit: async f => { const a = f.querySelector('[data-trv-res]'); if (!a) return true; const ok = await copy(a.value); if (!ok) { a.focus(); a.select(); say(T('Je n’ai pas pu copier : copie le texte à la main.'), 'error'); return false; } say(T('Copié : colle-le au début de ta conversation.')); return true; }});
    }
    async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (_) { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.className = 'sr-only'; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) { /* refusé */ } a.remove(); return ok; } }
    function twoDialog() {
        ext.openDialog({eyebrow: '⚖️', title: T('Comparer avec une autre IA'), wide: true, submitLabel: T('Comparer'), body: `<div class="trv-dlg"><p>${esc(T('Pose la même question à une autre IA, donne-lui la même consigne, et colle sa réponse ici. L’app dit ce qu’elles disent toutes les deux, et ce qu’une seule affirme.'))}</p><label>${esc(T('Son nom'))}<input type="text" name="n" maxlength="60" placeholder="ChatGPT, Mistral, Gemini…"></label><label>${esc(T('Sa réponse'))}<textarea class="trv-code" name="t" rows="12"></textarea></label><p class="trv-hint">${esc(T('Deux IA peuvent se tromper de la même façon : garde un œil sur la source.'))}</p></div>`,
            onSubmit: async f => { const r = X.parse(f.elements.t.value); if (!r.rows.length) { say(T('Rien trouvé dans ce texte.'), 'error'); return false; } const a = V.name || T('la première'), b = f.elements.n.value.trim() || r.ia || T('la deuxième'), old = V, c = X.cross({rows: V.L.map((t, n) => ({...t, cmp: undefined, ress: undefined, doute: undefined, n})).filter(t => !t.fait)}, {rows: r.rows}, a, b), said = o => [o.date, o.lieu, o.texte].filter(Boolean).join(', '); c.rows.forEach(t => { t.autre = t.avis === 'contredit' && t.autre ? T('{nom} : {x}', {nom: t.autre.par, x: said(t.autre)}) : ''; t.par = (t.par || []).join(', '); }); const L = [...old.L.map((t, n) => ({...t, n})).filter(t => t.fait), ...c.rows]; V = blank({...old, L, pics: old.pics.map(p => ({...p, rows: p.rows.map(n => L.findIndex(t => t.n === n)).filter(n => n >= 0)})), name: [a, b].join(', '), text: `${old.text}\n\n${f.elements.t.value}`, edit: -1, open: new Set(), knowns: old.knowns}); match(); await refresh(true); A().undoToast?.(T('{a} en commun, {b} dans une seule, {c}.', {a: String(c.both), b: String(c.one), c: pl(c.against, 'contradiction', 'contradictions')}), {undo: async () => { V = old; paintNew(); draft(); }}); return true; }});
    }
    function zoom(src, alt) { ext.openDialog({eyebrow: T('Image'), title: alt, wide: true, submitLabel: T('Fermer'), body: `<div class="trv-dlg"><img class="trv-zoom" src="${esc(src)}" alt="${esc(alt)}"></div>`, onSubmit: async () => true}); }

    function bind(root) {
        root.addEventListener('click', async e => {
            const b = e.target.closest('button,[data-rz]'); if (!b || !root.contains(b)) return; const d = b.dataset;
            if (d.trvView) return go(d.trvView); if (d.trvQ) { V.who = d.trvQ; paintCtx(); paintIn(); paintCheck(); draft(); $(`[data-trv-q="${V.who}"]`)?.focus(); return; }
            if ('trvWho' in d) { const p = await pick(T('De qui ça parle ?'), [V.guess?.first, V.guess?.last].filter(Boolean).join(' ')); if (p) setPerson(p); return; } if (d.trvIs) { const r = V.guess?.ress?.find(x => x.id === Number(d.trvIs)); if (r) setPerson({id: r.id, name: r.name, years: r.years}); return; } if ('trvNoone' in d) return setPerson(null);
            if ('trvGo' in d) { V.text = $('[data-trv-text]').value; const o = $('[data-trv-read]'); o.className = 'trv-read'; o.textContent = T('Lecture…'); setTimeout(() => read(V.text), 20); return; } if ('trvEx' in d) return read(JSON.stringify(X.EXAMPLE, null, 1), {demo: true}); if ('trvAgain' in d) { V.asked = true; return paintIn(); } if ('trvShut' in d) { V.asked = false; return paintIn(); }
            if ('trvClear' in d) { const old = V, was = busy(); V = blank({person: V.demo ? null : V.person, who: V.who}); draft(); paintNew(); invs(); if (was) A().undoToast?.(T('Les lignes pas rangées sont parties de l’écran.'), {undo: async () => { V = old; paintNew(); draft(); }}); return; }
            if ('trvCons' in d) { const ok = await copy(X.consigne(S)), o = $('[data-trv-cons-t]'); if (!ok) { const x = $('.trv-see'); if (x) { x.open = true; x.querySelector('textarea').select(); } } if (o) o.textContent = ok ? T('Copiée : colle-la dans ta conversation.') : T('Copie-la à la main, juste en dessous.'); return; } if ('trvSait' in d) return resumeDialog(); if ('trvTwo' in d) return twoDialog();
            if (d.trvTake !== undefined) { const x = V.left[+d.trvTake], f = X.factsOf(x.text, {}); V.L.push({...(f[0] || {...X.parse('{"trouvailles":[{"type":"note","texte":"x"}]}').rows[0], texte: x.text}), brut: x.text, on: false}); x.done = 1; V.edit = V.L.length - 1; V.f = 'tout'; V.more = Math.max(V.more, V.L.length); await refresh(); $(`[data-row="${V.edit}"]`)?.scrollIntoView({block: 'center'}); return; }
            if (d.trvF) { V.f = d.trvF; V.edit = -1; V.more = 150; paintFilters(); paintList(); $(`[data-trv-f="${V.f}"]`)?.focus(); return; } if (d.trvAll !== undefined) { V.L.forEach((t, i) => { if (!t.fait) t.on = d.trvAll === 'src' && !X.locked(t) && !t.tiers && !X.maybeAlive(t) && t.cmp?.s !== 'plus' && (t.k !== 'fait' || X.hasSource(t) || !!t.dest) && !need(t, i); }); paintList(); paintSheet(); draft(); return; }
            if ('trvFold' in d) { V.open = new Set(V.open.size ? [] : V.L.keys()); b.textContent = V.open.size ? T('Tout replier') : T('Tout déplier'); return paintList(); } if ('trvLinks' in d) return links(b); if ('trvMore' in d) { V.more += 300; return paintList(); }
            if ('trvRow' in d) { V.L.push({...X.parse('{"trouvailles":[{"type":"autre","texte":"x"}]}').rows[0], texte: '', on: false}); V.edit = V.L.length - 1; V.f = 'tout'; V.more = Math.max(V.more, V.L.length); await refresh(); $(`[data-row="${V.edit}"] textarea`)?.focus(); return; }
            if ('trvTrust' in d) { V.L.forEach((t, i) => { if (!t.fait && t.k === 'fait' && !t.vu && !t.dest && t.cmp?.s !== 'pareil') { t.dest = S.ou; t.on = !t.tiers && !X.maybeAlive(t) && t.cmp?.s !== 'plus' && !need(t, i); } }); paintCheck(); draft(); return; }
            if ('trvAdd' in d) return add(b); if ('trvPark' in d) return park(b); if ('trvBack' in d) { b.disabled = true; try { const r = await back(V.lot); if (!kept(r)) say(T('Tout est repris : rien n’est resté dans l’app.')); } catch (x) { oops(x); b.disabled = false; } return; } if ('trvOpen' in d) return openPerson(V.person.id);
            if ('trvDos' in d) { const D = ext.dossiersPersonnes; const r = await D.choose({title: T('Dans quel dossier de personnes ?'), value: V.folders.map(f => f.id), multiple: true}); if (r) { let tree = []; try { tree = (await D.tree()) || []; } catch (_) { /* noms absents */ } const name = (L, id) => { for (const f of L || []) { if (Number(f.id) === id) return f.name; const n = name(f.children, id); if (n) return n; } return ''; }; V.folders = r.map(id => ({id: Number(id), name: name(Array.isArray(tree) ? tree : tree.folders, Number(id)) || T('un dossier')})); paintSheet(); } return; }
            if (d.rv !== undefined) { const i = +d.rv; if (V.open.has(i)) V.open.delete(i); else V.open.add(i); return paintList(); } if (d.re !== undefined) { const i = +d.re; V.edit = V.edit === i ? -1 : i; paintList(); $(`[data-row="${i}"] .trv-ed textarea`)?.focus(); if (V.edit < 0) setRow(); return; }
            if (d.rf !== undefined) { const t = V.L[+d.rf]; t.dest = S.ou; t.on = !need(t, +d.rf); paintList(); paintSheet(); draft(); return; } if (d.rt !== undefined) return takeImage(+d.rt, b); if (d.rop !== undefined) return openThing(V.L[+d.rop].ouvre);
            if (d.rp !== undefined) { const t = V.L[+d.rp], p = await pick(T('Quelle fiche ?'), sideOf(t)?.name || t.qui); if (p) { t.gens = {how: 'fiche', id: p.id, name: p.name}; t.on = !X.locked(t); setRow(); } return; }
            if (d.rw !== undefined) { const t = V.L[+d.rw], p = await pick(T('Sur la fiche de qui ?')); if (p) { t.pid = p.id === V.person?.id ? 0 : p.id; setRow(); } return; } if (d.rw0 !== undefined) { V.L[+d.rw0].pid = 0; return setRow(); }
            if (d.rk !== undefined) { const i = +d.rk, t = V.L[i], P = V.pics.map(p => p.rows.slice()); V.L.splice(i, 1); V.pics.forEach(p => { p.rows = p.rows.filter(x => x !== i).map(x => (x > i ? x - 1 : x)); }); V.edit = -1; paintNew(); draft(); A().undoToast?.(T('Ligne enlevée.'), {undo: async () => { V.L.splice(i, 0, t); V.pics.forEach((p, k) => { p.rows = P[k] || p.rows; }); paintNew(); draft(); }}); return; }
            if (d.rz !== undefined) { const p = V.pics.find(x => (x.sha || x.name) === d.rz); if (p) zoom(p.url, p.name); return; } if (d.px !== undefined) { const k = +d.px, p = V.pics[k]; V.pics.splice(k, 1); paintNew(); A().undoToast?.(T('Image retirée.'), {undo: async () => { V.pics.splice(k, 0, p); paintNew(); }}); }
        });
        root.addEventListener('change', async e => {
            const t = e.target, d = t.dataset;
            if (d.trvFile !== undefined) { const f = [...t.files]; t.value = ''; if (f.length) files(f); return; }
            if (d.ron !== undefined) { const r = V.L[+d.ron]; r.on = t.checked; t.closest('.trv-row').classList.toggle('is-off', !t.checked); if (need(r, +d.ron)) paintList(); paintSheet(); draft(); return; }
            if (d.rc !== undefined) { const r = V.L[+d.rc]; r.choix = t.value; r.on = true; paintList(); paintSheet(); draft(); return; } if (d.rg !== undefined) { const r = V.L[+d.rg], v = t.value; r.gens = v[0] === 'f' ? {how: 'fiche', id: Number(v.slice(1)), name: r.gens?.name} : {how: v}; r.on = !X.locked(r) && !X.maybeAlive(r); if (sideOf(r)?.role === 'autre') setRow(); else { paintList(); paintSheet(); draft(); } return; }
            if (d.rx) { const r = V.L[+d.rxi], k = d.rx; delete r.avant; delete r.face; if (k === 'vivant') { r.vivant = t.checked; r.mort = !t.checked; } else if (k === 'dest') { r.dest = t.value; } else if (k === 'type') { r.type = t.value; } else if (k === 'vu') r.vu = t.value; else return; V.pics.length && paintPics(); await compareAll().catch(() => {}); paintFilters(); paintList(); paintSheet(); draft(); return; }
            if (d.pw !== undefined) { const p = V.pics[+d.pw]; if (t.value === 'new') { V.L.push({...X.parse('{"trouvailles":[{"type":"image","texte":"x"}]}').rows[0], texte: p.legend || p.name.replace(/\.[^.]+$/, ''), vu: 'image', image: p.name, dest: 'fiche', on: true}); p.rows = [V.L.length - 1]; await compareAll().catch(() => {}); } else if (t.value !== '') p.rows = [Number(t.value)]; paintNew(); draft(); return; }
            if ('trvInv' in d) { V.inv = Number(t.value) || 0; paintCtx(); if (V.inv === -1) $('[data-trv-newinv]')?.focus(); paintSheet(); draft(); }
        });
        root.addEventListener('input', e => {
            const t = e.target, d = t.dataset; if ('trvText' in d) { V.text = t.value; draft(); return; } if ('trvName' in d) { V.name = t.value.trim(); draft(); return; } if ('trvDate' in d) { V.date = t.value || today(); draft(); return; } if ('trvNewinv' in d) { V.newInv = t.value; return; }
            if (d.pl !== undefined) { V.pics[+d.pl].legend = t.value; return; } if (d.pc !== undefined) { V.pics[+d.pc].credit = t.value; return; }
            if (d.rx && !['type', 'vu', 'dest', 'vivant'].includes(d.rx)) { const r = V.L[+d.rxi], k = d.rx; delete r.avant; delete r.face; if (k.startsWith('source.')) { const f = k.slice(7); r.source[f] = f === 'adresse' ? X.cleanUrl(t.value) || '' : t.value.trim(); } else r[k] = t.value.trim(); if (!r.on && t.value.trim() && r.vu === '' && !r.citation && !r.brut && V.who === 'moi' && !r.dest) r.dest = S.ou; paintSheet(); draft(); }
        });
    }
    function openPerson(id) { A().state && (A().state.currentPersonId = id); if (A().state?.module === 'personnes') A().selectPerson?.(id); else A().setModule?.('personnes'); }
    function openThing(o) { if (!o) return; if (o.kind === 'person') return openPerson(o.id); if (o.kind === 'investigation' && A().state) { A().state.currentInvestigationId = o.id; A().state.investigationFolderId = 0; A().setModule?.('enquetes'); } }

    const M = ext.trouvailles = {X, T, H, esc, pl, pc, get, post, say, oops, day, S: () => S, saveS, readS, KEY, DEST, VIEWS, views: {}, view: () => (box?.isConnected ? view : ''), state, go, render, reopen, back, kept, markEl, openPerson, openThing, pick, srcLine, named, icon, copy, RO, count: () => count, box: () => box, cur: () => V, clear: () => { V = blank(); draft(); }, read, repaint: () => { S = readS(); if (view === 'new') paintNew(); }, recheck: () => { V.L.forEach((t, i) => { if (!t.fait) t.on = X.checked(t, S) && !need(t, i); }); }};
    ext.rangerParts = ext.rangerParts || {}; ext.rangerParts.trouvailles = {render};
})();
