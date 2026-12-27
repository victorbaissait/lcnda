/* LCNDA — 📷 « Vue d'ensemble et zooms » dans chaque enquête photo (maquette validée : maquette-enquete-photo-video.html, partie 1).
 * Serveur : lib/enquete_photo_video.php (GET ep op=zv_get ; POST ep_write op=zv_zoom_save · zv_zoom_delete · zv_zoom_restore · zv_kind).
 * Calculs : app-epv-core.js, dans un fil à part (epv-worker.js) — la page reste libre. Essais : tests/test-enquete-photo-video.js.
 *
 *  - Un zoom : une autre photo prise de plus près (reliée à un cadre sur la vue d'ensemble), ou un cadre tracé dans la photo (✂).
 *  - Un clic sur un cadre ouvre le zoom à côté : « ◧ Côte à côte » ou « ⟷ Avant / après » (curseur).
 *  - « 🪄 Placer le zoom tout seul » : où le gros plan se trouve sur la vue d'ensemble (corrélation sur des images réduites, plusieurs échelles) ;
 *    on corrige ensuite le cadre à la main (glisser, poignée du coin).
 *  - Les indices de l'enquête (« 🔎 Ajouter un indice » : relié au zoom), les notes et les personnes déjà étiquetées (étiquettes posées à la
 *    main, jamais devinées) marchent sur les zooms. Tout est gardé dans la base, avec « ↶ Annuler ».
 * Aussi : ext.epvKit (le fil de calcul partagé avec heritage-enquete-photo-journal.js, heritage-enquete-video.js, heritage-deja-dans-app.js).
 * Réglage : genealogie-enquete-photo-video (la vue du zoom : côte à côte ou avant / après). Mode consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, CORE = () => window.LCNDA_EPV_CORE;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const mediaSrc = m => (m && m.filename ? `media/${encodeURIComponent(m.filename)}` : '');
    const KEY = 'genealogie-enquete-photo-video';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };
    const pct = v => `${(Number(v) * 100).toFixed(3)}%`;

    /* ═════════ le fil de calcul partagé (epv-worker.js), sinon ici ═════════ */
    const WK = {w: null, broken: typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', seq: 0, wait: new Map()};
    function worker() {
        if (WK.broken) return null; if (WK.w) return WK.w;
        try { WK.w = new Worker('assets/js/epv-worker.js?v=1'); } catch (_) { WK.broken = true; return null; }
        WK.w.onmessage = e => { const d = e.data || {}, p = WK.wait.get(d.id); if (!p) return; WK.wait.delete(d.id); if (d.error) p.ko(new Error(d.error)); else p.ok(d.result); };
        WK.w.onerror = () => { WK.broken = true; WK.w = null; WK.wait.forEach(p => p.retry()); WK.wait.clear(); };
        return WK.w;
    }
    async function here(msg) { // la même chose sans fil à part (navigateur trop ancien)
        const C = CORE();
        if (msg.op === 'place') return C.placeZoom({rgba: msg.over.data, w: msg.over.w, h: msg.over.h}, {rgba: msg.close.data, w: msg.close.w, h: msg.close.h}, msg.opts || {});
        if (msg.op === 'sharp') return C.sharpest(msg.frames.map(f => ({t: f.t, rgba: f.data, w: f.w, h: f.h})));
        if (msg.op === 'colors') { const mask = C.polyMask(msg.poly, msg.w, msg.h); return {colors: C.dominantColors(msg.data, msg.w, msg.h, mask, 5), dots: C.dotScreen(C.gray(msg.data, msg.w, msg.h), msg.w, msg.h, mask)}; }
        if (msg.op === 'edges') return C.matchEdges(msg.frags.map(f => ({id: f.id, edges: C.edgeProfiles(f.data, f.w, f.h, f.poly)})));
        if (msg.op === 'variants') {
            const P = window.LCNDA_IMGPRINT, img = await loadImg(URL.createObjectURL(msg.blob)), px = pixels(img, 512), prints = {};
            for (const t of msg.which || C.DIHEDRAL) {
                const d = t === 'r0' ? {data: px.data, w: px.w, h: px.h} : C.dihedral(px.data, px.w, px.h, t), ws = P.workSize(d.w, d.h), c = document.createElement('canvas'); c.width = ws.w; c.height = ws.h;
                const s = document.createElement('canvas'); s.width = d.w; s.height = d.h; s.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.data), d.w, d.h), 0, 0);
                const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#fff'; g.fillRect(0, 0, ws.w, ws.h); g.drawImage(s, 0, 0, ws.w, ws.h);
                prints[t] = P.fromPixels(g.getImageData(0, 0, ws.w, ws.h).data, ws.w, ws.h, {w: d.w === px.w ? img.naturalWidth : img.naturalHeight, h: d.w === px.w ? img.naturalHeight : img.naturalWidth});
            }
            return {w: img.naturalWidth, h: img.naturalHeight, prints};
        }
        throw new Error('?');
    }
    function run(msg) {
        const w = worker(); if (!w) return here(msg);
        return new Promise((ok, ko) => { const id = ++WK.seq; WK.wait.set(id, {ok, ko, retry: () => here(msg).then(ok, ko)}); w.postMessage({...msg, id}); });
    }
    const imgCache = new Map();
    function loadImg(src) {
        if (imgCache.has(src)) return imgCache.get(src);
        const p = new Promise((ok, ko) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => ko(new Error(T('Cette image n’a pas pu être lue.'))); im.src = src; });
        if (!String(src).startsWith('blob:')) imgCache.set(src, p);
        p.catch(() => imgCache.delete(src));
        return p;
    }
    /** les pixels d'une image (ou d'un morceau 0–1), réduits à maxSide → {data, w, h} */
    function pixels(img, maxSide = 640, r = null) {
        const W = img.naturalWidth || img.videoWidth || img.width, H = img.naturalHeight || img.videoHeight || img.height;
        const sx = r ? r.x * W : 0, sy = r ? r.y * H : 0, sw = Math.max(1, r ? r.w * W : W), sh = Math.max(1, r ? r.h * H : H);
        const k = Math.min(1, maxSide / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true});
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        return {data: g.getImageData(0, 0, w, h).data, w, h};
    }
    ext.epvKit = {run, loadImg, pixels, mediaSrc, prefs, setPrefs, KEY, inWorker: () => !!WK.w && !WK.broken};

    /* ═════════ l'état d'une enquête ouverte ═════════ */
    const ST = new WeakMap(); // dlg → {data, sel, mode, view, overId}
    const stOf = api => { let s = ST.get(api.dlg); if (!s) { s = {data: null, sel: 0, mode: '', view: prefs().zoomView === 'slider' ? 'slider' : 'side', overId: 0, slider: 50, loading: null}; ST.set(api.dlg, s); } return s; };
    async function load(api, force = false) {
        const s = stOf(api);
        if (s.data && !force) return s.data;
        if (!s.loading || force) s.loading = api.get('zv_get').then(d => { s.data = d; return d; }).finally(() => { s.loading = null; });
        return s.loading;
    }
    const mediaOf = (s, id) => (s.data?.media || []).find(m => Number(m.id) === Number(id)) || null;
    /** la vue d'ensemble : l'image choisie, sinon l'image affichée dans l'enquête */
    function overview(api, s) {
        const ims = (api.images || []).filter(i => !i.media?.missing && i.media?.media_type !== 'video');
        const cur = ims.find(i => Number(i.media_id) === Number(s.overId)) || ims.find(i => i === api.img) || ims[0];
        if (cur) s.overId = Number(cur.media_id);
        return cur ? cur.media : null;
    }
    const zoomsOf = (s, mid) => (s.data?.zooms || []).filter(z => ['photo', 'frame'].includes(z.kind) && Number(z.base_media_id) === Number(mid));
    const zLabel = z => `🔍 ${z.num} · ${z.label || (z.kind === 'photo' ? T('photo plus précise') : T('cadre'))}`;
    const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    /** les personnes déjà étiquetées (à la main) dans le cadre, et sur la photo prise de près */
    function peopleOf(s, z) {
        const out = new Map();
        (s.data?.tags || []).forEach(t => {
            const inZoom = Number(t.media_id) === Number(z.base_media_id) && inter(z, t) > 0.3 * t.w * t.h;
            const onClose = z.media_id && Number(t.media_id) === Number(z.media_id);
            if ((inZoom || onClose) && t.person_id) out.set(t.person_id, t);
        });
        return [...out.values()];
    }

    /* ═════════ écrire (↶ Annuler partout) ═════════ */
    async function saveZoom(api, z, patch, msg) {
        const s = stOf(api), before = {}; Object.keys(patch).forEach(k => { before[k] = z[k]; });
        try {
            const cur = () => (s.data?.zooms || []).find(x => x.id === z.id) || z; // les données ont pu être relues entre-temps
            const r = await api.post('zv_zoom_save', {id: z.id, ...patch}); Object.assign(cur(), r.zoom); paint(api);
            if (msg) undoToast(msg, {undo: async () => { const x = await api.post('zv_zoom_save', {id: z.id, ...before}); Object.assign(cur(), x.zoom); paint(api); }, redo: async () => { const x = await api.post('zv_zoom_save', {id: z.id, ...patch}); Object.assign(cur(), x.zoom); paint(api); }});
            return cur();
        } catch (e) { toast(e.message, 'error'); await load(api, true); paint(api); return null; } finally { void s; }
    }
    async function addZoom(api, body, msg) {
        const s = stOf(api);
        try {
            const r = await api.post('zv_zoom_save', {inquiry_id: api.inq.id, ...body}); s.sel = r.zoom.id;
            if (body.media_id && !mediaOf(s, body.media_id)) await load(api, true); // la photo prise de près : relue avec le zoom
            if (!s.data.zooms.some(x => x.id === r.zoom.id)) s.data.zooms.push(r.zoom);
            paint(api);
            undoToast(msg || T('Zoom {n} ajouté', {n: r.zoom.num}), {undo: async () => { await api.post('zv_zoom_delete', {id: r.zoom.id}); s.data.zooms = s.data.zooms.filter(x => x.id !== r.zoom.id); if (s.sel === r.zoom.id) s.sel = 0; paint(api); }});
            return s.data.zooms.find(x => x.id === r.zoom.id) || r.zoom;
        } catch (e) { toast(e.message, 'error'); return null; }
    }
    async function removeZoom(api, z) {
        const s = stOf(api);
        try {
            const r = await api.post('zv_zoom_delete', {id: z.id}); s.data.zooms = s.data.zooms.filter(x => x.id !== z.id); if (s.sel === z.id) s.sel = 0; paint(api);
            undoToast(T('Zoom {n} supprimé', {n: z.num}), {undo: async () => { await api.post('zv_zoom_restore', {row: r.row}); await load(api, true); s.sel = z.id; paint(api); }});
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ═════════ 🪄 Placer le zoom tout seul ═════════ */
    async function autoPlace(api, z) {
        const s = stOf(api), over = overview(api, s), close = mediaOf(s, z.media_id);
        if (!over || !close) return toast(T('Il faut une photo prise de plus près pour la placer toute seule.'), 'error');
        const btn = api.dlg.querySelector('[data-epz="auto"]'); if (btn) { btn.disabled = true; btn.textContent = `🪄 ${T('Je cherche où il se trouve…')}`; }
        try {
            const [oi, ci] = await Promise.all([loadImg(mediaSrc(over)), loadImg(mediaSrc(close))]);
            const r = await run({op: 'place', over: pixels(oi, 640), close: pixels(ci, 400)});
            if (!r) throw new Error(T('Je n’ai pas trouvé où ce gros plan se trouve.'));
            const sure = r.sure ? T('sûr à {p} %', {p: Math.round(r.score * 100)}) : T('à vérifier ({p} %)', {p: Math.round(Math.max(0, r.score) * 100)});
            await saveZoom(api, z, {x: r.x, y: r.y, w: r.w, h: r.h, data: {...(z.data || {}), auto: {score: r.score, at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}}}, T('🪄 Zoom {n} placé tout seul ({how}) : corrige le cadre à la main si besoin', {n: z.num, how: sure}));
            return r;
        } catch (e) { toast(e.message, 'error'); return null; }
        finally { if (btn) { btn.disabled = false; btn.textContent = `🪄 ${T('Placer le zoom tout seul')}`; } }
    }

    /* ═════════ dessin ═════════ */
    function leftHost(api) {
        const main = api.dlg.querySelector('.ep-main'); if (!main) return null;
        let el = main.querySelector(':scope > .epz-left');
        if (!el) { el = document.createElement('section'); el.className = 'epz-left'; main.querySelector('.ep-left')?.after(el); }
        return el;
    }
    function paint(api) {
        const s = stOf(api); const host = api.dlg.querySelector('.ep-main > .epz-left'); if (!host || !s.data) return;
        const over = overview(api, s), ro = api.ro || s.data.ro;
        if (!over) { host.innerHTML = `<div class="epz-empty">${A().emptyState ? A().emptyState({icon: '📷', text: T('Pas encore de photo d’ensemble'), hint: T('Ajoute une photo à l’enquête : elle sera la vue d’ensemble.')}) : esc(T('Pas encore de photo d’ensemble'))}</div>`; return; }
        const zs = zoomsOf(s, over.id), sel = zs.find(z => z.id === s.sel) || null;
        const ims = (api.images || []).filter(i => !i.media?.missing && i.media?.media_type !== 'video');
        const pick = ims.length > 1 ? `<label class="epz-pick">${esc(T('Vue d’ensemble'))} <select data-epz-over>${ims.map(i => `<option value="${i.media_id}"${Number(i.media_id) === Number(over.id) ? ' selected' : ''}>${esc(api.letterOf(i))} · ${esc(i.media?.title || '')}</option>`).join('')}</select></label>` : '';
        const frames = zs.map(z => `<button type="button" class="epz-frame${z.id === s.sel ? ' is-sel' : ''}${z.kind === 'photo' ? ' is-photo' : ''}" data-epz-frame="${z.id}" style="left:${pct(z.x)};top:${pct(z.y)};width:${pct(z.w)};height:${pct(z.h)};${z.color ? `--epz-c:${esc(z.color)}` : ''}" aria-label="${esc(zLabel(z))}"><span>${esc(zLabel(z))}</span>${z.id === s.sel && !ro ? '<i class="epz-h" data-epz-handle aria-hidden="true"></i>' : ''}</button>`).join('');
        host.innerHTML = `<div class="epz-bar">${pick}
                ${ro ? '' : `<button type="button" class="button small" data-epz="add">＋ ${esc(T('Ajouter un zoom (photo plus précise)'))}</button>
                <button type="button" class="button small secondary${s.mode === 'draw' ? ' is-on' : ''}" data-epz="draw" aria-pressed="${s.mode === 'draw'}">✂ ${esc(T('Tracer un zoom dans la photo'))}</button>
                <button type="button" class="button small secondary" data-epz="auto" ${sel?.kind === 'photo' ? '' : 'disabled'} title="${esc(T('Choisis d’abord un zoom fait d’une autre photo.'))}">🪄 ${esc(T('Placer le zoom tout seul'))}</button>`}
                <button type="button" class="button small secondary" data-epz="deja">🔎 ${esc(T('Déjà dans l’app ?'))}</button></div>
            <div class="epz-grid${sel ? ' has-sel' : ''}">
                <figure class="epz-overbox"><div class="epz-over${s.mode === 'draw' ? ' is-draw' : ''}" data-epz-over-box><img src="${esc(mediaSrc(over))}" alt="${esc(over.title || '')}" draggable="false">${frames}<i class="epz-rubber" hidden></i></div>
                    <figcaption class="muted">${esc(T('Chaque gros plan est relié à un cadre sur la photo d’ensemble. Un clic sur un cadre ouvre le zoom à côté.'))}</figcaption></figure>
                <div class="epz-zoom" data-epz-zoom>${sel ? zoomHtml(api, s, over, sel, ro) : `<p class="muted epz-hint">${esc(zs.length ? T('Clique sur un cadre pour ouvrir son zoom.') : T('Deux sortes de zooms : une autre photo prise de plus près (placée à la main ou par 🪄), ou un cadre tracé dans la photo elle-même.'))}</p>`}</div>
            </div>`;
        bindLeft(api, host, over, sel);
        if (sel) mountColor(api, host, sel, ro);
        if (sel?.media_id) loadImg(mediaSrc(mediaOf(s, sel.media_id) || {})).then(im => { const el = host.querySelector('[data-epz-mag]'); loadImg(mediaSrc(over)).then(oi => { if (!el || !sel.w) return; const k = im.naturalWidth / (sel.w * oi.naturalWidth); el.textContent = `× ${k.toLocaleString(undefined, {maximumFractionDigits: 1})}`; }); }).catch(() => {});
        else if (sel) loadImg(mediaSrc(over)).then(oi => { const el = host.querySelector('[data-epz-mag]'); if (el && sel.w) el.textContent = `× ${(1 / sel.w).toLocaleString(undefined, {maximumFractionDigits: 1})}`; }).catch(() => {});
        paintSide(api);
    }
    /** le morceau de la vue d'ensemble, en CSS (rien n'est recalculé : la photo d'origine n'est jamais touchée) */
    const cropStyle = (over, z) => `background-image:url('${mediaSrc(over).replace(/'/g, '%27')}');background-size:${(100 / Math.max(z.w, 0.001)).toFixed(3)}% ${(100 / Math.max(z.h, 0.001)).toFixed(3)}%;background-position:${z.w < 1 ? (z.x / (1 - z.w) * 100).toFixed(3) : 0}% ${z.h < 1 ? (z.y / (1 - z.h) * 100).toFixed(3) : 0}%;--epz-ar:${Math.max(0.05, z.w)}/${Math.max(0.05, z.h)}`;
    function zoomHtml(api, s, over, z, ro) {
        const close = z.media_id ? mediaOf(s, z.media_id) : null, view = s.view;
        const before = `<div class="epz-crop" style="${esc(cropStyle(over, z))}" data-epz-ar role="img" aria-label="${esc(T('Le cadre sur la photo d’ensemble'))}"></div>`;
        const after = close && !close.masked ? `<img class="epz-close" src="${esc(mediaSrc(close))}" alt="${esc(close.title || '')}">` : `<div class="epz-crop is-better" style="${esc(cropStyle(over, z))}" role="img" aria-label="${esc(T('Agrandi'))}"></div>`;
        const pair = view === 'slider'
            ? `<div class="epz-ba" style="--epz-cut:${s.slider}%">${before}<div class="epz-ba-top">${after}</div><input type="range" min="0" max="100" value="${s.slider}" data-epz-slider aria-label="${esc(T('Avant / après'))}"></div>`
            : `<div class="epz-side"><figure>${before}<figcaption>${esc(T('Sur la photo d’ensemble'))}</figcaption></figure><figure>${after}<figcaption>${esc(close ? T('Photo prise de près') : T('Agrandi'))}</figcaption></figure></div>`;
        const clues = (api.clues || []).filter(c => Number(c.data?.zoom_id) === z.id);
        const people = peopleOf(s, z);
        const from = z.kind === 'photo' ? T('une 2ᵉ photo prise de près ({t})', {t: close?.title || '?'}) : T('un cadre tracé dans la photo');
        const auto = z.data?.auto ? ` · 🪄 ${esc(T('placé tout seul'))} (${Math.round(Number(z.data.auto.score) * 100)} %)` : '';
        return `<div class="epz-zhead"><h3>🔍 ${esc(T('Zoom {n}', {n: z.num}))}</h3>${ro ? `<b>${esc(z.label)}</b>` : `<input class="epz-label" data-epz-label value="${esc(z.label)}" placeholder="${esc(T('Ce qu’on y voit (la plaque, le groupe…)'))}" maxlength="160">`}</div>
            <div class="ui-tabs epz-views" role="tablist"><button type="button" role="tab" class="${view === 'side' ? 'is-active' : ''}" aria-selected="${view === 'side'}" data-epz-view="side">◧ ${esc(T('Côte à côte'))}</button><button type="button" role="tab" class="${view === 'slider' ? 'is-active' : ''}" aria-selected="${view === 'slider'}" data-epz-view="slider">⟷ ${esc(T('Avant / après'))}</button></div>
            ${pair}
            <dl class="epz-facts"><dt>${esc(T('Vient de'))}</dt><dd>${esc(from)}${auto}</dd><dt>${esc(T('Agrandissement'))}</dt><dd data-epz-mag>…</dd>
                <dt>${esc(T('Indices reliés'))}</dt><dd>${clues.length ? clues.map(c => `<button type="button" class="epz-chip" data-epz-clue="${c.id}">${esc(c.num)} · ${esc(c.text)}</button>`).join('') : `<span class="muted">${esc(T('aucun'))}</span>`}</dd>
                <dt>${esc(T('Personnes étiquetées'))}</dt><dd>${people.length ? people.map(p => `<span class="epz-chip">👤 ${esc(p.name)}</span>`).join('') : `<span class="muted">${esc(T('aucune étiquette dans ce cadre'))}</span>`}</dd></dl>
            <label class="epz-note">${esc(T('Note'))}<textarea data-epz-note rows="2" ${ro ? 'readonly' : ''} placeholder="${esc(T('Ce que ce zoom apprend'))}">${esc(z.note)}</textarea></label>
            ${ro ? '' : `<div class="epz-color" data-epz-color><span>${esc(T('Couleur du cadre'))}</span></div>`}
            <div class="epz-act">${ro ? '' : `<button type="button" class="button small" data-epz="clue">🔎 ${esc(T('Ajouter un indice'))}</button>`}
                ${close ? `<button type="button" class="button small secondary" data-epz="deja-close">🔎 ${esc(T('Déjà dans l’app ?'))}</button>` : ''}
                ${ro ? '' : `<button type="button" class="button small secondary danger" data-epz="del">🗑 ${esc(T('Supprimer le zoom'))}</button>`}</div>`;
    }
    function mountColor(api, host, z, ro) {
        const box = host.querySelector('[data-epz-color]'); if (!box || ro || !UI().colorField) return;
        const f = UI().colorField({name: 'epz_color', value: z.color || '#ffde3a', compact: true}); box.appendChild(f);
        f.input?.addEventListener('change', () => { const v = f.input.value; if (v && v !== z.color) saveZoom(api, z, {color: v}, T('Couleur du zoom {n} changée', {n: z.num})); });
    }
    function bindLeft(api, host, over, sel) {
        const s = stOf(api);
        host.querySelector('[data-epz-over]')?.addEventListener('change', e => { s.overId = Number(e.target.value); s.sel = 0; paint(api); });
        host.querySelector('.epz-bar').addEventListener('click', async e => {
            const b = e.target.closest('[data-epz]'); if (!b) return;
            const k = b.dataset.epz;
            if (k === 'draw') { s.mode = s.mode === 'draw' ? '' : 'draw'; paint(api); return; }
            if (k === 'auto' && sel) return autoPlace(api, sel);
            if (k === 'deja') return ext.dejaApp?.open({media: over, scope: {scope: 'all'}});
            if (k === 'add') {
                const it = await window.LCNDA_PICKER?.openMediaPicker?.({types: ['image', 'document'], eyebrow: T('🔍 ZOOM'), title: T('La photo prise de plus près'), okLabel: T('Ajouter le zoom')});
                const m = Array.isArray(it) ? it[0] : it; if (!m?.id) return;
                if (Number(m.id) === Number(over.id)) return toast(T('Choisis une autre photo que la vue d’ensemble.'), 'error');
                const z = await addZoom(api, {kind: 'photo', base_media_id: over.id, media_id: Number(m.id), x: 0.35, y: 0.35, w: 0.3, h: 0.3, label: m.title || ''}, T('Zoom ajouté : je cherche où il se trouve…'));
                if (z) autoPlace(api, z);
            }
        });
        host.querySelector('[data-epz-zoom]')?.addEventListener('click', e => {
            const v = e.target.closest('[data-epz-view]'); if (v) { s.view = v.dataset.epzView; setPrefs({zoomView: s.view}); paint(api); return; }
            const b = e.target.closest('[data-epz]'); if (b && sel) {
                if (b.dataset.epz === 'del') return removeZoom(api, sel);
                if (b.dataset.epz === 'clue') return api.editClue({kind: 'autre', data: {zoom_id: sel.id}}, {title: T('Indice sur le zoom {n}', {n: sel.num}), onSaved: () => paint(api)});
                if (b.dataset.epz === 'deja-close') return ext.dejaApp?.open({media: mediaOf(s, sel.media_id), scope: {scope: 'all'}});
            }
            const c = e.target.closest('[data-epz-clue]'); if (c) { api.setPanel('clues'); }
        });
        const sl = host.querySelector('[data-epz-slider]'); sl?.addEventListener('input', () => { s.slider = Number(sl.value); sl.parentElement.style.setProperty('--epz-cut', `${s.slider}%`); });
        const lab = host.querySelector('[data-epz-label]'); lab?.addEventListener('change', () => sel && saveZoom(api, sel, {label: lab.value.trim()}, T('Zoom {n} renommé', {n: sel.num})));
        const note = host.querySelector('[data-epz-note]'); note?.addEventListener('change', () => sel && !api.ro && saveZoom(api, sel, {note: note.value}, T('Note du zoom {n} gardée', {n: sel.num})));
        // la vue d'ensemble : ouvrir un zoom, tracer, déplacer, agrandir
        const box = host.querySelector('[data-epz-over-box]'); if (!box) return;
        const rel = e => { const r = box.getBoundingClientRect(); return {x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))}; };
        let drag = null;
        box.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            const fr = e.target.closest('[data-epz-frame]'), p = rel(e);
            if (s.mode === 'draw' && !api.ro) { drag = {k: 'draw', a: p, b: p}; box.setPointerCapture(e.pointerId); e.preventDefault(); return; }
            if (!fr) return;
            const z = (s.data.zooms || []).find(x => x.id === Number(fr.dataset.epzFrame)); if (!z) return;
            if (z.id !== s.sel) { s.sel = z.id; paint(api); return; }
            if (api.ro) return;
            drag = {k: e.target.closest('[data-epz-handle]') ? 'size' : 'move', z, p0: p, r0: {x: z.x, y: z.y, w: z.w, h: z.h}, el: fr, moved: false};
            box.setPointerCapture(e.pointerId); e.preventDefault();
        });
        box.addEventListener('pointermove', e => {
            if (!drag) return; const p = rel(e);
            if (drag.k === 'draw') { drag.b = p; const r = box.querySelector('.epz-rubber'); const x = Math.min(drag.a.x, p.x), y = Math.min(drag.a.y, p.y); Object.assign(r.style, {left: pct(x), top: pct(y), width: pct(Math.abs(p.x - drag.a.x)), height: pct(Math.abs(p.y - drag.a.y))}); r.hidden = false; return; }
            const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y, r0 = drag.r0; drag.moved = true;
            drag.r = drag.k === 'move' ? {x: Math.max(0, Math.min(1 - r0.w, r0.x + dx)), y: Math.max(0, Math.min(1 - r0.h, r0.y + dy)), w: r0.w, h: r0.h}
                : {x: r0.x, y: r0.y, w: Math.max(0.01, Math.min(1 - r0.x, r0.w + dx)), h: Math.max(0.01, Math.min(1 - r0.y, r0.h + dy))};
            Object.assign(drag.el.style, {left: pct(drag.r.x), top: pct(drag.r.y), width: pct(drag.r.w), height: pct(drag.r.h)});
        });
        const end = async () => {
            const d = drag; drag = null; if (!d) return;
            if (d.k === 'draw') {
                const x = Math.min(d.a.x, d.b.x), y = Math.min(d.a.y, d.b.y), w = Math.abs(d.b.x - d.a.x), h = Math.abs(d.b.y - d.a.y);
                s.mode = '';
                if (w < 0.01 || h < 0.01) { paint(api); return; }
                await addZoom(api, {kind: 'frame', base_media_id: over.id, x, y, w, h, label: ''}, T('Zoom tracé dans la photo'));
                return;
            }
            if (d.moved && d.r) await saveZoom(api, d.z, d.r, d.k === 'move' ? T('Cadre du zoom {n} déplacé', {n: d.z.num}) : T('Cadre du zoom {n} agrandi', {n: d.z.num}));
        };
        box.addEventListener('pointerup', end); box.addEventListener('pointercancel', () => { drag = null; paint(api); });
    }
    /** le panneau de droite : la liste des zooms */
    function paintSide(api) {
        const s = stOf(api), pane = api.dlg.querySelector('[data-ep-pane] [data-epz-side]'); if (!pane || !s.data) return;
        const over = overview(api, s), zs = over ? zoomsOf(s, over.id) : [], kind = s.data.kind || api.inq.kind || 'photo', ro = api.ro || s.data.ro;
        pane.innerHTML = `<p class="muted">${esc(T('Les zooms de la photo d’ensemble. Tout est gardé ; chaque geste peut être annulé (↶).'))}</p>
            <ol class="epz-list">${zs.map(z => `<li><button type="button" class="${z.id === s.sel ? 'is-sel' : ''}" data-epz-open="${z.id}">${esc(zLabel(z))}</button><small class="muted">${esc(z.kind === 'photo' ? T('photo plus précise') : T('cadre tracé'))}${(api.clues || []).some(c => Number(c.data?.zoom_id) === z.id) ? ` · ${esc(T('indices'))}` : ''}</small></li>`).join('') || `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucun zoom pour l’instant.'))}</li>`}</ol>
            ${ro ? '' : `<label class="epz-kind"><input type="checkbox" data-epz-journal ${kind === 'journal' ? 'checked' : ''}> 📰 ${esc(T('Fragments de journal (morceaux de papier imprimé)'))}</label><p class="ui-hint">${esc(T('Ajoute les onglets « Fragments », « Recoller » et « Identifier et dater ».'))}</p>`}`;
        pane.onclick = e => { const b = e.target.closest('[data-epz-open]'); if (b) { s.sel = Number(b.dataset.epzOpen); paint(api); } };
        pane.querySelector('[data-epz-journal]')?.addEventListener('change', async e => {
            const to = e.target.checked ? 'journal' : 'photo', before = kind;
            const set = async k => { await api.post('zv_kind', {id: api.inq.id, kind: k}); api.inq.kind = k; s.data.kind = k; api.render(); };
            try { await set(to); undoToast(to === 'journal' ? T('📰 Enquête « fragments de journal »') : T('📷 Enquête photo ordinaire'), {undo: () => set(before), redo: () => set(to)}); } catch (err) { toast(err.message, 'error'); }
        });
    }

    /* ═════════ l'onglet ═════════ */
    (ext.enquetePhotoTabs = ext.enquetePhotoTabs || []).push({key: 'zooms', wide: true, label: api => {
            const s = stOf(api), txt = () => { const n = (s.data?.zooms || []).filter(z => ['photo', 'frame'].includes(z.kind)).length; return n ? T('Zooms ({n})', {n}) : T('Vue d’ensemble et zooms'); };
            if (!s.data && !s.loading) load(api).then(() => { const b = api.dlg.querySelector('[data-ep-panel="zooms"]'); if (b) b.textContent = txt(); }).catch(() => {}); // le nombre de zooms, lu une fois
            return txt();
        },
        render: (api, pane) => {
            pane.innerHTML = `<div data-epz-side>${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</div>`;
            leftHost(api);
            load(api).then(() => paint(api)).catch(e => { pane.innerHTML = `<p class="muted">${esc(e.message)}</p>`; });
        },
        leave: api => { const el = api.dlg.querySelector('.ep-main > .epz-left'); if (el) el.innerHTML = ''; }});
    ext.enquetePhotoZooms = {load, paint, autoPlace, state: api => stOf(api), overview: api => overview(api, stOf(api)), mediaOf: (api, id) => mediaOf(stOf(api), id)};
})();
