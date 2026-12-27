/* LCNDA — 🧩 Sortes de champs « 🖼️ Médias » (34 à 38) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_medias.php). Tous les fichiers passent par upload.php (jeton, consultation et
 * invités refusés, formats et tailles contrôlés) et sont rattachés à la fiche ouverte ; le champ garde le numéro du média, le serveur relit
 * son fichier, son titre et sa sorte. Outillage commun (menu de choix, cadre glissé, envoi, ↶ Annuler) : LCNDA_EXT.champsKit
 * (heritage-champs-textes.js, chargé avant).
 *   34 🖼 Un média déjà dans l'app (le menu de choix commun window.LCNDA_PICKER) · 35 🏷 Image annotée (des zones nommées, glissées sur l'image)
 *   36 🎙 Enregistrer sa voix au micro (MediaRecorder) · 37 ✍️ Dessin à main levée ou signature (une image PNG)
 *   38 📎 Fichier (PDF, image, son, vidéo, 📊 tableur .xlsx/.ods/.csv : ce qu'accepte upload.php). Essais : tests/test-champs-plus-3.js,
 *   tests/test-upload-tableurs.js. 📊 Un tableur n'est jamais ouvert par l'app : un lien de téléchargement, et pour un CSV un aperçu
 *   en texte des premières lignes (api.php?action=table_preview, lib/tableurs.php) ; LCNDA_EXT.tableurs sert aussi la visionneuse. */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS, K = window.LCNDA_EXT?.champsKit; if (!F || !K) return;
    const {esc, T, arr, obj} = F;
    const {mediaSrc, undo, pickMedia, rectDrag, boxStyle, upload, beforeSubmit, json, btn} = K;
    const A = () => window.LCNDA_APP || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const ONLY = [['', 'Tous les médias'], ['image', 'Images'], ['audio', 'Sons'], ['video', 'Vidéos'], ['pdf', 'Documents PDF']];
    const PICK_TYPE = {image: 'image', audio: 'audio', video: 'video', pdf: ''};
    const ACCEPT = {'': 'image/*,audio/*,video/*,application/pdf', image: 'image/*', audio: 'audio/*', video: 'video/*', pdf: 'application/pdf',
        table: '.xlsx,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet,text/csv'};
    const ONLY_FILE = [...ONLY, ['table', 'Tableurs (.xlsx, .ods, .csv)']]; // 📊 seulement le champ « Fichier » (réglage rangé sous « only »)
    const isTable = name => /\.(xlsx|ods|csv)$/i.test(String(name || ''));
    const onlyEditor = (f, lab, list = ONLY) => `<label>${esc(T(lab))}<select data-be="only">${list.map(([k, l]) => `<option value="${k}" ${(f.only || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
    const ref = v => { const o = obj(v); return Number(o.id) > 0 ? o : null; };
    const mmss = s => `${Math.floor((Number(s) || 0) / 60)}:${String(Math.round(Number(s) || 0) % 60).padStart(2, '0')}`;
    /** un média montré : image (🔍 la visionneuse), son, vidéo, ou lien vers le fichier ↗ */
    function mediaView(v, {src = '', cls = ''} = {}) {
        const o = ref(v); if (!o && !src) return '';
        const u = src || mediaSrc(o.f), t = o?.t || '', mt = o?.mt || '';
        if (mt === 'image') return `<button type="button" class="h-fx-mimg ${cls}" data-fx-zoom="${esc(o.f)}" data-fx-zoom-id="${Number(o.id)}" data-fx-zoom-t="${esc(t)}" title="${esc(T('🔍 Voir en grand'))}"><img src="${esc(u)}" alt="${esc(t)}" loading="lazy"></button>`;
        if (mt === 'audio') return `<span class="h-fx-maudio ${cls}"><audio controls preload="none" src="${esc(u)}"></audio>${t ? `<small>${esc(t)}</small>` : ''}</span>`;
        if (mt === 'video') return `<video class="h-fx-mvideo ${cls}" controls preload="none" src="${esc(u)}"></video>`;
        if (mt === 'table') return tableView(o, u, cls);
        return `<a class="h-fx-mfile ${cls}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">📄 ${esc(t || o?.f || T('Fichier'))} ↗</a>`;
    }
    /* ═════════ 📊 un tableur : téléchargé, jamais ouvert ; un CSV montre ses premières lignes en texte ═════════ */
    /** le lien ⤓ (attachment côté serveur) et, pour un CSV déjà gardé, l'aperçu replié */
    function tableView(o, u, cls = '') {
        const name = o?.t || o?.f || T('Tableur'), csv = /\.csv$/i.test(o?.f || o?.t || ''), ext = (/\.(xlsx|ods|csv)$/i.exec(o?.f || '') || [''])[0];
        const file = ext && !name.toLowerCase().endsWith(ext.toLowerCase()) ? name + ext : name; // le nom du téléchargement garde son extension
        return `<span class="h-fx-mtable ${cls}"><a class="h-fx-mfile" href="${esc(u)}" download="${esc(file)}" title="${esc(T('Télécharger le tableur (jamais ouvert dans l’app)'))}">📊 ${esc(name)} ⤓</a>${csv && Number(o?.id) > 0 && o?.f ? `<details class="h-fx-tprev" data-fx-tprev="${Number(o.id)}"><summary>${esc(T('👁 Aperçu des premières lignes'))}</summary><div data-fx-tprev-body></div></details>` : ''}</span>`;
    }
    /** l'aperçu d'un CSV : chaque cellule en texte échappé ; une cellule « formule » (= + - @) montrée comme du texte, jamais calculée */
    function tablePreviewHtml(r) {
        if (!r || !r.preview) return `<p class="muted">${esc(T('Pas d’aperçu pour ce tableur : télécharge-le pour l’ouvrir avec ton tableur.'))}</p>`;
        if (!r.rows?.length) return `<p class="muted">${esc(T('Ce tableur est vide.'))}</p>`;
        const flagged = r.rows.some(row => row.some(c => c.f));
        return `<div class="h-fx-tscroll"><table class="h-fx-ttable"><tbody>${r.rows.map(row => `<tr>${row.map(c => `<td${c.f ? ` class="is-formula" title="${esc(T('Formule montrée comme du texte, jamais calculée'))}"` : ''}>${esc(c.v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
            <small class="muted">${esc(T('Aperçu en lecture seule'))}${r.more ? ` · ${esc(T('les premières lignes seulement'))}` : ''}${flagged ? ` · ${esc(T('les formules sont montrées comme du texte'))}` : ''}</small>`;
    }
    async function loadTablePreview(det) {
        const body = det.querySelector('[data-fx-tprev-body]'); if (!body || det.dataset.loaded) return; det.dataset.loaded = '1';
        body.textContent = T('Chargement…');
        try { const id = Number(det.dataset.fxTprev) || 0, r = A().api ? await A().api('table_preview', {id}) : await fetch(`api.php?action=table_preview&id=${id}`).then(x => x.json());
            if (r?.error) throw new Error(r.error); body.innerHTML = tablePreviewHtml(r); }
        catch (e) { delete det.dataset.loaded; body.textContent = e.message || T('Aperçu impossible.'); }
    }
    document.addEventListener('toggle', e => { const d = e.target; if (d?.matches?.('details[data-fx-tprev]') && d.open) loadTablePreview(d); }, true);
    /** la visionneuse (app.js renderLightboxItem) : un tableur n'est jamais affiché comme une image ; null : le cadre se cache */
    function lightbox(item, url) {
        const img = document.getElementById('lightbox-image'); if (!img) return;
        let box = document.getElementById('lightbox-table');
        if (!item) { if (box) { box.hidden = true; box.innerHTML = ''; } return; }
        if (!box) { box = Object.assign(document.createElement('div'), {id: 'lightbox-table', className: 'h-fx-lbtable'}); img.insertAdjacentElement('afterend', box); }
        img.hidden = true; img.removeAttribute('src'); box.hidden = false;
        const o = {id: Number(item.id) || 0, f: item.filename || '', t: item.title || item.filename || '', mt: 'table'};
        box.innerHTML = `<span class="h-fx-lbicon" aria-hidden="true">📊</span><p>${esc(T('Un tableur ne s’ouvre pas dans l’app : télécharge-le pour le lire avec ton tableur.'))}</p>${tableView(o, url || mediaSrc(o.f))}`;
        const det = box.querySelector('details[data-fx-tprev]'); if (det) { det.open = true; loadTablePreview(det); }
    }
    (window.LCNDA_EXT = window.LCNDA_EXT || {}).tableurs = {view: tableView, previewHtml: tablePreviewHtml, lightbox, isTable};
    const preview = (box, html) => { const p = box.querySelector('[data-fx-mprev]'); if (p) p.innerHTML = html; };
    const hidden = (c, o) => `<input type="hidden" name="${c.name}" value="${esc(JSON.stringify(o ? {id: Number(o.id) || 0, f: o.f || '', t: o.t || '', mt: o.mt || '', ...(o.dur ? {dur: o.dur} : {})} : {}))}">`;
    const readRef = (box, c, extra = {}) => { const h = val(box, c.name); if (!h) return undefined; const o = json(h.value, {}); return Number(o.id) > 0 ? {id: Number(o.id), ...extra(o)} : ''; };
    const removeBtn = o => `<button type="button" class="button small secondary" data-fx-mclear ${o ? '' : 'hidden'}>✕ ${esc(T('Retirer'))}</button>`;
    /** ✕ Retirer (↶ Annuler) : vide le champ caché, l'aperçu suit */
    const bindClear = (box, f, c, redraw) => box.addEventListener('click', e => {
        if (!e.target.closest('[data-fx-mclear]')) return; const h = val(box, c.name), before = h.value;
        h.value = '{}'; redraw({}); fire(h); undo(T('Retiré du champ « {f} »', {f: f.label || ''}), () => { h.value = before; redraw(json(before, {})); fire(h); });
    });

    /* ═════════ 34 🖼 Un média déjà dans l'app ═════════ */
    F.register({type: 'mediapick', icon: '🖼', label: 'Un média de l’app', help: 'Choisir une photo, un son, un document déjà dans l’app', cat: 'media',
        defaults: () => ({only: ''}),
        editorHtml: f => onlyEditor(f, 'Quels médias proposer'),
        valueEditorHtml: (f, v, c) => `<div class="h-fx-mpick" data-fx-mpick>${hidden(c, ref(v))}${pickMedia(ref(v)?.id, PICK_TYPE[f.only] || '')}<div class="h-fx-mprev" data-fx-mprev>${mediaView(v)}</div></div>`,
        bind: (box, f, c) => box.addEventListener('picker-change', e => {
            const it = e.detail?.item, h = val(box, c.name); if (!h) return;
            const o = it && it.filename ? {id: Number(it.id), f: it.filename, t: it.title || '', mt: it.media_type || ''} : {};
            h.value = JSON.stringify(o); preview(box, mediaView(o)); fire(h);
        }),
        readValue: (box, f, c) => readRef(box, c, () => ({})),
        isEmpty: (f, v) => !ref(v),
        renderHtml: (f, v) => mediaView(v),
        toText: (f, v) => (ref(v) ? ref(v).t || ref(v).f || '' : '')});

    /* ═════════ 35 🏷 Image annotée : des zones nommées ═════════ */
    const zonesOf = v => arr(obj(v).zones).map(z => ({x: K.pct(z.x), y: K.pct(z.y), w: K.pct(z.w), h: K.pct(z.h), n: String(z.n || '')})).filter(z => z.w > 0 && z.h > 0);
    const zoneBoxes = zs => zs.map((z, i) => `<span class="h-fx-zone" style="${boxStyle(z)}" title="${esc(z.n)}"><b>${i + 1}</b></span>`).join('');
    const zoneRows = zs => zs.map((z, i) => `<li class="h-fx-zrow" data-fx-zrow data-z="${esc(JSON.stringify({x: z.x, y: z.y, w: z.w, h: z.h}))}"><b>${i + 1}</b><input data-fx-zname value="${esc(z.n)}" maxlength="80" placeholder="${esc(T('Nom de la zone (ex. Pierre MAZAUD)'))}" aria-label="${esc(T('Nom de la zone {n}', {n: i + 1}))}">${btn('data-fx-zdel', '✕', T('Retirer la zone'))}</li>`).join('');
    F.register({type: 'annoimg', icon: '🏷', label: 'Image annotée', help: 'Une photo avec des zones nommées : qui est qui, où est quoi', cat: 'media', full: true,
        valueEditorHtml: (f, v, c) => { const o = ref(v), zs = zonesOf(v);
            return `<div class="h-fx-anno-ed" data-fx-anno>${hidden(c, o)}<div class="h-fx-actpick">${pickMedia(o?.id, 'image')}</div>
                <div class="h-fx-stage" data-fx-stage ${o ? '' : 'hidden'}><img data-fx-img src="${esc(o ? mediaSrc(o.f) : '')}" alt="" draggable="false"><span data-fx-zones>${zoneBoxes(zs)}</span><span class="h-fx-rect" data-fx-rect hidden></span></div>
                <p class="h-fx-acthelp" ${o ? '' : 'hidden'}><small class="muted">${esc(T('Glisse sur l’image pour tracer une zone, puis donne-lui un nom.'))}</small></p><ol class="h-fx-zlist" data-fx-zlist>${zoneRows(zs)}</ol></div>`; },
        bind: (box, f, c) => {
            const stage = box.querySelector('[data-fx-stage]'), img = box.querySelector('[data-fx-img]'), rect = box.querySelector('[data-fx-rect]'), list = box.querySelector('[data-fx-zlist]'), h = val(box, c.name); if (!stage || !h) return;
            const zones = () => [...list.querySelectorAll('[data-fx-zrow]')].map(r => ({...json(r.dataset.z, {}), n: r.querySelector('[data-fx-zname]').value.trim()}));
            const draw = zs => { box.querySelector('[data-fx-zones]').innerHTML = zoneBoxes(zs); list.innerHTML = zoneRows(zs); box.dispatchEvent(new Event('fx-change', {bubbles: true})); };
            box.addEventListener('picker-change', e => {
                const it = e.detail?.item, o = it && it.filename ? {id: Number(it.id), f: it.filename, t: it.title || '', mt: 'image'} : {};
                h.value = JSON.stringify(o); img.src = o.f ? mediaSrc(o.f) : ''; stage.hidden = !o.f; box.querySelector('.h-fx-acthelp').hidden = !o.f; draw([]); fire(h);
            });
            rectDrag(stage, {onMove: r => { rect.hidden = false; rect.setAttribute('style', boxStyle(r)); }, onDone: r => { rect.hidden = true; if (!r) return; const zs = zones(); if (zs.length >= 50) return; zs.push({...r, n: ''}); draw(zs); list.lastElementChild?.querySelector('[data-fx-zname]')?.focus(); }});
            list.addEventListener('input', () => { box.querySelector('[data-fx-zones]').innerHTML = zoneBoxes(zones()); });
            list.addEventListener('click', e => { const r = e.target.closest('[data-fx-zrow]'); if (!r || !e.target.closest('[data-fx-zdel]')) return; const before = zones(), i = [...list.children].indexOf(r), name = before[i]?.n;
                draw(before.filter((_, k) => k !== i)); undo(T('Zone « {z} » retirée', {z: name || i + 1}), () => draw(before)); });
        },
        readValue: (box, f, c) => readRef(box, c, () => ({zones: [...box.querySelectorAll('[data-fx-zrow]')].map(r => ({...json(r.dataset.z, {}), n: r.querySelector('[data-fx-zname]').value.trim()}))})),
        isEmpty: (f, v) => !ref(v),
        renderHtml: (f, v) => { const o = ref(v); if (!o) return ''; const zs = zonesOf(v);
            return `<figure class="h-fx-anno"><span class="h-fx-annostage"><img src="${esc(mediaSrc(o.f))}" alt="${esc(o.t || '')}" loading="lazy">${zoneBoxes(zs)}</span>${zs.length ? `<figcaption><ol class="h-fx-zlegend">${zs.map(z => `<li>${esc(z.n || '—')}</li>`).join('')}</ol></figcaption>` : ''}</figure>`; },
        toText: (f, v) => { const o = ref(v); if (!o) return ''; const zs = zonesOf(v); return `${o.t || o.f || ''}${zs.length ? ` : ${zs.map((z, i) => `${i + 1}. ${z.n}`).join(', ')}` : ''}`; }});

    /* ═════════ 36 🎙 Enregistrer sa voix au micro ═════════ */
    const canRecord = () => !!(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);
    let REC = null; // un seul enregistrement à la fois
    F.register({type: 'voice', icon: '🎙', label: 'Enregistrer sa voix', help: 'Un souvenir raconté, la prononciation d’un nom… enregistré au micro', cat: 'media',
        valueEditorHtml: (f, v, c) => { const o = ref(v);
            return `<div class="h-fx-voice" data-fx-voice>${hidden(c, o)}<p class="h-fx-vbar">${canRecord() ? `<button type="button" class="button small" data-fx-rec>● ${esc(T('Enregistrer'))}</button>` : `<small class="muted">${esc(T('Ce navigateur ne sait pas enregistrer le son : envoie un fichier son.'))}</small>`}
                <label class="button small secondary h-fx-fbtn">⤒ ${esc(T('Un fichier son…'))}<input type="file" accept="audio/*" data-fx-vfile hidden></label><output class="muted" data-fx-rect aria-live="polite"></output>${removeBtn(o)}</p><div class="h-fx-mprev" data-fx-mprev>${o ? mediaView({...o, mt: 'audio'}) : ''}${o?.dur ? `<small class="muted">${esc(mmss(o.dur))}</small>` : ''}</div></div>`; },
        bind: (box, f, c) => {
            const h = val(box, c.name), out = box.querySelector('[data-fx-rect]'), b = box.querySelector('[data-fx-rec]'); if (!h) return;
            const redraw = o => { preview(box, Number(o.id) ? mediaView({...o, mt: 'audio'}, {src: o._src || ''}) + (o.dur ? `<small class="muted">${esc(mmss(o.dur))}</small>` : '') : ''); box.querySelector('[data-fx-mclear]').hidden = !Number(o.id); };
            const keep = async (blob, name, dur) => {
                out.textContent = T('Envoi…');
                try { const id = await upload(blob, name, {title: `${f.label} — ${new Date().toLocaleDateString()}`, audioOnly: true}); const o = {id, f: '', t: name, mt: 'audio', dur}; h.value = JSON.stringify(o); redraw({...o, _src: URL.createObjectURL(blob)}); fire(h); out.textContent = T('Enregistré ✓'); }
                catch (err) { out.textContent = ''; A().toast?.(err.message, 'error'); }
            };
            box.querySelector('[data-fx-vfile]')?.addEventListener('change', e => { const file = e.target.files?.[0]; if (file) keep(file, file.name, 0); e.target.value = ''; });
            bindClear(box, f, c, redraw);
            b?.addEventListener('click', async () => {
                if (REC) { if (REC.box === box) REC.mr.stop(); return; }
                let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (err) { A().toast?.(T('Micro refusé ou absent : {e}', {e: err.message || ''}), 'error'); return; }
                const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'], type = types.find(x => MediaRecorder.isTypeSupported?.(x)) || '';
                const mr = new MediaRecorder(stream, type ? {mimeType: type} : {}), chunks = [], t0 = Date.now();
                REC = {mr, box};
                const timer = setInterval(() => { const s = (Date.now() - t0) / 1000; out.textContent = `● ${mmss(s)} / 10:00`; if (s >= 600) mr.stop(); }, 300);
                b.textContent = `■ ${T('Arrêter')}`; b.classList.add('is-on');
                mr.addEventListener('dataavailable', e => { if (e.data?.size) chunks.push(e.data); });
                mr.addEventListener('stop', () => {
                    clearInterval(timer); stream.getTracks().forEach(x => x.stop()); REC = null; b.textContent = `● ${T('Enregistrer')}`; b.classList.remove('is-on');
                    const mime = (mr.mimeType || type || 'audio/webm').split(';')[0], blob = new Blob(chunks, {type: mime}), dur = Math.round((Date.now() - t0) / 1000);
                    if (!blob.size) { out.textContent = ''; A().toast?.(T('Rien d’enregistré.'), 'error'); return; }
                    keep(blob, `voix-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.${/ogg/.test(mime) ? 'ogg' : /mp4/.test(mime) ? 'm4a' : 'webm'}`, dur);
                });
                mr.start(500);
            });
            // la fenêtre se ferme pendant l'enregistrement : le micro s'arrête
            box.closest('dialog')?.addEventListener('close', () => { if (REC?.box === box) { try { REC.mr.stop(); } catch (_) {} } });
        },
        readValue: (box, f, c) => readRef(box, c, o => ({dur: Number(o.dur) || 0})),
        isEmpty: (f, v) => !ref(v),
        renderHtml: (f, v) => { const o = ref(v); return o ? `${mediaView({...o, mt: o.mt === 'video' ? 'video' : 'audio'})}${o.dur ? ` <small class="muted">${esc(mmss(o.dur))}</small>` : ''}` : ''; },
        toText: (f, v) => { const o = ref(v); return o ? `🎙 ${o.t || o.f || ''}${o.dur ? ` (${mmss(o.dur)})` : ''}` : ''; }});

    /* ═════════ 37 ✍️ Dessin à main levée ou signature (PNG) ═════════ */
    const PENS = [['#111111', 'Noir'], ['#0b4fd6', 'Bleu'], ['#c0261c', 'Rouge']];
    F.register({type: 'drawing', icon: '✍️', label: 'Dessin ou signature', help: 'Dessiner à main levée ou signer, au doigt ou à la souris', cat: 'media', full: true,
        defaults: () => ({mode: 'draw'}),
        editorHtml: f => `<label>${esc(T('Pour'))}<select data-be="mode"><option value="draw" ${f.mode !== 'sign' ? 'selected' : ''}>${esc(T('un dessin'))}</option><option value="sign" ${f.mode === 'sign' ? 'selected' : ''}>${esc(T('une signature'))}</option></select></label>`,
        valueEditorHtml: (f, v, c) => { const o = ref(v), sign = f.mode === 'sign';
            return `<div class="h-fx-draw" data-fx-draw>${hidden(c, o)}<div class="h-fx-dbar" role="toolbar" aria-label="${esc(T('Crayon'))}">${PENS.map(([col, l], i) => `<button type="button" class="h-fx-pen${i ? '' : ' is-on'}" data-fx-pen="${col}" style="--c:${col}" title="${esc(T(l))}" aria-label="${esc(T(l))}"></button>`).join('')}
                ${btn('data-fx-dundo', '↶', T('Défaire le dernier trait'))}${btn('data-fx-dclear', '🧽', T('Tout effacer'))}</div>
                <canvas class="h-fx-pad${sign ? ' is-sign' : ''}" data-fx-pad width="${sign ? 600 : 800}" height="${sign ? 200 : 360}" role="img" aria-label="${esc(sign ? T('Signer ici') : T('Dessiner ici'))}"></canvas>
                ${o ? `<p class="h-fx-dold"><small class="muted">${esc(T('Déjà gardé :'))}</small> ${mediaView({...o, mt: 'image'}, {cls: 'is-small'})} ${removeBtn(o)}</p>` : ''}<small class="muted" data-fx-dstate>${esc(T('Le dessin est gardé en image quand tu enregistres.'))}</small></div>`; },
        bind: (box, f, c) => {
            const cv = box.querySelector('[data-fx-pad]'), h = val(box, c.name); if (!cv || !h) return;
            const g = cv.getContext('2d'); let strokes = [], cur = null, col = PENS[0][0], dirty = false;
            const paint = () => { g.clearRect(0, 0, cv.width, cv.height); g.lineCap = 'round'; g.lineJoin = 'round';
                [...strokes, ...(cur ? [cur] : [])].forEach(s => { g.strokeStyle = s.c; g.lineWidth = f.mode === 'sign' ? 3 : 4; g.beginPath(); s.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (s.p.length === 1) g.lineTo(s.p[0][0] + 0.1, s.p[0][1]); g.stroke(); }); };
            const at = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * cv.width / r.width), Math.round((e.clientY - r.top) * cv.height / r.height)]; };
            const touched = () => { dirty = strokes.length > 0; box.dispatchEvent(new Event('fx-change', {bubbles: true})); };
            cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); cur = {c: col, p: [at(e)]}; paint(); });
            cv.addEventListener('pointermove', e => { if (!cur) return; const p = at(e), l = cur.p[cur.p.length - 1]; if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) >= 2) { cur.p.push(p); paint(); } });
            const end = () => { if (!cur) return; if (strokes.length < 600) strokes.push(cur); cur = null; paint(); touched(); };
            cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
            box.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.fxPen) { col = b.dataset.fxPen; box.querySelectorAll('[data-fx-pen]').forEach(x => x.classList.toggle('is-on', x === b)); }
                if (b.matches('[data-fx-dundo]')) { strokes.pop(); paint(); touched(); }
                if (b.matches('[data-fx-dclear]') && strokes.length) { const before = strokes; strokes = []; paint(); touched(); undo(T('Dessin effacé'), () => { strokes = before; paint(); touched(); }); }
            });
            bindClear(box, f, c, o => { const p = box.querySelector('.h-fx-dold'); if (p) p.hidden = !Number(o.id); });
            // à l'enregistrement de la fenêtre : le dessin devient une image PNG, envoyée par upload.php (mêmes contrôles que les Médias)
            beforeSubmit(c.form, {dirty: () => dirty, run: () => new Promise((res, rej) => cv.toBlob(async blob => {
                try { if (!blob) throw new Error(T('Dessin impossible à garder')); const name = `${f.mode === 'sign' ? 'signature' : 'dessin'}-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.png`;
                    const id = await upload(blob, name, {title: `${f.label} — ${new Date().toLocaleDateString()}`}); h.value = JSON.stringify({id, f: '', t: name, mt: 'image'}); dirty = false; res(); } catch (err) { rej(err); }
            }, 'image/png'))});
        },
        readValue: (box, f, c) => readRef(box, c, () => ({})),
        isEmpty: (f, v) => !ref(v),
        renderHtml: (f, v) => { const o = ref(v); return o ? `<span class="h-fx-drawing${f.mode === 'sign' ? ' is-sign' : ''}">${mediaView({...o, mt: 'image'})}</span>` : ''; },
        toText: (f, v) => (ref(v) ? `✍️ ${f.mode === 'sign' ? T('une signature') : T('un dessin')}` : '')});

    /* ═════════ 38 📎 Fichier (PDF…) : upload.php et ses contrôles ═════════ */
    F.register({type: 'file', icon: '📎', label: 'Fichier', help: 'Un PDF, un scan, un son, un tableur… envoyé avec les contrôles habituels des médias', cat: 'media',
        defaults: () => ({only: ''}),
        editorHtml: f => onlyEditor(f, 'Quels fichiers accepter', ONLY_FILE),
        valueEditorHtml: (f, v, c) => { const o = ref(v);
            return `<div class="h-fx-file" data-fx-file>${hidden(c, o)}<p class="h-fx-vbar"><label class="button small secondary h-fx-fbtn">⤒ ${esc(T('Choisir un fichier…'))}<input type="file" accept="${ACCEPT[f.only || ''] || ACCEPT['']}" data-fx-ffile hidden></label><output class="muted" data-fx-fstate aria-live="polite"></output>${removeBtn(o)}</p><div class="h-fx-mprev" data-fx-mprev>${mediaView(o)}</div></div>`; },
        bind: (box, f, c) => {
            const h = val(box, c.name), out = box.querySelector('[data-fx-fstate]'); if (!h) return;
            const redraw = o => { preview(box, Number(o.id) ? mediaView(o, {src: o._src || ''}) : ''); box.querySelector('[data-fx-mclear]').hidden = !Number(o.id); };
            bindClear(box, f, c, redraw);
            box.querySelector('[data-fx-ffile]')?.addEventListener('change', async e => {
                const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; out.textContent = T('Envoi…');
                try { const id = await upload(file, file.name, {title: file.name.replace(/\.[a-z0-9]+$/i, '')}); const mt = isTable(file.name) ? 'table' : /^image\//.test(file.type) ? 'image' : /^audio\//.test(file.type) ? 'audio' : /^video\//.test(file.type) ? 'video' : 'pdf';
                    const o = {id, f: '', t: file.name, mt}; h.value = JSON.stringify(o); redraw({...o, _src: URL.createObjectURL(file)}); fire(h); out.textContent = T('Envoyé ✓'); }
                catch (err) { out.textContent = ''; if (window.LCNDA_UI?.fail) window.LCNDA_UI.fail(box.querySelector('.h-fx-fbtn'), err.message); else A().toast?.(err.message, 'error'); }
            });
        },
        readValue: (box, f, c) => readRef(box, c, () => ({})),
        isEmpty: (f, v) => !ref(v),
        renderHtml: (f, v) => mediaView(v),
        toText: (f, v) => (ref(v) ? ref(v).t || ref(v).f || '' : '')});
})();
