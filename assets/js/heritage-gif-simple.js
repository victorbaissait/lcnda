/* LCNDA — 🎞 GIF simple (Montage vidéo, mode simple) : quelques photos des Médias qui tournent en boucle, sans timeline.
 * Réglages : durée de chaque photo (vitesse), aller-retour, fondu entre les photos, en boucle ou une seule fois, un texte (haut ou bas,
 * couleur, police du sélecteur commun — les écritures d'ancêtres comprises), la taille et la forme. Le fichier est fabriqué par
 * l'encodeur GIF déjà dans l'app (ext.animExport.gif, heritage-anim-export.js : palette commune, LZW, boucle NETSCAPE2.0).
 * Les GIF ne vont pas dans les Médias (JPG, PNG, WebP seulement) : ils se téléchargent ; « 🎬 Montage complet » envoie les photos au Montage.
 * Projets « 📂 Mes GIF » : lib/outils_docs.php (kind « gif ») ; ouvrir, renommer, supprimer (↶ Annuler).
 * Entrées : Outils de modification → onglet 🎬 Montage vidéo → « 🎞 GIF simple » ; 📤 Envoyer vers… (des images).
 *   ext.openGifSimple({id?, medias?, onClose?}) ; ext.gifSimple = {frameList, makeGif}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const F = () => window.LCNDA_FONTS;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const toast = (...a) => A().toast(...a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    const PREF = 'genealogie-gif-simple'; // les derniers réglages (durée, taille, forme, aller-retour, fondu, texte)
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const loadImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(T('Image illisible.'))); i.src = src; });
    const SHAPES = [['photo', 'Comme la 1re photo'], ['square', 'Carré'], ['43', '4:3'], ['169', '16:9'], ['916', 'Vertical 9:16']];
    const defaults = () => { const p = prefs(); return {v: 1, frames: [], dur: Number(p.dur) || 0.8, boomerang: !!p.boomerang, fade: !!p.fade, loop: p.loop !== false, width: Number(p.width) || 480, shape: p.shape || 'photo',
        text: '', textPos: p.textPos || 'bottom', textColor: p.textColor || '#ffffff', font: p.font || 'georgia'}; };

    /** l'ordre des images : les photos, puis en sens inverse si aller-retour (sans répéter les deux bouts) */
    const frameList = (n, boomerang) => { const a = Array.from({length: n}, (_, i) => i); return boomerang && n > 2 ? [...a, ...a.slice(1, -1).reverse()] : boomerang && n === 2 ? [0, 1] : a; };
    const sizeOf = (G, first) => { const w = clamp(Math.round(G.width) || 480, 120, 960); const r = {square: 1, 43: 3 / 4, 169: 9 / 16, 916: 16 / 9}[G.shape] ?? (first ? first.naturalHeight / first.naturalWidth : 3 / 4); const h = clamp(Math.round(w * r), 80, 1280); return {w: w - (w % 2), h: h - (h % 2)}; };
    function paint(g, w, h, im, G, alpha = 1) {
        if (!im) return; const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
        g.globalAlpha = alpha; g.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); g.globalAlpha = 1;
    }
    function caption(g, w, h, G) {
        if (!G.text) return; const st = F()?.stack?.(G.font) || 'Georgia,serif'; let sz = Math.round(h * 0.11);
        do { g.font = `700 ${sz}px ${st}`; if (g.measureText(G.text).width <= w * 0.92) break; sz--; } while (sz > 8);
        g.textAlign = 'center'; g.textBaseline = G.textPos === 'top' ? 'top' : 'bottom'; const y = G.textPos === 'top' ? h * 0.05 : h * 0.95;
        g.lineWidth = Math.max(2, sz / 7); g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineJoin = 'round'; g.strokeText(G.text, w / 2, y); g.fillStyle = G.textColor; g.fillText(G.text, w / 2, y);
    }
    /** fabrique le GIF → {blob, frames, w, h} */
    async function makeGif(G, {width} = {}) {
        const EX = ext.animExport; if (!EX?.gif) throw new Error(T('Le fabricant de GIF n’est pas chargé.'));
        if (!G.frames.length) throw new Error(T('Ajoute d’abord quelques photos.'));
        const imgs = await Promise.all(G.frames.map(f => loadImg(mediaUrl(f.filename)).catch(() => null)));
        try { await document.fonts?.load?.(`20px ${F()?.stack?.(G.font) || 'Georgia'}`); } catch (_) {}
        const {w, h} = sizeOf({...G, width: width || G.width}, imgs.find(Boolean));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true});
        const order = frameList(imgs.length, G.boomerang), out = [];
        const grab = () => out.push(new Uint8ClampedArray(g.getImageData(0, 0, w, h).data));
        const draw = (a, b, t) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); paint(g, w, h, imgs[a], G); if (b != null && t > 0) paint(g, w, h, imgs[b], G, t); caption(g, w, h, G); };
        let delay;
        if (!G.fade) { order.forEach(i => { draw(i); grab(); }); delay = clamp(Math.round(G.dur * 100), 2, 1000); }
        else { // 10 images par seconde : la photo tenue, puis 4 images de fondu vers la suivante
            delay = 10; const hold = clamp(Math.round(G.dur * 10), 1, 50), steps = 4;
            order.forEach((i, j) => { const nx = order[(j + 1) % order.length]; for (let k = 0; k < hold; k++) { draw(i); grab(); } if (G.loop || j < order.length - 1) for (let s = 1; s <= steps; s++) { draw(i, nx, s / (steps + 1)); grab(); } });
            if (out.length > 400) throw new Error(T('Trop d’images pour un GIF : moins de photos, ou plus court.'));
        }
        const bytes = EX.gif({w, h, frames: out, delay, loop: !!G.loop});
        return {blob: new Blob([bytes], {type: 'image/gif'}), frames: out.length, w, h, bytes};
    }

    const ensureCss = () => { if (document.getElementById('h-gif-css')) return; const st = document.createElement('style'); st.id = 'h-gif-css'; st.textContent = `
.h-gif-dlg{width:min(1000px,96vw);max-width:96vw;padding:0}
.h-gif-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px;border-bottom:2px solid var(--ink,#111)}
.h-gif-top .ui-topbar-name{flex:1 1 160px;min-width:0;font-weight:700}
.h-gif-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-gif-body{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;padding:12px}
.h-gif-prev{display:flex;align-items:center;justify-content:center;min-height:200px;background:var(--paper,#f4f1ea);border:1px solid var(--line,#999);padding:12px}
.h-gif-prev img{max-width:100%;height:auto;border:1px solid #000;box-shadow:4px 4px 0 var(--blue,#2f6fed)}
.h-gif-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.h-gif-box{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:3px 3px 0 var(--blue,#2f6fed)}
:root[data-theme="dark"] .h-gif-box{background:#242424;color:#e8e8e8}:root[data-theme="dark"] .h-gif-prev{background:#1a1a1a}
.h-gif-box h4{margin:0;font-size:14px}
.h-gif-box label{display:flex;flex-direction:column;gap:4px;font-size:13px}
.h-gif-box label.checkbox-line{flex-direction:row;align-items:center;gap:6px}
.h-gif-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.h-gif-row>label{flex:1 1 100px;min-width:0}
.h-gif-box select,.h-gif-box input[type=text]{width:100%;min-width:0;box-sizing:border-box}
.h-gif-list{display:flex;flex-direction:column;gap:4px;list-style:none;margin:0;padding:0}
.h-gif-list li{display:flex;align-items:center;gap:6px;border:1px solid var(--line,#999);padding:2px 4px;min-width:0}
.h-gif-list img{width:40px;height:40px;object-fit:cover;flex:none}
/* le titre d'une photo (enfant direct) : sur une ligne ; pas le texte de « Aucune photo », qui sinon débordait de la fenêtre */
.h-gif-list li.is-empty>*{flex:1;min-width:0}
.h-gif-list li>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
@media (max-width:820px){.h-gif-body{grid-template-columns:minmax(0,1fr)}}
`; document.head.appendChild(st); };

    async function openGifSimple(opts = {}) {
        const lu = A().versionLue(); // 🔁 le même GIF dans deux fenêtres
        ensureCss();
        let G = defaults(), id = 0, name = T('GIF'), url = '', last = null, dirty = false, tm = 0, run = 0;
        if (opts.id) { try { const r = (await api('tool_doc', {id: opts.id})).doc; G = {...G, ...(r.data || {})}; id = r.id; name = r.name; lu.rev = r.rev || ''; } catch (e) { return toast(e.message, 'error'); } }
        if (Array.isArray(opts.medias)) G.frames = opts.medias.filter(m => m?.filename).slice(0, 40).map(m => ({mediaId: Number(m.id) || 0, filename: m.filename, title: m.title || ''}));
        document.querySelector('dialog.h-gif-dlg')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-gif-dlg'; dlg.dataset.noFoot = '1';
        const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
        dlg.innerHTML = `<div class="h-gif-top"><span class="ui-topbar-icon" aria-hidden="true">🎞</span><input class="ui-topbar-name" data-gif-name maxlength="160" aria-label="${esc(T('Nom du GIF'))}">
            <div class="h-gif-bar" data-tbg="gif-tools" data-tbg-label="${esc(T('Barre du GIF'))}">
                <button type="button" class="button small" data-gif-cmd="download">⤓ ${esc(T('Télécharger le GIF'))}</button>
                <button type="button" class="button small secondary" data-gif-cmd="save">💾 ${esc(T('Enregistrer'))}</button>
                <button type="button" class="button small secondary" data-gif-cmd="mine">📂 ${esc(T('Mes GIF'))}</button>
                <button type="button" class="button small secondary" data-gif-cmd="montage" title="${esc(T('Les mêmes photos dans le Montage vidéo, avec la timeline'))}">🎬 ${esc(T('Montage complet'))}</button>
                ${ext.gifMaker ? `<button type="button" class="button small secondary" data-gif-cmd="maker" title="${esc(T('Les mêmes photos dans le Faiseur de GIF : une durée par image, vidéo, effets, WebP, APNG…'))}">⚙️ ${esc(T('Faiseur de GIF'))}</button>` : ''}
                ${ext.tbButton ? ext.tbButton('gif') : ''}</div>
            <span class="spacer"></span><button type="button" class="icon-button" data-gif-cmd="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="h-gif-body"><div><div class="h-gif-prev" data-gif-prev></div><p class="muted small" data-gif-info></p></div>
            <form class="h-gif-side" data-gif-form data-lc-nosubmit>
                <div class="h-gif-box"><h4>${esc(T('Les photos'))}</h4><ol class="h-gif-list" data-gif-list></ol><button type="button" class="button small secondary" data-gif-cmd="add">＋ ${esc(T('Ajouter des photos…'))}</button></div>
                <div class="h-gif-box"><h4>${esc(T('Animation'))}</h4>
                    <label>${esc(T('Durée de chaque photo'))} <output data-gif-durv></output><input type="range" name="dur" min="0.1" max="4" step="0.1"></label>
                    <label class="checkbox-line"><input type="checkbox" name="boomerang"> ${esc(T('Aller-retour'))}</label>
                    <label class="checkbox-line"><input type="checkbox" name="fade"> ${esc(T('Fondu entre les photos'))}</label>
                    <label class="checkbox-line"><input type="checkbox" name="loop"> ${esc(T('En boucle'))}</label>
                    <div class="h-gif-row"><label>${esc(T('Largeur'))}<select name="width">${opt([[240, '240 px'], [320, '320 px'], [480, '480 px'], [640, '640 px'], [800, '800 px']], G.width)}</select></label><label>${esc(T('Forme'))}<select name="shape">${opt(SHAPES, G.shape)}</select></label></div></div>
                <div class="h-gif-box"><h4>${esc(T('Texte'))}</h4><input type="text" name="text" maxlength="60" aria-label="${esc(T('Texte sur le GIF'))}" placeholder="${esc(T('Un texte sur le GIF (facultatif)'))}">
                    <div class="h-gif-row"><label>${esc(T('Place'))}<select name="textPos">${opt([['bottom', 'En bas'], ['top', 'En haut']], G.textPos)}</select></label><label>${esc(T('Couleur'))}<span data-gif-color></span></label></div>
                    <label>${esc(T('Police'))}${F()?.options ? `<select name="font" data-gif-font>${F().options(G.font, {format: 'key'})}</select>` : '<select name="font"><option value="georgia">Georgia</option></select>'}</label></div>
            </form></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), form = $('[data-gif-form]');
        $('[data-gif-name]').value = name;
        const col = UI()?.colorField ? UI().colorField({name: 'textColor', value: G.textColor, compact: true}) : Object.assign(document.createElement('input'), {type: 'color', name: 'textColor', value: G.textColor}); $('[data-gif-color]').replaceWith(col);
        F()?.enhance?.(form.querySelector('[data-gif-font]'));
        const sync = () => { const f = form.elements; f.dur.value = G.dur; f.boomerang.checked = G.boomerang; f.fade.checked = G.fade; f.loop.checked = G.loop; f.width.value = G.width; f.shape.value = G.shape; f.text.value = G.text; f.textPos.value = G.textPos; f.font.value = G.font; $('[data-gif-durv]').textContent = T('{s} s', {s: String(G.dur).replace('.', ',')}); };
        const drawList = () => { $('[data-gif-list]').innerHTML = G.frames.length ? G.frames.map((f, i) => `<li><img src="${esc(mediaUrl(f.filename))}" alt=""><span title="${esc(f.title)}">${esc(f.title || T('Photo {n}', {n: i + 1}))}</span><button type="button" class="icon-button small" data-gif-up="${i}" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-gif-down="${i}" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre'))}">↓</button><button type="button" class="icon-button small" data-gif-del="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer'))}">×</button></li>`).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucune photo : « ＋ Ajouter des photos… »'))}</li>`; };
        const preview = () => { clearTimeout(tm); tm = setTimeout(async () => { const my = ++run; const box = $('[data-gif-prev]');
            if (!G.frames.length) { box.innerHTML = `<p class="muted">${esc(T('Ajoute quelques photos : elles tourneront ici.'))}</p>`; $('[data-gif-info]').textContent = ''; return; }
            try { const r = await makeGif(G, {width: Math.min(G.width, 360)}); if (my !== run) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); last = r; box.innerHTML = `<img alt="${esc(T('Aperçu du GIF'))}" src="${url}">`;
                $('[data-gif-info]').textContent = T('{n} images · {kb} Ko pour l’aperçu · {loop}', {n: r.frames, kb: Math.max(1, Math.round(r.blob.size / 1024)), loop: G.loop ? T('en boucle') : T('une seule fois')}); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; } }, 220); };
        const changed = () => { dirty = true; try { localStorage.setItem(PREF, JSON.stringify({dur: G.dur, boomerang: G.boomerang, fade: G.fade, loop: G.loop, width: G.width, shape: G.shape, textPos: G.textPos, textColor: G.textColor, font: G.font})); } catch (_) {} preview(); };
        sync(); drawList(); preview();
        const save = async () => { name = ($('[data-gif-name]').value || '').trim() || T('GIF'); let thumb = ''; try { const im = await loadImg(mediaUrl(G.frames[0].filename)); const c = document.createElement('canvas'); c.width = 160; c.height = 120; paint(c.getContext('2d'), 160, 120, im, G); thumb = c.toDataURL('image/jpeg', 0.7); } catch (_) {}
            const mark = dirty = dirty && {}; // ce qui change pendant l'envoi remplace cette marque : il reste à enregistrer
            const r = await lu.save({id: () => id, name: () => name, send: (i, n, more) => post('tool_doc_write', {op: 'save', id: i, kind: 'gif', name: n, data: G, thumb, ...more}), adopt: (i, n) => { name = n; $('[data-gif-name]').value = n; }, reopen: () => { dirty = false; const keep = id; dlg.close(); openGifSimple({...opts, id: keep}); }}); if (!r) return; id = (r?.result || r).id; if (dirty === mark) dirty = false; toast(T('GIF enregistré.')); };
        const mine = async anchor => {
            const docs = (await api('tool_docs', {kind: 'gif'})).docs || [];
            const items = docs.map(d => ({icon: '🎞', label: `${d.name} · ${d.info}`, run: () => openGifSimple({id: d.id, onClose: opts.onClose})}));
            if (id) items.push('-', {icon: '✎', label: T('Renommer ce GIF…'), run: async () => { const n = await A().askText({title: T('Renommer le projet'), message: T('Nouveau nom :'), value: name, okLabel: T('Renommer')}); if (!n?.trim()) return; await post('tool_doc_write', {op: 'rename', id, name: n.trim()}); name = n.trim(); $('[data-gif-name]').value = name; toast(T('Projet renommé.')); }},
                {icon: '🗑', label: T('Supprimer ce GIF'), run: async () => { const r = await post('tool_doc_write', {op: 'delete', id}), tok = (r?.result || r)?.undo, was = id; id = 0; A().undoToast ? A().undoToast(T('Projet « {name} » supprimé', {name}), {undo: async () => { if (tok) await post('restore_project', {undo: tok}); id = was; }}) : toast(T('Projet supprimé.')); }});
            if (!items.length) return toast(T('Aucun GIF enregistré pour l’instant.'));
            UI()?.menuAt ? UI().menuAt(anchor, items, {title: T('Mes GIF')}) : items[0].run();
        };
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            try {
                if (d.gifUp || d.gifDown) { const i = Number(d.gifUp ?? d.gifDown), j = d.gifUp != null ? i - 1 : i + 1; if (j < 0 || j >= G.frames.length) return; [G.frames[i], G.frames[j]] = [G.frames[j], G.frames[i]]; drawList(); return changed(); }
                if (d.gifDel != null) { const i = Number(d.gifDel), f = G.frames.splice(i, 1)[0]; drawList(); changed(); if (A().undoToast) A().undoToast(T('Photo retirée du GIF'), {undo: () => { G.frames.splice(i, 0, f); drawList(); changed(); }}); return; }
                const k = d.gifCmd; if (!k) return;
                if (k === 'close') return dlg.close();
                if (k === 'add') { const P = window.LCNDA_PICKER || A(); const list = await P.openMediaPicker?.({types: ['image'], multiple: true, eyebrow: T('GIF SIMPLE'), title: T('Les photos du GIF'), okLabel: T('Ajouter')}); if (!list?.length) return; list.slice(0, 40 - G.frames.length).forEach(m => G.frames.push({mediaId: Number(m.id) || 0, filename: m.filename, title: m.title || ''})); drawList(); return changed(); }
                if (k === 'maker') { const imgs = G.frames.map(f => ({src: mediaUrl(f.filename), name: f.title, mediaId: f.mediaId, dur: G.dur})); dlg.close(); return ext.gifMaker.open({images: imgs, text: G.text ? {mode: 'caption', top: '', bottom: G.text} : undefined}); } // 🎞 app-petits-outils-gif.js
                if (k === 'save') return save();
                if (k === 'mine') return mine(b);
                if (k === 'montage') { if (!G.frames.length) throw new Error(T('Ajoute d’abord quelques photos.')); return ext.sendTo?.('images', {medias: G.frames.map(f => ({id: f.mediaId, filename: f.filename, title: f.title}))}, {to: 'montage-new', title: name}); }
                if (k === 'download') { b.disabled = true; try { const r = await makeGif(G); const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = (($('[data-gif-name]').value || 'gif').trim().normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'gif') + '.gif'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); last = r; } finally { b.disabled = false; } }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        form.addEventListener('input', e => {
            const t = e.target; if (!t.name) return;
            if (t.name === 'dur') G.dur = clamp(Number(t.value) || 0.8, 0.1, 4); else if (['boomerang', 'fade', 'loop'].includes(t.name)) G[t.name] = t.checked; else if (t.name === 'width') G.width = Number(t.value) || 480; else if (['shape', 'text', 'textPos', 'textColor', 'font'].includes(t.name)) G[t.name] = t.value;
            sync(); changed();
        });
        $('[data-gif-name]').addEventListener('input', () => { dirty = true; });
        dlg.addEventListener('close', () => { clearTimeout(tm); if (url) URL.revokeObjectURL(url); dlg.remove(); opts.onClose?.(); });
        dlg.showModal(); ext.tbApply?.(dlg, 'gif');
        dlg._gif = {get state() { return G; }, make: o => makeGif(G, o), save, get id() { return id; }, get last() { return last; }, get dirty() { return dirty; }};
        return dlg;
    }
    ext.openGifSimple = openGifSimple;
    ext.gifSimple = {frameList, makeGif};
    // l'onglet 🎬 Montage vidéo des Outils de modification : « 🎞 GIF simple » (heritage-edittools.js lit ext.montageExtraHtml / ext.montageExtra)
    ext.montageExtraHtml = () => `<button type="button" class="button secondary" data-et-x="gifsimple" title="${esc(T('Quelques photos qui tournent en boucle : vitesse, aller-retour, texte, taille'))}">🎞 ${esc(T('GIF simple'))}</button>`;
    ext.montageExtra = (k, again) => (k === 'gifsimple' ? openGifSimple({onClose: again}) : null);
})();
