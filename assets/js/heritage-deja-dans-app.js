/* LCNDA — 🔎 « Déjà dans l'app ? » (maquette validée : maquette-enquete-photo-video.html, partie 4) : une image (un fichier, glissée, collée
 * avec Ctrl+V, une image d'une vidéo, ou une photo des médias) → les photos de l'app qui sont la même, recadrée ou zoomée, tournée ou
 * retournée, en noir et blanc ou jaunie (et, si on veut, celles qui se ressemblent seulement).
 *  - Le moteur des empreintes est celui de « Photos semblables » (app-image-prints.js, lib/image_prints.php : calculées une fois, rangées
 *    dans la base, refaites quand un média change) ; on y ajoute ici les 8 sens de l'image cherchée (tournée, retournée : epv-worker.js)
 *    et l'allure des couleurs (noir et blanc, jaunie : app-epv-core.js → tone).
 *  - Où chercher : tout, les photos d'une personne, une enquête, un panier 🧺 ; filtres : une personne déjà étiquetée sur la photo, des
 *    années, un lieu et un rayon (les coordonnées des lieux de l'app) : lib/enquete_photo_video.php → zv_scope.
 *  - Aucune reconnaissance de visages, aucune recherche en ligne : tout se calcule sur cet ordinateur.
 *  - « C'est la même → relier les deux » (↶ Annuler) et « pas la même » (gardé : on ne la propose plus) : media_same_links.
 *  - Consultation / appareil invité : rien n'est écrit (pas d'empreintes rangées), les photos des vivants et des fiches confidentielles ne
 *    sont jamais envoyées par le serveur.
 *  API : LCNDA_EXT.dejaApp = {open({media | blob | file, title, scope}), page(token), mount(hôte, opts), find(q, opts)}
 * Essais : tests/test-enquete-photo-video.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, CORE = () => window.LCNDA_EPV_CORE, P = () => window.LCNDA_IMGPRINT, IP = () => ext.imagePrints;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (op, q = {}) => A().api('ep', {op, ...q});
    const post = (op, body = {}) => A().api('ep_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    const KEY = 'genealogie-deja-dans-app';
    const FIND = [['meme', '＝', 'La même'], ['recadree', '⬚', 'Recadrée ou zoomée'], ['tournee', '↻', 'Tournée ou retournée'], ['ton', '◐', 'Noir et blanc ou jaunie'], ['ressemblante', '～', 'Seulement ressemblante']];
    const KLAB = {meme: 'La même', recadree: 'Recadrée / zoomée', tournee: 'Tournée / retournée', ton: 'Noir et blanc / jaunie', ressemblante: 'Ressemblante'};
    const SUBLAB = {zoom: 'zoomée', recadre: 'recadrée', tournee: SENS('tournée', 'rotated'), retournee: 'retournée (miroir)', nb: 'en noir et blanc', jaunie: 'jaunie ou sépia', format: 'autre format', taille: 'redimensionnée', retouche: 'retouchée', recompresse: 'ré-enregistrée', parfait: 'même fichier', partiel: 'en partie la même', prise: 'autre prise', couleurs: 'autres couleurs'};
    const BADGE = {meme: 'green', recadree: 'yellow', tournee: 'blue', ton: 'blue', ressemblante: 'grey'};
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };
    const findOn = () => { const f = prefs().find; const d = {meme: true, recadree: true, tournee: true, ton: true, ressemblante: false}; return f && typeof f === 'object' ? {...d, ...f} : d; };

    /* ═════════ le moteur : une image → les photos de l'app ═════════ */
    async function sha1Of(blob) { try { const h = new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer())); return Array.from(h, x => x.toString(16).padStart(2, '0')).join(''); } catch (_) { return ''; } }
    /** les empreintes de l'image cherchée, dans les sens demandés → {w, h, prints: {r0, r90…}} */
    async function variants(blob, which) { return ext.epvKit.run({op: 'variants', blob, which}); }
    /**
     * q : {blob, id?, sha1?} · o : {ids (Set ou null), find, exclude, onStep}
     * → [{item, score, k, sub, variant, kind, zone}] du plus sûr au moins sûr
     */
    async function find(q, o = {}) {
        const on = o.find || findOn(), all = await IP().load(o.force);
        const pool = all.items.filter(it => it && Number(it.id) !== Number(q.id || 0) && (!o.ids || o.ids.has(Number(it.id))) && it.print);
        const which = on.tournee ? CORE().DIHEDRAL : ['r0'];
        const v = q.v || (q.v = await variants(q.blob, which));
        const qTone = CORE().tone(v.prints.r0?.c);
        const best = new Map(), rank = {meme: 0, ton: 1, tournee: 2, recadree: 3, ressemblante: 4};
        for (const t of which) {
            const pr = v.prints[t]; if (!pr) continue;
            const rot = /90|270/.test(t), qq = {id: 0, sha1: t === 'r0' ? q.sha1 || '' : '', ext: q.ext || '', w: rot ? v.h : v.w, h: rot ? v.w : v.h, print: pr};
            const res = await P().search(qq, pool, {sens: .6, min: t === 'r0' ? 30 : 60});
            for (const r of res) {
                if (t !== 'r0' && !['identique', 'proche', 'recadree'].includes(r.kind)) continue;
                const mk = CORE().matchKind(r, qTone, CORE().tone(r.item.print?.c), t); if (!mk) continue;
                const id = Number(r.item.id), old = best.get(id);
                const row = {item: r.item, score: r.score, k: mk.k, sub: mk.sub, variant: t, kind: r.kind, zone: r.zone ? (t === 'r0' ? r.zone : CORE().undoDihedralRect(r.zone, t)) : null};
                if (!old || rank[row.k] < rank[old.k] || (rank[row.k] === rank[old.k] && row.score > old.score) || (old.k === 'tournee' && t === 'r0' && row.k !== 'ressemblante')) best.set(id, row);
            }
            o.onStep?.(t);
        }
        return [...best.values()].filter(r => on[r.k]).sort((a, b) => rank[a.k] - rank[b.k] || b.score - a.score);
    }

    /* ═════════ l'écran (une page de Recherche, ou une fenêtre) ═════════ */
    function mount(host, opts = {}) {
        const P0 = prefs();
        const st = {q: null, scope: {scope: 'all', ...(P0.scope || {}), ...(opts.scope || {})}, results: [], busy: false, seq: 0, verdicts: [], showNot: false, masked: 0, ids: null, meta: {}, people: [], baskets: [], inquiries: []};
        if (!['all', 'person', 'inquiry', 'basket'].includes(st.scope.scope)) st.scope.scope = 'all';
        const $ = s => host.querySelector(s);
        host.classList.add('deja');
        host.innerHTML = `<div class="ui-notice is-info deja-promise" role="note">🔒 ${esc(T('Tout se calcule sur cet ordinateur. Aucune reconnaissance de visages, aucune recherche en ligne : on compare seulement les images de l’app entre elles.'))}</div>
            <div class="deja-grid">
              <section class="deja-in"><h3>${esc(T('1. L’image à chercher'))}</h3>
                <div data-deja-drop></div>
                <div class="deja-in-btns"><button type="button" class="button small secondary" data-deja="pick">🖼 ${esc(T('Une photo des médias'))}</button><button type="button" class="button small secondary" data-deja="video">🎞 ${esc(T('Une image d’une vidéo'))}</button></div>
                <p class="muted deja-hint">${esc(T('Ou colle une image avec Ctrl+V.'))}</p>
                <figure class="deja-q" data-deja-q hidden></figure></section>
              <section class="deja-where"><h3>${esc(T('2. Où chercher'))}</h3>
                <label>${esc(T('Chercher dans'))}<select data-deja-scope><option value="all">${esc(T('Toutes les photos, documents et arrêts sur image'))}</option><option value="person">${esc(T('Les photos d’une personne'))}</option><option value="inquiry">${esc(T('Une enquête photo ou vidéo'))}</option><option value="basket">🧺 ${esc(T('Un panier'))}</option></select></label>
                <div data-deja-scope-more></div>
                <details class="deja-filters"${P0.filtersOpen ? ' open' : ''}><summary>${esc(T('Filtres'))}</summary>
                  <label>${esc(T('Une personne étiquetée sur la photo'))}<select data-deja-tag><option value="">${esc(T('— n’importe qui —'))}</option></select></label>
                  <div class="ep-2"><label>${esc(T('Années de'))}<input data-deja-y="y1" inputmode="numeric" maxlength="4" value="${esc(st.scope.y1 || '')}"></label><label>${esc(T('à'))}<input data-deja-y="y2" inputmode="numeric" maxlength="4" value="${esc(st.scope.y2 || '')}"></label></div>
                  <div><span class="pk-lab">${esc(T('Autour d’un lieu'))}</span><div data-deja-place></div></div>
                  <label>${esc(T('Rayon'))} <b data-deja-kmv>${esc(st.scope.km || 25)} km</b><input type="range" min="1" max="200" step="1" data-deja-km value="${esc(st.scope.km || 25)}"></label>
                  <p class="muted">${esc(T('Les personnes : seulement les étiquettes déjà posées sur les photos, jamais devinées sur les visages.'))}</p></details>
                <fieldset class="deja-find"><legend>${esc(T('3. Trouver'))}</legend>${FIND.map(([k, i, l]) => `<label class="checkbox-row"><input type="checkbox" data-deja-find="${k}"${findOn()[k] ? ' checked' : ''}> ${i} ${esc(T(l))}</label>`).join('')}</fieldset>
                <div data-deja-progress></div></section>
            </div>
            <section class="deja-out"><h3 data-deja-count>${esc(T('Résultats'))}</h3><div data-deja-results></div></section>`;
        $('[data-deja-scope]').value = st.scope.scope;

        /* l'image d'entrée */
        const drop = UI().dropZone ? UI().dropZone({accept: 'image/*', multiple: false, text: T('📁 Glisse une image ici, ou clique pour la choisir'), hint: T('Elle n’entre pas dans les médias : elle sert seulement à chercher.'), onFiles: f => f[0] && setBlob(f[0], f[0].name)}) : null;
        if (drop) $('[data-deja-drop]').appendChild(drop);
        else $('[data-deja-drop]').innerHTML = `<input type="file" accept="image/*" data-deja-file>`, $('[data-deja-file]').addEventListener('change', e => e.target.files[0] && setBlob(e.target.files[0], e.target.files[0].name));
        const onPaste = e => {
            if (!host.isConnected) { document.removeEventListener('paste', onPaste); return; }
            if (e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
            const f = [...(e.clipboardData?.items || [])].find(i => i.kind === 'file' && /^image\//.test(i.type))?.getAsFile();
            if (f) { e.preventDefault(); setBlob(f, T('Image collée')); }
        };
        if (!drop) window.LCNDA_PERF.tantQue(host, document, 'paste', onPaste); // sinon la zone « Glisse ici » reçoit déjà Ctrl+V (UI.bindFileDrop)
        async function setBlob(blob, title, media = null) {
            if (!blob || (blob.type && !/^image\//.test(blob.type))) return toast(T('Choisis une image (JPG, PNG, WebP…).'), 'error');
            if (st.q?._local) URL.revokeObjectURL(st.q._local);
            st.q = {blob, title: title || T('Image'), id: Number(media?.id) || 0, filename: media?.filename || '', sha1: media?.sha1 || await sha1Of(blob), ext: String(media?.filename || blob.name || '').split('.').pop().toLowerCase() || String(blob.type).split('/')[1] || '', _local: URL.createObjectURL(blob)};
            const fig = $('[data-deja-q]'); fig.hidden = false;
            fig.innerHTML = `<img src="${esc(st.q._local)}" alt=""><figcaption>${esc(st.q.title)}</figcaption>`;
            loadVerdicts(); run();
        }
        async function setMedia(m) {
            if (!m?.filename) return;
            try { const r = await fetch(mediaUrl(m.filename)); if (!r.ok) throw new Error(String(r.status)); await setBlob(await r.blob(), m.title || m.filename, m); }
            catch (e) { toast(T('Cette image n’a pas pu être lue ({err}).', {err: e.message || e}), 'error'); }
        }
        async function videoFrame() {
            let vids = []; try { vids = (await get('zv_videos')).videos || []; } catch (_) {}
            if (!vids.length) return toast(T('Aucune vidéo dans les médias.'), 'error');
            ext.openDialog?.({eyebrow: T('🔎 DÉJÀ DANS L’APP ?'), title: T('Une image d’une vidéo'), submitLabel: T('Chercher cette image'),
                body: `<div class="form-grid one-column"><label>${esc(T('Vidéo'))}<select name="v">${vids.map(v => `<option value="${v.id}" data-f="${esc(v.filename)}">${esc(v.title || v.filename)}</option>`).join('')}</select></label><label>${esc(T('Moment (min:s)'))}<input name="t" value="0:00"></label></div>`,
                onSubmit: async f => {
                    const o = f.elements.v.selectedOptions[0], t = CORE().parseTime(f.elements.t.value) ?? 0;
                    const blob = await frameOf(mediaUrl(o.dataset.f), t);
                    setBlob(blob, T('{v} à {t}', {v: o.textContent, t: CORE().mmss(t)}));
                }});
        }
        function frameOf(src, t) {
            return new Promise((ok, ko) => {
                const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = src;
                v.addEventListener('error', () => ko(new Error(T('Image illisible'))), {once: true});
                v.addEventListener('loadedmetadata', () => { v.addEventListener('seeked', () => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toBlob(b => (b ? ok(b) : ko(new Error(T('Image illisible')))), 'image/png'); }), {once: true}); v.currentTime = Math.min(Math.max(0, t), Math.max(0, (v.duration || t) - 0.05)); }, {once: true});
            });
        }

        /* où chercher */
        async function paintScopeMore() {
            const box = $('[data-deja-scope-more]'), s = st.scope.scope, Pk = window.LCNDA_PICKER;
            if (s === 'person') {
                box.innerHTML = `<span class="pk-lab">${esc(T('La personne'))}</span>${Pk?.pickerField ? Pk.pickerField({name: 'deja_person', kind: 'person', value: Number(st.scope.person_id) || null}) : ''}`;
                box.querySelector('[name="deja_person"]')?.closest('.picker-field, .pk-field, div')?.addEventListener('picker-change', e => { st.scope.person_id = Number(e.detail?.item?.id) || 0; saveScope(); run(); });
                box.addEventListener('change', e => { if (e.target.name === 'deja_person') { st.scope.person_id = Number(e.target.value) || 0; saveScope(); run(); } }, {once: false});
            } else if (s === 'inquiry') {
                if (!st.inquiries.length) { try { st.inquiries = (await get('list')).inquiries || []; } catch (_) {} }
                box.innerHTML = `<label>${esc(T('L’enquête'))}<select data-deja-inq><option value="">${esc(T('— choisir —'))}</option>${st.inquiries.map(q => `<option value="${q.id}"${Number(st.scope.inquiry_id) === Number(q.id) ? ' selected' : ''}>${q.kind === 'video' ? '🎞' : q.kind === 'journal' ? '📰' : '📷'} ${esc(q.title)}</option>`).join('')}</select></label>`;
                box.querySelector('[data-deja-inq]').onchange = e => { st.scope.inquiry_id = Number(e.target.value) || 0; saveScope(); run(); };
            } else if (s === 'basket') {
                if (!st.baskets.length) { try { st.baskets = (await get('zv_baskets')).baskets || []; } catch (_) {} }
                box.innerHTML = st.baskets.length ? `<label>🧺 ${esc(T('Le panier'))}<select data-deja-basket><option value="">${esc(T('— choisir —'))}</option>${st.baskets.map(b => `<option value="${b.id}"${Number(st.scope.basket_id) === b.id ? ' selected' : ''}>${esc(b.name)} (${b.n})</option>`).join('')}</select></label>` : `${window.LCNDA_APP.empty(T('Aucun panier pour l’instant.'))}`;
                box.querySelector('[data-deja-basket]')?.addEventListener('change', e => { st.scope.basket_id = Number(e.target.value) || 0; saveScope(); run(); });
            } else box.innerHTML = '';
        }
        const saveScope = () => { const {scope, y1, y2, km} = st.scope; setPrefs({scope: {scope, y1, y2, km}}); };
        $('[data-deja-scope]').addEventListener('change', e => { st.scope.scope = e.target.value; saveScope(); paintScopeMore(); run(); });
        get('zv_tag_people').then(d => { st.people = d.people || []; const s = $('[data-deja-tag]'); if (!s) return; s.insertAdjacentHTML('beforeend', st.people.map(p => `<option value="${p.id}">${esc(p.name)} (${p.n})</option>`).join('')); if (st.scope.tag_person) s.value = String(st.scope.tag_person); }).catch(() => {});
        $('[data-deja-tag]').addEventListener('change', e => { st.scope.tag_person = Number(e.target.value) || 0; run(); });
        host.querySelectorAll('[data-deja-y]').forEach(i => i.addEventListener('change', () => { st.scope[i.dataset.dejaY] = /^\d{3,4}$/.test(i.value.trim()) ? Number(i.value) : ''; saveScope(); run(); }));
        const Pk = window.LCNDA_PICKER;
        if (Pk?.pickerField) {
            const pl = $('[data-deja-place]'); pl.innerHTML = Pk.pickerField({name: 'deja_place', kind: 'place', value: null});
            pl.addEventListener('picker-change', e => { st.scope.place_id = Number(e.detail?.item?.id) || 0; run(); });
            pl.addEventListener('change', e => { if (e.target.name === 'deja_place') { st.scope.place_id = Number(e.target.value) || 0; run(); } });
        }
        const km = $('[data-deja-km]'); km.addEventListener('input', () => { $('[data-deja-kmv]').textContent = `${km.value} km`; });
        km.addEventListener('change', () => { st.scope.km = Number(km.value); saveScope(); if (st.scope.place_id) run(); });
        host.querySelector('.deja-filters').addEventListener('toggle', e => setPrefs({filtersOpen: e.currentTarget.open}));
        host.querySelectorAll('[data-deja-find]').forEach(c => c.addEventListener('change', () => { const f = findOn(); f[c.dataset.dejaFind] = c.checked; setPrefs({find: f}); if (c.dataset.dejaFind === 'tournee' && st.q) st.q.v = null; run(); }));
        host.addEventListener('click', async e => {
            const b = e.target.closest('[data-deja]'); if (!b) return;
            if (b.dataset.deja === 'pick') { const m = await (window.LCNDA_PICKER?.openMediaPicker || A().openMediaPicker)?.({types: ['image'], title: T('🔎 Une photo des médias à chercher')}); if (m) setMedia(Array.isArray(m) ? m[0] : m); }
            if (b.dataset.deja === 'video') videoFrame();
            if (b.dataset.deja === 'index') { IP().run(); paintProgress(); }
            if (b.dataset.deja === 'shownot') { st.showNot = !st.showNot; paintResults(); }
        });

        /* les empreintes de la base : préparées une fois (pas en consultation) */
        async function paintProgress() {
            const box = $('[data-deja-progress]'); if (!box || !IP()) return;
            const J = IP().job;
            if (J.running) { const pct = J.total ? Math.round(J.done / J.total * 100) : 0; box.innerHTML = `<div class="deja-progress" role="status" data-deja-indexing>${esc(T('Je prépare les empreintes des photos : {done} / {total} (une seule fois, sur cet ordinateur).', {done: J.done, total: J.total}))}<span class="isim-bar deja-bar"><i style="width:${pct}%"></i></span></div>`; return; }
            let s = null; try { s = (await IP().load()).status; } catch (_) {}
            const left = s ? Math.max(0, (s.readable || 0) - (s.done || 0)) : 0;
            box.innerHTML = left ? (ro() ? `<p class="muted">${esc(T('{n} photos n’ont pas encore d’empreinte : en consultation, rien n’est calculé ni rangé.', {n: left}))}</p>` : `<p class="muted">${esc(T('{n} photos n’ont pas encore d’empreinte.', {n: left}))} <button type="button" class="link-button" data-deja="index">${esc(T('Les préparer maintenant'))}</button></p>`) : '';
        }
        const onJob = () => { if (!host.isConnected) { IP()?.job.listeners.delete(onJob); return; } paintProgress(); clearTimeout(st.jt); if (!IP().job.running && st.q) st.jt = setTimeout(() => run(true), 300); };
        if (IP()) { IP().job.listeners.add(onJob); if (!ro() && !IP().job.ran) IP().load().then(a => { const s = a.status || {}; if ((s.readable || 0) > (s.done || 0)) IP().run(); paintProgress(); }).catch(() => {}); else paintProgress(); }

        /* ce qu'on a déjà dit */
        async function loadVerdicts() { st.verdicts = []; if (!st.q) return; try { st.verdicts = (await get('zv_same', st.q.id ? {media_id: st.q.id} : {sha1: st.q.sha1})).links || []; } catch (_) {} paintResults(); }
        const verdictOf = id => st.verdicts.slice().reverse().find(v => v.other === Number(id));

        /* chercher */
        const finished = () => { st.done = (st.done || 0) + 1; host.dataset.dejaDone = String(st.done); }; // une recherche finie (pour les essais et les lecteurs d'écran)
        async function run(force = false) {
            if (!st.q) return paintResults();
            const seq = ++st.seq; st.busy = true; paintResults();
            try {
                const sc = st.scope, q = {scope: sc.scope};
                if (sc.scope === 'person') q.person_id = sc.person_id || 0; if (sc.scope === 'inquiry') q.inquiry_id = sc.inquiry_id || 0; if (sc.scope === 'basket') q.basket_id = sc.basket_id || 0;
                if (sc.tag_person) q.tag_person = sc.tag_person; if (sc.y1) q.y1 = sc.y1; if (sc.y2) q.y2 = sc.y2; if (sc.place_id) { q.place_id = sc.place_id; q.km = sc.km || 25; }
                const where = await get('zv_scope', q);
                st.ids = new Set((where.ids || []).map(Number)); st.meta = where.meta || {}; st.masked = where.masked || 0;
                const res = await find(st.q, {ids: st.ids, force});
                if (seq !== st.seq) return;
                st.results = res;
            } catch (e) { if (seq === st.seq) { st.busy = false; $('[data-deja-results]').innerHTML = UI().notice ? UI().notice('error', esc(e.message || String(e))) : esc(e.message); finished(); } return; }
            st.busy = false; paintResults(); finished();
        }
        function paintResults() {
            const box = $('[data-deja-results]'), head = $('[data-deja-count]'); if (!box) return;
            if (!st.q) { head.textContent = T('Résultats'); box.innerHTML = A().emptyState ? A().emptyState({icon: '🔎', text: T('Donne une image à chercher'), hint: T('Un fichier, une image glissée ou collée, une photo des médias ou une image d’une vidéo.')}) : ''; return; }
            if (st.busy) { head.textContent = T('Résultats'); box.innerHTML = `<p class="muted" role="status" data-deja-busy><span class="ui-spin" aria-hidden="true"></span> ${esc(T('Je compare l’image avec les photos de l’app…'))}</p>`; return; }
            const nots = st.results.filter(r => verdictOf(r.item.id)?.verdict === 'not'), rows = st.results.filter(r => st.showNot || verdictOf(r.item.id)?.verdict !== 'not');
            head.textContent = T('Résultats ({n})', {n: rows.length});
            const meta = id => st.meta[id] || st.meta[String(id)] || {};
            box.innerHTML = `${st.masked ? `<p class="muted deja-masked" data-deja-masked>🔒 ${esc(T('{n} photos ne sont pas montrées (personnes vivantes ou fiches confidentielles).', {n: st.masked}))}</p>` : ''}
                ${rows.length ? `<ol class="deja-list">${rows.map(r => { const it = r.item, v = verdictOf(it.id), m = meta(it.id);
                    return `<li class="deja-row" data-deja-row="${it.id}" data-deja-kind="${r.k}"><span class="deja-th"><img src="${esc(mediaUrl(it.thumbnail || it.filename))}" alt="" loading="lazy"></span>
                        <span class="deja-txt"><b>${esc(it.title || it.filename)}</b><small class="muted">${[it.date_text, m.km != null ? T('à {n} km', {n: m.km}) : ''].filter(Boolean).map(esc).join(' · ')}</small>
                        <span class="deja-kind"><b class="deja-pct" data-deja-pct>${r.score} %</b> ${UI().badge ? UI().badge(T(KLAB[r.k]), BADGE[r.k]) : esc(T(KLAB[r.k]))}${r.sub && SUBLAB[r.sub] ? ` <small class="muted">${esc(T(SUBLAB[r.sub]))}</small>` : ''}${v?.verdict === 'same' ? ` <span class="deja-linked">🔗 ${esc(T('reliées'))}</span>` : ''}${v?.verdict === 'not' ? ` <span class="muted">✕ ${esc(T('pas la même'))}</span>` : ''}</span></span>
                        <span class="deja-act"><button type="button" class="button small secondary" data-deja-open="${it.id}">${esc(T('Ouvrir'))}</button><button type="button" class="button small secondary" data-deja-cmp="${it.id}">⇆ ${esc(T('Comparer'))}</button>
                        ${ro() ? '' : `${v?.verdict === 'same' ? '' : `<button type="button" class="button small" data-deja-same="${it.id}">🔗 ${esc(T('C’est la même → relier les deux'))}</button>`}${v ? '' : `<button type="button" class="button small secondary" data-deja-not="${it.id}">✕ ${esc(T('Pas la même'))}</button>`}`}</span></li>`; }).join('')}</ol>`
                    : (A().emptyState ? A().emptyState({icon: '🔎', text: T('Rien trouvé dans l’app'), hint: IP()?.job.running ? T('Les empreintes ne sont pas toutes prêtes : la recherche se complète toute seule.') : T('Essaie « Seulement ressemblante », ou élargis l’endroit où chercher.')}) : `${window.LCNDA_APP.empty(T('Rien trouvé dans l’app'))}`)}
                ${nots.length ? `<p class="muted"><button type="button" class="link-button" data-deja="shownot">${esc(st.showNot ? T('Cacher celles dites « pas la même »') : T('{n} déjà dites « pas la même » : les montrer', {n: nots.length}))}</button></p>` : ''}`;
        }
        host.querySelector('[data-deja-results]').addEventListener('click', async e => {
            const byId = id => st.results.find(r => Number(r.item.id) === Number(id));
            const o = e.target.closest('[data-deja-open]'); if (o) { const it = byId(o.dataset.dejaOpen)?.item; if (it) A().openLightbox?.([{id: Number(it.id), filename: it.filename, thumbnail: it.thumbnail, title: it.title, media_type: 'image', date_text: it.date_text || ''}], 0, true); return; }
            const c = e.target.closest('[data-deja-cmp]'); if (c) return compare(byId(c.dataset.dejaCmp));
            const s = e.target.closest('[data-deja-same]'); if (s) return verdict(byId(s.dataset.dejaSame), 'same', s);
            const n = e.target.closest('[data-deja-not]'); if (n) return verdict(byId(n.dataset.dejaNot), 'not', n);
        });
        /** côte à côte (l'outil « Comparer deux photos » quand les deux sont dans l'app ; sinon une fenêtre simple) */
        function compare(r) {
            if (!r) return;
            if (st.q.id && ext.openPhotoCompare) return ext.openPhotoCompare({a: st.q.id, b: Number(r.item.id)});
            const d = document.createElement('dialog'); d.className = 'modal deja-cmp-dlg';
            d.innerHTML = `<header class="ui-topbar"><b>⇆ ${esc(T('Côte à côte'))}</b><span class="ui-topbar-spacer"></span><button type="button" class="icon-button" data-close aria-label="${esc(T('Fermer'))}">×</button></header>
                <div class="deja-cmp"><figure><img src="${esc(st.q._local)}" alt=""><figcaption>${esc(st.q.title)}</figcaption></figure><figure><img src="${esc(mediaUrl(r.item.filename))}" alt=""><figcaption>${esc(r.item.title || r.item.filename)} · ${r.score} % · ${esc(T(KLAB[r.k]))}</figcaption></figure></div>`;
            document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.querySelector('[data-close]').onclick = () => d.close(); d.showModal();
        }
        async function verdict(r, v, btn) {
            if (!r || ro()) return; btn.disabled = true;
            let added = null;
            try {
                let a = st.q.id;
                if (v === 'same' && !a) { // l'image de l'ordinateur entre d'abord dans les Documents
                    const fd = new FormData(); fd.append('op', 'zv_upload'); fd.append('csrf', A().state?.csrf || ''); fd.append('title', st.q.title); fd.append('file', st.q.blob, st.q.blob.name || `image.${st.q.ext || 'png'}`);
                    const res = await fetch('api.php?action=ep_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state?.csrf || '', Accept: 'application/json'}});
                    const d = await res.json(); if (!res.ok || d.error) throw new Error(d.error || `Erreur ${res.status}`);
                    added = (d.result ?? d).media; a = Number(added.id); st.q.id = a;
                }
                const out = await post('zv_same', {media_a: a, media_b: Number(r.item.id), query_sha1: st.q.sha1, verdict: v, score: r.score, how: r.k});
                await loadVerdicts();
                undoToast(v === 'same' ? (added ? T('Image ajoutée aux Documents et reliée à « {t} »', {t: r.item.title || r.item.filename}) : T('Reliées : « {t} » est la même image', {t: r.item.title || r.item.filename})) : T('« Pas la même » : on ne la proposera plus'), {undo: async () => {
                    await post('zv_same_delete', {id: out.id});
                    if (added) { await post('zv_frame_undo', {media_id: added.id}).catch(() => {}); st.q.id = 0; }
                    await loadVerdicts();
                }});
            } catch (e) { toast(e.message, 'error'); btn.disabled = false; }
        }

        paintScopeMore(); paintResults();
        if (opts.media) setMedia(opts.media); else if (opts.blob || opts.file) setBlob(opts.blob || opts.file, opts.title || opts.file?.name);
        return {setBlob, setMedia, run, state: st};
    }

    /** une fenêtre (depuis une photo, une enquête, une vidéo) */
    function open(opts = {}) {
        document.querySelector('dialog.deja-dlg')?.close();
        const d = document.createElement('dialog'); d.className = 'modal deja-dlg';
        d.innerHTML = `<header class="ui-topbar"><span aria-hidden="true">🔎</span><b>${esc(T('Déjà dans l’app ?'))}</b><span class="ui-topbar-spacer"></span><button type="button" class="icon-button" data-deja-close aria-label="${esc(T('Fermer'))}">×</button></header><div class="deja-body" data-deja-host></div>`;
        document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.querySelector('[data-deja-close]').onclick = () => d.close();
        d.showModal();
        d._deja = mount(d.querySelector('[data-deja-host]'), opts);
        return d;
    }
    /** Recherche › 🔎 Déjà dans l'app ? */
    function page(token) {
        const st = A().state, ws = document.getElementById('workspace'); if (!ws || (token != null && st && token !== st.workspaceToken)) return;
        const sec = document.createElement('section'); sec.className = 'page deja-page';
        sec.innerHTML = `${UI().pageHeader ? UI().pageHeader({where: T('Recherche'), icon: '🔎', title: T('Déjà dans l’app ?'), help: esc(T('Une image (un fichier, glissée, collée, ou une image d’une vidéo) : est-elle déjà dans l’app, même recadrée, tournée, en noir et blanc ou jaunie ?'))}) : `<h2>🔎 ${esc(T('Déjà dans l’app ?'))}</h2>`}<div data-deja-host></div>`;
        ws.replaceChildren(sec);
        sec._deja = mount(sec.querySelector('[data-deja-host]'), {});
    }

    /* ═════════ les portes d'entrée : chaque photo ═════════ */
    const mediaOfId = async id => { try { return (await get('zv_media', {media_id: id})).media; } catch (_) { return null; } };
    function decorate() {
        document.querySelectorAll('[data-ep-media]').forEach(b => {
            // une seule fois par bouton : la page peut ranger le bouton ajouté ailleurs (menu ⋯, K5) — sans cette marque, on en rajoutait sans fin
            if (b.dataset.dejaDone || b.nextElementSibling?.matches?.('[data-deja-media]')) return;
            b.dataset.dejaDone = '1';
            const box = b.closest('.ui-ph-actions, dialog, section') || b.parentElement;
            if (box?.querySelector(`[data-deja-media="${CSS.escape(String(b.dataset.epMedia))}"]`)) return;
            const x = document.createElement('button'); x.type = 'button'; x.className = b.className || 'button secondary'; x.dataset.dejaMedia = b.dataset.epMedia; x.textContent = `🔎 ${T('Déjà dans l’app ?')}`; x.title = T('Chercher cette image parmi les photos de l’app (même recadrée, tournée, en noir et blanc…)');
            b.after(x);
        });
        const at = document.getElementById('lightbox-caption'); // la visionneuse : sous le titre de l'image, toujours visible
        if (at && !document.getElementById('deja-lightbox-open')) {
            const x = document.createElement('button'); x.type = 'button'; x.className = 'button small secondary deja-lb'; x.id = 'deja-lightbox-open'; x.textContent = `🔎 ${T('Déjà dans l’app ?')}`; x.title = T('Chercher cette image parmi les photos de l’app (même recadrée, tournée, en noir et blanc…)');
            at.after(x);
            x.addEventListener('click', () => { const S = A().state, it = S?.lightboxMedia?.[S.lightboxIndex]; if (it?.filename) open({media: it}); });
        }
    }
    document.addEventListener('click', async e => {
        const b = e.target.closest?.('[data-deja-media]'); if (!b) return;
        e.preventDefault(); const id = Number(b.dataset.dejaMedia);
        const m = await mediaOfId(id); if (m?.filename) open({media: m}); else toast(T('Cette image n’a pas pu être lue.'), 'error');
    });
    let dT = 0; new MutationObserver(() => { clearTimeout(dT); dT = setTimeout(decorate, 220); }).observe(document.documentElement, {childList: true, subtree: true});
    function ctxImage(e) {
        const img = e.target.closest?.('img'); if (!img) return [];
        const src = img.getAttribute('src') || '', m = /(?:^|\/)media\/([^?#"]+)/.exec(src); if (!m) return [];
        if (img.closest('.deja')) return [];
        const file = decodeURIComponent(m[1]);
        return [{icon: '🔎', label: T('Déjà dans l’app ?'), inEditor: true, run: async () => {
            let id = Number(img.closest('[data-media-id]')?.dataset.mediaId || img.dataset.mediaId || 0);
            if (!id) { try { id = Number((await get('by_file', {file})).media?.id || 0); } catch (_) {} }
            open({media: {id, filename: file, title: img.alt || file}});
        }}];
    }
    ctxImage._deja = true;
    const UIr = window.LCNDA_UI = window.LCNDA_UI || {};
    if (!(UIr.ctxExtras || []).some(f => f._deja)) (UIr.ctxExtras = UIr.ctxExtras || []).push(ctxImage);

    ext.dejaApp = {open, page, mount, find, KEY};
})();
