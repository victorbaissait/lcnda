/* LCNDA — 💡 Idées inattendues, suite (lot « a ») : les écrans 1/2, chargés à la demande (LCNDA_LAZY « inattendues2a »).
 *  🎬 Ma vidéothèque — les vidéos des médias, rangées par année, par personne, par lieu ; chapitres ; « qui est à l'écran » relié aux
 *     fiches ; reprise là où on s'était arrêté (comme l'épisode d'un podcast). La sœur de « 🎵 Ma musique » : même allure.
 *  📖 Ma liseuse — EPUB et PDF : bibliothèque, marque-pages, surlignage, notes, mode nuit, taille du texte ; « son livre de chevet ».
 *     EPUB : lu avec zip.js (assets/vendor/zipjs, BSD-3-Clause) ; chaque chapitre est RECONSTRUIT balise par balise (liste fermée) :
 *     jamais un script du livre, jamais un « on… = », jamais une image ou une feuille de style venue d'Internet. Un livre protégé
 *     contre la copie ne s'ouvre pas (on le dit). PDF : pdf.js (assets/vendor/pdfjs, Apache-2.0), sans eval.
 *  📚 Le wiki de la famille — des pages libres, [[liens]] entre elles, « @personne », « pages qui en parlent » (et « Cité dans » sur la fiche).
 *  ✍️ L'atelier du roman familial — plan en actes et scènes, personnages tirés de l'arbre, chronologie vérifiée (« il avait 12 ans »),
 *     versions ; ne rédige rien à ta place. 🔒 Jamais en consultation.
 *  ext.i2a = {render, pages, h (les aides), ready}. Le reste : heritage-inattendues-2a-b.js. Essai : tests/test-inattendues-2a.js */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = () => window.LCNDA_I2A_CORE;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const GUEST = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-lan-guest');
    const RO = () => document.body.classList.contains('is-kiosk') || GUEST() || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A().toast?.(m, k);
    const get = (op, q = {}) => A().api('i2a', {op, ...q});
    const post = async (op, body = {}) => { const r = await A().api('i2a_write', {}, {method: 'POST', body: {op, ...body}}); return r?.result ?? r ?? {}; };
    async function multipart(fields, file) {
        const st = A().state || {}, fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v))); fd.append('csrf', st.csrf || ''); if (file) fd.append('file', file, file.name);
        const r = await fetch('api.php?action=i2a_write', {method: 'POST', body: fd, credentials: 'same-origin', headers: {'X-CSRF-Token': st.csrf || '', Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
        const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
        return j;
    }
    /** ↶ Annuler (jamais « es-tu sûr ? ») */
    const undo = (msg, fn, after) => (A().undoToast ? A().undoToast(msg, {undo: async () => { try { await fn(); } catch (e) { toast(e.message, 'error'); } if (after) after(); }}) : toast(msg, 'success'));
    const roStop = () => { if (RO()) { toast(T('Mode consultation : on regarde, on ne change rien.'), 'error'); return true; } return false; };
    /** une case empilée : ✓ avantage · ✗ inconvénient */
    const box = (name, value, title, plus, minus, checked) => `<label class="i2a-choice"><input type="radio" name="${esc(name)}" value="${esc(value)}"${checked ? ' checked' : ''}><span><b>${esc(T(title))}</b><small>${plus ? `✓ ${esc(T(plus))}` : ''}${minus ? ` · ✗ ${esc(T(minus))}` : ''}</small></span></label>`;
    const adv = inner => `<details class="i2a-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${inner}</details>`;
    const dlg = o => ext.openDialog(o);
    const pickPersons = (name, value = [], multiple = true) => (window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name, kind: 'person', multiple, value}) : `<input name="${esc(name)}" value="${esc([].concat(value).join(','))}">`);
    const idsOf = v => String(v || '').split(',').map(Number).filter(x => x > 0);
    const openPerson = id => A().openPersonById?.(Number(id));
    const ws = () => document.getElementById('workspace');
    const here = (key, token) => token === A().state?.workspaceToken && A().state?.module === 'listes' && A().state?.listType === key;
    const head = (title, help, actions = []) => (UI().pageHeader ? UI().pageHeader({title: T(title), where: T('Listes'), help: esc(T(help)), actions}) : `<h2>${esc(T(title))}</h2>`);
    const empty = (t, icon) => (A().empty ? A().empty(T(t), {icon}) : `<p class="muted">${esc(T(t))}</p>`);
    const spin = t => (UI().spinner ? UI().spinner(T(t)) : esc(T(t)));
    const fmtT = s => { s = Math.max(0, Math.round(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
    const parseT = s => { const p = String(s || '').trim().split(':').map(Number); if (p.some(n => !Number.isFinite(n))) return NaN; return p.reduce((a, n) => a * 60 + n, 0); };
    const lang = () => document.documentElement.lang || 'fr';
    const H = {A, UI, T, esc, RO, GUEST, toast, get, post, multipart, undo, roStop, box, adv, dlg, pickPersons, idsOf, openPerson, ws, here, head, empty, spin, fmtT, lang};
    const pages = {};

    /* ═════════ 🎬 Ma vidéothèque ═════════ */
    const V = {view: 'all', q: '', data: null, cur: 0};
    const VIEWS = [['all', '🎬', 'Toutes'], ['year', '📅', 'Par année'], ['person', '👤', 'Par personne'], ['place', '📍', 'Par lieu'], ['resume', '⏯', 'À reprendre']];
    pages.i2a_videos = async (token, go = {}) => {
        const w = ws(); if (!w) return;
        if (go.person) V.view = 'person';
        w.innerHTML = `<section class="page i2a-page i2a-vt">${head('🎬 Ma vidéothèque', 'Les films de famille, rangés par année, par personne et par lieu ; avec leurs chapitres, et la reprise là où tu t’étais arrêté. Rien ne part sur Internet.')}${spin('Lecture…')}</section>`;
        try { V.data = await get('videos'); } catch (e) { w.querySelector('.i2a-page').insertAdjacentHTML('beforeend', empty(e.message, '⛔')); return; }
        if (!here('i2a_videos', token)) return;
        drawVideos(go);
    };
    function videoGroups(list) {
        const P = V.data.persons || {}, g = new Map(), add = (k, v) => { if (!g.has(k)) g.set(k, []); g.get(k).push(v); };
        if (V.view === 'year') { list.forEach(v => add(v.year ? String(v.year) : T('Sans année'), v)); return [...g].sort((a, b) => (a[0] > b[0] ? 1 : -1)); }
        if (V.view === 'place') { list.forEach(v => add(v.place || T('Lieu inconnu'), v)); return [...g].sort((a, b) => a[0].localeCompare(b[0])); }
        if (V.view === 'person') { list.forEach(v => (v.persons.length ? v.persons : [0]).forEach(p => add(p && P[p] ? P[p].name : T('Personne n’est rattaché'), v))); return [...g].sort((a, b) => a[0].localeCompare(b[0])); }
        if (V.view === 'resume') return [[T('À reprendre'), list.filter(v => v.pos > 5 && (!v.duration || v.pos < v.duration - 10))]];
        return [['', list]];
    }
    function drawVideos(go = {}) {
        const w = ws(), P = V.data.persons || {}, q = V.q.trim().toLowerCase();
        const list = (V.data.videos || []).filter(v => !q || `${v.title} ${v.description} ${v.place} ${v.year} ${v.persons.map(p => P[p]?.name || '').join(' ')}`.toLowerCase().includes(q));
        const card = v => `<article class="i2a-vcard${v.id === V.cur ? ' is-now' : ''}" data-i2a-v="${v.id}"><button type="button" class="i2a-vthumb" data-i2a-vplay="${v.id}" aria-label="${esc(T('Regarder {t}', {t: v.title}))}">${v.exists ? `<video src="media/${encodeURIComponent(v.filename)}#t=1" preload="metadata" muted playsinline tabindex="-1"></video>` : '<span>⚠️</span>'}<span class="i2a-vplay" aria-hidden="true">▶</span>${v.duration ? `<span class="i2a-vdur">${fmtT(v.duration)}</span>` : ''}</button>
            ${v.pos > 5 && v.duration ? `<span class="i2a-vbar" aria-hidden="true"><i style="width:${Math.min(100, Math.round(v.pos / v.duration * 100))}%"></i></span>` : ''}
            <b class="i2a-vtitle">${esc(v.title)}</b><small class="muted">${esc([v.year || '', v.place].filter(Boolean).join(' · '))}</small>
            ${v.persons.length ? `<span class="i2a-chips">${v.persons.slice(0, 4).map(p => P[p] ? `<button type="button" class="i2a-chip" data-i2a-person="${p}">${esc(P[p].name)}</button>` : '').join('')}${v.persons.length > 4 ? `<span class="i2a-chip">+${v.persons.length - 4}</span>` : ''}</span>` : ''}</article>`;
        const groups = videoGroups(list);
        w.innerHTML = `<section class="page i2a-page i2a-vt">${head('🎬 Ma vidéothèque', 'Les films de famille, rangés par année, par personne et par lieu ; avec leurs chapitres, et la reprise là où tu t’étais arrêté. Rien ne part sur Internet.', RO() ? [] : [`<button type="button" class="button" data-i2a-vadd>＋ ${esc(T('Ajouter une vidéo'))}</button>`])}
            <div class="i2a-player" data-i2a-player hidden></div>
            <div class="i2a-bar"><div class="ui-filters" role="group" aria-label="${esc(T('Ranger'))}">${VIEWS.map(([k, ic, l]) => `<button type="button" data-i2a-vview="${k}" class="${V.view === k ? 'is-active' : ''}" aria-pressed="${V.view === k}">${ic} ${esc(T(l))}</button>`).join('')}</div>
                <input type="search" class="i2a-search" data-i2a-vq value="${esc(V.q)}" placeholder="${esc(T('Chercher un film, une personne, un lieu…'))}" aria-label="${esc(T('Chercher'))}"></div>
            ${list.length ? groups.map(([g, l]) => `${g ? `<h3 class="i2a-gh">${esc(g)} <small class="muted">${l.length}</small></h3>` : ''}${l.length ? `<div class="i2a-vgrid">${l.map(card).join('')}</div>` : `<p class="muted">${esc(T('Rien à reprendre : tout a été vu jusqu’au bout.'))}</p>`}`).join('')
                : empty((V.data.videos || []).length ? 'Aucun film ne correspond.' : 'Pas encore de vidéo. Ajoute un film de famille : il sera rattaché à une fiche, puis rangé ici.', '🎬')}
        </section>`;
        const page = w.querySelector('.i2a-vt');
        page.addEventListener('click', e => {
            const vw = e.target.closest('[data-i2a-vview]'); if (vw) { V.view = vw.dataset.i2aVview; drawVideos(); return; }
            const pl = e.target.closest('[data-i2a-vplay]'); if (pl) return playVideo(Number(pl.dataset.i2aVplay));
            const pe = e.target.closest('[data-i2a-person]'); if (pe) return openPerson(pe.dataset.i2aPerson);
            if (e.target.closest('[data-i2a-vadd]')) return addVideoDialog();
        });
        page.querySelector('[data-i2a-vq]').addEventListener('input', e => { V.q = e.target.value; clearTimeout(drawVideos.t); drawVideos.t = setTimeout(() => { const at = e.target.selectionStart; drawVideos(); const i = ws().querySelector('[data-i2a-vq]'); i.focus(); try { i.setSelectionRange(at, at); } catch (_) {} }, 250); });
        if (go.video) playVideo(Number(go.video)); else if (V.cur) playVideo(V.cur, {noplay: true});
    }
    let saveT = 0;
    function playVideo(id, {noplay = false} = {}) {
        const v = (V.data.videos || []).find(x => x.id === id); const box = ws()?.querySelector('[data-i2a-player]'); if (!v || !box) return;
        V.cur = id; const P = V.data.persons || {};
        box.hidden = false;
        box.innerHTML = `<div class="i2a-pl-main"><video controls preload="metadata" playsinline src="media/${encodeURIComponent(v.filename)}" data-i2a-video></video></div>
            <div class="i2a-pl-side"><h3>${esc(v.title)}</h3><p class="muted">${esc([v.year || '', v.place].filter(Boolean).join(' · '))}</p>${v.description ? `<p>${esc(v.description)}</p>` : ''}
                <h4>👥 ${esc(T('Qui est à l’écran'))}</h4>${v.persons.length ? `<p class="i2a-chips">${v.persons.map(p => P[p] ? `<button type="button" class="i2a-chip" data-i2a-person="${p}">${esc(P[p].name)}</button>` : '').join('')}</p>` : `<p class="muted">${esc(T('Personne n’est encore relié à ce film.'))}</p>`}
                <h4>📑 ${esc(T('Chapitres'))}</h4>${v.chapters.length ? `<ol class="i2a-chaps">${v.chapters.map(c => `<li><button type="button" class="link-button" data-i2a-seek="${c.t}">${fmtT(c.t)} — ${esc(c.title)}</button></li>`).join('')}</ol>` : `<p class="muted">${esc(T('Pas de chapitre.'))}</p>`}
                <p class="i2a-acts">${RO() ? '' : `<button type="button" class="button small secondary" data-i2a-vedit>✎ ${esc(T('Ranger ce film'))}</button> <button type="button" class="button small secondary" data-i2a-vchap>＋ ${esc(T('Chapitre ici'))}</button>`} <button type="button" class="button small secondary" data-i2a-vclose>✕ ${esc(T('Fermer'))}</button></p></div>`;
        const vid = box.querySelector('video');
        vid.addEventListener('loadedmetadata', () => {
            if (v.pos > 5 && (!vid.duration || v.pos < vid.duration - 10)) { vid.currentTime = v.pos; toast(T('Reprise à {t}, là où tu t’étais arrêté.', {t: fmtT(v.pos)}), 'info'); }
            if (!noplay) vid.play().catch(() => {});
        }, {once: true});
        const keep = (watched = false) => { if (RO()) return; v.pos = vid.currentTime; post('video_pos', {media_id: id, pos: vid.currentTime, watched}).catch(() => {}); };
        vid.addEventListener('timeupdate', () => { if (Date.now() - saveT > 10000) { saveT = Date.now(); keep(); } });
        vid.addEventListener('pause', () => keep());
        vid.addEventListener('ended', () => { v.pos = 0; if (!RO()) post('video_pos', {media_id: id, pos: 0, watched: true}).catch(() => {}); });
        if (box.dataset.bound) return; box.dataset.bound = '1';
        box.addEventListener('click', e => {
            const cur = (V.data.videos || []).find(x => x.id === V.cur), vv = box.querySelector('video');
            const s = e.target.closest('[data-i2a-seek]'); if (s && vv) { vv.currentTime = Number(s.dataset.i2aSeek); vv.play().catch(() => {}); return; }
            if (e.target.closest('[data-i2a-vclose]')) { vv?.pause(); box.hidden = true; box.innerHTML = ''; delete box.dataset.bound; V.cur = 0; return; }
            if (e.target.closest('[data-i2a-vedit]')) return editVideo(cur);
            if (e.target.closest('[data-i2a-vchap]') && vv) return editVideo(cur, {chapterAt: vv.currentTime});
            const pe = e.target.closest('[data-i2a-person]'); if (pe) openPerson(pe.dataset.i2aPerson);
        });
    }
    function editVideo(v, {chapterAt = null} = {}) {
        if (!v || roStop()) return;
        const chaps = v.chapters.map(c => `${fmtT(c.t)} ${c.title}`).concat(chapterAt != null ? [`${fmtT(chapterAt)} `] : []).join('\n');
        dlg({eyebrow: T('🎬 MA VIDÉOTHÈQUE'), title: T('Ranger ce film'), submitLabel: T('Enregistrer'), body: `<div class="form-grid">
            <label>${esc(T('Année'))}<input name="year" type="number" min="1850" max="2200" value="${v.year || ''}"></label>
            <label>${esc(T('Lieu'))}<input name="place" maxlength="160" value="${esc(v.place)}" placeholder="${esc(T('Valombre, la maison de la rue Haute'))}"></label>
            <div class="span-2"><span class="pk-lab">${esc(T('Qui est à l’écran'))}</span>${pickPersons('persons', v.own_persons)}</div>
            <label class="span-2">${esc(T('Chapitres : une ligne par chapitre, « minutes:secondes titre »'))}<textarea name="chapters" rows="6" placeholder="0:00 ${esc(T('Le repas'))}&#10;4:30 ${esc(T('Les mariés sortent de l’église'))}">${esc(chaps)}</textarea></label></div>`,
        onSubmit: async form => {
            const chapters = form.elements.chapters.value.split('\n').map(l => { const m = /^\s*([\d:]+)\s+(.+)$/.exec(l); return m && Number.isFinite(parseT(m[1])) ? {t: parseT(m[1]), title: m[2].trim()} : null; }).filter(Boolean);
            const r = await post('video_save', {media_id: v.id, year: Number(form.elements.year.value) || 0, place: form.elements.place.value, persons: idsOf(form.elements.persons.value), chapters});
            const before = r.before; V.data = await get('videos'); drawVideos({video: v.id});
            undo(T('Film rangé.'), () => post('video_save', before), async () => { V.data = await get('videos'); drawVideos({video: v.id}); });
        }});
    }
    function addVideoDialog() {
        if (roStop()) return;
        dlg({eyebrow: T('🎬 MA VIDÉOTHÈQUE'), title: T('Ajouter une vidéo'), submitLabel: T('Ajouter'), body: `<p class="muted">${esc(T('Le film va dans les médias, rattaché à une fiche (comme toute vidéo) ; il est rangé ici tout seul. MP4, MOV ou WebM.'))}</p>
            <div class="form-grid"><div class="span-2"><span class="pk-lab">${esc(T('La personne à qui le rattacher'))}</span>${pickPersons('person', [], false)}</div>
            <label class="span-2">${esc(T('Le fichier'))}<input type="file" name="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" required></label></div>`,
        onSubmit: async form => {
            const pid = Number(form.elements.person.value) || 0, file = form.elements.file.files[0];
            if (!pid) { UI().fail?.(form.elements.person, T('Choisis la personne.')); return false; }
            if (!file) { UI().fail?.(form.elements.file, T('Choisis le fichier.')); return false; }
            const st = A().state || {}, fd = new FormData(); fd.append('person_id', String(pid)); fd.append('csrf', st.csrf || ''); fd.append('files[]', file, file.name);
            const r = await fetch('upload.php', {method: 'POST', body: fd, credentials: 'same-origin', headers: {'X-CSRF-Token': st.csrf || '', Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
            const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
            V.data = await get('videos'); drawVideos(); toast(T('Vidéo ajoutée.'), 'success');
        }});
    }

    /* ═════════ 📖 Ma liseuse ═════════ */
    const L = {books: null, book: null, marks: [], epub: null, pdf: null, ch: 0, page: 1, urls: [], panel: false};
    const REASONS = [['chevet', '🛏 Son livre de chevet'], ['owned', '📚 Un livre qui lui appartenait'], ['author', '✍️ Écrit par cette personne'], ['about', '📜 Un livre qui parle de cette personne'], ['other', '📝 Autre lien']];
    const lp = () => ({size: 18, night: false, font: 'serif', ...(ext.i2aPrefs?.get().liseuse || {})});
    let zipP = null;
    const loadZip = () => (zipP = zipP || new Promise((ok, ko) => { if (window.zip?.ZipReader) return ok(window.zip); const s = document.createElement('script'); s.src = 'assets/vendor/zipjs/zip-full.min.js'; s.onload = () => (window.zip?.ZipReader ? (window.zip.configure?.({useWebWorkers: false}), ok(window.zip)) : ko(new Error(T('Le lecteur de livres n’a pas pu se préparer.')))); s.onerror = () => { zipP = null; ko(new Error(T('Le lecteur de livres n’a pas pu se préparer.'))); }; document.head.appendChild(s); }));
    let pdfjsP = null;
    const loadPdf = () => { if (!pdfjsP) { pdfjsP = (async () => { const m = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href); m.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href; return ext.clearPdf?.(m) || m; })(); pdfjsP.catch(() => { pdfjsP = null; }); } return pdfjsP; };
    /** un EPUB ouvert : {entries (nom → entrée zip), opf, toc, drm} */
    async function openEpub(blob) {
        const zip = await loadZip(); const reader = new zip.ZipReader(new zip.BlobReader(blob)); const list = await reader.getEntries();
        const entries = new Map(list.map(e => [e.filename, e])); const text = async n => (entries.has(n) ? entries.get(n).getData(new zip.TextWriter()) : '');
        const drm = C().drmOf([...entries.keys()], await text('META-INF/encryption.xml'));
        const opfPath = C().containerPath(await text('META-INF/container.xml')) || [...entries.keys()].find(n => /\.opf$/i.test(n)) || '';
        if (!opfPath) throw new Error(T('Ce fichier n’est pas un livre EPUB lisible.'));
        const opf = C().parseOpf(await text(opfPath), opfPath);
        let toc = []; try { toc = opf.nav ? C().parseToc(await text(opf.nav), opf.nav, 'nav') : opf.ncx ? C().parseToc(await text(opf.ncx), opf.ncx, 'ncx') : []; } catch (_) {}
        return {zip, reader, entries, text, drm, opf, toc};
    }
    /** reconstruit un chapitre : seulement les balises et attributs permis ; liens et images internes ; rien de distant ; aucun script */
    async function chapterDom(ep, path) {
        // les scripts et les « on…= » retirés AVANT l'analyse (même dans un document inerte, le navigateur les signale à la CSP)
        const raw = String(await ep.text(path)).replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<script\b[^>]*\/>/gi, ''); let src = raw, prev; do { prev = src; src = src.replace(/(<[a-z][^>]*?)\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (m, a) => a); } while (src !== prev);
        let doc = new DOMParser().parseFromString(src, 'application/xhtml+xml');
        if (doc.getElementsByTagName('parsererror').length) doc = new DOMParser().parseFromString(src, 'text/html');
        const body = doc.body || doc.getElementsByTagName('body')[0] || doc.documentElement, K = C(), frag = document.createDocumentFragment(), imgs = [];
        const walk = (node, parent) => {
            for (const n of node.childNodes) {
                if (n.nodeType === 3) { parent.appendChild(document.createTextNode(n.nodeValue)); continue; }
                if (n.nodeType !== 1) continue;
                const tag = String(n.localName || n.nodeName).toLowerCase();
                if (K.DROP_TAGS.has(tag)) continue;
                if (!K.KEEP_TAGS.has(tag)) { walk(n, parent); continue; }
                let el;
                if (tag === 'a') {
                    const href = n.getAttribute('href') || '';
                    if (href && K.isRemote(href)) { el = document.createElement('span'); el.className = 'i2a-ext'; el.title = href.slice(0, 300); }
                    else { el = document.createElement('a'); if (href) { const p = href.startsWith('#') ? path : K.resolvePath(path, href); el.dataset.i2aHref = `${p}#${K.fragOf(href)}`; el.href = '#'; } }
                } else if (tag === 'img') {
                    const s = n.getAttribute('src') || n.getAttribute('xlink:href') || '';
                    if (!s || K.isRemote(s)) { if (n.getAttribute('alt')) parent.appendChild(document.createTextNode(`[${n.getAttribute('alt')}]`)); continue; }
                    el = document.createElement('img'); el.alt = n.getAttribute('alt') || ''; el.loading = 'lazy'; imgs.push([el, K.resolvePath(path, s)]);
                } else el = document.createElement(tag);
                [...K.KEEP_ATTRS['*'], ...(K.KEEP_ATTRS[tag] || [])].forEach(a => { const v = n.getAttribute(a); if (v != null && v.length < 300) el.setAttribute(a, a === 'id' ? `i2a-${v}` : v); });
                parent.appendChild(el); if (tag !== 'img') walk(n, el);
            }
        };
        walk(body, frag);
        for (const [el, p] of imgs) { const e = ep.entries.get(p); if (!e) { el.remove(); continue; } try { const b = await e.getData(new ep.zip.BlobWriter(/\.svg$/i.test(p) ? 'image/svg+xml' : /\.png$/i.test(p) ? 'image/png' : /\.gif$/i.test(p) ? 'image/gif' : /\.webp$/i.test(p) ? 'image/webp' : 'image/jpeg')); const u = URL.createObjectURL(b); L.urls.push(u); el.src = u; } catch (_) { el.remove(); } }
        return frag;
    }
    pages.i2a_livres = async (token, go = {}) => {
        const w = ws(); if (!w) return;
        w.innerHTML = `<section class="page i2a-page i2a-lib">${head('📖 Ma liseuse', 'Tes livres numériques (EPUB, PDF) : marque-pages, surlignage, notes, mode nuit. Un livre peut être lié à un ancêtre (« son livre de chevet ») ou à un lieu.')}${spin('Lecture…')}</section>`;
        try { L.books = (await get('books')).books || []; } catch (e) { w.querySelector('.i2a-page').insertAdjacentHTML('beforeend', empty(e.message, '⛔')); return; }
        if (!here('i2a_livres', token)) return;
        if (go.book) return openBook(Number(go.book));
        drawLibrary();
    };
    function drawLibrary() {
        closeReader();
        const w = ws(); const books = L.books || [];
        w.innerHTML = `<section class="page i2a-page i2a-lib">${head('📖 Ma liseuse', 'Tes livres numériques (EPUB, PDF) : marque-pages, surlignage, notes, mode nuit. Un livre peut être lié à un ancêtre (« son livre de chevet ») ou à un lieu.', RO() ? [] : [`<button type="button" class="button" data-i2a-badd>＋ ${esc(T('Ajouter un livre'))}</button>`])}
            ${books.length ? `<div class="i2a-books">${books.map(b => `<article class="i2a-book" data-i2a-b="${b.id}"><button type="button" class="i2a-cover" data-i2a-bopen="${b.id}"><span class="i2a-btype">${b.kind === 'pdf' ? '📄 PDF' : '📕 EPUB'}</span><b>${esc(b.title || T('Sans titre'))}</b><small>${esc(b.author)}</small></button>
                ${b.pos?.pct ? `<span class="i2a-vbar" aria-hidden="true"><i style="width:${Math.min(100, Math.round(b.pos.pct))}%"></i></span>` : ''}
                ${b.person ? `<p class="i2a-blink">${esc(T((REASONS.find(r => r[0] === b.reason) || REASONS[4])[1]))} · <button type="button" class="link-button" data-i2a-person="${b.person_id}">${esc(b.person)}</button></p>` : ''}${b.place ? `<p class="i2a-blink">📍 ${esc(b.place)}</p>` : ''}
                ${RO() ? '' : `<p class="i2a-acts"><button type="button" class="button small secondary" data-i2a-bedit="${b.id}">✎ ${esc(T('Ranger'))}</button> <button type="button" class="button small secondary" data-i2a-bdel="${b.id}" aria-label="${esc(T('Retirer'))}">🗑</button></p>`}</article>`).join('')}</div>`
                : empty('Pas encore de livre. Ajoute un EPUB ou un PDF : il reste sur cet ordinateur.', '📖')}
            <p class="muted small">🔒 ${esc(T('Les livres protégés contre la copie ne s’ouvrent pas ici : l’app ne contourne aucune protection.'))}</p></section>`;
        w.querySelector('.i2a-lib').addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-badd]')) return addBook();
            const o = e.target.closest('[data-i2a-bopen]'); if (o) return openBook(Number(o.dataset.i2aBopen));
            const ed = e.target.closest('[data-i2a-bedit]'); if (ed) return editBook((L.books || []).find(b => b.id === Number(ed.dataset.i2aBedit)));
            const pe = e.target.closest('[data-i2a-person]'); if (pe) return openPerson(pe.dataset.i2aPerson);
            const del = e.target.closest('[data-i2a-bdel]'); if (del && !roStop()) { const id = Number(del.dataset.i2aBdel); await post('remove', {what: 'book', id}); L.books = (await get('books')).books; drawLibrary(); undo(T('Livre retiré de la liseuse.'), () => post('restore', {what: 'book', id}), async () => { L.books = (await get('books')).books; drawLibrary(); }); }
        });
    }
    function addBook() {
        if (roStop()) return;
        dlg({eyebrow: T('📖 MA LISEUSE'), title: T('Ajouter un livre'), submitLabel: T('Ajouter'), body: `<p class="muted">${esc(T('Un fichier EPUB ou PDF de cet ordinateur. Il est recopié une fois dans l’app (le même livre n’est jamais ajouté deux fois).'))}</p>
            <label>${esc(T('Le fichier'))}<input type="file" name="file" accept=".epub,.pdf,application/epub+zip,application/pdf" required></label>`,
        onSubmit: async form => {
            const file = form.elements.file.files[0]; if (!file) { UI().fail?.(form.elements.file, T('Choisis le fichier.')); return false; }
            let title = '', author = '';
            if (/\.epub$/i.test(file.name) || file.type === 'application/epub+zip') {
                let ep; try { ep = await openEpub(file); } catch (e) { UI().fail?.(form.elements.file, T('Ce fichier n’est pas un livre EPUB lisible.')); return false; }
                if (ep.drm) { UI().fail?.(form.elements.file, T('Ce livre est protégé contre la copie : il ne peut pas s’ouvrir ici.')); return false; }
                title = ep.opf.title; author = ep.opf.author; try { await ep.reader.close(); } catch (_) {}
            }
            const r = await multipart({op: 'book_upload', title, author}, file);
            L.books = (await get('books')).books || []; drawLibrary();
            toast(r.dup ? T('Ce livre était déjà dans la liseuse.') : T('Livre ajouté.'), 'success');
        }});
    }
    function editBook(b) {
        if (!b || roStop()) return;
        dlg({eyebrow: T('📖 MA LISEUSE'), title: T('Ranger ce livre'), submitLabel: T('Enregistrer'), body: `<div class="form-grid">
            <label>${esc(T('Titre'))}<input name="title" maxlength="200" value="${esc(b.title)}"></label><label>${esc(T('Auteur'))}<input name="author" maxlength="200" value="${esc(b.author)}"></label>
            <div class="span-2"><span class="pk-lab">${esc(T('Lié à un ancêtre (facultatif)'))}</span>${pickPersons('person', b.person_id ? [b.person_id] : [], false)}</div>
            <div class="span-2 i2a-choices" role="radiogroup" aria-label="${esc(T('Quel lien ?'))}">${REASONS.map(([k, l], i) => box('reason', k, l, '', '', (b.reason || 'chevet') === k || (!b.reason && i === 0))).join('')}</div>
            <label class="span-2">${esc(T('Lié à un lieu (facultatif)'))}<input name="place" maxlength="160" value="${esc(b.place)}" placeholder="${esc(T('Valombre'))}"></label></div>`,
        onSubmit: async form => {
            const r = await post('book_save', {id: b.id, title: form.elements.title.value, author: form.elements.author.value, person_id: Number(form.elements.person.value) || 0, reason: form.querySelector('[name=reason]:checked')?.value || '', place: form.elements.place.value});
            L.books = (await get('books')).books || []; drawLibrary();
            undo(T('Livre rangé.'), () => post('book_save', r.before), async () => { L.books = (await get('books')).books || []; drawLibrary(); });
        }});
    }
    function closeReader() { L.urls.forEach(u => URL.revokeObjectURL(u)); L.urls = []; try { L.epub?.reader?.close(); } catch (_) {} L.epub = null; try { L.pdf?.destroy?.(); } catch (_) {} L.pdf = null; L.book = null; document.removeEventListener('keydown', readerKeys); }
    async function openBook(id) {
        const w = ws(); closeReader();
        w.innerHTML = `<section class="page i2a-page i2a-reader">${spin('On ouvre le livre…')}</section>`;
        let d; try { d = await get('book', {id}); } catch (e) { toast(e.message, 'error'); return drawLibrary(); }
        L.book = d.book; L.marks = d.marks || []; L.ch = Number(d.book.pos?.ch) || 0; L.page = Number(d.book.pos?.page) || 1;
        try {
            const blob = await (await fetch(`api.php?action=i2a_file&id=${id}`, {credentials: 'same-origin', headers: typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {}})).blob();
            if (L.book.kind === 'pdf') { const lib = await loadPdf(); L.pdf = await lib.getDocument({data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false}).promise; }
            else { L.epub = await openEpub(blob); if (L.epub.drm) { toast(T('Ce livre est protégé contre la copie : il ne peut pas s’ouvrir ici.'), 'error'); return drawLibrary(); } if (!L.epub.opf.spine.length) throw new Error(T('Ce livre est vide.')); }
        } catch (e) { toast(e.message || T('Ce livre n’a pas pu s’ouvrir.'), 'error'); return drawLibrary(); }
        drawReader(d.book.pos?.y || 0);
        document.addEventListener('keydown', readerKeys);
    }
    function readerKeys(e) {
        if (!L.book || !ws()?.querySelector('.i2a-reader') || e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
    }
    const total = () => (L.pdf ? L.pdf.numPages : L.epub ? L.epub.opf.spine.length : 1);
    const pct = () => (L.pdf ? (L.page - 1) / Math.max(1, total() - 1) * 100 : (L.ch + (readerScrollFrac() || 0)) / total() * 100);
    const readerScrollFrac = () => { const s = ws()?.querySelector('[data-i2a-text]'); return s && s.scrollHeight > s.clientHeight ? s.scrollTop / (s.scrollHeight - s.clientHeight) : 0; };
    let posT = 0;
    const keepPos = () => { if (RO() || !L.book) return; clearTimeout(posT); posT = setTimeout(() => post('book_pos', {id: L.book.id, pos: {ch: L.ch, page: L.page, y: readerScrollFrac(), pct: pct()}}).catch(() => {}), 800); };
    function turn(d) {
        if (L.pdf) { const n = Math.min(total(), Math.max(1, L.page + d)); if (n !== L.page) { L.page = n; drawPage(); keepPos(); } return; }
        const n = Math.min(total() - 1, Math.max(0, L.ch + d)); if (n !== L.ch) { L.ch = n; drawPage(); keepPos(); }
    }
    function drawReader(y = 0) {
        const w = ws(), b = L.book, p = lp();
        const tocSel = L.epub && L.epub.toc.length ? `<select data-i2a-toc aria-label="${esc(T('Table des matières'))}"><option value="">${esc(T('Table des matières'))}</option>${L.epub.toc.map((t, i) => `<option value="${i}">${esc(t.label.slice(0, 80))}</option>`).join('')}</select>` : '';
        w.innerHTML = `<section class="page i2a-page i2a-reader${p.night ? ' is-night' : ''}" style="--i2a-fs:${Number(p.size) || 18}px">
            <div class="i2a-rbar"><button type="button" class="button small secondary" data-i2a-rback>← ${esc(T('Bibliothèque'))}</button><b class="i2a-rtitle">${esc(b.title)}</b>${tocSel}
                <span class="i2a-rgrp"><button type="button" class="button small secondary" data-i2a-rsize="-1" aria-label="${esc(T('Texte plus petit'))}">A−</button><button type="button" class="button small secondary" data-i2a-rsize="1" aria-label="${esc(T('Texte plus grand'))}">A+</button>
                <button type="button" class="button small secondary" data-i2a-rnight aria-pressed="${p.night}">🌙 ${esc(T('Nuit'))}</button></span>
                <span class="i2a-rgrp">${RO() ? '' : `<button type="button" class="button small secondary" data-i2a-rmark>🔖 ${esc(T('Marque-page'))}</button>${L.pdf ? '' : `<button type="button" class="button small secondary" data-i2a-rhl>🖍 ${esc(T('Surligner'))}</button>`}<button type="button" class="button small secondary" data-i2a-rnote>📝 ${esc(T('Note'))}</button>`}
                <button type="button" class="button small secondary" data-i2a-rpanel aria-pressed="${L.panel}">📑 ${esc(T('Mes notes'))} (${L.marks.length})</button></span></div>
            <div class="i2a-rbody"><div class="i2a-rtext" data-i2a-text tabindex="0"></div><aside class="i2a-rpanel" data-i2a-rp${L.panel ? '' : ' hidden'}></aside></div>
            <div class="i2a-rnav"><button type="button" class="button small secondary" data-i2a-turn="-1" aria-label="${esc(T('Précédent'))}">◀</button><span data-i2a-where aria-live="polite"></span><button type="button" class="button small secondary" data-i2a-turn="1" aria-label="${esc(T('Suivant'))}">▶</button></div></section>`;
        const page = w.querySelector('.i2a-reader');
        page.addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-rback]')) { L.books = (await get('books')).books || []; return drawLibrary(); }
            const t = e.target.closest('[data-i2a-turn]'); if (t) return turn(Number(t.dataset.i2aTurn));
            const sz = e.target.closest('[data-i2a-rsize]'); if (sz) { const s = Math.min(34, Math.max(12, (Number(lp().size) || 18) + 2 * Number(sz.dataset.i2aRsize))); ext.i2aPrefs.set('liseuse', {size: s}); page.style.setProperty('--i2a-fs', s + 'px'); if (L.pdf) drawPage(); return; }
            if (e.target.closest('[data-i2a-rnight]')) { const n = !lp().night; ext.i2aPrefs.set('liseuse', {night: n}); page.classList.toggle('is-night', n); e.target.closest('[data-i2a-rnight]').setAttribute('aria-pressed', n); return; }
            if (e.target.closest('[data-i2a-rpanel]')) { L.panel = !L.panel; page.querySelector('[data-i2a-rp]').hidden = !L.panel; drawPanel(); return; }
            if (e.target.closest('[data-i2a-rmark]')) return addMark('mark');
            if (e.target.closest('[data-i2a-rhl]')) return addMark('hl');
            if (e.target.closest('[data-i2a-rnote]')) return addMark('note');
            const go = e.target.closest('[data-i2a-mgo]'); if (go) { const m = L.marks.find(x => x.id === Number(go.dataset.i2aMgo)); const loc = JSON.parse(m?.loc || '{}'); if (L.pdf) L.page = loc.page || 1; else L.ch = loc.ch || 0; await drawPage(loc.y || 0); keepPos(); return; }
            const md = e.target.closest('[data-i2a-mdel]'); if (md && !roStop()) { const id = Number(md.dataset.i2aMdel); await post('remove', {what: 'mark', id}); L.marks = L.marks.filter(m => m.id !== id); drawPanel(); drawPage(readerScrollFrac()); undo(T('Retiré.'), () => post('restore', {what: 'mark', id}), async () => { L.marks = (await get('book', {id: L.book.id})).marks; drawPanel(); drawPage(readerScrollFrac()); }); return; }
            const a = e.target.closest('a[data-i2a-href]'); if (a) { e.preventDefault(); const [p, f] = a.dataset.i2aHref.split('#'); const i = L.epub.opf.spine.findIndex(s => s.href === p); if (i >= 0) { L.ch = i; await drawPage(0, f); keepPos(); } return; }
        });
        page.querySelector('[data-i2a-toc]')?.addEventListener('change', async e => { const t = L.epub.toc[Number(e.target.value)]; if (!t) return; const i = L.epub.opf.spine.findIndex(s => s.href === t.href); if (i >= 0) { L.ch = i; await drawPage(0, t.frag); keepPos(); } e.target.value = ''; });
        page.querySelector('[data-i2a-text]').addEventListener('scroll', keepPos, {passive: true});
        drawPage(y); drawPanel();
    }
    async function drawPage(y = 0, frag = '') {
        const box = ws()?.querySelector('[data-i2a-text]'), where = ws()?.querySelector('[data-i2a-where]'); if (!box) return;
        L.urls.forEach(u => URL.revokeObjectURL(u)); L.urls = [];
        if (L.pdf) {
            const p = await L.pdf.getPage(L.page), vp0 = p.getViewport({scale: 1}), sc = Math.min(3, Math.max(0.5, (box.clientWidth || 800) / vp0.width * ((Number(lp().size) || 18) / 18))), vp = p.getViewport({scale: sc});
            const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.className = 'i2a-pdfpage';
            await p.render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; box.innerHTML = ''; box.appendChild(cv); cv.setAttribute('aria-label', T('Page {p} sur {n}', {p: L.page, n: total()}));
            where.textContent = T('Page {p} sur {n}', {p: L.page, n: total()}); return;
        }
        const it = L.epub.opf.spine[L.ch]; let frg;
        try { frg = await chapterDom(L.epub, it.href); } catch (_) { frg = document.createTextNode(T('Ce chapitre n’a pas pu être lu.')); }
        box.innerHTML = ''; const art = document.createElement('article'); art.className = 'i2a-chapter'; art.lang = L.epub.opf.lang || ''; art.appendChild(frg); box.appendChild(art);
        // les surlignages de ce chapitre : le premier passage qui correspond
        L.marks.filter(m => m.kind === 'hl' && m.text && Number(JSON.parse(m.loc || '{}').ch) === L.ch).forEach(m => {
            const walker = document.createTreeWalker(art, NodeFilter.SHOW_TEXT); let n;
            while ((n = walker.nextNode())) { const i = n.nodeValue.indexOf(m.text); if (i < 0) continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + m.text.length); const mk = document.createElement('mark'); mk.className = 'i2a-hl'; try { r.surroundContents(mk); } catch (_) {} break; }
        });
        where.textContent = T('Chapitre {p} sur {n}', {p: L.ch + 1, n: total()});
        requestAnimationFrame(() => { if (frag) { const t = box.querySelector(`#${CSS.escape('i2a-' + frag)}`); if (t) { t.scrollIntoView(); return; } } box.scrollTop = y * Math.max(0, box.scrollHeight - box.clientHeight); });
    }
    function drawPanel() {
        const pn = ws()?.querySelector('[data-i2a-rp]'); if (!pn || pn.hidden) return;
        const icon = {mark: '🔖', hl: '🖍', note: '📝'};
        pn.innerHTML = `<h3>📑 ${esc(T('Mes notes'))}</h3>${L.marks.length ? `<ul class="i2a-marks">${L.marks.map(m => { const loc = JSON.parse(m.loc || '{}'); return `<li><button type="button" class="link-button" data-i2a-mgo="${m.id}">${icon[m.kind] || '•'} ${esc(L.pdf ? T('Page {p}', {p: loc.page || 1}) : T('Chapitre {p}', {p: (loc.ch || 0) + 1}))}</button>${m.text ? `<q>${esc(m.text.slice(0, 200))}</q>` : ''}${m.note ? `<p>${esc(m.note)}</p>` : ''}${RO() ? '' : `<button type="button" class="h-tr-link" data-i2a-mdel="${m.id}">${esc(T('Retirer'))}</button>`}</li>`; }).join('')}</ul>` : `<p class="muted">${esc(T('Aucun marque-page ni note pour l’instant.'))}</p>`}`;
        const b = ws()?.querySelector('[data-i2a-rpanel]'); if (b) b.textContent = `📑 ${T('Mes notes')} (${L.marks.length})`;
    }
    async function addMark(kind) {
        if (roStop() || !L.book) return;
        const sel = String(window.getSelection?.() || '').trim().slice(0, 2000), loc = {ch: L.ch, page: L.page, y: readerScrollFrac(), pct: pct()};
        if (kind === 'hl' && !sel) return toast(T('Sélectionne d’abord un passage du texte.'), 'error');
        const save = async note => { const r = await post('mark_add', {book_id: L.book.id, kind, loc, text: kind === 'mark' ? '' : sel, note}); L.marks.push({id: r.id, kind, loc: JSON.stringify(loc), text: kind === 'mark' ? '' : sel, note}); drawPanel(); if (kind === 'hl') drawPage(readerScrollFrac()); toast(kind === 'mark' ? T('Marque-page posé.') : kind === 'hl' ? T('Passage surligné.') : T('Note gardée.'), 'success'); };
        if (kind !== 'note') return save('');
        dlg({eyebrow: T('📖 MA LISEUSE'), title: T('Une note sur ce passage'), submitLabel: T('Garder la note'), body: `${sel ? `<blockquote class="i2a-q">${esc(sel)}</blockquote>` : ''}<label>${esc(T('Ta note'))}<textarea name="note" rows="4" maxlength="4000" required placeholder="${esc(T('Grand-mère lisait ce chapitre à voix haute.'))}"></textarea></label>`,
            onSubmit: async form => save(form.elements.note.value)});
    }

    /* ═════════ 📚 Le wiki de la famille ═════════ */
    const W = {pages: [], cur: null, q: ''};
    pages.i2a_wiki = async (token, go = {}) => {
        const w = ws(); if (!w) return;
        w.innerHTML = `<section class="page i2a-page i2a-wiki">${head('📚 Le wiki de la famille', 'Des pages libres reliées entre elles : la maison, le village, la guerre de grand-père… [[Une page]] fait un lien, « @ » relie une fiche.')}${spin('Lecture…')}</section>`;
        try { W.pages = (await get('wiki')).pages || []; } catch (e) { return toast(e.message, 'error'); }
        if (!here('i2a_wiki', token)) return;
        if (go.page) return wikiOpen(Number(go.page));
        if (go.title) return wikiEdit({id: 0, title: go.title, body: ''});
        drawWiki();
    };
    async function wikiOpen(id) { try { W.cur = await get('wiki_page', {id}); } catch (e) { toast(e.message, 'error'); W.cur = null; } drawWiki(); }
    function drawWiki() {
        const w = ws(), q = W.q.trim().toLowerCase(), list = W.pages.filter(p => !q || p.title.toLowerCase().includes(q)), cur = W.cur?.page;
        w.innerHTML = `<section class="page i2a-page i2a-wiki">${head('📚 Le wiki de la famille', 'Des pages libres reliées entre elles : la maison, le village, la guerre de grand-père… [[Une page]] fait un lien, « @ » relie une fiche.', RO() ? [] : [`<button type="button" class="button" data-i2a-wnew>＋ ${esc(T('Nouvelle page'))}</button>`])}
            <div class="i2a-wgrid"><nav class="i2a-wnav" aria-label="${esc(T('Les pages'))}"><input type="search" data-i2a-wq value="${esc(W.q)}" placeholder="${esc(T('Chercher une page…'))}" aria-label="${esc(T('Chercher une page'))}">
                ${list.length ? `<ul>${list.map(p => `<li><button type="button" class="link-button${cur && cur.id === p.id ? ' is-active' : ''}" data-i2a-wopen="${p.id}">${esc(p.title)}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(T(W.pages.length ? 'Aucune page ne correspond.' : 'Pas encore de page.'))}</p>`}</nav>
            <article class="i2a-wpage">${cur ? `<h2>${esc(cur.title)}</h2><div class="i2a-wbody">${C().wikiHtml(cur.body) || `<p class="muted">${esc(T('Page vide.'))}</p>`}</div>
                ${W.cur.backlinks.length ? `<h3>↩ ${esc(T('Pages qui en parlent'))}</h3><p class="i2a-chips">${W.cur.backlinks.map(b => `<button type="button" class="i2a-chip" data-i2a-wopen="${b.id}">${esc(b.title)}</button>`).join('')}</p>` : ''}
                <p class="muted small">${esc(T('Modifiée le {d}', {d: String(cur.updated_at || '').slice(0, 10)}))}</p>
                ${RO() ? '' : `<p class="i2a-acts"><button type="button" class="button small" data-i2a-wedit>✎ ${esc(T('Modifier'))}</button> <button type="button" class="button small secondary" data-i2a-wdel>🗑 ${esc(T('Retirer'))}</button></p>`}`
                : `<div class="i2a-whelp">${empty(W.pages.length ? 'Choisis une page à gauche.' : 'Commence par une page sur la maison de famille, le village ou un souvenir : écris « @ » puis un nom pour relier une fiche, et [[Le village]] pour relier une autre page.', '📚')}</div>`}</article></div></section>`;
        const page = w.querySelector('.i2a-wiki');
        page.addEventListener('click', async e => {
            const o = e.target.closest('[data-i2a-wopen]'); if (o) return wikiOpen(Number(o.dataset.i2aWopen));
            const g = e.target.closest('[data-i2a-wiki-go]'); if (g) { const t = g.dataset.i2aWikiGo, p = W.pages.find(x => x.title.toLowerCase() === t.toLowerCase()); if (p) return wikiOpen(p.id); if (RO()) return toast(T('Cette page n’existe pas encore.'), 'info'); return wikiEdit({id: 0, title: t, body: ''}); }
            if (e.target.closest('[data-i2a-wnew]')) return wikiEdit({id: 0, title: '', body: ''});
            if (e.target.closest('[data-i2a-wedit]')) return wikiEdit(W.cur.page);
            if (e.target.closest('[data-i2a-wdel]') && !roStop()) { const id = W.cur.page.id; await post('remove', {what: 'wiki', id}); W.pages = (await get('wiki')).pages; W.cur = null; drawWiki(); undo(T('Page retirée.'), () => post('restore', {what: 'wiki', id}), async () => { W.pages = (await get('wiki')).pages; wikiOpen(id); }); }
        });
        page.querySelector('[data-i2a-wq]').addEventListener('input', e => { W.q = e.target.value; clearTimeout(drawWiki.t); drawWiki.t = setTimeout(() => { drawWiki(); const i = ws().querySelector('[data-i2a-wq]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
    }
    function wikiEdit(p) {
        if (roStop()) return;
        dlg({eyebrow: T('📚 WIKI DE LA FAMILLE'), title: p.id ? T('Modifier la page') : T('Nouvelle page'), wide: true, submitLabel: T('Enregistrer'), body: `<label>${esc(T('Titre'))}<input name="title" maxlength="120" required value="${esc(p.title)}" placeholder="${esc(T('La maison de la rue Haute'))}"></label>
            <label>${esc(T('Le texte'))}<textarea name="body" rows="16" class="i2a-wtext" placeholder="${esc(T('## La maison\nConstruite par @Jean… en 1880, près de [[Le moulin]].\n- la cuisine\n- le grenier'))}">${esc(p.body)}</textarea></label>
            <p class="muted small">${esc(T('## titre · - liste · **gras** · [[Autre page]] ou [[Autre page|texte]] · « @ » puis un nom pour relier une fiche'))}</p>`,
        onSubmit: async form => {
            const before = p.id ? {id: p.id, title: p.title, body: p.body} : null;
            const r = await post('wiki_save', {id: p.id, title: form.elements.title.value, body: form.elements.body.value});
            W.pages = (await get('wiki')).pages || []; await wikiOpen(r.id);
            if (before) undo(T('Page enregistrée.'), () => post('wiki_save', before), () => wikiOpen(before.id)); else toast(T('Page créée.'), 'success');
        }});
    }

    /* ═════════ ✍️ L'atelier du roman familial ═════════ */
    const R = {list: [], cur: null, tab: 'plan', tree: null, dirty: false};
    const TABS = [['plan', '🧭', 'Le plan'], ['people', '👥', 'Les personnages'], ['chrono', '🕰', 'La chronologie'], ['versions', '📜', 'Les versions']];
    pages.i2a_roman = async (token) => {
        const w = ws(); if (!w) return;
        const hd = head('✍️ L’atelier du roman familial', 'Passer de l’arbre à un vrai récit : un plan en actes et en scènes, les personnages tirés de l’arbre, une chronologie vérifiée (« il avait 12 ans à cette date »), des versions. L’atelier ne rédige rien à ta place.');
        if (RO()) { w.innerHTML = `<section class="page i2a-page">${hd}${UI().notice ? UI().notice('info', T('🔒 Les brouillons ne se montrent pas en consultation.')) : ''}</section>`; return; }
        w.innerHTML = `<section class="page i2a-page i2a-roman">${hd}${spin('Lecture…')}</section>`;
        try { R.list = (await get('romans')).romans || []; R.tree = await ext.tresors?.T?.tree?.(); } catch (e) { return toast(e.message, 'error'); }
        if (!here('i2a_roman', token)) return;
        if (R.cur) return drawRoman();
        drawRomans();
    };
    function drawRomans() {
        const w = ws(); R.cur = R.page = null; R.dirty = false;
        w.innerHTML = `<section class="page i2a-page i2a-roman">${head('✍️ L’atelier du roman familial', 'Passer de l’arbre à un vrai récit : un plan en actes et en scènes, les personnages tirés de l’arbre, une chronologie vérifiée (« il avait 12 ans à cette date »), des versions. L’atelier ne rédige rien à ta place.', [`<button type="button" class="button" data-i2a-rnew>＋ ${esc(T('Nouveau récit'))}</button>`])}
            ${R.list.length ? `<ul class="i2a-rlist">${R.list.map(r => `<li><button type="button" class="link-button" data-i2a-ropen="${r.id}">✍️ ${esc(r.title)}</button> <small class="muted">${esc(T('Modifié le {d}', {d: String(r.updated_at).slice(0, 10)}))}</small></li>`).join('')}</ul>` : empty('Pas encore de récit. Commence par un plan : trois actes, quelques scènes, les personnages.', '✍️')}
            <p class="muted small">🔒 ${esc(T('Les brouillons restent sur cet ordinateur : jamais en ligne, jamais en consultation.'))}</p></section>`;
        w.querySelector('.i2a-roman').addEventListener('click', async e => {
            if (e.target.closest('[data-i2a-rnew]')) { R.cur = {id: 0, title: T('Mon récit'), data: {acts: [{title: T('Acte I'), scenes: [{title: '', year: 0, place: '', persons: [], text: ''}]}], characters: [], era: '', notes: ''}}; R.versions = []; R.tab = 'plan'; return drawRoman(); }
            const o = e.target.closest('[data-i2a-ropen]'); if (o) { const d = await get('roman', {id: Number(o.dataset.i2aRopen)}); R.cur = d.roman; R.versions = d.versions; R.tab = 'plan'; drawRoman(); }
        });
    }
    const rPersons = () => { const out = {}; (R.tree?.people || []).forEach(p => { out[p.id] = {id: p.id, name: p.name, by: p.by, dy: p.dy, gender: p.gender}; }); return out; };
    const ageText = a => (a.kind === 'unborn' ? T(a.gender === 'female' ? '{n} n’est pas encore née (naissance en {y})' : '{n} n’est pas encore né (naissance en {y})', {n: a.name, y: a.by}) : a.kind === 'dead' ? T(a.gender === 'female' ? '{n} est morte en {y}' : '{n} est mort en {y}', {n: a.name, y: a.dy}) : a.kind === 'age' ? T('{n} a {a} ans', {n: a.name, a: a.age}) : T('{n} : date de naissance inconnue', {n: a.name}));
    function drawRoman() {
        const w = ws(), r = R.cur, d = r.data; d.acts = d.acts || []; d.characters = d.characters || [];
        const P = rPersons(), nWords = d.acts.reduce((s, a) => s + (a.scenes || []).reduce((t, sc) => t + C().words(sc.text), 0), 0);
        const scene = (sc, ai, si) => { const ages = C().sceneAges(sc, P); return `<div class="i2a-scene" data-ai="${ai}" data-si="${si}"><div class="i2a-scene-h"><input data-f="title" value="${esc(sc.title)}" placeholder="${esc(T('Titre de la scène'))}" aria-label="${esc(T('Titre de la scène'))}"><input data-f="year" type="number" min="0" max="2200" value="${sc.year || ''}" placeholder="${esc(T('Année'))}" aria-label="${esc(T('Année'))}"><input data-f="place" value="${esc(sc.place)}" placeholder="${esc(T('Lieu'))}" aria-label="${esc(T('Lieu'))}">
            <button type="button" class="button small secondary" data-i2a-sup aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="button small secondary" data-i2a-sdel aria-label="${esc(T('Retirer la scène'))}">🗑</button></div>
            <div class="i2a-scene-p">${pickPersons(`sp_${ai}_${si}`, sc.persons)}</div>${ages.length ? `<p class="i2a-ages">${ages.map(a => `<span class="i2a-chip${a.kind === 'unborn' || a.kind === 'dead' ? ' is-warn' : ''}">${esc(ageText(a))}</span>`).join('')}</p>` : ''}
            <textarea data-f="text" rows="5" placeholder="${esc(T('Ton texte pour cette scène…'))}" aria-label="${esc(T('Texte de la scène'))}">${esc(sc.text)}</textarea></div>`; };
        let body = '';
        if (R.tab === 'plan') body = `${d.acts.map((a, ai) => `<details class="i2a-act" open data-ai="${ai}"><summary><input data-af="title" value="${esc(a.title)}" aria-label="${esc(T('Titre de l’acte'))}"> <small class="muted">${esc(T('{n} scènes', {n: (a.scenes || []).length}))}</small></summary>${(a.scenes || []).map((sc, si) => scene(sc, ai, si)).join('')}<button type="button" class="button small secondary" data-i2a-sadd="${ai}">＋ ${esc(T('Une scène'))}</button></details>`).join('')}<p><button type="button" class="button small secondary" data-i2a-aadd>＋ ${esc(T('Un acte'))}</button></p>`;
        if (R.tab === 'people') body = `<p class="muted">${esc(T('Les personnages viennent de l’arbre : leurs dates servent à vérifier la chronologie.'))}</p><div>${pickPersons('chars', d.characters)}</div>
            <ul class="i2a-chars">${d.characters.map(id => P[id] ? `<li><button type="button" class="link-button" data-i2a-person="${id}">${esc(P[id].name)}</button> <small class="muted">${esc([P[id].by || '?', P[id].dy || ''].join(' – '))}</small></li>` : '').join('')}</ul>
            <label>${esc(T('L’époque, les lieux, le ton'))}<textarea data-rf="era" rows="3">${esc(d.era)}</textarea></label><label>${esc(T('Mes notes'))}<textarea data-rf="notes" rows="5">${esc(d.notes)}</textarea></label>`;
        if (R.tab === 'chrono') {
            const all = []; d.acts.forEach((a, ai) => (a.scenes || []).forEach((sc, si) => all.push({sc, ai, si, a})));
            const jumps = C().timelineJumps(d.acts);
            body = `${jumps.length ? `<div class="i2a-warn">${jumps.map(j => `<p>↩ ${esc(T('« {t} » ({y}) vient après une scène de {a} : un retour en arrière voulu ?', {t: d.acts[j.ai].scenes[j.si].title || T('Sans titre'), y: j.year, a: j.after}))}</p>`).join('')}</div>` : ''}
                <ol class="i2a-chrono">${all.filter(x => x.sc.year).sort((x, y) => x.sc.year - y.sc.year).map(x => `<li><b>${x.sc.year}</b> — ${esc(x.sc.title || T('Sans titre'))} <small class="muted">${esc(x.a.title)}${x.sc.place ? ' · ' + esc(x.sc.place) : ''}</small>${C().sceneAges(x.sc, P).map(a => `<br><span class="${a.kind === 'unborn' || a.kind === 'dead' ? 'i2a-bad' : 'muted'}">${esc(ageText(a))}</span>`).join('')}</li>`).join('')}</ol>
                ${all.some(x => !x.sc.year) ? `<p class="muted">${esc(T('{n} scènes sans année.', {n: all.filter(x => !x.sc.year).length}))}</p>` : ''}`;
        }
        if (R.tab === 'versions') body = `<p><button type="button" class="button small" data-i2a-rver>📸 ${esc(T('Garder une version maintenant'))}</button></p>${(R.versions || []).length ? `<ul class="i2a-rlist">${R.versions.map(v => `<li>📜 ${esc(v.label)} <small class="muted">${esc(v.at)}</small> <button type="button" class="button small secondary" data-i2a-rvback="${v.id}">↶ ${esc(T('Revenir à cette version'))}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(T('Aucune version gardée.'))}</p>`}`;
        w.innerHTML = `<section class="page i2a-page i2a-roman">${head('✍️ L’atelier du roman familial', 'Passer de l’arbre à un vrai récit : un plan en actes et en scènes, les personnages tirés de l’arbre, une chronologie vérifiée (« il avait 12 ans à cette date »), des versions. L’atelier ne rédige rien à ta place.')}
            <div class="i2a-bar"><button type="button" class="button small secondary" data-i2a-rlist>← ${esc(T('Mes récits'))}</button><input class="i2a-rname" data-rf="title" value="${esc(r.title)}" aria-label="${esc(T('Titre du récit'))}"><span class="muted">${esc(T('{n} mots', {n: nWords}))}</span>
                <button type="button" class="button" data-i2a-rsave>💾 ${esc(T('Enregistrer'))}</button><button type="button" class="button small secondary" data-i2a-rprint>🖨 ${esc(T('Imprimer'))}</button><button type="button" class="button small secondary" data-i2a-rlayout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>${r.id ? `<button type="button" class="button small secondary" data-i2a-rdel aria-label="${esc(T('Retirer le récit'))}">🗑</button>` : ''}</div>
            <div class="ui-filters" role="tablist">${TABS.map(([k, ic, l]) => `<button type="button" role="tab" data-i2a-rtab="${k}" class="${R.tab === k ? 'is-active' : ''}" aria-selected="${R.tab === k}">${ic} ${esc(T(l))}</button>`).join('')}</div>
            <div class="i2a-rtabbody">${body}</div></section>`;
        const page = w.querySelector('.i2a-roman');
        const sync = () => {
            page.querySelectorAll('[data-rf]').forEach(i => { if (i.dataset.rf === 'title') r.title = i.value; else d[i.dataset.rf] = i.value; });
            page.querySelectorAll('[data-af]').forEach(i => { const a = d.acts[Number(i.closest('[data-ai]').dataset.ai)]; if (a) a.title = i.value; });
            page.querySelectorAll('.i2a-scene').forEach(s => { const sc = d.acts[Number(s.dataset.ai)]?.scenes?.[Number(s.dataset.si)]; if (!sc) return; s.querySelectorAll('[data-f]').forEach(i => { sc[i.dataset.f] = i.dataset.f === 'year' ? (Number(i.value) || 0) : i.value; }); const pk = s.querySelector(`[name="sp_${s.dataset.ai}_${s.dataset.si}"]`); if (pk) sc.persons = idsOf(pk.value); });
            const ch = page.querySelector('[name=chars]'); if (ch) d.characters = idsOf(ch.value);
        };
        // chaque lettre va dans le récit en mémoire ; quitter la page pour une autre l'enregistre (comme « ← Mes récits »), fermer l'app pose la question
        page.addEventListener('input', () => { R.dirty = true; sync(); }); R.page = page;
        const left = new MutationObserver(() => { if (page.isConnected) return; left.disconnect(); if (R.page === page && R.dirty) saveRoman('', true).catch(e => toast(e.message, 'error')); }); left.observe(w, {childList: true});
        page.addEventListener('change', e => { if (e.target.closest('.pk, [data-f="year"]')) { sync(); if (R.tab !== 'plan' || e.target.matches('[data-f="year"]') || e.target.closest('.pk')) { const y = window.scrollY; drawRoman(); window.scrollTo(0, y); } } });
        page.addEventListener('click', async e => {
            const tab = e.target.closest('[data-i2a-rtab]'); if (tab) { sync(); R.tab = tab.dataset.i2aRtab; return drawRoman(); }
            if (e.target.closest('[data-i2a-rlist]')) { sync(); if (R.dirty) await saveRoman(); R.list = (await get('romans')).romans || []; return drawRomans(); }
            if (e.target.closest('[data-i2a-aadd]')) { sync(); d.acts.push({title: T('Acte {n}', {n: d.acts.length + 1}), scenes: []}); R.dirty = true; return drawRoman(); }
            const sa = e.target.closest('[data-i2a-sadd]'); if (sa) { sync(); d.acts[Number(sa.dataset.i2aSadd)].scenes.push({title: '', year: 0, place: '', persons: [], text: ''}); R.dirty = true; return drawRoman(); }
            const sc = e.target.closest('.i2a-scene'); const ai = sc ? Number(sc.dataset.ai) : -1, si = sc ? Number(sc.dataset.si) : -1;
            if (e.target.closest('[data-i2a-sup]') && si > 0) { sync(); const l = d.acts[ai].scenes; [l[si - 1], l[si]] = [l[si], l[si - 1]]; R.dirty = true; return drawRoman(); }
            if (e.target.closest('[data-i2a-sdel]')) { sync(); const gone = d.acts[ai].scenes.splice(si, 1)[0]; R.dirty = true; drawRoman(); return undo(T('Scène retirée.'), async () => { d.acts[ai].scenes.splice(si, 0, gone); }, drawRoman); }
            if (e.target.closest('[data-i2a-rsave]')) { sync(); return saveRoman(); }
            if (e.target.closest('[data-i2a-rver]')) { sync(); return saveRoman(T('Version du {d}', {d: new Date().toLocaleString(lang())})); }
            const vb = e.target.closest('[data-i2a-rvback]'); if (vb) { sync(); const keep = JSON.parse(JSON.stringify(r.data)); const v = await get('roman_version', {id: Number(vb.dataset.i2aRvback)}); r.data = v.data; R.dirty = true; R.tab = 'plan'; drawRoman(); return undo(T('Version « {v} » reprise (pas encore enregistrée).', {v: v.label}), async () => { r.data = keep; }, drawRoman); }
            if (e.target.closest('[data-i2a-rdel]')) { sync(); if (R.dirty) await saveRoman('', true); const id = r.id; await post('remove', {what: 'roman', id}); R.list = (await get('romans')).romans || []; drawRomans(); return undo(T('Récit retiré.'), () => post('restore', {what: 'roman', id}), async () => { R.list = (await get('romans')).romans || []; drawRomans(); }); }
            if (e.target.closest('[data-i2a-rprint]')) { sync(); return ext.i36a?.printDoc ? ext.i36a.printDoc(r.title, romanHtml(r)) : toast(T('La fenêtre « Imprimer » n’est pas chargée.'), 'error'); }
            if (e.target.closest('[data-i2a-rlayout]')) { sync(); return ext.i36a?.toLayout ? ext.i36a.toLayout(r.title, null, romanLines(r)) : toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error'); }
            const pe = e.target.closest('[data-i2a-person]'); if (pe) openPerson(pe.dataset.i2aPerson);
        });
    }
    const romanLines = r => { const out = []; (r.data.acts || []).forEach(a => { out.push(a.title); (a.scenes || []).forEach(s => { if (s.title) out.push(s.title); String(s.text || '').split(/\n{2,}/).forEach(p => { if (p.trim()) out.push(p.trim()); }); }); }); return out; };
    const romanHtml = r => (r.data.acts || []).map(a => `<h2>${esc(a.title)}</h2>${(a.scenes || []).map(s => `${s.title ? `<h3>${esc(s.title)}</h3>` : ''}${String(s.text || '').split(/\n{2,}/).filter(p => p.trim()).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}`).join('')}`).join('');
    window.addEventListener('beforeunload', ev => { if (R.dirty && R.page?.isConnected) { ev.preventDefault(); ev.returnValue = ''; } }); // comme une fenêtre de saisie (app.js)
    async function saveRoman(version = '', quiet = false) {
        const r = R.cur, mark = R.dirty = R.dirty && {}; // ce qui s'écrit pendant l'envoi remplace cette marque : il reste à enregistrer
        const res = await post('roman_save', {id: r.id, title: r.title, data: r.data, version});
        r.id = res.id; const same = R.dirty === mark; if (same) R.dirty = false; if (quiet) return;
        if (version) R.versions = (await get('roman', {id: r.id})).versions; if (same) drawRoman(); toast(version ? T('Version gardée.') : T('Récit enregistré.'), 'success');
    }

    ext.i2a = Object.assign(ext.i2a || {}, {h: H, pages, chapterDom, openEpub, render: (key, token, go) => (pages[key] ? pages[key](token, go) : null)});
})();
