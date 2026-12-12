/* LCNDA — 📹 Enquête vidéo (icône 📹 : 🎬 est gardé pour « Faire une vidéo ») (maquette validée : maquette-enquete-photo-video.html, partie 2) : une nouvelle sorte d'enquête, à côté de
 * l'enquête photo, avec les mêmes indices, personnes, lieux et dates (mêmes tables : photo_inquiries.kind = 'video', lib/enquete_photo.php ;
 * zooms : lib/enquete_photo_video.php). Essais : tests/test-enquete-photo-video.js.
 *  - Chaque zoom est relié à un moment (ou un passage de… à…) et à une zone de l'image ; des repères sur la frise : un clic fait sauter la
 *    vidéo à ce moment et ouvre le zoom.
 *  - « ⏸ Arrêt sur image → photo » range l'image dans les Documents ; elle peut ensuite avoir sa propre enquête photo.
 *  - « ✨ Image la plus nette » : parmi les images autour du moment, la plus nette (variance du laplacien, calculée ici, dans un fil à part).
 *  - 🐢 ralenti, 🗣 qui parle (une personne de l'arbre ou un nom écrit) et la transcription d'un passage.
 *  - une vidéo déjà dans les médias, ou importée. Rien ne part sur Internet. Mode consultation : lecture seule. ↶ Annuler partout.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, CORE = () => window.LCNDA_EPV_CORE, K = () => ext.epvKit;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (op, q = {}) => A().api('ep', {op, ...q});
    const post = (op, body = {}) => A().api('ep_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const mediaSrc = m => (m && m.filename ? `media/${encodeURIComponent(m.filename)}` : '');
    const mmss = t => CORE().mmss(t), LET = n => String.fromCharCode(64 + ((Number(n) - 1) % 26) + 1);
    const CERT = {proven: ['Prouvé', 'green'], probable: ['Probable', 'blue'], supposed: ['Supposé', 'yellow'], refuted: ['Réfuté', 'red']};
    const KINDS = [['lieu', '🗺', 'Lieu'], ['date', '📅', 'Date'], ['gens', '👔', 'Gens'], ['objet', '🚲', 'Objet'], ['texte', '🔤', 'Texte'], ['autre', '•', 'Autre']];
    const RATES = [1, 0.5, 0.25];

    /* ═════════ commencer : une vidéo des médias, ou importée ═════════ */
    async function uploadFile(file, title = '') {
        const fd = new FormData(); fd.append('op', 'zv_upload'); fd.append('csrf', A().state?.csrf || ''); fd.append('file', file); if (title) fd.append('title', title);
        const r = await fetch('api.php?action=ep_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state?.csrf || '', Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
        const d = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || d.error) throw new Error(d.error || `Erreur ${r.status}`);
        return (d.result ?? d).media;
    }
    async function newVideo() {
        if (kiosk()) return toast(T('Mode consultation : pas de nouvelle enquête.'), 'error');
        let vids = []; try { vids = (await get('zv_videos')).videos || []; } catch (_) {}
        ext.openDialog?.({eyebrow: T('🎞 ENQUÊTE VIDÉO'), title: T('Nouvelle enquête vidéo'), submitLabel: T('Commencer l’enquête'),
            body: `<div class="form-grid one-column"><label>${esc(T('Une vidéo déjà dans les médias'))}<select name="video"><option value="">${esc(vids.length ? T('— choisir —') : T('aucune vidéo dans les médias'))}</option>${vids.map(v => `<option value="${v.id}">${esc(v.title || v.filename)}</option>`).join('')}</select></label>
                <label>${esc(T('ou importer une vidéo de l’ordinateur'))}<input type="file" name="file" accept="video/*"></label>
                <label>${esc(T('Nom de l’enquête'))}<input name="title" maxlength="160" placeholder="${esc(T('Film de famille « Mariage LACOMBE – DURAND »'))}"></label>
                <p class="ui-hint">${esc(T('Tout reste sur l’ordinateur. Aucune reconnaissance de visages.'))}</p></div>`,
            onSubmit: async f => {
                let mid = Number(f.elements.video.value) || 0; const file = f.elements.file.files?.[0], title = f.elements.title.value.trim();
                if (!mid && file) mid = Number((await uploadFile(file, title)).id);
                if (!mid) throw new Error(T('Choisis une vidéo ou importe-la.'));
                const r = await post('create', {media_ids: [mid], title, kind: 'video'});
                setTimeout(() => open(r.id), 0);
            }});
    }

    /* ═════════ l'écran ═════════ */
    let V = null; // l'enquête vidéo ouverte
    async function open(id, opts = {}) {
        let d, z; try { [d, z] = await Promise.all([get('get', {id}), get('zv_get', {id})]); } catch (e) { toast(e.message, 'error'); return null; }
        document.querySelector('dialog.evd-dlg')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal evd-dlg ep-dlg-video'; dlg.dataset.noFoot = '1';
        document.body.appendChild(dlg); dlg.showModal();
        V = {dlg, inq: d.inquiry, privacy: d.privacy || {}, z, ro: kiosk() || !!d.kiosk || !!z.ro, sel: 0, tab: 'zooms', rate: 1, mode: '', passFrom: null, opts};
        dlg.addEventListener('close', () => { V = null; dlg.remove(); opts.onClose?.(); });
        dlg.addEventListener('cancel', e => { if (V?.mode) { e.preventDefault(); V.mode = ''; paintStage(); } });
        render();
        return V;
    }
    const video = () => V?.dlg.querySelector('video[data-evd-video]');
    const vmedia = () => (V.inq.images || []).map(i => i.media).find(m => m && String(m.media_type).toLowerCase() === 'video') || (V.inq.images || [])[0]?.media || null;
    const zooms = () => (V.z.zooms || []).filter(z => z.kind === 'moment').sort((a, b) => (a.t_from ?? 0) - (b.t_from ?? 0));
    const speeches = () => (V.z.zooms || []).filter(z => z.kind === 'speech').sort((a, b) => (a.t_from ?? 0) - (b.t_from ?? 0));
    const reload = async () => { const [d, z] = await Promise.all([get('get', {id: V.inq.id}), get('zv_get', {id: V.inq.id})]); V.inq = d.inquiry; V.z = z; };

    function render() {
        const m = vmedia(), ro = V.ro;
        V.dlg.innerHTML = `<header class="ui-topbar evd-top"><span aria-hidden="true">📹</span><input class="ui-topbar-name" data-evd-name value="${esc(V.inq.title)}" ${ro ? 'readonly' : ''} aria-label="${esc(T('Nom de l’enquête'))}">
                <span class="ep-count" data-evd-count></span><span class="ui-topbar-spacer"></span>${ro ? `<span class="muted">🔒 ${esc(T('Consultation : lecture seule'))}</span>` : ''}
                <button type="button" class="icon-button" data-evd-cmd="close" aria-label="${esc(T('Fermer'))}">×</button></header>
            <div class="evd-main"><section class="evd-left">
                <div class="evd-stage" data-evd-stage>${m ? `<video data-evd-video src="${esc(mediaSrc(m))}" controls playsinline preload="auto"></video>` : `<p class="muted">${esc(T('La vidéo est introuvable.'))}</p>`}
                    <div class="evd-overlay" data-evd-overlay><i class="epz-rubber" hidden></i></div></div>
                <div class="evd-tools">${ro ? '' : `<button type="button" class="button small" data-evd="frame">⏸ ${esc(T('Arrêt sur image → photo'))}</button>
                    <button type="button" class="button small secondary${V.mode === 'draw' ? ' is-on' : ''}" data-evd="draw" aria-pressed="${V.mode === 'draw'}">✂ ${esc(T('Tracer un zoom ici'))}</button>
                    <button type="button" class="button small secondary${V.passFrom != null ? ' is-on' : ''}" data-evd="pass">${V.passFrom != null ? `⏹ ${esc(T('Fin du passage ici (depuis {t})', {t: mmss(V.passFrom)}))}` : `＋ ${esc(T('Passage (de… à…)'))}`}</button>`}
                    <button type="button" class="button small secondary" data-evd="slow">🐢 ${esc(T('Ralenti'))} × <b data-evd-rate>${V.rate}</b></button>
                    ${ro ? '' : `<button type="button" class="button small secondary" data-evd="speak">🗣 ${esc(T('Qui parle ?'))}</button>`}
                    <button type="button" class="button small secondary" data-evd="deja">🔎 ${esc(T('Déjà dans l’app ?'))}</button></div>
                <div class="evd-tl" data-evd-tl role="group" aria-label="${esc(T('Frise de la vidéo : un clic pour y aller'))}"></div>
                <p class="muted evd-help">${esc(T('Chaque zoom est relié à un moment (ou un passage de x à y) et à une zone de l’image. Clic sur un repère → la vidéo saute à ce moment et le zoom s’ouvre.'))}</p>
            </section><aside class="evd-side" data-evd-side></aside></div>`;
        V.dlg.querySelector('[data-evd-cmd="close"]').onclick = () => V.dlg.close();
        const nm = V.dlg.querySelector('[data-evd-name]');
        nm.addEventListener('change', async () => { if (V.ro) return; const v = nm.value.trim(), before = V.inq.title; if (!v) { nm.value = before; return; } try { await post('update', {id: V.inq.id, title: v}); V.inq.title = v; undoToast(T('Renommée « {name} »', {name: v}), {undo: async () => { await post('update', {id: V.inq.id, title: before}); V.inq.title = before; if (V) nm.value = before; }}); } catch (e) { toast(e.message, 'error'); } });
        V.dlg.querySelector('.evd-tools').addEventListener('click', onTool);
        const vd = video();
        if (vd) {
            vd.playbackRate = V.rate;
            ['loadedmetadata', 'durationchange'].forEach(ev => vd.addEventListener(ev, () => { paintTimeline(); layoutOverlay(); }));
            vd.addEventListener('timeupdate', () => { paintCursor(); paintAreas(); });
            vd.addEventListener('seeked', () => { paintCursor(); paintAreas(); });
            new ResizeObserver(() => layoutOverlay()).observe(V.dlg.querySelector('[data-evd-stage]'));
        }
        bindOverlay();
        paintTimeline(); paintSide(); count();
    }
    const count = () => { const el = V?.dlg.querySelector('[data-evd-count]'); if (el) el.textContent = `${zooms().length} ${T('zooms')} · ${(V.inq.clues || []).length} ${T('indices')}`; };
    const duration = () => { const vd = video(); const d = vd?.duration; return Number.isFinite(d) && d > 0 ? d : Math.max(1, ...((V.z.zooms || []).map(z => (z.t_to ?? z.t_from ?? 0) + 1))); };

    /* ─── la frise : les repères ─── */
    function paintTimeline() {
        const tl = V?.dlg.querySelector('[data-evd-tl]'); if (!tl) return;
        const D = duration(), x = t => `${Math.max(0, Math.min(100, t / D * 100)).toFixed(3)}%`;
        tl.innerHTML = `<i class="evd-cur" data-evd-cur></i>${zooms().map(z => `<button type="button" class="evd-mk${z.id === V.sel ? ' is-sel' : ''}${z.t_to != null ? ' is-pass' : ''}" data-evd-mk="${z.id}" style="left:${x(z.t_from ?? 0)};${z.t_to != null ? `width:${Math.max(0.8, (z.t_to - z.t_from) / D * 100).toFixed(3)}%` : ''}" title="${esc(z.label)}">${LET(z.num)} ${esc(mmss(z.t_from))}</button>`).join('')}
            ${speeches().map(z => `<button type="button" class="evd-mk is-speech" data-evd-sp="${z.id}" style="left:${x(z.t_from ?? 0)};width:${Math.max(0.8, ((z.t_to ?? z.t_from + 2) - z.t_from) / D * 100).toFixed(3)}%" title="${esc(z.label)}">🗣 ${esc(z.label || '?')}</button>`).join('')}`;
        tl.onclick = e => {
            const mk = e.target.closest('[data-evd-mk]'); if (mk) return openZoom(Number(mk.dataset.evdMk), true);
            const sp = e.target.closest('[data-evd-sp]'); if (sp) { const z = (V.z.zooms || []).find(q => q.id === Number(sp.dataset.evdSp)); seek(z.t_from); V.tab = 'speech'; V.selSpeech = z.id; paintSide(); return; }
            const r = tl.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * D);
        };
        paintCursor();
    }
    function paintCursor() { const c = V?.dlg.querySelector('[data-evd-cur]'), vd = video(); if (c && vd) c.style.left = `${Math.min(100, (vd.currentTime || 0) / duration() * 100)}%`; }
    function seek(t) { const vd = video(); if (!vd || !Number.isFinite(t)) return; vd.pause(); vd.currentTime = Math.max(0, Math.min(duration(), t)); }
    function openZoom(id, jump) { const z = zooms().find(q => q.id === id); if (!z) return; V.sel = id; V.tab = 'zooms'; if (jump) seek(z.data?.sharp_t ?? z.t_from ?? 0); paintTimeline(); paintSide(); paintAreas(); }

    /* ─── la zone sur l'image (là où la vidéo est vraiment dessinée) ─── */
    function layoutOverlay() {
        const vd = video(), ov = V?.dlg.querySelector('[data-evd-overlay]'); if (!vd || !ov) return;
        const W = vd.clientWidth, H = vd.clientHeight - 40, vw = vd.videoWidth || 16, vh = vd.videoHeight || 9; // les commandes du lecteur prennent le bas
        const k = Math.min(W / vw, Math.max(10, H) / vh), w = vw * k, h = vh * k;
        Object.assign(ov.style, {left: `${vd.offsetLeft + (W - w) / 2}px`, top: `${vd.offsetTop + (Math.max(10, H) - h) / 2}px`, width: `${w}px`, height: `${h}px`});
        paintAreas();
    }
    function paintAreas() {
        const ov = V?.dlg.querySelector('[data-evd-overlay]'), vd = video(); if (!ov || !vd) return;
        const t = vd.currentTime || 0;
        ov.querySelectorAll('.evd-area').forEach(a => a.remove());
        zooms().filter(z => z.w > 0 && (z.id === V.sel || (t >= (z.t_from ?? 0) - 0.3 && t <= (z.t_to ?? z.t_from ?? 0) + 1.5))).forEach(z => {
            const a = document.createElement('button'); a.type = 'button'; a.className = `evd-area${z.id === V.sel ? ' is-sel' : ''}`; a.dataset.evdArea = z.id;
            Object.assign(a.style, {left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.w * 100}%`, height: `${z.h * 100}%`});
            a.innerHTML = `<span>🔍 ${LET(z.num)} · ${esc(mmss(z.t_from))}${z.label ? ' ' + esc(z.label) : ''}</span>`; ov.appendChild(a);
        });
        ov.classList.toggle('is-draw', V.mode === 'draw');
    }
    function bindOverlay() {
        const ov = V.dlg.querySelector('[data-evd-overlay]'); if (!ov) return;
        const rel = e => { const r = ov.getBoundingClientRect(); return {x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))}; };
        let d = null;
        ov.addEventListener('pointerdown', e => {
            const a = e.target.closest('[data-evd-area]'); if (a && V.mode !== 'draw') { openZoom(Number(a.dataset.evdArea), false); return; }
            if (V.mode !== 'draw') return; d = {a: rel(e), b: rel(e)}; ov.setPointerCapture(e.pointerId); e.preventDefault();
        });
        ov.addEventListener('pointermove', e => { if (!d) return; d.b = rel(e); const r = ov.querySelector('.epz-rubber'); Object.assign(r.style, {left: `${Math.min(d.a.x, d.b.x) * 100}%`, top: `${Math.min(d.a.y, d.b.y) * 100}%`, width: `${Math.abs(d.b.x - d.a.x) * 100}%`, height: `${Math.abs(d.b.y - d.a.y) * 100}%`}); r.hidden = false; });
        ov.addEventListener('pointerup', async () => {
            const q = d; d = null; if (!q) return; ov.querySelector('.epz-rubber').hidden = true; V.mode = ''; paintStage();
            const w = Math.abs(q.b.x - q.a.x), h = Math.abs(q.b.y - q.a.y); if (w < 0.01 || h < 0.01) return;
            await addMoment({x: Math.min(q.a.x, q.b.x), y: Math.min(q.a.y, q.b.y), w, h, t_from: video()?.currentTime || 0});
        });
    }
    const paintStage = () => { V?.dlg.querySelectorAll('[data-evd="draw"]').forEach(b => { b.classList.toggle('is-on', V.mode === 'draw'); b.setAttribute('aria-pressed', String(V.mode === 'draw')); }); paintAreas(); };

    /* ─── écrire ─── */
    async function addMoment(body, msg) {
        try {
            const r = await post('zv_zoom_save', {inquiry_id: V.inq.id, kind: 'moment', base_media_id: vmedia()?.id || 0, x: 0, y: 0, w: 0, h: 0, label: '', ...body});
            V.z.zooms.push(r.zoom); V.sel = r.zoom.id; V.tab = 'zooms'; paintTimeline(); paintSide(); paintAreas(); count();
            undoToast(msg || T('Zoom {l} ajouté à {t}', {l: LET(r.zoom.num), t: mmss(r.zoom.t_from)}), {undo: async () => { await post('zv_zoom_delete', {id: r.zoom.id}); V.z.zooms = V.z.zooms.filter(x => x.id !== r.zoom.id); if (V.sel === r.zoom.id) V.sel = 0; paintTimeline(); paintSide(); paintAreas(); count(); }});
            return r.zoom;
        } catch (e) { toast(e.message, 'error'); return null; }
    }
    async function saveZ(z, patch, msg) {
        const before = {}; Object.keys(patch).forEach(k => { before[k] = z[k]; });
        try { const r = await post('zv_zoom_save', {id: z.id, ...patch}); Object.assign(z, r.zoom); paintTimeline(); paintSide(); paintAreas();
            if (msg) undoToast(msg, {undo: async () => { const x = await post('zv_zoom_save', {id: z.id, ...before}); Object.assign(z, x.zoom); paintTimeline(); paintSide(); paintAreas(); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    async function delZ(z) {
        try { const r = await post('zv_zoom_delete', {id: z.id}); V.z.zooms = V.z.zooms.filter(x => x.id !== z.id); V.sel = 0; paintTimeline(); paintSide(); paintAreas(); count();
            undoToast(z.kind === 'speech' ? T('Parole supprimée') : T('Zoom {l} supprimé', {l: LET(z.num)}), {undo: async () => { await post('zv_zoom_restore', {row: r.row}); await reload(); paintTimeline(); paintSide(); paintAreas(); count(); }});
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ─── une image de la vidéo ─── */
    /** l'image à l'instant t (une copie de la vidéo, pour ne pas faire sauter celle qu'on regarde) → canvas */
    let shadow = null;
    function grab(t, maxSide = 0, rect = null) {
        return new Promise((ok, ko) => {
            const vd = video(); if (!vd) return ko(new Error(T('La vidéo est introuvable.')));
            if (!shadow || shadow.src !== vd.src) { shadow = document.createElement('video'); shadow.muted = true; shadow.preload = 'auto'; shadow.playsInline = true; shadow.src = vd.src; }
            const draw = () => {
                const W = shadow.videoWidth, H = shadow.videoHeight; if (!W) return ko(new Error(T('Image illisible')));
                const sx = rect ? rect.x * W : 0, sy = rect ? rect.y * H : 0, sw = rect ? Math.max(1, rect.w * W) : W, sh = rect ? Math.max(1, rect.h * H) : H;
                const k = maxSide ? Math.min(1, maxSide / Math.max(sw, sh)) : 1, c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
                c.getContext('2d', {willReadFrequently: true}).drawImage(shadow, sx, sy, sw, sh, 0, 0, c.width, c.height); ok(c);
            };
            const go = () => { const done = () => { shadow.removeEventListener('seeked', done); clearTimeout(to); requestAnimationFrame(draw); }; const to = setTimeout(done, 3000); shadow.addEventListener('seeked', done); shadow.currentTime = Math.max(0, Math.min((shadow.duration || t) - 0.01, t)); };
            if (shadow.readyState >= 1) go(); else shadow.addEventListener('loadedmetadata', go, {once: true});
            shadow.addEventListener('error', () => ko(new Error(T('Image illisible'))), {once: true});
        });
    }
    /** ✨ la plus nette autour du moment (±0,6 s, tous les 0,1 s) ; dans la zone du zoom s'il y en a une */
    async function sharpest(z) {
        const t0 = z.t_from ?? 0, t1 = z.t_to != null ? Math.min(z.t_to, t0 + 3) : t0, frames = [];
        for (let t = Math.max(0, t0 - 0.6); t <= t1 + 0.6 + 1e-6; t += 0.1) {
            const c = await grab(Math.round(t * 100) / 100, 320, z.w > 0 ? z : null), g = c.getContext('2d').getImageData(0, 0, c.width, c.height);
            frames.push({t: Math.round(t * 100) / 100, data: g.data, w: c.width, h: c.height});
        }
        return K().run({op: 'sharp', frames});
    }
    async function keepFrame(t, z = null) {
        if (V.ro) return null;
        const c = await grab(t), url = c.toDataURL('image/jpeg', 0.92);
        const r = await post('zv_frame', {inquiry_id: V.inq.id, video_media_id: vmedia()?.id || 0, t, data: url, zoom_id: z?.id || 0});
        await reload(); paintSide();
        undoToast(T('Image gardée dans les Documents : « {t} »', {t: r.media.title}), {undo: async () => { await post('zv_frame_undo', {media_id: r.media.id}); await reload(); paintSide(); }});
        return r.media;
    }

    /* ─── les boutons ─── */
    async function onTool(e) {
        const b = e.target.closest('[data-evd]'); if (!b) return; const k = b.dataset.evd, vd = video();
        if (k === 'slow') { V.rate = RATES[(RATES.indexOf(V.rate) + 1) % RATES.length]; if (vd) vd.playbackRate = V.rate; b.querySelector('[data-evd-rate]').textContent = V.rate; return; }
        if (k === 'draw') { V.mode = V.mode === 'draw' ? '' : 'draw'; vd?.pause(); paintStage(); return; }
        if (k === 'pass') {
            if (V.passFrom == null) { V.passFrom = vd?.currentTime || 0; render(); toast(T('Début du passage à {t} : avance la vidéo puis clique « Fin du passage ici ».', {t: mmss(V.passFrom)})); return; }
            const a = V.passFrom, bb = vd?.currentTime || 0; V.passFrom = null; render();
            if (Math.abs(bb - a) < 0.2) return toast(T('Le passage est trop court.'), 'error');
            await addMoment({t_from: Math.min(a, bb), t_to: Math.max(a, bb)}, T('Passage de {a} à {b} ajouté', {a: mmss(Math.min(a, bb)), b: mmss(Math.max(a, bb))})); return;
        }
        if (k === 'frame') { vd?.pause(); b.disabled = true; try { await keepFrame(vd?.currentTime || 0); } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; } return; }
        if (k === 'speak') { vd?.pause(); const t = vd?.currentTime || 0; const z = await addMoment({kind: 'speech', t_from: t, t_to: t + 3, label: ''}, T('Parole ajoutée à {t}', {t: mmss(t)})); if (z) { V.tab = 'speech'; V.selSpeech = z.id; V.sel = 0; paintSide(); } return; }
        if (k === 'deja') { vd?.pause(); try { const c = await grab(vd?.currentTime || 0); c.toBlob(bl => ext.dejaApp?.open({blob: bl, title: T('Image de la vidéo à {t}', {t: mmss(vd?.currentTime || 0)}), scope: {scope: 'all'}}), 'image/png'); } catch (err) { toast(err.message, 'error'); } }
    }

    /* ─── le panneau de droite ─── */
    function paintSide() {
        const side = V?.dlg.querySelector('[data-evd-side]'); if (!side) return;
        const tabs = [['zooms', T('Zooms ({n})', {n: zooms().length})], ['clues', T('Indices ({n})', {n: (V.inq.clues || []).length})], ['links', T('Personnes, lieux')], ['speech', T('Paroles ({n})', {n: speeches().length})]];
        side.innerHTML = `<div class="ui-tabs ep-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" class="${V.tab === k ? 'is-active' : ''}" aria-selected="${V.tab === k}" data-evd-tab="${k}">${esc(l)}</button>`).join('')}</div><div class="ep-panel" data-evd-pane></div>`;
        side.querySelector('.ep-tabs').onclick = e => { const b = e.target.closest('[data-evd-tab]'); if (b) { V.tab = b.dataset.evdTab; paintSide(); } };
        const pane = side.querySelector('[data-evd-pane]');
        ({zooms: paneZooms, clues: paneClues, links: paneLinks, speech: paneSpeech}[V.tab] || paneZooms)(pane);
    }
    function paneZooms(pane) {
        const z = zooms().find(q => q.id === V.sel), ro = V.ro;
        const list = `<ol class="epz-list">${zooms().map(q => `<li><button type="button" class="${q.id === V.sel ? 'is-sel' : ''}" data-evd-open="${q.id}">🔍 ${LET(q.num)} · ${esc(mmss(q.t_from))}${q.t_to != null ? ` → ${esc(mmss(q.t_to))}` : ''} ${esc(q.label)}</button></li>`).join('') || `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucun zoom : « ✂ Tracer un zoom ici » sur l’image, ou « ＋ Passage ».'))}</li>`}</ol>`;
        if (!z) { pane.innerHTML = list; pane.onclick = e => { const o = e.target.closest('[data-evd-open]'); if (o) openZoom(Number(o.dataset.evdOpen), true); }; return; }
        const frame = z.data?.frame_media_id ? (V.z.media || []).find(m => Number(m.id) === Number(z.data.frame_media_id)) : null;
        const clues = (V.inq.clues || []).filter(c => Number(c.data?.zoom_id) === z.id);
        pane.innerHTML = `${list}<section class="evd-zoom"><h3>🔍 ${LET(z.num)} — ${esc(mmss(z.t_from))}${z.label ? ', ' + esc(z.label) : ''}</h3>
            <div class="evd-shot" data-evd-shot></div>
            ${ro ? '' : `<label>${esc(T('Ce qu’on y voit'))}<input data-evd-label value="${esc(z.label)}" maxlength="160" placeholder="${esc(T('l’enseigne, les mariés…'))}"></label>`}
            <div class="ep-2"><label>${esc(T('Moment'))}<input data-evd-t="t_from" value="${esc(mmss(z.t_from))}" ${ro ? 'readonly' : ''}></label><label>${esc(T('jusqu’à'))}<input data-evd-t="t_to" value="${z.t_to != null ? esc(mmss(z.t_to)) : ''}" placeholder="—" ${ro ? 'readonly' : ''}></label></div>
            <dl class="epz-facts"><dt>${esc(T('Image la plus nette'))}</dt><dd data-evd-sharp>${z.data?.sharp_t != null ? esc(T('{t} (choisie toute seule)', {t: CORE().mmss(z.data.sharp_t, true)})) : `<span class="muted">${esc(T('pas encore cherchée'))}</span>`} <button type="button" class="link-button" data-evd-z="sharp">✨ ${esc(T('Chercher'))}</button></dd>
                <dt>${esc(T('Indices'))}</dt><dd>${clues.map(c => `<span class="epz-chip">${esc(c.num)} · ${esc(c.text)}</span>`).join('') || `<span class="muted">${esc(T('aucun'))}</span>`}</dd>
                ${frame ? `<dt>${esc(T('Photo gardée'))}</dt><dd>📷 ${esc(frame.title)}</dd>` : ''}</dl>
            <label class="epz-note">${esc(T('Note'))}<textarea data-evd-note rows="2" ${ro ? 'readonly' : ''}>${esc(z.note)}</textarea></label>
            <div class="epz-act">${ro ? '' : `<button type="button" class="button small" data-evd-z="keep">📷 ${esc(T('Garder comme photo'))}</button>`}
                ${frame && !ro ? `<button type="button" class="button small secondary" data-evd-z="photo">📷 ${esc(T('Ouvrir en Enquête photo'))}</button>` : ''}
                ${ro ? '' : `<button type="button" class="button small secondary" data-evd-z="clue">🔎 ${esc(T('Ajouter un indice'))}</button><button type="button" class="button small secondary danger" data-evd-z="del">🗑 ${esc(T('Supprimer'))}</button>`}</div></section>`;
        const shot = pane.querySelector('[data-evd-shot]');
        grab(z.data?.sharp_t ?? z.t_from ?? 0, 360, z.w > 0 ? z : null).then(c => { if (shot.isConnected) { shot.innerHTML = ''; shot.appendChild(c); } }).catch(() => {});
        pane.onclick = async e => {
            const o = e.target.closest('[data-evd-open]'); if (o) return openZoom(Number(o.dataset.evdOpen), true);
            const b = e.target.closest('[data-evd-z]'); if (!b) return;
            if (b.dataset.evdZ === 'sharp') { b.disabled = true; b.textContent = `✨ ${T('Je compare les images…')}`; try { const r = await sharpest(z); if (r.best) { if (!V.ro) await saveZ(z, {data: {...(z.data || {}), sharp_t: r.best.t}}); else { z.data = {...(z.data || {}), sharp_t: r.best.t}; paintSide(); } seek(r.best.t); } } catch (err) { toast(err.message, 'error'); b.disabled = false; } return; }
            if (b.dataset.evdZ === 'keep') { b.disabled = true; try { await keepFrame(z.data?.sharp_t ?? z.t_from ?? 0, z); } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; } return; }
            if (b.dataset.evdZ === 'photo' && frame) { const r = await post('create', {media_ids: [frame.id], title: frame.title}); V.dlg.close(); ext.enquetePhoto?.open(r.id); return; }
            if (b.dataset.evdZ === 'clue') return editClue({data: {zoom_id: z.id}}, T('Indice sur le zoom {l}', {l: LET(z.num)}));
            if (b.dataset.evdZ === 'del') return delZ(z);
        };
        pane.querySelector('[data-evd-label]')?.addEventListener('change', e => saveZ(z, {label: e.target.value.trim()}, T('Zoom {l} renommé', {l: LET(z.num)})));
        pane.querySelector('[data-evd-note]')?.addEventListener('change', e => !V.ro && saveZ(z, {note: e.target.value}, T('Note gardée')));
        pane.querySelectorAll('[data-evd-t]').forEach(i => i.addEventListener('change', () => { const v = i.value.trim() === '' && i.dataset.evdT === 't_to' ? null : CORE().parseTime(i.value); if (v === null && i.dataset.evdT === 't_from') { i.value = mmss(z.t_from); return; } saveZ(z, {[i.dataset.evdT]: v}, T('Moment du zoom {l} changé', {l: LET(z.num)})); }));
    }
    function paneClues(pane) {
        const cl = V.inq.clues || [];
        pane.innerHTML = `${V.ro ? '' : `<button type="button" class="button small" data-evd-c="add">＋ ${esc(T('Ajouter un indice'))}</button>`}
            <ol class="evd-clues">${cl.map(c => `<li class="${c.certainty === 'refuted' ? 'is-refuted' : ''}"><b>${esc(c.num)}</b> ${esc(c.text)} ${UI().badge ? UI().badge(T(CERT[c.certainty]?.[0] || 'Supposé'), CERT[c.certainty]?.[1] || 'yellow') : ''}${c.date_from || c.date_to ? ` <small class="muted">${esc(T('{a}–{b}', {a: String(c.date_from || '…'), b: String(c.date_to || '…')}))}</small>` : ''}${c.data?.zoom_id ? ` <small class="muted">🔍 ${esc(LET((zooms().find(z => z.id === Number(c.data.zoom_id)) || {}).num || 1))}</small>` : ''}${V.ro ? '' : ` <button type="button" class="link-button" data-evd-cdel="${c.id}" aria-label="${esc(T('Supprimer'))}">🗑</button>`}</li>`).join('') || `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucun indice pour l’instant.'))}</li>`}</ol>`;
        pane.onclick = async e => {
            if (e.target.closest('[data-evd-c="add"]')) return editClue({});
            const d = e.target.closest('[data-evd-cdel]'); if (!d) return; const c = cl.find(x => x.id === Number(d.dataset.evdCdel));
            try { await post('clue_delete', {id: c.id}); await reload(); paintSide(); count();
                undoToast(T('Indice {n} supprimé', {n: c.num}), {undo: async () => { await A().api('restore_last_delete', {}, {method: 'POST', body: {entity_type: 'photo_inquiry_clue', entity_id: c.id}}).catch(async () => { await post('clue_save', {inquiry_id: V.inq.id, ...c, id: 0}); }); await reload(); paintSide(); count(); }});
            } catch (err) { toast(err.message, 'error'); }
        };
    }
    function editClue(c0 = {}, title = '') {
        if (V.ro) return;
        const P = window.LCNDA_PICKER;
        ext.openDialog?.({eyebrow: T('🎞 INDICE'), title: title || T('Nouvel indice'), submitLabel: T('Ajouter l’indice'),
            body: `<div class="form-grid one-column"><label>${esc(T('Ce que tu vois'))}<input name="text" required maxlength="600" placeholder="${esc(T('Enseigne « CAFÉ DU COMMERCE », uniforme…'))}"></label>
                <label>${esc(T('Sorte'))}<select name="kind">${KINDS.map(k => `<option value="${k[0]}">${k[1]} ${esc(T(k[2]))}</option>`).join('')}</select></label>
                <label>${esc(T('Sûr ?'))}<select name="certainty">${['supposed', 'probable', 'proven'].map(k => `<option value="${k}">${esc(T(CERT[k][0]))}</option>`).join('')}</select></label>
                <div class="ep-2"><label>${esc(T('Pas avant (année)'))}<input name="date_from" inputmode="numeric"></label><label>${esc(T('Pas après (année)'))}<input name="date_to" inputmode="numeric"></label></div>
                <div><span class="pk-lab">${esc(T('Lieu (si l’indice en désigne un)'))}</span>${P?.pickerField ? P.pickerField({name: 'place_id', kind: 'place', value: null}) : ''}</div></div>`,
            onSubmit: async f => {
                const v = Object.fromEntries(new FormData(f));
                const r = await post('clue_save', {inquiry_id: V.inq.id, text: v.text, kind: v.kind, certainty: v.certainty, date_from: v.date_from || null, date_to: v.date_to || null, place_id: Number(v.place_id) || null, source: 'moi', data: c0.data || {}});
                await reload(); paintSide(); count();
                undoToast(T('Indice {n} ajouté', {n: r.clue.num}), {undo: async () => { await post('clue_delete', {id: r.clue.id}); await reload(); paintSide(); count(); }});
            }});
    }
    function paneLinks(pane) {
        const L = V.inq.links || [], icon = {person: '👤', place: '📍', event: '📅', investigation: '🕵️', source: '📚', board: '🧩'};
        pane.innerHTML = `<p class="muted">${esc(T('Les personnes, lieux et événements reliés à cette vidéo (comme pour une enquête photo). Les personnes viennent de l’arbre, jamais des visages.'))}</p>
            <ul class="ep-links">${L.map(l => `<li>${icon[l.kind] || '•'} ${esc(l.label)}${V.ro ? '' : ` <button type="button" class="icon-button small" data-evd-unlink="${l.id}" aria-label="${esc(T('Retirer'))}">×</button>`}</li>`).join('') || `<li class="muted">${esc(T('Rien de relié pour l’instant.'))}</li>`}</ul>
            ${V.ro ? '' : `<div class="epz-act">${[['person', '👤', T('Une personne')], ['place', '📍', T('Un lieu')], ['event', '📅', T('Un événement')]].map(([k, i, l]) => `<button type="button" class="button small secondary" data-evd-link="${k}">${i} ${esc(l)}</button>`).join('')}</div>`}`;
        pane.onclick = async e => {
            const a = e.target.closest('[data-evd-link]');
            if (a) { const it = await window.LCNDA_PICKER?.openPicker?.({kind: a.dataset.evdLink, title: a.textContent.trim()}); if (!it || !Number(it.id)) return;
                try { const r = await post('link_save', {inquiry_id: V.inq.id, kind: a.dataset.evdLink, ref_id: Number(it.id)}); V.inq.links = r.links; paintSide(); undoToast(T('Enquête reliée'), {undo: async () => { await post('link_delete', {id: r.id}); await reload(); paintSide(); }}); } catch (err) { toast(err.message, 'error'); } return; }
            const u = e.target.closest('[data-evd-unlink]');
            if (u) { try { const r = await post('link_delete', {id: Number(u.dataset.evdUnlink)}); await reload(); paintSide(); undoToast(T('Lien retiré'), {undo: async () => { await post('link_save', {inquiry_id: V.inq.id, kind: r.row.kind, ref_id: r.row.ref_id}); await reload(); paintSide(); }}); } catch (err) { toast(err.message, 'error'); } }
        };
    }
    function paneSpeech(pane) {
        const sp = speeches(), sel = sp.find(z => z.id === V.selSpeech), people = (V.inq.links || []).filter(l => l.kind === 'person');
        pane.innerHTML = `<p class="muted">${esc(T('Le son reste lisible : note qui parle et transcris un passage. « 🗣 Qui parle ? » commence une parole à l’endroit où la vidéo est arrêtée.'))}</p>
            <ol class="epz-list">${sp.map(z => `<li><button type="button" class="${z.id === V.selSpeech ? 'is-sel' : ''}" data-evd-sp-open="${z.id}">🗣 ${esc(mmss(z.t_from))} → ${esc(mmss(z.t_to ?? z.t_from))} · ${esc(z.label || T('qui ?'))}</button><small class="muted">${esc(String(z.data?.transcript || '').slice(0, 60))}</small></li>`).join('') || `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucune parole notée.'))}</li>`}</ol>
            ${sel ? `<section class="evd-zoom"><div class="ep-2"><label>${esc(T('De'))}<input data-evd-st="t_from" value="${esc(mmss(sel.t_from))}" ${V.ro ? 'readonly' : ''}></label><label>${esc(T('À'))}<input data-evd-st="t_to" value="${esc(mmss(sel.t_to ?? sel.t_from))}" ${V.ro ? 'readonly' : ''}></label></div>
                <label>${esc(T('Qui parle'))}<input data-evd-who value="${esc(sel.label)}" list="evd-people" ${V.ro ? 'readonly' : ''} placeholder="${esc(T('un nom, ou une personne reliée'))}"><datalist id="evd-people">${people.map(p => `<option value="${esc(p.label)}">`).join('')}</datalist></label>
                <label>${esc(T('Transcription du passage'))}<textarea data-evd-tr rows="4" ${V.ro ? 'readonly' : ''}>${esc(sel.data?.transcript || '')}</textarea></label>
                <div class="epz-act"><button type="button" class="button small secondary" data-evd-play>▶ ${esc(T('Écouter ce passage'))}</button>${V.ro ? '' : `<button type="button" class="button small secondary danger" data-evd-spdel>🗑 ${esc(T('Supprimer'))}</button>`}</div></section>` : ''}`;
        pane.onclick = e => {
            const o = e.target.closest('[data-evd-sp-open]'); if (o) { V.selSpeech = Number(o.dataset.evdSpOpen); const z = sp.find(q => q.id === V.selSpeech); seek(z.t_from); paintSide(); return; }
            if (e.target.closest('[data-evd-play]') && sel) { const vd = video(); seek(sel.t_from); vd.play().catch(() => {}); const stop = () => { if (vd.currentTime >= (sel.t_to ?? sel.t_from + 3)) { vd.pause(); vd.removeEventListener('timeupdate', stop); } }; vd.addEventListener('timeupdate', stop); return; }
            if (e.target.closest('[data-evd-spdel]') && sel) delZ(sel);
        };
        if (!sel) return;
        pane.querySelector('[data-evd-who]')?.addEventListener('change', e => saveZ(sel, {label: e.target.value.trim()}, T('Qui parle : {n}', {n: e.target.value.trim() || '?'})));
        pane.querySelector('[data-evd-tr]')?.addEventListener('change', e => saveZ(sel, {data: {...(sel.data || {}), transcript: e.target.value}}, T('Transcription gardée')));
        pane.querySelectorAll('[data-evd-st]').forEach(i => i.addEventListener('change', () => { const v = CORE().parseTime(i.value); if (v == null) return; saveZ(sel, {[i.dataset.evdSt]: v}, T('Passage changé')); }));
    }

    ext.enqueteVideo = {open, newVideo, uploadFile, get current() { return V; }, grab: (t, m, r) => grab(t, m, r), sharpest: z => sharpest(z), keepFrame: (t, z) => keepFrame(t, z), seek};
})();
