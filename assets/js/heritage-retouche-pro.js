/**
 * ✨ Retouche plus pro (docs/design/retouche-pro.html) : les 17 outils qui manquaient à la retouche (les calculs : app-retouche-pro-engine.js,
 * window.LCNDA_EXT.rtProEngine ; les visages : app-visages-engine.js, partagé) :
 *   1 🎨 plage de couleurs · 2 ✒️ plume et tracés (panneau Tracés : sélection, contour, masque vectoriel) · 3 🔤 texte sur un tracé ·
 *   4 🪣 pot de peinture · 5 🪡 remplir selon le contenu · 6 🔀 déformation libre (inclinaison, perspective, grille) ·
 *   7 🧪 LUT .cube (lue comme dans le montage) · 8 ⚫ noir et blanc réglable · 9 ⚪ pipette de blanc et de gris · 10 🌫️ désembuer
 *   (7 à 10 : des calques de réglage) · 11 🎛️ profil sRGB écrit dans les PNG et JPG, AVIF (si le navigateur sait), OpenRaster .ora ·
 *   12 ✨ peau en un clic · 13 🙈 flouter les visages, aidé (sur l'ordinateur seulement, aucune reconnaissance, on valide chaque case) ·
 *   14 📏 règles, repères, grille et magnétisme · 15 🖼️ cadre, passe-partout, légende, filigrane · 16 🖨 impression en taille réelle ·
 *   17 🕘 historique sans limite et 📸 instantanés nommés.
 * Branché dans heritage-studio.js par de petits crochets (ext.rtPro…) ; rien ne part sur Internet ; tout passe par ↶ (historique).
 * Réglages retenus : localStorage « genealogie-retouche-pro ». Essai : tests/test-retouche-pro.js.
 */
(function (root) {
    'use strict';
    if (typeof document === 'undefined') return;
    const T = (s, v) => { const I = root.LCNDA_I18N; return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, E = () => ext.rtProEngine, V = () => ext.visages, V3 = () => ext.v3aEngine, UI = () => root.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const tick = () => new Promise(r => setTimeout(r, 30));
    const KEY = 'genealogie-retouche-pro';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const pref = k => prefs()[k];
    const setPref = (k, v) => { try { const p = prefs(); p[k] = v; localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} };
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d, a, b) => { const n = Number(v); return Number.isFinite(n) ? clamp(n, a, b) : d; };
    const blank = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const dataOf = cv => cv.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, cv.width, cv.height);
    const toCanvas = (img, cv = null) => { const c = cv || blank(img.width, img.height); if (c.width !== img.width) c.width = img.width; if (c.height !== img.height) c.height = img.height; c.getContext('2d').putImageData(img instanceof ImageData ? img : new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0); return c; };
    const posOf = (el, e, W, H) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const shrink = (cv, max) => { const k = Math.min(1, max / Math.max(cv.width, cv.height)); if (k >= 1) return cv; const c = blank(cv.width * k, cv.height * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, c.width, c.height); return c; };
    const maskCanvas = (m, W, H) => { const c = blank(W, H), g = c.getContext('2d'), id = g.createImageData(W, H); for (let p = 0; p < m.length; p++) { const v = m[p] > 1 ? m[p] : m[p] * 255; id.data[p * 4 + 3] = v; } g.putImageData(id, 0, 0); return c; };
    const SVGNS = 'http://www.w3.org/2000/svg';
    const S = new WeakMap(); // la fenêtre de retouche → son état (contexte, calque SVG, outil, repères, instantanés)
    const stOf = dlg => S.get(dlg);
    ext.rtPlus = ext.rtPlus || {};

    /* ═════════ morceaux d'interface ═════════ */
    const range = (k, label, min, max, val, step = 1, unit = '') => `<label class="h-rt-pro-r"><span>${esc(T(label))} <output data-pro-o="${k}">${esc(String(val))}${esc(unit)}</output></span><input type="range" data-pro="${k}" min="${min}" max="${max}" step="${step}" value="${esc(String(val))}" data-unit="${esc(unit)}"></label>`;
    /** des choix empilés (cases radio), avec « ✓ avantage · ✗ inconvénient » quand il y en a */
    const radios = (k, items, on) => `<div class="h-rt-pro-radios" role="radiogroup">${items.map(([v, l, pro, con]) => `<label><input type="radio" name="pro-${k}" data-pro="${k}" value="${esc(v)}"${v === on ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<small>${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</small>` : ''}</span></label>`).join('')}</div>`;
    const check = (k, label, on) => `<label class="h-rt-pro-ck"><input type="checkbox" data-pro="${k}"${on ? ' checked' : ''}> ${esc(T(label))}</label>`;
    const adv = body => `<details class="h-rt-pro-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div class="h-rt-pro-advb">${body}</div></details>`;
    const colorSlot = (k, label) => `<span class="h-rt-pro-col"><span>${esc(T(label))}</span><span data-pro-color="${k}"></span></span>`;
    const btn = (attr, label, sec = true) => `<button type="button" class="button small${sec ? ' secondary' : ''}" ${attr}>${esc(T(label))}</button>`;

    /** une fenêtre de l'outil : sur la photo (full : avec son propre aperçu) ou en bas (dock : la photo reste visible et suit en direct) */
    function panel(c, {cls, title, hint = '', body, ok = 'Appliquer', dock = false, extra = '', onCancel = null}) {
        ensureCss(); c.dlg.querySelectorAll('.h-rt-pro, .h-rt-v3').forEach(x => x.querySelector('[data-pro-cancel], [data-v3-cancel]')?.click());
        const pn = document.createElement('div'); pn.className = `h-rt-pro ${dock ? 'is-dock' : ''} ${cls}`; pn.setAttribute('role', 'region'); pn.setAttribute('aria-label', T(title));
        pn.innerHTML = `<header><b>${esc(T(title))}</b>${hint ? `<small>${esc(T(hint))}</small>` : ''}</header><div class="h-rt-pro-body">${body}</div>
            <div class="h-rt-pro-foot">${extra}<span class="h-rt-pro-sp"></span><button type="button" class="button small secondary" data-pro-cancel>${esc(T(ok ? 'Annuler' : 'Fermer'))}</button>${ok ? `<button type="button" class="button small" data-pro-ok>✓ ${esc(T(ok))}</button>` : ''}</div>`;
        c.left.appendChild(pn);
        const $ = s => pn.querySelector(s), $$ = s => [...pn.querySelectorAll(s)], colors = {};
        const val = k => { const all = $$(`[data-pro="${k}"]`); if (!all.length) return colors[k]?.value; const i = all[0]; if (i.type === 'radio') return all.find(x => x.checked)?.value; return i.type === 'checkbox' ? i.checked : i.type === 'range' || i.type === 'number' ? Number(i.value) : i.value; };
        $$('[data-pro-color]').forEach(slot => { const k = slot.dataset.proColor; if (!UI().colorField) return; const w = UI().colorField({value: slot.dataset.v || '#ffffff', compact: true}); colors[k] = w; slot.appendChild(w); });
        pn.addEventListener('input', e => { const k = e.target.dataset.pro; if (!k) return; const o = $(`[data-pro-o="${k}"]`); if (o) o.textContent = e.target.value + (e.target.dataset.unit || ''); });
        let closed = false; const close = () => { if (closed) return; closed = true; pn.remove(); pn.dispatchEvent(new Event('pro-close')); };
        pn.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('[data-pro-cancel]').click(); } });
        $('[data-pro-cancel]').addEventListener('click', () => { try { onCancel?.(); } finally { close(); } });
        return {pn, $, $$, val, close, colors, setColor: (k, v) => { if (colors[k]) colors[k].value = v; }, onOk: f => $('[data-pro-ok]')?.addEventListener('click', f)};
    }
    /** une couleur : l'emplacement data-pro-color reçoit sa valeur de départ avant panel() */
    const colorAt = (html, k, v) => html.replace(`data-pro-color="${k}"`, `data-pro-color="${k}" data-v="${esc(v)}"`);
    const fgColor = c => c.dlg.querySelector('[data-rt-color2]')?.value || '#000000';
    /** un calque de réglage pour un outil (le calque choisi s'il est déjà de cette sorte, sinon un nouveau) ; cancel() remet comme avant */
    function proAdjust(c, key, name, init) {
        const cur = c.activeNode();
        if (cur?.type === 'adjust' && cur.st?.pro?.[key] !== undefined) { const before = JSON.stringify(cur.st.pro); return {node: cur, fresh: false, cancel: () => { cur.st.pro = JSON.parse(before); c.refresh(); }}; }
        const node = c.newAdjust(name); node.name = T(name); node.st.pro = {[key]: init}; c.setActive(node.id); c.refresh();
        return {node, fresh: true, cancel: () => { c.removeNode(node.id); c.refresh(); }};
    }
    /** un rectangle transparent posé sur la photo qui reçoit les clics (pipette, pot…) ; renvoie off() */
    function capture(c, {down, move = null, up = null, cursor = 'crosshair'}) {
        const el = document.createElement('div'); el.className = 'h-rt-pro-cap'; el.style.cursor = cursor; c.wrap.appendChild(el);
        const fit = () => Object.assign(el.style, {left: c.canvas.offsetLeft + 'px', top: c.canvas.offsetTop + 'px', width: c.canvas.offsetWidth + 'px', height: c.canvas.offsetHeight + 'px'});
        fit(); const ro = root.ResizeObserver ? new root.ResizeObserver(fit) : null; ro?.observe(c.canvas); if (c.stage) ro?.observe(c.stage); // la barre d'options déplace la photo : on suit
        let dragging = false; const at = e => posOf(el, e, c.pw, c.ph);
        el.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); dragging = true; try { el.setPointerCapture(e.pointerId); } catch (_) {} down(...at(e), e); });
        el.addEventListener('pointermove', e => { if (dragging && move) move(...at(e), e); });
        el.addEventListener('pointerup', e => { if (!dragging) return; dragging = false; up?.(...at(e), e); });
        return () => { ro?.disconnect(); el.remove(); };
    }

    /* ═════════ crochets du rendu (appelés par heritage-studio.js) ═════════ */
    const lutCache = new Map();
    function lutOf(L) {
        if (!L?.b64) return null; const key = L.n + ':' + L.b64.length + ':' + L.b64.slice(0, 64) + L.b64.slice(-64);
        if (!lutCache.has(key)) { const x = V3()?.lutClean?.({n: L.n, b64: L.b64, name: L.name}); if (!x) return null; lutCache.set(key, x); if (lutCache.size > 12) lutCache.delete(lutCache.keys().next().value); }
        return lutCache.get(key);
    }
    /** les réglages pro d'un calque de réglage, sur l'image (ImageData) : blanc, voile, noir et blanc, LUT */
    ext.rtProApply = (img, pro) => {
        const M = E(); if (!M || !pro) return img;
        if (Array.isArray(pro.wb) && pro.wb.length === 3) M.gainsApply(img, pro.wb.map(v => num(v, 1, 0.25, 4)));
        if (pro.dehaze) M.dehaze(img, num(pro.dehaze, 0, -100, 100));
        if (pro.bw) M.bwApply(img, pro.bw);
        if (pro.lut) { const L = lutOf(pro.lut); if (L) M.lutApply(img, L, num(pro.lut.amt, 1, 0, 1)); }
        return img;
    };
    /** les tracés (relatifs) dessinés dans un contexte, à la taille W × H */
    function tracePath(g, path, W, H) { const pts = E().flatten(path, W, H, 1.5); if (!pts.length) return; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); if (path.closed) g.closePath(); }
    const shiftPath = (p, dx, dy) => { p.nodes.forEach(n => { n.x += dx; n.ix += dx; n.ox += dx; n.y += dy; n.iy += dy; n.oy += dy; }); };
    const pathBox = p => { const xs = p.nodes.flatMap(n => [n.x, n.ix, n.ox]), ys = p.nodes.flatMap(n => [n.y, n.iy, n.oy]), x = Math.min(...xs), y = Math.min(...ys); return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y}; };
    const FONTS = {serif: 'Georgia, "Times New Roman", serif', sans: 'Inter, "Helvetica Neue", Arial, sans-serif', script: '"Brush Script MT", "Segoe Script", cursive', mono: '"Courier New", monospace'};
    /** 🔤 texte sur un tracé : chaque lettre posée sur la courbe, tournée selon elle */
    function drawTextPath(g, op, W, H) {
        const P = E().pathClean(op.path); if (!P) return; const path = op.flip ? {...P, nodes: [...P.nodes].reverse().map(n => ({...n, ix: n.ox, iy: n.oy, ox: n.ix, oy: n.iy}))} : P;
        const size = Math.max(2, op.size * W), chars = [...String(op.text || '')]; if (!chars.length) return;
        g.font = `${op.bold ? 'bold ' : ''}${op.italic ? 'italic ' : ''}${size}px ${FONTS[op.font] || FONTS.serif}`; g.textAlign = 'center'; g.textBaseline = op.flip ? 'top' : 'alphabetic';
        g.globalAlpha = num(op.opacity, 1, 0, 1); g.fillStyle = /^#[0-9a-f]{6}$/i.test(op.color || '') ? op.color : '#000000';
        if (op.halo) { g.strokeStyle = op.halo; g.lineWidth = Math.max(1, size / 8); g.lineJoin = 'round'; }
        const adv = chars.map(ch => g.measureText(ch).width), poly = E().flatten(path, W, H, 1.5);
        const pos = E().layoutOnPath(poly, adv, {start: num(op.start, 0, -1, 1), align: op.align || 'center', spacing: num(op.spacing, 0, -0.5, 2) * size, closed: path.closed});
        chars.forEach((ch, i) => { const p = pos[i]; if (!p) return; g.save(); g.translate(p.x, p.y); g.rotate(p.a); if (op.halo) g.strokeText(ch, 0, 0); g.fillText(ch, 0, 0); g.restore(); });
    }
    ext.rtProOps = {
        textpath: {draw: (g, op, W, H) => drawTextPath(g, op, W, H), move: (op, dx, dy) => shiftPath(op.path, dx, dy), box: op => pathBox(op.path)},
        pathstroke: {draw: (g, op, W, H) => { g.globalAlpha = num(op.opacity, 1, 0, 1); g.strokeStyle = op.color || '#000'; g.lineWidth = Math.max(0.5, op.size * W); g.lineJoin = 'round'; g.lineCap = 'round'; tracePath(g, op.path, W, H); g.stroke(); if (op.fill) { g.fillStyle = op.fill; g.fill(); } },
            move: (op, dx, dy) => shiftPath(op.path, dx, dy), box: op => pathBox(op.path)},
    };
    /** ✒️ masque vectoriel : ce qui est hors du tracé est caché (net à toutes les tailles, export compris) */
    ext.rtProMaskOps = {vpath: (g, op, W, H) => { const t = blank(W, H), tg = t.getContext('2d'); tg.fillStyle = '#000'; tracePath(tg, op.path, W, H); tg.fill(); if (op.invert) { g.globalCompositeOperation = 'destination-out'; g.drawImage(t, 0, 0); } else { g.globalCompositeOperation = 'destination-in'; g.drawImage(t, 0, 0); } }};
    /** 🔀 un calque déformé : sa boîte posée sur un quadrilatère (perspective, inclinaison) ou sur une grille, par petits triangles */
    function drawTri(g, src, s, d) {
        const [[x0, y0], [x1, y1], [x2, y2]] = s, [[u0, v0], [u1, v1], [u2, v2]] = d, den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(den) < 1e-9) return;
        const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3, grow = p => { const dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy) || 1; return [p[0] + dx / L * 0.6, p[1] + dy / L * 0.6]; }; // un poil plus grand : pas de fil entre les triangles
        const a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / den, b = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / den, cc = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / den, dd = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / den;
        const e = u0 - a * x0 - b * y0, f = v0 - cc * x0 - dd * y0, D = d.map(grow);
        g.save(); g.beginPath(); g.moveTo(D[0][0], D[0][1]); g.lineTo(D[1][0], D[1][1]); g.lineTo(D[2][0], D[2][1]); g.closePath(); g.clip(); g.transform(a, cc, b, dd, e, f); g.drawImage(src, 0, 0); g.restore();
    }
    ext.rtProWarp = (canvas, warp0) => {
        const w = E()?.warpClean(warp0); if (!w) return; const W = canvas.width, H = canvas.height, src = blank(W, H); src.getContext('2d').drawImage(canvas, 0, 0);
        const g = canvas.getContext('2d'); g.clearRect(0, 0, W, H); const m = E().warpMesh(w, w.kind === 'grid' ? 16 : 14), b = w.box, n = m.cols + 1;
        const S0 = (i, j) => [(b.x + b.w * i / m.cols) * W, (b.y + b.h * j / m.rows) * H], D0 = (i, j) => [m.pts[j * n + i][0] * W, m.pts[j * n + i][1] * H];
        for (let j = 0; j < m.rows; j++) for (let i = 0; i < m.cols; i++) { drawTri(g, src, [S0(i, j), S0(i + 1, j), S0(i, j + 1)], [D0(i, j), D0(i + 1, j), D0(i, j + 1)]); drawTri(g, src, [S0(i + 1, j), S0(i + 1, j + 1), S0(i, j + 1)], [D0(i + 1, j), D0(i + 1, j + 1), D0(i, j + 1)]); }
    };
    /** 🖼️ cadre, passe-partout, légende, filigrane : à l'image finale (export, enregistrer, imprimer) */
    function wmark(cv, f) {
        if (!f.wm) return cv; const p = {text: f.wm, pos: f.wmPos, size: f.wmSize, opacity: f.wmOpacity, color: f.wmColor};
        if (ext.batchInternals?.opWatermark) return ext.batchInternals.opWatermark(cv, p); // le filigrane des traitements par lot (heritage-lot.js)
        const c = blank(cv.width, cv.height), x = c.getContext('2d'); x.drawImage(cv, 0, 0); const px = Math.max(10, Math.round(c.width * p.size / 100)), m = Math.round(px * 0.8);
        x.font = `bold ${px}px Arial, Helvetica, sans-serif`; x.fillStyle = p.color; x.globalAlpha = p.opacity / 100; const w = x.measureText(p.text).width;
        const pos = {br: [c.width - w - m, c.height - m], bl: [m, c.height - m], tr: [c.width - w - m, m + px], tl: [m, m + px], c: [(c.width - w) / 2, (c.height + px * 0.7) / 2]}[p.pos] || [m, c.height - m]; x.fillText(p.text, pos[0], pos[1]); return c;
    }
    ext.rtProFrame = (cv, f0) => {
        const f = E()?.frameClean(f0); if (!f) return cv; const L = E().frameLayout(cv.width, cv.height, f), out = blank(L.W, L.H), g = out.getContext('2d');
        g.fillStyle = f.mat ? f.matColor : f.borderColor; g.fillRect(0, 0, L.W, L.H);
        if (L.border && f.mat) { g.fillStyle = f.borderColor; g.fillRect(0, 0, L.W, L.H); g.fillStyle = f.matColor; g.fillRect(L.border, L.border, L.W - 2 * L.border, L.H - 2 * L.border); }
        g.drawImage(wmark(cv, f), L.photo.x, L.photo.y);
        if (f.line && f.mat) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, L.mat / 40); g.strokeRect(L.photo.x - L.mat * 0.12, L.photo.y - L.mat * 0.12, L.photo.w + L.mat * 0.24, L.photo.h + L.mat * 0.24); }
        if (L.caption) { g.fillStyle = f.capColor; g.font = `${f.capFont === 'script' ? 'italic ' : ''}${Math.round(L.caption.size)}px ${FONTS[f.capFont] || FONTS.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.caption, L.caption.x, L.caption.y, L.W - 2 * (L.border + L.mat * 0.5)); }
        return out;
    };
    /** 🎛️ le profil sRGB dans les PNG et JPG exportés (réglage : 🎛️ Profils de couleur et formats) */
    ext.rtProIcc = async blob => { if (pref('icc') === false) return blob; try { const u = new Uint8Array(await blob.arrayBuffer()), o = blob.type === 'image/png' ? E().pngWithIcc(u) : E().jpegWithIcc(u); return new Blob([o], {type: blob.type}); } catch (_) { return blob; } };
    /** 🪶 AVIF : seulement si le navigateur sait l'écrire (essayé une fois) */
    const avif = {ok: null};
    avif.check = () => avif.p || (avif.p = new Promise(res => { try { blank(4, 4).toBlob(b => { avif.ok = !!b && b.type === 'image/avif'; res(avif.ok); }, 'image/avif', 0.6); } catch (_) { avif.ok = false; res(false); } }));
    setTimeout(() => avif.check(), 1500);
    ext.rtProFormats = ({title, pro, run}) => [
        ...(avif.ok ? [{id: 'avif', label: T('🪶 AVIF'), hint: T('très léger'), ext: 'avif', run: run('image/avif')}] : []),
        ...(pro ? [{id: 'ora', label: T('🗂 OpenRaster (.ora)'), hint: T('format libre avec calques (GIMP, Krita)'), ext: 'ora', run: async o => oraExport(pro, o.filename || `${title}.ora`)}] : [])];

    /* ═════════ 17 🕘 historique sans limite ═════════ */
    const IDB = {db: null, open() { return this.db || (this.db = new Promise((ok, ko) => { try { const r = indexedDB.open('lcnda-retouche-historique', 1); r.onupgradeneeded = () => r.result.createObjectStore('steps'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); } catch (e) { ko(e); } })); },
        async op(mode, f) { const db = await this.open(); return new Promise((ok, ko) => { const tx = db.transaction('steps', mode), q = f(tx.objectStore('steps')); tx.oncomplete = () => ok(q?.result); tx.onerror = () => ko(tx.error); }); }};
    let histSeq = 0; const SESSION = 'h' + Date.now().toString(36);
    ext.rtProHist = {
        pack(history, hpos) {
            const M = E(); if (!M) return;
            history.forEach(e => { if (!e.bytes && !e.packed && !e.stored) { try { e.bytes = JSON.stringify(e.snap).length * 2; } catch (_) { e.bytes = 1000; } } });
            const plan = M.histPlan(history, hpos, {live: 40, budget: 48e6});
            plan.pack.forEach(i => { const e = history[i], j = JSON.stringify(e.snap); e.snapJ = j; e.packed = true; Object.defineProperty(e, 'snap', {configurable: true, enumerable: true, get() { return this.snapJ ? JSON.parse(this.snapJ) : null; }, set(v) { this.snapJ = JSON.stringify(v); }}); e.bytes = j.length * 2; });
            plan.evict.forEach(i => { const e = history[i]; if (!e.snapJ || e.stored || e.evicting) return; const key = `${SESSION}-${++histSeq}`, j = e.snapJ; e.evicting = true; // rangée seulement une fois bien écrite
                IDB.op('readwrite', s => s.put(j, key)).then(() => { e.evicting = false; if (e.snapJ === j) { e.stored = key; e.snapJ = null; e.bytes = 0; } }).catch(() => { e.evicting = false; }); });
        },
        async load(e) { if (!e.stored) return true; try { const j = await IDB.op('readonly', s => s.get(e.stored)); if (!j) return false; e.snapJ = j; e.stored = null; return true; } catch (_) { toast(T('Cette étape ancienne n’a pas pu être relue.'), 'error'); return false; } },
        clear() { IDB.op('readwrite', s => s.delete(IDBKeyRange.bound(SESSION + '-', SESSION + '-\uffff'))).catch(() => {}); },
    };
    /** 📸 instantanés nommés, en haut du panneau Historique */
    ext.rtProHistUi = (dlg, pane) => {
        const s = stOf(dlg); if (!s) return; const box = document.createElement('div'); box.className = 'h-rt-pro-snaps';
        box.innerHTML = `<p class="muted"><b>🕘 ${esc(T('Historique sans limite'))}</b> — ${esc(T('{n} étapes ; les plus anciennes sont compactées, puis rangées dans le navigateur.', {n: s.c?.histLen?.() ?? 0}))}</p>
            <div class="h-rt-pro-row"><input type="text" maxlength="60" data-snap-name placeholder="${esc(T('Nom de l’instantané (ex. avant la couleur)'))}" aria-label="${esc(T('Nom de l’instantané'))}">${btn('data-snap-add', '📸 Instantané')}</div>
            ${s.snaps.length ? `<ul class="h-rt-pro-snaplist">${s.snaps.map((x, i) => `<li><button type="button" class="link-button" data-snap-go="${i}">📸 ${esc(x.name)}</button><small>${esc(x.at.toLocaleTimeString())}</small><button type="button" class="icon-button small" data-snap-del="${i}" title="${esc(T('Supprimer'))}" aria-label="${esc(T('Supprimer'))}">🗑</button></li>`).join('')}</ul>` : `<p class="muted">${esc(T('Un instantané garde l’état actuel sous un nom : un clic y ramène.'))}</p>`}`;
        pane.prepend(box);
        const add = () => { const inp = box.querySelector('[data-snap-name]'), name = (inp.value || '').trim().slice(0, 60) || T('Instantané {n}', {n: s.snaps.length + 1}); s.snaps.push({name, at: new Date(), snap: s.c.snapshot()}); toast(T('📸 Instantané « {name} » gardé.', {name}), 'success'); s.c.showTab('history'); s.c.refresh(); refreshHist(s); };
        box.querySelector('[data-snap-add]').addEventListener('click', add);
        box.querySelector('[data-snap-name]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        box.addEventListener('click', e => {
            const go = e.target.closest('[data-snap-go]'), del = e.target.closest('[data-snap-del]');
            if (go) { const x = s.snaps[Number(go.dataset.snapGo)]; if (x) s.c.applySnap(x.snap, T('📸 Retour à « {name} »', {name: x.name})); }
            if (del) { const i = Number(del.dataset.snapDel), x = s.snaps[i]; if (!x) return; s.snaps.splice(i, 1); refreshHist(s); undoToast(T('Instantané « {name} » supprimé.', {name: x.name}), {undo: () => { s.snaps.splice(i, 0, x); refreshHist(s); }}); }
        });
    };
    const refreshHist = s => { const pane = s.c.dlg.querySelector('[data-rt-pane="history"]'); if (!pane) return; pane.querySelector('.h-rt-pro-snaps')?.remove(); ext.rtProHistUi(s.c.dlg, pane); };
    ext.rtPlus.snapshot = c => { c.showTab('history'); const inp = c.dlg.querySelector('[data-snap-name]'); inp?.focus(); };

    /* ═════════ le branchement : à l'ouverture de chaque retouche ═════════ */
    ext.rtProBind = c => {
        ensureCss(); const s = {c, tool: '', snaps: [], guides: {v: [], h: []}, off: null, svg: null, paths: null, curPath: -1};
        S.set(c.dlg, s); const g0 = pref('guides') || {}; const gk = String(c.mediaId || 'x'); if (g0[gk]) s.guides = {v: (g0[gk].v || []).slice(0, 40), h: (g0[gk].h || []).slice(0, 40)};
        overlayInit(s);
        c.dlg.addEventListener('close', () => { ext.rtProHist.clear(); s.off?.(); });
    };
    ext.rtProCtx = dlg => stOf(dlg)?.c || null; // (aussi pour les essais)
    ext.rtProOnMode = (dlg, m) => { const s = stOf(dlg); if (s?.tool && m !== 'adjust') setTool(s, ''); };
    ext.rtProKey = (dlg, k, e) => { const s = stOf(dlg); if (!s) return false; if (k === 'k' && !e.shiftKey) { ext.rtPlus.bucket(s.c); return true; } if (k === 'p' && e.shiftKey) { ext.rtPlus.pen(s.c); return true; } return false; };
    ext.rtProVtools = () => `<button type="button" data-rt-cmd="plus:bucket" data-rt-pro-tool="bucket" title="${esc(T('Pot de peinture (K) : remplir une zone de même couleur'))}" data-tb-label="${esc(T('Pot de peinture'))}" data-shortcut="K">🪣</button><button type="button" data-rt-cmd="plus:pen" data-rt-pro-tool="pen" title="${esc(T('Plume à courbes (⇧P) : des tracés de Bézier'))}" data-tb-label="${esc(T('Plume à courbes'))}" data-shortcut="⇧P">✒️</button>`;
    /** les commandes dans les menus de la retouche */
    ext.rtProMenus = MENUS => {
        const add = (name, items, after = null) => { const m = MENUS.find(x => x[0] === name); if (!m) return; const arr = m[1], i = after ? arr.findIndex(x => x[0] === after) : -1; if (i >= 0) arr.splice(i + 1, 0, ...items); else arr.push(...items); };
        add('Fichier', [['plus:oraExport', '🗂 Exporter en OpenRaster (.ora, avec les calques)…'], ['plus:oraImport', '🗂 Importer un OpenRaster (.ora)…'], ['plus:formats', '🎛️ Profils de couleur et formats ouverts…'], ['plus:printSize', '🖨 Imprimer en taille réelle…']], 'psd:import');
        add('Édition', [['plus:snapshot', '📸 Nouvel instantané…']]);
        add('Image', [['-'], ['>', '✨ Retouche pro', [['plus:bw', '⚫ Noir et blanc réglable…'], ['plus:lut', '🧪 LUT (.cube)…'], ['plus:wb', '⚪ Pipette de blanc et de gris…'], ['plus:dehaze', '🌫️ Désembuer…'], ['plus:skin', '✨ Peau en un clic…'], ['plus:faces', '🙈 Flouter les visages, aidé…'], ['plus:warp', '🔀 Déformation libre du calque…'], ['plus:frame', '🖼️ Cadre, passe-partout, légende, filigrane…']]]]);
        add('Calque', [['plus:textPath', '🔤 Texte sur un tracé…'], ['plus:warp', '🔀 Déformation libre…']], 'img:place');
        add('Sélection', [['-'], ['plus:colorRange', '🎨 Plage de couleurs…'], ['plus:contentFill', '🪡 Remplir selon le contenu'], ['plus:paths', '✒️ Tracés (plume)…']]);
        add('Affichage', [['-'], ['plus:rulers', '📏 Règles et repères'], ['plus:grid', '▦ Grille'], ['plus:snap', '🧲 Magnétisme'], ['plus:guides', '📏 Repères et grille : réglages…']]);
    };

    /* ═════════ le calque SVG posé sur la photo : grille, repères, règles, tracés ═════════ */
    function overlayInit(s) {
        const c = s.c, svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'h-rt-pro-ov'); svg.setAttribute('aria-hidden', 'true'); c.wrap.appendChild(svg); s.svg = svg;
        const rul = document.createElement('div'); rul.className = 'h-rt-pro-rulers'; rul.innerHTML = '<canvas data-rul="h"></canvas><canvas data-rul="v"></canvas><button type="button" data-rul-unit title="">px</button>'; c.wrap.appendChild(rul); s.rul = rul;
        const fit = () => { const cv = c.canvas, b = {left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.offsetWidth + 'px', height: cv.offsetHeight + 'px'}; Object.assign(svg.style, b); Object.assign(rul.style, b); svg.setAttribute('viewBox', `0 0 ${c.pw} ${c.ph}`); svg.setAttribute('preserveAspectRatio', 'none'); paint(s); };
        s.fit = fit; fit(); const ro = root.ResizeObserver ? new root.ResizeObserver(fit) : null; ro?.observe(c.canvas);
        s.off = () => ro?.disconnect();
        rul.querySelector('[data-rul-unit]').addEventListener('click', () => { const u = {px: 'cm', cm: 'mm', mm: 'px'}[pref('unit') || 'px'] || 'px'; setPref('unit', u); paint(s); });
        // un repère tiré d'une règle ; repris (glissé), ou remis sur la règle pour l'enlever
        const startGuide = (axis, idx, e) => {
            e.preventDefault(); const move = ev => { const [x, y] = posOf(c.canvas, ev, 1, 1); const v = axis === 'v' ? x : y; s.dragGuide = {axis, idx, v}; paint(s); };
            const up = ev => { root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); const [x, y] = posOf(c.canvas, ev, 1, 1), v = axis === 'v' ? x : y; s.dragGuide = null; const list = s.guides[axis];
                if (idx >= 0) list.splice(idx, 1); if (v > 0.003 && v < 0.997) list.push(Math.round(v * 10000) / 10000); saveGuides(s); paint(s); };
            root.addEventListener('pointermove', move); root.addEventListener('pointerup', up);
        };
        rul.addEventListener('pointerdown', e => { const r = e.target.closest('[data-rul]'); if (!r) return; startGuide(r.dataset.rul === 'h' ? 'h' : 'v', -1, e); });
        svg.addEventListener('pointerdown', e => { const gl = e.target.closest('[data-guide]'); if (!gl || s.tool) return; const [axis, i] = gl.dataset.guide.split(':'); startGuide(axis, Number(i), e); });
        penInit(s);
    }
    const saveGuides = s => { const all = pref('guides') || {}, k = String(s.c.mediaId || 'x'); all[k] = s.guides; const keys = Object.keys(all); if (keys.length > 60) delete all[keys[0]]; setPref('guides', all); };
    const el = (tag, at = {}) => { const n = document.createElementNS(SVGNS, tag); Object.entries(at).forEach(([k, v]) => n.setAttribute(k, String(v))); return n; };
    function paint(s) {
        const c = s.c, svg = s.svg; if (!svg) return; const W = c.pw, H = c.ph, k = W / Math.max(1, c.canvas.offsetWidth), on = {rulers: pref('rulers') === true, grid: pref('grid') === true}; svg.textContent = '';
        svg.classList.toggle('is-tool', !!s.tool);
        const unit = pref('unit') || 'px', dpi = c.st?.()?.size?.dpi || 300, perUnit = unit === 'px' ? 1 : dpi * E().UNITS[unit], scaleImg = (c.st?.()?.size?.w || 0) ? 1 : 1;
        void scaleImg;
        // la grille (pas en unités, relatif à la taille réelle de l'image)
        if (on.grid) { const step = num(pref('gridStep'), unit === 'px' ? 100 : unit === 'cm' ? 1 : 10, 0.1, 5000) * perUnit * (W / (c.fullW?.() || W)), col = pref('gridColor') || '#2a7de1';
            if (step * (1 / k) >= 4) { const g = el('g', {stroke: col, 'stroke-opacity': '.45', 'stroke-width': k}); for (let x = step; x < W; x += step) g.appendChild(el('line', {x1: x, y1: 0, x2: x, y2: H})); for (let y = step; y < H; y += step) g.appendChild(el('line', {x1: 0, y1: y, x2: W, y2: y})); svg.appendChild(g); } }
        // les repères (on peut les reprendre à la souris)
        const gg = el('g', {}); ['v', 'h'].forEach(axis => s.guides[axis].forEach((v, i) => { const p = axis === 'v' ? {x1: v * W, y1: 0, x2: v * W, y2: H} : {x1: 0, y1: v * H, x2: W, y2: v * H}; gg.appendChild(el('line', {...p, stroke: '#00c2ff', 'stroke-width': k * 1.2})); gg.appendChild(el('line', {...p, stroke: 'transparent', 'stroke-width': k * 9, 'data-guide': `${axis}:${i}`, class: 'h-rt-pro-gl'})); }));
        if (s.dragGuide) { const v = s.dragGuide.v, p = s.dragGuide.axis === 'v' ? {x1: v * W, y1: 0, x2: v * W, y2: H} : {x1: 0, y1: v * H, x2: W, y2: v * H}; gg.appendChild(el('line', {...p, stroke: '#ff3d7f', 'stroke-width': k * 1.2, 'stroke-dasharray': `${k * 4} ${k * 3}`})); }
        svg.appendChild(gg);
        if (s.snapLines) { const g = el('g', {stroke: '#ff3d7f', 'stroke-width': k * 1.2}); s.snapLines.v.forEach(v => g.appendChild(el('line', {x1: v * W, y1: 0, x2: v * W, y2: H}))); s.snapLines.h.forEach(v => g.appendChild(el('line', {x1: 0, y1: v * H, x2: W, y2: v * H}))); svg.appendChild(g); }
        paintPaths(s, k);
        // les règles (en points d'écran)
        s.rul.hidden = !on.rulers; if (on.rulers) paintRulers(s, unit, dpi);
    }
    function paintRulers(s, unit, dpi) {
        const c = s.c, cw = c.canvas.offsetWidth, ch = c.canvas.offsetHeight, full = c.fullW?.() || c.pw, kImg = full / Math.max(1, cw), dpr = root.devicePixelRatio || 1, dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && root.matchMedia?.('(prefers-color-scheme: dark)').matches);
        s.rul.querySelector('[data-rul-unit]').textContent = unit; s.rul.querySelector('[data-rul-unit]').title = T('Unité des règles (clic : px, cm, mm)');
        [['h', cw], ['v', ch]].forEach(([ax, len]) => {
            const cv = s.rul.querySelector(`[data-rul="${ax}"]`), th = 18; cv.width = Math.round((ax === 'h' ? len : th) * dpr); cv.height = Math.round((ax === 'h' ? th : len) * dpr); cv.style.width = (ax === 'h' ? len : th) + 'px'; cv.style.height = (ax === 'h' ? th : len) + 'px';
            const g = cv.getContext('2d'); g.scale(dpr, dpr); g.fillStyle = dark ? '#1b1f27' : '#f6f7f9'; g.fillRect(0, 0, ax === 'h' ? len : th, ax === 'h' ? th : len); g.fillStyle = g.strokeStyle = dark ? '#d8dde6' : '#111'; g.font = '9px system-ui, sans-serif'; g.lineWidth = 1;
            const lenImg = len * kImg, tk = E().ticks(lenImg, unit, dpi, 1 / kImg, 50);
            tk.forEach(t => { const p = t.px / kImg + 0.5, L = t.major ? 9 : 4; g.beginPath(); if (ax === 'h') { g.moveTo(p, th); g.lineTo(p, th - L); } else { g.moveTo(th, p); g.lineTo(th - L, p); } g.stroke(); if (t.major && p > 2) { if (ax === 'h') g.fillText(String(t.v), p + 2, 9); else { g.save(); g.translate(9, p + 2); g.rotate(Math.PI / 2); g.fillText(String(t.v), 0, 0); g.restore(); } } });
        });
    }
    /** 🧲 l'aimant, appelé pendant un déplacement (outil ➤) ; Ctrl le coupe */
    ext.rtProSnap = (dlg, b0, rx, ry, e) => {
        const s = stOf(dlg); if (!s || pref('snap') === false || e?.ctrlKey || e?.metaKey) { if (s?.snapLines) { s.snapLines = null; paint(s); } return [rx, ry]; }
        const c = s.c, thr = 8 * c.pw / Math.max(1, c.canvas.offsetWidth) / c.pw, guides = {v: [...s.guides.v], h: [...s.guides.h]};
        if (pref('grid') === true) { const unit = pref('unit') || 'px', perUnit = unit === 'px' ? 1 : (c.st?.()?.size?.dpi || 300) * E().UNITS[unit], full = c.fullW?.() || c.pw, step = num(pref('gridStep'), unit === 'px' ? 100 : unit === 'cm' ? 1 : 10, 0.1, 5000) * perUnit / full; if (step > 0.004) { for (let v = step; v < 1; v += step) guides.v.push(v); const sy = step * c.pw / c.ph; for (let v = sy; v < 1; v += sy) guides.h.push(v); } }
        const r = E().snapBox(b0, rx, ry, guides, thr); s.snapLines = r.lines.v.length || r.lines.h.length ? r.lines : null; paint(s); clearTimeout(s.snapT); s.snapT = setTimeout(() => { s.snapLines = null; paint(s); }, 700);
        return [r.dx, r.dy];
    };
    const toggle = (c, k, msgOn, msgOff, def = false) => { const v = !(pref(k) ?? def); setPref(k, v); const s = stOf(c.dlg); if (s) paint(s); toast(T(v ? msgOn : msgOff)); };
    ext.rtPlus.rulers = c => toggle(c, 'rulers', 'Règles affichées : tire un repère depuis une règle ; remets-le sur la règle pour l’enlever.', 'Règles cachées (les repères restent).');
    ext.rtPlus.grid = c => toggle(c, 'grid', 'Grille affichée.', 'Grille cachée.');
    ext.rtPlus.snap = c => toggle(c, 'snap', '🧲 Magnétisme : les éléments déplacés s’accrochent aux repères, au centre et aux bords (Ctrl : sans aimant).', '🧲 Magnétisme coupé.', true);
    ext.rtPlus.guides = c => {
        const s = stOf(c.dlg), unit = pref('unit') || 'px';
        const p = panel(c, {cls: 'h-rt-pro-guides', dock: true, title: '📏 Repères et grille', ok: 'OK',
            body: colorAt(`${radios('unit', [['px', 'Pixels', 'précis pour l’écran'], ['cm', 'Centimètres', 'pour l’impression (d’après la résolution)'], ['mm', 'Millimètres', 'pour l’impression, au plus près']], unit)}
                <div class="h-rt-pro-row">${range('step', 'Pas de la grille', 1, 500, num(pref('gridStep'), unit === 'px' ? 100 : unit === 'cm' ? 1 : 10, 0.1, 5000), unit === 'px' ? 10 : 0.5)}${colorSlot('gcol', 'Couleur de la grille')}</div>
                <div class="h-rt-pro-row">${check('rulers', 'Règles', pref('rulers') === true)}${check('grid', 'Grille', pref('grid') === true)}${check('snap', 'Magnétisme', pref('snap') !== false)}</div>
                <div class="h-rt-pro-row">${btn('data-gd-center', '✛ Repères au centre')}${btn('data-gd-thirds', '⋕ Repères aux tiers')}${btn('data-gd-clear', '🗑 Enlever les repères')}</div>`, 'gcol', pref('gridColor') || '#2a7de1')});
        const before = JSON.stringify(s.guides);
        p.$('[data-gd-center]').addEventListener('click', () => { s.guides.v.push(0.5); s.guides.h.push(0.5); saveGuides(s); paint(s); });
        p.$('[data-gd-thirds]').addEventListener('click', () => { s.guides.v.push(1 / 3, 2 / 3); s.guides.h.push(1 / 3, 2 / 3); saveGuides(s); paint(s); });
        p.$('[data-gd-clear]').addEventListener('click', () => { const old = JSON.parse(JSON.stringify(s.guides)); s.guides = {v: [], h: []}; saveGuides(s); paint(s); undoToast(T('Repères enlevés.'), {undo: () => { s.guides = old; saveGuides(s); paint(s); }}); });
        p.pn.addEventListener('change', () => { setPref('unit', p.val('unit')); setPref('gridStep', p.val('step')); setPref('rulers', p.val('rulers')); setPref('grid', p.val('grid')); setPref('snap', p.val('snap')); if (p.colors.gcol) setPref('gridColor', p.colors.gcol.value); paint(s); });
        p.$('[data-pro-cancel]').addEventListener('click', () => { if (JSON.stringify(s.guides) !== before) { /* les repères posés restent (ce ne sont pas des retouches) */ } });
        p.onOk(() => { p.pn.dispatchEvent(new Event('change')); p.close(); });
    };

    /* ═════════ 2 ✒️ plume et tracés ═════════ */
    const paths = c => { const st = c.st(); if (!Array.isArray(st.paths)) st.paths = []; return st.paths; };
    function setTool(s, t) {
        if (s.tool === t) t = '';
        s.toolOff?.(); s.toolOff = null; s.tool = t; s.draft = null;
        s.c.dlg.querySelectorAll('[data-rt-pro-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.rtProTool === t));
        s.c.dlg.querySelector('.h-rt-pro-bar')?.remove(); paint(s);
    }
    /** une barre d'options en haut de la photo, pour les outils pot et plume */
    function toolBar(s, html) { const b = document.createElement('div'); b.className = 'h-rt-pro-bar'; b.innerHTML = html; s.c.stage.parentElement.insertBefore(b, s.c.stage); return b; }
    function penInit(s) {
        const svg = s.svg, c = s.c;
        svg.addEventListener('pointerdown', e => {
            if (s.tool !== 'pen') return; e.preventDefault(); const [x, y] = posOf(c.canvas, e, 1, 1), k = 9 / Math.max(1, c.canvas.offsetWidth), list = paths(c);
            const hit = e.target.closest('[data-pn]');
            if (hit) { const [pi, ni, part] = hit.dataset.pn.split(':').map((v, i) => (i < 2 ? Number(v) : v)); const P = s.draft && pi === -1 ? s.draft : list[pi]; if (!P) return;
                if (part === 'n' && s.draft && pi === -1 && ni === 0 && P.nodes.length > 2) { P.closed = true; finishDraft(s); return; }
                s.drag = {P, ni, part, alt: e.altKey, before: JSON.stringify(list)}; try { svg.setPointerCapture(e.pointerId); } catch (_) {} return; }
            if (!s.draft) { s.draft = {id: 'p' + Date.now().toString(36), name: T('Tracé {n}', {n: list.length + 1}), closed: false, nodes: []}; }
            const n = {x, y, ix: x, iy: y, ox: x, oy: y}; s.draft.nodes.push(n); s.drag = {P: s.draft, ni: s.draft.nodes.length - 1, part: 'new', x0: x, y0: y}; void k;
            try { svg.setPointerCapture(e.pointerId); } catch (_) {} paint(s);
        });
        svg.addEventListener('pointermove', e => {
            if (s.tool !== 'pen' || !s.drag) return; const [x, y] = posOf(c.canvas, e, 1, 1), d = s.drag, n = d.P.nodes[d.ni]; if (!n) return;
            if (d.part === 'new') { n.ox = x; n.oy = y; n.ix = 2 * n.x - x; n.iy = 2 * n.y - y; } // une courbe : la poignée suit, l'autre en face
            else if (d.part === 'n') { const dx = x - n.x, dy = y - n.y; n.x += dx; n.y += dy; n.ix += dx; n.iy += dy; n.ox += dx; n.oy += dy; }
            else if (d.part === 'o' || d.part === 'i') { const o = d.part === 'o'; n[o ? 'ox' : 'ix'] = x; n[o ? 'oy' : 'iy'] = y; if (!d.alt && !e.altKey) { n[o ? 'ix' : 'ox'] = 2 * n.x - x; n[o ? 'iy' : 'oy'] = 2 * n.y - y; } }
            d.moved = true; paint(s);
        });
        svg.addEventListener('pointerup', () => { const d = s.drag; s.drag = null; if (d && d.part !== 'new' && d.moved && d.P !== s.draft) { c.refresh(); c.commit(T('Tracé modifié')); s.c.draw(); } });
        svg.addEventListener('dblclick', e => { if (s.tool === 'pen' && s.draft) { e.preventDefault(); finishDraft(s); } });
        root.addEventListener('keydown', e => { if (s.tool !== 'pen' || !c.dlg.open || e.target.closest?.('input, textarea, select')) return; if (e.key === 'Enter' && s.draft) { e.preventDefault(); finishDraft(s); } else if (e.key === 'Escape' && s.draft) { e.preventDefault(); e.stopPropagation(); s.draft = null; paint(s); } });
    }
    function finishDraft(s) {
        const d = s.draft; s.draft = null; if (!d || d.nodes.length < 2) { paint(s); return; }
        const P = E().pathClean(d); paths(s.c).push(P); s.curPath = paths(s.c).length - 1; s.c.refresh(); s.c.commit(T('Tracé « {name} »', {name: P.name})); paint(s); pathsPanel(s.c, true);
    }
    function paintPaths(s, k) {
        const c = s.c, W = c.pw, H = c.ph, list = Array.isArray(c.st?.()?.paths) ? c.st().paths : [], show = s.tool === 'pen' || s.pathsOpen;
        if (!show) return; const g = el('g', {fill: 'none'}); s.svg.appendChild(g);
        const draw1 = (P, pi, cur) => {
            const pts = E().flatten(P, W, H, 2); if (pts.length > 1) g.appendChild(el('polyline', {points: pts.map(p => p.join(',')).join(' ') + (P.closed ? ` ${pts[0].join(',')}` : ''), stroke: cur ? '#055dff' : '#7a8699', 'stroke-width': k * (cur ? 1.8 : 1.2)}));
            if (!cur || s.tool !== 'pen') return;
            P.nodes.forEach((n, ni) => {
                [['i', n.ix, n.iy], ['o', n.ox, n.oy]].forEach(([part, hx, hy]) => { if (Math.hypot(hx - n.x, hy - n.y) * W < 0.5) return; g.appendChild(el('line', {x1: n.x * W, y1: n.y * H, x2: hx * W, y2: hy * H, stroke: '#055dff', 'stroke-width': k})); g.appendChild(el('circle', {cx: hx * W, cy: hy * H, r: k * 4, fill: '#fff', stroke: '#055dff', 'stroke-width': k, 'data-pn': `${pi}:${ni}:${part}`, class: 'h-rt-pro-h'})); });
                g.appendChild(el('rect', {x: n.x * W - k * 4.5, y: n.y * H - k * 4.5, width: k * 9, height: k * 9, fill: ni === 0 && pi === -1 ? '#ffd400' : '#055dff', stroke: '#fff', 'stroke-width': k, 'data-pn': `${pi}:${ni}:n`, class: 'h-rt-pro-h'}));
            });
        };
        list.forEach((P, i) => draw1(P, i, i === s.curPath));
        if (s.draft) draw1(s.draft, -1, true);
    }
    ext.rtPlus.pen = c => {
        const s = stOf(c.dlg); if (!s) return; if (s.tool === 'pen') { setTool(s, ''); return; }
        c.setMode('adjust'); setTool(s, 'pen'); s.pathsOpen = true;
        const bar = toolBar(s, `<b>✒️ ${esc(T('Plume à courbes'))}</b><small>${esc(T('Clic : un angle · clic glissé : une courbe · clic sur le 1er point : fermer · Entrée ou double-clic : finir · ⌥ sur une poignée : la casser'))}</small>${btn('data-pb-paths', '✒️ Tracés…')}${btn('data-pb-done', '✓ Terminer', false)}`);
        bar.querySelector('[data-pb-paths]').addEventListener('click', () => pathsPanel(c, true));
        bar.querySelector('[data-pb-done]').addEventListener('click', () => { if (s.draft) finishDraft(s); setTool(s, ''); });
        toast(T('✒️ Plume : clique pour poser les points ; glisse pour courber.'));
    };
    ext.rtPlus.paths = c => pathsPanel(c, false);
    function pathsPanel(c, fromPen) {
        const s = stOf(c.dlg); if (!s) return; const list = paths(c); s.pathsOpen = true; if (s.curPath >= list.length) s.curPath = list.length - 1; if (s.curPath < 0 && list.length) s.curPath = 0;
        const html = () => list.length ? `<ul class="h-rt-pro-plist">${list.map((P, i) => `<li class="${i === s.curPath ? 'is-on' : ''}"><button type="button" class="link-button" data-pp-pick="${i}">${P.closed ? '◯' : '〰'} ${esc(P.name)}</button><small>${P.nodes.length} ${esc(T('points'))}</small><button type="button" class="icon-button small" data-pp-del="${i}" title="${esc(T('Supprimer'))}" aria-label="${esc(T('Supprimer'))}">🗑</button></li>`).join('')}</ul>` : `<p class="muted">${esc(T('Pas encore de tracé : prends la plume ✒️ (⇧P) et clique sur la photo.'))}</p>`;
        const p = panel(c, {cls: 'h-rt-pro-paths', dock: true, title: '✒️ Tracés', hint: 'Un tracé devient une sélection, un contour, un masque net ou porte un texte.', ok: '',
            body: colorAt(`<div data-pp-list>${html()}</div>
                <div class="h-rt-pro-row">${btn('data-pp-pen', '✒️ Plume')}${btn('data-pp-sel', '⬚ En sélection')}${btn('data-pp-stroke', '✏️ Contour')}${btn('data-pp-mask', '🎭 Masque vectoriel')}${btn('data-pp-text', '🔤 Texte dessus')}</div>
                ${adv(`<div class="h-rt-pro-row">${range('w', 'Épaisseur du contour', 1, 60, num(pref('strokeW'), 4, 1, 60), 1, ' px')}${colorSlot('scol', 'Couleur du contour')}${check('inv', 'Masque inversé (cacher l’intérieur)', false)}</div>`)}`, 'scol', fgColor(c))});
        const refresh = () => { p.$('[data-pp-list]').innerHTML = html(); paint(s); };
        p.pn.addEventListener('pro-close', () => { s.pathsOpen = s.tool === 'pen'; paint(s); });
        const cur = () => { const P = list[s.curPath]; if (!P) toast(T('Choisis d’abord un tracé (ou dessine-en un avec la plume).'), 'error'); return P; };
        p.pn.addEventListener('click', e => {
            const pick = e.target.closest('[data-pp-pick]'), del = e.target.closest('[data-pp-del]');
            if (pick) { s.curPath = Number(pick.dataset.ppPick); refresh(); return; }
            if (del) { const i = Number(del.dataset.ppDel), P = list[i]; list.splice(i, 1); s.curPath = Math.min(s.curPath, list.length - 1); c.refresh(); c.commit(T('Tracé « {name} » supprimé', {name: P.name})); refresh(); return; }
            if (e.target.closest('[data-pp-pen]')) { if (s.tool !== 'pen') ext.rtPlus.pen(c); return; }
            if (e.target.closest('[data-pp-sel]')) { const P = cur(); if (!P) return; const cv = blank(c.pw, c.ph), g = cv.getContext('2d'); g.fillStyle = '#000'; const P2 = {...P, closed: true}; tracePath(g, P2, c.pw, c.ph); g.fill(); c.combineSel(cv, e.shiftKey ? 'add' : e.altKey ? 'sub' : 'new', T('Sélection d’après « {name} »', {name: P.name})); return; }
            if (e.target.closest('[data-pp-stroke]')) { const P = cur(); if (!P) return; setPref('strokeW', p.val('w')); c.setActive(''); const node = c.newLayer(T('✏️ Contour')); node.ops = [{type: 'pathstroke', path: JSON.parse(JSON.stringify(P)), color: p.colors.scol?.value || fgColor(c), size: p.val('w') / c.pw, opacity: 1}]; c.renderLayer(node); c.refresh(); c.commit(T('Contour de « {name} »', {name: P.name})); return; }
            if (e.target.closest('[data-pp-mask]')) { const P = cur(); if (!P) return; const n = c.activeNode() || c.photoNode(); if (!n || n.type === 'group') return toast(T('Choisis un calque (ou la photo) dans Calques.'), 'error'); if (c.locked(n)) return toast(T('Ce calque est verrouillé.'), 'error');
                n.mask = [...(n.mask || []), {type: 'vpath', path: {...JSON.parse(JSON.stringify(P)), closed: true}, invert: !!p.val('inv')}]; if (n.type === 'layer') c.renderLayer(n); c.refresh(); c.commit(T('Masque vectoriel « {name} »', {name: P.name})); toast(T('🎭 Masque vectoriel posé : net à toutes les tailles ; Calque → Retirer le masque pour l’enlever.'), 'success'); return; }
            if (e.target.closest('[data-pp-text]')) { const P = cur(); if (!P) return; p.close(); ext.rtPlus.textPath(c, {path: P}); }
        });
        void fromPen;
    }

    /* ═════════ 3 🔤 texte sur un tracé ═════════ */
    ext.rtPlus.textPath = (c, {path = null} = {}) => {
        const s = stOf(c.dlg), n0 = c.activeNode(), editOp = n0?.type === 'layer' ? n0.ops?.find(o => o.type === 'textpath') : null, P0 = pref('textpath') || {};
        const o0 = editOp ? {...editOp} : {text: P0.text || 'Famille VALOMBRE', font: P0.font || 'serif', size: num(P0.size, 0.06, 0.005, 0.4), color: P0.color || fgColor(c), start: 0, align: 'center', spacing: 0, flip: false, bold: false, opacity: 1};
        const shape0 = path ? 'path' : editOp ? 'keep' : 'arc', list = paths(c);
        const p = panel(c, {cls: 'h-rt-pro-tp', title: '🔤 Texte sur un tracé', hint: 'Écris le long d’un arc, d’un cercle ou d’un tracé de la plume.', ok: editOp ? 'Mettre à jour' : 'Poser le texte',
            body: colorAt(`<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-tp-cv></canvas></div><div class="h-rt-pro-side">
                <label class="h-rt-pro-f">${esc(T('Texte'))}<input type="text" maxlength="200" data-pro="text" value="${esc(o0.text)}"></label>
                ${radios('shape', [...(editOp ? [['keep', 'Le même tracé']] : []), ['arc', '⌒ Arc au-dessus', 'un prénom au-dessus d’un portrait'], ['circle', '◯ Cercle', 'une devise en rond'], ...(list.length || path ? [['path', '✒️ Un tracé de la plume', 'la forme que tu veux']] : [])], shape0)}
                ${list.length ? `<label class="h-rt-pro-f">${esc(T('Tracé'))}<select data-pro="pathi">${list.map((P, i) => `<option value="${i}"${path && P.id === path.id ? ' selected' : ''}>${esc(P.name)}</option>`).join('')}</select></label>` : ''}
                ${range('size', 'Taille', 1, 40, Math.round(o0.size * 200) / 2, 0.5, ' %')}${range('start', 'Position le long', -100, 100, Math.round(o0.start * 100), 1)}
                <label class="h-rt-pro-f">${esc(T('Police'))}<select data-pro="font">${[['serif', 'Classique (Georgia)'], ['sans', 'Moderne'], ['script', 'Manuscrite'], ['mono', 'Machine à écrire']].map(([v, l]) => `<option value="${v}"${o0.font === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                ${colorSlot('col', 'Couleur')}${check('flip', 'Lettres de l’autre côté (sous la courbe)', o0.flip)}
                ${adv(`${range('rad', 'Rayon (arc, cercle)', 5, 60, 30, 1, ' %')}${range('cx', 'Centre horizontal', 0, 100, 50, 1, ' %')}${range('cy', 'Centre vertical', 0, 100, 50, 1, ' %')}${range('sp', 'Espacement des lettres', -20, 100, Math.round(o0.spacing * 100), 1, ' %')}${check('bold', 'Gras', o0.bold)}`)}
            </div></div>`, 'col', o0.color)});
        const base = shrink(c.composite(), 900), cv = p.$('[data-tp-cv]'); cv.width = base.width; cv.height = base.height; const g = cv.getContext('2d');
        const pathOf = () => { const sh = p.val('shape'), ar = c.pw / c.ph, r = p.val('rad') / 100, cx = p.val('cx') / 100, cy = p.val('cy') / 100;
            if (sh === 'keep' && editOp) return editOp.path; if (sh === 'path') { const P = list[Number(p.val('pathi') ?? 0)] || path; return P ? JSON.parse(JSON.stringify(P)) : E().arcPath(cx, cy, r / ar, r); }
            return sh === 'circle' ? E().circlePath(cx, cy, r / ar * 1, r) : E().arcPath(cx, cy, r / ar, r); };
        const op = () => ({type: 'textpath', text: p.val('text'), font: p.val('font'), size: p.val('size') / 100, color: p.colors.col?.value || o0.color, start: p.val('start') / 100, align: 'center', spacing: p.val('sp') / 100, flip: !!p.val('flip'), bold: !!p.val('bold'), opacity: 1, path: pathOf()});
        let raf = 0; const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(base, 0, 0); g.save(); drawTextPath(g, op(), cv.width, cv.height); g.restore(); }); };
        p.pn.addEventListener('input', redraw); p.pn.addEventListener('change', redraw); redraw();
        p.onOk(() => {
            const o = op(); if (!o.text.trim()) return toast(T('Écris d’abord un texte.'), 'error');
            setPref('textpath', {text: o.text, font: o.font, size: o.size, color: o.color});
            if (editOp) { Object.assign(editOp, o); c.renderLayer(n0); c.refresh(); c.commit(T('Texte sur un tracé modifié')); }
            else { c.setActive(''); const node = c.newLayer('🔤 ' + o.text.slice(0, 30)); node.name = '🔤 ' + o.text.slice(0, 30); node.ops = [o]; c.renderLayer(node); c.refresh(); c.commit(T('Texte sur un tracé « {text} »', {text: o.text.slice(0, 24)})); }
            p.close(); void s;
        });
    };

    /* ═════════ 4 🪣 pot de peinture ═════════ */
    ext.rtPlus.bucket = c => {
        const s = stOf(c.dlg); if (!s) return; if (s.tool === 'bucket') { setTool(s, ''); return; }
        c.setMode('adjust'); setTool(s, 'bucket'); const P0 = pref('bucket') || {};
        const bar = toolBar(s, `<b>🪣 ${esc(T('Pot de peinture'))}</b>${range('tol', 'Tolérance', 0, 255, num(P0.tol, 32, 0, 255))}${check('contig', 'Contigu', P0.contig !== false)}${range('op', 'Opacité', 1, 100, num(P0.op, 100, 1, 100), 1, ' %')}<small>${esc(T('Clique dans la zone à remplir (couleur de premier plan).'))}</small>${btn('data-bk-done', '✓ Terminer', false)}`);
        const v = k => { const i = bar.querySelector(`[data-pro="${k}"]`); return i.type === 'checkbox' ? i.checked : Number(i.value); };
        bar.addEventListener('input', e => { const o = bar.querySelector(`[data-pro-o="${e.target.dataset.pro}"]`); if (o) o.textContent = e.target.value + (e.target.dataset.unit || ''); });
        bar.querySelector('[data-bk-done]').addEventListener('click', () => setTool(s, ''));
        s.toolOff = capture(c, {down: (x, y) => {
            const src = c.composite(), img = dataOf(src), m = E().floodFill(img, x, y, v('tol'), v('contig')), sel = c.selMask(), W = c.pw, H = c.ph;
            setPref('bucket', {tol: v('tol'), contig: v('contig'), op: v('op')});
            const cv = blank(W, H), g = cv.getContext('2d'), id = g.createImageData(W, H), col = fgColor(c), rgb = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)), a = Math.round(v('op') * 2.55);
            const sd = sel ? dataOf(sel).data : null; let n = 0;
            for (let p = 0; p < m.length; p++) if (m[p] && (!sd || sd[p * 4 + 3] > 127)) { id.data.set([rgb[0], rgb[1], rgb[2], a], p * 4); n++; }
            if (!n) return toast(T('Rien à remplir ici.'));
            g.putImageData(id, 0, 0);
            let node = c.activeNode(); if (!(node?.type === 'layer' && node.fillLayer && !c.locked(node))) { c.setActive(''); node = c.newLayer(T('🪣 Remplissage')); node.fillLayer = true; }
            node.ops.push({type: 'image', mask: c.addMask(cv), x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1}); c.setActive(node.id); c.renderLayer(node); c.refresh(); c.commit(T('Pot de peinture'));
        }});
    };

    /* ═════════ 1 🎨 plage de couleurs ═════════ */
    ext.rtPlus.colorRange = c => {
        const P0 = pref('range') || {}, src = c.composite(), small = shrink(src, 900), full = dataOf(src), samples = [];
        const p = panel(c, {cls: 'h-rt-pro-range', title: '🎨 Plage de couleurs', hint: 'Clique sur une couleur (le ciel, une robe) : tout ce qui lui ressemble est sélectionné.', ok: 'Sélectionner',
            body: `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-cr-cv class="is-pick"></canvas></div><div class="h-rt-pro-side">
                ${radios('how', [['add', '＋ Ajouter une couleur'], ['sub', '➖ Retirer une couleur']], 'add')}
                ${range('tol', 'Tolérance', 2, 100, num(P0.tol, 25, 2, 100))}
                ${radios('view', [['mask', 'Voir le masque (blanc : sélectionné)'], ['img', 'Voir la photo sélectionnée']], 'mask')}
                <div data-cr-chips class="h-rt-pro-chips"></div>
                ${radios('to', [['new', 'Nouvelle sélection'], ['add', 'Ajouter à la sélection'], ['sub', 'Retirer de la sélection']], 'new')}
            </div></div>`, extra: btn('data-cr-undo', '↶ Annuler le dernier clic')});
        const cv = p.$('[data-cr-cv]'); cv.width = small.width; cv.height = small.height; const g = cv.getContext('2d'), sim = dataOf(small);
        let mask = null; const redraw = () => {
            mask = E().colorRangeMask(sim, samples, p.val('tol')); const o = g.createImageData(cv.width, cv.height), view = p.val('view');
            for (let i = 0; i < mask.length; i++) { const m = mask[i] / 255, j = i * 4; if (!samples.length) { o.data.set([sim.data[j], sim.data[j + 1], sim.data[j + 2], 255], j); continue; } if (view === 'mask') o.data.set([mask[i], mask[i], mask[i], 255], j); else { const gr = 0.3 * sim.data[j] + 0.59 * sim.data[j + 1] + 0.11 * sim.data[j + 2]; o.data.set([sim.data[j] * m + gr * 0.35 * (1 - m), sim.data[j + 1] * m + gr * 0.35 * (1 - m), sim.data[j + 2] * m + gr * 0.35 * (1 - m), 255], j); } }
            g.putImageData(o, 0, 0);
            p.$('[data-cr-chips]').innerHTML = samples.map(x => `<span class="h-rt-pro-chip"><i data-sw="${esc(`rgb(${x.r},${x.g},${x.b})`)}"></i>${x.sub ? '➖' : '➕'}</span>`).join('');
            p.$$('[data-sw]').forEach(i => { i.style.background = i.dataset.sw; });
        };
        cv.addEventListener('click', e => { const [x, y] = posOf(cv, e, full.width, full.height), [r, gg, b] = E().sampleAt(full, x, y, 1); samples.push({r, g: gg, b, sub: p.val('how') === 'sub'}); redraw(); });
        p.$('[data-cr-undo]').addEventListener('click', () => { samples.pop(); redraw(); });
        p.pn.addEventListener('change', redraw); p.$('[data-pro="tol"]').addEventListener('input', () => { clearTimeout(p.t); p.t = setTimeout(redraw, 60); }); redraw();
        p.onOk(() => {
            if (!samples.some(x => !x.sub)) return toast(T('Clique d’abord sur une couleur de la photo.'), 'error');
            setPref('range', {tol: p.val('tol')}); const m = E().colorRangeMask(full, samples, p.val('tol')); p.close();
            c.combineSel(maskCanvas(m, full.width, full.height), p.val('to'), T('Plage de couleurs'));
            toast(T('🎨 Plage de couleurs sélectionnée : « Masque » ou un réglage agit maintenant dessus.'), 'success');
        });
    };

    /* ═════════ 5 🪡 remplir selon le contenu ═════════ */
    ext.rtPlus.contentFill = async c => {
        const sel = c.selMask(); if (!sel) return toast(T('Fais d’abord une sélection autour de ce qu’il faut faire disparaître (lasso, rectangle…).'), 'error');
        const W = c.pw, H = c.ph, m = blank(W, H), g = m.getContext('2d'); g.filter = `blur(${Math.max(1, Math.round(Math.max(W, H) / 700))}px)`; g.drawImage(sel, 0, 0); g.filter = 'none';
        const id = g.getImageData(0, 0, W, H); for (let i = 3; i < id.data.length; i += 4) id.data[i] = id.data[i] > 4 ? 255 : 0; g.putImageData(id, 0, 0); // un peu plus large : les bords de l'objet partent aussi
        c.busy(T('Remplissage selon le contenu…')); await tick();
        const ok = c.inpaint(m, T('🪡 Rempli selon le contenu'), T('Rempli selon le contenu')); c.busy('');
        if (!ok) return toast(T('La photo est verrouillée ou absente des calques.'), 'error');
        c.clearSel(); toast(T('🪡 Zone refaite d’après ses alentours : compare avec 👁 ; ↶ pour revenir. Une retouche au tampon peut finir le travail.'), 'success');
    };

    /* ═════════ 6 🔀 déformation libre ═════════ */
    ext.rtPlus.warp = c => {
        const node = c.activeNode();
        if (!node || node.type !== 'layer') return toast(T('Choisis d’abord un calque (une image posée, un texte, un dessin) dans Calques. Pour la photo : dupliquer son calque.'), 'error');
        if (c.locked(node)) return toast(T('Ce calque est verrouillé.'), 'error');
        const before = node.warp ? JSON.parse(JSON.stringify(node.warp)) : null; delete node.warp; c.renderLayer(node);
        const lc = c.layerCanvas(node), bx = c.maskBox(lc); if (!bx) { if (before) { node.warp = before; c.renderLayer(node); } return toast(T('Ce calque est vide.'), 'error'); }
        const box = {x: bx.x / c.pw, y: bx.y / c.ph, w: bx.w / c.pw, h: bx.h / c.ph}, P0 = before?.box ? before : null;
        let w = P0 ? JSON.parse(JSON.stringify(P0)) : {kind: 'quad', mode: 'persp', box, q: E().quadOf(box)}; w.box = box;
        if (P0 && JSON.stringify(P0.box) !== JSON.stringify(box)) w = {kind: 'quad', mode: 'persp', box, q: E().quadOf(box)};
        const p = panel(c, {cls: 'h-rt-pro-warp', title: '🔀 Déformation libre', hint: 'Glisse les poignées : le calque suit (pour plaquer une photo sur un cadre penché).', ok: 'Appliquer',
            body: `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-wp-cv></canvas><svg data-wp-svg></svg></div><div class="h-rt-pro-side">
                ${radios('mode', [['skew', '↗ Incliner', 'garde les côtés parallèles'], ['persp', '⧈ Perspective (4 coins)', 'plaquer sur une surface vue de biais'], ['grid', '▦ Grille', 'courber (une page, un drapeau)', 'réglage plus long']], w.kind === 'grid' ? 'grid' : w.mode || 'persp')}
                ${adv(range('gn', 'Points de la grille', 3, 6, w.grid?.n || 4))}
                <div class="h-rt-pro-row">${btn('data-wp-reset', '↺ Remettre droit')}</div><p class="muted">${esc(T('Le texte reste modifiable : la déformation s’applique par-dessus.'))}</p>
            </div></div>`, onCancel: () => { if (before) node.warp = before; else delete node.warp; c.renderLayer(node); c.refresh(); }});
        const cv = p.$('[data-wp-cv]'), svg = p.$('[data-wp-svg]'), k0 = Math.min(1, 900 / Math.max(c.pw, c.ph)); cv.width = Math.round(c.pw * k0); cv.height = Math.round(c.ph * k0); const g = cv.getContext('2d');
        svg.setAttribute('viewBox', `0 0 ${cv.width} ${cv.height}`); svg.setAttribute('preserveAspectRatio', 'none');
        const fitSvg = () => Object.assign(svg.style, {left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.offsetWidth + 'px', height: cv.offsetHeight + 'px'}); requestAnimationFrame(fitSvg); if (root.ResizeObserver) new root.ResizeObserver(fitSvg).observe(cv);
        const handles = () => w.kind === 'grid' ? w.grid.pts : w.q;
        let raf = 0; const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
            node.warp = JSON.parse(JSON.stringify(w)); c.renderLayer(node); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(c.composite(), 0, 0, cv.width, cv.height);
            const W = cv.width, H = cv.height, r = 7 * cv.width / Math.max(1, cv.offsetWidth || cv.width); svg.textContent = '';
            if (w.kind === 'grid') { const n = w.grid.n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = w.grid.pts[j * n + i]; if (i < n - 1) { const b = w.grid.pts[j * n + i + 1]; svg.appendChild(el('line', {x1: a[0] * W, y1: a[1] * H, x2: b[0] * W, y2: b[1] * H, stroke: '#055dff', 'stroke-width': r / 4})); } if (j < n - 1) { const b = w.grid.pts[(j + 1) * n + i]; svg.appendChild(el('line', {x1: a[0] * W, y1: a[1] * H, x2: b[0] * W, y2: b[1] * H, stroke: '#055dff', 'stroke-width': r / 4})); } } }
            else svg.appendChild(el('polygon', {points: w.q.map(q => `${q[0] * W},${q[1] * H}`).join(' '), fill: 'none', stroke: '#055dff', 'stroke-width': r / 4}));
            handles().forEach((q, i) => svg.appendChild(el('rect', {x: q[0] * W - r, y: q[1] * H - r, width: 2 * r, height: 2 * r, fill: '#fff', stroke: '#055dff', 'stroke-width': r / 3, 'data-wh': i, class: 'h-rt-pro-h'})));
        }); };
        let drag = null;
        svg.addEventListener('pointerdown', e => { const h = e.target.closest('[data-wh]'); if (!h) return; e.preventDefault(); drag = Number(h.dataset.wh); try { svg.setPointerCapture(e.pointerId); } catch (_) {} });
        svg.addEventListener('pointermove', e => { if (drag === null) return; const [x, y] = posOf(svg, e, 1, 1), H0 = handles(), old = H0[drag];
            if (w.kind !== 'grid' && w.mode === 'skew') { const dx = x - old[0], dy = y - old[1], opp = (drag + 2) % 4; H0[drag] = [x, y]; H0[opp] = [H0[opp][0] - dx, H0[opp][1] - dy]; } // incliner : le coin opposé part à l'inverse (un parallélogramme)
            else H0[drag] = [x, y]; redraw(); });
        svg.addEventListener('pointerup', () => { drag = null; });
        p.pn.addEventListener('change', e => { if (e.target.dataset.pro !== 'mode' && e.target.dataset.pro !== 'gn') return; const m = p.val('mode');
            w = m === 'grid' ? {kind: 'grid', box, grid: E().gridOf(box, p.val('gn'))} : {kind: 'quad', mode: m, box, q: E().quadOf(box)}; redraw(); });
        p.$('[data-wp-reset]').addEventListener('click', () => { const m = p.val('mode'); w = m === 'grid' ? {kind: 'grid', box, grid: E().gridOf(box, p.val('gn'))} : {kind: 'quad', mode: m, box, q: E().quadOf(box)}; redraw(); });
        redraw();
        p.onOk(() => { const same = w.kind === 'quad' && JSON.stringify(w.q) === JSON.stringify(E().quadOf(box)); if (same) delete node.warp; else node.warp = E().warpClean(w); c.renderLayer(node); c.refresh(); c.commit(same ? T('Déformation enlevée') : T('Déformation libre de « {name} »', {name: node.name})); p.close(); });
    };

    /* ═════════ 7 🧪 LUT · 8 ⚫ noir et blanc · 9 ⚪ pipette de blanc · 10 🌫️ désembuer : des calques de réglage ═════════ */
    const pickFileObj = accept => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.hidden = true; i.onchange = () => { res(i.files?.[0] || null); i.remove(); }; document.body.appendChild(i); i.click(); });
    ext.rtPlus.lut = c => {
        if (!V3()?.parseCube) return toast(T('La lecture des LUT n’est pas encore prête : réessaie dans un instant.'), 'error');
        const A0 = proAdjust(c, 'lut', '🧪 LUT', null), node = A0.node, L0 = node.st.pro.lut;
        const p = panel(c, {cls: 'h-rt-pro-lut', dock: true, title: '🧪 LUT (.cube)', hint: 'Un fichier de couleurs .cube (le même rendu que dans le montage vidéo), en calque de réglage.', onCancel: A0.cancel,
            body: `<div class="h-rt-pro-row">${btn('data-lut-file', '📂 Choisir un fichier .cube…', false)}${btn('data-lut-demo', '🎞️ Essayer l’exemple « Chaud doux »')}<span data-lut-name class="muted">${esc(L0?.name || T('Aucune LUT'))}</span></div>
                ${range('amt', 'Intensité', 0, 100, Math.round(num(L0?.amt, 1, 0, 1) * 100), 1, ' %')}<p class="muted">${esc(T('Fichiers LUT libres seulement : ceux que tu as faits, ou sous licence ouverte.'))}</p>`});
        const setLut = (text, name) => { try { const lut = V3().parseCube(text), b = V3().lutBake(lut, 17); node.st.pro = {...node.st.pro, lut: {name: String(lut.title || name || 'LUT').slice(0, 80), n: b.n, b64: V3().b64enc(b.data), amt: p.val('amt') / 100}}; node.name = '🧪 ' + node.st.pro.lut.name; p.$('[data-lut-name]').textContent = node.st.pro.lut.name; c.refresh(); } catch (e) { toast(e.message, 'error'); } };
        p.$('[data-lut-file]').addEventListener('click', async () => { const f = await pickFileObj('.cube'); if (!f) return; if (f.size > (V3().LUT_MAX_BYTES || 6e6)) return toast(T('Fichier LUT trop gros.'), 'error'); setLut(await f.text(), f.name.replace(/\.cube$/i, '')); });
        p.$('[data-lut-demo]').addEventListener('click', () => setLut(V3().sampleCube(9), T('Chaud doux')));
        p.$('[data-pro="amt"]').addEventListener('input', () => { if (node.st.pro.lut) { node.st.pro.lut.amt = p.val('amt') / 100; c.refresh(); } });
        p.onOk(() => { if (!node.st.pro.lut) return toast(T('Choisis d’abord un fichier .cube (ou l’exemple).'), 'error'); p.close(); c.commit(T('LUT « {name} »', {name: node.st.pro.lut.name})); });
    };
    ext.rtPlus.bw = c => {
        const M = E(), A0 = proAdjust(c, 'bw', '⚫ Noir et blanc', M.bwClean({})), node = A0.node, o = M.bwClean(node.st.pro.bw), names = {reds: 'Rouges', yellows: 'Jaunes', greens: 'Verts', cyans: 'Cyans', blues: 'Bleus', magentas: 'Magentas'};
        const p = panel(c, {cls: 'h-rt-pro-bw', dock: true, title: '⚫ Noir et blanc réglable', hint: 'Combien chaque couleur pèse dans le gris : un noir et blanc qui a du relief.', onCancel: A0.cancel,
            body: `<label class="h-rt-pro-f">${esc(T('Départ'))}<select data-pro="preset"><option value="">—</option>${Object.entries(M.BW_PRESETS).map(([k, [l]]) => `<option value="${k}">${esc(T(l))}</option>`).join('')}</select></label>
                <div class="h-rt-pro-row">${M.BW_KEYS.map(k => range(k, names[k], -200, 300, o.w[k], 1, ' %')).join('')}</div>
                ${adv(`${check('tint', 'Teinter (sépia, bleuté…)', !!o.tint)}<div class="h-rt-pro-row">${range('hue', 'Teinte', 0, 360, o.tint?.hue ?? 35, 1, '°')}${range('sat', 'Saturation', 0, 100, o.tint?.sat ?? 20, 1, ' %')}</div>`)}`});
        const read = () => { node.st.pro = {...node.st.pro, bw: M.bwClean({w: Object.fromEntries(M.BW_KEYS.map(k => [k, p.val(k)])), tint: {on: p.val('tint'), hue: p.val('hue'), sat: p.val('sat')}})}; c.refresh(); };
        p.$('[data-pro="preset"]').addEventListener('change', e => { const pr = M.BW_PRESETS[e.target.value]; if (!pr) return; M.BW_KEYS.forEach(k => { const i = p.$(`[data-pro="${k}"]`); i.value = pr[1][k]; i.dispatchEvent(new Event('input', {bubbles: true})); }); read(); });
        let t = 0; p.pn.addEventListener('input', e => { if (e.target.dataset.pro === 'preset') return; clearTimeout(t); t = setTimeout(read, 40); }); p.pn.addEventListener('change', e => { if (e.target.dataset.pro === 'tint') read(); });
        p.onOk(() => { read(); p.close(); c.commit(T('Noir et blanc réglable')); });
    };
    ext.rtPlus.wb = c => {
        const s = stOf(c.dlg), A0 = proAdjust(c, 'wb', '⚪ Balance (pipette)', [1, 1, 1]), node = A0.node, start = [...node.st.pro.wb];
        let off = null; const done = () => { off?.(); off = null; };
        const p = panel(c, {cls: 'h-rt-pro-wb', dock: true, title: '⚪ Pipette de blanc et de gris', hint: 'Clique sur la photo, sur un blanc ou un gris qui devrait être neutre : la dominante disparaît.', onCancel: () => { done(); A0.cancel(); },
            body: `${radios('mode', [['gray', '◐ Gris neutre', 'garde la luminosité'], ['white', '⚪ Blanc', 'éclaircit aussi', 'il faut un vrai blanc']], pref('wbMode') || 'gray')}<div class="h-rt-pro-row">${btn('data-wb-reset', '↺ Remettre')}<span data-wb-out class="muted"></span></div>`});
        const show = () => { p.$('[data-wb-out]').textContent = node.st.pro.wb.map(v => v.toFixed(2)).join(' · '); };
        off = capture(c, {down: (x, y) => { const img = dataOf(c.composite()), rgb = E().sampleAt(img, x, y, 2), k = E().neutralGains(rgb, p.val('mode')); setPref('wbMode', p.val('mode'));
            node.st.pro = {...node.st.pro, wb: node.st.pro.wb.map((v, i) => clamp(v * k[i], 0.25, 4))}; show(); c.refresh(); }});
        p.$('[data-wb-reset]').addEventListener('click', () => { node.st.pro = {...node.st.pro, wb: [1, 1, 1]}; show(); c.refresh(); }); show();
        p.pn.addEventListener('pro-close', done); void s; void start;
        p.onOk(() => { done(); p.close(); c.commit(T('Pipette de blanc')); });
    };
    ext.rtPlus.dehaze = c => {
        const A0 = proAdjust(c, 'dehaze', '🌫️ Désembuer', 40), node = A0.node;
        const p = panel(c, {cls: 'h-rt-pro-dh', dock: true, title: '🌫️ Désembuer', hint: 'Retire le voile d’une photo délavée ou prise dans la brume (vers la gauche : ajoute un voile).', onCancel: A0.cancel,
            body: `${range('v', 'Force', -100, 100, num(node.st.pro.dehaze, 40, -100, 100))}<p class="muted">✓ ${esc(T('très utile pour les vieux tirages pâlis'))} · ✗ ${esc(T('trop fort, ça durcit l’image'))}</p>`});
        let t = 0; p.$('[data-pro="v"]').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { node.st.pro = {...node.st.pro, dehaze: p.val('v')}; c.refresh(); }, 60); });
        p.onOk(() => { node.st.pro = {...node.st.pro, dehaze: p.val('v')}; p.close(); c.refresh(); c.commit(T('Désembuer ({n})', {n: p.val('v')})); });
    };

    /* ═════════ 12 ✨ peau en un clic · 13 🙈 visages ═════════ */
    /** un aperçu avant / après dans une fenêtre pleine */
    function previewStage(p, src) { const cv = p.$('[data-pv-cv]'); cv.width = src.width; cv.height = src.height; return cv; }
    async function findFaces(cv) { try { return await V().detect(cv); } catch (_) { return {boxes: [], how: 'none'}; } }
    ext.rtPlus.skin = c => {
        const s = stOf(c.dlg), src = c.composite(), small = shrink(src, 700), orig = dataOf(small), P0 = pref('skin') || {};
        const p = panel(c, {cls: 'h-rt-pro-skin', title: '✨ Peau en un clic', hint: 'Une retouche douce qui garde la texture (séparation de fréquences faite pour toi).', ok: 'Appliquer (calque)',
            body: `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-pv-cv></canvas></div><div class="h-rt-pro-side">
                ${range('amt', 'Douceur', 0, 100, num(P0.amt, 45, 0, 100))}<p class="muted">✓ ${esc(T('simple pour les portraits de mariage'))} · ✗ ${esc(T('à doser : trop, ça fait plastique'))}</p>
                ${radios('zone', [['skin', 'Toute la peau trouvée', 'rien à faire', 'photos en couleur'], ['faces', 'Seulement les visages (cases)', 'marche aussi en noir et blanc', 'les visages doivent être trouvés ou posés']], P0.zone || 'skin')}
                <label class="h-rt-pro-ck"><input type="checkbox" data-pv-before> ${esc(T('Voir l’avant'))}</label>
            </div></div>`});
        const cv = previewStage(p, small), g = cv.getContext('2d'); let boxes = s?.faceBoxes || null;
        const opts = async W => { if (p.val('zone') !== 'faces') return {}; if (!boxes?.length) { const r = await findFaces(small); boxes = r.boxes; if (s) s.faceBoxes = boxes; if (!boxes.length) toast(T('Aucun visage trouvé : utilise « 🙈 Flouter les visages, aidé » pour poser les cases, ou « Toute la peau ».')); } return {mask: E().ellipseMask(W.width, W.height, boxes)}; };
        let busy = 0; const redraw = async () => { const my = ++busy; const work = E().copy(orig), o = await opts(work); if (my !== busy) return; if (!p.$('[data-pv-before]').checked) E().skinSmooth(work, p.val('amt'), o); g.putImageData(new ImageData(work.data, work.width, work.height), 0, 0); };
        let t = 0; p.pn.addEventListener('input', () => { clearTimeout(t); t = setTimeout(redraw, 80); }); p.pn.addEventListener('change', redraw); redraw();
        p.onOk(async () => {
            setPref('skin', {amt: p.val('amt'), zone: p.val('zone')}); const full = dataOf(src), o0 = E().copy(full), o = await opts(full); c.busy(T('Peau en un clic…')); await tick();
            E().skinSmooth(full, p.val('amt'), o); c.busy(''); p.close(); toLayer(c, T('✨ Peau'), changedOnly(o0, full));
        });
    };
    function changedOnly(orig, work) { const out = blank(work.width, work.height), g = out.getContext('2d'), id = g.createImageData(work.width, work.height), o = id.data; for (let i = 0; i < o.length; i += 4) if (orig.data[i] !== work.data[i] || orig.data[i + 1] !== work.data[i + 1] || orig.data[i + 2] !== work.data[i + 2]) { o[i] = work.data[i]; o[i + 1] = work.data[i + 1]; o[i + 2] = work.data[i + 2]; o[i + 3] = orig.data[i + 3]; } g.putImageData(id, 0, 0); return out; }
    function toLayer(c, name, cv) { c.setActive(''); const node = c.newLayer(name); node.name = name; node.ops = [{type: 'image', mask: c.addMask(cv), x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1}]; c.renderLayer(node); c.refresh(); c.commit(name); toast(T('« {name} » posé sur un calque : la photo reste dessous (👁 pour comparer, ↶ pour annuler).', {name}), 'success'); }
    ext.rtPlus.faces = c => {
        const s = stOf(c.dlg), src = c.composite(), small = shrink(src, 1000), P0 = pref('faces') || {}, ro = kiosk();
        let boxes = (s?.faceBoxes || []).map(b => ({...b})), mode = P0.mode || 'blur';
        const p = panel(c, {cls: 'h-rt-pro-faces', title: '🙈 Flouter les visages, aidé', hint: 'L’ordinateur propose des cases, tu valides chacune ; tout reste sur cet ordinateur, rien n’est reconnu.', ok: ro ? '' : 'Flouter les visages validés',
            body: `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-pv-cv></canvas><svg data-fc-svg></svg></div><div class="h-rt-pro-side">
                <div class="h-rt-pro-row">${btn('data-fc-find', '🔍 Chercher les visages', false)}</div><p class="muted" data-fc-how></p>
                ${radios('mode', [['blur', '◌ Flou fort', 'discret', 'moins sûr que le noir'], ['pixel', '▦ Gros pixels', 'on voit qu’il y avait un visage'], ['black', '⬛ Noir', 'le plus sûr', 'se voit beaucoup']], mode)}
                ${range('amt', 'Force du flou', 2, 60, num(P0.amt, 24, 2, 60))}
                <p class="h-rt-pro-warn">⚠️ ${esc(T('Vérifie toujours toute la photo : un visage peut être oublié. Glisse sur la photo pour ajouter une case.'))}</p>
                <ul class="h-rt-pro-boxes" data-fc-list></ul>
                <p class="muted">${esc(T('Rien n’est envoyé sur Internet ni gardé, à part les cases ; le caviardage à la main reste dans Image → ⬛ Caviarder.'))}</p>
            </div></div>`});
        const cv = previewStage(p, small), g = cv.getContext('2d'), svg = p.$('[data-fc-svg]'), base = dataOf(small);
        svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
        const fitSvg = () => Object.assign(svg.style, {left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.offsetWidth + 'px', height: cv.offsetHeight + 'px'}); requestAnimationFrame(fitSvg); if (root.ResizeObserver) new root.ResizeObserver(fitSvg).observe(cv);
        const redraw = () => {
            const work = E().copy(base); V().apply(work, boxes.filter(b => b.ok), p.val('mode'), p.val('amt')); g.putImageData(new ImageData(work.data, work.width, work.height), 0, 0);
            svg.textContent = ''; boxes.forEach((b, i) => svg.appendChild(el('rect', {x: b.x, y: b.y, width: b.w, height: b.h, fill: b.ok ? 'rgba(5,93,255,.08)' : 'rgba(255,170,0,.12)', stroke: b.ok ? '#055dff' : '#ff9f00', 'stroke-width': 0.5, 'stroke-dasharray': b.ok ? '' : '1.5 1', 'vector-effect': 'non-scaling-stroke', 'data-fb': i, class: 'h-rt-pro-h'})));
            p.$('[data-fc-list]').innerHTML = boxes.map((b, i) => `<li><span>${b.ok ? '✅' : '❔'} ${esc(T('Case {n}', {n: i + 1}))}${b.src === 'auto' ? ` <small>(${esc(T('proposée'))})</small>` : ''}</span>${btn(`data-fc-ok="${i}"`, b.ok ? '✗ Ne pas flouter' : '✓ Flouter')}<button type="button" class="icon-button small" data-fc-del="${i}" title="${esc(T('Enlever la case'))}" aria-label="${esc(T('Enlever la case'))}">🗑</button></li>`).join('');
            const n = boxes.filter(b => b.ok).length, okb = p.$('[data-pro-ok]'); if (okb) { okb.disabled = !n; okb.textContent = '✓ ' + T('Flouter {n} visage(s)', {n}); }
            if (s) s.faceBoxes = boxes.map(b => ({...b}));
        };
        p.$('[data-fc-find]').addEventListener('click', async e => { const b = e.target.closest('button'); b.disabled = true; const r = await findFaces(small); b.disabled = false;
            const add = r.boxes.filter(x => !boxes.some(y => Math.abs(y.x - x.x) < 3 && Math.abs(y.y - x.y) < 3)); boxes = [...boxes, ...add.map(x => ({...x, ok: false}))];
            p.$('[data-fc-how]').textContent = r.how === 'browser' ? T('{n} case(s) proposée(s) par le navigateur (sur cet ordinateur) : valide chacune.', {n: add.length}) : r.how === 'skin' ? T('{n} case(s) proposée(s) d’après les teintes de peau (approximatif) : valide chacune, ajoute celles qui manquent.', {n: add.length}) : T('Ce navigateur ne sait pas trouver les visages ici (photo en noir et blanc ?) : glisse sur la photo pour poser les cases.');
            redraw(); });
        let drag = null;
        svg.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = posOf(svg, e, 100, 100), hit = e.target.closest('[data-fb]'); if (hit) { const b = boxes[Number(hit.dataset.fb)]; drag = {b, x, y, bx: b.x, by: b.y, moved: false}; } else drag = {x, y, nb: {id: 'm' + Date.now().toString(36), x, y, w: 0.1, h: 0.1, ok: true, src: 'main'}}; try { svg.setPointerCapture(e.pointerId); } catch (_) {} });
        svg.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = posOf(svg, e, 100, 100);
            if (drag.b) { if (Math.hypot(x - drag.x, y - drag.y) > 0.8) drag.moved = true; drag.b.x = drag.bx + x - drag.x; drag.b.y = drag.by + y - drag.y; }
            else { const nb = drag.nb; nb.x = Math.min(x, drag.x); nb.y = Math.min(y, drag.y); nb.w = Math.abs(x - drag.x); nb.h = Math.abs(y - drag.y); if (!boxes.includes(nb) && nb.w > 1 && nb.h > 1) boxes.push(nb); }
            redraw(); });
        svg.addEventListener('pointerup', () => { if (drag?.b && !drag.moved) drag.b.ok = !drag.b.ok; drag = null; boxes = V().clean(boxes).filter(b => b.w > 1 && b.h > 1); redraw(); });
        p.pn.addEventListener('click', e => { const o = e.target.closest('[data-fc-ok]'), d = e.target.closest('[data-fc-del]'); if (o) { const b = boxes[Number(o.dataset.fcOk)]; if (b) b.ok = !b.ok; redraw(); } if (d) { boxes.splice(Number(d.dataset.fcDel), 1); redraw(); } });
        p.pn.addEventListener('change', redraw); p.$('[data-pro="amt"]').addEventListener('input', () => { clearTimeout(p.t); p.t = setTimeout(redraw, 60); }); redraw();
        if (!boxes.length) p.$('[data-fc-find]').click();
        p.onOk(() => {
            if (kiosk()) return toast(T('Mode consultation : rien ne se modifie.'), 'error');
            const ok = boxes.filter(b => b.ok); if (!ok.length) return toast(T('Valide au moins une case (✓ Flouter).'), 'error');
            setPref('faces', {mode: p.val('mode'), amt: p.val('amt')}); const full = dataOf(src), o0 = E().copy(full); V().apply(full, ok, p.val('mode'), p.val('amt'));
            p.close(); toLayer(c, T('🙈 Visages floutés'), changedOnly(o0, full)); toast(T('🙈 {n} visage(s) masqué(s) — vérifie toujours toute la photo.', {n: ok.length}), 'success');
        });
        if (ro) toast(T('Mode consultation : rien ne se modifie.'));
    };

    /* ═════════ 11 🎛️ formats : profil sRGB, AVIF, OpenRaster ═════════ */
    const canvasBlob = (cv, type = 'image/png', q) => new Promise((ok, ko) => cv.toBlob(b => (b ? ok(b) : ko(new Error(T('Image trop grande pour le navigateur.')))), type, q));
    const saveAs = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    async function oraBlob(c) {
        const Z = root.LCNDA_SHEET?.makeZip; if (!Z) throw new Error(T('Le ZIP n’est pas disponible ici.'));
        const u8 = async cv => new Uint8Array(await (await canvasBlob(cv)).arrayBuffer()), list = [{name: T('Photo'), canvas: c.photo(), opacity: 1, visible: true, blend: 'source-over'}, ...c.psdLayers()];
        const layers = []; for (const l of list) layers.push({name: l.name, png: await u8(l.canvas), x: 0, y: 0, opacity: l.opacity ?? 1, visible: l.visible !== false, blend: l.blend || 'source-over'});
        const comp = c.composite(), files = E().oraFiles(layers, c.pw, c.ph, {merged: await u8(comp), thumb: await u8(shrink(comp, 256))});
        return Z(files, 'image/openraster');
    }
    async function oraExport(c, name) { const b = await oraBlob(c); saveAs(b, /\.ora$/i.test(name) ? name : name.replace(/\.[a-z0-9]{2,5}$/i, '') + '.ora'); toast(T('🗂 OpenRaster enregistré : il s’ouvre avec ses calques dans GIMP et Krita.'), 'success'); }
    ext.rtPlus.oraExport = async c => { try { await oraExport(c, `${(c.title() || 'image').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)}.ora`); } catch (e) { toast(e.message, 'error'); } };
    async function oraRead(buf) {
        const U = root.LCNDA_SHEET?.unzip; if (!U) throw new Error(T('Le ZIP n’est pas disponible ici.'));
        const z = await U(buf), mt = z.has('mimetype') ? (await z.text('mimetype')).trim() : ''; if (mt && mt !== 'image/openraster') throw new Error(T('Ce n’est pas un fichier OpenRaster.'));
        const st = E().oraParse(await z.text('stack.xml')), out = [];
        for (const l of st.layers) { const b = await z.read(l.src); if (!b) continue; out.push({...l, blob: new Blob([b], {type: 'image/png'})}); }
        return {W: st.W, H: st.H, layers: out};
    }
    ext.rtProOraRead = oraRead; // (aussi pour les essais)
    ext.rtPlus.oraImport = async (c, file = null) => {
        const f = file || await pickFileObj('.ora,image/openraster'); if (!f) return; if (f.size > 400e6) return toast(T('Fichier trop gros.'), 'error');
        let d; try { d = await oraRead(await f.arrayBuffer()); } catch (e) { return toast(T('OpenRaster illisible : {err}', {err: e.message}), 'error'); }
        if (!d.layers.length) return toast(T('Aucun calque dans ce fichier.'), 'error');
        c.setActive('');
        for (const l of d.layers) { let bm; try { bm = await createImageBitmap(l.blob); } catch (_) { continue; } const cv = blank(bm.width, bm.height); cv.getContext('2d').drawImage(bm, 0, 0);
            const node = c.newLayer(l.name); node.name = l.name; node.ops = [{type: 'image', mask: c.addMask(cv), x: l.x / d.W, y: l.y / d.H, w: bm.width / d.W, h: bm.height / d.H, rot: 0, opacity: 1}]; node.opacity = l.opacity; node.visible = l.visible; if (l.blend !== 'source-over') node.blend = l.blend; c.renderLayer(node); }
        c.refresh(); c.commit(T('OpenRaster importé : {file}', {file: f.name})); c.showTab?.('layers'); toast(T('🗂 {n} calque(s) importé(s) de « {file} ».', {n: d.layers.length, file: f.name}), 'success');
    };
    ext.rtPlus.formats = async c => {
        await avif.check();
        const p = panel(c, {cls: 'h-rt-pro-fmt', dock: true, title: '🎛️ Profils de couleur et formats ouverts', ok: 'OK',
            body: `${check('icc', 'Écrire le profil sRGB dans les PNG et JPG exportés (les couleurs restent justes partout)', pref('icc') !== false)}
                <p class="muted">🪶 ${esc(T(avif.ok ? 'AVIF : proposé dans ⤓ Exporter (fichiers très légers ; ✗ pas lu par les logiciels anciens).' : 'AVIF : ce navigateur ne sait pas en écrire, il n’est donc pas proposé (essaie un navigateur plus récent).'))}</p>
                <p class="muted">🗂 ${esc(T('OpenRaster (.ora) : un format libre avec les calques, lu par GIMP, Krita et MyPaint.'))}</p>
                <div class="h-rt-pro-row">${btn('data-fm-ora', '🗂 Exporter en .ora…')}${btn('data-fm-orai', '🗂 Importer un .ora…')}</div>`});
        p.$('[data-fm-ora]').addEventListener('click', () => ext.rtPlus.oraExport(c)); p.$('[data-fm-orai]').addEventListener('click', () => { p.close(); ext.rtPlus.oraImport(c); });
        p.onOk(() => { setPref('icc', !!p.val('icc')); p.close(); });
    };

    /* ═════════ 15 🖼️ cadre, passe-partout, légende, filigrane ═════════ */
    ext.rtPlus.frame = c => {
        const st = c.st(), f0 = E().frameClean(st.frame) || {mat: 6, matColor: '#f4efe4', border: 0, borderColor: '#1a1a1a', caption: '', capSize: 3.2, capColor: '#222222', capFont: 'serif', wm: '', wmPos: 'br', wmSize: 3, wmOpacity: 45, wmColor: '#ffffff', line: false};
        const POS = [['br', 'En bas à droite'], ['bl', 'En bas à gauche'], ['tr', 'En haut à droite'], ['tl', 'En haut à gauche'], ['c', 'Au milieu'], ['tile', 'Répété en biais']];
        let html = `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage"><canvas data-pv-cv></canvas></div><div class="h-rt-pro-side">
            <div class="h-rt-pro-row">${range('mat', 'Passe-partout (marge)', 0, 40, f0.mat, 0.5, ' %')}${colorSlot('matc', 'Couleur')}</div>${check('line', 'Filet autour de la photo (tirage ancien)', f0.line)}
            <div class="h-rt-pro-row">${range('border', 'Cadre', 0, 15, f0.border, 0.5, ' %')}${colorSlot('bc', 'Couleur')}</div>
            <label class="h-rt-pro-f">${esc(T('Légende sous la photo'))}<input type="text" maxlength="200" data-pro="cap" value="${esc(f0.caption)}" placeholder="${esc(T('ex. Mariage MAZAUD – LACOMBE, 1932'))}"></label>
            <label class="h-rt-pro-f">${esc(T('Filigrane'))}<input type="text" maxlength="120" data-pro="wm" value="${esc(f0.wm)}" placeholder="${esc(T('ex. © Famille DURAND'))}"></label>
            ${adv(`<div class="h-rt-pro-row">${range('cs', 'Taille de la légende', 1, 10, f0.capSize, 0.1, ' %')}${colorSlot('cc', 'Couleur de la légende')}</div>
                <label class="h-rt-pro-f">${esc(T('Police de la légende'))}<select data-pro="cf">${[['serif', 'Classique (Georgia)'], ['sans', 'Moderne'], ['script', 'Manuscrite']].map(([v, l]) => `<option value="${v}"${f0.capFont === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <label class="h-rt-pro-f">${esc(T('Place du filigrane'))}<select data-pro="wp">${POS.map(([v, l]) => `<option value="${v}"${f0.wmPos === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <div class="h-rt-pro-row">${range('ws', 'Taille du filigrane', 1, 30, f0.wmSize, 0.5, ' %')}${range('wo', 'Opacité du filigrane', 5, 100, f0.wmOpacity, 1, ' %')}${colorSlot('wc', 'Couleur du filigrane')}</div>`)}
            <p class="muted">${esc(T('Ajouté à l’image finale (exporter, enregistrer, imprimer) ; la photo et ses calques ne changent pas.'))}</p>
        </div></div>`;
        [['matc', f0.matColor], ['bc', f0.borderColor], ['cc', f0.capColor], ['wc', f0.wmColor]].forEach(([k, v]) => { html = colorAt(html, k, v); });
        const p = panel(c, {cls: 'h-rt-pro-frame', title: '🖼️ Cadre, passe-partout, légende, filigrane', hint: 'Une photo prête à offrir.', ok: 'Appliquer', body: html, extra: st.frame ? btn('data-fr-del', '🗑 Enlever') : ''});
        const base = shrink(c.composite(), 700), cv = p.$('[data-pv-cv]'), g0 = cv.getContext('2d');
        const cur = () => E().frameClean({mat: p.val('mat'), matColor: p.colors.matc?.value, border: p.val('border'), borderColor: p.colors.bc?.value, line: p.val('line'), caption: p.val('cap'), capSize: p.val('cs'), capColor: p.colors.cc?.value, capFont: p.val('cf'), wm: p.val('wm'), wmPos: p.val('wp'), wmSize: p.val('ws'), wmOpacity: p.val('wo'), wmColor: p.colors.wc?.value});
        let raf = 0; const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const out = ext.rtProFrame(base, cur()); cv.width = out.width; cv.height = out.height; g0.drawImage(out, 0, 0); }); };
        p.pn.addEventListener('input', redraw); p.pn.addEventListener('change', redraw); redraw();
        p.$('[data-fr-del]')?.addEventListener('click', () => { delete st.frame; p.close(); c.refresh(); c.commit(T('Cadre enlevé')); });
        p.onOk(() => { const f = cur(); if (f) st.frame = f; else delete st.frame; p.close(); c.refresh(); c.commit(f ? T('Cadre, légende et filigrane') : T('Cadre enlevé')); if (f) toast(T('🖼️ Ajouté à l’image finale : ⤓ Exporter pour le voir en grand.'), 'success'); });
    };

    /* ═════════ 16 🖨 impression en taille réelle ═════════ */
    ext.rtPlus.printSize = async c => {
        const P0 = pref('print') || {}, M = E();
        const PH = [['3.5x4.5', '3,5 × 4,5 cm (identité)'], ['6x9', '6 × 9 cm'], ['9x13', '9 × 13 cm'], ['10x15', '10 × 15 cm'], ['13x18', '13 × 18 cm'], ['15x21', '15 × 21 cm'], ['18x24', '18 × 24 cm'], ['20x30', '20 × 30 cm'], ['A4', 'A4 entière']];
        const PA = [['A4', 'A4 (21 × 29,7 cm)'], ['A5', 'A5'], ['A3', 'A3'], ['letter', 'Lettre US'], ['10x15', 'Papier photo 10 × 15'], ['13x18', 'Papier photo 13 × 18']];
        const p = panel(c, {cls: 'h-rt-pro-print', title: '🖨 Imprimer en taille réelle', hint: 'À la vraie taille (10 × 15, 13 × 18, A4…), plusieurs par page, avec traits de coupe.', ok: '🖨 Imprimer',
            body: `<div class="h-rt-pro-cols"><div class="h-rt-pro-stage is-page"><svg data-pr-svg></svg></div><div class="h-rt-pro-side">
                <label class="h-rt-pro-f">${esc(T('Taille de la photo'))}<select data-pro="photo">${PH.map(([v, l]) => `<option value="${v}"${(P0.photo || '10x15') === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <label class="h-rt-pro-f">${esc(T('Papier'))}<select data-pro="paper">${PA.map(([v, l]) => `<option value="${v}"${(P0.paper || 'A4') === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                ${radios('fit', [['cover', 'Remplir la case', 'pas de bord blanc', 'les bords sont un peu coupés'], ['contain', 'Photo entière', 'rien n’est coupé', 'bandes blanches possibles']], P0.fit || 'cover')}
                ${range('count', 'Nombre sur la page (0 : le plus possible)', 0, 30, num(P0.count, 0, 0, 30))}
                ${check('marks', 'Traits de coupe', P0.marks !== false)}
                ${adv(`${check('land', 'Page à l’italienne (couchée)', !!P0.land)}<div class="h-rt-pro-row">${range('margin', 'Marge', 0, 25, num(P0.margin, 6, 0, 25), 1, ' mm')}${range('gap', 'Espace entre les photos', 0, 20, num(P0.gap, 3, 0, 20), 1, ' mm')}</div>`)}
                <p class="h-rt-pro-warn" data-pr-info></p>
                <p class="h-rt-pro-warn">⚠️ ${esc(T('Dans la fenêtre d’impression, choisis l’échelle « 100 % » (taille réelle) et décoche « Ajuster à la page », sinon les tailles changent.'))}</p>
            </div></div>`, extra: btn('data-pr-layout', '📐 Améliorer dans l’atelier de mise en page')});
        const plan = () => M.printPlan({paper: p.val('paper'), landscape: !!p.val('land'), photo: p.val('photo'), margin: p.val('margin'), gap: p.val('gap'), count: p.val('count')});
        const svg = p.$('[data-pr-svg]'), ratio = c.pw / c.ph;
        const redraw = () => { const P = plan(); svg.setAttribute('viewBox', `0 0 ${P.page.w} ${P.page.h}`); svg.textContent = ''; svg.appendChild(el('rect', {x: 0, y: 0, width: P.page.w, height: P.page.h, fill: '#fff', stroke: '#111', 'stroke-width': 0.6}));
            P.cells.forEach(q => { svg.appendChild(el('rect', {x: q.x, y: q.y, width: q.w, height: q.h, fill: '#cfe0f5', stroke: '#055dff', 'stroke-width': 0.4})); });
            p.$('[data-pr-info]').textContent = P.fits ? T('{n} photo(s) sur la page, à {w} × {h} mm.', {n: P.cells.length, w: Math.round(P.cells[0]?.w || 0), h: Math.round(P.cells[0]?.h || 0)}) : T('Cette taille ne tient pas sur ce papier : choisis un papier plus grand.'); void ratio; };
        p.pn.addEventListener('input', redraw); p.pn.addEventListener('change', redraw); redraw();
        const save = () => setPref('print', {photo: p.val('photo'), paper: p.val('paper'), fit: p.val('fit'), count: p.val('count'), marks: p.val('marks'), land: p.val('land'), margin: p.val('margin'), gap: p.val('gap')});
        p.$('[data-pr-layout]').addEventListener('click', async () => { try { const cv = await c.renderFull(), b = await canvasBlob(cv, 'image/jpeg', 0.95); if (!ext.sendImage) throw new Error(T('L’atelier de mise en page n’est pas disponible ici.')); ext.sendImage(b, {title: c.title() || T('Photo'), to: 'layout'}); } catch (e) { toast(e.message, 'error'); } });
        p.onOk(async () => {
            const P = plan(); if (!P.fits) return toast(T('Cette taille ne tient pas sur ce papier : choisis un papier plus grand.'), 'error'); save();
            c.busy(T('Préparation de l’impression…')); let full; try { full = await c.renderFull(); } catch (e) { c.busy(''); return toast(e.message, 'error'); } c.busy('');
            printSheet(P, full, {fit: p.val('fit'), marks: !!p.val('marks'), title: c.title() || 'Photo'});
        });
    };
    /** la page HTML d'impression : tailles en mm, @page sans marge, une image par case (tournée si la case est couchée) */
    function sheetHtml(P, url, urlRot, {fit, marks, title}) {
        const css = [`@page{size:${P.page.w}mm ${P.page.h}mm;margin:0}`, 'html,body{margin:0;padding:0;background:#fff}', `.pg{position:relative;width:${P.page.w}mm;height:${P.page.h}mm;overflow:hidden}`, `.c{position:absolute;overflow:hidden}.c img{width:100%;height:100%;object-fit:${fit === 'contain' ? 'contain' : 'cover'};display:block}`, '.m{position:absolute;background:#000}'];
        let body = ''; const ml = 4, mo = 1, t = 0.2;
        P.cells.forEach((q, i) => { css.push(`.c${i}{left:${q.x}mm;top:${q.y}mm;width:${q.w}mm;height:${q.h}mm}`); body += `<div class="c c${i}"><img alt="" src="${q.useRot ? urlRot : url}"></div>`;
            if (marks) [[q.x, q.y], [q.x + q.w, q.y], [q.x, q.y + q.h], [q.x + q.w, q.y + q.h]].forEach(([x, y], k) => { const sx = k % 2 ? 1 : -1, sy = k > 1 ? 1 : -1; css.push(`.m${i}h${k}{left:${sx > 0 ? x + mo : x - mo - ml}mm;top:${y - t / 2}mm;width:${ml}mm;height:${t}mm}.m${i}v${k}{left:${x - t / 2}mm;top:${sy > 0 ? y + mo : y - mo - ml}mm;width:${t}mm;height:${ml}mm}`); body += `<i class="m m${i}h${k}"></i><i class="m m${i}v${k}"></i>`; }); });
        return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css.join('\n')}</style></head><body><div class="pg">${body}</div></body></html>`;
    }
    ext.rtProSheetHtml = sheetHtml; // (aussi pour les essais)
    async function printSheet(P, full, o) {
        const land = full.width > full.height, rot = blank(full.height, full.width), rg = rot.getContext('2d'); rg.translate(rot.width, 0); rg.rotate(Math.PI / 2); rg.drawImage(full, 0, 0);
        P.cells.forEach(q => { q.useRot = (q.w > q.h) !== land && Math.abs(q.w - q.h) > 0.5; });
        const u1 = URL.createObjectURL(await canvasBlob(full, 'image/jpeg', 0.95)), u2 = URL.createObjectURL(await canvasBlob(rot, 'image/jpeg', 0.95));
        const f = document.createElement('iframe'); f.className = 'h-rt-pro-printframe'; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
        const doc = f.contentDocument; doc.open(); doc.write(sheetHtml(P, u1, u2, o)); doc.close();
        const imgs = [...doc.images]; await Promise.all(imgs.map(im => (im.complete ? 1 : new Promise(r => { im.addEventListener('load', r); im.addEventListener('error', r); }))));
        try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) {}
        setTimeout(() => { f.remove(); URL.revokeObjectURL(u1); URL.revokeObjectURL(u2); }, 60000);
    }

    /* ═════════ le style ═════════ */
    function ensureCss() {
        if (document.getElementById('h-rt-pro-css')) return;
        const st = document.createElement('style'); st.id = 'h-rt-pro-css'; st.textContent = `
.h-rt-pro{position:absolute;inset:8px;z-index:21;display:flex;flex-direction:column;gap:8px;padding:12px;background:var(--white,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);border-radius:0;box-shadow:5px 5px 0 var(--blue,#055dff);overflow:auto;min-width:0}
.h-rt-pro.is-dock{inset:auto 8px 8px 8px;max-height:min(52%,420px)}
.h-rt-pro header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.h-rt-pro header small{opacity:.75}
.h-rt-pro-body{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0}
.h-rt-pro-foot{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.h-rt-pro-sp{flex:1}
.h-rt-pro-row{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.h-rt-pro-r{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:120px;flex:1 1 140px;max-width:260px}.h-rt-pro-r output{font-variant-numeric:tabular-nums;opacity:.8}
.h-rt-pro-f{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}.h-rt-pro-f input,.h-rt-pro-f select{max-width:100%;min-width:0}
.h-rt-pro-ck{display:flex;gap:6px;align-items:center;font-size:13px}
.h-rt-pro-radios{display:grid;gap:6px}.h-rt-pro-radios label{display:flex;gap:8px;align-items:flex-start;border:2px solid var(--ink,#111);padding:6px 8px;cursor:pointer;border-radius:0}
.h-rt-pro-radios label:has(input:checked){border-color:var(--blue,#055dff);box-shadow:3px 3px 0 var(--blue,#055dff)}.h-rt-pro-radios small{display:block;opacity:.75;font-size:12px}.h-rt-pro-radios input{margin-top:3px;flex:none}
.h-rt-pro-adv>summary{cursor:pointer;font-weight:700;font-size:13px}.h-rt-pro-advb{display:flex;flex-direction:column;gap:8px;padding-top:6px}
.h-rt-pro-col{display:inline-flex;gap:6px;align-items:center;font-size:13px}
.h-rt-pro-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,300px);gap:10px;flex:1;min-height:0}
.h-rt-pro-side{display:flex;flex-direction:column;gap:8px;min-width:0;overflow:auto}
.h-rt-pro-stage{position:relative;min-height:180px;display:grid;place-items:center;overflow:hidden;background:repeating-conic-gradient(#ddd 0 25%,#f4f4f4 0 50%) 0 0/16px 16px;border:1px solid var(--ink,#111)}
.h-rt-pro-stage canvas{max-width:100%;max-height:100%;display:block}.h-rt-pro-stage canvas.is-pick{cursor:crosshair}.h-rt-pro-stage svg{position:absolute;touch-action:none}.h-rt-pro-stage.is-page{background:#e8eaee}.h-rt-pro-stage.is-page svg{position:static;width:100%;height:auto;max-height:60vh}
.h-rt-pro-h{cursor:move}
.h-rt-pro-warn{border-left:4px solid #b54708;padding:4px 8px;font-size:13px;margin:0}
.h-rt-pro-chips{display:flex;flex-wrap:wrap;gap:4px}.h-rt-pro-chip{display:inline-flex;gap:3px;align-items:center;border:1px solid var(--ink,#111);padding:1px 4px;font-size:12px}.h-rt-pro-chip i{display:inline-block;width:12px;height:12px;border:1px solid var(--ink,#111)}
.h-rt-pro-boxes,.h-rt-pro-plist,.h-rt-pro-snaplist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.h-rt-pro-boxes li,.h-rt-pro-plist li,.h-rt-pro-snaplist li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid var(--ink,#111);padding:3px 6px;font-size:13px}.h-rt-pro-plist li.is-on{border:2px solid var(--blue,#055dff)}
.h-rt-pro-snaps{border:2px solid var(--ink,#111);box-shadow:3px 3px 0 var(--blue,#055dff);padding:8px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px}.h-rt-pro-snaps input{flex:1 1 140px;min-width:0}
.h-rt-pro-cap{position:absolute;z-index:6;touch-action:none}
.h-rt-pro-ov{position:absolute;z-index:5;pointer-events:none;overflow:visible}.h-rt-pro-ov .h-rt-pro-gl{pointer-events:stroke;cursor:move}.h-rt-pro-ov.is-tool{pointer-events:auto;cursor:crosshair;touch-action:none}.h-rt-pro-ov .h-rt-pro-h{pointer-events:all}
.h-rt-pro-rulers{position:absolute;z-index:6;pointer-events:none}.h-rt-pro-rulers canvas{position:absolute;pointer-events:auto;cursor:copy}.h-rt-pro-rulers [data-rul="h"]{left:0;top:-18px}.h-rt-pro-rulers [data-rul="v"]{left:-18px;top:0}
.h-rt-pro-rulers button{position:absolute;left:-18px;top:-18px;width:18px;height:18px;padding:0;font-size:8px;border:1px solid var(--ink,#111);background:var(--white,#fff);color:var(--ink,#111);pointer-events:auto;border-radius:0;cursor:pointer}
.h-rt-pro-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;border:2px solid var(--ink,#111);box-shadow:3px 3px 0 var(--blue,#055dff);padding:6px 8px;margin:0 0 6px;background:var(--white,#fff);font-size:13px}.h-rt-pro-bar small{opacity:.75;flex:1 1 200px}
[data-rt-pro-tool].is-on{outline:2px solid var(--blue,#055dff);outline-offset:-2px}
.h-rt-pro-printframe{position:fixed;right:0;bottom:0;width:0;height:0;border:0}
@media (max-width:700px){.h-rt-pro{inset:0;padding:10px}.h-rt-pro.is-dock{inset:auto 0 0 0;max-height:60%}.h-rt-pro-cols{grid-template-columns:1fr}.h-rt-pro-r{max-width:none}}
:root[data-theme="dark"] .h-rt-pro-rulers button{background:#1b1f27;color:#eef1f6}`;
        document.head.appendChild(st);
    }
})(typeof window !== 'undefined' ? window : globalThis);
