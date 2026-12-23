/* LCNDA — 🎙 Enquête sur un enregistrement sonore : une nouvelle sorte d'enquête, à côté de l'enquête photo et de l'enquête vidéo, avec
 * les mêmes indices, certitudes, liens et journal (mêmes tables : photo_inquiries.kind = 'son', lib/enquete_photo.php et
 * lib/enquete_photo_video.php). Calculs : app-enquete-outils-engine.js (window.LCNDA_EPO). Essai : tests/test-outils-v3b.js.
 *  - le spectrogramme (le temps de gauche à droite, les graves en bas), qui suit la lecture ; un clic y fait sauter le son ;
 *  - « Écouter seulement » les graves (le ronflement du secteur) ou les aigus (le souffle d'une bande) ;
 *  - les mesures, faites sur l'ordinateur : bande passante, coupure nette (fichier compressé), ronflement 50 / 60 Hz, souffle,
 *    craquements, silence numérique, voies, saturation ; chacune devient un indice « Supposé » d'un clic (↶ Annuler) ;
 *  - les indices de date du support (cylindre, 78 tours, fil, bande, cassette, microcassette, téléphone, microsillon, CD, MP3),
 *    les plus probables en premier, chacun avec ses années et sa source ↗.
 * Rien ne part sur Internet, aucune reconnaissance de voix. Consultation et invités : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, E = () => window.LCNDA_EPO;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (op, q = {}) => A().api('ep', {op, ...q});
    const post = (op, body = {}) => A().api('ep_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const mediaUrl = f => `media/${encodeURIComponent(f || '')}`;
    const CERT = {proven: ['Prouvé', 'green'], probable: ['Probable', 'blue'], supposed: ['Supposé', 'yellow'], refuted: ['Réfuté', 'red']};
    const KEY = 'genealogie-enquete-outils';
    const pref = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}').son; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = v => { try { const all = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; all.son = {...(all.son || {}), ...v}; localStorage.setItem(KEY, JSON.stringify(all)); } catch (_) {} };
    const mmss = t => { t = Math.max(0, Math.round(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
    const kHz = hz => `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 1)} kHz`;
    const UTILITY = 'https://en.wikipedia.org/wiki/Utility_frequency', WK = p => `https://fr.wikipedia.org/wiki/${p}`;
    const MAX_SECONDS = 15 * 60, MAX_DECODE_SECONDS = 45 * 60, MAX_BYTES = 600e6; // le son est décodé en entier en mémoire : au-delà, on refuse

    /* ═════════ commencer : un son des médias, ou importé ═════════ */
    async function uploadAudio(file, title = '') {
        const fd = new FormData(); fd.append('files[]', file); if (title) fd.append('title', title); fd.append('csrf', A().state?.csrf || '');
        const r = await fetch('upload.php', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state?.csrf || '', Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
        const d = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || d.error) throw new Error(d.error || `Erreur ${r.status}`);
        return Number((d.media || [])[0]) || 0;
    }
    async function newSound(mediaId = 0) {
        if (kiosk()) return toast(T('Mode consultation : pas de nouvelle enquête.'), 'error');
        let picked = mediaId ? {id: mediaId} : null;
        const dg = ext.openDialog?.({eyebrow: T('🎙 ENQUÊTE SUR UN SON'), title: T('Nouvelle enquête sur un enregistrement sonore'), submitLabel: T('Commencer l’enquête'),
            body: `<div class="form-grid one-column"><div class="eso-pick"><button type="button" class="button small secondary" data-eso-pick>🎵 ${esc(T('Un son déjà dans les médias…'))}</button> <span data-eso-picked class="muted">${esc(mediaId ? T('Son choisi') : T('aucun son choisi'))}</span></div>
                <label>${esc(T('ou importer un son de l’ordinateur'))}<input type="file" name="file" accept="audio/*"></label>
                <label>${esc(T('Nom de l’enquête'))}<input name="title" maxlength="160" placeholder="${esc(T('Cassette « Noël chez les MAZAUD »'))}"></label>
                <p class="ui-hint">${esc(T('Tout reste sur l’ordinateur. Aucune reconnaissance de voix.'))}</p></div>`,
            onSubmit: async f => {
                let mid = Number(picked?.id) || 0; const file = f.elements.file.files?.[0], title = f.elements.title.value.trim();
                if (!mid && file) { if (file.type && !/^audio\//.test(file.type)) throw new Error(T('Ce fichier n’est pas un son.')); if (file.size > MAX_BYTES) throw new Error(T('Son trop long pour l’analyse sur l’ordinateur ({n} minutes au plus) : coupe-le d’abord.', {n: MAX_DECODE_SECONDS / 60})); mid = await uploadAudio(file, title); }
                if (!mid) throw new Error(T('Choisis un son ou importe-le.'));
                const r = await post('create', {media_ids: [mid], title, kind: 'son'});
                setTimeout(() => open(r.id), 0);
            }});
        dg?.querySelector('[data-eso-pick]')?.addEventListener('click', async () => {
            const P = window.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(T('Le choix des médias n’est pas prêt.'), 'error');
            const m = await P.openMediaPicker({types: ['audio']}); if (!m?.id) return; picked = m; dg.querySelector('[data-eso-picked]').textContent = m.title || m.filename || T('Son choisi');
        });
        return dg;
    }

    /* ═════════ l'écran ═════════ */
    let S = null;
    async function open(id, opts = {}) {
        let d; try { d = await get('get', {id}); } catch (e) { toast(e.message, 'error'); return null; }
        document.querySelector('dialog.eso-dlg')?.close();
        ensureCss();
        const dlg = document.createElement('dialog'); dlg.className = 'modal eso-dlg'; dlg.dataset.noFoot = '1';
        document.body.appendChild(dlg); dlg.showModal();
        const st = S = {dlg, inq: d.inquiry, ro: kiosk() || !!d.kiosk, a: null, sp: null, ctx: null, filter: null, raf: 0, opts};
        // l'état de CETTE fenêtre (une autre enquête sur un son a pu s'ouvrir entre-temps : sa fermeture ne touche pas la nouvelle)
        dlg.addEventListener('close', () => { cancelAnimationFrame(st.raf || 0); try { st.ctx?.close(); } catch (_) {} st.ctx = null; if (S === st) S = null; dlg.remove(); opts.onClose?.(); });
        render();
        analyse();
        return S;
    }
    const audioItem = () => (S.inq.images || []).find(i => i.media && /audio|video/.test(i.media.media_type || '') && !i.media.missing);
    function render() {
        const it = audioItem(), m = it?.media, P = pref();
        S.dlg.innerHTML = `<header class="eso-head"><div><span class="eyebrow">🎙 ${esc(T('ENQUÊTE SUR UN SON'))}</span><h2>${esc(S.inq.title)}</h2></div><span style="flex:1"></span>${S.ro ? `<span class="muted">🔒 ${esc(T('Consultation : lecture seule'))}</span>` : ''}<button type="button" class="icon-button" data-eso-close aria-label="${esc(T('Fermer'))}">×</button></header>
            <div class="eso-body"><section class="eso-main">
                ${m ? `<audio controls preload="metadata" src="${esc(mediaUrl(m.filename))}" data-eso-audio></audio>` : `<p class="empty-line">${esc(T('Le son de cette enquête est introuvable.'))}</p>`}
                <div class="eso-row"><span class="pk-lab">${esc(T('Écouter'))}</span>${(UI().segmented ? UI().segmented({label: T('Écouter'), items: [['all', T('Tout')], ['low', T('Seulement les graves (ronflement)')], ['high', T('Seulement les aigus (souffle)')]].map(([k, l]) => ({on: k === (P.filter || 'all'), attrs: `data-eso-f="${k}"`, html: esc(l)}))}) : '')}</div>
                <div class="eso-spec" data-eso-spec><canvas data-eso-cv width="10" height="10" role="img" aria-label="${esc(T('Spectrogramme'))}"></canvas><i class="eso-head-line" data-eso-ph></i></div>
                <p class="muted"><small>${esc(T('Spectrogramme : le temps de gauche à droite, les graves en bas, les aigus en haut ; plus c’est clair, plus c’est fort. Un clic fait sauter la lecture.'))} <a class="ep9-src" href="${WK('Spectrogramme')}" target="_blank" rel="noopener noreferrer">↗ Wikipédia</a></small></p>
                <div class="eso-row"><button type="button" class="button small secondary" data-eso-png>⤓ ${esc(T('Spectrogramme en PNG'))}</button><button type="button" class="button small secondary" data-eso-again>🔍 ${esc(T('Analyser à nouveau'))}</button></div>
                <h3>${esc(T('Ce que le son laisse entendre'))}</h3><ul class="eso-found" data-eso-found><li>${UI().spinner ? UI().spinner(T('Analyse…')) : esc(T('Analyse…'))}</li></ul>
                <h3>${esc(T('Le support d’origine : indices de date'))}</h3><div data-eso-sup></div>
                <p class="ui-hint">${esc(T('Ce sont des indices, pas des preuves : une copie (une cassette recopiée en MP3, un disque enregistré sur cassette) mélange les traces de chaque support.'))}</p>
            </section><aside class="eso-side">
                <h3>${esc(T('Indices'))}</h3><ul class="eso-clues" data-eso-clues></ul>
                ${S.ro ? '' : `<div class="eso-add"><label>${esc(T('Un indice à moi'))}<input data-eso-txt maxlength="300" placeholder="${esc(T('On reconnaît la voix de Jeanne LACOMBE…'))}"></label><button type="button" class="button small" data-eso-addclue>＋ ${esc(T('Indice'))}</button></div>`}
                <h3>${esc(T('Relié à'))}</h3><ul class="eso-links" data-eso-links></ul>${S.ro ? '' : `<button type="button" class="button small secondary" data-eso-link>👤 ${esc(T('Relier à une personne…'))}</button>`}
                <h3>${esc(T('Mes notes'))}</h3><textarea data-eso-notes rows="5" maxlength="20000"${S.ro ? ' readonly' : ''}>${esc(S.inq.notes || '')}</textarea>
            </aside></div>`;
        paintClues(); paintLinks();
        const au = S.dlg.querySelector('[data-eso-audio]');
        S.dlg.querySelector('[data-eso-close]').addEventListener('click', () => S.dlg.close());
        S.dlg.addEventListener('click', onClick);
        let nt = 0; const mine = S; S.dlg.querySelector('[data-eso-notes]')?.addEventListener('input', e => { if (mine.ro) return; clearTimeout(nt); const v = e.target.value; nt = setTimeout(() => post('update', {id: mine.inq.id, notes: v}).then(() => { mine.inq.notes = v; }).catch(err => toast(err.message, 'error')), 600); }); // fenêtre fermée aussitôt (S vide) : les derniers mots s'enregistrent quand même
        const cv = S.dlg.querySelector('[data-eso-cv]');
        cv.addEventListener('click', e => { if (!au || !au.duration) return; const r = cv.getBoundingClientRect(); au.currentTime = Math.max(0, Math.min(au.duration, (e.clientX - r.left) / r.width * Math.min(au.duration, S.a?.duration || au.duration))); });
        const st = S, loop = () => { if (S !== st) return; const ph = S.dlg.querySelector('[data-eso-ph]'), span = S.a?.duration || au?.duration || 0; if (ph && au && span) ph.style.left = Math.min(100, au.currentTime / span * 100) + '%'; S.raf = requestAnimationFrame(loop); };
        loop();
        if (au && P.filter && P.filter !== 'all') au.addEventListener('play', () => setFilter(P.filter), {once: true});
    }
    function setFilter(k) {
        const au = S.dlg.querySelector('[data-eso-audio]'); if (!au) return; setPref({filter: k});
        try {
            if (!S.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; S.ctx = new AC(); S.srcNode = S.ctx.createMediaElementSource(au); S.filter = S.ctx.createBiquadFilter(); S.srcNode.connect(S.filter); S.filter.connect(S.ctx.destination); }
            if (k === 'low') { S.filter.type = 'lowpass'; S.filter.frequency.value = 250; } else if (k === 'high') { S.filter.type = 'highpass'; S.filter.frequency.value = 4000; } else { S.filter.type = 'allpass'; S.filter.frequency.value = 1000; }
            S.ctx.resume?.();
        } catch (e) { toast(e.message, 'error'); }
    }
    const certBadge = k => `<span class="eso-cert eso-cert-${esc(CERT[k]?.[1] || 'yellow')}">${esc(T(CERT[k]?.[0] || k))}</span>`;
    function paintClues() {
        const ul = S.dlg.querySelector('[data-eso-clues]'), cl = S.inq.clues || [];
        ul.innerHTML = cl.length ? cl.map(c => `<li><b>${c.num}.</b> ${esc(c.text)} ${certBadge(c.certainty)}${c.date_from ? ` <small>${esc(String(c.date_from))}${c.date_to && c.date_to !== c.date_from ? '–' + esc(String(c.date_to)) : ''}</small>` : ''}${c.url ? ` <a class="ep9-src" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}${S.ro ? '' : ` <button type="button" class="icon-button small" data-eso-del="${c.id}" aria-label="${esc(T('Supprimer l’indice'))}">×</button>`}</li>`).join('') : `<li class="muted">${esc(T('Pas encore d’indice.'))}</li>`;
    }
    function paintLinks() {
        const ul = S.dlg.querySelector('[data-eso-links]'), L = S.inq.links || [];
        ul.innerHTML = L.length ? L.map(l => `<li>${l.kind === 'person' ? '👤' : '•'} ${esc(l.label)}${S.ro ? '' : ` <button type="button" class="icon-button small" data-eso-unlink="${l.id}" aria-label="${esc(T('Retirer'))}">×</button>`}</li>`).join('') : `<li class="muted">${esc(T('Rien de relié pour l’instant.'))}</li>`;
    }
    async function reload() { if (!S) return; const st = S; try { const d = await get('get', {id: st.inq.id}); if (S !== st) return; S.inq = d.inquiry; paintClues(); paintLinks(); } catch (e) { toast(e.message, 'error'); } }
    async function addClue(o) {
        if (S.ro) return null; const it = audioItem();
        try { const st = S, r = await post('clue_save', {inquiry_id: S.inq.id, certainty: 'supposed', source: 'moi', images: it ? {[it.id]: 'yes'} : {}, ...o}); if (S === st) { S.inq.clues = [...(S.inq.clues || []), r.clue]; paintClues(); }
            undoToast(T('Indice {n} ajouté', {n: r.clue.num}), {undo: async () => { await post('clue_delete', {id: r.clue.id}); await reload(); }}); return r.clue; }
        catch (e) { toast(e.message, 'error'); return null; }
    }
    async function onClick(e) {
        const f = e.target.closest('[data-eso-f]'); if (f) { UI().segPick?.(f); return setFilter(f.dataset.esoF); }
        if (e.target.closest('[data-eso-png]')) { const cv = S.dlg.querySelector('[data-eso-cv]'); cv.toBlob(b => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(b), download: `${String(S.inq.title || 'son').replace(/[^\w-]+/g, '-')}-spectrogramme.png`}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); return; }
        if (e.target.closest('[data-eso-again]')) return analyse();
        const k = e.target.closest('[data-eso-keep]'); if (k) { const x = (S.found || [])[Number(k.dataset.esoKeep)]; if (!x) return; k.disabled = true; await addClue(x.clue); return; }
        const sp = e.target.closest('[data-eso-sup-keep]'); if (sp) { const s = E().SUPPORTS.find(z => z.k === sp.dataset.esoSupKeep); if (!s) return; sp.disabled = true;
            await addClue({kind: 'support', text: T('Support possible : {n} ({a}–{b})', {n: T(s.n), a: s.from, b: s.to}), why: T('Mesures du son (bande passante, souffle, craquements, coupure)'), url: s.url, date_from: s.from, date_to: s.to, data: {support: s.k}}); return; }
        if (e.target.closest('[data-eso-addclue]')) { const i = S.dlg.querySelector('[data-eso-txt]'), t = i.value.trim(); if (!t) return toast(T('Écris d’abord l’indice.'), 'error'); if (await addClue({kind: 'autre', text: t})) i.value = ''; return; }
        const del = e.target.closest('[data-eso-del]'); if (del) { const c = (S.inq.clues || []).find(x => x.id === Number(del.dataset.esoDel)); if (!c) return;
            try { await post('clue_delete', {id: c.id}); await reload(); undoToast(T('Indice supprimé'), {undo: async () => { await post('clue_save', {inquiry_id: S.inq.id, kind: c.kind, text: c.text, certainty: c.certainty, why: c.why, url: c.url, source: c.source, date_from: c.date_from, date_to: c.date_to, data: c.data || {}}); await reload(); }}); } catch (err) { toast(err.message, 'error'); } return; }
        if (e.target.closest('[data-eso-link]')) { const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Relier à une personne')}); if (!it || !Number(it.id)) return;
            try { const r = await post('link_save', {inquiry_id: S.inq.id, kind: 'person', ref_id: Number(it.id)}); await reload(); undoToast(T('Enquête reliée'), {undo: async () => { await post('link_delete', {id: r.id}); await reload(); }}); } catch (err) { toast(err.message, 'error'); } return; }
        const u = e.target.closest('[data-eso-unlink]'); if (u) { try { const r = await post('link_delete', {id: Number(u.dataset.esoUnlink)}); await reload(); undoToast(T('Lien retiré'), {undo: async () => { await post('link_save', {inquiry_id: S.inq.id, kind: r.row.kind, ref_id: r.row.ref_id}); await reload(); }}); } catch (err) { toast(err.message, 'error'); } }
    }

    /* ═════════ l'analyse ═════════ */
    function paintSpec(sp) {
        const cv = S.dlg.querySelector('[data-eso-cv]'), H = Math.min(sp.bins, 256), W = sp.cols, g = cv.getContext('2d'); cv.width = W; cv.height = H;
        const img = g.createImageData(W, H); let mx = -200; for (let i = 0; i < sp.data.length; i++) if (sp.data[i] > mx) mx = sp.data[i];
        const lo = mx - 90, pal = v => { const t = Math.max(0, Math.min(1, (v - lo) / (mx - lo))); return [Math.round(255 * Math.min(1, t * 1.6)), Math.round(255 * Math.max(0, Math.min(1, t * 1.6 - 0.45))), Math.round(255 * (t < 0.35 ? t * 2 : Math.max(0, 1.6 - t * 2)))]; };
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const b0 = Math.floor((H - 1 - y) / H * sp.bins), b1 = Math.max(b0 + 1, Math.floor((H - y) / H * sp.bins)); let v = -200; for (let b = b0; b < b1; b++) v = Math.max(v, sp.data[x * sp.bins + b]); const [r, gg, bb] = pal(v), i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = bb; img.data[i + 3] = 255; }
        g.putImageData(img, 0, 0);
        g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '10px system-ui, sans-serif'; const ny = sp.sr / 2;
        [500, 1000, 2000, 5000, 10000, 15000, 20000].filter(f => f < ny).forEach(f => { const y = H - f / ny * H; g.fillRect(0, y, 6, 1); g.fillText(f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`, 8, y + 3); });
    }
    async function decode() {
        const it = audioItem(); if (!it) throw new Error(T('Le son de cette enquête est introuvable.'));
        const tooLong = () => new Error(T('Son trop long pour l’analyse sur l’ordinateur ({n} minutes au plus) : coupe-le d’abord.', {n: MAX_DECODE_SECONDS / 60}));
        const au = S?.dlg.querySelector('[data-eso-audio]');
        if (au && !(au.duration > 0)) await new Promise(r => { const t = setTimeout(r, 4000); au.addEventListener('loadedmetadata', () => { clearTimeout(t); r(); }, {once: true}); });
        if (au && Number.isFinite(au.duration) && au.duration > MAX_DECODE_SECONDS) throw tooLong();
        const resp = await fetch(mediaUrl(it.media.filename)); if (!resp.ok) throw new Error(T('Le son de cette enquête est introuvable.'));
        if (Number(resp.headers.get('content-length')) > MAX_BYTES) throw tooLong();
        const buf = await resp.arrayBuffer(); if (buf.byteLength > MAX_BYTES) throw tooLong();
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error(T('Ce navigateur ne sait pas lire le son.'));
        const ac = new AC(); try { const ab = await ac.decodeAudioData(buf).catch(() => { throw new Error(T('Ce fichier n’a pas de son lisible.')); }); const n = Math.min(ab.length, Math.round(ab.sampleRate * MAX_SECONDS)), ch = []; for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) ch.push(ab.getChannelData(c).slice(0, n)); return {ch, sr: ab.sampleRate, cut: ab.length > n, total: ab.duration}; } finally { try { ac.close(); } catch (_) {} }
    }
    /** les constats (texte et indice prêt à garder) d'après les mesures */
    function findings(a, cut) {
        const F = [], add = (text, clue) => F.push({text, clue: {kind: 'support', why: T('Mesure faite sur le son, sur l’ordinateur'), ...clue, text: clue.text || text}});
        add(T('Durée : {d}{more} · {c}', {d: mmss(a.duration), more: cut ? ' ' + T('(les 15 premières minutes analysées)') : '', c: a.channels > 1 ? (a.stereoCorr > 0.98 ? T('stéréo, mais les deux voies sont pareilles (un enregistrement mono)') : T('stéréo')) : T('mono')}), {kind: 'autre'});
        add(T('Les sons montent jusqu’à environ {f} (plus c’est bas, plus le support est ancien ou modeste).', {f: kHz(a.bandwidth)}), {text: T('Bande passante : jusqu’à {f}', {f: kHz(a.bandwidth)})});
        if (a.lowCut >= 250) add(T('Presque rien sous {f} : son de téléphone, de répondeur ou de petit haut-parleur.', {f: `${a.lowCut} Hz`}), {url: WK('Répondeur_téléphonique')});
        if (a.sharpCut) add(T('Coupure nette des aigus à {f} : trace typique d’un fichier compressé (MP3, AAC) ou d’un filtre.', {f: kHz(a.sharpCut)}), {url: WK('MPEG-1/2_Audio_Layer_III'), date_from: 1995});
        if (a.hum) add(a.hum.hz === 50 ? T('Ronflement à 50 Hz : appareil branché sur le secteur d’un pays à 50 Hz (France, Europe, Afrique, presque toute l’Asie).') : T('Ronflement à 60 Hz : appareil branché sur le secteur d’un pays à 60 Hz (Amérique du Nord, une partie de l’Amérique du Sud, Japon de l’Ouest…).'), {kind: 'lieu', url: UTILITY});
        if (a.hissDb > -12) add(T('Souffle dans les aigus pendant les passages calmes : bande magnétique ou cassette, souvent.'), {url: WK('Cassette_audio')});
        if (a.clicksPerMin > 20) add(T('{n} craquements par minute : disque (78 tours, microsillon) ou bande abîmée.', {n: a.clicksPerMin}), {url: WK('Disque_78_tours')});
        if (a.digitalSilence > 0.01) add(T('Des passages de silence parfait (zéro numérique) : enregistré ou monté sur un appareil numérique.'), {date_from: 1982, url: WK('Enregistrement_sonore_numérique')});
        if (a.clip > 0.0005) add(T('Son saturé par moments (crêtes écrêtées) : micro trop près ou niveau trop fort.'), {kind: 'autre'});
        F.push({text: T('Bruit de fond des passages calmes : {db} dB.', {db: Math.round(a.noiseDb)}), clue: null});
        return F;
    }
    async function analyse() {
        if (!S) return; const st = S, ul = S.dlg.querySelector('[data-eso-found]'), sup = S.dlg.querySelector('[data-eso-sup]');
        ul.innerHTML = `<li>${UI().spinner ? UI().spinner(T('Analyse…')) : esc(T('Analyse…'))}</li>`; await new Promise(r => setTimeout(r, 30));
        let dec; try { dec = await decode(); } catch (e) { if (S === st) ul.innerHTML = `<li>${esc(e.message)}</li>`; return; }
        if (S !== st) return;
        const a = E().analyseSound(dec.ch, dec.sr); S.a = a;
        const mono = dec.ch.length === 1 ? dec.ch[0] : new Float32Array(dec.ch[0].length); if (dec.ch.length > 1) dec.ch.forEach(c => { for (let i = 0; i < c.length; i++) mono[i] += c[i] / dec.ch.length; });
        paintSpec(E().spectrogram(mono, dec.sr, {size: 1024, cols: 800}));
        S.found = findings(a, dec.cut);
        ul.innerHTML = S.found.map((f, i) => `<li><span>${esc(f.text)}</span>${f.clue && !S.ro ? ` <button type="button" class="button small secondary" data-eso-keep="${i}">＋ ${esc(T('Indice'))}</button>` : ''}${f.clue?.url ? ` <a class="ep9-src" href="${esc(f.clue.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</li>`).join('');
        const best = E().guessSupports(a), why = {bw: T('bande passante'), cut: T('coupure nette'), low: T('graves coupés'), clicks: T('craquements'), hiss: T('souffle'), digital: T('silence numérique')};
        sup.innerHTML = `<ol class="eso-best">${best.map(s => `<li><b>${esc(T(s.n))}</b> — ${esc(s.from)}–${esc(s.to)}${s.why.length ? ` <small class="muted">(${esc(s.why.map(w => why[w]).join(', '))})</small>` : ''} <a class="ep9-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">↗ Wikipédia</a>${S.ro ? '' : ` <button type="button" class="button small secondary" data-eso-sup-keep="${esc(s.k)}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ol>
            <details><summary>${esc(T('Tous les supports et leurs années'))}</summary><table class="eso-tbl"><thead><tr><th>${esc(T('Support'))}</th><th>${esc(T('Années'))}</th><th>${esc(T('Aigus jusqu’à'))}</th><th></th></tr></thead><tbody>${E().SUPPORTS.map(s => `<tr><td>${esc(T(s.n))}</td><td>${s.from}–${s.to}</td><td>${s.bw ? `${kHz(s.bw[0])} – ${kHz(s.bw[1])}` : esc(T('coupure nette'))}</td><td><a class="ep9-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">↗</a></td></tr>`).join('')}</tbody></table></details>`;
        if (!S.ro) post('journal', {id: S.inq.id, what: T('🎙 Son analysé sur l’ordinateur'), result: best[0] ? T(best[0].n) : ''}).catch(() => {});
    }

    function ensureCss() {
        if (document.getElementById('eso-css')) return;
        const st = document.createElement('style'); st.id = 'eso-css'; st.textContent = `
.eso-dlg{width:min(1180px,100vw);max-width:100vw;max-height:100vh;padding:0;border:2px solid var(--ink,#111);border-radius:0;box-shadow:6px 6px 0 var(--blue,#055dff);background:var(--white,#fff);color:var(--ink,#111)}
.eso-head{display:flex;align-items:center;gap:10px;padding:12px;border-bottom:2px solid var(--ink,#111)}.eso-head h2{margin:2px 0 0;font-size:20px;overflow-wrap:anywhere}
.eso-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,320px);gap:16px;padding:12px;overflow:auto;max-height:calc(100vh - 90px)}
.eso-main,.eso-side{display:flex;flex-direction:column;gap:8px;min-width:0}.eso-main audio{width:100%}
.eso-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.eso-spec{position:relative;border:2px solid var(--ink,#111);background:#000;cursor:pointer}.eso-spec canvas{display:block;width:100%;height:220px;image-rendering:auto}
.eso-head-line{position:absolute;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 0 1px #055dff;pointer-events:none;left:0}
.eso-found,.eso-clues,.eso-links{margin:0;padding-left:18px}.eso-found li,.eso-clues li{margin:4px 0}
.eso-cert{font-size:11px;padding:1px 6px;border:1px solid var(--ink,#111)}.eso-cert-green{background:#c8f1cf;color:#111}.eso-cert-blue{background:#cfe0ff;color:#111}.eso-cert-yellow{background:#fff1b8;color:#111}.eso-cert-red{background:#ffd0d0;color:#111}
.eso-add{display:flex;flex-direction:column;gap:6px}.eso-add label,.eso-side textarea{display:flex;flex-direction:column;gap:4px;width:100%}
.eso-tbl{border-collapse:collapse;font-size:12px;width:100%}.eso-tbl th,.eso-tbl td{border:1px solid var(--line,#ccc);padding:2px 6px;text-align:left}
@media (max-width:760px){.eso-body{grid-template-columns:1fr}.eso-spec canvas{height:160px}}`;
        document.head.appendChild(st);
    }

    ext.enqueteSon = {open, newSound, uploadAudio, analyse: () => analyse(), get current() { return S; }, findings};
})();
