/* LCNDA — ⬛ Caviardage avant de partager : cacher pour de bon une partie d'une image (une adresse, un visage d'enfant vivant,
 * un numéro, une signature) avant de l'envoyer ou de l'imprimer.
 *  - les zones se dessinent à la main (rectangles), chacune en ⬛ noir (le plus sûr), ◌ flou fort ou ▦ pixels ; jamais de détection
 *    automatique ni en ligne ;
 *  - VRAI caviardage : les pixels sous la zone sont remplacés dans l'image enregistrée (le flou part d'une image déjà réduite en
 *    gros carrés : on ne peut pas « déflouter ») ; l'image est réencodée, donc ses métadonnées (appareil, date, GPS…) partent aussi ;
 *  - trois portes : 🎚️ Retouche (menu Image → « ⬛ Caviarder avant de partager… » : un calque « Caviardage » au-dessus, l'original
 *    reste dessous dans le projet, l'export l'aplatit), ⚙️ Traitements par lot (carte « ⬛ Caviarder », mêmes zones sur chaque image),
 *    📄 Éditeur de PDF (la page caviardée devient une image : le texte dessous n'existe plus) ; et 📤 « Envoyer vers… » (une image).
 *   ext.redactCanvas(canvas, zones) → la même toile, caviardée ; zones : [{x, y, w, h (de 0 à 1), m: 'black'|'blur'|'pixel'}]
 *   ext.redactEditor(host, {image, zones, mode, onChange}) → {zones(), setMode(m), undo(), clear(), destroy()}
 *   ext.openRedact({media | blob, title}) : la fenêtre « ⬛ Caviarder une image » (nouvelle version, copie, ⤓, 📤).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const KEY = 'genealogie-caviardage';
    const MODES = [['black', '⬛', 'Noir (le plus sûr)'], ['blur', '◌', 'Flou fort'], ['pixel', '▦', 'Gros pixels']];
    const lastMode = () => { try { const m = JSON.parse(localStorage.getItem(KEY) || '{}').mode; return MODES.some(x => x[0] === m) ? m : 'black'; } catch (_) { return 'black'; } };
    const saveMode = m => { try { localStorage.setItem(KEY, JSON.stringify({mode: m})); } catch (_) {} };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════ le calcul : les pixels sous chaque zone sont remplacés ═════ */
    function mosaic(g, x, y, w, h, block) {
        const id = g.getImageData(x, y, w, h), d = id.data;
        for (let by = 0; by < h; by += block) for (let bx = 0; bx < w; bx += block) {
            const bw = Math.min(block, w - bx), bh = Math.min(block, h - by); let r = 0, gg = 0, b = 0, a = 0, n = 0;
            for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) { const k = ((by + yy) * w + bx + xx) * 4; r += d[k]; gg += d[k + 1]; b += d[k + 2]; a += d[k + 3]; n++; }
            r /= n; gg /= n; b /= n; a /= n;
            for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) { const k = ((by + yy) * w + bx + xx) * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = a; }
        }
        g.putImageData(id, x, y);
    }
    function redactCanvas(c, zones) {
        const W = c.width, H = c.height, g = c.getContext('2d', {willReadFrequently: true});
        for (const z of zones || []) {
            const x = Math.floor(clamp(z.x, 0, 1) * W), y = Math.floor(clamp(z.y, 0, 1) * H), x2 = Math.ceil(clamp(z.x + z.w, 0, 1) * W), y2 = Math.ceil(clamp(z.y + z.h, 0, 1) * H), w = x2 - x, h = y2 - y;
            if (w < 1 || h < 1) continue;
            const m = z.m || 'black';
            if (m === 'black') { g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(x, y, w, h); g.restore(); continue; }
            const side = Math.min(w, h);
            if (m === 'pixel') { mosaic(g, x, y, w, h, Math.max(8, Math.round(side / 6))); continue; }
            // ◌ flou fort : gros carrés d'abord (rien ne se « défloute »), puis un flou par-dessus, en restant dans la zone
            mosaic(g, x, y, w, h, Math.max(6, Math.round(side / 8)));
            const t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d'); tg.drawImage(c, x, y, w, h, 0, 0, w, h);
            const r = Math.max(6, Math.round(side / 5));
            const pad = document.createElement('canvas'); pad.width = w + r * 4; pad.height = h + r * 4; const pg = pad.getContext('2d');
            pg.drawImage(t, 0, 0, w, h, r * 2, r * 2, w, h); pg.drawImage(t, 0, 0, 1, h, 0, r * 2, r * 2, h); pg.drawImage(t, w - 1, 0, 1, h, w + r * 2, r * 2, r * 2, h); // bords étirés : pas de halo
            pg.drawImage(pad, 0, r * 2, pad.width, 1, 0, 0, pad.width, r * 2); pg.drawImage(pad, 0, r * 2 + h - 1, pad.width, 1, 0, r * 2 + h, pad.width, r * 2);
            g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.filter = `blur(${r}px)`; g.drawImage(pad, x - r * 2, y - r * 2); g.restore();
            if (g.filter === undefined) mosaic(g, x, y, w, h, Math.max(10, Math.round(side / 4))); // pas de filtre : encore plus gros carrés
        }
        return c;
    }
    ext.redactCanvas = redactCanvas;

    /* ═════ l'éditeur de zones : glisser pour dessiner, cliquer pour choisir, Suppr pour retirer ═════ */
    function redactEditor(host, {image, zones = [], mode = lastMode(), onChange = null, ratio = 0} = {}) {
        ensureCss();
        let list = zones.map(z => ({...z, m: z.m || mode})), sel = -1, cur = mode; const hist = [];
        host.innerHTML = `<div class="h-cv-tools" role="toolbar" aria-label="${esc(i18n('Caviardage'))}">${MODES.map(([k, ic, l]) => `<button type="button" class="button small secondary${k === cur ? ' is-active' : ''}" data-cv-mode="${k}" aria-pressed="${k === cur}" title="${esc(i18n(l))}">${ic} ${esc(i18n(l))}</button>`).join('')}
                <span class="spacer"></span><button type="button" class="button small secondary" data-cv-undo disabled>↶ ${esc(i18n('Annuler'))}</button><button type="button" class="button small secondary" data-cv-clear disabled>× ${esc(i18n('Tout retirer'))}</button></div>
            <div class="h-cv-stage" data-cv-stage tabindex="0" aria-label="${esc(i18n('Glisse sur l’image pour dessiner une zone à cacher'))}"><canvas data-cv-img></canvas><div class="h-cv-layer" data-cv-layer></div></div>
            <p class="muted h-cv-hint">${esc(i18n('Glisse sur l’image pour dessiner une zone à cacher. Clique une zone pour la choisir (son style change avec les boutons), Suppr pour la retirer.'))}</p>`;
        const cv = host.querySelector('[data-cv-img]'), layer = host.querySelector('[data-cv-layer]'), stage = host.querySelector('[data-cv-stage]');
        const iw = image.naturalWidth || image.videoWidth || image.width, ih = image.naturalHeight || image.videoHeight || image.height;
        const k = Math.min(1, 1600 / Math.max(iw, ih)); cv.width = Math.max(1, Math.round(iw * k)); cv.height = Math.max(1, Math.round(ih * k));
        cv.getContext('2d').drawImage(image, 0, 0, cv.width, cv.height);
        stage.style.aspectRatio = `${ratio || cv.width / cv.height}`;
        const push = () => { hist.push(JSON.stringify(list)); if (hist.length > 60) hist.shift(); };
        const draw = () => {
            layer.innerHTML = list.map((z, i) => `<div class="h-cv-zone is-${z.m}${i === sel ? ' is-sel' : ''}" data-cv-z="${i}" style="left:${z.x * 100}%;top:${z.y * 100}%;width:${z.w * 100}%;height:${z.h * 100}%"><button type="button" class="h-cv-x" data-cv-del="${i}" aria-label="${esc(i18n('Retirer cette zone'))}" title="${esc(i18n('Retirer cette zone'))}">×</button></div>`).join('');
            host.querySelector('[data-cv-undo]').disabled = !hist.length; host.querySelector('[data-cv-clear]').disabled = !list.length;
            host.dataset.zones = String(list.length);
            onChange?.(list.map(z => ({...z})));
        };
        const setMode = m => { cur = m; saveMode(m); host.querySelectorAll('[data-cv-mode]').forEach(b => { const on = b.dataset.cvMode === m; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); }); if (sel >= 0 && list[sel]) { push(); list[sel].m = m; draw(); } };
        host.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cvMode) return setMode(b.dataset.cvMode);
            if (b.hasAttribute('data-cv-undo')) { const h = hist.pop(); if (h) { list = JSON.parse(h); sel = -1; draw(); } return; }
            if (b.hasAttribute('data-cv-clear')) { push(); list = []; sel = -1; return draw(); }
            if (b.dataset.cvDel) { push(); list.splice(Number(b.dataset.cvDel), 1); sel = -1; return draw(); }
        });
        let drag = null;
        const pt = e => { const r = layer.getBoundingClientRect(); return {x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1)}; };
        layer.addEventListener('pointerdown', e => {
            if (e.button !== 0 || e.target.closest('button')) return;
            const p = pt(e), zEl = e.target.closest('[data-cv-z]');
            e.preventDefault(); layer.setPointerCapture?.(e.pointerId); stage.focus({preventScroll: true});
            if (zEl) { sel = Number(zEl.dataset.cvZ); push(); const z = list[sel]; drag = {move: true, dx: p.x - z.x, dy: p.y - z.y, moved: false}; return draw(); }
            push(); list.push({x: p.x, y: p.y, w: 0, h: 0, m: cur}); sel = list.length - 1; drag = {x0: p.x, y0: p.y}; draw();
        });
        layer.addEventListener('pointermove', e => {
            if (!drag || sel < 0) return; const p = pt(e), z = list[sel];
            if (drag.move) { z.x = clamp(p.x - drag.dx, 0, 1 - z.w); z.y = clamp(p.y - drag.dy, 0, 1 - z.h); drag.moved = true; }
            else { z.x = Math.min(drag.x0, p.x); z.y = Math.min(drag.y0, p.y); z.w = Math.abs(p.x - drag.x0); z.h = Math.abs(p.y - drag.y0); }
            const el = layer.querySelector(`[data-cv-z="${sel}"]`); if (el) Object.assign(el.style, {left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.w * 100}%`, height: `${z.h * 100}%`});
        });
        const end = () => { if (!drag) return; const z = list[sel]; if (drag.move && !drag.moved) hist.pop(); if (!drag.move && z && (z.w < 0.004 || z.h < 0.004)) { list.splice(sel, 1); sel = -1; hist.pop(); } drag = null; draw(); };
        layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
        stage.addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0) { e.preventDefault(); push(); list.splice(sel, 1); sel = -1; draw(); } if (e.key === 'Escape' && sel >= 0) { e.stopPropagation(); sel = -1; draw(); } });
        draw();
        return {zones: () => list.filter(z => z.w > 0.002 && z.h > 0.002).map(z => ({x: z.x, y: z.y, w: z.w, h: z.h, m: z.m})), setMode, undo: () => host.querySelector('[data-cv-undo]').click(), clear: () => { list = []; draw(); }, destroy: () => { host.innerHTML = ''; }};
    }
    ext.redactEditor = redactEditor;

    const loadImg = src => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ko(new Error(i18n('Image illisible.'))); im.src = src; });
    const blobOfCanvas = (c, type = 'image/jpeg', q = .92) => new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error(i18n('Image impossible à fabriquer.')))), type, q));

    /* ═════ la fenêtre « ⬛ Caviarder une image » ═════ */
    async function openRedact({media = null, blob = null, title = ''} = {}) {
        if (!media && !blob) {
            const P = window.LCNDA_PICKER || A();
            media = await P.openMediaPicker?.({types: ['image'], eyebrow: 'CAVIARDAGE', title: i18n('L’image à caviarder'), okLabel: i18n('Suivant')});
            if (!media) return null;
        }
        const url = blob ? URL.createObjectURL(blob) : `media/${encodeURIComponent(media.filename)}`;
        let img; try { img = await loadImg(url); } catch (e) { return toast(e.message, 'error'); }
        const name0 = title || media?.title || i18n('Image');
        let ed = null;
        ext.openDialog({eyebrow: i18n('OUTILS DE MODIFICATION'), title: `⬛ ${i18n('Caviarder avant de partager')}`, wide: true, submitLabel: `⬛ ${i18n('Caviarder')}`,
            body: `<div class="h-cv-dlg"><div data-cv-host></div>
                <p class="muted">${esc(i18n('Les pixels cachés sont remplacés pour de bon dans l’image enregistrée, et ses métadonnées (appareil, date, position GPS) sont retirées.'))}</p>
                ${ext.outChoiceHtml ? ext.outChoiceHtml('cv-out', {version: !!media?.id, value: media?.id ? 'copy' : 'download', send: !!ext.sendTo}) : ''}</div>`,
            onOpen: dg => { ed = redactEditor(dg.querySelector('[data-cv-host]'), {image: img}); dg.addEventListener('close', () => { if (blob) URL.revokeObjectURL(url); }); },
            onSubmit: async f => {
                const zones = ed.zones();
                if (!zones.length) { toast(i18n('Dessine au moins une zone à cacher.'), 'error'); return false; }
                const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
                redactCanvas(c, zones);
                const png = /\.png$/i.test(media?.filename || '') || blob?.type === 'image/png';
                const out = await blobOfCanvas(c, png ? 'image/png' : 'image/jpeg');
                const outV = f.querySelector('[name=cv-out]:checked')?.value || 'download';
                await ext.deliverFile(out, {out: outV, mediaId: media?.id || 0, name: `${String(name0).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').trim().slice(0, 90) || 'image'} (caviardée).${png ? 'png' : 'jpg'}`, title: `${name0} (${i18n('caviardée')})`, note: i18n('Caviardage'), what: `⬛ ${i18n('{n} zone(s) caviardée(s)', {n: zones.length})}`});
            }});
        return true;
    }
    ext.openRedact = openRedact;

    /* ═════ 🎚️ Retouche → menu Image → « ⬛ Caviarder avant de partager… » ═════ */
    ext.rtPlus = ext.rtPlus || {};
    ext.rtPlus.redact = async c => {
        const src = c.composite ? c.composite() : c.photo(), W = src.width, H = src.height;
        c.dlg.querySelector('.h-rt-liq')?.remove();
        const pn = document.createElement('div'); pn.className = 'h-rt-liq h-rt-redact';
        pn.innerHTML = `<header><b>⬛ ${esc(i18n('Caviarder avant de partager'))}</b><small>${esc(i18n('Un calque « Caviardage » au-dessus : la photo reste intacte dessous dans le projet ; l’image exportée ou enregistrée est aplatie (rien ne reste sous les zones).'))}</small></header>
            <div data-cv-host></div>
            <div class="h-rt-fxbtns"><span style="flex:1"></span><button type="button" class="button small secondary" data-cv-cancel>${esc(i18n('Annuler'))}</button><button type="button" class="button small" data-cv-ok>⬛ ${esc(i18n('Appliquer'))}</button></div>`;
        c.left.appendChild(pn);
        const ed = redactEditor(pn.querySelector('[data-cv-host]'), {image: src});
        pn.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-cv-cancel')) return pn.remove();
            if (!b.hasAttribute('data-cv-ok')) return;
            const zones = ed.zones(); if (!zones.length) return toast(i18n('Dessine au moins une zone à cacher.'), 'error');
            const full = document.createElement('canvas'); full.width = W; full.height = H; full.getContext('2d').drawImage(src, 0, 0); redactCanvas(full, zones);
            const lay = document.createElement('canvas'); lay.width = W; lay.height = H; const g = lay.getContext('2d');
            zones.forEach(z => { const x = Math.floor(z.x * W), y = Math.floor(z.y * H), w = Math.ceil((z.x + z.w) * W) - x, h = Math.ceil((z.y + z.h) * H) - y; g.drawImage(full, x, y, w, h, x, y, w, h); });
            c.setActive(''); const node = c.newLayer('Caviardage'); node.ops = [{type: 'image', mask: c.addMask(lay), x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1}]; node.locked = true; c.renderLayer(node);
            pn.remove(); c.refresh(); c.commit(i18n('Caviardage'));
            toast(`⬛ ${i18n('Zones cachées sur un calque « Caviardage ». À l’export, l’image est aplatie et ses métadonnées retirées.')}`, 'success');
        });
    };

    /* ═════ ⚙️ Traitements par lot : la carte « ⬛ Caviarder » ═════ */
    ext.lotCardFields = ext.lotCardFields || {};
    ext.lotCardFields.redact = (c, {opt}) => `<label>${esc(i18n('Style des nouvelles zones'))}<select data-k="mode">${opt(MODES.map(([k, ic, l]) => [k, `${ic} ${i18n(l)}`]), c.p.mode)}</select></label>
        <input type="hidden" data-k="zones" value="${esc(JSON.stringify(c.p.zones || []))}">
        <button type="button" class="button small secondary h-lot-wide" data-cv-lot>✏️ ${esc(i18n('Dessiner les zones sur la première image'))}</button>
        <p class="h-lot-hint">${esc(i18n('Les mêmes zones (en proportion de l’image) sur chaque image du lot. Les métadonnées partent aussi.'))}</p>`;
    document.addEventListener('click', async e => {
        const b = e.target.closest?.('[data-cv-lot]'); if (!b) return;
        const card = b.closest('.h-lot-card'), dlg = b.closest('dialog'), inp = card?.querySelector('[data-k=zones]'), cid = card?.dataset.cid; if (!inp) return;
        const it = (dlg?._lot?.files || []).find(f => f.kind === 'image');
        if (!it) return toast(i18n('Ajoute d’abord une image au lot : les zones se dessinent dessus.'), 'error');
        const url = it.file ? URL.createObjectURL(it.file) : `media/${encodeURIComponent(it.filename)}`;
        let img; try { img = await loadImg(url); } catch (err) { return toast(err.message, 'error'); }
        let zones = []; try { zones = JSON.parse(inp.value || '[]'); } catch (_) {}
        let ed = null;
        ext.openDialog({eyebrow: i18n('TRAITEMENTS PAR LOT'), title: `⬛ ${i18n('Les zones à caviarder')}`, wide: true, submitLabel: i18n('Garder ces zones'),
            body: `<div data-cv-host></div><p class="muted">${esc(i18n('Sur « {name} ». Les autres images du lot reçoivent les mêmes zones, à la même place en proportion.', {name: it.name}))}</p>`,
            onOpen: dg => { ed = redactEditor(dg.querySelector('[data-cv-host]'), {image: img, zones, mode: card.querySelector('[data-k=mode]')?.value || lastMode()}); dg.addEventListener('close', () => { if (it.file) URL.revokeObjectURL(url); }); },
            onSubmit: () => { // la carte a pu être redessinée pendant qu'on dessinait : on écrit dans celle qui est à l'écran
                const live = inp.isConnected ? inp : [...dlg.querySelectorAll('.h-lot-card')].find(x => x.dataset.cid === cid)?.querySelector('[data-k=zones]');
                if (!live) { toast(i18n('Cette action n’existe plus.'), 'error'); return false; }
                live.value = JSON.stringify(ed.zones()); live.dispatchEvent(new Event('input', {bubbles: true}));
            }});
    });

    const ensureCss = () => { if (document.getElementById('h-cv-css')) return; const st = document.createElement('style'); st.id = 'h-cv-css'; st.textContent = `
.h-cv-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px}
.h-cv-tools .is-active{outline:2px solid var(--accent, #1f4fd1);outline-offset:1px}
.h-cv-stage{position:relative;max-width:100%;max-height:62vh;margin:0 auto;border:1px solid var(--line, #111);background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px;touch-action:none;outline:none}
.h-cv-stage:focus-visible{box-shadow:0 0 0 3px var(--accent, #1f4fd1)}
.h-cv-stage canvas{display:block;width:100%;height:100%;object-fit:contain}
.h-cv-layer{position:absolute;inset:0;cursor:crosshair}
.h-cv-zone{position:absolute;box-sizing:border-box;border:2px solid #000;cursor:move}
.h-cv-zone.is-black{background:#000}
.h-cv-zone.is-blur{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);background:rgba(255,255,255,.12);border-style:dashed}
.h-cv-zone.is-pixel{backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);background-image:linear-gradient(45deg,rgba(0,0,0,.25) 25%,transparent 25% 75%,rgba(0,0,0,.25) 75%),linear-gradient(45deg,rgba(0,0,0,.25) 25%,transparent 25% 75%,rgba(0,0,0,.25) 75%);background-size:14px 14px;background-position:0 0,7px 7px;border-style:dotted}
.h-cv-zone.is-sel{outline:3px solid var(--accent, #1f4fd1);outline-offset:1px}
.h-cv-x{position:absolute;top:-12px;right:-12px;width:24px;height:24px;padding:0;border:1px solid #000;background:#fff;color:#000;font-weight:700;line-height:20px;cursor:pointer}
.h-cv-zone:not(.is-sel) .h-cv-x{display:none}
.h-cv-hint{margin:6px 0 0}
.h-cv-dlg{display:grid;gap:12px;min-width:0}
.h-rt-redact [data-cv-host]{min-width:0}
`; document.head.appendChild(st); };
})();
