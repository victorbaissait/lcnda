/* LCNDA — 📰 « Fragments de journal » : une sorte d'enquête photo (maquette validée : maquette-enquete-photo-video.html partie 3 et
 * maquette-enquete-journal.html). Mêmes zooms que partout (heritage-enquete-photo-zooms.js) + trois onglets :
 *  - 📰 Fragments : un par morceau de papier, découpé par un polygone sur la photo. Pour chacun : le texte (tapé à la main, ou lu par le
 *    lecteur de texte déjà livré avec l'app — Tesseract, sur l'ordinateur — à relire), les couleurs principales (calculées ici), la sorte
 *    d'impression choisie avec son explication, l'aide pour compléter les mots coupés (liste locale de mots et de tournures).
 *  - 🧩 Recoller : une table où l'on glisse et tourne les fragments ; « 🧲 Bords qui vont ensemble » compare les couleurs le long des bords.
 *    Chaque fragment garde sa position d'origine sur le panneau (« ↺ Remettre à sa place »).
 *  - 🗓 Identifier et dater : les indices expliqués un par un (des pistes, pas des preuves), et des liens ↗ préparés vers Gallica, RetroNews
 *    et Europeana (recherche plein texte avec les mots trouvés et les années). L'app ne les ouvre jamais d'elle-même et ne lit rien en ligne.
 * Serveur : lib/enquete_photo_video.php (zv_frag_save · zv_frag_delete · zv_frag_restore). Tout avec « ↶ Annuler ». Mode consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, CORE = () => window.LCNDA_EPV_CORE, K = () => ext.epvKit, Z = () => ext.enquetePhotoZooms;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const isJournal = api => (api.inq?.kind || 'photo') === 'journal';
    const ST = new WeakMap();
    const stOf = api => { let s = ST.get(api.dlg); if (!s) { s = {sel: 0, draw: null, words: null, q: null, y1: null, y2: null, edges: null, tableSel: 0}; ST.set(api.dlg, s); } return s; };
    const data = api => Z().state(api).data;
    const frags = api => (data(api)?.fragments || []);
    const fLabel = f => `F${f.num}${f.label ? ' · ' + f.label : ''}`;

    function leftHost(api) {
        const main = api.dlg.querySelector('.ep-main'); if (!main) return null;
        let el = main.querySelector(':scope > .epj-left');
        if (!el) { el = document.createElement('section'); el.className = 'epj-left'; (main.querySelector('.epz-left') || main.querySelector('.ep-left'))?.after(el); }
        return el;
    }
    async function ready(api) { await Z().load(api); return Z().overview(api); }

    /* ─── écrire ─── */
    async function saveFrag(api, f, patch, msg) {
        const before = {}; Object.keys(patch).forEach(k => { before[k] = f[k]; });
        try {
            const cur = () => (data(api)?.fragments || []).find(x => x.id === f.id) || f; // les données ont pu être relues entre-temps
            const r = await api.post('zv_frag_save', {id: f.id, ...patch}); Object.assign(cur(), r.fragment); repaint(api);
            if (msg) undoToast(msg, {undo: async () => { const x = await api.post('zv_frag_save', {id: f.id, ...before}); Object.assign(cur(), x.fragment); repaint(api); }, redo: async () => { const x = await api.post('zv_frag_save', {id: f.id, ...patch}); Object.assign(cur(), x.fragment); repaint(api); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    async function addFrag(api, over, poly) {
        const s = stOf(api);
        try {
            const r = await api.post('zv_frag_save', {inquiry_id: api.inq.id, base_media_id: over.id, poly, text_source: ''});
            data(api).fragments.push(r.fragment); s.sel = r.fragment.id; api.render();
            undoToast(T('Fragment F{n} découpé', {n: r.fragment.num}), {undo: async () => { await api.post('zv_frag_delete', {id: r.fragment.id}); data(api).fragments = frags(api).filter(x => x.id !== r.fragment.id); s.sel = 0; api.render(); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    async function delFrag(api, f) {
        try {
            const r = await api.post('zv_frag_delete', {id: f.id}); data(api).fragments = frags(api).filter(x => x.id !== f.id); stOf(api).sel = 0; api.render();
            undoToast(T('Fragment F{n} supprimé', {n: f.num}), {undo: async () => { await api.post('zv_frag_restore', {row: r.row}); await Z().load(api, true); api.render(); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    let cur = {api: null, tab: ''};
    const repaint = api => { if (cur.tab === 'fragments') paintFragments(api); else if (cur.tab === 'recoller') paintTable(api); else if (cur.tab === 'identifier') paintIdentify(api); };

    /** le morceau découpé (transparent hors du polygone) → canvas */
    async function cutout(over, f, maxSide = 260) {
        const C = CORE(), img = await K().loadImg(K().mediaSrc(over)), bb = C.bbox(f.poly);
        const px = K().pixels(img, maxSide, bb), m = C.polyMask(f.poly.map(([x, y]) => [(x - bb.x) / (bb.w || 1), (y - bb.y) / (bb.h || 1)]), px.w, px.h);
        const c = document.createElement('canvas'); c.width = px.w; c.height = px.h; const d = new ImageData(new Uint8ClampedArray(px.data), px.w, px.h);
        for (let i = 0; i < m.length; i++) if (!m[i]) d.data[i * 4 + 3] = 0;
        c.getContext('2d').putImageData(d, 0, 0); return {canvas: c, px, bb};
    }
    const polyPts = (poly) => poly.map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`).join(' ');

    /* ═════════ 📰 Fragments ═════════ */
    async function paintFragments(api) {
        const over = await ready(api), host = api.dlg.querySelector('.ep-main > .epj-left'), pane = api.dlg.querySelector('[data-epj-pane]'); if (!host || !pane) return;
        const s = stOf(api), ro = api.ro || data(api)?.ro, list = frags(api).filter(f => !over || Number(f.base_media_id) === Number(over.id)), sel = list.find(f => f.id === s.sel) || null;
        if (!over) { host.innerHTML = `<p class="muted epz-hint">${esc(T('Ajoute une photo du panneau à l’enquête.'))}</p>`; pane.innerHTML = ''; return; }
        const drawing = s.draw ? `<polyline class="epj-draft" points="${polyPts(s.draw)}"/>${s.draw.map(([x, y]) => `<circle cx="${x * 1000}" cy="${y * 1000}" r="6"/>`).join('')}` : '';
        host.innerHTML = `<div class="epz-bar">${ro ? '' : `<button type="button" class="button small${s.draw ? ' is-on' : ''}" data-epj="cut" aria-pressed="${!!s.draw}">✂ ${esc(s.draw ? T('Terminer le fragment ({n} points)', {n: s.draw.length}) : T('Découper un fragment'))}</button>${s.draw ? `<button type="button" class="button small secondary" data-epj="cancel">${esc(T('Abandonner'))}</button>` : ''}`}
                <span class="muted">${esc(s.draw ? T('Clique autour du morceau de papier, point par point ; clique sur le premier point (ou « Terminer ») pour fermer.') : T('Un fragment par morceau de papier.'))}</span></div>
            <div class="epz-over epj-over${s.draw ? ' is-draw' : ''}" data-epj-box><img src="${esc(K().mediaSrc(over))}" alt="" draggable="false">
                <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" class="epj-svg">${list.map(f => `<polygon class="${f.id === s.sel ? 'is-sel' : ''}" data-epj-f="${f.id}" points="${polyPts(f.poly)}"/>`).join('')}${drawing}</svg>
                ${list.map(f => { const b = CORE().bbox(f.poly); return `<span class="epj-tag" style="left:${(b.x * 100).toFixed(2)}%;top:${(b.y * 100).toFixed(2)}%">F${f.num}</span>`; }).join('')}</div>`;
        const box = host.querySelector('[data-epj-box]'), rel = e => { const r = box.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
        const finish = async () => { const poly = s.draw; s.draw = null; if (poly && poly.length >= 3) await addFrag(api, over, poly); else paintFragments(api); };
        box.addEventListener('click', e => {
            if (s.draw) { const p = rel(e), f0 = s.draw[0], r = box.getBoundingClientRect(); if (s.draw.length >= 3 && Math.hypot((p[0] - f0[0]) * r.width, (p[1] - f0[1]) * r.height) < 12) return finish(); s.draw.push(p); paintFragments(api); return; }
            const g = e.target.closest('[data-epj-f]'); if (g) { s.sel = Number(g.dataset.epjF); paintFragments(api); }
        });
        host.querySelector('.epz-bar').addEventListener('click', e => { const b = e.target.closest('[data-epj]'); if (!b) return; if (b.dataset.epj === 'cut') { if (s.draw) finish(); else { s.draw = []; paintFragments(api); } } if (b.dataset.epj === 'cancel') { s.draw = null; paintFragments(api); } });
        // le panneau : la liste et le fragment choisi
        const PT = CORE().PRINT_TYPES, pt = sel ? CORE().printType(sel.print_type) : null;
        const comps = sel ? CORE().completions(sel.text) : [];
        pane.innerHTML = `<h3>📰 ${esc(T('Les fragments'))}</h3>
            <ol class="epz-list">${list.map(f => `<li><button type="button" class="${f.id === s.sel ? 'is-sel' : ''}" data-epj-open="${f.id}">${esc(fLabel(f))}</button><small class="muted">${esc([f.text ? `« ${String(f.text).split('\n')[0].slice(0, 30)}… »` : '', f.print_type ? T(CORE().printType(f.print_type)?.label || '') : '', (f.colors || []).slice(0, 3).map(c => T(c.name)).join(', ')].filter(Boolean).join(' · '))}</small></li>`).join('') || `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucun fragment : « ✂ Découper un fragment » sur la photo.'))}</li>`}</ol>
            ${sel ? `<section class="epj-detail" data-epj-detail="${sel.id}"><h4>${esc(fLabel(sel))}</h4><div class="epj-cut" data-epj-cut></div>
                ${ro ? '' : `<label>${esc(T('Nom'))}<input data-epj-label value="${esc(sel.label)}" maxlength="160" placeholder="${esc(T('image en couleurs, titre…'))}"></label>`}
                <label>${esc(T('Le texte du fragment'))}<textarea data-epj-text rows="3" ${ro ? 'readonly' : ''} placeholder="${esc(T('Tape ce que tu lis, ligne par ligne (les mots coupés tels quels : « TE DE H »)'))}">${esc(sel.text)}</textarea></label>
                <p class="ui-hint">${esc(sel.text_source === 'ocr' ? T('Lu par le lecteur de texte de l’app, sur l’ordinateur : à relire.') : T('Texte tapé à la main. « 🔤 Lire le texte » essaie le lecteur de texte de l’app (sur l’ordinateur ; la première fois, son moteur doit être chargé) : sinon, tape-le.'))}</p>
                <div class="epz-act">${ro ? '' : `<button type="button" class="button small secondary" data-epj="ocr">🔤 ${esc(T('Lire le texte'))}</button><button type="button" class="button small secondary" data-epj="colors">🎨 ${esc(T('Couleurs'))}</button>`}<button type="button" class="button small secondary" data-epj="words">✎ ${esc(T('Compléter les mots coupés'))}</button></div>
                <div class="epj-colors">${(sel.colors || []).map(c => `<span class="epj-sw"><i style="background:${esc(c.hex)}"></i>${esc(T(c.name))} ${Math.round(c.share * 100)} %</span>`).join('')}${sel.data?.dots != null ? `<span class="muted">· ${esc(T('points de trame : {p} %', {p: Math.round(sel.data.dots * 100)}))}</span>` : ''}</div>
                <label>${esc(T('Sorte d’impression'))}<select data-epj-print ${ro ? 'disabled' : ''}><option value="">${esc(T('— à choisir —'))}</option>${PT.map(p => `<option value="${p.k}"${sel.print_type === p.k ? ' selected' : ''}>${p.icon} ${esc(T(p.label))}</option>`).join('')}</select></label>
                ${pt ? `<p class="epj-why">${esc(T(pt.how))}${pt.from || pt.to ? ` <b>${esc(T('Repère : {a}–{b}', {a: String(pt.from || '…'), b: String(pt.to || '…')}))}</b>` : ''}</p>` : `<details class="epj-help"><summary>${esc(T('Comment reconnaître la sorte d’impression ?'))}</summary><ul>${PT.filter(p => p.how).map(p => `<li><b>${p.icon} ${esc(T(p.label))}</b> — ${esc(T(p.how))}</li>`).join('')}</ul></details>`}
                <div data-epj-words>${s.words === sel.id ? (comps.length ? comps.map((c, i) => `<p class="epj-comp"><span>${esc(c.pos === 'end' ? `${c.part}…` : `…${c.part}`)}</span> ${c.options.map(o => `<button type="button" class="epz-chip" data-epj-word="${i}" data-w="${esc(o)}">${esc(c.pos === 'end' ? o : o)}</button>`).join('')}</p>`).join('') : `<p class="muted">${esc(T('Pas de mot coupé reconnu dans la liste de l’app.'))}</p>`) : ''}
                    ${(sel.words || []).length ? `<p>${esc(T('Mots complétés :'))} ${(sel.words || []).map((w, i) => `<span class="epz-chip">${esc(w.part)} → <b>${esc(w.word)}</b>${ro ? '' : ` <button type="button" class="link-button" data-epj-unword="${i}" aria-label="${esc(T('Retirer'))}">×</button>`}</span>`).join('')}</p>` : ''}</div>
                ${ro ? '' : `<button type="button" class="button small secondary danger" data-epj="del">🗑 ${esc(T('Supprimer le fragment'))}</button>`}</section>` : ''}`;
        if (sel) cutout(over, sel).then(r => { const b = pane.querySelector('[data-epj-cut]'); if (b) { b.innerHTML = ''; b.appendChild(r.canvas); } }).catch(() => {});
        pane.onclick = async e => {
            const o = e.target.closest('[data-epj-open]'); if (o) { s.sel = Number(o.dataset.epjOpen); paintFragments(api); return; }
            if (!sel) return;
            const w = e.target.closest('[data-epj-word]'); if (w) { const c = comps[Number(w.dataset.epjWord)]; return saveFrag(api, sel, {words: [...(sel.words || []), {part: c.part, word: w.dataset.w, pos: c.pos, line: c.line}]}, T('Mot complété : {w}', {w: w.dataset.w})); }
            const u = e.target.closest('[data-epj-unword]'); if (u) { const ws = (sel.words || []).slice(); ws.splice(Number(u.dataset.epjUnword), 1); return saveFrag(api, sel, {words: ws}, T('Mot retiré')); }
            const b = e.target.closest('[data-epj]'); if (!b) return;
            if (b.dataset.epj === 'del') return delFrag(api, sel);
            if (b.dataset.epj === 'words') { s.words = s.words === sel.id ? null : sel.id; paintFragments(api); return; }
            if (b.dataset.epj === 'colors') {
                b.disabled = true;
                try { const img = await K().loadImg(K().mediaSrc(over)), bb = CORE().bbox(sel.poly), px = K().pixels(img, 360, bb);
                    const r = await K().run({op: 'colors', data: px.data, w: px.w, h: px.h, poly: sel.poly.map(([x, y]) => [(x - bb.x) / (bb.w || 1), (y - bb.y) / (bb.h || 1)])});
                    await saveFrag(api, sel, {colors: r.colors, data: {...(sel.data || {}), dots: Math.round(r.dots * 100) / 100}}, T('Couleurs du fragment F{n} relevées', {n: sel.num}));
                } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; }
            }
            if (b.dataset.epj === 'ocr') {
                if (!A().loadOcrEngine) return toast(T('Pas de lecteur de texte dans l’app : tape le texte à la main.'), 'error');
                b.disabled = true; b.textContent = `🔤 ${T('Lecture…')}`;
                try { const r = await cutout(over, sel, 1400), Tz = await A().loadOcrEngine(), out = await Tz.recognize(r.canvas.toDataURL('image/png'), 'fra'), txt = String(out?.data?.text || '').trim();
                    if (!txt) toast(T('Aucun texte lu : tape-le à la main.'), 'error');
                    else await saveFrag(api, sel, {text: sel.text ? `${sel.text}\n${txt}` : txt, text_source: 'ocr'}, T('Texte lu (à relire)'));
                } catch (err) { toast(T('Le lecteur de texte n’a pas pu démarrer ({err}) : tape le texte à la main.', {err: err.message || err}), 'error'); }
                finally { b.disabled = false; b.textContent = `🔤 ${T('Lire le texte')}`; }
            }
        };
        pane.querySelector('[data-epj-text]')?.addEventListener('change', e => sel && !ro && saveFrag(api, sel, {text: e.target.value, text_source: e.target.value.trim() ? (sel.text_source === 'ocr' ? 'ocr' : 'hand') : ''}, T('Texte du fragment F{n} gardé', {n: sel.num})));
        pane.querySelector('[data-epj-label]')?.addEventListener('change', e => sel && saveFrag(api, sel, {label: e.target.value.trim()}, T('Fragment F{n} renommé', {n: sel.num})));
        pane.querySelector('[data-epj-print]')?.addEventListener('change', e => sel && saveFrag(api, sel, {print_type: e.target.value}, T('Sorte d’impression du fragment F{n} : {p}', {n: sel.num, p: e.target.value ? T(CORE().printType(e.target.value)?.label || '') : T('à choisir')})));
    }

    /* ═════════ 🧩 Recoller ═════════ */
    const posOf = f => { const b = CORE().bbox(f.poly); return {x: f.table_x != null ? f.table_x : b.x, y: f.table_y != null ? f.table_y : b.y, r: Number(f.table_rot) || 0, w: b.w, h: b.h, b}; };
    async function paintTable(api) {
        const over = await ready(api), host = api.dlg.querySelector('.ep-main > .epj-left'), pane = api.dlg.querySelector('[data-epj-pane]'); if (!host || !pane) return;
        const s = stOf(api), ro = api.ro || data(api)?.ro, list = frags(api).filter(f => over && Number(f.base_media_id) === Number(over.id)), sel = list.find(f => f.id === s.tableSel) || null;
        const img = over ? await K().loadImg(K().mediaSrc(over)).catch(() => null) : null, ar = img ? img.naturalHeight / img.naturalWidth : 0.75;
        host.innerHTML = `<div class="epz-bar">${ro ? '' : `<button type="button" class="button small secondary" data-epj="rot-" ${sel ? '' : 'disabled'}>↺ ${esc(T('Tourner'))}</button><button type="button" class="button small secondary" data-epj="rot+" ${sel ? '' : 'disabled'}>↻ ${esc(T('Tourner'))}</button><button type="button" class="button small secondary" data-epj="home" ${sel ? '' : 'disabled'}>📍 ${esc(T('Remettre à sa place d’origine'))}</button>`}
                <button type="button" class="button small" data-epj="edges" ${list.length >= 2 ? '' : 'disabled'}>🧲 ${esc(T('Bords qui vont ensemble'))}</button></div>
            <div class="epj-table" data-epj-table style="aspect-ratio:${(1 / ar).toFixed(4)}">${list.map(f => { const p = posOf(f); return `<div class="epj-piece${f.id === s.tableSel ? ' is-sel' : ''}${s.edges?.some(m => m.a.id === f.id || m.b.id === f.id) ? ' is-hint' : ''}" data-epj-piece="${f.id}" style="left:${(p.x * 100).toFixed(3)}%;top:${(p.y * 100).toFixed(3)}%;width:${(p.w * 100).toFixed(3)}%;height:${(p.h * 100).toFixed(3)}%;transform:rotate(${p.r}deg)"><span>F${f.num}</span></div>`; }).join('')}</div>
            <p class="muted">${esc(T('Glisse les fragments sur la table, tourne-les ; chacun garde sa position d’origine sur le panneau.'))}</p>`;
        const table = host.querySelector('[data-epj-table]');
        for (const f of list) cutout(over, f, 220).then(r => { const el = table.querySelector(`[data-epj-piece="${f.id}"]`); if (el) el.prepend(r.canvas); }).catch(() => {});
        let drag = null;
        table.addEventListener('pointerdown', e => { const el = e.target.closest('[data-epj-piece]'); if (!el) return; const f = list.find(x => x.id === Number(el.dataset.epjPiece)); s.tableSel = f.id; table.querySelectorAll('.epj-piece').forEach(p => p.classList.toggle('is-sel', p === el)); host.querySelectorAll('[data-epj^="rot"], [data-epj="home"]').forEach(b => { b.disabled = false; });
            if (ro) return; const r = table.getBoundingClientRect(), p = posOf(f); drag = {f, el, x0: e.clientX, y0: e.clientY, p, W: r.width, H: r.height, moved: false}; table.setPointerCapture(e.pointerId); e.preventDefault(); paintTablePane(api, list, sel ? sel : f); });
        table.addEventListener('pointermove', e => { if (!drag) return; drag.moved = true; drag.nx = Math.max(-0.2, Math.min(1.1, drag.p.x + (e.clientX - drag.x0) / drag.W)); drag.ny = Math.max(-0.2, Math.min(1.1, drag.p.y + (e.clientY - drag.y0) / drag.H)); drag.el.style.left = `${drag.nx * 100}%`; drag.el.style.top = `${drag.ny * 100}%`; });
        table.addEventListener('pointerup', () => { const d = drag; drag = null; if (d?.moved) saveFrag(api, d.f, {table_x: Math.round(d.nx * 1e4) / 1e4, table_y: Math.round(d.ny * 1e4) / 1e4}, T('Fragment F{n} déplacé sur la table', {n: d.f.num})); });
        host.querySelector('.epz-bar').addEventListener('click', async e => {
            const b = e.target.closest('[data-epj]'); if (!b) return; const f = list.find(x => x.id === s.tableSel);
            if (b.dataset.epj === 'rot+' && f) return saveFrag(api, f, {table_rot: ((Number(f.table_rot) || 0) + 15) % 360}, T('Fragment F{n} tourné', {n: f.num}));
            if (b.dataset.epj === 'rot-' && f) return saveFrag(api, f, {table_rot: ((Number(f.table_rot) || 0) - 15 + 360) % 360}, T('Fragment F{n} tourné', {n: f.num}));
            if (b.dataset.epj === 'home' && f) return saveFrag(api, f, {table_x: null, table_y: null, table_rot: 0}, T('Fragment F{n} remis à sa place d’origine', {n: f.num}));
            if (b.dataset.epj === 'edges') {
                b.disabled = true;
                try { const im = await K().loadImg(K().mediaSrc(over)), px = K().pixels(im, 900);
                    s.edges = await K().run({op: 'edges', frags: list.map(x => ({id: x.id, data: px.data, w: px.w, h: px.h, poly: x.poly}))});
                } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; }
                paintTable(api);
            }
        });
        paintTablePane(api, list, sel);
    }
    function paintTablePane(api, list, sel) {
        const s = stOf(api), pane = api.dlg.querySelector('[data-epj-pane]'); if (!pane) return; const ro = api.ro || data(api)?.ro;
        const byId = id => list.find(f => f.id === id);
        pane.innerHTML = `<h3>🧩 ${esc(T('Recoller les morceaux'))}</h3><p class="muted">${esc(T('L’app compare les couleurs le long des bords : deux bords qui se ressemblent ont peut-être été déchirés l’un de l’autre. Ce n’est qu’une proposition.'))}</p>
            ${s.edges ? (s.edges.length ? `<ol class="epj-edges">${s.edges.map((m, i) => `<li><b>${esc(`F${byId(m.a.id)?.num ?? '?'}`)}</b> ${esc(T('bord {n}', {n: m.a.edge + 1}))} ↔ <b>${esc(`F${byId(m.b.id)?.num ?? '?'}`)}</b> ${esc(T('bord {n}', {n: m.b.edge + 1}))} · ${m.score} %${ro ? '' : ` <button type="button" class="link-button" data-epj-near="${i}">${esc(T('Rapprocher'))}</button>`}</li>`).join('')}</ol>` : `<p>${esc(T('Aucun bord ne se ressemble assez.'))}</p>`) : ''}
            ${sel ? `<p>${esc(T('Choisi : {f}', {f: fLabel(sel)}))} · ${esc(T('position d’origine sur le panneau : {x} %, {y} %', {x: Math.round(CORE().bbox(sel.poly).x * 100), y: Math.round(CORE().bbox(sel.poly).y * 100)}))}</p>` : ''}`;
        pane.onclick = e => {
            const n = e.target.closest('[data-epj-near]'); if (!n) return; const m = s.edges[Number(n.dataset.epjNear)], fa = byId(m.a.id), fb = byId(m.b.id); if (!fa || !fb) return;
            // B posé contre le bord de A : le milieu du bord de B sur le milieu du bord de A (sans tourner)
            const pa = posOf(fa), pb = posOf(fb), ea = [fa.poly[m.a.edge], fa.poly[(m.a.edge + 1) % fa.poly.length]], eb = [fb.poly[m.b.edge], fb.poly[(m.b.edge + 1) % fb.poly.length]];
            const ma = [(ea[0][0] + ea[1][0]) / 2 - pa.b.x + pa.x, (ea[0][1] + ea[1][1]) / 2 - pa.b.y + pa.y], mb = [(eb[0][0] + eb[1][0]) / 2 - pb.b.x, (eb[0][1] + eb[1][1]) / 2 - pb.b.y];
            saveFrag(api, fb, {table_x: Math.round((ma[0] - mb[0]) * 1e4) / 1e4, table_y: Math.round((ma[1] - mb[1]) * 1e4) / 1e4}, T('F{b} rapproché de F{a}', {a: fa.num, b: fb.num}));
        };
    }

    /* ═════════ 🗓 Identifier et dater ═════════ */
    async function paintIdentify(api) {
        await ready(api);
        const host = api.dlg.querySelector('.ep-main > .epj-left'), pane = api.dlg.querySelector('[data-epj-pane]'); if (!host || !pane) return;
        const s = stOf(api), ro = api.ro || data(api)?.ro, list = frags(api), C = CORE();
        const clues = C.dateClues(list), win = C.dateWindow(clues);
        if (!Array.isArray(s.q)) s.q = C.searchWords(list);
        if (s.y1 == null) s.y1 = win.from || ''; if (s.y2 == null) s.y2 = win.to || '';
        const links = C.searchLinks({words: s.q, from: s.y1, to: s.y2}), blocked = api.privacy?.blocked;
        const have = c => (api.clues || []).some(x => x.data?.journal === c.key);
        host.innerHTML = `<div class="epj-ident"><h3>🗓 ${esc(T('Identifier le journal et sa date'))}</h3>
            <ol class="epj-clues">${clues.map((c, i) => `<li><p><b>${esc(T(c.text))}</b> ${UI().badge ? UI().badge(T('piste, pas une preuve'), 'yellow') : ''}</p><p class="muted">${esc(T(c.why))}</p>
                ${c.from || c.to ? `<p>${esc(T('Repère : {a}–{b}', {a: String(c.from || '…'), b: String(c.to || '…')}))}</p>` : ''}${ro ? '' : (have(c) ? `<span class="muted">✓ ${esc(T('déjà dans les indices'))}</span>` : `<button type="button" class="button small secondary" data-epj-clue="${i}">＋ ${esc(T('En faire un indice (Supposé)'))}</button>`)}</li>`).join('')
                || `<li class="muted">${esc(T('Pas encore d’indice : choisis la sorte d’impression des fragments, relève leurs couleurs et leur texte.'))}</li>`}</ol>
            ${win.from || win.to ? `<p class="epj-win">${esc(win.conflict ? T('Les indices se contredisent : à revoir.') : T('Fenêtre proposée : {a}–{b} (à confirmer)', {a: String(win.from || '…'), b: String(win.to || '…')}))}</p>` : ''}</div>`;
        pane.innerHTML = `<h3>↗ ${esc(T('Chercher soi-même'))}</h3>
            <p class="muted">${esc(T('Des liens seulement : l’app ne les ouvre jamais d’elle-même et ne lit rien en ligne. Recherche plein texte avec les mots trouvés et les années.'))}</p>
            <label>${esc(T('Mots à chercher'))}<input data-epj-q value="${esc(s.q.join(' ; '))}" placeholder="${esc(T('moment d ; TE DE H'))}"></label>
            <div class="ep-2"><label>${esc(T('De (année)'))}<input data-epj-y1 inputmode="numeric" value="${esc(s.y1)}"></label><label>${esc(T('À (année)'))}<input data-epj-y2 inputmode="numeric" value="${esc(s.y2)}"></label></div>
            ${blocked ? `<p class="ui-hint">🔒 ${esc(api.privacy.message || T('Rien ne part sur Internet.'))}</p><p><code>${esc(links.query)}</code></p>` : `<p class="epj-links"><a class="button small secondary" data-epj-link="gallica" href="${esc(links.gallica)}" target="_blank" rel="noopener noreferrer">↗ Gallica</a>
            <a class="button small secondary" data-epj-link="retronews" href="${esc(links.retronews)}" target="_blank" rel="noopener noreferrer">↗ RetroNews</a>
            <a class="button small secondary" data-epj-link="europeana" href="${esc(links.europeana)}" target="_blank" rel="noopener noreferrer">↗ Europeana</a></p>`}`;
        const upd = () => { s.q = pane.querySelector('[data-epj-q]').value.split(/\s*;\s*/).map(x => x.trim()).filter(Boolean); s.y1 = pane.querySelector('[data-epj-y1]').value.trim(); s.y2 = pane.querySelector('[data-epj-y2]').value.trim(); paintIdentify(api); };
        pane.querySelectorAll('[data-epj-q], [data-epj-y1], [data-epj-y2]').forEach(i => i.addEventListener('change', upd));
        host.onclick = async e => {
            const b = e.target.closest('[data-epj-clue]'); if (!b) return; const c = clues[Number(b.dataset.epjClue)];
            await api.addClue({kind: 'date', text: T(c.text), why: T(c.why), certainty: 'supposed', source: 'donnees', date_from: c.from || null, date_to: c.to || null, data: {journal: c.key}});
            paintIdentify(api);
        };
    }

    /* ═════════ les onglets ═════════ */
    const tab = (key, label, paintFn) => ({key, wide: true, when: isJournal, label: api => (key === 'fragments' ? T('Fragments ({n})', {n: frags(api).length}) : T(label)),
        render: (api, pane) => { cur = {api, tab: key}; pane.innerHTML = `<div data-epj-pane>${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</div>`; leftHost(api); paintFn(api).catch(e => toast(e.message, 'error')); },
        leave: api => { if (cur.tab === key && cur.api?.dlg === api.dlg) cur = {api: null, tab: ''}; const el = api.dlg.querySelector('.ep-main > .epj-left'); if (el && !['fragments', 'recoller', 'identifier'].includes(api.dlg.dataset.epTab)) el.innerHTML = ''; }});
    (ext.enquetePhotoTabs = ext.enquetePhotoTabs || []).push(tab('fragments', 'Fragments', paintFragments), tab('recoller', 'Recoller', paintTable), tab('identifier', 'Identifier et dater', paintIdentify));
    ext.enquetePhotoJournal = {paintFragments, paintTable, paintIdentify, state: stOf};
})();
