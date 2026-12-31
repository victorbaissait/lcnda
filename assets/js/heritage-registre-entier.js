/* LCNDA — 📚 « Tout un registre » (Listes › Ranger ce qu'on a trouvé) : quelqu'un a relevé tous les noms d'un registre ou d'un livre
 * (un auteur, un cousin, une association, une IA, ou toi) ; on donne son tableau et les photos, l'app fait le recueil, puis on vérifie.
 * Ici : donner (photos, tableau, zones, qui l'a fait), les colonnes, les pages, fabriquer (envoi avec sa barre, reprise après une coupure),
 * et garder chaque geste. La suite (heritage-registre-entier-b.js) : la photo et ses zones, vérifier nom par nom, mettre à jour, et ce que
 * montrent la page d'un recueil et un dépouillement.
 *   Le moteur : app-registre-entier-core.js (LCNDA_REGISTRE) ; l'exemple inventé : app-registre-entier-exemple.js (chargé à la demande) ;
 *   le serveur : lib/registre_entier.php. Rien n'est écrit avant « Fabriquer le recueil », et tout s'annule. Rien ne part sur Internet.
 * Maquette validée : docs/design/ranger-ce-que-l-ia-a-trouve.html#registre. Essai : tests/test-registre-entier.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, M = window.LCNDA_REGISTRE;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, SH = () => window.LCNDA_SHEET;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** une phrase avec des morceaux en HTML : H('Il y a {n} ici', {n: '<b>3</b>'}) — la phrase est protégée, les morceaux non */
    /** une phrase avec un morceau de page dedans : le moteur traduit et élide d'après le texte du morceau (« la fiche d’<b>Anne</b> »), puis le morceau prend sa place */
    const H = (s, v = {}) => esc(T(s, Object.fromEntries(Object.entries(v).map(([k, h]) => [k, `<${k}>${String(h).replace(/<[^>]*>/g, '').trim().slice(0, 40)}\u0002`])))).replace(/&lt;(\w+)&gt;[^\u0002]*\u0002/g, (_, k) => v[k]);
    const nb = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr-FR'), pl = (n, un, des) => A().plural(n, un, des);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-registre-entier', DEF = {montre: 'surligne', couleur: '#ffd400', zoom: true, noms: false, n: 10, marge: 0, auto: true, maj: 'moi', reunir: 'oui', prise: 'page'};
    const OK = {montre: ['surligne', 'cadre', 'sombre'], maj: ['moi', 'tout', 'neuves'], reunir: ['oui', 'non'], prise: ['page', 'nette', 'une'], n: [10, 20, 50, 100, 200]};
    const O = {...DEF};
    function lisReglages() { // un réglage abîmé ne casse rien
        let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { /* valeur illisible : ceux de départ */ }
        for (const k of Object.keys(DEF)) { let x = v?.[k]; if (k === 'n') x = Number(x); const ok = OK[k] ? OK[k].includes(x) : k === 'couleur' ? /^#[0-9a-f]{6}$/i.test(x || '') : k === 'marge' ? Number.isFinite(x) && x >= 0 && x <= 100 : typeof x === 'boolean'; O[k] = ok ? x : DEF[k]; }
    }
    const gardeReglages = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch (_) { /* plein : les réglages de la séance */ } };
    const NOMS = () => Object.fromEntries(Object.entries(M.FIELDS).map(([k, v]) => [k, T(v[0])])), MAIN = ['nom', 'prenom', 'rang', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'note'];
    const api = (a, p = {}, o) => A().api(a, p, o);
    const post = async (a, body, ferme) => { const r = await api(a, {}, {method: 'POST', body, ...(ferme ? {keepalive: true} : {})}); return r?.result ?? r; };
    const attends = ms => new Promise(r => setTimeout(r, ms));

    const X = ext.registreEntier = {M, O, DEF, T, H, esc, nb, pl, NOMS, MAIN, RO, api, post, R: null, DEMO: null, box: null, step: 1, undo: [], occupe: false};
    const $ = id => X.box?.querySelector('#rgt-' + id), qa = (s, r = X.box) => (r ? [...r.querySelectorAll(s)] : []);
    X.$ = $; X.qa = qa;
    /** un message ; retour : { undo } pour « ↶ Annuler » (toujours la même barre que dans le reste de l'app), ou un bouton à soi [texte, geste] */
    X.dit = (t, retour) => { X.mot?.close?.(); X.mot = null; if (typeof retour === 'function') return X.mot = A().undoToast?.(t, {undo: retour}); // un seul « ↶ Annuler » à la fois : toujours celui du dernier geste
        return A().toast?.(t, '', Array.isArray(retour) ? {action: {label: retour[0], run: retour[1]}} : {}); };
    X.copie = async (t, ok) => { try { await navigator.clipboard.writeText(t); X.dit(ok); } catch (_) { const a = $('copie'); if (!a) return; a.hidden = false; a.value = t; a.focus(); a.select(); X.dit(T('Je n’ai pas pu copier : le texte est affiché en bas, copie-le à la main.')); } };

    /* ═════════ le registre en mémoire (le même objet que dans la maquette) ═════════
     * src : 'mine' (tes fichiers), 'demo' (l'exemple), 'base' (déjà dans l'app). Une ligne x = {i, nom, prenom, photos[], coupe[], rang, sure, plus{}…}.
     * pos : photo → [{l, h, q, p}] (zones reçues ; p : en %, tant que la photo n'est pas ouverte) ; zfix : « photo|ligne » → zone redessinée. */
    const rowsOf = wb => wb.sheets.map((s, i) => ({name: s.name, rows: SH().matrix(wb, null, i)}));
    X.rowsOf = rowsOf;
    const neuf = () => ({fix: new Map(), st: new Map(), zfix: new Map(), hist: new Map(), off: new Set(), non: new Map(), prop: new Map(), dim: new Map(), memo: new Map(), mini: new Map(), fiche: new Map(), ids: new Map(), saved: new Map(), q: 'doute', at: 0, sel: 0, up: null, freq: null, vu4: false, mode2: false});
    function make(src, list, files, pos, name, more = {}) {
        files = [...files].sort(M.parNom);
        const sh = M.sheets(list, files);
        X.R = {...neuf(), src, list, files, img: new Map(), pos: zones2(pos), posn: pos?.n || 0, name, sh, main: sh.find(s => s.main && s.kind === 'lignes')?.i ?? -1, titre: '', cote: '', chap: null, nomme: 'ordre', fait: false, reg: null, rec: null, table: null, qui: {q: 'gens', nom: '', titre: '', an: ''}, ...more};
        analyse(); X.undo = [];
        return X.R;
    }
    X.make = make;
    /** les zones reçues : une copie à nous, marquées « en % » quand le fichier les donne en pourcentages */
    const zones2 = p => { const o = {}; for (const [k, l] of Object.entries(p?.pos || {})) o[k] = l.map(z => ({l: z.l, h: z.h, q: z.q.slice(), ...(p.pct ? {p: 1} : {})})); return o; };
    X.zones2 = zones2;
    /** les photos connues : celles qu'on a, et celles que le registre cite déjà */
    const cles = R => new Set([...R.files.map(M.photoKey), ...(R.src === 'base' ? R.L.flatMap(x => [...x.photos, ...x.coupe]) : [])]); X.cles = cles;
    function analyse() {
        const R = X.R, a = R.sh[R.main], p = R.sh.find(s => s.main && s.kind === 'photos'), la = cles(R); R.P = p ? M.photosOf(R.list[p.i], p, la) : null;
        const r = a ? M.lines(R.list[a.i], a, la) : {lines: [], free: []}; R.L = r.lines; R.free = r.free; derive();
    }
    /** ce qui se déduit des lignes : les liens avec les photos, les pages, les chapitres, ce qui paraît faux. Des pages corrigées à la main sont gardées. */
    function derive(garde) {
        const R = X.R; R.orig = new Map(R.L.map(x => [x.i, x]));
        // les dossiers d'images : seuls ceux que le tableau cite servent aux pages
        const dir = f => f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '', cited = new Set(R.L.flatMap(x => [...x.photos, ...x.coupe])), dirs = new Map();
        for (const f of R.files) { const d = dir(f), e = dirs.get(d) || {n: 0, c: 0}; e.n++; if (cited.has(M.photoKey(f))) e.c++; dirs.set(d, e); }
        const any = [...dirs.values()].some(e => e.c); R.use = any ? R.files.filter(f => dirs.get(dir(f)).c) : R.files; R.autres = R.files.length - R.use.length;
        R.lk = M.link(R.L, R.use); R.pn = new Map(); const keys = [...R.lk.have.keys()];
        // un recueil qui existe déjà garde ses pages telles quelles
        if (R.rec) { R.F = R.rec.pages.map(q => q.k.filter(k => R.lk.have.has(k))).filter(f => f.length); R.rec.pages.forEach(q => { if (q.nom && q.k[0]) R.pn.set(q.k[0], q.nom); }); }
        else if ((garde || R.main2) && R.F?.length) { const vus = new Set(R.F.flat()), la = new Set(keys); R.F = R.F.map(f => f.filter(k => la.has(k))).filter(f => f.length); for (const k of keys) if (!vus.has(k)) { const at = keys.indexOf(k), j = R.F.findIndex(f => keys.indexOf(f[0]) > at); R.F.splice(j < 0 ? R.F.length : j, 0, [k]); } }
        else { R.F = O.reunir === 'non' ? keys.map(k => [k]) : M.leaves(keys, R.P, R.L); R.F.forEach(f => { const b = best(f); f.sort((x, y) => (y === b) - (x === b)); }); }
        R.groups = M.groups(R.L, R.F, R.lk); if (R.chap === null || (R.chap && !R.groups.some(g => g[0] === R.chap))) R.chap = R.rec ? '' : R.groups.find(g => g[3] <= 60)?.[0] || '';
        zonesOk(); R.checks = M.checks(R.L, R.lk, R.P);
    }
    X.analyse = analyse; X.derive = derive;
    function zonesOk() { const R = X.R; R.fit = R.src === 'base' ? 1 : R.posn ? M.fit(R.pos, R.L) : 0; R.zl = new Set(); if (R.fit > .5) for (const l of Object.values(R.pos)) for (const e of l) R.zl.add(e.l); }
    X.zonesOk = zonesOk;
    const fileOf = k => X.R.use[X.R.lk.have.get(k)], connu = k => k in M.FIELDS;
    const val = (x, k) => X.R.fix.get(x.i)?.[k] ?? (k === 'photos' ? x.photos.join(', ') : connu(k) ? x[k] : x.plus[k]) ?? '', live = () => X.R.L.filter(x => !X.R.off.has(x.i));
    const photosDe = x => { const R = X.R; return (R.fix.get(x.i)?.photos != null ? M.splitPhotos(R.fix.get(x.i).photos, R.lk.have) : [...x.photos, ...x.coupe]).filter(k => R.lk.have.has(k)); };
    const relie = () => { const R = X.R, m = new Map(); for (const x of live()) for (const k of photosDe(x)) { const l = m.get(k); if (l) l.push(x.i); else m.set(k, [x.i]); } R.lk.by = m; };
    const rate = k => /flou|boug|rat/i.test((X.R.P?.get(k)?.nettete || '') + (X.R.P?.get(k)?.nature || '')), combien = k => (X.R.lk.by.get(k) || []).length;
    const best = f => O.prise === 'une' ? f[0] : [...f].sort((a, b) => rate(a) - rate(b) || (O.prise === 'nette' ? 0 : combien(b) - combien(a)))[0];
    const pageName = (f, i) => { const R = X.R; return R.pn.get(f[0]) || (R.nomme === 'photo' ? T('Photo {k}', {k: f[0]}) : R.nomme === 'texte' && R.P?.get(f[0])?.texte ? R.P.get(f[0]).texte.replace(/, (en entier|floue)$/, '') : T('Page {n}', {n: String(i + 1)})); };
    /** le nom gardé avec la page : rien quand c'est seulement son rang (le recueil numérote déjà ses pages) */
    const pageNom = f => { const R = X.R; return R.pn.get(f[0]) || (R.nomme === 'photo' ? T('Photo {k}', {k: f[0]}) : R.nomme === 'texte' && R.P?.get(f[0])?.texte ? R.P.get(f[0]).texte.replace(/, (en entier|floue)$/, '') : ''); };
    const prise = k => { const f = X.R.F.find(f => f.includes(k)); return f && f.length > 1 ? T('Prise {n}', {n: String(f.indexOf(k) + 1)}) : T('Photo'); };
    const source = (q = X.R.qui) => [q.titre && `« ${q.titre} »`, q.q === 'ia' ? (q.nom ? T('fait par une IA ({nom})', {nom: q.nom}) : T('fait par une IA')) : q.q === 'moi' ? T('relevé par toi') : q.nom, q.an].filter(Boolean).join(', ');
    Object.assign(X, {fileOf, val, live, photosDe, relie, best, pageName, prise, source, connu});

    /* ═════════ les images : ouvertes seulement quand il les faut ═════════ */
    const bitmap = async (blob, o) => { try { return await createImageBitmap(blob, o); } catch (e) { if (!ext.convertBitmap) throw e; const b = await ext.convertBitmap(blob); return o?.resizeWidth ? createImageBitmap(b, o) : b; } }; // HEIC, TIFF
    const media = f => 'media/' + encodeURIComponent(f), chercheBlob = async f => { const r = await fetch(media(f)); if (!r.ok) throw new Error(T('Cette photo ne s’ouvre pas.')); return r.blob(); };
    X.image = async k => {
        const R = X.R; if (R.src === 'demo') return X.DEMO.photo(k); if (R.memo.has(k)) return R.memo.get(k);
        const p = (async () => bitmap(await R.img.get(fileOf(k)).blob()))(); R.memo.set(k, p); p.catch(() => R.memo.delete(k));
        while (R.memo.size > 3) { const o = R.memo.keys().next().value, b = R.memo.get(o); R.memo.delete(o); Promise.resolve(b).then(i => { if (i !== X.V?.im) i.close?.(); }).catch(() => {}); }
        return p;
    };
    const small = async k => {
        const R = X.R; if (R.src === 'demo') return X.DEMO.photo(k); if (R.mini.has(k)) return R.mini.get(k);
        const e = R.img.get(fileOf(k)), p = (async () => bitmap(e.mini ? await e.mini().catch(() => e.blob()) : await e.blob(), {resizeWidth: 300, resizeQuality: 'medium'}))(); R.mini.set(k, p); p.catch(() => R.mini.delete(k));
        if (R.mini.size > 80) R.mini.delete(R.mini.keys().next().value); return p;
    };
    let thumbs = 0;
    X.vignettes = async root => { const me = ++thumbs; for (const c of root ? root.querySelectorAll('canvas[data-th]') : qa('#rgt-pages canvas')) { if (me !== thumbs || !c.isConnected) return; try { const i = await small(c.dataset.th), x = c.getContext('2d'), k = Math.max(150 / i.width, 200 / i.height); x.drawImage(i, (150 - i.width * k) / 2, 0, i.width * k, i.height * k); } catch (_) { /* image illisible : la case reste vide */ } } };

    /* ═════════ 1. lire ce qu'on donne ═════════ */
    /** un dossier zippé, même très gros : chaque image n'est ouverte que quand il la faut */
    async function zip(f) {
        const l = await M.unzip(f); if (!l) throw new Error(T('ce fichier .zip est abîmé ou coupé'));
        return l.map(x => ({...x, blob: () => x.blob().catch(e => { throw new Error(e?.message === 'compression' ? T('compression inconnue') : e?.message || String(e)); })}));
    }
    /* un livre numérisé : chaque page du PDF devient une photo, dessinée seulement quand on la regarde */
    async function pages(f) {
        const LP = window.LCNDA_LIRE_PDF, d = await LP.ouvrir(f, {motDePasse: LP.demander(f.name)}), out = [];
        for (let n = 1; n <= d.n; n++) out.push({name: `${f.name.replace(/\.pdf$/i, '')}/p ${n}.jpg`, size: 1, blob: async () => {
            const doc = d.doc; try { const p = await LP.borne(doc.getPage(n), LP.LIM.dessin), a = p.getViewport({scale: 1}), v = p.getViewport({scale: Math.min(4, 2200 / Math.max(a.width, a.height))}), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await LP.borne(p.render({canvasContext: x, viewport: v}).promise, LP.LIM.dessin); p.cleanup?.(); return await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); }
            catch (e) { if (e?.name === 'TropLong' && d.doc === doc) await d.rouvrir(); console.warn('LCNDA, page', n, ':', e?.name, e?.message); throw new Error(T('la page {n} de ce PDF ne peut pas être dessinée', {n})); }
        }});
        return out;
    }
    const TAB = /\.(xlsx|xlsm|ods|csv|tsv|txt)$/i;
    const lisTableau = async (name, buf) => rowsOf((await SH().readFile(name, buf)).wb);
    X.lisTableau = lisTableau;
    /** le même tableau, relu avec d'autres photos : la feuille et les colonnes choisies restent */
    const memes = old => { if (!old?.sh.length) return; const R = X.R; R.main = old.main; R.sh.forEach((s, i) => s.cols.forEach((c, j) => { if (old.sh[i]?.cols[j]) c.field = old.sh[i].cols[j].field; })); analyse(); };
    /** « Registre 1793 — IMG_3196 » : l'app donne ce titre quand plusieurs photos arrivent avec un seul titre ; le tableau, lui, cite « 3196 ». La photo qui manque reprend ce nom-là. */
    function accorde() {
        const R = X.R, ch = new Map(), img = new Map(); if (R.src !== 'mine' || !R.lk.missing.size) return;
        for (const [n, f] of R.img) { const i = f.media ? n.lastIndexOf(' — ') : -1, nn = i < 0 ? '' : n.slice(i + 3), k = nn ? M.photoKey(nn) : ''; if (k && R.lk.missing.has(k) && ![...ch.values()].includes(k)) { ch.set(M.photoKey(n), k); img.set(nn, {...f, name: nn}); } else img.set(n, f); }
        if (!ch.size) return; const rec = R.rec && {...R.rec, pages: R.rec.pages.map(p => ({...p, k: p.k.map(k => ch.get(k) || k)}))};
        make('mine', R.list, [...img.keys()], R.posn ? R.recu : null, R.name, {img, rec, titre: R.titre, cote: R.cote, qui: R.qui, recu: R.recu, table: R.table}); memes(R); if (X.attente?.R === R) X.attente.R = X.R;
    }
    /** les photos données s'ajoutent à celles d'avant ; le tableau qui a le plus de noms est gardé ; les zones, celles qui en ont le plus */
    async function take(files, {photos = null} = {}) {
        if (X.occupe) return;
        const say = t => { const e = $('lu'); if (e) e.textContent = t; }, all = [], refus = [], pourquoi = new Set(); let R = X.R; say(T('Je lis tes fichiers…'));
        if (R.src !== 'mine') { X.R = R = vide(); }
        try {
            for (const f of files) { // un fichier qui ne s'ouvre pas n'empêche pas de prendre les autres
                try { if (/\.zip$/i.test(f.name)) all.push(...await zip(f)); else if (/\.pdf$/i.test(f.name)) all.push(...await pages(f)); else all.push({name: f.chemin || f.webkitRelativePath || f.name, size: f.size, blob: async () => f}); }
                catch (e) { const m = window.LCNDA_LIRE_PDF.dire(e), suite = /^\p{Ll}/u.test(m); refus.push(suite ? `${f.name} (${m})` : f.name); if (m && !suite) pourquoi.add(m); }
            }
            // redonnée, une photo remplace celle d'avant ; deux photos aux noms pareils gardent chacune le leur
            const L = new Map([...R.img.values(), ...all.filter(f => M.IMG.test(f.name)), ...(photos || [])].map(f => [f.media ? '#' + f.media : f.chemin || f.name, f])), img = M.distinctes([...L.values()]);
            let bon = null, pos = null; const taken = new Set();
            for (const f of all.filter(f => TAB.test(f.name) && f.size < 60e6)) {
                const court = f.name.split('/').pop(); say(T('Je lis le tableau « {nom} »…', {nom: court})); await attends(0); let list; try { list = await lisTableau(court, await (await f.blob()).arrayBuffer()); } catch (e) { refus.push(court); continue; }
                const z = list.map(s => M.zonesTable(s.rows)).filter(Boolean).sort((a, b) => b.n - a.n)[0]; if (z) { taken.add(f); if (!pos || z.n > pos.n) pos = z; }
                const n = M.sheets(list, [...img.keys()]).find(s => s.main && s.kind === 'lignes')?.n || 0; if (n && (!bon || n > bon.n)) bon = {n, list, name: court, blob: f.blob};
            }
            for (const f of all.filter(f => /\.(json|js)$/i.test(f.name) && f.size < 40e6)) for (const [, v] of M.data(await (await f.blob()).text())) { const q = M.positions(v); if (q && (!pos || q.n > pos.n)) pos = q; }
            if (!bon && R.list.length) bon = {list: R.list, name: R.name, blob: R.table?.blob, garde: true}; if (!pos && R.posn) pos = {pos: R.recu.pos, n: R.recu.n, pct: R.recu.pct};
            const old = R, more = {img, rec: old.rec, qui: old.qui, recu: pos, table: bon ? {name: bon.name, blob: bon.blob} : null};
            R = make('mine', bon?.list || [], [...img.keys()], pos, bon?.name || '', more); if (bon?.garde) { R.titre = old.titre; R.cote = old.cote; } else if (bon) R.titre = old.rec?.titre || propre(bon.name); if (old.rec) { R.titre = old.rec.titre; R.cote = old.rec.cote; } if (X.attente?.R === old) X.attente.R = R; // un envoi arrêté : ce qu'on ajoute le complète, il n'en commence pas un second
            if (bon?.garde) memes(old); accorde();
            const rate = refus.length ? ' ' + T('Je n’arrive pas à lire : {liste}.', {liste: refus.join(', ')}) + [...pourquoi].map(m => ' ' + m).join('') : '';
            draw(); say((bon ? T('C’est lu. Rien n’est parti sur Internet, et rien n’est encore écrit dans l’app.') : img.size ? T('{photos}. Il me manque le tableau : ajoute le fichier Excel, LibreOffice ou CSV.', {photos: pl(img.size, 'photo trouvée', 'photos trouvées')}) : T('Je n’ai trouvé ni tableau ni photo dans ce que tu as donné.')) + rate);
        } catch (e) { say(T('Je n’arrive pas à lire : {err}', {err: e?.message || e})); }
    }
    X.take = take;
    const propre = n => String(n).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const vide = () => { make('mine', [], [], null, ''); return X.R; };
    const depose = M.depose;
    /** 📷 celles déjà dans l'app : la photo garde son nom de fichier d'origine (son titre) ou celui que le tableau cite */
    /** ce que le tableau cite et que je n'ai pas ; la case entière aussi : « Tulle, vue 14 » est peut-être un seul nom */
    function citees() {
        const R = X.R, a = R.sh[R.main], C = a.cols.filter(c => c.field === 'photos' || c.field === 'coupe'), s = new Set(R.lk.missing.keys());
        for (const r of R.list[a.i].rows.slice(a.h + 1)) for (const c of C) { const v = String(r?.[c.c] ?? ''); if (/[,;/\\|&]|\bet\b|\d\s*[-–—à]\s*\d/i.test(v)) { const k = M.photoKey(v.replace(/[\\/]+/g, ' ')); if (k && !R.lk.have.has(k)) s.add(k); } }
        return [...s].slice(0, 12000);
    }
    /** les photos du tableau qui sont déjà dans l'app (même nom) : montrées, jamais prises sans le dire. Une seule demande par tableau. */
    async function dansApp() {
        const R = X.R; if (R.src !== 'mine' || R.rec || !R.L.length || !R.lk.missing.size || RO()) return null; if (R.app !== undefined) return R.app; R.app = null;
        try {
            const r = await post('rgt_app', {keys: citees()}), a = R.sh[R.main], la = new Set([...R.lk.have.keys(), ...r.photos.map(p => p.k)]), cite = new Set(M.lines(R.list[a.i], a, la).lines.flatMap(x => [...x.photos, ...x.coupe]));
            r.photos = r.photos.filter(p => cite.has(p.k)); r.reste = [...cite].filter(k => !la.has(k)).length; if (r.photos.length) R.app = r;
        } catch (_) { R.app = undefined; return null; }
        return R.app;
    }
    async function deApp() { const p = await dansApp(); return p ? proposeApp(p) : choisirApp(); }
    function proposeApp(p) {
        const R = X.R, n = p.photos.length, rec = p.ou.find(o => o.recueil && o.n >= n * .6), jour = s => { const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d) ? String(s) : window.LCNDA_I18N.fmtDate(d, {day: 'numeric', month: 'long', year: 'numeric'}); };
        const choix = (v, t, s, on) => `<label class="rgt-f"><input type="radio" name="ou" value="${v}"${on ? ' checked' : ''}><span><b>${esc(t)}</b><small>${esc(s)}</small></span></label>`;
        ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Les photos du tableau, déjà dans l’app'), wide: true, submitLabel: T('Prendre ces photos'),
            body: `<div class="rgt-dlg"><p>${H('{n}, sous le même nom que dans le tableau. Regarde avant de prendre.', {n: `<b>${esc(pl(n, 'photo est déjà dans l’app', 'photos sont déjà dans l’app'))}</b>`})}</p><ul>${p.ou.map(o => `<li>${esc(o.recueil ? T('Dans le recueil « {t} » : {n}', {t: o.titre, n: nb(o.n)}) : T('Ajoutées le {jour} : {n}', {jour: jour(o.jour), n: nb(o.n)}))}</li>`).join('')}</ul>
                <div class="rgt-mini">${p.photos.slice(0, 12).map(m => `<figure><img loading="lazy" alt="" src="${esc(media(m.thumbnail))}"><figcaption>${esc(m.k)}</figcaption></figure>`).join('')}</div>${n > 12 ? `<p class="muted">${esc(T('Et {n} de plus.', {n: nb(n - 12)}))}</p>` : ''}
                ${p.doubles ? `<p>${esc(T('Des numéros existent plusieurs fois dans l’app ({n}) : j’ai pris les photos qui vont ensemble.', {n: nb(p.doubles)}))}</p>` : ''}${p.reste ? `<p>${esc(T('Photos qui manqueront encore : {n}. Tu pourras les ajouter ensuite.', {n: nb(p.reste)}))}</p>` : ''}
                ${rec ? `<div class="rgt-fs">${rec.registre ? choix('rec', T('Mettre à jour les noms du recueil « {t} »', {t: rec.titre}), T('Il a déjà son relevé des noms : tu vois ce qui change, puis tu décides.'), true) : choix('rec', T('Ajouter les noms au recueil « {t} »', {t: rec.titre}), T('Ses pages et ses photos restent comme elles sont.'), true)}${choix('neuf', T('Faire un nouveau recueil avec ces photos'), T('Les photos seront dans les deux recueils ; rien n’est copié.'))}</div>` : ''}
                <div class="rgt-row"><button type="button" class="button small secondary" data-app-main>${esc(T('Choisir moi-même…'))}</button></div></div>`,
            onOpen: d => d.querySelector('[data-app-main]').addEventListener('click', () => { (d.closest('dialog') || d).close(); choisirApp(); }),
            onSubmit: async form => { if (X.R !== R) return true; if (form.elements.ou?.value === 'rec' && rec.registre) { if (await ouvre({id: rec.registre}, 5)) { X.brouillon = null; X.nouveau(R.list, R.name, R.recu, R.table?.blob); } } else if (form.elements.ou?.value === 'rec') await avecRecueil(rec.recueil, R); else await take([], {photos: p.photos.map(m => ficheMedia(m, new Set([m.k])))}); accueil(); return true; }});
    }
    async function choisirApp() {
        const l = await (window.LCNDA_PICKER || A().picker)?.openMediaPicker?.({multiple: true, types: ['image'], title: T('Les photos du registre'), okLabel: T('Prendre ces photos')}); if (!l?.length) return;
        const cited = new Set((X.R.L || []).flatMap(x => [...x.photos, ...x.coupe]));
        await take([], {photos: l.map(m => ficheMedia(m, cited))});
    }
    function ficheMedia(m, cited, k) {
        const cand = [m.title, m.filename, m.document_title].filter(Boolean).map(String), nom = k || cand.find(c => cited?.has(M.photoKey(c))) || cand[0] || String(m.id);
        return {name: (M.IMG.test(nom) ? nom : nom + '.jpg').replace(/[\\/]+/g, ' '), size: 0, media: Number(m.id), blob: () => chercheBlob(m.filename), mini: m.thumbnail && m.thumbnail !== m.filename ? () => chercheBlob(m.thumbnail) : null};
    }
    /** 📋 un tableau copié depuis un tableur (ou un message) */
    function colle() {
        ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Coller un tableau'), wide: true, submitLabel: T('Prendre ce tableau'),
            body: `<p>${esc(T('Copie les lignes dans ton tableur (avec la ligne des titres), puis colle-les ici.'))}</p><label class="rgt-l"><span class="sr-only">${esc(T('Le tableau'))}</span><textarea name="t" rows="12" spellcheck="false" placeholder="${esc(T('Nom', {ctx: 'surname'}))}&#9;${esc(T('Prénom'))}&#9;${esc(T('Photo'))}"></textarea></label>`,
            onSubmit: async form => {
                const t = form.elements.t.value; let rows = SH().parseClipboard ? SH().parseClipboard(t) : null; if (!Array.isArray(rows) || rows.length < 2 || !rows.some(r => (r || []).filter(Boolean).length > 1)) rows = SH().parseCSV(t, SH().sniffSep(t));
                rows = (rows || []).filter(r => (r || []).some(c => String(c ?? '').trim() !== '')); if (rows.length < 2) { A().toast(T('Il me faut la ligne des titres et au moins une ligne.'), 'error'); return false; }
                const csv = rows.map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
                await take([new File(['\ufeff' + csv], T('tableau collé') + '.csv', {type: 'text/csv'})]); return true;
            }});
    }

    /* ═════════ l'exemple inventé : seulement en mémoire ═════════ */
    async function exemple() {
        if (!X.DEMO) { const ok = await window.LCNDA_LAZY?.load?.('registreEntierExemple'); if (!ok || !window.LCNDA_REGISTRE_EXEMPLE) return A().toast(T('L’exemple n’a pas pu se charger. Recharge la page.'), 'error'); X.DEMO = window.LCNDA_REGISTRE_EXEMPLE; }
        const t = X.DEMO.table(false), p = M.positions(t.pos);
        make('demo', t.sheets, X.DEMO.files, p, X.DEMO.fichier, {titre: X.DEMO.titre, cote: X.DEMO.cote, qui: {...X.DEMO.qui}, recu: p});
        const x = X.R.L.find(l => l.nom === X.DEMO.faute[0]); if (x) X.keep(x, {nom: X.DEMO.faute[1]}, true); X.step = 1; draw();
    }
    X.exemple = exemple;

    /* ═════════ les cinq étapes ═════════ */
    const ETAPES = () => [[T('Donner'), T('Donne ce que tu as')], [T('Colonnes'), T('Vérifie ce que j’ai compris')], [T('Recueil'), T('Le recueil se fait tout seul')], [T('Vérifier'), T('Vérifie nom par nom')], [T('Mettre à jour'), T('Un tableau plus récent arrive')]];
    function go(n, haut = true) { X.step = Math.max(1, Math.min(5, n)); draw(); if (haut) $('outil')?.scrollIntoView({block: 'start'}); }
    X.go = go;
    /** le temps d'ouvrir un registre : « Ouverture… », jamais une page à moitié dessinée */
    function attente() { const e = document.createElement('div'); e.className = 'rgt-ouvre'; e.innerHTML = UI().spinner?.(T('Ouverture…')) || ''; X.box.prepend(e); X.box.classList.add('rgt-att'); }
    function pret() { X.box?.querySelector(':scope > .rgt-ouvre')?.remove(); X.box?.classList.remove('rgt-att'); }
    function draw() {
        const R = X.R; if (!X.box?.isConnected || !R) return; pret(); const s = X.step, E = ETAPES(), base = R.src === 'base';
        const et = $('et'); if (et) et.innerHTML = E.map((e, i) => `<button type="button" data-et="${i + 1}"${s === i + 1 ? ' aria-current="step"' : ''}><b>${i + 1}</b><span>${esc(e[0])}</span></button>`).join('');
        $('titre').textContent = RO() ? R.titre : E[s - 1][1]; $('sorte').hidden = RO() || (R.src === 'mine' && !R.rec); $('sorte').innerHTML = R.src === 'demo' ? H('{ex} : un registre inventé, pour essayer. Rien n’est rangé dans l’app.', {ex: `<b>🧪 ${esc(T('L’exemple'))}</b>`}) : base ? H('{titre} est dans l’app. Tout ce que tu fais ici est gardé tout de suite.', {titre: `<b>« ${esc(R.titre)} »</b>`}) : R.rec ? H('Tu ajoutes un relevé des noms au recueil {titre}.', {titre: `<b>« ${esc(R.rec.titre)} »</b>`}) : '';
        const p = $('prec'), n = $('suiv'); if (p) { p.hidden = s === 1; n.hidden = s === 5; n.textContent = s === 3 && !R.fait ? '📚 ' + T('Fabriquer le recueil') : T('Suite', {ctx: 'next'}) + ' →'; n.disabled = !R.L.length || X.occupe; p.disabled = X.occupe; }
        qa('[data-pan]').forEach(e => { e.hidden = Number(e.dataset.pan) !== s; });
        [donner, colonnes, recueil, () => X.verifier(), () => X.jour()][s - 1](); $('regl').hidden = X.occupe || RO();
    }
    X.draw = draw;
    const boite = (ic, t, big, small, ok) => `<div class="rgt-b${ok ? '' : ' no'}"><h4>${ic} ${esc(t)}</h4><b>${esc(big)}</b><span>${esc(small)}</span></div>`;
    const PQ = () => ({livre: T('Auteur'), gens: T('Son nom'), asso: T('Laquelle'), ia: T('Laquelle')});
    function qui() { const q = X.R.qui; $('par').value = q.q; $('parn').value = q.nom; $('parti').value = q.titre; $('para').value = q.an; $('part').textContent = PQ()[q.q] || T('Son nom'); $('parn').closest('label').hidden = !PQ()[q.q]; }
    function donner() {
        const R = X.R, la = $('la'); if (la) { la.hidden = !R.app || !R.lk.missing.size; if (!la.hidden) la.innerHTML = `<span>📷 ${esc(R.app.photos.length > 1 ? T('Le tableau cite {n} photos qui sont déjà dans l’app.', {n: nb(R.app.photos.length)}) : T('Le tableau cite une photo qui est déjà dans l’app.'))}</span> <button type="button" class="button small" data-rgt="app">${esc(T('Les voir et les prendre'))}</button>`; else if (R.app === undefined) dansApp().then(p => { if (p && X.R === R && X.step === 1) donner(); }); }
        const n = R.L.length, f = R.src === 'base' ? R.lk.have.size : R.use.length, base = R.src === 'base'; qui();
        $('mine').hidden = base; $('dans').hidden = !base; X.box.querySelector('[data-rgt="demo"]').hidden = R.src === 'demo'; $('raz').hidden = R.src === 'mine' && !R.files.length && !n && !R.rec; $('raz').textContent = R.src === 'mine' ? '✕ ' + T('Tout enlever et recommencer') : '＋ ' + T('Un autre registre');
        $('boites').innerHTML = boite('📷', T('Les photos'), f ? pl(f, 'photo', 'photos') : T('Pas encore'), f ? (R.autres ? pl(R.autres, 'autre image, que le tableau ne cite pas', 'autres images, que le tableau ne cite pas') : R.rec ? T('Celles du recueil : rien n’est copié') : T('Celles de l’app, un dossier, un .zip ou un PDF')) : T('Un dossier, un .zip, un PDF, ou celles déjà dans l’app'), f)
            + boite('📊', T('Le tableau'), n ? pl(n, 'nom', 'noms') : T('Pas encore'), n ? [R.name, base ? '' : pl(R.list.length, 'feuille', 'feuilles')].filter(Boolean).join(' · ') : T('Excel, LibreOffice ou CSV'), n)
            + boite('▭', T('La zone de chaque nom'), R.zl.size ? (R.zl.size >= n ? T('Tous les noms ont leur zone') : T('{a} noms sur {b} ont leur zone', {a: nb(R.zl.size), b: nb(n)})) : T('Pas donnée'), R.zl.size ? (base ? T('Gardées avec chaque nom') : T('Reprise du dossier donné')) : R.posn ? T('Les zones trouvées ne vont pas avec ce tableau : je ne les prends pas') : T('Pas grave : l’app repère les lignes, ou tu dessines la zone'), R.zl.size);
    }
    const KIND = () => ({lignes: T('la liste des noms'), photos: T('la liste des photos'), extrait: T('déjà dans la grande liste'), notes: T('un mode d’emploi, gardé en note'), autre: T('autre chose, gardé avec le recueil')});
    function colonnes() {
        const R = X.R, base = R.src === 'base', K = KIND(), N = NOMS(), F = base ? R.reg.cols?.feuilles || [] : R.sh;
        $('feuilles').innerHTML = F.map((s, i) => { const id = base ? i : s.i, me = base ? s.name === R.reg.cols?.feuille : s.i === R.main; return `<label class="rgt-f"><input type="radio" name="rgt-feuille" value="${id}"${me ? ' checked' : ''}${base || s.cols.length < 2 ? ' disabled' : ''}><span><b>${esc(s.name)}</b><small>${esc(pl(s.n, 'ligne', 'lignes'))} · ${esc(me ? K.lignes : s.kind === 'lignes' ? K.autre : K[s.kind] || K.autre)}</small></span></label>`; }).join('') || `<p class="muted">${esc(T('Donne d’abord le tableau, à l’étape 1.'))}</p>`;
        const a = R.sh[R.main]; if (!a) { $('cols-dit').textContent = ''; $('cols').innerHTML = `<p>${esc(T('Choisis la feuille qui contient les noms.'))}</p>`; return; }
        const opt = c => `<option value="">${esc(T('Gardée telle quelle'))}</option>${Object.entries(N).map(([k, t]) => `<option value="${k}"${c.field === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}<option value="-"${c.field === '-' ? ' selected' : ''}>${esc(T('Ne pas prendre'))}</option>`;
        $('cols').innerHTML = a.cols.map((c, j) => `<div class="rgt-c"><div><b>${esc(c.name)}</b><small>${c.ex?.length ? esc(T('par exemple : {ex}', {ex: c.ex.map(e => e.slice(0, 26)).join(' · ')})) : base ? '' : esc(T('vide'))}</small></div>${base ? `<span>${esc(c.field === '-' ? T('Pas prise') : c.field ? N[c.field] : T('Gardée telle quelle'))}</span>` : `<label><span class="sr-only">${esc(T('Ce que contient la colonne {nom}', {nom: c.name}))}</span><select data-col="${j}">${opt(c)}</select></label>`}</div>`).join('') + (base ? `<p class="muted">${esc(T('Pour lire une colonne autrement, donne à nouveau le tableau à l’étape 5.'))}</p>` : '');
        const g = a.cols.filter(c => !c.field).length, r = pl(a.cols.length - g, 'colonne reconnue toute seule', 'colonnes reconnues toutes seules');
        $('cols-dit').textContent = g ? T('{reconnues} ; {autres} : rien n’est perdu.', {reconnues: r, autres: pl(g, 'autre est gardée telle quelle', 'autres sont gardées telles quelles')}) : T('{reconnues}.', {reconnues: r});
    }
    const MOT = {sansphoto: ['ligne n’a pas de photo', 'lignes n’ont pas de photo'], absente: ['ligne cite une photo que je n’ai pas', 'lignes citent une photo que je n’ai pas'], pagevide: ['photo montre une liste, mais le tableau n’en dit rien', 'photos montrent une liste, mais le tableau n’en dit rien'], saut: ['numéro saute : une ligne oubliée ?', 'numéros sautent : des lignes oubliées ?'], memerang: ['ligne porte le même numéro que la précédente', 'lignes portent le même numéro que la précédente'], doute: ['ligne marquée douteuse', 'lignes marquées douteuses'], double: ['ligne écrite deux fois', 'lignes écrites deux fois'], prenom: ['prénom presque pareil qu’un prénom courant', 'prénoms presque pareils qu’un prénom courant']};
    X.chapitres = () => { const R = X.R; return M.chapters(R.L, R.F, R.lk, R.chap); };
    function recueil() {
        const R = X.R, base = R.src === 'base'; if (document.activeElement !== $('nom')) $('nom').value = R.titre; if (document.activeElement !== $('cote')) $('cote').value = R.cote; $('nom').readOnly = $('cote').readOnly = !!R.rec && !base;
        $('chap').innerHTML = `<option value="">${esc(T('Pas de chapitres'))}</option>` + R.groups.map(g => `<option value="${esc(g[0])}"${R.chap === g[0] ? ' selected' : ''}>${esc(g[0])} (${g[1]})</option>`).join(''); $('nomme').value = R.nomme;
        $('chap').closest('label').hidden = $('nomme').closest('label').hidden = !!R.rec && !base;
        const C = X.chapitres(), max = X.toutes ? 1e9 : 24, multi = R.F.filter(f => f.length > 1).length; let shown = 0;
        const d = {pages: `<b>${esc(pl(R.F.length, 'page', 'pages'))}</b>`, photos: esc(pl(R.lk.have.size, 'photo', 'photos')), noms: `<b>${esc(pl(live().length, 'nom', 'noms'))}</b>`, chap: `<b>${esc(pl(C.length, 'chapitre', 'chapitres'))}</b>`};
        $('res').innerHTML = `${R.chap ? H('{pages} à partir de {photos}, {noms}, {chap}.', d) : H('{pages} à partir de {photos}, {noms}.', d)} ${multi ? esc(T('{n} plusieurs fois le même jour : ce sont des prises de la même page, la meilleure est montrée d’abord.', {n: pl(multi, 'page a été photographiée', 'pages ont été photographiées')})) + ' ' : ''}${esc(T('Touche une page pour corriger.'))}`;
        $('pages').innerHTML = C.map(c => { if (shown >= max) return ''; const l = c.pages.slice(0, max - shown); shown += l.length; return `<div class="rgt-chp" data-large="${Math.min(8, l.length)}">${R.chap ? `<h4>${esc(c.name || T('Avant le premier chapitre'))} <small>${esc(pl(c.pages.length, 'page', 'pages'))}</small></h4>` : ''}<div class="rgt-pg">${l.map(i => { const f = R.F[i], n = new Set(f.flatMap(k => R.lk.by.get(k) || [])).size, p = R.P?.get(f[0]); return `<button type="button" data-page="${esc(f[0])}"><canvas width="150" height="200" data-th="${esc(f[0])}"></canvas><b>${esc(pageName(f, i))}</b><small>${n ? esc(pl(n, 'nom', 'noms')) : esc(p?.nature || T('sans nom'))}${f.length > 1 ? `<i>${esc(pl(f.length, 'photo', 'photos'))}</i>` : ''}</small></button>`; }).join('')}</div></div>`; }).join('') + (R.F.length > max ? `<p class="rgt-reste"><button type="button" class="button small secondary" data-rgt="toutes">${esc(T('Montrer les {n} autres pages', {n: nb(R.F.length - max)}))}</button></p>` : '');
        $('chk').innerHTML = R.checks.length ? R.checks.map(c => `<li>${esc(pl(c.n, MOT[c.key][0], MOT[c.key][1]))}</li>`).join('') : `<li>${esc(T('Rien ne paraît faux.'))}</li>`;
        $('fait').hidden = !R.fait; $('fait').querySelector('[data-rgt="ouvre-recueil"]').hidden = $('fait').querySelector('[data-rgt="ouvre-digest"]').hidden = !base; X.vignettes();
    }

    /* ═════════ une page : ses prises, son nom, ce qu'on peut corriger ═════════ */
    const cl = a => a.map(f => f.slice()); let dlg = null;
    function page(k) {
        const R = X.R, i = R.F.findIndex(f => f.includes(k)), f = R.F[i]; if (!f) return; const n = new Set(f.flatMap(k => R.lk.by.get(k) || [])).size, fixe = !!R.rec && R.src !== 'base';
        const html = `<input type="hidden" name="k" value="${esc(f[0])}"><label class="rgt-l">${esc(T('Nom de la page'))}<input type="text" data-pn value="${esc(pageName(f, i))}" autocomplete="off"${fixe ? ' readonly' : ''}></label>
            <h4>${esc(f.length > 1 ? T('{n} prises du même jour', {n: String(f.length)}) : T('Une seule photo'))}</h4><div class="rgt-pr2">${f.map((k, j) => { const p = R.P?.get(k), noms = pl((R.lk.by.get(k) || []).length, 'nom', 'noms'); return `<div><canvas width="150" height="200" data-th="${esc(k)}"></canvas><div><b>${esc(f.length > 1 ? T('Prise {n}', {n: String(j + 1)}) : T('Photo'))}</b> <small>${esc([T('photo {k}', {k}), p?.nettete, noms].filter(Boolean).join(' · '))}</small>${f.length > 1 && !fixe ? `${j ? `<button type="button" class="button small secondary" data-pg="etoile" data-v="${esc(k)}">★ ${esc(T('Montrer d’abord'))}</button>` : `<b class="rgt-et1">★ ${esc(T('montrée d’abord'))}</b>`}<button type="button" class="button small secondary" data-pg="separe" data-v="${esc(k)}">✂ ${esc(T('Ce n’est pas la même page'))}</button>` : ''}</div></div>`; }).join('')}</div>
            ${fixe ? `<p class="muted">${esc(T('Les pages sont celles du recueil : tu les ranges dans le recueil.'))}</p>` : `<div class="rgt-row rgt-bas2"><label class="rgt-l">${esc(T('C’est la même page que'))}<select data-avec><option value="">${esc(T('Choisir une page'))}</option>${R.F.map((g, j) => j === i || j < i - 60 || j > i + 60 ? '' : `<option value="${esc(g[0])}">${esc(T('{page} (photo {k})', {page: pageName(g, j), k: g.join(', ')}))}</option>`).join('')}</select></label><button type="button" class="button small secondary" data-pg="reunit">🔗 ${esc(T('Réunir'))}</button></div>
            <p class="muted">${esc(T('Des prises du même jour sont des versions de la même photo. Si tu rephotographies ce registre dans cinq ans, ce sera une autre campagne : l’app garde les deux et les compare, comme aujourd’hui.'))}</p>`}
            <div class="rgt-row"><button type="button" class="button" data-pg="noms">${esc(n ? T('Voir ses {n}', {n: pl(n, 'nom', 'noms')}) : T('Voir la photo'))}</button></div>`;
        if (dlg?.isConnected) { dlg.querySelector('.modal-head h2').textContent = pageName(f, i); dlg.querySelector('.h-dialog-body').innerHTML = `<div class="rgt-dlg">${html}</div>`; }
        else dlg = ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: pageName(f, i), body: `<div class="rgt-dlg">${html}</div>`, submitLabel: 'Fermer', onSubmit: () => true, onOpen: d => {
            d.addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (b) pg(b.dataset.pg, b.dataset.v); });
            d.addEventListener('input', e => { if (!e.target.matches('[data-pn]')) return; const R = X.R, k = d.querySelector('[name=k]').value, t = e.target.value.trim(), f = R.F.find(f => f.includes(k)), was = new Map(R.pn); if (t) R.pn.set(k, t); else R.pn.delete(k); recueil(); d.querySelector('.modal-head h2').textContent = pageName(f, R.F.indexOf(f)); X.vignettes(d); clearTimeout(d._t); d._t = setTimeout(() => gardePages(null, was), 700); });
            d.addEventListener('close', () => { if (d === dlg) dlg = null; if (X.step === 3) X.vignettes(); });
        }});
        X.vignettes(dlg);
    }
    function pg(a, v) { // corriger les pages : tout s'annule
        const R = X.R, k = dlg.querySelector('[name=k]').value, i = R.F.findIndex(f => f.includes(k)), f = R.F[i], was = {F: cl(R.F), pn: new Map(R.pn)}; let show = k;
        const back = async () => { X.R.F = was.F; X.R.pn = was.pn; await gardePages(); if (X.step === 3) recueil(); if (dlg?.open) dlg.close(); };
        if (a === 'noms') { dlg.close(); return void X.voirPage(f); }
        R.F = cl(R.F); const g = R.F[i]; R.main2 = true; // des pages corrigées à la main
        if (a === 'etoile') { const nom = R.pn.get(g[0]); g.splice(g.indexOf(v), 1); g.unshift(v); if (nom) R.pn.set(v, nom); show = v; X.dit(T('Cette prise est maintenant montrée d’abord.'), back); }
        if (a === 'separe') { g.splice(g.indexOf(v), 1); R.F.splice(i + 1, 0, [v]); show = g[0]; X.dit(T('La photo {k} est maintenant une page à part.', {k: v}), back); }
        if (a === 'reunit') { const o = dlg.querySelector('[data-avec]').value; if (!o) { R.F = was.F; return void A().toast(T('Choisis d’abord la page.')); } const j = R.F.findIndex(x => x[0] === o); g.push(...R.F[j]); R.F.splice(j, 1); X.dit(T('Les deux pages sont réunies : ce sont des prises de la même page.'), back); }
        gardePages(); recueil(); page(show);
    }
    /** les pages et les chapitres suivent dans le recueil (déjà fabriqué) */
    let filePages = Promise.resolve();
    function gardePages(avec) {
        const R = X.R; if (R.src !== 'base' || RO()) return Promise.resolve(); const b = {id: R.reg.id, pages: planPages(), nomme: R.nomme, chap: R.chap, ...(avec ? {chapitres: planChapitres()} : {})};
        return filePages = filePages.then(() => post('rgt_pages', b)).then(() => { R.pidSale = true; }).catch(e => { A().toast(T('Les pages n’ont pas été gardées : {err}', {err: e.message || e}), 'error'); });
    }
    X.gardePages = gardePages;
    const planPages = () => X.R.F.map(f => ({k: f, nom: pageNom(f), ...(X.R.pdp?.get(f[0]) ? {dp: X.R.pdp.get(f[0])} : {})})), planChapitres = () => X.R.chap ? X.chapitres().map(c => ({titre: c.name || T('Avant le premier chapitre'), de: c.pages[0] + 1, a: c.pages[c.pages.length - 1] + 1})) : [];

    /* ═════════ 3. fabriquer : envoyer (avec une vraie barre), puis tout écrire d'un coup ═════════ */
    /** les boutons sous la barre : arrêter (x), reprendre (r), continuer sans elles (s) ; rien ne casse si l'on regarde une autre page pendant l'envoi */
    const boutons = (l = '') => { for (const k of 'xrs') { const e = $('envoi-' + k); if (e) e.hidden = !l.includes(k); } };
    const arret = {on: false}, coupee = e => !!e?.network || [401, 403, 409, 423].includes(e?.status), stoppe = e => { arret.on = true; arret.pourquoi = arret.pourquoi || String(e?.message || e).replace(/\s*\.$/, ''); };
    function barre(fait, tout, texte) { const e = $('envoi'); if (!e) return; e.hidden = false; $('envoi-b').style.width = (tout ? Math.min(100, fait / tout * 100) : 0) + '%'; $('envoi-b').parentNode.setAttribute('aria-valuenow', String(Math.round(tout ? fait / tout * 100 : 0))); $('envoi-t').textContent = texte; }
    const sansBarre = () => { const e = $('envoi'); if (e) e.hidden = true; };
    const hexa = async b => { const u = new Uint8Array(await b.arrayBuffer()); return {u, sha: window.LCNDA_IMPORT_DOSSIER?.sha256Hex ? await window.LCNDA_IMPORT_DOSSIER.sha256Hex(u) : crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(x => x.toString(16).padStart(2, '0')).join('') : ''}; };
    async function envoieFichier(token, blob, name, title) {
        const f = new FormData(); f.append('csrf', A().state?.csrf || ''); f.append('token', token); f.append('mode', 'new'); f.append('name', name); f.append('title', title); f.append('file', blob, name);
        for (let essai = 0; ; essai++) {
            let r, j = null; try { r = await fetch('api.php?action=lot_item', {method: 'POST', body: f, headers: {'X-CSRF-Token': A().state?.csrf || '', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}}); j = await r.json(); } catch (e) { if (essai < 3 && !arret.on) { await attends(800 * (essai + 1)); continue; } throw Object.assign(new Error(T('la connexion avec l’app est coupée')), {network: true}); }
            if (r.ok && j?.result?.media_id) return j.result.media_id; if (r.status >= 500 && essai < 2) { await attends(800); continue; } throw Object.assign(new Error(j?.error || T('l’envoi a été refusé')), {status: r.status});
        }
    }
    /** dire au registre quelles photos sont arrivées, dix par dix ; si la connexion coupe là, elles sont redites à la reprise */
    const dues = new Map(); let fileDues = Promise.resolve();
    const dire = (id, tout) => fileDues = fileDues.catch(() => {}).then(async () => { const l = dues.get(id) || []; while (l.length && (tout || l.length >= 10)) { const lot = l.slice(0, 200); await post('rgt_photos', {id, items: lot}); l.splice(0, lot.length); } });
    /** les photos d'un registre commencé : celles qui manquent seulement, trois à la fois ; déjà dans l'app (même empreinte) : reprise, jamais recopiée */
    async function envoiePhotos(id, manque, cle, total) {
        const {token} = await post('lot_begin', {count: manque.length, name: T('Photos du registre « {t} »', {t: X.R.titre}).slice(0, 80)}); let fait = total - manque.length, pris = 0; const t0 = Date.now(), debut = fait, rates = [], fini = dues.get(id) || dues.set(id, []).get(id);
        const dis = () => { const d = fait - debut, s = d >= 8 ? (Date.now() - t0) / d * (total - fait) / 1000 : 0; barre(fait, total, s > 20 ? T('{a} photos sur {b} · encore {temps}', {a: nb(fait), b: nb(total), temps: s > 90 ? pl(Math.round(s / 60), 'minute environ', 'minutes environ') : T('une minute environ')}) : T('{a} photos sur {b}', {a: nb(fait), b: nb(total)})); };
        dis();
        const un = async k => {
            const e = cle(k); if (!e) throw new Error('absente');
            if (e.media) { fini.push({k, media_id: e.media}); return; }
            let b = await e.blob(), name = e.name.split('/').pop(), u = null, sha = '';
            if (/\.(heic|heif|tiff?|bmp)$/i.test(name)) { const i = await bitmap(b), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); b = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); name = name.replace(/\.[^.]+$/, '.jpg'); } // les navigateurs ne montrent pas ces formats
            ({u, sha} = await hexa(b)); const [w, h] = M.imageSize(u) || [0, 0]; let mid = 0;
            if (sha) mid = Number((await post('lot_dup_check', {items: [{size: u.length, sha256: sha}]}))?.dups?.[sha]) || 0;
            const vu = mid > 0; if (!mid) mid = await envoieFichier(token, new Blob([u], {type: b.type || 'image/jpeg'}), name, e.name.includes('/') && /^p \d+\.jpg$/.test(name) ? e.name.replace(/\//g, ', ').replace(/\.jpg$/, '') : name.replace(/\.[^.]+$/, ''));
            fini.push({k, media_id: mid, nouveau: vu ? 0 : 1, w, h});
        };
        const lot = manque.slice(), bras = async () => { while (lot.length && !arret.on) { const k = lot.shift(); try { await un(k); } catch (e) { if (coupee(e)) stoppe(e); else rates.push(k); continue; } fait++; pris++; dis(); await dire(id).catch(stoppe); } };
        await Promise.all([bras(), bras(), bras()]); await dire(id, true).catch(stoppe); return {rates, pris};
    }
    /** une ligne telle qu'elle part au serveur ; la zone en % quand on connaît la photo, sinon en points (« !photo » : le serveur la convertit) */
    const LU = ['nom', 'prenom', 'rang', 'lecture', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'note'];
    const ligneLue = x => { const o = {photos: x.photos, coupe: x.coupe, plus: x.plus, src: x.src || 0}; for (const k of LU) if (x[k]) o[k] = x[k]; return o; };
    const tour = v => Math.round(v * 1000) / 1000;
    const enPct = (k, z) => { if (!z) return null; if (z.p) return [z.h, ...z.q].map(tour); const d = X.R.dim.get(k); return d ? [z.h / d[1] * 100, ...z.q.map((v, i) => v / d[i % 2] * 100)].map(tour) : null; };
    /** zones rangées par ligne : ligne → [[photo, zone]…] */
    const parLigne = (pos, ok) => { const m = new Map(); if (ok) for (const [k, l] of Object.entries(pos)) for (const z of l) { const o = m.get(z.l); if (o) o.push([k, z]); else m.set(z.l, [[k, z]]); } return m; };
    const zonesParLigne = () => { const m = new Map(); for (const [i, l] of parLigne(X.R.pos, X.R.fit > .5)) { const o = {}; for (const [k, z] of l) { const p = enPct(k, z); o[p ? k : '!' + k] = p || [z.h, ...z.q].map(tour); } m.set(i, o); } return m; };
    Object.assign(X, {ligneLue, enPct, parLigne, zonesParLigne, envoieFichier, hexa, barre, tour});
    const colsPlan = () => { const R = X.R, a = R.sh[R.main]; return {feuille: a?.name || '', cols: (a?.cols || []).map(c => ({c: c.c, name: c.name, field: c.field})), feuilles: R.sh.map(s => ({name: s.name, n: s.n, kind: s.kind}))}; };
    X.colsPlan = colsPlan;
    async function fabrique() {
        const R = X.R; if (X.occupe || !R.L.length) return; if (R.src === 'demo') { R.fait = true; draw(); $('fait').scrollIntoView({block: 'nearest'}); return; }
        if (!R.F.length) return A().toast(T('Il me faut au moins une photo : reviens à l’étape 1.'), 'error'); if (!R.titre.trim()) { $('nom').focus(); return A().toast(T('Donne un titre au recueil.'), 'error'); }
        X.occupe = true; arret.on = false; arret.pourquoi = ''; draw(); boutons('x'); barre(0, 1, T('Je prépare le recueil…'));
        try {
            const keys = R.F.flat(), type = X.box.querySelector('#rgt-type')?.value || 'autre';
            let id = X.attente?.R === R ? X.attente.id : 0; if (id) { const la = (await api('rgt_list')).registres.find(r => r.id === id); if (la?.etat === 'pret') return await finEnvoi(id, false, la); if (!la) id = 0; } // repris au même endroit ; déjà fait si seule la réponse s'était perdue ; de zéro s'il a été effacé ailleurs
            id = (await post('rgt_start', {id, titre: R.titre, cote: R.cote, recueil_id: R.rec?.id || 0, qui: R.qui, fichier: R.table?.name || R.name, cols: colsPlan(), pages: planPages(), chapitres: R.rec ? [] : planChapitres(), nomme: R.nomme, chap: R.chap, type, date: anneeDe(R.titre), n: R.L.length,
                photos: keys.map(k => { const p = R.P?.get(k); return {k, nom: fileOf(k)?.split('/').pop() || k, ...(p ? {nature: p.nature, texte: p.texte, nettete: p.nettete, dossier: p.dossier} : {})}; })})).id;
            X.attente = {id, keys, R}; await suiteEnvoi(id, keys);
        } catch (e) { echec(e); }
    }
    const anneeDe = t => /(?<!\d)(1\d{3}|20[0-2]\d)(?!\d)/.exec(t || '')?.[1] || '';
    async function suiteEnvoi(id, keys) { // aussi la reprise : seulement ce qui manque (X.attente dit où l'on en est jusqu'à la fin)
        const R = X.R, Z = zonesParLigne(), lot = 1000, nomDe = new Map(keys.map(k => [k, fileOf(k)])); await dire(id, true); const e = await api('rgt_reste', {id});
        for (let a = 0; a < R.L.length && e.lignes < e.attendues; a += lot) { barre(a, R.L.length, T('{a} noms sur {b}', {a: nb(a), b: nb(R.L.length)})); await post('rgt_lignes', {id, lignes: R.L.slice(a, a + lot).map(x => ({n: x.n ?? x.i, sure: x.sure, lu: ligneLue(x), z: Z.get(x.i) || {}, ...etatDe(x.i)}))}); if (arret.on) break; }
        if (!e.table && R.table?.blob && !arret.on) { try { const {u, sha} = await hexa(await R.table.blob()), vu = sha ? Number((await post('lot_dup_check', {items: [{size: u.length, sha256: sha}]}))?.dups?.[sha]) || 0 : 0, tk = vu ? '' : (await post('lot_begin', {count: 1, name: R.table.name.slice(0, 80)})).token; await post('rgt_table', {id, media_id: vu || await envoieFichier(tk, new Blob([u]), R.table.name, T('Tableau d’origine : {t}', {t: R.titre})), nouveau: vu ? 0 : 1}); } catch (x) { if (coupee(x)) throw x; A().toast(T('Le tableau d’origine n’a pas pu être gardé (format refusé) : ses lignes, elles, sont bien prises.'), 'error'); } }
        const manque = new Set(e.manque.map(m => m.k)), l = keys.filter(k => manque.has(k)); let r = {rates: []};
        if (l.length && !arret.on) r = await envoiePhotos(id, l, k => R.img.get(nomDe.get(k)), keys.length);
        if (l.length && !arret.on && !r.rates.length) r.rates = (await api('rgt_reste', {id})).manque.map(m => m.k); // une photo choisie dans l'app, puis supprimée ailleurs pendant l'envoi : on peut continuer sans elle
        if (arret.on) { X.occupe = false; draw(); barre(keys.length - manque.size + (r.pris || 0), keys.length, arret.pourquoi ? T('Arrêté : {err}. Ce qui est envoyé est gardé.', {err: arret.pourquoi}) : T('Arrêté. Ce qui est envoyé est gardé.')); boutons('r'); return accueil(); }
        if (r.rates.length) { X.occupe = false; draw(); barre(keys.length - r.rates.length, keys.length, T(r.rates.length > 1 ? '{n} photos ne passent pas : {liste}.' : 'Une photo ne passe pas : {liste}.', {n: nb(r.rates.length), liste: r.rates.slice(0, 8).join(', ') + (r.rates.length > 8 ? '…' : '')})); boutons('rs'); return accueil(); }
        await finEnvoi(id);
    }
    async function finEnvoi(id, sans, fait) { // fait : il l'était déjà
        barre(1, 1, T('J’écris le recueil…')); boutons(); const titre = X.attente?.R?.titre || X.R?.titre || '', r = fait || await post('rgt_build', {id, sans: sans ? 1 : 0}); X.occupe = false; X.attente = null; dues.delete(id); ext.rangerEnsemble?.fait?.('registre', r.id); ext.rangerTrouve?.neuf?.(); // ⌘K cherche dans ses noms tout de suite
        const mot = T('Le recueil « {t} » est fait : {n}.', {t: titre, n: pl(r.noms, 'nom', 'noms')}); sansBarre(); accueil();
        if (X.R?.src === 'base') { draw(); return void X.dit(mot, [T('Ouvrir'), () => ouvre({id: r.id}, 3)]); } // un autre registre est ouvert pendant l'envoi : on ne change pas sa page sous ses yeux
        await ouvre({id: r.id}, 3); X.dit(mot, () => defaire(true)); $('fait')?.scrollIntoView({block: 'nearest'}); accueil();
    }
    function echec(e) {
        const w = X.attente, err = String(e?.message || e).replace(/\s*\.$/, ''); X.occupe = false; draw();
        if ($('envoi')) { barre(0, 1, w ? T('Arrêté : {err}. Ce qui est envoyé est gardé.', {err}) : T('Ça s’est arrêté : {err}', {err})); boutons(w ? 'r' : ''); }
        A().toast(T('Le recueil n’est pas fait : {err}', {err}), 'error'); accueil();
    }
    async function reprend(sans) {
        const w = X.attente; if (!w || X.occupe) return; if (!sans && w.R === X.R) return fabrique();
        X.occupe = true; arret.on = false; arret.pourquoi = ''; draw(); boutons('x');
        try { if (sans) await finEnvoi(w.id, true); else await suiteEnvoi(w.id, w.keys); } catch (e) { echec(e); }
    }
    /** ↶ tout défaire : le recueil, son dépouillement, les noms et les photos ajoutées par cet envoi */
    async function defaire(vite) {
        const R = X.R; if (R.src === 'demo') { R.fait = false; draw(); return void X.dit(T('Le recueil de l’exemple est retiré.')); } if (R.src !== 'base') return; const id = R.reg.id, n = [...R.st.values()].length;
        const fais = async () => { await X.flush(); const r = await post('rgt_undo', {id}), old = X.brouillon; X.brouillon = null; if (old) { X.R = old; old.fait = false; X.step = 3; } else { vide(); X.step = 1; } draw(); A().toast(r.photos ? T('Le recueil est retiré, avec {n}.', {n: pl(r.photos, 'photo que l’envoi avait ajoutée', 'photos que l’envoi avait ajoutées')}) : T('Le recueil est retiré. Tes photos n’ont pas bougé.')); accueil(); };
        if (vite && !n) return fais();
        ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Défaire ce recueil ?'), submitLabel: '↶ ' + T('Tout défaire'), onSubmit: async () => { await fais(); return true; },
            body: `<p>${esc(T('Le recueil, son dépouillement et ses {n} s’en vont, avec les photos que l’envoi avait ajoutées (sauf celles qui servent ailleurs).', {n: pl(live().length, 'nom', 'noms')}))}</p>${n ? `<p><b>${esc(T('Tu as déjà vérifié {n} : ce travail part aussi.', {n: pl(n, 'nom', 'noms')}))}</b></p>` : ''}`});
    }

    /* ═════════ ouvrir un registre déjà dans l'app ═════════ */
    function deBase(d) {
        const g = d.registre, cols = g.cols?.cols || [], L = [], S = neuf(), pos = {}, moi = [];
        JSON.parse('[' + d.lignes.join(',') + ']').forEach((a, j) => {
            const [id, n, lu, fix, suivi, sure, etat, hors, ajout, z, zm, dp, pid, pname, non, viv] = a, i = j + 1, x = {i, id, n, src: lu.src || 0, photos: lu.photos || [], coupe: lu.coupe || [], sure, plus: {...lu.plus}, ajout: !!ajout, viv: !!viv, dp}; for (const k of LU) x[k] = lu[k] || '';
            L.push(x); S.ids.set(i, id); let touche = false; if (Object.keys(fix).length) { S.fix.set(i, {...fix}); touche = true; } if (suivi.length) { S.hist.set(i, suivi); touche = true; } if (etat) { S.st.set(i, etat); touche = true; } if (hors) { S.off.add(i); touche = true; } if (non.length) { S.non.set(i, non); touche = true; } if (pid) S.fiche.set(i, {id: pid, nom: pname});
            for (const [k, q] of Object.entries(z)) (pos[k] = pos[k] || []).push({l: i, h: q[0], q: q.slice(1), p: 1}); for (const [k, q] of Object.entries(zm)) { S.zfix.set(k + '|' + i, q ? {l: i, h: q[0], q: q.slice(1), p: 1} : null); touche = true; } if (touche || ajout) moi.push(i);
        });
        // une photo jamais envoyée, ou effacée depuis, n'est pas là : ses noms la disent manquante
        const la = d.photos.filter(p => p.media_id), files = la.map(p => p.k), by = new Map(); for (const p of la) if (p.page) by.set(p.page, [...(by.get(p.page) || []), p]);
        const F = [], pn = new Map(), pid = new Map(), pdp = new Map(); for (const p of d.pages) { const l = by.get(p.id); if (!l) continue; l.sort((a, b) => (b.media_id === p.best) - (a.media_id === p.best)); const f = l.map(x => x.k); F.push(f); if (p.nom) pn.set(f[0], p.nom); f.forEach(k => { pid.set(k, p.id); pdp.set(k, p.dp || ''); }); }
        const main = {i: 0, name: g.cols?.feuille || '', kind: 'lignes', main: true, n: L.length, cols: cols.map(c => ({...c, ex: []}))}, free = [...new Set([...cols.filter(c => !c.field).map(c => c.name), ...L.flatMap(x => Object.keys(x.plus))])];
        const P = new Map(d.photos.filter(p => p.info).map(p => [p.k, {fichier: p.nom, dossier: '', nature: '', texte: '', nettete: '', meme: [], plus: {}, ...p.info}]));
        const R = X.R = {...S, src: 'base', list: [], files, use: files, autres: 0, img: new Map(la.map(p => [p.k, {name: p.nom, media: p.media_id, filename: p.filename, blob: () => chercheBlob(p.filename), mini: p.thumbnail && p.thumbnail !== p.filename ? () => chercheBlob(p.thumbnail) : null}])), pos, posn: L.length, name: g.fichier, sh: [main], main: 0, L, orig: new Map(L.map(x => [x.i, x])), free, P: P.size ? P : null,
            titre: g.titre, cote: g.cote, chap: g.chap, nomme: g.nomme, qui: {q: '', nom: '', titre: '', an: '', ...g.qui}, fait: true, reg: g, rec: null, F, pn, pid, pdp, q: g.q || 'doute'};
        for (const p of d.photos) if (p.w && p.h) R.dim.set(p.k, [p.w, p.h]);
        R.lk = M.link(L, files); relie(); R.groups = M.groups(L, F, R.lk); zonesOk(); R.checks = M.checks(live(), R.lk, R.P); for (const i of moi) R.saved.set(i, JSON.stringify(etatDe(i, true)));
        R.depart = g.pos ? L.find(x => x.id === g.pos)?.i || 0 : 0; X.undo = []; return R;
    }
    async function ouvre(q, step = 4) {
        await X.flush(); if (X.R?.src === 'mine' && X.R.L.length && !X.R.fait) X.brouillon = X.R;
        const d = await api('rgt_get', q); if (!d.registre) return false; deBase(d); X.step = RO() ? 4 : step; if (!X.occupe) sansBarre(); draw(); return true;
    }
    X.ouvre = ouvre;

    /* ═════════ chaque geste est gardé tout de suite ═════════ */
    /** l'état d'une ligne : ce que l'utilisateur a fait (jamais ce que dit le tableau) */
    function etatDe(i, court) {
        const R = X.R, x = R.orig.get(i), o = {}; if (!x) return o; const f = R.fix.get(i); if (f && Object.keys(f).length) { o.moi = f; if (f.photos != null) o.mk = M.splitPhotos(f.photos, R.lk.have); } if (R.hist.get(i)?.length) o.suivi = R.hist.get(i); if (R.st.has(i)) o.etat = R.st.get(i); if (R.off.has(i)) o.hors = 1; if (R.non.get(i)?.length) o.non = R.non.get(i);
        const zm = {}; for (const k of new Set([...x.photos, ...x.coupe, ...photosDe(x), ...(R.zl2?.get(i) || [])])) { const z = R.zfix.get(k + '|' + i); if (z !== undefined) { const p = z === null ? null : enPct(k, z); if (z === null || p) zm[k] = p; } } if (Object.keys(zm).length) o.zm = zm;
        if (x.ajout) o.ajout = 1; return court ? {...o} : o;
    }
    X.etatDe = etatDe;
    let minuteur = 0, encours = null, pause = 0; const reglage = {};
    X.garde = () => { if (X.R?.src !== 'base' || RO()) return; clearTimeout(minuteur); minuteur = setTimeout(() => X.flush(), 350); };
    X.gardeReglage = o => { if (X.R?.src !== 'base' || RO()) return; Object.assign(reglage, o); clearTimeout(minuteur); minuteur = setTimeout(() => X.flush(), 600); };
    function aGarder() {
        const R = X.R, ks = new Set([...R.saved.keys(), ...R.fix.keys(), ...R.st.keys(), ...R.hist.keys(), ...R.off, ...R.non.keys(), ...[...R.zfix.keys()].map(k => Number(k.slice(k.lastIndexOf('|') + 1))), ...R.L.filter(x => x.ajout).map(x => x.i)]), rows = [], del = [];
        for (const i of ks) { if (!R.orig.has(i)) { if (R.ids.get(i)) del.push(i); continue; } const s = JSON.stringify(etatDe(i, true)); if ((R.saved.get(i) ?? '{}') !== s || (R.orig.get(i).ajout && !R.ids.get(i))) rows.push([i, s]); }
        return {rows, del};
    }
    X.flush = async ferme => { // ferme : la page se ferme, l'envoi doit lui survivre
        clearTimeout(minuteur); if (encours) { await encours; } const R = X.R; if (!R || R.src !== 'base' || RO()) return true;
        const {rows, del} = aGarder(), set = Object.keys(reglage).length ? {...reglage} : null, pos = R.sel && R.sel !== R.posDit ? R.sel : 0, q = R.q !== R.reg.q ? R.q : ''; if (!rows.length && !del.length && !set && !pos && !q) return true; for (const k of Object.keys(reglage)) delete reglage[k];
        const envoie = (async () => {
            try {
                let r = null; for (let a = 0; a === 0 || a < rows.length; a += 1500) { const l = rows.slice(a, a + 1500); r = await post('rgt_save', {id: R.reg.id, lignes: l.map(([i, s]) => { const x = R.orig.get(i), id = R.ids.get(i) || 0; return {i, id, ...JSON.parse(s), ...(id ? {} : {n: x.n ?? x.i, sure: x.sure, lu: ligneLue(x)})}; }), del: a ? [] : del.map(i => R.ids.get(i)), ...(a || !set ? {} : {set}), ...(a || !pos ? {} : {pos: R.ids.get(pos) || 0, posi: pos}), ...(a || !q ? {} : {q})}, ferme === true && l.length < 60); for (const [i, id] of Object.entries(r.ids || {})) { R.ids.set(Number(i), id); const x = R.orig.get(Number(i)); if (x) x.id = id; } l.forEach(([i, s]) => R.saved.set(i, s)); }
                del.forEach(i => { R.ids.delete(i); R.saved.delete(i); }); if (pos) R.posDit = pos; if (q) R.reg.q = q; pause = 0; return true;
            } catch (e) { if (set) for (const [k, v] of Object.entries(set)) if (!(k in reglage)) reglage[k] = v; if (!pause) A().toast(T('Ton dernier geste n’est pas encore gardé : {err}. Je réessaie.', {err: e.message || e}), 'error'); pause = Math.min(30000, (pause || 1500) * 2); minuteur = setTimeout(() => X.flush(), pause); return false; }
        })(); encours = envoie; const ok = await envoie; if (encours === envoie) encours = null; return ok;
    };
    window.addEventListener('beforeunload', e => { if (X.occupe) { e.preventDefault(); e.returnValue = ''; return; } if (X.R?.src === 'base') X.flush(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && X.R?.src === 'base') X.flush(true); });

    /* ═════════ l'accueil : les registres déjà commencés ═════════ */
    /** « 12 noms vérifiés sur 300, dont 2 corrigés · 3 à revoir » : la liste des registres et la barre de l'étape 4 disent pareil */
    X.compte = (n, f, d, N) => [T('{a} sur {b}', {a: pl(n, 'nom vérifié', 'noms vérifiés'), b: nb(N)}) + (f ? ', ' + T('dont {n}', {n: pl(f, 'corrigé', 'corrigés')}) : ''), d ? T('{n} à revoir', {n: nb(d)}) : ''].filter(Boolean).join(' · ');
    async function accueil() {
        const e = $('accueil'); if (!e) return; let l = []; try { l = (await api('rgt_list')).registres || []; } catch (_) { return void pret(); } if (!e.isConnected) return; pret(); X.liste = l;
        e.hidden = !l.length && !RO(); if (!l.length) { if (RO()) e.innerHTML = A().empty?.(T('Aucun registre pour l’instant')) || ''; return; }
        const ici = X.R?.src === 'base' ? X.R.reg.id : 0;
        e.innerHTML = `<h2>${esc(T('Tes registres'))}</h2><ul class="rgt-regs">${l.map(r => r.etat === 'envoi' && X.occupe && X.attente?.id === r.id ? `<li class="attend"><div><b>${esc(r.titre)}</b><small>${esc(T('L’envoi est en cours.'))}</small></div></li>` : r.etat === 'envoi' ? `<li class="attend"><div><b>${esc(r.titre)}</b><small>${esc(T('L’envoi s’est arrêté : {a} photos sur {b}. Redonne le même dossier : seules celles qui manquent partiront.', {a: nb(r.envoi.envoyees), b: nb(r.envoi.photos)}))}</small></div><div class="rgt-row"><button type="button" class="button small" data-rgt="reprend" data-id="${r.id}">${esc(T('Reprendre'))}</button><button type="button" class="button small secondary" data-rgt="jette" data-id="${r.id}">🗑 ${esc(T('Tout annuler'))}</button></div></li>` : r.etat !== 'pret' ? '' : `<li${r.id === ici ? ' class="ici"' : ''}><div><b>${esc(r.titre)}</b><small>${esc([X.compte(r.verifies, r.corriges, r.revoir, r.noms), r.cote].filter(Boolean).join(' · '))}</small><span class="rgt-av"><i data-large="${Math.round(r.verifies / Math.max(1, r.noms) * 100)}"></i></span></div><div class="rgt-row">${r.id === ici ? '' : `<button type="button" class="button small" data-rgt="continue" data-id="${r.id}">${esc(RO() ? T('Regarder') : r.verifies ? T('Continuer') : T('Vérifier'))}</button>`}${RO() ? '' : `<button type="button" class="button small secondary" data-rgt="maj" data-id="${r.id}">${esc(T('Mettre à jour'))}</button>`}<button type="button" class="button small secondary" data-open-recueil="${r.recueil_id}">📚 ${esc(T('Le recueil'))}</button></div></li>`).join('')}</ul>`;
        qa('.rgt-regs [data-large]').forEach(i => { i.style.width = i.dataset.large + '%'; });
    }
    X.accueil = accueil;
    /** reprendre un envoi coupé la veille : il faut redonner le dossier (le navigateur ne le garde pas) */
    async function reprendVieux(id) {
        const e = await api('rgt_reste', {id}); if (X.occupe) return; const w = X.attente; if (w?.id === id && (w.R || X.R.src === 'mine')) { if (w.R && w.R !== X.R) { await X.flush(); X.R = w.R; } X.step = 3; draw(); return reprend(); } // ses fichiers sont encore là
        const suite = () => { X.R.titre = e.titre; X.step = 3; X.attente = {id, keys: e.manque.map(m => m.k)}; draw(); reprend(); }, finir = !e.manque.length && e.lignes >= e.attendues; if (finir) { vide(); return suite(); } // tout était arrivé : il ne restait qu'à l'écrire
        ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Reprendre « {t} »', {t: e.titre}), submitLabel: T('Reprendre l’envoi'),
            body: `<p>${esc(T('Il manque {n}. Redonne le même dossier (ou le même .zip) : seules celles qui manquent partiront.', {n: pl(e.manque.length, 'photo', 'photos')}))}</p>${e.lignes < e.attendues ? `<p><b>${esc(T('Le tableau n’était pas arrivé en entier : redonne-le aussi.'))}</b></p>` : ''}<div class="rgt-row"><label class="rgt-l">${esc(T('Un dossier'))}<input type="file" name="d" webkitdirectory multiple></label><label class="rgt-l">${esc(T('Ou des fichiers'))}<input type="file" name="f" multiple accept=".zip,.pdf,image/*,.xlsx,.ods,.csv,.tsv,.json,.js"></label></div>`,
            onSubmit: async form => {
                const files = [...form.elements.d.files, ...form.elements.f.files]; if (!files.length) { A().toast(e.manque.length ? T('Choisis le dossier des photos.') : T('Il me faut aussi le tableau.'), 'error'); return false; }
                vide(); X.R.titre = e.titre; await take(files); if (e.lignes < e.attendues && !X.R.L.length) { A().toast(T('Il me faut aussi le tableau.'), 'error'); return false; }
                suite(); return true;
            }});
    }

    /* ═════════ l'écran ═════════ */
    function squelette() {
        const ro = RO(), champ = (id, t, x = '') => `<label${x}>${esc(t)}<input type="text" id="rgt-${id}" autocomplete="off"></label>`, op = (v, t) => `<option value="${v}">${esc(t)}</option>`, faq = (q, r) => `<details><summary>${esc(T(q))}</summary><p>${esc(T(r))}</p></details>`;
        const verif = `<div data-pan="4" hidden>
            <div class="rgt-haut">${ro ? '' : `<label class="rgt-l">${esc(T('Je vérifie'))}<select id="rgt-q"></select></label>`}<label class="rgt-l">${esc(ro ? T('Je cherche un nom') : T('Ou je cherche un nom'))}<input type="search" id="rgt-cher" placeholder="${esc(T('Dans toutes les photos'))}" autocomplete="off" spellcheck="false"><span class="rgt-tr" id="rgt-tr" hidden></span></label></div>
            ${ro ? '' : '<div class="rgt-av"><i id="rgt-av"></i></div>'}<p class="rgt-avt" id="rgt-av-t" role="status"></p><p class="rgt-note" id="rgt-est" hidden></p>
            <div class="rgt-v"><div class="rgt-g"><div class="rgt-vb"><span id="rgt-photos"></span><span id="rgt-ph"></span><span class="rgt-zo"><button type="button" class="button small secondary" data-zo="-" aria-label="${esc(T('Zoom arrière'))}">−</button><button type="button" class="button small secondary" data-zo="+" aria-label="${esc(T('Zoom avant'))}">+</button><button type="button" class="button small secondary" data-zo="tout">${esc(T('Toute la page'))}</button></span></div>
            <canvas id="rgt-cv" tabindex="0" aria-label="${esc(T('La photo, avec la zone du nom choisi'))}"></canvas><div class="rgt-zt" id="rgt-zt"></div></div>
            <div class="rgt-d"><canvas id="rgt-bande" aria-label="${esc(T('Le nom, redressé et agrandi'))}"></canvas><div id="rgt-carte"></div>
            <div class="rgt-liste"><h4 class="rgt-h" id="rgt-li-t"></h4><div class="rgt-li" id="rgt-li"></div>${ro ? '' : `<div class="rgt-row"><button type="button" class="button small secondary" data-rgt="page-ok" id="rgt-page-ok">✓ ${esc(T('Tous justes'))}</button><button type="button" class="button small secondary" data-rgt="neuf" id="rgt-neuf">＋ ${esc(T('Un nom oublié'))}</button></div>`}</div></div></div></div>`;
        if (ro) return `<section class="rgt-card" id="rgt-accueil" hidden></section><section class="rgt-card" id="rgt-outil" hidden><h3 class="rgt-t" id="rgt-titre"></h3><p class="rgt-note" id="rgt-sorte" hidden></p>${verif}</section><section class="rgt-card" id="rgt-regl" hidden></section>`;
        return `<section class="rgt-card" id="rgt-accueil" hidden></section>
        <section class="rgt-card" id="rgt-outil"><div class="rgt-et" id="rgt-et" role="group" aria-label="${esc(T('Les étapes'))}"></div><h3 class="rgt-t" id="rgt-titre"></h3><p class="rgt-note" id="rgt-sorte" hidden></p>
        <div data-pan="1"><div id="rgt-mine"><div class="rgt-depot" id="rgt-depot"><b>${esc(T('Dépose ici le tableau, et les photos ou le PDF'))}</b><div class="rgt-row"><button type="button" class="button" data-rgt="fic">${esc(T('Choisir des fichiers'))}</button><button type="button" class="button secondary" data-rgt="dos">${esc(T('Choisir un dossier'))}</button><button type="button" class="button secondary" data-rgt="app">📷 ${esc(T('Photos déjà dans l’app'))}</button><button type="button" class="button secondary" data-rgt="colle">📋 ${esc(T('Coller un tableau'))}</button></div><p>${esc(T('Tout est lu sur ton ordinateur : rien ne part sur Internet, et rien n’est écrit dans l’app avant « Fabriquer le recueil ».'))}</p></div>
            <input type="file" id="rgt-in" multiple hidden accept=".zip,.pdf,.xlsx,.xlsm,.ods,.csv,.tsv,.txt,.json,.js,.jpg,.jpeg,.png,.webp,.gif,.avif,.heic,.heif,.tif,.tiff,.bmp"><input type="file" id="rgt-ind" webkitdirectory multiple hidden></div>
            <p id="rgt-dans" class="rgt-note" hidden>${esc(T('Ses photos et son tableau sont dans l’app. Un tableau corrigé ou complété se donne à l’étape 5.'))}</p><p id="rgt-lu" role="status"></p><p class="rgt-note rgt-la" id="rgt-la" hidden></p><div class="rgt-3" id="rgt-boites"></div>
            <div class="rgt-row"><button type="button" class="button small secondary" data-rgt="demo">🧪 ${esc(T('Essayer avec un exemple'))}</button><button type="button" class="button small secondary" data-rgt="raz" id="rgt-raz" hidden></button></div>
            <div class="rgt-form" id="rgt-qui"><label>${esc(T('Qui l’a fait ?'))}<select id="rgt-par" data-par="q">${op('livre', T('Un livre ou une revue'))}${op('gens', T('Quelqu’un'))}${op('asso', T('Une association'))}${op('ia', T('Une IA'))}${op('moi', T('Moi'))}${op('', T('Je ne sais pas'))}</select></label><label><span id="rgt-part"></span><input type="text" data-par="nom" id="rgt-parn" maxlength="200" autocomplete="off"></label><label>${esc(T('Année'))}<input type="text" data-par="an" id="rgt-para" maxlength="40" autocomplete="off"></label><label>${esc(T('Titre'))}<input type="text" data-par="titre" id="rgt-parti" maxlength="300" autocomplete="off"></label></div>
            <details class="rgt-adv"><summary>${esc(T('Personne n’a encore relevé les noms ?'))}</summary><ul><li>${H('{qui}, dans l’app : la photo à gauche, les noms à droite (« ⇆ Côte à côte », dans un recueil).', {qui: `<b>${esc(T('Toi'))}</b>`})}</li><li>${H('{qui} : envoie-lui les titres du tableau, il remplit une ligne par nom.', {qui: `<b>${esc(T('Quelqu’un'))}</b>`})}</li><li>${H('{qui} : la consigne lui demande le même tableau, et la zone de chaque nom.', {qui: `<b>${esc(T('Une IA'))}</b>`})}</li></ul><div class="rgt-row"><button type="button" class="button small secondary" data-rgt="titres">📋 ${esc(T('Copier les titres du tableau'))}</button><button type="button" class="button small secondary" data-rgt="consigne">📋 ${esc(T('Copier la consigne pour une IA'))}</button></div></details></div>
        <div data-pan="2" hidden><p id="rgt-cols-dit" class="rgt-note"></p><div class="rgt-two"><div><h4 class="rgt-h">${esc(T('Les feuilles du fichier'))}</h4><div class="rgt-fs" id="rgt-feuilles" role="radiogroup" aria-label="${esc(T('La feuille qui contient les noms'))}"></div></div><div><h4 class="rgt-h">${esc(T('Ce que contient chaque colonne'))}</h4><div id="rgt-cols"></div></div></div></div>
        <div data-pan="3" hidden><p class="rgt-note" id="rgt-fait" hidden>✓ ${H('{fait} Tu peux encore tout changer.', {fait: `<b>${esc(T('Le recueil est fait.'))}</b>`})} <button type="button" class="button small secondary" data-rgt="ouvre-recueil">📚 ${esc(T('Ouvrir le recueil'))}</button><button type="button" class="button small secondary" data-rgt="ouvre-digest">📑 ${esc(T('Ouvrir le dépouillement'))}</button><button type="button" class="button small secondary" data-rgt="defaire">↶ ${esc(T('Annuler'))}</button></p>
            <div class="rgt-envoi" id="rgt-envoi" hidden><div class="rgt-av" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="rgt-envoi-b"></i></div><p class="rgt-avt" id="rgt-envoi-t" role="status"></p><div class="rgt-row"><button type="button" class="button small secondary" data-rgt="arret" id="rgt-envoi-x">✕ ${esc(T('Arrêter'))}</button><button type="button" class="button small" data-rgt="relance" id="rgt-envoi-r" hidden>${esc(T('Reprendre'))}</button><button type="button" class="button small secondary" data-rgt="sans" id="rgt-envoi-s" hidden>${esc(T('Continuer sans elles'))}</button></div></div>
            <div class="rgt-form">${champ('nom', T('Titre du recueil'), ' class="w"')}${champ('cote', T('Cote'))}<label>${esc(T('Chapitres'))}<select id="rgt-chap"></select></label><label>${esc(T('Nom des pages'))}<select id="rgt-nomme">${op('ordre', T('Page 1, 2, 3…'))}${op('photo', T('Numéro de la photo'))}${op('texte', T('Ce que montre la photo'))}</select></label></div>
            <p id="rgt-res"></p><div class="rgt-pages" id="rgt-pages"></div><h4 class="rgt-h">${esc(T('À regarder à l’étape suivante'))}</h4><ul id="rgt-chk"></ul></div>
        ${verif}
        <div data-pan="5" hidden><p>${H('Le tableau a été corrigé ou complété depuis ? Donne le nouveau ici. L’app montre ce qui change, tu choisis, et {jamais}.', {jamais: `<b>${esc(T('une ligne que tu as corrigée n’est jamais remplacée sans ton accord'))}</b>`})}</p>
            <div class="rgt-row"><button type="button" class="button" data-rgt="maj-ex" id="rgt-maj-ex">${esc(T('Essayer avec le tableau relu de l’exemple'))}</button><button type="button" class="button" data-rgt="maj-f" id="rgt-maj-f">⤒ ${esc(T('Donner un tableau plus récent'))}</button><button type="button" class="button small secondary" data-rgt="maj-undo" id="rgt-maj-undo" hidden></button><input type="file" id="rgt-in2" multiple hidden accept=".xlsx,.xlsm,.ods,.csv,.tsv,.txt,.json,.js"></div><div id="rgt-maj-r" hidden></div>
            <h4 class="rgt-h">${esc(T('Rendre tes corrections'))}</h4><p><span id="rgt-env"></span> ${esc(T('Envoie-les à la personne qui a fait le relevé, ou colle-les dans ta conversation avec l’IA. Le tableau corrigé, lui, contient tous les noms et tes corrections ; dans l’Excel, une feuille « Zones » donne aussi la place de chacun.'))}</p><div class="rgt-row"><button type="button" class="button secondary" data-rgt="corr">📋 ${esc(T('Copier mes corrections'))}</button><button type="button" class="button secondary" data-rgt="xlsx">⤓ ${esc(T('Le tableau corrigé (Excel)'))}</button><button type="button" class="button secondary" data-rgt="csv">⤓ ${esc(T('Le tableau corrigé (CSV)'))}</button><button type="button" class="button secondary" data-rgt="origine" id="rgt-origine" hidden>⤓ ${esc(T('Le tableau d’origine, sans retouche'))}</button></div></div>
        <textarea id="rgt-copie" rows="8" hidden aria-label="${esc(T('Le texte à copier'))}"></textarea>
        <div class="rgt-bas"><button type="button" class="button secondary" data-rgt="prec" id="rgt-prec">← ${esc(T('Retour'))}</button><button type="button" class="button" data-rgt="suiv" id="rgt-suiv"></button></div></section>
        <section class="rgt-card" id="rgt-regl"><h2>⚙️ ${esc(T('Réglages'))}</h2><div class="rgt-form"><label>${esc(T('La zone est montrée'))}<select data-o="montre">${op('surligne', T('Surlignée'))}${op('cadre', T('Encadrée'))}${op('sombre', T('Le reste assombri'))}</select></label><label>${esc(T('Couleur'))}<input type="color" data-o="couleur" value="#ffd400"></label></div>
            <div class="rgt-ck"><label><input type="checkbox" data-o="zoom"> ${esc(T('Zoomer sur le nom'))}</label><label><input type="checkbox" data-o="auto"> ${esc(T('Passer seul au nom suivant'))}</label><label><input type="checkbox" data-o="noms"> ${esc(T('Montrer toutes les zones de la photo'))}</label></div>
            <details class="rgt-adv"><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><div class="rgt-form"><label>${esc(T('Lignes tirées au hasard'))}<select data-o="n">${OK.n.map(n => op(n, n)).join('')}</select><small>${esc(T('Plus il y en a, plus l’estimation est précise, mais c’est plus long.'))}</small></label><label>${esc(T('Zone plus haute'))}<input type="range" data-o="marge" min="0" max="100" step="5"><small>${esc(T('Utile quand les lettres dépassent, mais la ligne d’à côté peut entrer dans la zone.'))}</small></label>
            <label class="w">${esc(T('Quand un tableau plus récent arrive'))}<select data-o="maj">${op('moi', T('Garder mes corrections, et me montrer le reste'))}${op('tout', T('Me demander aussi pour chaque ligne corrigée'))}${op('neuves', T('Ajouter seulement les lignes nouvelles'))}</select><small>${esc(T('Garder est le plus rapide ; demander laisse voir si le nouveau tableau a raison.'))}</small></label><label class="w">${esc(T('Photos du même jour, même page'))}<select data-o="reunir">${op('oui', T('Les réunir : prises 1, 2, 3… de la même page'))}${op('non', T('Une page par photo'))}</select><small>${esc(T('Réunies, le recueil est plus court ; séparées, rien n’est rapproché à ta place. Vaut avant de fabriquer le recueil.'))}</small></label><label class="w">${esc(T('Quelle prise montrer d’abord'))}<select data-o="prise">${op('page', T('Celle qui montre le plus de noms'))}${op('nette', T('La plus nette'))}${op('une', T('La première'))}</select><small>${esc(T('La plus nette se lit mieux, mais elle peut couper le bord de la page.'))}</small></label><label>${esc(T('Sorte de dépouillement'))}<select id="rgt-type">${[['autre', 'Autre'], ['recensement', 'Recensement'], ['liste_prisonnier', 'Liste prisonnier'], ['fiche_militaire', 'Fiche militaire'], ['table_decennale', 'Table décennale'], ['naissance', 'Naissance'], ['bapteme', 'Baptême'], ['mariage', 'Mariage'], ['deces', 'Décès'], ['succession', 'Succession'], ['prison', 'Prison']].map(([k, t]) => op(k, T(t))).join('')}</select><small>${esc(T('Pour le retrouver dans Listes › Dépouillements. Se choisit avant de fabriquer.'))}</small></label></div>
            <div class="rgt-row"><button type="button" class="button small secondary" data-rgt="depart">↺ ${esc(T('Remettre comme au départ'))}</button></div></details></section>
        <section class="rgt-card" id="rgt-savoir"><details class="rgt-adv"><summary>${esc(T('Et après, dans l’app'))}</summary><ul>
            <li>${esc(T('Le recueil est dans Listes › Recueils, avec ses pages, ses chapitres et ses prises. Tes photos restent les mêmes : rien n’est copié deux fois.'))}</li><li>${esc(T('Chaque nom devient une ligne du dépouillement, avec sa zone. Tu le cherches n’importe où dans l’app, la photo s’ouvre sur lui.'))}</li><li>${esc(T('Toutes tes colonnes restent avec le nom, même celles que l’app ne connaît pas.'))}</li><li>${esc(T('« Peut-être ta fiche ? » : l’app compare avec ton arbre et te le demande. Tu dis oui : la zone devient l’identification de cette personne sur la photo. Tu dis non : elle ne le redemande plus.'))}</li><li>${esc(T('L’app ne crée jamais de fiche toute seule.'))}</li><li>${esc(T('Tu t’arrêtes quand tu veux : l’app se souvient où tu en étais.'))}</li></ul></details>
            <details class="rgt-adv"><summary>${esc(T('Les garde-fous'))}</summary><ul><li>${esc(T('Rien n’est écrit avant « Fabriquer le recueil », et tout s’annule d’un clic.'))}</li><li>${esc(T('Rien ne part sur Internet : le tableau et les photos sont lus sur ton ordinateur.'))}</li><li>${esc(T('Le tableau d’origine est gardé avec le recueil, sans retouche.'))}</li><li>${esc(T('Un fichier reçu est seulement lu : aucun programme qu’il contiendrait n’est lancé.'))}</li><li>${esc(T('Une personne peut-être vivante est signalée, et reste cachée aux invités.'))}</li><li>${esc(T('Un invité ou la borne peut chercher et regarder, jamais corriger.'))}</li></ul></details>
            <details class="rgt-adv"><summary>❓ ${esc(T('Des questions'))}</summary><div class="rgt-faq">${faq('Quels fichiers puis-je donner ?', 'Des photos (jpg, png, webp, heic, tiff), un dossier, un .zip ou le PDF d’un livre numérisé, et un tableau Excel (.xlsx), LibreOffice (.ods) ou CSV. Si on t’a fait un petit site, zippe son dossier : l’app y prend les photos et la zone de chaque nom.')}${faq('Mes photos sont déjà dans l’app : dois-je les redonner ?', 'Non, si elles ont gardé leur nom de fichier. Donne seulement le tableau : l’app te montre les photos qu’il cite et qu’elle a déjà. Tu les prends, ou tu ajoutes les noms au recueil où elles sont.')}${faq('Faut-il tout vérifier ?', 'Non. Commence par les lignes douteuses, puis tire-en quelques-unes au hasard : l’app estime combien de lignes sont justes dans tout le registre. Les autres restent marquées « pas encore vérifiée ».')}${faq('J’ai photographié deux fois la même page le même jour.', 'Ce sont deux prises de la même page. L’app les réunit et montre d’abord la meilleure. Une campagne, elle, sert quand tu reviens photographier le registre plus tard.')}${faq('Et si l’app a réuni deux pages différentes ?', 'Touche la page, puis « Ce n’est pas la même page ». Pour réunir deux pages, touche l’une et choisis l’autre.')}${faq('La zone n’est pas au bon endroit.', '« Déplacer la zone » : tire le cadre ou ses poignées. « La redessiner » : trace un cadre autour du nom.')}${faq('Les zones ne sont pas données.', 'L’app cherche les lignes d’écriture et propose une zone pour chaque nom, à vérifier. Tu peux aussi les dessiner toi-même.')}${faq('La même faute revient partout.', 'Corrige-la une fois : l’app propose de corriger les autres lignes écrites pareil.')}${faq('Si je mets à jour, est-ce que je perds mes corrections ?', 'Non. Quand le nouveau tableau dit autre chose que toi, l’app te montre les deux et garde la tienne tant que tu ne choisis pas l’autre.')}${faq('À qui est le relevé d’un livre ?', 'Il reste celui de son auteur : l’app garde son nom avec chaque nom relevé. Garde-le pour toi, ou demande-lui avant de le partager.')}</div></details></section>`;
    }
    const montreReglages = () => qa('[data-o]').forEach(i => { const v = O[i.dataset.o]; if (i.type === 'checkbox') i.checked = !!v; else if (i.value !== String(v)) i.value = String(v); });

    /** la partie, appelée par app-ranger-trouve.js ; opts : {recueil} {registre} {ligne} {digest} {maj: 1} {exemple: 1} {fichiers: [File], qui: {q, nom, titre, an}} {recueil, fichiers} */
    async function render(box, opts = {}, ctx = {}) {
        lisReglages(); X.box = box; X.ctx = ctx; box.classList.add('rgt'); box.innerHTML = squelette(); attente(); montreReglages(); brancher(box); X.ecran?.();
        const q = opts.registre ? {id: opts.registre} : opts.ligne ? {ligne: opts.ligne} : opts.digest ? {digest: opts.digest} : opts.recueil ? {recueil: opts.recueil} : null;
        if (opts.recueil && opts.fichiers?.length && !RO()) { // un tableau donné pour un recueil déjà là (🗂 Tout d'un coup) : il a ses noms → la mise à jour, ligne par ligne ; sinon ses photos et ce tableau
            vide(); X.step = 1; draw(); await take(opts.fichiers); const R = X.R;
            try { if (await ouvre({recueil: opts.recueil}, 5)) { X.brouillon = null; $('outil').hidden = false; if (R.list.length) X.nouveau(R.list, R.name, R.recu, R.table?.blob); } else await avecRecueil(opts.recueil, R.list.length ? R : null); } catch (e) { A().toast(e.message || String(e), 'error'); }
            return void accueil();
        }
        if (q) {
            try { if (await ouvre(q, opts.maj ? 5 : opts.etape || 4)) { $('outil').hidden = false; if (opts.ligne) { const x = X.R.L.find(x => x.id === Number(opts.ligne)); if (x) { X.R.mode2 = true; X.montre(x.i); } } accueil(); return; } } catch (e) { A().toast(e.message || String(e), 'error'); }
            if (opts.recueil && !RO()) { try { await avecRecueil(opts.recueil); return void accueil(); } catch (e) { A().toast(e.message || String(e), 'error'); } }
        }
        if (RO()) { X.R = null; return void accueil(); }
        if (opts.fichiers?.length) { vide(); Object.assign(X.R.qui, opts.qui || {}); X.step = 1; draw(); accueil(); return void await take(opts.fichiers); } // une longue liste de noms, venue de « Un document »
        if (opts.exemple) { await exemple(); return void accueil(); }
        if (!X.R || (X.R.src === 'base' && !X.R.L.length)) vide(); else if (X.R.src === 'base') { const id = X.R.reg.id; X.R = null; try { if (!await ouvre({id}, X.step)) vide(); } catch (_) { vide(); X.step = 1; } }
        draw(); accueil();
    }
    X.render = render;
    /** « ⤒ Ajouter un relevé des noms » à un recueil qui existe déjà : ses photos, ses pages */
    async function avecRecueil(id, T0 = null) { // T0 : le tableau déjà lu
        const D = await api('recueil', {id}), imgs = D.images.filter(i => i.media_type === 'image' || M.IMG.test(i.filename)), by = new Map(), img = new Map(), k2 = new Map(), pris = new Set(), num = new Map();
        // deux photos au même titre : la seconde s'appelle « titre (2) »
        for (const i of imgs) { const cand = [i.title, i.filename].filter(Boolean); let n = ficheMedia({id: i.media_id, title: i.title, filename: i.filename, thumbnail: i.thumbnail}, null, cand[0]); const nom = M.photoKey(n.name) ? n.name.replace(M.IMG, '') : 'photo'; for (let j = num.get(nom) || 0; !j || !M.photoKey(n.name) || pris.has(M.photoKey(n.name)); num.set(nom, j)) n = {...n, name: ++j > 1 ? `${nom} (${j}).jpg` : nom + '.jpg'}; const k = M.photoKey(n.name); pris.add(k); img.set(n.name, n); k2.set(i.id, k); if (i.page_id) by.set(i.page_id, [...(by.get(i.page_id) || []), i]); }
        const rec = {id, titre: D.recueil.title, cote: D.recueil.reference || '', pages: D.pages.map(p => ({id: p.id, nom: p.label || '', k: (by.get(p.id) || []).sort((a, b) => (b.id === p.shown_image_id) - (a.id === p.shown_image_id)).map(i => k2.get(i.id))})).filter(p => p.k.length)};
        make('mine', T0?.list || [], [...img.keys()], T0?.posn ? T0.recu : null, T0?.name || '', {img, rec, titre: rec.titre, cote: rec.cote, ...(T0 ? {table: T0.table, qui: T0.qui, recu: T0.recu} : {})}); memes(T0); accorde(); X.step = 1; draw(); const e = $('lu'); if (e) e.textContent = T0 ? T('Les photos du recueil sont là, et le tableau est lu.') : T('Les photos du recueil sont là. Donne maintenant le tableau des noms.');
    }

    /* ═════════ les gestes ═════════ */
    const GESTES = {
        prec: () => go(X.step - 1), suiv: () => (X.step === 3 && !X.R.fait ? fabrique() : go(X.step + 1)), fic: () => $('in').click(), dos: () => $('ind').click(), app: deApp, colle, demo: exemple,
        raz: () => { X.brouillon = X.attente = null; vide(); X.step = 1; draw(); $('lu').textContent = ''; sansBarre(); accueil(); }, toutes: () => { X.toutes = true; recueil(); }, defaire: () => defaire(false), arret: () => { arret.on = true; $('envoi-t').textContent = T('Je finis la photo en cours…'); }, relance: () => reprend(), sans: () => reprend(true),
        titres: () => X.copie([T('Photo'), T('N° de page'), T('Rang sur la photo'), T('Nom', {ctx: 'surname'}), T('Prénom'), T('Âge'), T('Lieu'), T('Métier'), T('Lecture (sûre ou douteuse)'), T('Note')].join('\t'), T('Les titres sont copiés : colle-les dans un tableur, une ligne par nom.')),
        consigne: () => X.copie(X.consigne(), T('La consigne est copiée : colle-la dans ta conversation avec l’IA, avec tes photos.')),
        'ouvre-recueil': () => ext.openRecueil?.(X.R.reg.recueil_id), 'ouvre-digest': () => ext.openDepouillement?.(X.R.reg.archive_digest_id),
        continue: async b => { await ouvre({id: b.dataset.id}, 4); $('outil').hidden = false; $('outil').scrollIntoView({block: 'start'}); accueil(); }, maj: async b => { await ouvre({id: b.dataset.id}, 5); $('outil').scrollIntoView({block: 'start'}); accueil(); },
        reprend: b => reprendVieux(Number(b.dataset.id)), jette: b => { // un envoi arrêté : ce qui est déjà parti s'en va, donc on demande
            const id = Number(b.dataset.id), fais = async () => { await post('rgt_undo', {id}); if (X.attente?.id === id) { X.attente = null; sansBarre(); } A().toast(T('L’envoi est annulé : ses photos sont retirées, rien n’a été rangé.')); accueil(); return true; };
            if (!X.liste?.find(r => r.id === id)?.envoi?.envoyees) return fais();
            ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Annuler cet envoi ?'), submitLabel: '🗑 ' + T('Tout annuler'), onSubmit: fais, body: `<p>${esc(T('L’envoi sera effacé, avec les photos qu’il avait ajoutées. Pour recommencer, il faudra tout redonner.'))}</p>`});
        },
        depart: () => { const was = {...O}; Object.assign(O, DEF); gardeReglages(); montreReglages(); if (X.R.src === 'mine') analyse(); draw(); X.dit(T('Les réglages sont comme au départ.'), () => { Object.assign(O, was); gardeReglages(); montreReglages(); if (X.R.src === 'mine') analyse(); draw(); }); },
    };
    X.GESTES = GESTES;
    function brancher(box) {
        if (box._rgt) return; box._rgt = true;
        box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.et) return void (X.occupe || go(Number(b.dataset.et), false)); if (b.dataset.page) return void page(b.dataset.page); const g = b.dataset.rgt && GESTES[b.dataset.rgt]; if (g) Promise.resolve(g(b)).catch(x => A().toast(x.message || String(x), 'error')); });
        box.addEventListener('change', e => {
            const t = e.target, R = X.R;
            if (t.dataset.par) { R.qui[t.dataset.par] = t.value.trim(); if (t.dataset.par === 'q') qui(); X.gardeReglage({qui: {...R.qui}}); return; }
            if (t.id === 'rgt-in' || t.id === 'rgt-ind') { const f = [...t.files]; t.value = ''; if (f.length) take(f); return; }
            if (t.name === 'rgt-feuille') { R.main = Number(t.value); R.chap = null; analyse(); return draw(); }
            if (t.dataset.col) { const c = R.sh[R.main].cols; c.forEach(o => { if (o.field === t.value && t.value && t.value !== '-') o.field = ''; }); c[t.dataset.col].field = t.value; analyse(); return draw(); }
            if (t.id === 'rgt-chap') { const was = R.chap; R.chap = t.value; recueil(); if (R.src === 'base') gardePages(true).then(() => X.dit(T('Le sommaire du recueil est refait.'), async () => { X.R.chap = was; await gardePages(true); if (X.step === 3) recueil(); })); return; }
            if (t.id === 'rgt-nomme') { const was = {n: R.nomme, pn: new Map(R.pn)}, nomA = (f, m) => (m === 'photo' ? T('Photo {k}', {k: f[0]}) : m === 'texte' && R.P?.get(f[0])?.texte ? R.P.get(f[0]).texte.replace(/, (en entier|floue)$/, '') : ''); if (R.src === 'base') R.F.forEach(f => { if (R.pn.get(f[0]) === nomA(f, was.n)) R.pn.delete(f[0]); }); R.nomme = t.value; recueil(); if (R.src === 'base') gardePages().then(() => X.dit(T('Les pages ont changé de nom.'), async () => { X.R.nomme = was.n; X.R.pn = was.pn; await gardePages(); if (X.step === 3) recueil(); })); return; }
            if (t.id === 'rgt-nom' && R.src === 'base' && !R.titre.trim()) { R.titre = R.reg.titre; t.value = R.titre; }
            if (t.dataset.o) { const k = t.dataset.o; O[k] = t.type === 'checkbox' ? t.checked : k === 'n' || t.type === 'range' ? Number(t.value) : t.value; gardeReglages(); if (k === 'reunir' || k === 'prise') { if (R.src !== 'base') { R.main2 = false; derive(); draw(); } return; } if (X.step === 4) { if (k === 'n') { R.at = 0; X.verifier(); } else X.repeint?.(); } if (X.step === 5 && k === 'maj') X.jour(); }
        });
        box.addEventListener('input', e => { const t = e.target, R = X.R; if (t.id === 'rgt-nom') { R.titre = t.value; if (t.value.trim()) X.gardeReglage({titre: t.value.trim()}); } if (t.id === 'rgt-cote') { R.cote = t.value; X.gardeReglage({cote: t.value.trim()}); } if (t.dataset.o === 'couleur' || t.dataset.o === 'marge') { O[t.dataset.o] = t.type === 'range' ? Number(t.value) : t.value; if (X.step === 4) X.repeint?.(); } });
        for (const n of ['dragover', 'dragenter']) box.addEventListener(n, e => { const d = e.target.closest?.('#rgt-depot'); if (d && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); e.stopPropagation(); d.classList.add('on'); } });
        box.addEventListener('dragleave', e => { if (e.target.id === 'rgt-depot') e.target.classList.remove('on'); });
        box.addEventListener('drop', async e => { const d = e.target.closest?.('#rgt-depot'); if (!d) return; e.preventDefault(); e.stopPropagation(); d.classList.remove('on'); const f = await depose(e.dataTransfer); if (f.length) take(f); });
    }
    ext.rangerParts = ext.rangerParts || {};
})();
