/* LCNDA — 🧩📜 Tableaux et Atelier de transcription (tableaux-plus) ; les images posées sur un tableau, légères à l'écran.
 *  a) Sur un tableau, des morceaux d'un acte transcrit (heritage-transcribe.js : le texte et ses zones sur l'image) :
 *     « ✂ Une ligne » = la bande de l'image d'une ligne transcrite, avec ou sans son texte dessous ;
 *     « 🖼 L'image complète + un extrait » = toute l'image, les lignes choisies surlignées (numérotées), le texte à côté.
 *     On choisit dans une fenêtre qui liste les lignes de l'acte (cases à cocher), « avec la transcription » oui / non.
 *     L'élément posé (type « txcrop », lib/boards.php) garde l'acte : double-clic ou 📜 → l'Atelier de transcription.
 *     Depuis l'Atelier : Fichier → « 🧩 Mettre des lignes dans un tableau… », clic droit sur une zone de l'image ou sur des
 *     lignes choisies dans le texte → la même fenêtre, puis « 📍 Mettre dans… → 🧩 Un tableau… » (heritage-connexions.js).
 *  b) c) Une grande image (photo de 20 Mo, scan de 6000 × 4000) : à l'écran, une copie réduite (2048 px au plus, jamais rognée,
 *     faite une fois : createImageBitmap) ; l'original reste pour l'export et l'ouverture en grand.
 * API : window.LCNDA_EXT.boardTx = {displayUrl, displayNow, imageInfo, linesOf, pickLines, cxFromAct, specOf, sizeOf, html, hydrate,
 *       drawTo, openAct, textOf, chooseAct}. Essai : tests/test-tableau-transcription.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? (many || one + 's') : one}`);
    const kioskOn = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const mediaUrl = f => (f ? `media/${encodeURIComponent(f)}` : '');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════════ c) l'image à l'écran : une copie réduite (et découpée pour une ligne), faite une fois ═════════ */
    const MAX = 2048, cache = new Map(), ready = new Map();
    const keyOf = (src, crop, max) => `${src}|${crop ? crop.map(v => Math.round(v)).join(',') : ''}|${max}`;
    /** {url, iw, ih} : url = l'original s'il est déjà léger, sinon une copie réduite (≤ max px), découpée si crop = [x, y, w, h] */
    function displayUrl(src, {crop = null, max = MAX} = {}) {
        if (!src) return Promise.resolve({url: '', iw: 0, ih: 0});
        const key = keyOf(src, crop, max);
        if (cache.has(key)) return cache.get(key);
        const p = (async () => {
            let blob = null;
            try { const r = await fetch(src); if (!r.ok) throw new Error(String(r.status)); blob = await r.blob(); } catch (_) { return {url: src, iw: 0, ih: 0, orig: true}; }
            if (/svg|gif/.test(blob.type) || typeof createImageBitmap !== 'function') { const d = await natural(src); return {url: src, ...d, orig: true}; } // un GIF animé, un SVG : tels quels
            let bmp = null;
            try { bmp = await createImageBitmap(blob); } catch (_) { const d = await natural(src); return {url: src, ...d, orig: true}; }
            const iw = bmp.width, ih = bmp.height;
            let [sx, sy, sw, sh] = crop || [0, 0, iw, ih];
            sx = clamp(sx, 0, iw - 1); sy = clamp(sy, 0, ih - 1); sw = clamp(sw, 1, iw - sx); sh = clamp(sh, 1, ih - sy);
            const k = Math.min(1, max / Math.max(sw, sh));
            if (!crop && k === 1 && blob.size <= 2.5e6) { bmp.close?.(); return {url: src, iw, ih, orig: true}; } // déjà léger : l'original
            const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h); bmp.close?.();
            const type = /png|webp/.test(blob.type) ? 'image/webp' : 'image/jpeg';
            const out = await new Promise(res => { try { c.toBlob(res, type, .9); } catch (_) { res(null); } });
            if (!out) return {url: src, iw, ih, orig: true};
            return {url: URL.createObjectURL(out), iw, ih, w, h, orig: false};
        })().then(r => { ready.set(key, r); return r; });
        cache.set(key, p);
        if (cache.size > 400) { const k0 = cache.keys().next().value; cache.delete(k0); ready.delete(k0); }
        return p;
    }
    const natural = src => new Promise(res => { const im = new Image(); im.onload = () => res({iw: im.naturalWidth, ih: im.naturalHeight}); im.onerror = () => res({iw: 0, ih: 0}); im.src = src; });
    /** la copie déjà prête (sinon null) : posée tout de suite, sans clignement */
    const displayNow = (src, {crop = null, max = MAX} = {}) => ready.get(keyOf(src, crop, max)) || null;
    /** la taille vraie d'une image (sa copie d'écran est faite au passage) */
    const imageInfo = src => displayUrl(src).then(r => ({iw: r.iw, ih: r.ih}));

    /* ═════════ a) les lignes d'un acte et leurs zones sur l'image ═════════ */
    const PAGE_MARK = /^—[ \t]*[\p{L}.]+[ \t]+\d+[^\n—]*—[ \t]*$/u;
    /** [{n, s, e, text, zones: [{x, y, w, h, p}]}] : les lignes non vides du texte (sans les repères « — page 2 — ») */
    function linesOf(act) {
        const body = String(act?.body ?? ''), all = (act?.data?.zones || act?.zones || []).filter(z => z && z.e > z.s && z.w > 0 && z.h > 0 && z.kind !== 'skip');
        const out = []; let pos = 0, n = 0;
        for (const raw of body.split('\n')) {
            const s0 = pos; pos += raw.length + 1; const t = raw.trim(); if (!t || PAGE_MARK.test(raw)) continue;
            const s = s0 + raw.length - raw.trimStart().length, e = s + t.length; n++;
            // la zone de cette ligne : celle dont le passage tombe pour moitié au moins dans la ligne (une zone de paragraphe compte aussi)
            const zones = all.filter(z => { const o = Math.min(z.e, e) - Math.max(z.s, s); return o > 0 && o >= Math.min(z.e - z.s, e - s) * .5; })
                .map(z => ({x: +z.x, y: +z.y, w: +z.w, h: +z.h, p: Number(z.p) || 0}));
            out.push({n, s, e, text: t, zones});
        }
        return out;
    }
    const union = rs => { const x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y)), x1 = Math.max(...rs.map(r => r.x + r.w)), y1 = Math.max(...rs.map(r => r.y + r.h)); return {x: x0, y: y0, w: x1 - x0, h: y1 - y0}; };
    const r1 = v => Math.round(v * 10) / 10;

    /** la fenêtre : les lignes de l'acte à cocher, « ✂ Une ligne » ou « 🖼 L'image complète + un extrait », « avec la transcription » */
    function pickLines(act, {pre = [], mode = 'line', showText = true, okLabel = '', eyebrow = 'TABLEAU'} = {}) {
        const lines = linesOf(act);
        if (!lines.length) { toast(i18n('Cet acte n’a pas encore de texte : transcris-le d’abord dans l’Atelier.'), 'error'); return Promise.resolve(null); }
        const preSet = new Set(pre.map(Number)), meta = [act.date_text, act.place].filter(Boolean).join(' · ');
        return new Promise(res => {
            let result = null;
            const dlg = ext.openDialog({eyebrow, title: i18n('📜 Des lignes de l’acte sur un tableau'), submitLabel: okLabel || i18n('Poser sur le tableau'), wide: true,
                body: `<div class="h-btx">
                    <p class="h-btx-act">📜 <b data-i18n-off>${esc(act.title || i18n('Transcription'))}</b>${meta ? ` <small class="muted" data-i18n-off>${esc(meta)}</small>` : ''}</p>
                    <fieldset class="h-btx-modes"><legend>${esc(i18n('Ce qu’on pose'))}</legend>
                        <label class="h-btx-mode"><input type="radio" name="btx_mode" value="line" ${mode !== 'excerpt' ? 'checked' : ''}><span><b>✂ ${esc(i18n('Une ligne'))}</b><small>${esc(i18n('La bande de l’image de chaque ligne cochée'))}</small></span></label>
                        <label class="h-btx-mode"><input type="radio" name="btx_mode" value="excerpt" ${mode === 'excerpt' ? 'checked' : ''}><span><b>🖼 ${esc(i18n('L’image complète + un extrait'))}</b><small>${esc(i18n('Les lignes cochées surlignées sur l’image, leur texte à côté'))}</small></span></label></fieldset>
                    <label class="ui-toggle"><input type="checkbox" name="btx_text" ${showText ? 'checked' : ''}><i></i><span>${esc(i18n('avec la transcription'))}</span></label>
                    <div class="h-btx-tools"><button type="button" class="button small secondary" data-btx-all>${esc(i18n('Tout cocher'))}</button><button type="button" class="button small secondary" data-btx-none>${esc(i18n('Tout décocher'))}</button><small class="muted" data-btx-count aria-live="polite"></small></div>
                    <ol class="h-btx-lines">${lines.map(l => `<li><label class="checkbox-line${l.zones.length ? '' : ' is-nozone'}"><input type="checkbox" data-btx-line="${l.n}" ${preSet.has(l.n) ? 'checked' : ''}><span class="h-btx-n">${l.n}</span><span class="h-btx-t" data-i18n-off>${esc(l.text)}</span>${l.zones.length ? '' : `<small class="muted">${esc(i18n('sans zone sur l’image'))}</small>`}</label></li>`).join('')}</ol>
                    <p class="muted h-btx-hint"><small>${esc(i18n('Les zones viennent de l’Atelier (lecture automatique ou zones dessinées). Une ligne sans zone n’a pas de bande d’image : son texte va seulement dans l’extrait.'))}</small></p></div>`,
                onOpen: d => {
                    const count = () => { const n = d.querySelectorAll('[data-btx-line]:checked').length; d.querySelector('[data-btx-count]').textContent = n ? plural(n, i18n('ligne cochée'), i18n('lignes cochées')) : i18n('Aucune ligne cochée'); };
                    d.addEventListener('change', count); count();
                    d.querySelector('[data-btx-all]').addEventListener('click', () => { d.querySelectorAll('[data-btx-line]').forEach(c => { c.checked = true; }); count(); });
                    d.querySelector('[data-btx-none]').addEventListener('click', () => { d.querySelectorAll('[data-btx-line]').forEach(c => { c.checked = false; }); count(); });
                    d.addEventListener('close', () => setTimeout(() => res(result), 0));
                    setTimeout(() => (d.querySelector('[data-btx-line]:checked') || d.querySelector('[data-btx-line]'))?.scrollIntoView?.({block: 'nearest'}), 30);
                },
                onSubmit: f => {
                    const chosen = [...f.querySelectorAll('[data-btx-line]:checked')].map(c => lines.find(l => l.n === Number(c.dataset.btxLine))).filter(Boolean);
                    const m = f.querySelector('[name=btx_mode]:checked')?.value === 'excerpt' ? 'excerpt' : 'line';
                    if (!chosen.length) return UI().fail ? UI().fail(f.querySelector('[data-btx-line]'), i18n('Coche au moins une ligne.')) : false;
                    if (m === 'line' && !chosen.some(l => l.zones.length)) return UI().fail ? UI().fail(f.querySelector('[data-btx-line]:checked'), i18n('Ces lignes n’ont pas de zone sur l’image : choisis « L’image complète + un extrait », ou relie d’abord les lignes à l’image dans l’Atelier.')) : false;
                    result = {mode: m, showText: !!f.querySelector('[name=btx_text]')?.checked, lines: chosen};
                    return true;
                }});
            if (!dlg) res(null);
        });
    }
    /** les fichiers des pages (un acte en plusieurs images : zone.p = le média de la page) */
    async function pageFiles(act, ids) {
        const out = {[Number(act.media_id)]: act.filename || ''}, todo = ids.filter(id => id && !out[id]);
        if (todo.length) { try { Object.entries((await api('media_brief', {ids: todo.join(',')})).media || {}).forEach(([k, m]) => { out[Number(k)] = m.filename || ''; }); } catch (_) {} }
        return out;
    }
    /** ce qui a été choisi → des choses à poser (sorte « actline », pour 📍 Mettre dans… et le tableau) */
    async function cxFromAct(act, choice) {
        const pageOf = l => Number(l.zones[0]?.p) || Number(act.media_id), title = act.title || i18n('Transcription');
        const files = await pageFiles(act, [...new Set(choice.lines.map(pageOf))]);
        const sizes = {}; for (const [k, f] of Object.entries(files)) sizes[k] = f ? await imageInfo(mediaUrl(f)) : {iw: 0, ih: 0};
        const origin = {kind: 'act', id: Number(act.id), label: i18n('Acte « {t} »', {t: title})};
        const base = (mid, extra) => ({kind: 'actline', ref_id: Number(act.id), title, origin, data: {media_id: mid, iw: sizes[mid]?.iw || 0, ih: sizes[mid]?.ih || 0, showText: !!choice.showText, ...extra}});
        const out = [];
        if (choice.mode === 'line') {
            choice.lines.filter(l => l.zones.length).forEach(l => {
                const mid = pageOf(l), zs = l.zones.filter(z => (z.p || Number(act.media_id)) === mid), u = union(zs), {iw = 0, ih = 0} = sizes[mid] || {}, pad = Math.round(Math.max(4, u.h * .12));
                const x0 = Math.max(0, u.x - pad), y0 = Math.max(0, u.y - pad), x1 = iw ? Math.min(iw, u.x + u.w + pad) : u.x + u.w + pad, y1 = ih ? Math.min(ih, u.y + u.h + pad) : u.y + u.h + pad;
                out.push({...base(mid, {tx: 'line', crop: [x0, y0, x1 - x0, y1 - y0].map(r1), txl: [{n: l.n, t: l.text, z: zs.map(z => [z.x, z.y, z.w, z.h].map(r1))}]}), value: l.text});
            });
        } else {
            const byPage = new Map(); choice.lines.forEach(l => { const mid = l.zones.length ? pageOf(l) : (byPage.keys().next().value || Number(act.media_id)); if (!byPage.has(mid)) byPage.set(mid, []); byPage.get(mid).push(l); });
            for (const [mid, ls] of byPage) out.push({...base(mid, {tx: 'excerpt', txl: ls.map(l => ({n: l.n, t: l.text, z: l.zones.filter(z => (z.p || Number(act.media_id)) === mid).map(z => [z.x, z.y, z.w, z.h].map(r1))}))}), value: ls.map(l => l.text).join('\n')});
        }
        return out;
    }

    /* ═════════ l'élément « txcrop » sur le tableau ═════════ */
    const FS = 15;
    const textOf = it => (it.txl || []).map(l => l.t).join('\n');
    /** la taille posée : la bande à 600 px de large (son texte dessous), ou l'image à côté de l'extrait */
    function sizeOf(it) {
        const fs = it.fs || FS, show = !!it.showText, rows = (txt, w) => String(txt || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length * fs * .52 / Math.max(80, w))), 0);
        if (it.tx === 'excerpt') {
            const iw = it.iw || 1000, ih = it.ih || 1400, pw = iw >= ih ? 520 : 380, ph = Math.round(pw * ih / iw), tw = show ? 320 : 0;
            const th = show ? Math.round(rows((it.txl || []).map(l => `${l.n}  ${l.t}`).join('\n'), tw - 24) * fs * 1.45 + 56) : 0;
            return {w: pw + tw, h: Math.max(ph, Math.min(th, 900))};
        }
        const c = it.crop || [0, 0, 1000, 60], W = 600, ph = clamp(Math.round(W * c[3] / Math.max(1, c[2])), 18, 480);
        return {w: W, h: ph + (show ? Math.round(rows(textOf(it), W - 20) * fs * 1.4 + 16) : 0)};
    }
    /** une chose « actline » (📍 Mettre dans…, le panier) → l'élément à poser, taille comprise */
    function specOf(cx) {
        const d = cx.data || {}, it = {type: 'txcrop', tx: d.tx === 'excerpt' ? 'excerpt' : 'line', act_id: Number(cx.ref_id) || 0, media_id: Number(d.media_id) || 0, iw: Number(d.iw) || 0, ih: Number(d.ih) || 0,
            ...(Array.isArray(d.crop) && d.crop.length === 4 ? {crop: d.crop.map(Number)} : {}), txl: (Array.isArray(d.txl) ? d.txl : []).slice(0, 120).map(l => ({n: Number(l.n) || 0, t: String(l.t || '').slice(0, 2000), z: (Array.isArray(l.z) ? l.z : []).slice(0, 12).map(r => (Array.isArray(r) ? r : []).slice(0, 4).map(Number))})),
            showText: d.showText !== false, title: String(cx.title || '').slice(0, 300), fs: FS};
        return {...it, ...sizeOf(it)};
    }
    const fileOf = (it, media) => media?.[it.media_id]?.filename || '';
    const cropOf = it => (Array.isArray(it.crop) && it.crop.length === 4 ? it.crop : null);
    function html(it, media) {
        const f = fileOf(it, media), show = !!it.showText, many = (it.txl || []).length > 1, fs = it.fs || FS;
        if (!f) return `<div class="h-bi-card">${esc(i18n('Image de l’acte introuvable'))}</div>`;
        const go = `<button type="button" class="h-bi-txgo" data-bd-openlink title="${esc(i18n('Ouvrir dans l’Atelier de transcription'))}" aria-label="${esc(i18n('Ouvrir dans l’Atelier de transcription'))}">📜</button>`;
        const src = it.title ? `<small class="h-bi-txfrom" data-i18n-off>📜 ${esc(it.title)}</small>` : '';
        if (it.tx === 'excerpt') {
            const iw = it.iw || 1000, ih = it.ih || 1400, sw = Math.max(2, Math.min(iw, ih) / 300), fsz = Math.max(14, ih / 45), now = displayNow(mediaUrl(f));
            const marks = (it.txl || []).flatMap(l => (l.z || []).map((r, k) => `<rect x="${+r[0]}" y="${+r[1]}" width="${+r[2]}" height="${+r[3]}" stroke-width="${sw}"/>${many && !k ? `<g class="h-bi-txnum"><circle cx="${+r[0] - fsz * .7}" cy="${+r[1] + +r[3] / 2}" r="${fsz * .62}"/><text x="${+r[0] - fsz * .7}" y="${+r[1] + +r[3] / 2}" font-size="${fsz * .8}">${Number(l.n)}</text></g>` : ''}`)).join('');
            return `<div class="h-bi-tx is-excerpt${show ? ' has-text' : ''}"><div class="h-bi-txpic"><svg viewBox="0 0 ${iw} ${ih}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><image data-bd-txsrc width="${iw}" height="${ih}" href="${esc(now?.url || '')}"/><g class="h-bi-txmarks">${marks}</g></svg></div>${show ? `<div class="h-bi-txtext" style="font-size:${fs}px"><ol>${(it.txl || []).map(l => `<li><b class="h-bi-txn">${Number(l.n)}</b><span data-i18n-off>${esc(l.t)}</span></li>`).join('')}</ol>${src}</div>` : ''}${go}</div>`;
        }
        const c = cropOf(it) || [0, 0, it.iw || 1, it.ih || 1], now = displayNow(mediaUrl(f), {crop: c});
        return `<div class="h-bi-tx is-line${show ? ' has-text' : ''}"><div class="h-bi-txpic"><img data-bd-txsrc alt="" draggable="false" decoding="async"${now ? ` src="${esc(now.url)}"` : ''}></div>${show ? `<div class="h-bi-txtext" style="font-size:${fs}px" data-i18n-off>${esc(textOf(it))}</div>` : ''}${go}</div>`;
    }
    /** l'image d'écran posée quand elle est prête */
    function hydrate(el, it, media) {
        const f = fileOf(it, media), tgt = el.querySelector('[data-bd-txsrc]'); if (!f || !tgt) return;
        const crop = it.tx === 'excerpt' ? null : cropOf(it);
        displayUrl(mediaUrl(f), {crop}).then(r => { if (!tgt.isConnected || !r.url) return; if (tgt.tagName.toLowerCase() === 'image') tgt.setAttribute('href', r.url); else if (tgt.getAttribute('src') !== r.url) tgt.src = r.url; });
    }
    /** l'export (PNG, PDF, miniature) : l'image ORIGINALE (ou la copie d'écran pour une miniature), les zones, le texte */
    async function drawTo(x, it, media, loadImg, light = false) {
        const f = fileOf(it, media), src = mediaUrl(f), r0 = light && displayNow(src, {crop: it.tx === 'excerpt' ? null : cropOf(it)});
        const im = f ? await loadImg(r0?.url || src) : null, show = !!it.showText, fs = it.fs || FS;
        x.fillStyle = '#ffffff'; x.fillRect(it.x, it.y, it.w, it.h);
        const textBox = (tx, ty, tw, th, lines) => { x.save(); x.beginPath(); x.rect(tx, ty, tw, th); x.clip(); x.fillStyle = '#111'; x.font = `${fs}px sans-serif`; x.textBaseline = 'top'; let yy = ty + 6; lines.forEach(l => { const words = String(l).split(/\s+/); let cur = ''; words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (x.measureText(t2).width > tw - 12 && cur) { x.fillText(cur, tx + 6, yy); yy += fs * 1.35; cur = w; } else cur = t2; }); x.fillText(cur, tx + 6, yy); yy += fs * 1.45; }); x.restore(); };
        if (it.tx === 'excerpt') {
            const iw = it.iw || im?.naturalWidth || 1, ih = it.ih || im?.naturalHeight || 1, tw = show ? Math.min(320, it.w * .45) : 0, pw = it.w - tw, k = Math.min(pw / iw, it.h / ih), ox = it.x + (pw - iw * k) / 2, oy = it.y + (it.h - ih * k) / 2;
            if (im) { try { x.drawImage(im, ox, oy, iw * k, ih * k); } catch (_) {} }
            x.fillStyle = 'rgba(255,212,59,.35)'; x.strokeStyle = '#e67700'; x.lineWidth = 2;
            (it.txl || []).forEach(l => (l.z || []).forEach(r => { x.fillRect(ox + r[0] * k, oy + r[1] * k, r[2] * k, r[3] * k); x.strokeRect(ox + r[0] * k, oy + r[1] * k, r[2] * k, r[3] * k); }));
            if (show) textBox(it.x + pw, it.y, tw, it.h, (it.txl || []).map(l => `${(it.txl || []).length > 1 ? l.n + '. ' : ''}${l.t}`));
            return;
        }
        const c = cropOf(it) || [0, 0, im?.naturalWidth || 1, im?.naturalHeight || 1], ph = show ? Math.min(it.h, it.w * c[3] / c[2]) : it.h;
        if (im) { try { if (r0?.url && !r0.orig) x.drawImage(im, it.x, it.y, it.w, ph); else x.drawImage(im, c[0], c[1], c[2], c[3], it.x, it.y, it.w, ph); } catch (_) {} }
        if (show) textBox(it.x, it.y + ph, it.w, it.h - ph, [textOf(it)]);
    }
    /** 📜 l'acte dans l'Atelier de transcription */
    function openAct(it) {
        if (!it?.act_id) return;
        if (!ext.openActTranscriber) return toast(i18n('L’Atelier de transcription n’est pas chargé.'), 'error');
        return ext.openActTranscriber({id: Number(it.act_id), onSaved: () => {}, onClose: () => {}});
    }
    /** ＋ Ajouter → 📜 Une transcription : la liste des actes (recherche) */
    async function chooseAct(box, onPick) {
        let list = []; try { list = (await api('act_transcriptions')).items || []; } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
        list = list.filter(a => Number(a.media_id) && Number(a.chars) > 0);
        const q = box.querySelector('[data-btx-q]'), res = box.querySelector('[data-btx-res]'), fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const draw = () => { const v = fold(q.value.trim()), rows = list.filter(a => !v || fold([a.title, a.date_text, a.place].join(' ')).includes(v)).slice(0, 12);
            res.innerHTML = rows.map(a => `<button type="button" data-btx-act="${Number(a.id)}"><span data-i18n-off>📜 ${esc(a.title || i18n('Transcription'))}</span>${a.date_text || a.place ? ` <small class="muted" data-i18n-off>${esc([a.date_text, a.place].filter(Boolean).join(' · '))}</small>` : ''}</button>`).join('')
                || `<small class="empty-line"><span class="empty-line-ico" aria-hidden="true">📜</span><span class="empty-line-text">${esc(i18n(list.length ? 'Rien trouvé.' : 'Aucun acte transcrit pour l’instant (Atelier de transcription).'))}</span></small>`; };
        q.addEventListener('input', draw); draw();
        res.addEventListener('click', e => { const b = e.target.closest('[data-btx-act]'); if (b) onPick(Number(b.dataset.btxAct)); });
    }
    const loadAct = async id => api('act_transcription', {id});

    /* ═════════ dans l'Atelier de transcription : Fichier → 🧩, clic droit sur une zone ou sur des lignes choisies ═════════ */
    let curPlug = null;
    /** l'acte tel qu'il est enregistré (enregistré d'abord s'il a changé) */
    async function actOfPlug(plug) {
        if (plug.isDirty?.() || !plug.t?.id) { try { await plug.save?.(); } catch (_) {} }
        if (!plug.t?.id) { toast(i18n('Enregistre d’abord l’acte (il lui faut une image et un texte).'), 'error'); return null; }
        try { return await loadAct(plug.t.id); } catch (e) { toast(e.message, 'error'); return null; }
    }
    /** les lignes choisies dans le texte de l'Atelier → leurs numéros dans l'acte enregistré (par leur texte) */
    function preFromText(act, txt) {
        const want = new Set(String(txt || '').split('\n').map(s => s.trim()).filter(Boolean)); if (!want.size) return [];
        return linesOf(act).filter(l => want.has(l.text) || [...want].some(w => w.length > 3 && l.text.includes(w))).map(l => l.n);
    }
    async function fromAtelier(plug, {pre = null, zoneId = ''} = {}) {
        if (kioskOn()) return toast(i18n('Mode consultation : rien ne peut être ajouté au tableau.'));
        const sel = plug.area ? plug.area.value.slice(plug.area.selectionStart, plug.area.selectionEnd) : '';
        const act = await actOfPlug(plug); if (!act) return;
        let n0 = pre || preFromText(act, sel);
        if (zoneId) { const z = (act.data?.zones || []).find(q => q.id === zoneId); if (z) n0 = linesOf(act).filter(l => Math.min(z.e, l.e) - Math.max(z.s, l.s) > 0).map(l => l.n); }
        const choice = await pickLines(act, {pre: n0, eyebrow: 'TRANSCRIPTION', okLabel: i18n('Choisir le tableau…')}); if (!choice) return;
        const list = await cxFromAct(act, choice);
        if (!list.length) return toast(i18n('Rien à poser.'));
        if (ext.connexions?.putInto) return ext.connexions.putInto(list, {only: ['board']});
        const dt = (ext.dropTargets || []).find(t => t.id === 'board'); if (!dt) return toast(i18n('Les tableaux ne sont pas chargés.'), 'error');
        const ctx = dt.here?.() || await dt.choose?.(); if (!ctx) return;
        try { const r = await dt.receive(list, ctx); toast(r?.message || i18n('Posé sur le tableau.')); } catch (e) { toast(e.message, 'error'); }
    }
    const menuItem = plug => ({icon: '🧩', label: i18n('Mettre des lignes dans un tableau…'), run: () => fromAtelier(plug)});
    (ext.txMenus = ext.txMenus || []).push((menu, plug) => (menu === 'Fichier' && !kioskOn() && ext.openBoardById ? [menuItem(plug)] : []));
    (ext.txPlugins = ext.txPlugins || []).push(plug => {
        curPlug = plug;
        // clic droit sur des lignes choisies dans le texte : ⧉ Copier, ✂ Couper, puis 🧩 (Maj + clic droit : le menu du navigateur)
        plug.area?.addEventListener('contextmenu', e => {
            if (e.shiftKey || kioskOn()) return;
            const a = plug.area, txt = a.value.slice(a.selectionStart, a.selectionEnd); if (!txt.trim()) return;
            const pg = plug.toPageItems?.() || []; // 📑 « Mettre dans la page N » (un seul texte sur plusieurs pages)
            if (!ext.openBoardById && !pg.length) return;
            e.preventDefault(); const n = txt.split('\n').filter(s => s.trim()).length;
            UI().menuAt?.({x: e.clientX, y: e.clientY}, [{icon: '⧉', label: i18n('Copier'), run: () => { try { navigator.clipboard.writeText(txt); } catch (_) { document.execCommand('copy'); } }},
                {icon: '✂', label: i18n('Couper'), run: () => { a.focus(); document.execCommand('cut'); }},
                ...(pg.length ? ['-', ...pg] : []),
                ...(ext.openBoardById ? ['-', {icon: '🧩', label: n > 1 ? i18n('Mettre ces {n} lignes dans… un tableau', {n}) : i18n('Mettre cette ligne dans… un tableau'), run: () => fromAtelier(plug)}] : [])], {title: i18n('Le texte choisi')});
        });
    });
    // clic droit sur une zone de l'image de l'Atelier (le menu commun, app-actions.js : UI.ctxExtras)
    const ctxZone = e => {
        const r = e.target.closest?.('[data-tx-zone]'); if (!r || !curPlug?.dlg?.isConnected || !curPlug.dlg.contains(r) || kioskOn() || !ext.openBoardById) return [];
        return [{icon: '🧩', label: i18n('Mettre cette ligne dans… un tableau'), run: () => fromAtelier(curPlug, {zoneId: r.dataset.txZone})}];
    };
    ctxZone._boardTx = true;
    const addCtx = () => { const U = UI(); if (!U || (U.ctxExtras || []).some(f => f._boardTx)) return !!U; (U.ctxExtras = U.ctxExtras || []).push(ctxZone); return true; };
    if (!addCtx()) document.addEventListener('DOMContentLoaded', addCtx, {once: true});

    /* ═════════ l'allure (thème clair et sombre, téléphone) ═════════ */
    if (!document.getElementById('h-btx-css')) document.head.insertAdjacentHTML('beforeend', `<style id="h-btx-css">
        .h-bi-tx{position:relative;width:100%;height:100%;display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--ink,#111);border-radius:var(--r,6px);box-shadow:0 2px 8px rgba(0,0,0,.18);overflow:hidden}
        .h-bi-tx.is-excerpt{flex-direction:row}
        .h-bi-txpic{flex:1 1 auto;min-height:0;min-width:0;display:flex;align-items:center;justify-content:center;background:#f3f1ec}
        .h-bi-txpic img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}
        .h-bi-txpic svg{width:100%;height:100%;display:block;pointer-events:none}
        .h-bi-txmarks rect{fill:rgba(255,212,59,.32);stroke:#e67700}
        .h-bi-txnum circle{fill:#e67700}.h-bi-txnum text{fill:#fff;font-weight:700;text-anchor:middle;dominant-baseline:central;font-family:sans-serif}
        .h-bi-tx.is-line .h-bi-txtext{flex:0 0 auto;padding:6px 10px 8px;line-height:1.35;border-top:1px solid var(--line-color,#e3e3e3);white-space:pre-wrap;overflow:hidden}
        .h-bi-tx.is-excerpt .h-bi-txtext{flex:0 0 320px;max-width:45%;padding:10px 12px;border-left:1px solid var(--line-color,#e3e3e3);overflow:auto;line-height:1.45;display:flex;flex-direction:column;gap:8px}
        .h-bi-txtext ol{list-style:none;margin:0;padding:0;display:grid;gap:4px}.h-bi-txtext li{display:flex;gap:8px;align-items:baseline}
        .h-bi-txn{flex:0 0 auto;min-width:1.5em;height:1.5em;border-radius:999px;background:#e67700;color:#fff;font-size:.75em;display:inline-flex;align-items:center;justify-content:center}
        .h-bi-tx:not(.is-excerpt) .h-bi-txn,.h-bi-tx ol li:only-child .h-bi-txn{display:none}
        .h-bi-txfrom{color:var(--muted,#666);font-size:12px;margin-top:auto}
        .h-bi-txgo{position:absolute;top:4px;right:4px;border:1px solid var(--line-color,#ccc);background:var(--surface,#fff);border-radius:6px;font-size:13px;line-height:1;padding:3px 5px;cursor:pointer;opacity:.85}
        .h-bi-txgo:hover,.h-bi-txgo:focus-visible{opacity:1;outline:2px solid var(--blue,#0066cc)}
        .h-bi.is-moving{will-change:transform}
        .h-bi.is-type-media img.h-bi-img{object-fit:contain;background:transparent;box-shadow:none;filter:drop-shadow(0 2px 6px rgba(0,0,0,.18))}
        .h-btx{display:grid;gap:12px}.h-btx-act{margin:0}
        .h-btx-modes{border:0;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}.h-btx-modes legend{font-weight:700;margin-bottom:6px;padding:0}
        .h-btx-mode{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--line-color,#ccc);border-radius:8px;padding:10px;cursor:pointer}
        .h-btx-mode:has(input:checked){border-color:var(--blue,#0066cc);box-shadow:0 0 0 2px color-mix(in srgb,var(--blue,#0066cc) 25%,transparent)}
        .h-btx-mode span{display:grid;gap:2px}.h-btx-mode small{color:var(--muted,#666)}
        .h-btx-tools{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
        .h-btx-lines{list-style:none;margin:0;padding:0;max-height:min(46vh,420px);overflow:auto;border:1px solid var(--line-color,#ddd);border-radius:8px}
        .h-btx-lines li+li{border-top:1px solid var(--line-color,#eee)}
        .h-btx-lines label{display:flex!important;gap:8px;align-items:baseline;padding:6px 10px;cursor:pointer}
        .h-btx-lines label.is-nozone .h-btx-t{opacity:.7}
        .h-btx-n{flex:0 0 2.2em;text-align:right;color:var(--muted,#666);font-variant-numeric:tabular-nums}
        .h-btx-t{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
        .h-btx-res{display:grid;gap:4px;max-height:220px;overflow:auto}.h-btx-res button{text-align:left}
        :root[data-theme="dark"] .h-bi-tx{background:#1f2328;color:#e8e8e8}
        :root[data-theme="dark"] .h-bi-txpic{background:#2a2d31}
        :root[data-theme="dark"] .h-bi-txgo{background:#2a2d31;color:#eee}
        .h-bi.is-type-media img.h-bi-img:not([src]){background:#eee;filter:none}:root[data-theme="dark"] .h-bi.is-type-media img.h-bi-img:not([src]){background:#292929}
        @media (max-width:640px){.h-btx-modes{grid-template-columns:1fr}.h-btx-lines{max-height:40vh}.h-btx-tools{gap:4px}}
    </style>`);

    ext.boardTx = {displayUrl, displayNow, imageInfo, linesOf, pickLines, cxFromAct, specOf, sizeOf, html, hydrate, drawTo, openAct, textOf, chooseAct, loadAct, fromAtelier};
})();
