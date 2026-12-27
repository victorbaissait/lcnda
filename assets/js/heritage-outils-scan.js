/* LCNDA — trois outils de 🛠️ Outils de modification, sur une image d'acte (les calculs : app-outils-scan-engine.js, LCNDA_SCAN) :
 *  📠 Scanner de documents : une photo d'acte prise de biais → les bords trouvés tout seuls (4 coins à régler à la main, loupe),
 *     remise à plat, courbure d'une double page de registre aplatie, les deux pages séparées, noir et blanc lisible (seuil adaptatif) ;
 *     plusieurs pages → un PDF (le fabricant de PDF du Dessin vectoriel, comme le Lot) ou des images, rangés dans les Médias (↶ Annuler).
 *  🔦 Révélateur d'acte : encre pâlie, verso qui transparaît (avec la photo du verso en miroir, sinon une estimation), séparer
 *     encre et taches, décorrélation des couleurs (façon DStretch), canaux, fausses couleurs, inversion, loupe comparée (l'original
 *     dans un rond) ; « 💾 Enregistrer comme nouvelle version » (l'original reste dans les versions) et « 📜 Envoyer vers l'Atelier ».
 *  📏 Mesurer sur une image : étalonner avec une longueur connue (règle, feuille, porte…), longueurs, lignes brisées, surfaces, angles,
 *     en mètres et en mesures anciennes (celles du Convertisseur d'autrefois : toise, pied, aune, arpent… selon la région) ;
 *     image annotée et tableau des mesures exportables.
 * Projets enregistrés (lib/outils_scan.php) : Listes → 🛠️ Outils de modification, un onglet par outil (ouvrir, renommer, supprimer ↶).
 * « 📤 Envoyer vers… » : les trois outils reçoivent une image (et le Scanner plusieurs) — destinations dans heritage-envoyer.js.
 * Réglages du navigateur : genealogie-outils-scan (rendu du scanner, loupe, unités de la mesure).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const P = () => window.LCNDA_PICKER || window.LCNDA_APP;
    const E = () => window.LCNDA_SCAN;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const nf = (n, d = 2) => Number(n || 0).toLocaleString(window.LCNDA_I18N?.lang || 'fr', {maximumFractionDigits: d});
    const mediaUrl = m => `media/${encodeURIComponent(m.filename)}`;
    const PREF_KEY = 'genealogie-outils-scan';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { const p = prefs(); p[k] = {...(p[k] || {}), ...v}; try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) {} };
    const tick = () => new Promise(r => setTimeout(r, 0));

    /* ═════════ Images ═════════ */
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = src; });
    const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    /** l'image d'un média en ImageData, le plus grand côté ramené à max */
    function dataOf(im, max) {
        const k = Math.min(1, max / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height)), w = Math.max(1, Math.round((im.naturalWidth || im.width) * k)), h = Math.max(1, Math.round((im.naturalHeight || im.height) * k));
        const c = canvasOf(w, h), g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
        return g.getImageData(0, 0, w, h);
    }
    const toCanvas = d => { const c = canvasOf(d.width, d.height); c.getContext('2d').putImageData(d instanceof ImageData ? d : new ImageData(d.data, d.width, d.height), 0, 0); return c; };
    const blobOf = (c, type = 'image/jpeg', q = 0.92) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error(T('Image impossible à fabriquer.')))), type, q));
    const thumbOf = c => { if (!c) return ''; const k = Math.min(1, 220 / Math.max(c.width, c.height)), t = canvasOf(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', 0.78); };
    /** pages côte à côte (avec un petit écart), pour l'aperçu */
    function sideBySide(list) {
        if (list.length === 1) return list[0];
        const gap = 16, h = Math.max(...list.map(c => c.height)), w = list.reduce((s, c) => s + c.width, 0) + gap * (list.length - 1), o = canvasOf(w, h), g = o.getContext('2d');
        let x = 0; list.forEach(c => { g.drawImage(c, x, 0); x += c.width + gap; }); return o;
    }
    const cache = new Map(); // média → {im, prev (ImageData ≤ 1400)}
    async function mediaImage(m) {
        const k = `${m.id}:${m.filename}`; if (!cache.has(k)) cache.set(k, loadImg(mediaUrl(m)).then(im => ({im, prev: dataOf(im, 1400)})));
        try { return await cache.get(k); } catch (e) { cache.delete(k); throw e; }
    }
    const cleanMedia = m => (m && Number(m.id) > 0 && m.filename ? {id: Number(m.id), filename: String(m.filename), title: String(m.title || '')} : null);
    const pickImages = (multiple, title, intro) => P().openMediaPicker?.({types: ['image'], multiple, eyebrow: T('OUTILS DE MODIFICATION'), title, intro, okLabel: multiple ? T('Ajouter') : T('Utiliser cette image')});

    /** des fichiers rangés dans les Médias (nouveaux médias, comme le Lot) ; « ↶ Annuler » les retire → [{id, filename, title}] */
    async function storeNew(files, what) {
        const tok = (await post('lot_begin', {count: files.length, name: what.slice(0, 80)})).result.token, out = [];
        for (const f of files) {
            const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('token', tok); fd.append('mode', 'new'); fd.append('media_id', '0'); fd.append('name', f.name); fd.append('title', f.title || ''); fd.append('file', f.blob, f.name);
            const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}}), j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) throw new Error(j.error || `Erreur ${r.status}`);
            out.push({id: Number(j.result.media_id), filename: j.result.filename, title: j.result.title || f.title || ''});
        }
        A().refreshMediaViews?.();
        const msg = out.length > 1 ? T('{n} fichiers rangés dans les médias', {n: out.length}) : T('« {name} » rangé dans les médias', {name: out[0]?.title || files[0].name});
        if (A().undoToast) A().undoToast(msg, {undo: async () => { await post('lot_undo', {token: tok}); A().refreshMediaViews?.(); }}); else toast(msg);
        return out;
    }
    /** une page de PDF (A4, l'image centrée, marge de 8 mm), comme « Assembler en un PDF » du Lot */
    async function pdfPage(c) {
        const land = c.width > c.height, W = land ? 1754 : 1240, H = land ? 1240 : 1754, m = Math.round(8 / 25.4 * 150), pg = canvasOf(W, H), g = pg.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const k = Math.min((W - 2 * m) / c.width, (H - 2 * m) / c.height), w = c.width * k, h = c.height * k; g.imageSmoothingQuality = 'high'; g.drawImage(c, (W - w) / 2, (H - h) / 2, w, h);
        return {jpeg: new Uint8Array(await (await blobOf(pg, 'image/jpeg', 0.88)).arrayBuffer()), w: W, h: H, pw: land ? 841.89 : 595.28, ph: land ? 595.28 : 841.89};
    }
    const saveBlob = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
    const slug = s => String(s || 'document').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'document';

    /* ═════════ Le style (bordures nettes, coins carrés, ombre bleue décalée ; sombre ; 390 px) ═════════ */
    function ensureCss() {
        if (document.getElementById('h-osc-css')) return;
        const s = document.createElement('style'); s.id = 'h-osc-css'; s.textContent = `
.h-osc-dlg{padding:0!important;background:var(--card-bg,#fff)}
.h-osc-dlg:not(.is-full){width:var(--modal-win-w,1200px)!important;max-width:96vw!important;height:var(--modal-win-h,88vh)!important;max-height:var(--modal-win-h,88vh)!important}
.h-osc-dlg[open]{display:flex;flex-direction:column}
.h-osc{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;width:100%}
.h-osc>.ui-topbar{flex:none;border-width:0 0 2px}
.h-osc-main{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px}
.h-osc-left{display:flex;flex-direction:column;min-width:0;min-height:0;padding:12px;gap:8px}
.h-osc-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.h-osc-bar .segmented button{white-space:nowrap}
.h-osc-hint{margin:0;padding:6px 10px;border:1px solid #111;background:var(--blue-soft,#e8f0fe);color:var(--ink,#1c2330);font-size:14px}
.h-osc-hint[hidden]{display:none}
.h-osc-stage{position:relative;flex:1 1 auto;min-height:260px;border:2px solid #111;box-shadow:4px 4px 0 var(--blue,#1f6feb);background:#8a8f98;overflow:hidden;outline:none;touch-action:none}
.h-osc-stage canvas{position:absolute;inset:0;display:block;cursor:grab}
.h-osc-stage.is-tool canvas{cursor:crosshair}
.h-osc-stage:focus-visible{box-shadow:0 0 0 3px var(--blue,#1f6feb)}
.h-osc-empty{position:absolute;inset:0;display:grid;place-items:center;padding:16px;text-align:center;color:#111;font-weight:600;pointer-events:none}
.h-osc-busy{position:absolute;right:8px;bottom:8px;padding:4px 10px;background:#fff;border:1px solid #111;font-size:13px;color:#111}
.h-osc-busy[hidden]{display:none}
.h-osc-side{border-left:2px solid #111;overflow:auto;min-height:0;background:var(--card-bg,#fff)}
.h-osc-side .ui-section-body{display:grid;gap:8px;padding:12px}
.h-osc-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-osc-side label.h-osc-f{display:grid;gap:4px;font-size:14px}
.h-osc-side select,.h-osc-side input[type=number],.h-osc-side input[type=text]{width:100%;box-sizing:border-box}
.h-osc-pages{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.h-osc-page{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:8px;align-items:center;padding:4px;border:1px solid #111;background:var(--card-bg,#fff)}
.h-osc-page.is-on{box-shadow:3px 3px 0 var(--blue,#1f6feb);border-width:2px}
.h-osc-page img{width:52px;height:52px;object-fit:cover;display:block;border:1px solid #111}
.h-osc-page button.h-osc-pname{all:unset;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
.h-osc-page .h-osc-pact{display:flex;gap:2px}
.h-osc-meas{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.h-osc-meas li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:6px;align-items:center;padding:6px;border:1px solid #111}
.h-osc-meas li.is-on{box-shadow:3px 3px 0 var(--blue,#1f6feb)}
.h-osc-meas input{min-width:0}
.h-osc-meas .h-osc-val{grid-column:2/4;font-size:13px}
.h-osc-cal{padding:8px;border:1px solid #111;font-size:14px}
.h-osc-presets{display:flex;flex-wrap:wrap;gap:6px}
:root[data-theme="dark"] .h-osc-dlg,:root[data-theme="dark"] .h-osc-side,:root[data-theme="dark"] .h-osc-page{background:#1f1f1f;color:#eee}
:root[data-theme="dark"] .h-osc-page,:root[data-theme="dark"] .h-osc-meas li,:root[data-theme="dark"] .h-osc-cal,:root[data-theme="dark"] .h-osc-side{border-color:#555}
:root[data-theme="dark"] .h-osc-hint{background:#1d2a40;color:#e8eefc;border-color:#555}
:root[data-theme="dark"] .h-osc-stage{background:#3a3d42;border-color:#777}:root[data-theme="dark"] .h-osc-empty{color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-osc-side,:root:not([data-theme="light"]) .h-osc-page{border-color:#555}}
@media (max-width:860px){.h-osc-main{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(300px,56vh) auto;overflow:auto}.h-osc-side{border-left:0;border-top:2px solid #111;overflow:visible}.h-osc-left{padding:8px}}
@media (max-width:520px){.h-osc>.ui-topbar{flex-wrap:wrap;gap:6px}.h-osc>.ui-topbar .ui-topbar-name{min-width:0;flex:1 1 120px}.h-osc-bar{gap:6px}.h-osc-bar .segmented{flex-wrap:wrap}}
`; document.head.appendChild(s);
    }

    /* ═════════ La scène : l'image, zoom à la molette, glisser pour déplacer, double-clic pour tout revoir ═════════ */
    function makeStage(host, h = {}) {
        const cv = document.createElement('canvas'), g = cv.getContext('2d'); host.prepend(cv);
        let src = null, s = 1, tx = 0, ty = 0, W = 1, H = 1, dpr = 1, drag = null, fitted = false, hover = null;
        const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        const toImg = ([x, y]) => [(x - tx) / s, (y - ty) / s];
        const toScr = ([x, y]) => [x * s + tx, y * s + ty];
        function draw() {
            g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
            if (src) { g.imageSmoothingEnabled = s < 2; g.imageSmoothingQuality = 'high'; g.drawImage(src, tx, ty, src.width * s, src.height * s); }
            h.overlay?.(g, api);
        }
        function fit() { if (src) { s = Math.min(W / src.width, H / src.height) * 0.94; tx = (W - src.width * s) / 2; ty = (H - src.height * s) / 2; fitted = true; } draw(); }
        function resize() { const r = host.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`; if (!fitted) fit(); else draw(); }
        function zoom(f, at = [W / 2, H / 2]) { const ns = clamp(s * f, 0.02, 40); tx = at[0] - (at[0] - tx) * ns / s; ty = at[1] - (at[1] - ty) * ns / s; s = ns; draw(); }
        const ac = new AbortController(), sig = {signal: ac.signal};
        cv.addEventListener('pointerdown', e => { if (e.button > 0) return; const p = pos(e); cv.setPointerCapture?.(e.pointerId); host.focus({preventScroll: true});
            if (src && h.down?.(toImg(p), e, api) === true) drag = {tool: true}; else drag = {pan: true, x: e.clientX, y: e.clientY, tx, ty}; }, sig);
        cv.addEventListener('pointermove', e => { const p = pos(e); hover = toImg(p);
            if (drag?.tool) h.move?.(hover, e, api); else if (drag?.pan) { tx = drag.tx + e.clientX - drag.x; ty = drag.ty + e.clientY - drag.y; draw(); } else { h.hover?.(hover, e, api); } }, sig);
        const end = e => { if (drag?.tool) h.up?.(toImg(pos(e)), e, api); drag = null; };
        cv.addEventListener('pointerup', end, sig); cv.addEventListener('pointercancel', end, sig);
        cv.addEventListener('pointerleave', () => { hover = null; if (!drag) { h.leave?.(api); } }, sig);
        cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, pos(e)); }, {passive: false, signal: ac.signal});
        cv.addEventListener('dblclick', e => { if (h.dbl?.(toImg(pos(e)), e, api) !== true) fit(); }, sig);
        const ro = new ResizeObserver(resize); ro.observe(host);
        const api = {cv, host, draw, fit, zoom, toImg, toScr, get scale() { return s; }, get src() { return src; }, get hover() { return hover; },
            setImage(c, keep = false) { const same = src && c && src.width === c.width && src.height === c.height; src = c; if (!keep || !same) fitted = false; if (!fitted) fit(); else draw(); },
            destroy() { ac.abort(); ro.disconnect(); }};
        resize();
        return api;
    }

    /* ═════════ La fenêtre commune des trois outils ═════════ */
    function shell({key, icon, name, placeholder, bar, side}) {
        ensureCss();
        document.querySelector(`dialog.h-osc-dlg[data-k="${key}"]`)?.close();
        const U = UI(), dlg = document.createElement('dialog'); dlg.className = 'modal h-osc-dlg'; dlg.dataset.k = key; dlg.dataset.noFoot = '1';
        const send = `<button type="button" class="button small secondary" data-osc-cmd="send" title="${esc(T('Envoyer le résultat vers un autre outil de l’app'))}">📤 ${esc(T('Envoyer vers…'))}</button>`;
        const top = U.editorTopbar ? U.editorTopbar({icon, name, nameAttrs: `data-osc-name placeholder="${esc(placeholder)}"`, undo: false, status: '', extra: send,
            buttons: {export: {attrs: 'data-osc-cmd="export"', label: `⤓ ${T('Exporter')} ▾`, title: T('Exporter le résultat')}, save: {attrs: 'data-osc-cmd="save"', title: T('Enregistrer le projet (Listes → Outils de modification)')}, full: ext.fullButton ? {html: '⛶', attrs: `data-full-toggle="osc-${key}"`, title: T('Plein écran')} : null, close: {attrs: 'data-osc-cmd="close"', title: T('Fermer')}}})
            : `<header class="ui-topbar"><span>${icon}</span><input class="ui-topbar-name" data-osc-name value="${esc(name)}">${send}<span class="ui-topbar-spacer"></span><span data-ui-status></span><button type="button" class="button small secondary" data-osc-cmd="export">⤓ ${esc(T('Exporter'))} ▾</button><button type="button" class="button small" data-osc-cmd="save">💾 ${esc(T('Enregistrer'))}</button><button type="button" class="icon-button" data-osc-cmd="close">×</button></header>`;
        dlg.innerHTML = `<div class="h-osc h-osc-${key}">${top}<div class="h-osc-main"><section class="h-osc-left">
            <div class="h-osc-bar" data-tbg="osc-${key}-bar" data-tbg-label="${esc(T('Barre d’outils'))}">${bar}${ext.tbButton ? ext.tbButton(`osc-${key}`) : ''}</div>
            <p class="h-osc-hint" data-osc-hint hidden aria-live="polite"></p>
            <div class="h-osc-stage" data-osc-stage tabindex="0"><div class="h-osc-empty" data-osc-empty hidden></div><div class="h-osc-busy" data-osc-busy hidden></div></div></section>
            <aside class="h-osc-side">${side}</aside></div></div>`;
        document.body.appendChild(dlg); ext.fullInit?.(dlg, `osc-${key}`, true); dlg.showModal();
        try { ext.tbApply?.(dlg, `osc-${key}`); } catch (_) {}
        window.LCNDA_UI?.scan?.(dlg);
        const $ = s => dlg.querySelector(s);
        return {dlg, $, $$: s => [...dlg.querySelectorAll(s)],
            status: st => (U.savedStatus ? U.savedStatus($('[data-ui-status]'), st) : null),
            hint: t => { const p = $('[data-osc-hint]'); p.hidden = !t; p.textContent = t || ''; },
            empty: t => { const p = $('[data-osc-empty]'); p.hidden = !t; p.textContent = t || ''; },
            busy: t => { const p = $('[data-osc-busy]'); p.hidden = !t; p.textContent = t || ''; },
            name: () => ($('[data-osc-name]').value || '').trim()};
    }
    const sec = (title, key, body, open = true) => (UI().panelSection ? UI().panelSection({title, key, open, body}) : `<details open><summary>${esc(title)}</summary><div class="ui-section-body">${body}</div></details>`);
    const menu = (anchor, items, title) => (UI().menuAt ? UI().menuAt(anchor, items, {title}) : items.find(x => x && x.run)?.run());
    const seg = (items, label, attrs = '') => (UI().segmented ? UI().segmented({items, label, attrs}) : `<span class="segmented" ${attrs}>${items.map(i => `<button type="button" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segOn = (root, sel, val, attr) => root.querySelectorAll(sel).forEach(b => UI().segMark ? UI().segMark(b, b.dataset[attr] === val) : b.classList.toggle('is-active', b.dataset[attr] === val));

    /** enregistrer le projet d'un outil → id */
    async function saveProject(kind, st, doc, thumb, info, reopen) {
        const mark = st.dirty = st.dirty && {}; // ce qui change pendant l'envoi remplace cette marque : il reste à enregistrer
        const r = await st.lu.save({id: () => st.id || 0, name: () => st.name, send: (i, n, more) => post('scan_tool_write', {op: 'save', id: i, kind, name: n, doc, thumb, info, ...more}), adopt: (i, n) => { st.name = n; }, reopen});
        if (!r) { st.dirty = st.dirty || mark; return 0; } // rien n'est enregistré ici
        st.id = Number((r?.result || r).id) || st.id; if (st.dirty === mark) st.dirty = false; return st.id;
    }
    /** fermer : si rien n'est enregistré, « ↶ Rouvrir » (jamais « Es-tu sûr ? ») */
    function closeWith(sh, st, reopen) {
        const dirty = st.dirty; sh.dlg.close();
        if (dirty && A().undoToast) A().undoToast(T('« {name} » fermé sans enregistrer', {name: st.name}), {undo: () => reopen()});
    }

    /* ═════════════════════════ 📠 Scanner de documents ═════════════════════════ */
    const cleanPage = p => {
        const media = cleanMedia(p?.media); if (!media) return null;
        const ok = Array.isArray(p.corners) && p.corners.length === 4 && p.corners.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite));
        return {media, corners: ok ? p.corners.map(q => [clamp(+q[0], -0.2, 1.2), clamp(+q[1], -0.2, 1.2)]) : null, found: !!p.found, rot: clamp(Math.round(+p.rot || 0), 0, 3),
            flatten: !!p.flatten, split: !!p.split, gutter: clamp(+p.gutter || 0, 0, 1), mode: ['color', 'gray', 'bw'].includes(p.mode) ? p.mode : 'color', force: clamp(Math.round(+p.force || 30), 0, 100)};
    };
    async function openScanner(o = {}) {
        let rec = null;
        if (o.id) { try { rec = (await api('scan_tool_project', {id: o.id})).project; } catch (e) { return toast(e.message, 'error'); } }
        const st = {lu: o.lu || A().versionLue(rec?.rev), id: rec?.id || o.keepId || 0, name: rec?.name || o.name || T('Scan'), pages: (rec?.doc?.pages || []).map(cleanPage).filter(Boolean), cur: 0, view: 'corners', dirty: false, grab: -1};
        const MODES = [['color', T('Couleur')], ['gray', T('Gris')], ['bw', T('Noir et blanc lisible')]];
        const bar = `${seg([{on: true, attrs: 'data-sc-view="corners"', html: `◰ ${esc(T('Les coins'))}`, title: T('Régler les 4 coins sur la photo')}, {attrs: 'data-sc-view="result"', html: `▣ ${esc(T('Le résultat'))}`, title: T('La page remise à plat')}], T('Ce qui est affiché'), 'data-tb="views"')}
            <button type="button" class="button small secondary" data-sc="auto" title="${esc(T('Trouver tout seul les bords du document'))}">🔍 ${esc(T('Trouver les bords'))}</button>
            <button type="button" class="icon-button small" data-sc="zoom-" title="${esc(T('Dézoomer'))}" aria-label="${esc(T('Dézoomer'))}">−</button><button type="button" class="icon-button small" data-sc="zoom+" title="${esc(T('Zoomer'))}" aria-label="${esc(T('Zoomer'))}">＋</button><button type="button" class="button small secondary" data-sc="fit">${esc(T('Tout voir'))}</button>`;
        const side = sec(T('Les pages'), 'osc-sc-pages', `<ul class="h-osc-pages" data-sc-pages></ul><div class="h-osc-row"><button type="button" class="button small" data-sc="add">＋ ${esc(T('Ajouter des photos…'))}</button></div><div data-sc-drop></div>`)
            + sec(T('Les bords'), 'osc-sc-edges', `<p class="muted small" data-sc-found></p><div class="h-osc-row"><button type="button" class="button small secondary" data-sc="auto">🔍 ${esc(T('Trouver les bords'))}</button><button type="button" class="button small secondary" data-sc="whole">⬚ ${esc(T('Toute la photo'))}</button></div>`)
            + sec(T('Redresser'), 'osc-sc-fix', `<div class="h-osc-row"><button type="button" class="button small secondary" data-sc="rot">↻ ${esc(T('Un quart de tour'))}</button></div>
                <label class="ui-toggle"><input type="checkbox" data-sc-opt="flatten"><i></i>${esc(T('Aplatir la courbure (double page de registre)'))}</label>
                <label class="ui-toggle"><input type="checkbox" data-sc-opt="split"><i></i>${esc(T('Séparer les deux pages'))}</label>
                <label class="h-osc-f" data-sc-gutterwrap>${esc(T('Place de la reliure'))}<input type="range" min="20" max="80" step="0.5" value="50" data-sc-opt="gutter"></label>`)
            + sec(T('Rendu'), 'osc-sc-look', `${seg(MODES.map(([k, l]) => ({attrs: `data-sc-mode="${k}"`, html: esc(l)})), T('Rendu'))}
                <label class="h-osc-f" data-sc-forcewrap>${esc(T('Force du noir et blanc'))}<input type="range" min="0" max="100" value="30" data-sc-opt="force"></label>
                <button type="button" class="link-button" data-sc="all" title="${esc(T('Le même rendu, la même courbure et la même séparation pour toutes les pages'))}">${esc(T('Pareil pour toutes les pages'))}</button>`)
            + sec(T('Garder le résultat'), 'osc-sc-out', `<div class="h-osc-row"><button type="button" class="button small" data-sc="pdf-media">📄 ${esc(T('Un PDF dans les médias'))}</button><button type="button" class="button small secondary" data-sc="img-media">🖼 ${esc(T('Les pages dans les médias'))}</button><button type="button" class="button small secondary" data-sc="pdf-dl">⤓ ${esc(T('Télécharger le PDF'))}</button></div><p class="muted small">${esc(T('Les photos de départ ne changent pas : le résultat est rangé à part, « ↶ Annuler » le retire.'))}</p>`);
        const sh = shell({key: 'scan', icon: '📠', name: st.name, placeholder: T('Nom du scan'), bar, side});
        const {dlg, $} = sh;
        const page = () => st.pages[st.cur] || null;
        let srcCanvas = null, resultCanvas = null, timer = 0;
        const changed = () => { st.dirty = true; sh.status('dirty'); };
        // la scène : les coins, glissés à la main (avec une loupe)
        const near = (p, api) => { const pg = page(); if (!pg?.corners || !srcCanvas) return -1; let k = -1, best = 18 / api.scale; pg.corners.forEach((q, i) => { const d = Math.hypot(q[0] * srcCanvas.width - p[0], q[1] * srcCanvas.height - p[1]); if (d < best) { best = d; k = i; } }); return k; };
        const stage = makeStage($('[data-osc-stage]'), {
            overlay: (g, sa) => {
                const pg = page(); if (st.view !== 'corners' || !pg?.corners || !srcCanvas) return;
                const pts = pg.corners.map(([x, y]) => sa.toScr([x * srcCanvas.width, y * srcCanvas.height]));
                g.save(); g.fillStyle = 'rgba(31,111,235,0.12)'; g.strokeStyle = '#1f6feb'; g.lineWidth = 2; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); g.stroke();
                g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1;
                for (let k = 1; k < 3; k++) { const f = k / 3, lerp = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; const a = lerp(pts[0], pts[1]), b = lerp(pts[3], pts[2]), c = lerp(pts[0], pts[3]), d = lerp(pts[1], pts[2]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.moveTo(...c); g.lineTo(...d); g.stroke(); }
                g.setLineDash([]);
                pts.forEach((p, i) => { g.fillStyle = i === st.grab ? '#f5a623' : '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2; g.fillRect(p[0] - 7, p[1] - 7, 14, 14); g.strokeRect(p[0] - 7, p[1] - 7, 14, 14); });
                if (st.grab >= 0) { // la loupe : le coin vu de près, en haut à gauche
                    const q = pg.corners[st.grab], cx = q[0] * srcCanvas.width, cy = q[1] * srcCanvas.height, R = 60, z = 4;
                    g.save(); g.beginPath(); g.rect(10, 10, R * 2, R * 2); g.clip(); g.fillStyle = '#777'; g.fillRect(10, 10, R * 2, R * 2);
                    g.imageSmoothingEnabled = false; g.drawImage(srcCanvas, cx - R / z, cy - R / z, 2 * R / z, 2 * R / z, 10, 10, R * 2, R * 2);
                    g.strokeStyle = '#f5a623'; g.lineWidth = 1; g.beginPath(); g.moveTo(10 + R, 10); g.lineTo(10 + R, 10 + 2 * R); g.moveTo(10, 10 + R); g.lineTo(10 + 2 * R, 10 + R); g.stroke(); g.restore();
                    g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(10, 10, R * 2, R * 2);
                }
                g.restore();
            },
            down: (p, e, sa) => { if (st.view !== 'corners') return false; const k = near(p, sa); if (k < 0) return false; st.grab = k; sa.draw(); return true; },
            move: (p, e, sa) => { const pg = page(); if (st.grab < 0 || !pg) return; pg.corners[st.grab] = [clamp(p[0] / srcCanvas.width, -0.05, 1.05), clamp(p[1] / srcCanvas.height, -0.05, 1.05)]; pg.found = false; sa.draw(); },
            up: () => { if (st.grab < 0) return; st.grab = -1; pg0Changed(); stage.draw(); },
        });
        const pg0Changed = () => { changed(); drawFound(); schedule(); };
        function drawFound() { const pg = page(), el = $('[data-sc-found]'); if (!el) return; el.textContent = !pg ? '' : pg.found ? T('✓ Bords trouvés tout seuls : vérifie les 4 coins (glisse-les si besoin).') : T('Glisse les 4 coins sur les coins de la page (une loupe aide à viser).'); }
        function drawPages() {
            const box = $('[data-sc-pages]');
            box.innerHTML = st.pages.map((p, i) => `<li class="h-osc-page${i === st.cur ? ' is-on' : ''}"><img alt="" src="${esc(mediaUrl(p.media))}"><button type="button" class="h-osc-pname" data-sc-go="${i}">${esc(T('Page {n}', {n: i + 1}))} — ${esc(p.media.title || p.media.filename)}</button><span class="h-osc-pact"><button type="button" class="icon-button small" data-sc-up="${i}" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-sc-down="${i}" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}" ${i < st.pages.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="icon-button small" data-sc-del="${i}" title="${esc(T('Retirer cette page'))}" aria-label="${esc(T('Retirer cette page'))}">×</button></span></li>`).join('')
                || `<li class="muted small">${esc(T('Aucune page : ajoute une ou plusieurs photos d’actes.'))}</li>`;
        }
        function drawOpts() {
            const pg = page();
            dlg.querySelectorAll('[data-sc-opt]').forEach(i => { i.disabled = !pg; });
            if (!pg) return;
            $('[data-sc-opt="flatten"]').checked = pg.flatten; $('[data-sc-opt="split"]').checked = pg.split;
            $('[data-sc-opt="gutter"]').value = String(Math.round((pg.gutter || 0.5) * 1000) / 10); $('[data-sc-gutterwrap]').hidden = !pg.split;
            $('[data-sc-opt="force"]').value = String(pg.force); $('[data-sc-forcewrap]').hidden = pg.mode !== 'bw';
            segOn(dlg, '[data-sc-mode]', pg.mode, 'scMode'); segOn(dlg, '[data-sc-view]', st.view, 'scView');
        }
        async function showPage() {
            const pg = page(); drawPages(); drawOpts(); drawFound();
            if (!pg) { srcCanvas = resultCanvas = null; stage.setImage(null); sh.empty(T('Ajoute une photo d’acte (＋ Ajouter des photos…) : ses bords sont trouvés tout seuls.')); return; }
            sh.empty(''); sh.busy(T('Chargement…'));
            try {
                const {prev} = await mediaImage(pg.media);
                if (page() !== pg) return;
                srcCanvas = toCanvas(prev);
                if (!pg.corners) { const f = E().findCorners(prev); pg.corners = f.corners; pg.found = f.found; drawFound(); }
                await render();
            } catch (e) { toast(e.message, 'error'); } finally { sh.busy(''); }
        }
        /** l'aperçu de la page (taille réduite) */
        async function render() {
            const pg = page(); if (!pg || !srcCanvas) return;
            if (st.view === 'corners') { stage.setImage(srcCanvas, true); return; }
            sh.busy(T('Calcul…')); await tick();
            try { const {prev} = await mediaImage(pg.media); resultCanvas = sideBySide(E().processPage(prev, {...pg, max: 1400}).map(toCanvas)); stage.setImage(resultCanvas, true); }
            catch (e) { toast(e.message, 'error'); } finally { sh.busy(''); }
        }
        const schedule = () => { clearTimeout(timer); timer = setTimeout(render, 120); };
        /** toutes les pages en pleine taille → [{canvas, name}] */
        async function fullPages() {
            const out = [];
            for (let i = 0; i < st.pages.length; i++) {
                const pg = st.pages[i]; sh.busy(T('Page {n} sur {t}…', {n: i + 1, t: st.pages.length})); await tick();
                const {im, prev} = await mediaImage(pg.media); if (!pg.corners) pg.corners = E().findCorners(prev).corners;
                const parts = E().processPage(dataOf(im, 3000), {...pg, max: 3000});
                parts.forEach((d, k) => out.push({canvas: toCanvas(d), name: `${slug(sh.name() || st.name)}-${String(out.length + 1).padStart(3, '0')}`, part: parts.length > 1 ? k + 1 : 0}));
            }
            sh.busy(''); return out;
        }
        const needPages = () => { if (st.pages.length) return true; toast(T('Ajoute d’abord une photo d’acte.'), 'error'); return false; };
        async function makePdfBlob() {
            const mk = ext.vectorInternals?.makePdf; if (!mk) throw new Error(T('Le fabricant de PDF n’est pas chargé.'));
            const list = await fullPages(), pages = []; for (const p of list) pages.push(await pdfPage(p.canvas));
            return mk(pages, sh.name() || st.name, {title: sh.name() || st.name});
        }
        async function addMedia(list) {
            const add = (list || []).map(cleanMedia).filter(Boolean); if (!add.length) return;
            add.forEach(m => st.pages.push(cleanPage({media: m, mode: (prefs().scan || {}).mode || 'color', force: (prefs().scan || {}).force || 30})));
            st.cur = st.pages.length - add.length; changed(); await showPage();
        }
        const out = {
            async pdfMedia() { if (!needPages()) return null; const b = await makePdfBlob(), name = `${slug(sh.name() || st.name)}.pdf`; return (await storeNew([{blob: b, name, title: sh.name() || st.name}], T('Scanner : {name}', {name}))).at(0); },
            async imgMedia() { if (!needPages()) return []; const list = await fullPages(), files = []; for (const p of list) files.push({blob: await blobOf(p.canvas, p.canvas && st.pages.every(x => x.mode === 'bw') ? 'image/png' : 'image/jpeg', 0.9), name: `${p.name}.${st.pages.every(x => x.mode === 'bw') ? 'png' : 'jpg'}`, title: `${sh.name() || st.name} — ${T('page {n}', {n: files.length + 1})}`}); return storeNew(files, T('Scanner : {name}', {name: sh.name() || st.name})); },
            async pdfDownload() { if (!needPages()) return; saveBlob(await makePdfBlob(), `${slug(sh.name() || st.name)}.pdf`); },
        };
        const run = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message || String(e), 'error'); sh.busy(''); return null; } };
        const reopen = () => openScanner({lu: st.lu, keepId: st.id, name: st.name, pages: st.pages, onClose: o.onClose});
        async function save() {
            st.name = sh.name() || st.name; sh.status('saving');
            try { if (!await saveProject('scan', st, {pages: st.pages}, thumbOf(resultCanvas || srcCanvas), A().plural ? A().plural(st.pages.length, 'page') : `${st.pages.length} pages`, () => { st.dirty = false; sh.dlg.close(); openScanner({id: st.id, onClose: o.onClose, onSaved: o.onSaved}); })) return; sh.status('saved'); o.onSaved?.(st.id); }
            catch (e) { sh.status('error'); toast(e.message, 'error'); }
        }
        dlg.addEventListener('click', run(async e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset, pg = page();
            if (d.oscCmd === 'close') return closeWith(sh, st, reopen);
            if (d.oscCmd === 'save') return save();
            if (d.oscCmd === 'export') return menu(b, [{icon: '📄', label: T('Un PDF dans les médias'), run: run(out.pdfMedia)}, {icon: '⤓', label: T('Télécharger le PDF'), run: run(out.pdfDownload)}, {icon: '🖼', label: T('Les pages dans les médias'), run: run(out.imgMedia)},
                {icon: '🖼', label: T('Cette page en image (PNG, JPG…)'), run: () => { if (!pg) return; ext.rtExportImage?.({title: sh.name() || st.name, render: async () => { const {im} = await mediaImage(pg.media); return sideBySide(E().processPage(dataOf(im, 3000), {...pg, max: 3000}).map(toCanvas)); }, mediaId: pg.media.id}); }}], T('Exporter'));
            if (d.oscCmd === 'send') {
                if (!ext.sendTo || !needPages()) return;
                return menu(b, [{icon: '🖼', label: T('Les pages (rangées dans les médias)'), run: run(async () => { const ms = await out.imgMedia(); if (ms?.length > 1) ext.sendTo('images', {medias: ms}, {anchor: b, title: st.name, exclude: ['scanner']}); else if (ms?.length) ext.sendTo('image', {media: ms[0]}, {anchor: b, title: st.name, exclude: ['scanner']}); })},
                    {icon: '🔦', label: T('Cette page dans le Révélateur d’acte'), run: run(async () => { const [m] = await storeNew([{blob: await blobOf(sideBySide(E().processPage(dataOf((await mediaImage(pg.media)).im, 3000), {...pg, max: 3000}).map(toCanvas))), name: `${slug(st.name)}.jpg`, title: `${st.name} (${T('redressée')})`}], st.name); if (m) openRevealer({media: m}); })},
                    {icon: '📏', label: T('Cette page dans « Mesurer sur une image »'), run: run(async () => { const [m] = await storeNew([{blob: await blobOf(sideBySide(E().processPage(dataOf((await mediaImage(pg.media)).im, 3000), {...pg, max: 3000}).map(toCanvas))), name: `${slug(st.name)}.jpg`, title: `${st.name} (${T('redressée')})`}], st.name); if (m) openMeasure({media: m}); })}], T('Envoyer vers…'));
            }
            if (d.scView) { st.view = d.scView; segOn(dlg, '[data-sc-view]', st.view, 'scView'); stage.setImage(st.view === 'corners' ? srcCanvas : resultCanvas || srcCanvas); return render(); }
            if (d.scMode && pg) { pg.mode = d.scMode; setPref('scan', {mode: pg.mode}); drawOpts(); changed(); if (st.view !== 'result') { st.view = 'result'; drawOpts(); } return render(); }
            if (d.scGo) { st.cur = Number(d.scGo); return showPage(); }
            if (d.scUp || d.scDown) { const i = Number(d.scUp || d.scDown), j = d.scUp ? i - 1 : i + 1; [st.pages[i], st.pages[j]] = [st.pages[j], st.pages[i]]; st.cur = j; changed(); return drawPages(); }
            if (d.scDel) { const i = Number(d.scDel), gone = st.pages.splice(i, 1)[0]; st.cur = clamp(st.cur, 0, Math.max(0, st.pages.length - 1)); changed(); await showPage();
                if (A().undoToast) A().undoToast(T('Page retirée'), {undo: async () => { st.pages.splice(i, 0, gone); st.cur = i; await showPage(); }}); return; }
            switch (d.sc) {
                case 'add': return addMedia(await pickImages(true, T('Les photos des pages'), T('Une photo par page ou par double page ; l’ordre se règle ensuite.')));
                case 'auto': if (!pg) return; { const {prev} = await mediaImage(pg.media), f = E().findCorners(prev); pg.corners = f.corners; pg.found = f.found; if (!f.found) toast(T('Pas de bord net : les coins sont posés près des bords de la photo, glisse-les.')); st.view = 'corners'; drawOpts(); stage.setImage(srcCanvas, true); pg0Changed(); } return;
                case 'whole': if (!pg) return; pg.corners = [[0, 0], [1, 0], [1, 1], [0, 1]]; pg.found = false; stage.draw(); return pg0Changed();
                case 'rot': if (!pg) return; pg.rot = (pg.rot + 1) % 4; changed(); st.view = 'result'; drawOpts(); return render();
                case 'all': if (!pg) return; st.pages.forEach(x => { x.mode = pg.mode; x.force = pg.force; x.flatten = pg.flatten; x.split = pg.split; }); changed(); return toast(T('Le même réglage pour les {n} pages.', {n: st.pages.length}));
                case 'zoom-': return stage.zoom(1 / 1.25);
                case 'zoom+': return stage.zoom(1.25);
                case 'fit': return stage.fit();
                case 'pdf-media': return out.pdfMedia();
                case 'img-media': return out.imgMedia();
                case 'pdf-dl': return out.pdfDownload();
                default: return undefined;
            }
        }));
        dlg.addEventListener('input', e => {
            const t = e.target, pg = page(); if (t.matches('[data-osc-name]')) { st.name = t.value; return changed(); }
            if (!pg || !t.dataset.scOpt) return; const k = t.dataset.scOpt;
            if (k === 'flatten' || k === 'split') { pg[k] = t.checked; if (k === 'split' && t.checked && !pg.gutter) pg.gutter = 0; }
            else if (k === 'gutter') pg.gutter = Number(t.value) / 100;
            else if (k === 'force') { pg.force = Number(t.value); setPref('scan', {force: pg.force}); }
            changed(); drawOpts(); st.view = 'result'; segOn(dlg, '[data-sc-view]', 'result', 'scView'); schedule();
        });
        dlg.addEventListener('change', e => { if (e.target.dataset?.scOpt === 'split' && e.target.checked) { const pg = page(); if (pg && srcCanvas) mediaImage(pg.media).then(({prev}) => { const w = E().warp(prev, pg.corners); pg.gutter = E().findGutter(pg.flatten ? E().flattenPage(w).img : w).x; drawOpts(); schedule(); }); } });
        dlg.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
        dlg.addEventListener('cancel', e => { e.preventDefault(); closeWith(sh, st, reopen); });
        dlg.addEventListener('close', () => { stage.destroy(); dlg.remove(); o.onClose?.(); });
        if (UI().dropZone) $('[data-sc-drop]').appendChild(UI().dropZone({accept: 'image/*', multiple: true, text: T('📁 Glisse ici des photos d’actes, ou choisis-les sur l’ordinateur'), onFiles: run(async fl => { const got = []; for (const f of fl) { const r = await ext.rtImportImage?.(f); if (r?.media_id) got.push({id: r.media_id, filename: r.filename, title: f.name.replace(/\.\w+$/, '')}); } await addMedia(got); })}));
        if (st.id) sh.status('saved');
        if (Array.isArray(o.pages)) st.pages = o.pages.map(cleanPage).filter(Boolean);
        const start = [...(o.medias || []), ...(o.media ? [o.media] : [])].map(cleanMedia).filter(Boolean);
        if (start.length) await addMedia(start); else await showPage();
        if (o.pages?.length) changed();
        const tool = {state: st, stage, render, out, save, showPage, addMedia, get srcCanvas() { return srcCanvas; }, get resultCanvas() { return resultCanvas; }, setView: v => { st.view = v; drawOpts(); stage.setImage(v === 'corners' ? srcCanvas : resultCanvas || srcCanvas); return render(); }};
        dlg._osc = tool; return tool;
    }

    /* ═════════════════════════ 🔦 Révélateur d'acte ═════════════════════════ */
    const PRESETS = [['faded', '🖋', 'Encre pâlie', {stains: true, faded: 70}], ['bleed', '📄', 'Verso qui transparaît', {stains: true, bleed: 80}], ['stains', '☕', 'Encre sans les taches', {stains: true}],
        ['dstretch', '🌈', 'Couleurs écartées (DStretch)', {dstretch: 70}], ['false', '🔥', 'Fausses couleurs', {stains: true, false: 'thermal'}], ['neg', '◐', 'Négatif', {invert: true}]];
    async function openRevealer(o = {}) {
        let rec = null;
        if (o.id) { try { rec = (await api('scan_tool_project', {id: o.id})).project; } catch (e) { return toast(e.message, 'error'); } }
        const pf = prefs().reveal || {}, R = E();
        const st = {lu: o.lu || A().versionLue(rec?.rev), id: rec?.id || o.keepId || 0, name: rec?.name || o.name || T('Acte révélé'), media: cleanMedia(o.media || rec?.doc?.media), verso: cleanMedia(o.verso || rec?.doc?.verso), recipe: R.cleanRecipe(o.recipe || rec?.doc?.recipe || {stains: true, faded: 60}),
            loupe: pf.loupe !== false, lsize: clamp(Number(pf.lsize) || 150, 80, 320), dirty: false, peek: false, saved: null};
        const CH = [['', T('Toutes les couleurs')], ['r', T('Rouge')], ['g', T('Vert')], ['b', T('Bleu')], ['pc1', T('Composante 1 (la lumière)')], ['pc2', T('Composante 2 (souvent l’encre effacée)')], ['pc3', T('Composante 3')]];
        const PAL = [['', T('Aucune')], ['thermal', T('Chaleur (noir → jaune)')], ['rainbow', T('Arc-en-ciel')], ['ink', T('Encre bleue')]];
        const bar = `${PRESETS.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-rv-preset="${k}" title="${esc(T(l))}">${ic} ${esc(T(l))}</button>`).join('')}
            <button type="button" class="button small secondary" data-rv="reset">↺ ${esc(T('Tout enlever'))}</button>
            <button type="button" class="button small secondary" data-rv="peek" title="${esc(T('Garder appuyé : l’original'))}">👁 ${esc(T('Original'))}</button>
            <label class="ui-toggle" data-tb="loupe" title="${esc(T('Un rond montre l’original sous la souris'))}"><input type="checkbox" data-rv-opt="loupe" ${st.loupe ? 'checked' : ''}><i></i>${esc(T('Loupe comparée'))}</label>`;
        const rng = (k, label, min, max, v) => `<label class="h-osc-f">${esc(label)}<input type="range" min="${min}" max="${max}" value="${v}" data-rv-opt="${k}"></label>`;
        const side = sec(T('L’acte'), 'osc-rv-photo', `<p class="small" data-rv-title></p><div class="h-osc-row"><button type="button" class="button small secondary" data-rv="pick">🖼 ${esc(T('Choisir l’image…'))}</button></div>`)
            + sec(T('Encre et papier'), 'osc-rv-ink', `<label class="ui-toggle"><input type="checkbox" data-rv-opt="stains"><i></i>${esc(T('Séparer l’encre et les taches'))}</label>
                ${seg([{attrs: 'data-rv-show="ink"', html: esc(T('Voir l’encre'))}, {attrs: 'data-rv-show="stains"', html: esc(T('Voir les taches'))}], T('Voir'))}
                ${rng('faded', T('Encre pâlie'), 0, 100, 0)}`)
            + sec(T('Verso qui transparaît'), 'osc-rv-bleed', `${rng('bleed', T('Effacer le verso'), 0, 100, 0)}<p class="muted small" data-rv-verso></p>
                <div class="h-osc-row"><button type="button" class="button small secondary" data-rv="verso">🔁 ${esc(T('Photo du verso…'))}</button><button type="button" class="link-button" data-rv="noverso" hidden>× ${esc(T('Sans la photo du verso'))}</button></div>
                <div data-rv-shift>${rng('dx', T('Caler le verso ←→'), -20, 20, 0)}${rng('dy', T('Caler le verso ↑↓'), -20, 20, 0)}</div>`)
            + sec(T('Couleurs'), 'osc-rv-col', `${rng('dstretch', T('Écarter les couleurs (DStretch)'), 0, 100, 0)}
                ${seg([{attrs: 'data-rv-space="rgb"', html: 'RVB'}, {attrs: 'data-rv-space="yuv"', html: esc(T('Lumière + teinte'))}], T('Espace des couleurs'))}
                <label class="h-osc-f">${esc(T('Canal'))}<select data-rv-opt="channel">${CH.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
                <label class="h-osc-f">${esc(T('Fausses couleurs'))}<select data-rv-opt="false">${PAL.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
                <label class="ui-toggle"><input type="checkbox" data-rv-opt="invert"><i></i>${esc(T('Inverser (négatif)'))}</label>`)
            + sec(T('Garder le résultat'), 'osc-rv-out', `<div class="h-osc-row"><button type="button" class="button small" data-rv="version">💾 ${esc(T('Enregistrer comme nouvelle version'))}</button><button type="button" class="button small secondary" data-rv="atelier">📜 ${esc(T('Envoyer vers l’Atelier de transcription'))}</button></div>
                <p class="muted small">${esc(T('L’original reste toujours dans les versions du média.'))}</p>${rng('lsize', T('Taille de la loupe'), 80, 320, st.lsize)}`);
        const sh = shell({key: 'reveal', icon: '🔦', name: st.name, placeholder: T('Nom'), bar, side});
        const {dlg, $} = sh;
        let orig = null, result = null, versoData = null, timer = 0, busy = 0;
        const changed = () => { st.dirty = true; sh.status('dirty'); };
        const stage = makeStage($('[data-osc-stage]'), {
            overlay: (g, sa) => {
                const hv = sa.hover; if (!st.loupe || st.peek || !hv || !orig || !result) return;
                const [sx, sy] = sa.toScr(hv), r = st.lsize / 2;
                g.save(); g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.clip(); g.fillStyle = '#fff'; g.fillRect(sx - r, sy - r, 2 * r, 2 * r);
                g.drawImage(orig, sa.toScr([0, 0])[0], sa.toScr([0, 0])[1], orig.width * sa.scale, orig.height * sa.scale); g.restore();
                g.save(); g.lineWidth = 3; g.strokeStyle = '#111'; g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = '#1f6feb'; g.beginPath(); g.arc(sx, sy, r + 3, 0, Math.PI * 2); g.stroke();
                g.font = '600 12px system-ui, sans-serif'; const t = T('Original'), w = g.measureText(t).width + 10; g.fillStyle = '#111'; g.fillRect(sx - w / 2, sy + r - 22, w, 18); g.fillStyle = '#fff'; g.fillText(t, sx - w / 2 + 5, sy + r - 9); g.restore();
            },
            hover: (p, e, sa) => { if (st.loupe) sa.draw(); }, leave: sa => sa.draw(),
        });
        function drawUi() {
            const r = st.recipe;
            $('[data-rv-title]').textContent = st.media ? `🖼 ${st.media.title || st.media.filename}` : T('Aucune image : choisis la photo de l’acte.');
            ['stains', 'invert'].forEach(k => { $(`[data-rv-opt="${k}"]`).checked = !!r[k]; });
            ['faded', 'bleed', 'dstretch', 'dx', 'dy'].forEach(k => { $(`[data-rv-opt="${k}"]`).value = String(r[k]); });
            $('[data-rv-opt="channel"]').value = r.channel; $('[data-rv-opt="false"]').value = r.false;
            segOn(dlg, '[data-rv-show]', r.show, 'rvShow'); segOn(dlg, '[data-rv-space]', r.space, 'rvSpace');
            $('[data-rv-verso]').textContent = st.verso ? T('Verso : « {name} » (en miroir)', {name: st.verso.title || st.verso.filename}) : T('Sans la photo du verso, une estimation : les traits plus pâles que l’écriture partent.');
            $('[data-rv="noverso"]').hidden = !st.verso; $('[data-rv-shift]').hidden = !st.verso;
        }
        async function render() {
            if (!st.media) { stage.setImage(null); sh.empty(T('Choisis la photo d’un acte (🖼 Choisir l’image…).')); return; }
            sh.empty(''); const my = ++busy; sh.busy(T('Calcul…')); await tick();
            try {
                const {prev} = await mediaImage(st.media); if (my !== busy) return;
                orig = orig || toCanvas(prev);
                if (st.verso && !versoData) versoData = (await mediaImage(st.verso)).prev;
                result = toCanvas(R.reveal(prev, st.recipe, {verso: st.verso ? versoData : null}));
                if (my === busy) stage.setImage(st.peek ? orig : result, true);
            } catch (e) { toast(e.message, 'error'); } finally { if (my === busy) sh.busy(''); }
        }
        const schedule = () => { clearTimeout(timer); timer = setTimeout(render, 140); };
        /** le résultat en grande taille (3 000 px au plus) */
        async function full() {
            sh.busy(T('Calcul en grande taille…')); await tick();
            try { const {im} = await mediaImage(st.media), v = st.verso ? dataOf((await mediaImage(st.verso)).im, 3000) : null; return toCanvas(R.reveal(dataOf(im, 3000), st.recipe, {verso: v})); } finally { sh.busy(''); }
        }
        const need = () => { if (st.media) return true; toast(T('Choisis d’abord la photo de l’acte.'), 'error'); return false; };
        async function saveVersion() {
            if (!need()) return null;
            const c = await full(), fd = new FormData(); fd.append('file', await blobOf(c, 'image/jpeg', 0.93), 'revele.jpg'); fd.append('media_id', st.media.id); fd.append('mode', 'version'); fd.append('show', '1'); fd.append('note', T('Révélateur')); fd.append('csrf', A().state.csrf);
            const r = await fetch('api.php?action=retouch_media', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}}), j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) throw new Error(j.error || T('Enregistrement impossible.'));
            st.saved = {id: st.media.id, filename: j.result.filename, title: st.media.title}; A().refreshMediaViews?.();
            toast(T('Nouvelle version enregistrée : l’original est gardé dans les versions du média.')); return j.result;
        }
        async function toAtelier(anchor) {
            if (!need()) return;
            if (st.saved) return ext.sendTo?.('image', {media: st.saved}, {to: 'atelier', title: st.name, anchor});
            return ext.sendTo?.('image', {blob: await blobOf(await full())}, {to: 'atelier', title: `${st.media.title || st.name} (${T('révélé')})`, anchor});
        }
        async function save() {
            st.name = sh.name() || st.name; sh.status('saving');
            try { if (!await saveProject('reveal', st, {media: st.media, verso: st.verso, recipe: st.recipe}, thumbOf(result), st.media?.title || '', () => { st.dirty = false; sh.dlg.close(); openRevealer({id: st.id, onClose: o.onClose, onSaved: o.onSaved}); })) return; sh.status('saved'); o.onSaved?.(st.id); }
            catch (e) { sh.status('error'); toast(e.message, 'error'); }
        }
        const run = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message || String(e), 'error'); sh.busy(''); return null; } };
        const reopen = () => openRevealer({lu: st.lu, keepId: st.id, media: st.media, verso: st.verso, recipe: st.recipe, name: st.name, onClose: o.onClose});
        dlg.addEventListener('click', run(async e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if (d.oscCmd === 'close') return closeWith(sh, st, reopen);
            if (d.oscCmd === 'save') return save();
            if (d.oscCmd === 'export') { if (!need()) return; return ext.rtExportImage?.({title: sh.name() || st.name, render: full, mediaId: st.media.id, copyTitle: `${st.media.title || st.name} (${T('révélé')})`}); }
            if (d.oscCmd === 'send') { if (!need()) return; return ext.sendTo?.('image', {blob: await blobOf(await full())}, {anchor: b, title: `${st.media.title || st.name} (${T('révélé')})`, exclude: ['revealer']}); }
            if (d.rvPreset) { const p = PRESETS.find(x => x[0] === d.rvPreset); st.recipe = R.cleanRecipe(p[3]); changed(); drawUi(); return render(); }
            if (d.rvShow) { st.recipe.show = d.rvShow; if (d.rvShow === 'stains') st.recipe.stains = true; changed(); drawUi(); return schedule(); }
            if (d.rvSpace) { st.recipe.space = d.rvSpace; if (!st.recipe.dstretch) st.recipe.dstretch = 60; changed(); drawUi(); return schedule(); }
            switch (d.rv) {
                case 'reset': st.recipe = R.cleanRecipe({}); changed(); drawUi(); return render();
                case 'pick': { const m = cleanMedia(await pickImages(false, T('La photo de l’acte'), T('Une photo ou un scan : elle ne change pas, le résultat devient une nouvelle version.'))); if (!m) return; st.media = m; st.saved = null; orig = null; changed(); drawUi(); return render(); }
                case 'verso': { const m = cleanMedia(await pickImages(false, T('La photo du verso'), T('Le dos de la même feuille : elle est retournée (miroir) et posée sur le recto.'))); if (!m) return; st.verso = m; versoData = null; if (!st.recipe.bleed) st.recipe.bleed = 80; st.recipe.stains = true; changed(); drawUi(); return render(); }
                case 'noverso': st.verso = null; versoData = null; changed(); drawUi(); return render();
                case 'version': return saveVersion();
                case 'atelier': return toAtelier(b);
                default: return undefined;
            }
        }));
        const peek = on => { st.peek = on; if (orig && result) stage.setImage(on ? orig : result, true); };
        dlg.addEventListener('pointerdown', e => { if (e.target.closest('[data-rv="peek"]')) peek(true); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => dlg.addEventListener(ev, e => { if (st.peek && (ev !== 'pointerleave' || e.target.closest?.('[data-rv="peek"]'))) peek(false); }, true));
        dlg.addEventListener('input', e => {
            const t = e.target, k = t.dataset?.rvOpt; if (t.matches('[data-osc-name]')) { st.name = t.value; return changed(); } if (!k) return;
            if (k === 'loupe') { st.loupe = t.checked; setPref('reveal', {loupe: st.loupe}); return stage.draw(); }
            if (k === 'lsize') { st.lsize = Number(t.value); setPref('reveal', {lsize: st.lsize}); return stage.draw(); }
            st.recipe[k] = t.type === 'checkbox' ? t.checked : t.tagName === 'SELECT' ? t.value : Number(t.value);
            if ((k === 'faded' || k === 'bleed') && Number(t.value) > 0) { st.recipe.stains = true; $('[data-rv-opt="stains"]').checked = true; }
            st.recipe = R.cleanRecipe(st.recipe); changed(); schedule();
        });
        dlg.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
        dlg.addEventListener('cancel', e => { e.preventDefault(); closeWith(sh, st, reopen); });
        dlg.addEventListener('close', () => { stage.destroy(); dlg.remove(); o.onClose?.(); });
        drawUi(); if (st.id) sh.status('saved'); if (!o.id && st.media && (o.recipe || o.media)) st.dirty = !!o.recipe;
        await render();
        const tool = {state: st, stage, render, save, saveVersion, toAtelier, full, get result() { return result; }, get orig() { return orig; }, set: async r => { st.recipe = R.cleanRecipe({...st.recipe, ...r}); drawUi(); await render(); }};
        dlg._osc = tool; return tool;
    }

    /* ═════════════════════════ 📏 Mesurer sur une image ═════════════════════════ */
    /** toutes les unités : le mètre et ses voisins, puis les mesures anciennes d'une région (celles du Convertisseur d'autrefois) */
    function unitsFor(region) {
        const regs = window.LCNDA_AUTREFOIS?.regions?.() || [], R0 = regs.find(r => r.id === region) || regs.find(r => r.id === 'paris') || regs[0];
        const old = R0 ? R0.units.filter(u => u.kind === 'long' || u.kind === 'surf').map(u => ({id: `old:${R0.id}:${u.id}`, label: u.label, kind: u.kind, value: u.value, approx: u.approx, old: true})) : [];
        return {regions: regs.map(r => ({id: r.id, label: r.label})), region: R0?.id || '', units: [...E().METRIC.map(u => ({...u, label: u.label})), ...old], src: R0?.src || ''};
    }
    const CAL_PRESETS = [['A4h', '📄', 'Feuille A4 (hauteur)', 0.297], ['A4w', '📄', 'Feuille A4 (largeur)', 0.21], ['door', '🚪', 'Porte (≈ 2 m de haut)', 2.0], ['brick', '🧱', 'Brique (≈ 22 cm)', 0.22], ['reg', '📚', 'Registre paroissial (≈ 40 cm de haut, à vérifier)', 0.4], ['m', '📏', 'Mètre de couturière (1 m)', 1]];
    const TOOLS = [['hand', '✋', 'Déplacer la vue'], ['calib', '📐', 'Étalonner'], ['line', '╱', 'Longueur'], ['poly', '〰', 'Ligne brisée'], ['area', '⬠', 'Surface'], ['angle', '∠', 'Angle']];
    const SHAPE_ICON = {line: '╱', poly: '〰', area: '⬠', angle: '∠'};
    async function openMeasure(o = {}) {
        let rec = null;
        if (o.id) { try { rec = (await api('scan_tool_project', {id: o.id})).project; } catch (e) { return toast(e.message, 'error'); } }
        const pf = prefs().measure || {}, D = rec?.doc || {};
        const okPt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
        const st = {lu: o.lu || A().versionLue(rec?.rev), id: rec?.id || o.keepId || 0, name: rec?.name || o.name || T('Mesures'), media: cleanMedia(o.media || D.media), calib: (c => (c && okPt(c.a) && okPt(c.b) && c.m > 0 ? c : null))(o.calib || D.calib),
            shapes: (o.shapes || D.shapes || []).filter(s => SHAPE_ICON[s?.t] && Array.isArray(s.pts) && s.pts.every(okPt)).map(s => ({t: s.t, pts: s.pts, label: String(s.label || '').slice(0, 80)})),
            region: D.region || pf.region || 'paris', ulong: D.ulong || pf.ulong || 'm', usurf: D.usurf || pf.usurf || 'm2', tool: 'line', draft: null, sel: -1, drag: null, dirty: false, nat: 1};
        const bar = `${seg(TOOLS.map(([k, ic, l]) => ({on: k === st.tool, attrs: `data-ms-tool="${k}"`, html: `<span aria-hidden="true">${ic}</span> ${esc(T(l))}`, title: T(l)})), T('Outil'), 'data-tb="tools"')}
            <button type="button" class="button small" data-ms="finish" hidden>✓ ${esc(T('Finir'))}</button>
            <button type="button" class="icon-button small" data-ms="zoom-" title="${esc(T('Dézoomer'))}" aria-label="${esc(T('Dézoomer'))}">−</button><button type="button" class="icon-button small" data-ms="zoom+" title="${esc(T('Zoomer'))}" aria-label="${esc(T('Zoomer'))}">＋</button><button type="button" class="button small secondary" data-ms="fit">${esc(T('Tout voir'))}</button>`;
        const side = sec(T('L’image'), 'osc-ms-photo', `<p class="small" data-ms-title></p><div class="h-osc-row"><button type="button" class="button small secondary" data-ms="pick">🖼 ${esc(T('Choisir l’image…'))}</button><button type="button" class="button small secondary" data-ms="scan" title="${esc(T('Une photo prise de biais fausse les mesures : remets-la à plat d’abord'))}">📠 ${esc(T('Redresser dans le Scanner'))}</button></div>`)
            + sec(T('Étalonner'), 'osc-ms-cal', `<div class="h-osc-cal" data-ms-cal></div><div class="h-osc-row"><button type="button" class="button small" data-ms="calib">📐 ${esc(T('Étalonner (2 clics sur une longueur connue)'))}</button></div>`)
            + sec(T('Unités'), 'osc-ms-units', `<label class="h-osc-f">${esc(T('Mesures anciennes de'))}<select data-ms-opt="region"></select></label><label class="h-osc-f">${esc(T('Longueurs en'))}<select data-ms-opt="ulong"></select></label><label class="h-osc-f">${esc(T('Surfaces en'))}<select data-ms-opt="usurf"></select></label><p class="muted small" data-ms-src></p>`)
            + sec(T('Les mesures'), 'osc-ms-list', `<ul class="h-osc-meas" data-ms-list></ul><div class="h-osc-row"><button type="button" class="link-button" data-ms="clear">🗑 ${esc(T('Tout effacer'))}</button></div>`)
            + sec(T('Garder le résultat'), 'osc-ms-out', `<div class="h-osc-row"><button type="button" class="button small" data-ms="img">⤓ ${esc(T('L’image annotée'))}</button><button type="button" class="button small secondary" data-ms="rows">🧾 ${esc(T('Le tableau des mesures'))}</button></div>`);
        const sh = shell({key: 'measure', icon: '📏', name: st.name, placeholder: T('Nom'), bar, side});
        const {dlg, $} = sh;
        let img = null, U0 = unitsFor(st.region);
        const changed = () => { st.dirty = true; sh.status('dirty'); };
        const unit = id => U0.units.find(u => u.id === id);
        const mpp = () => (st.calib ? E().calibrate(st.calib.a, st.calib.b, st.calib.m) : 0);
        /** une valeur (m ou m²) dans l'unité choisie, plus le métrique ; une longueur ancienne aussi en toises, pieds, pouces */
        function fmt(m) {
            if (m.kind === 'angle') return `${nf(m.base, 1)}°`;
            if (!mpp()) return T('{n} pixels', {n: nf(m.px, 0)});
            const u = unit(m.kind === 'surf' ? st.usurf : st.ulong) || unit(m.kind === 'surf' ? 'm2' : 'm');
            const v = E().toUnit(m.base, u), d = u.old ? 2 : 3, dd = v && Math.abs(v) < 1 ? Math.min(6, Math.max(d, 1 - Math.floor(Math.log10(Math.abs(v))))) : d; // 0,0011 arpent, pas « 0 arpent »
            const main = `${nf(v, dd)} ${u.label.replace(/\s*\(.*$/, '')}${u.approx ? ' ≈' : ''}`;
            const metric = m.kind === 'surf' ? (m.base >= 10000 ? `${nf(m.base / 10000, 4)} ha` : `${nf(m.base, 2)} m²`) : (m.base < 1 ? `${nf(m.base * 100, 1)} cm` : `${nf(m.base, 3)} m`);
            let comp = '';
            if (m.kind === 'long' && u.old) { const fam = U0.units.filter(x => x.old && x.kind === 'long' && /^(toise|pied|pouce|ligne)$/.test(x.id.split(':')[2])); const c = E().compound(m.base, fam.filter(x => !/ligne$/.test(x.id))); if (c.length > 1) comp = c.map(x => `${nf(x.n, 1)} ${x.unit.label.replace(/\s*\(.*$/, '')}`).join(' '); }
            return [main, comp, u.old || u.id !== (m.kind === 'surf' ? 'm2' : 'm') ? metric : ''].filter(Boolean).join(' · ');
        }
        const k = () => st.nat; // pixels de l'image d'origine par pixel affiché
        const toNat = p => [p[0] * k(), p[1] * k()], toDisp = p => [p[0] / k(), p[1] / k()];
        const measureOf = s => E().measure(s, mpp());
        const stage = makeStage($('[data-osc-stage]'), {
            overlay: (g, sa) => drawShapes(g, p => sa.toScr(toDisp(p)), 1),
            down: (p, e, sa) => {
                const n = toNat(p), hit = hitPoint(n, 10 * k() / sa.scale);
                if (hit && st.tool !== 'calib' && !st.draft) { st.drag = hit; st.sel = hit.si; drawList(); return true; }
                if (st.tool === 'hand') return false;
                if (!st.draft) st.draft = {t: st.tool, pts: []};
                st.draft.pts.push(n); finishIfDone(); sa.draw(); return true;
            },
            move: (p, e, sa) => { if (!st.drag) return; const n = toNat(p); if (st.drag.si === -1) st.calib[st.drag.pi === 0 ? 'a' : 'b'] = n; else st.shapes[st.drag.si].pts[st.drag.pi] = n; sa.draw(); },
            up: () => { if (st.drag) { st.drag = null; changed(); drawCal(); drawList(); } },
            hover: (p, e, sa) => { if (st.draft) sa.draw(); },
            dbl: () => { if (st.draft && (st.draft.t === 'poly' || st.draft.t === 'area')) { st.draft.pts.pop(); finish(); return true; } return false; },
        });
        $('[data-osc-stage]').classList.toggle('is-tool', st.tool !== 'hand');
        function hitPoint(n, r) {
            if (st.calib) for (const [pi, q] of [st.calib.a, st.calib.b].entries()) if (Math.hypot(q[0] - n[0], q[1] - n[1]) < r) return {si: -1, pi};
            for (let si = st.shapes.length - 1; si >= 0; si--) { const pi = st.shapes[si].pts.findIndex(q => Math.hypot(q[0] - n[0], q[1] - n[1]) < r); if (pi >= 0) return {si, pi}; }
            return null;
        }
        const NEED = {calib: 2, line: 2, angle: 3};
        function finishIfDone() { const d = st.draft; $('[data-ms="finish"]').hidden = !(d && (d.t === 'poly' || d.t === 'area')); if (d && NEED[d.t] && d.pts.length >= NEED[d.t]) finish(); }
        async function finish() {
            const d = st.draft; st.draft = null; $('[data-ms="finish"]').hidden = true; if (!d) return;
            if (d.t === 'calib') { stage.draw(); return askCalib(d.pts[0], d.pts[1]); }
            if ((d.t === 'poly' && d.pts.length < 2) || (d.t === 'area' && d.pts.length < 3)) { stage.draw(); return toast(T('Il faut plus de points.'), 'error'); }
            st.shapes.push({t: d.t, pts: d.pts, label: ''}); st.sel = st.shapes.length - 1; changed(); drawList(); stage.draw();
        }
        function askCalib(a, b) {
            const longs = U0.units.filter(u => u.kind === 'long'), cur = st.calib || {};
            const dg = ext.openDialog({eyebrow: T('📏 MESURER'), title: T('Quelle est la longueur de ce trait ?'), submitLabel: T('Étalonner'),
                body: `<p class="muted">${esc(T('Une longueur connue posée à plat sur la photo : une règle, une feuille, une porte…'))}</p>
                    <div class="h-osc-presets">${CAL_PRESETS.map(([key, ic, l, m]) => `<button type="button" class="button small secondary" data-cal-preset="${m}">${ic} ${esc(T(l))}</button>`).join('')}</div>
                    <div class="h-osc-row" style="margin-top:12px"><label class="h-osc-f" style="flex:1 1 120px">${esc(T('Longueur'))}<input type="number" step="any" min="0" name="len" value="${esc(cur.len || '')}" required></label>
                    <label class="h-osc-f" style="flex:1 1 160px">${esc(T('Unité'))}<select name="unit">${longs.map(u => `<option value="${esc(u.id)}"${u.id === (cur.unit || 'cm') ? ' selected' : ''}>${esc(u.label)}</option>`).join('')}</select></label></div>`,
                onOpen: f => f.addEventListener('click', e => { const p = e.target.closest('[data-cal-preset]'); if (!p) return; f.querySelector('[name=len]').value = String(Number(p.dataset.calPreset) * 100); f.querySelector('[name=unit]').value = 'cm'; }),
                onSubmit: f => { const len = Number(String(f.querySelector('[name=len]').value).replace(',', '.')), u = unit(f.querySelector('[name=unit]').value);
                    if (!(len > 0) || !u) return UI().fail ? UI().fail(f.querySelector('[name=len]'), T('Écris une longueur plus grande que zéro.')) : false;
                    setCalib(a, b, len, u.id); }});
            return dg;
        }
        function setCalib(a, b, len, uid) { const u = unit(uid); if (!u) return; st.calib = {a, b, len, unit: uid, m: len * u.value}; changed(); drawCal(); drawList(); stage.draw(); }
        function drawShapes(g, P, scale) {
            const lw = 2 * scale, fs = Math.round(13 * scale), lab = (txt, at) => { g.font = `600 ${fs}px system-ui, sans-serif`; const w = g.measureText(txt).width + 8 * scale, h = fs + 6 * scale; g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(at[0] + 6 * scale, at[1] - h - 4 * scale, w, h); g.strokeStyle = '#111'; g.lineWidth = scale; g.strokeRect(at[0] + 6 * scale, at[1] - h - 4 * scale, w, h); g.fillStyle = '#111'; g.fillText(txt, at[0] + 10 * scale, at[1] - 7 * scale); };
            const path = (pts, closed) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p); i ? g.lineTo(...q) : g.moveTo(...q); }); if (closed) g.closePath(); };
            const dots = (pts, col) => pts.forEach(p => { const q = P(p); g.fillStyle = col; g.strokeStyle = '#111'; g.lineWidth = scale; g.beginPath(); g.arc(q[0], q[1], 4.5 * scale, 0, Math.PI * 2); g.fill(); g.stroke(); });
            g.save(); g.lineJoin = 'round';
            if (st.calib) { g.setLineDash([8 * scale, 5 * scale]); g.strokeStyle = '#e8590c'; g.lineWidth = lw; path([st.calib.a, st.calib.b]); g.stroke(); g.setLineDash([]); dots([st.calib.a, st.calib.b], '#e8590c'); const u = unit(st.calib.unit); lab(`📐 ${nf(st.calib.len, 3)} ${u?.label || ''}`, P(st.calib.b)); }
            st.shapes.forEach((s, i) => {
                const col = i === st.sel ? '#f5a623' : '#1f6feb', m = measureOf(s);
                g.strokeStyle = col; g.lineWidth = lw; path(s.pts, s.t === 'area'); if (s.t === 'area') { g.fillStyle = 'rgba(31,111,235,0.15)'; g.fill(); } g.stroke(); dots(s.pts, col);
                if (s.t === 'angle' && s.pts.length === 3) { const b = P(s.pts[1]), a1 = Math.atan2(P(s.pts[0])[1] - b[1], P(s.pts[0])[0] - b[0]), a2 = Math.atan2(P(s.pts[2])[1] - b[1], P(s.pts[2])[0] - b[0]); g.beginPath(); let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; g.arc(b[0], b[1], 22 * scale, a1, a1 + d, d < 0); g.stroke(); }
                const at = s.t === 'area' ? s.pts.reduce((acc, p) => [acc[0] + p[0] / s.pts.length, acc[1] + p[1] / s.pts.length], [0, 0]) : s.t === 'angle' ? s.pts[1] : s.pts[s.pts.length - 1];
                lab(`${s.label ? s.label + ' : ' : ''}${fmt(m)}`, P(at));
            });
            if (st.draft) { const hv = stage.hover ? toNat(stage.hover) : null, pts = hv ? [...st.draft.pts, hv] : st.draft.pts; g.setLineDash([5 * scale, 4 * scale]); g.strokeStyle = st.draft.t === 'calib' ? '#e8590c' : '#1f6feb'; g.lineWidth = lw; if (pts.length > 1) { path(pts, st.draft.t === 'area'); g.stroke(); } g.setLineDash([]); dots(st.draft.pts, '#fff'); }
            g.restore();
        }
        function drawCal() {
            const box = $('[data-ms-cal]'); const m = mpp();
            box.innerHTML = m ? `✓ ${esc(T('Étalonné : {len} {unit} = {px} pixels', {len: nf(st.calib.len, 3), unit: unit(st.calib.unit)?.label || '', px: nf(E().dist(st.calib.a, st.calib.b), 0)}))}<br><small class="muted">${esc(T('1 cm sur l’objet = {n} pixels de l’image', {n: nf(0.01 / m, 1)}))}</small>`
                : esc(T('Pas encore étalonné : trace un trait sur une longueur connue (📐), puis donne sa longueur. Sans étalonnage, les mesures sont en pixels.'));
        }
        function drawUnits() {
            U0 = unitsFor(st.region);
            const opt = (list, v) => list.map(u => `<option value="${esc(u.id)}"${u.id === v ? ' selected' : ''}>${esc(u.label)}${u.approx ? ' ≈' : ''}</option>`).join('');
            $('[data-ms-opt="region"]').innerHTML = U0.regions.map(r => `<option value="${esc(r.id)}"${r.id === U0.region ? ' selected' : ''}>${esc(r.label)}</option>`).join('') || `<option value="">${esc(T('(mesures anciennes non chargées)'))}</option>`;
            if (!unit(st.ulong)) st.ulong = 'm'; if (!unit(st.usurf)) st.usurf = 'm2';
            $('[data-ms-opt="ulong"]').innerHTML = opt(U0.units.filter(u => u.kind === 'long'), st.ulong);
            $('[data-ms-opt="usurf"]').innerHTML = opt(U0.units.filter(u => u.kind === 'surf'), st.usurf);
            $('[data-ms-src]').textContent = U0.src ? `${T('Source')} : ${U0.src}` : '';
        }
        function drawList() {
            $('[data-ms-title]').textContent = st.media ? `🖼 ${st.media.title || st.media.filename}` : T('Aucune image : choisis-en une.');
            $('[data-ms-list]').innerHTML = st.shapes.map((s, i) => `<li class="${i === st.sel ? 'is-on' : ''}" data-ms-i="${i}"><span aria-hidden="true">${SHAPE_ICON[s.t]}</span><input type="text" value="${esc(s.label)}" placeholder="${esc(T({line: 'Longueur', poly: 'Ligne brisée', area: 'Surface', angle: 'Angle'}[s.t]))} ${i + 1}" data-ms-label="${i}" maxlength="80" aria-label="${esc(T('Nom de la mesure'))}"><button type="button" class="icon-button small" data-ms-del="${i}" title="${esc(T('Supprimer'))}" aria-label="${esc(T('Supprimer'))}">🗑</button><span class="h-osc-val" data-ms-val="${i}">${esc(fmt(measureOf(s)))}</span></li>`).join('')
                || `<li class="muted small">${esc(T('Aucune mesure : choisis un outil (╱ 〰 ⬠ ∠) et clique sur l’image.'))}</li>`;
        }
        async function loadImage() {
            if (!st.media) { stage.setImage(null); sh.empty(T('Choisis une image (🖼 Choisir l’image…).')); return; }
            sh.empty(''); sh.busy(T('Chargement…'));
            try { const {im, prev} = await mediaImage(st.media); img = toCanvas(prev); st.nat = (im.naturalWidth || im.width) / prev.width; stage.setImage(img); }
            catch (e) { toast(e.message, 'error'); } finally { sh.busy(''); }
        }
        /** l'image annotée en grande taille */
        async function annotated() {
            const {im} = await mediaImage(st.media), d = dataOf(im, 4000), c = toCanvas(d), g = c.getContext('2d'), f = d.width / (im.naturalWidth || im.width), sc = Math.max(1, d.width / 1200);
            drawShapes(g, p => [p[0] * f, p[1] * f], sc); return c;
        }
        const rows = () => [[T('Mesure'), T('Sorte'), T('Valeur'), T('En mètres (ou m², degrés)')], ...st.shapes.map((s, i) => { const m = measureOf(s); return [s.label || `${T({line: 'Longueur', poly: 'Ligne brisée', area: 'Surface', angle: 'Angle'}[s.t])} ${i + 1}`, T({line: 'Longueur', poly: 'Ligne brisée', area: 'Surface', angle: 'Angle'}[s.t]), fmt(m), m.kind === 'angle' ? nf(m.base, 1) : mpp() ? nf(m.base, 4) : '']; })];
        async function save() {
            st.name = sh.name() || st.name; sh.status('saving');
            try { if (!await saveProject('measure', st, {media: st.media, calib: st.calib, shapes: st.shapes, region: st.region, ulong: st.ulong, usurf: st.usurf}, img ? thumbOf(img) : '', [st.media?.title, A().plural ? A().plural(st.shapes.length, 'mesure prise', 'mesures prises') : ''].filter(Boolean).join(' · '), () => { st.dirty = false; sh.dlg.close(); openMeasure({id: st.id, onClose: o.onClose, onSaved: o.onSaved}); })) return; sh.status('saved'); o.onSaved?.(st.id); }
            catch (e) { sh.status('error'); toast(e.message, 'error'); }
        }
        const need = () => { if (st.media) return true; toast(T('Choisis d’abord une image.'), 'error'); return false; };
        const run = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message || String(e), 'error'); sh.busy(''); return null; } };
        const reopen = () => openMeasure({lu: st.lu, keepId: st.id, media: st.media, shapes: st.shapes, calib: st.calib, name: st.name, onClose: o.onClose});
        const setTool = t => { st.tool = t; st.draft = null; segOn(dlg, '[data-ms-tool]', t, 'msTool'); $('[data-osc-stage]').classList.toggle('is-tool', t !== 'hand'); $('[data-ms="finish"]').hidden = true;
            sh.hint({calib: T('Clique aux deux bouts d’une longueur connue (règle, feuille, porte…).'), line: T('Deux clics : le début et la fin.'), poly: T('Un clic par point ; double-clic ou « ✓ Finir » pour terminer.'), area: T('Un clic par coin ; double-clic ou « ✓ Finir » pour fermer la surface.'), angle: T('Trois clics : un bout, le sommet, l’autre bout.')}[t] || ''); stage.draw(); };
        dlg.addEventListener('click', run(async e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if (d.oscCmd === 'close') return closeWith(sh, st, reopen);
            if (d.oscCmd === 'save') return save();
            if (d.oscCmd === 'export') { if (!need()) return; return menu(b, [{icon: '🖼', label: T('L’image annotée (PNG, JPG…)'), run: () => ext.rtExportImage?.({title: sh.name() || st.name, render: annotated, mediaId: st.media.id, copyTitle: `${st.media.title || st.name} (${T('mesures')})`})},
                {icon: '🧾', label: T('Le tableau des mesures (Tableur)'), run: () => ext.sendTo?.('rows', {rows: rows(), name: sh.name() || st.name}, {to: 'sheet', anchor: b, title: st.name})}], T('Exporter')); }
            if (d.oscCmd === 'send') { if (!need()) return; return menu(b, [{icon: '🖼', label: T('L’image annotée'), run: run(async () => ext.sendTo?.('image', {blob: await blobOf(await annotated(), 'image/png')}, {anchor: b, title: `${st.media.title || st.name} (${T('mesures')})`, exclude: ['measure']}))},
                {icon: '🧾', label: T('Le tableau des mesures'), run: () => ext.sendTo?.('rows', {rows: rows(), name: sh.name() || st.name}, {anchor: b, title: st.name})}], T('Envoyer vers…')); }
            if (d.msTool) return setTool(d.msTool);
            if (d.msDel) { const i = Number(d.msDel), gone = st.shapes.splice(i, 1)[0]; st.sel = -1; changed(); drawList(); stage.draw(); if (A().undoToast) A().undoToast(T('Mesure effacée'), {undo: () => { st.shapes.splice(i, 0, gone); drawList(); stage.draw(); }}); return; }
            const li = e.target.closest('[data-ms-i]'); if (li && !d.msDel) { st.sel = Number(li.dataset.msI); drawList(); stage.draw(); }
            switch (d.ms) {
                case 'finish': return finish();
                case 'zoom-': return stage.zoom(1 / 1.25);
                case 'zoom+': return stage.zoom(1.25);
                case 'fit': return stage.fit();
                case 'calib': return setTool('calib');
                case 'pick': { const m = cleanMedia(await pickImages(false, T('L’image à mesurer'), T('Une photo prise bien de face (ou redressée dans le Scanner), avec une longueur connue dedans.'))); if (!m) return; st.media = m; changed(); drawList(); return loadImage(); }
                case 'scan': return need() ? openScanner({media: st.media}) : null;
                case 'clear': { if (!st.shapes.length) return; const before = st.shapes; st.shapes = []; st.sel = -1; changed(); drawList(); stage.draw(); if (A().undoToast) A().undoToast(T('Mesures effacées'), {undo: () => { st.shapes = before; drawList(); stage.draw(); }}); return; }
                case 'img': return need() ? ext.rtExportImage?.({title: sh.name() || st.name, render: annotated, mediaId: st.media.id, copyTitle: `${st.media.title || st.name} (${T('mesures')})`}) : null;
                case 'rows': return ext.sendTo?.('rows', {rows: rows(), name: sh.name() || st.name}, {anchor: b, title: st.name});
                default: return undefined;
            }
        }));
        dlg.addEventListener('input', e => {
            const t = e.target; if (t.matches('[data-osc-name]')) { st.name = t.value; return changed(); }
            if (t.dataset.msLabel !== undefined) { st.shapes[Number(t.dataset.msLabel)].label = t.value.slice(0, 80); changed(); return stage.draw(); }
        });
        dlg.addEventListener('change', e => {
            const t = e.target, k0 = t.dataset?.msOpt; if (!k0) return;
            st[k0] = t.value; if (k0 === 'region') { drawUnits(); } setPref('measure', {region: st.region, ulong: st.ulong, usurf: st.usurf}); changed(); drawList(); stage.draw();
        });
        dlg.addEventListener('keydown', e => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); return save(); }
            if (e.target.matches('input, select, textarea')) return;
            if (e.key === 'Enter' && st.draft) { e.preventDefault(); finish(); }
            if (e.key === 'Escape' && st.draft) { e.preventDefault(); e.stopPropagation(); st.draft = null; $('[data-ms="finish"]').hidden = true; stage.draw(); }
            if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel >= 0) { e.preventDefault(); dlg.querySelector(`[data-ms-del="${st.sel}"]`)?.click(); }
        });
        dlg.addEventListener('cancel', e => { e.preventDefault(); if (st.draft) { st.draft = null; stage.draw(); return; } closeWith(sh, st, reopen); });
        dlg.addEventListener('close', () => { stage.destroy(); dlg.remove(); o.onClose?.(); });
        drawUnits(); drawCal(); drawList(); setTool(st.tool); if (st.id) sh.status('saved'); if (o.shapes?.length) changed();
        await loadImage();
        const tool = {state: st, stage, save, fmt, measureOf, setCalib, unitsFor: () => U0, rows, annotated, setTool, addShape: (t, pts, label = '') => { st.shapes.push({t, pts, label}); changed(); drawList(); stage.draw(); return measureOf(st.shapes.at(-1)); }, fmtOf: i => fmt(measureOf(st.shapes[i]))};
        dlg._osc = tool; return tool;
    }

    /* ═════════ Les portes : Outils de modification, Envoyer vers… ═════════ */
    ext.outilsScan = {openScanner, openRevealer, openMeasure, unitsFor};
    ext.openDocScanner = openScanner; ext.openRevealer = openRevealer; ext.openImageMeasure = openMeasure;
    const rowsOf = async kind => ((await api('scan_tool_projects', {kind})).items || []).map(p => ({id: p.id, name: p.name, date: p.updated_at, info: p.info || '',
        thumb: p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : `<span class="h-et-ico">${{scan: '📠', reveal: '🔦', measure: '📏'}[kind]}</span>`}));
    const remove = async id => { const r = await post('scan_tool_write', {op: 'delete', id}), tok = (r?.result || r)?.undo; return tok ? {undo: async () => { const x = await post('restore_project', {undo: tok}); return x?.result || x; }} : null; };
    const rename = (id, name) => post('scan_tool_write', {op: 'rename', id, name});
    ext.editToolsExtra = ext.editToolsExtra || [];
    [{key: 'scanner', icon: '📠', label: 'Scanner de documents', what: 'scan', kind: 'scan', open: openScanner, createLabel: '＋ Nouveau scan'},
        {key: 'revealer', icon: '🔦', label: 'Révélateur d’acte', what: 'révélateur', kind: 'reveal', open: openRevealer, createLabel: '＋ Révéler un acte'},
        {key: 'measure', icon: '📏', label: 'Mesurer sur une image', what: 'mesure', kind: 'measure', open: openMeasure, createLabel: '＋ Nouvelle mesure'}].forEach(t => {
        if (ext.editToolsExtra.some(x => x.key === t.key)) return;
        ext.editToolsExtra.push({key: t.key, icon: t.icon, label: t.label, what: t.what, createLabel: t.createLabel, undo: true, rename, remove,
            load: () => rowsOf(t.kind), open: (id, again) => t.open({id, onClose: again}), create: again => t.open({onClose: again})});
    });
})();
