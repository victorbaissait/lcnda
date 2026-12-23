/**
 * 🎚️ Retouche — outils v3b (menu Image → 🧰 Plus d'outils ; les calculs : app-retouch-outils-engine.js, window.LCNDA_RTO) :
 *   👁 yeux rouges (un clic par œil, ou « Chercher »), ☀ densité − / ● densité + / 🧽 éponge / 👆 doigt (pinceaux),
 *   🎛 mélangeur de couches, couleur sélective, balance des couleurs (avec mes réglages enregistrés), 📊 histogramme et pipette d'infos
 *   (plusieurs points : RVB, TSL, hexadécimal), 🔭 correction d'objectif (distorsion, aberration chromatique, vignetage ; mes profils),
 *   🧵 séparation de fréquences (lisser les tons, adoucir la texture), 🗂 découper plusieurs photos scannées ensemble (chaque photo
 *   devient un nouveau média, ↶ les retire), 🌗 fusion HDR et 🎯 empilement de netteté (images alignées, décalage corrigé au choix).
 * Chaque outil pose son résultat sur un CALQUE (la photo reste dessous : 👁 pour comparer, ↶ annule) ; rien ne part sur Internet.
 * Réglages retenus : localStorage « genealogie-retouch-outils » (dans 💾 Réglages enregistrés). Essai : tests/test-outils-v3b.js.
 */
(function (root) {
    'use strict';
    if (typeof document === 'undefined') return;
    const T = (s, v) => { const I = root.LCNDA_I18N; return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, R = () => root.LCNDA_RTO, UI = () => root.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const tick = () => new Promise(r => setTimeout(r, 30));
    const KEY = 'genealogie-retouch-outils';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const pref = k => { const v = prefs()[k]; return v && typeof v === 'object' ? v : {}; };
    const setPref = (k, v) => { try { const p = prefs(); p[k] = {...(p[k] || {}), ...v}; localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} };
    const num = (v, d, a, b) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
    const blank = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const dataOf = cv => cv.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, cv.width, cv.height);
    const asImg = id => ({width: id.width, height: id.height, data: id.data});
    const toCanvas = (img, cv = null) => { const c = cv || blank(img.width, img.height); if (c.width !== img.width) c.width = img.width; if (c.height !== img.height) c.height = img.height; c.getContext('2d').putImageData(new ImageData(img.data instanceof Uint8ClampedArray ? img.data : new Uint8ClampedArray(img.data), img.width, img.height), 0, 0); return c; };
    const shrink = (cv, max) => { const k = Math.min(1, max / Math.max(cv.width, cv.height)); if (k >= 1) return cv; const c = blank(cv.width * k, cv.height * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, c.width, c.height); return c; };
    const posOf = (cv, e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    const range = (k, label, min, max, val, step = 1, unit = '') => `<label class="h-rt-v3-r"><span>${esc(T(label))} <output data-v3o="${k}">${esc(String(val))}${esc(unit)}</output></span><input type="range" data-v3="${k}" min="${min}" max="${max}" step="${step}" value="${esc(String(val))}" data-unit="${esc(unit)}"></label>`;
    const seg = (k, items, on) => `<span class="h-rt-v3-seg" role="radiogroup" data-v3seg="${k}">${items.map(([v, l, h]) => `<button type="button" class="button small secondary${v === on ? ' is-on' : ''}" data-v3s="${k}:${v}" aria-pressed="${v === on}"${h ? ` title="${esc(T(h))}"` : ''}>${esc(T(l))}</button>`).join('')}</span>`;

    /** l'image telle qu'on la voit (tous les calques) : pour les réglages posés au-dessus */
    const visible = c => (c.composite ? c.composite() : c.photo());
    /** un calque de pixels avec ce canvas (à la taille de la photo) */
    function toLayer(c, name, cv, msg) {
        c.setActive(''); const node = c.newLayer(name); node.ops = [{type: 'image', mask: c.addMask(cv), x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1}]; c.renderLayer(node);
        c.refresh(); c.commit(name); toast(msg || T('« {name} » posé sur un calque : la photo reste dessous (👁 pour comparer, ↶ pour annuler).', {name}), 'success');
    }
    /** seulement les pixels changés (le reste transparent) */
    function changedOnly(orig, work) {
        const o = new Uint8ClampedArray(work.data.length);
        for (let i = 0; i < o.length; i += 4) if (orig.data[i] !== work.data[i] || orig.data[i + 1] !== work.data[i + 1] || orig.data[i + 2] !== work.data[i + 2]) { o[i] = work.data[i]; o[i + 1] = work.data[i + 1]; o[i + 2] = work.data[i + 2]; o[i + 3] = orig.data[i + 3]; }
        return {width: work.width, height: work.height, data: o};
    }
    const anyChange = (a, b) => { for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) return true; return false; };
    /** la fenêtre posée sur la photo : en-tête, corps, boutons ; renvoie {pn, $, $$, val, close} */
    function panel(c, {cls, title, hint, body, ok = 'Appliquer (calque)', extra = ''}) {
        ensureCss(); c.dlg.querySelector('.h-rt-v3')?.remove(); c.dlg.querySelector('.h-rt-liq')?.remove();
        const pn = document.createElement('div'); pn.className = `h-rt-v3 ${cls}`; pn.setAttribute('role', 'region'); pn.setAttribute('aria-label', T(title));
        pn.innerHTML = `<header><b>${esc(T(title))}</b><small>${esc(T(hint))}</small></header><div class="h-rt-v3-body">${body}</div>
            <div class="h-rt-fxbtns h-rt-v3-foot">${extra}<span style="flex:1"></span><button type="button" class="button small secondary" data-v3-cancel>${esc(T(ok ? 'Annuler' : 'Fermer'))}</button>${ok ? `<button type="button" class="button small" data-v3-ok>✓ ${esc(T(ok))}</button>` : ''}</div>`;
        c.left.appendChild(pn);
        const $ = s => pn.querySelector(s), $$ = s => [...pn.querySelectorAll(s)];
        const val = k => { const i = $(`[data-v3="${k}"]`); return i ? (i.type === 'checkbox' ? i.checked : i.type === 'range' || i.type === 'number' ? Number(i.value) : i.value) : undefined; };
        pn.addEventListener('input', e => { const k = e.target.dataset.v3; if (!k) return; const o = $(`[data-v3o="${k}"]`); if (o) o.textContent = e.target.value + (e.target.dataset.unit || ''); });
        pn.addEventListener('click', e => { const b = e.target.closest('[data-v3s]'); if (!b) return; const [k] = b.dataset.v3s.split(':'); $$(`[data-v3s^="${k}:"]`).forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); }); });
        const close = () => pn.remove();
        pn.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
        $('[data-v3-cancel]').addEventListener('click', close);
        return {pn, $, $$, val, close, segOf: k => $(`[data-v3s^="${k}:"].is-on`)?.dataset.v3s.split(':')[1]};
    }
    /** l'anneau du pinceau sur la scène */
    function ring(stage, cv, getR) {
        const el = document.createElement('i'); el.className = 'h-rt-v3-ring'; el.hidden = true; stage.appendChild(el);
        cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(), s = stage.getBoundingClientRect(), d = 2 * getR() * r.width / cv.width; el.hidden = false; Object.assign(el.style, {width: d + 'px', height: d + 'px', left: (e.clientX - s.left - d / 2) + 'px', top: (e.clientY - s.top - d / 2) + 'px'}); });
        cv.addEventListener('pointerleave', () => { el.hidden = true; });
    }
    /** le SVG (points, grille, cadres) posé exactement sur le canvas, quelle que soit la place */
    function cover(stage, cv, svg) {
        const fit = () => Object.assign(svg.style, {left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.offsetWidth + 'px', height: cv.offsetHeight + 'px'});
        fit(); requestAnimationFrame(fit); if (root.ResizeObserver) new root.ResizeObserver(fit).observe(stage);
    }
    /** ↶ par coup de pinceau : on garde seulement les morceaux touchés (pas toute l'image) */
    function regionUndo(arrays, W, per = 1, budget = 3e8) {
        const strokes = []; let cur = null, curBytes = 0;
        const total = () => strokes.reduce((n, s) => n + s.bytes, 0);
        return {
            start() { cur = []; curBytes = 0; },
            save(b) { if (!cur || !b) return; const as = arrays(), bytes = (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1) * per * as.reduce((n, a) => n + a.BYTES_PER_ELEMENT, 0);
                if (curBytes + bytes > budget) { strokes.length = 0; cur = null; return; } // un coup trop grand pour être gardé : plus de ↶ (mieux que de manquer de mémoire)
                curBytes += bytes; const parts = as.map(a => { const rows = []; for (let y = b.y0; y <= b.y1; y++) rows.push(a.slice((y * W + b.x0) * per, (y * W + b.x1 + 1) * per)); return rows; }); cur.push({b, parts}); },
            end() { if (cur && cur.length) { cur.bytes = curBytes; strokes.push(cur); while (strokes.length > 25 || (strokes.length > 1 && total() > budget)) strokes.shift(); } cur = null; },
            undo() { const s = strokes.pop(); if (!s) return null; const as = arrays(); let box = null;
                for (let k = s.length - 1; k >= 0; k--) { const {b, parts} = s[k]; parts.forEach((rows, j) => rows.forEach((row, r) => as[j].set(row, ((b.y0 + r) * W + b.x0) * per)));
                    box = box ? {x0: Math.min(box.x0, b.x0), y0: Math.min(box.y0, b.y0), x1: Math.max(box.x1, b.x1), y1: Math.max(box.y1, b.y1)} : {...b}; }
                return box; },
            get size() { return strokes.length; }};
    }
    /** mes réglages enregistrés (un nom → des valeurs) : liste, garder, supprimer (↶) */
    function presetsUi(key, get, set) {
        const list = () => { const p = pref(key).presets; return p && typeof p === 'object' ? p : {}; };
        const html = () => `<div class="h-rt-v3-row h-rt-v3-presets"><label>${esc(T('Mes réglages'))}<select data-v3pre><option value="">${esc(T('— choisir —'))}</option>${Object.keys(list()).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>
            <label>${esc(T('Nom'))}<input data-v3prename maxlength="40" placeholder="${esc(T('Mon appareil, mon scanner…'))}"></label><button type="button" class="button small secondary" data-v3presave>💾 ${esc(T('Garder'))}</button><button type="button" class="button small secondary" data-v3predel aria-label="${esc(T('Supprimer ce réglage'))}">🗑</button></div>`;
        const bind = pn => {
            const refresh = () => { const box = pn.querySelector('.h-rt-v3-presets'); if (box) box.outerHTML = html(); };
            pn.addEventListener('change', e => { if (!e.target.matches('[data-v3pre]')) return; const v = list()[e.target.value]; if (v) set(v); });
            pn.addEventListener('click', e => {
                if (e.target.closest('[data-v3presave]')) { const n = (pn.querySelector('[data-v3prename]').value || '').trim().slice(0, 40); if (!n) return toast(T('Donne un nom à ce réglage.'), 'error'); setPref(key, {presets: {...list(), [n]: get()}}); refresh(); return toast(T('Réglage « {name} » gardé.', {name: n}), 'success'); }
                if (e.target.closest('[data-v3predel]')) { const n = pn.querySelector('[data-v3pre]').value; if (!n) return; const before = list(), after = {...before}; delete after[n]; setPref(key, {presets: after}); refresh();
                    undoToast(T('Réglage « {name} » supprimé.', {name: n}), {undo: () => { setPref(key, {presets: before}); refresh(); }}); }
            });
        };
        return {html, bind};
    }

    /* ═════════ 22. 👁 yeux rouges ═════════ */
    ext.rtPlus = ext.rtPlus || {};
    ext.rtPlus.redEye = async c => {
        const src = visible(c), W = src.width, H = src.height, orig = asImg(dataOf(src)), work = R().copy(orig), P = pref('redeye');
        const p = panel(c, {cls: 'h-rt-v3-redeye', title: '👁 Yeux rouges', hint: 'Clique au milieu de chaque œil rouge (ou « Chercher ») : seul le rouge de la pupille change.',
            body: `<div class="h-rt-v3-row">${range('size', 'Taille', 3, Math.max(20, Math.round(Math.max(W, H) / 12)), num(P.size, Math.max(6, Math.round(Math.max(W, H) / 60)), 3, 2000), 1, ' px')}${range('force', 'Force', 10, 100, num(P.force, 90, 10, 100), 1, ' %')}${range('sens', 'Sensibilité', 0, 100, num(P.sens, 50, 0, 100), 1, ' %')}
                <button type="button" class="button small secondary" data-re-find>🔍 ${esc(T('Chercher les yeux rouges'))}</button></div>
                <div class="h-rt-v3-stage"><canvas data-re-cv width="${W}" height="${H}" style="cursor:crosshair"></canvas></div>`,
            extra: `<button type="button" class="button small secondary" data-re-undo disabled>↶ ${esc(T('Annuler le clic'))}</button>`});
        const cv = p.$('[data-re-cv]'), g = cv.getContext('2d'), hist = [], img = new ImageData(work.data, W, H);
        const paint = () => { g.putImageData(img, 0, 0); p.$('[data-re-undo]').disabled = !hist.length; };
        paint(); ring(p.$('.h-rt-v3-stage'), cv, () => p.val('size'));
        const opt = () => ({strength: p.val('force') / 100, thresh: 2.4 - p.val('sens') / 100 * 1.2});
        const fix = list => { hist.push(new Uint8ClampedArray(work.data)); if (hist.length > Math.max(2, Math.min(15, Math.floor(3e8 / work.data.length)))) hist.shift(); let n = 0; list.forEach(e => { n += R().redEye(work, e.x, e.y, e.r, opt()); }); paint(); return n; };
        cv.addEventListener('click', e => { const [x, y] = posOf(cv, e), n = fix([{x, y, r: p.val('size')}]); if (!n) toast(T('Pas de rouge à cet endroit : augmente la taille ou la sensibilité.')); });
        p.$('[data-re-find]').addEventListener('click', () => { const f = R().findRedEyes(orig, {thresh: 2.2 - p.val('sens') / 100 * 0.8}); if (!f.length) return toast(T('Aucun œil rouge trouvé : clique toi-même sur chaque œil.')); fix(f); toast(T('{n} œil(s) rouge(s) corrigé(s) : vérifie, ↶ si c’est trop.', {n: f.length}), 'success'); });
        p.$('[data-re-undo]').addEventListener('click', () => { const h = hist.pop(); if (h) work.data.set(h); paint(); });
        p.$('[data-v3-ok]').addEventListener('click', () => {
            setPref('redeye', {size: p.val('size'), force: p.val('force'), sens: p.val('sens')});
            if (!anyChange(orig, work)) { p.close(); return toast(T('Rien n’a été corrigé.')); }
            p.close(); toLayer(c, T('Yeux rouges'), toCanvas(changedOnly(orig, work)));
        });
    };

    /* ═════════ 23. ☀ densité − / ● densité + / 🧽 éponge / 👆 doigt ═════════ */
    const DTOOLS = [['dodge', '☀ Densité −', 'Éclaircir sous le pinceau'], ['burn', '● Densité +', 'Foncer sous le pinceau'], ['sponge', '🧽 Éponge', 'Plus ou moins de couleur'], ['smudge', '👆 Doigt', 'Étirer la couleur comme au doigt']];
    ext.rtPlus.dodge = async c => {
        const src = visible(c), W = src.width, H = src.height, orig = asImg(dataOf(src)), work = R().copy(orig), P = pref('dodge');
        const p = panel(c, {cls: 'h-rt-v3-dodge', title: '☀ Densité, éponge et doigt', hint: 'Peins sur la photo : éclaircir, foncer, plus ou moins de couleur, étirer.',
            body: `<div class="h-rt-v3-row">${seg('tool', DTOOLS.map(([k, l, h]) => [k, l, h]), DTOOLS.some(d => d[0] === P.tool) ? P.tool : 'dodge')}</div>
                <div class="h-rt-v3-row">${range('size', 'Taille', 2, Math.max(50, Math.round(Math.max(W, H) / 4)), num(P.size, Math.round(Math.max(W, H) / 25), 2, 3000), 1, ' px')}${range('force', T('Exposition', {ctx: 'photo'}), 1, 100, num(P.force, 30, 1, 100), 1, ' %')}${range('hard', 'Dureté', 0, 95, num(P.hard, 30, 0, 95), 1, ' %')}
                    <label class="h-rt-v3-sel" data-dd-range>${esc(T('Plage'))}<select data-v3="range">${[['shadows', 'Ombres'], ['midtones', 'Tons moyens'], ['highlights', 'Hautes lumières']].map(([k, l]) => `<option value="${k}"${(P.range || 'midtones') === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                    <label class="h-rt-v3-sel" data-dd-sponge hidden>${esc(T('Éponge'))}<select data-v3="sponge"><option value="desat">${esc(T('Désaturer'))}</option><option value="sat"${P.sponge === 'sat' ? ' selected' : ''}>${esc(T('Saturer'))}</option></select></label></div>
                <div class="h-rt-v3-stage"><canvas data-dd-cv width="${W}" height="${H}" style="cursor:none;touch-action:none"></canvas></div>`,
            extra: `<button type="button" class="button small secondary" data-dd-undo disabled>↶ ${esc(T('Annuler le coup'))}</button>`});
        const cv = p.$('[data-dd-cv]'), g = cv.getContext('2d'), img = new ImageData(work.data, W, H), U = regionUndo(() => [work.data], W, 4);
        g.putImageData(img, 0, 0); ring(p.$('.h-rt-v3-stage'), cv, () => p.val('size') / 2);
        const sync = () => { const t = p.segOf('tool'); p.$('[data-dd-range]').hidden = !['dodge', 'burn'].includes(t); p.$('[data-dd-sponge]').hidden = t !== 'sponge'; };
        p.pn.addEventListener('click', e => { if (e.target.closest('[data-v3s]')) sync(); }); sync();
        let down = null, o = {};
        const put = b => { if (b) g.putImageData(img, 0, 0, b.x0, b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1); };
        const dabAt = (x, y) => { const r = p.val('size') / 2, t = p.segOf('tool'), b0 = {x0: Math.max(0, Math.floor(x - r)), y0: Math.max(0, Math.floor(y - r)), x1: Math.min(W - 1, Math.ceil(x + r)), y1: Math.min(H - 1, Math.ceil(y + r))};
            if (b0.x0 > b0.x1 || b0.y0 > b0.y1) return; U.save(b0); o.range = p.val('range'); o.sponge = p.val('sponge'); o.hard = p.val('hard') / 100;
            put(R().dab(work, t, x, y, r, p.val('force') / 100 * (t === 'smudge' ? 0.9 : 0.35), o)); };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); U.start(); o = {}; const [x, y] = posOf(cv, e); down = {x, y}; dabAt(x, y); });
        cv.addEventListener('pointermove', e => { if (!down) return; const [x, y] = posOf(cv, e), d = Math.hypot(x - down.x, y - down.y), stp = Math.max(1, p.val('size') / 8), n = Math.floor(d / stp);
            for (let s = 1; s <= n; s++) dabAt(down.x + (x - down.x) * s / n, down.y + (y - down.y) * s / n); if (n) down = {x, y}; });
        const up = () => { if (!down) return; down = null; U.end(); p.$('[data-dd-undo]').disabled = !U.size; };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        p.$('[data-dd-undo]').addEventListener('click', () => { put(U.undo()); p.$('[data-dd-undo]').disabled = !U.size; });
        p.$('[data-v3-ok]').addEventListener('click', () => {
            setPref('dodge', {tool: p.segOf('tool'), size: p.val('size'), force: p.val('force'), hard: p.val('hard'), range: p.val('range'), sponge: p.val('sponge')});
            if (!anyChange(orig, work)) { p.close(); return toast(T('Rien n’a été peint.')); }
            p.close(); toLayer(c, T('Densité et éponge'), toCanvas(changedOnly(orig, work)));
        });
    };

    /* ═════════ 24. 🎛 mélangeur de couches, couleur sélective, balance des couleurs ═════════ */
    const SEL_NAMES = {reds: 'Rouges', yellows: 'Jaunes', greens: 'Verts', cyans: 'Cyans', blues: 'Bleus', magentas: 'Magentas', whites: 'Blancs', neutrals: 'Neutres', blacks: 'Noirs'};
    const MIX_PRESETS = [['', '— modèles —'], ['bwred', 'Noir et blanc, filtre rouge (ciel sombre)'], ['bwgreen', 'Noir et blanc, filtre vert (peau)'], ['bwblue', 'Noir et blanc, filtre bleu'], ['swap', 'Échanger le rouge et le bleu']];
    const MIX_OF = {bwred: {r: [80, 20, 0, 0], mono: true}, bwgreen: {r: [20, 70, 10, 0], mono: true}, bwblue: {r: [10, 20, 70, 0], mono: true}, swap: {r: [0, 0, 100, 0], g: [0, 100, 0, 0], b: [100, 0, 0, 0], mono: false}};
    const colorsDefault = () => ({mix: R().MIX0(), sel: {}, rel: true, bal: {shadows: [0, 0, 0], midtones: [0, 0, 0], highlights: [0, 0, 0]}, keepLum: true});
    const cleanColors = v => { const d = colorsDefault(); if (!v || typeof v !== 'object') return d; const arr = (a, n, lo, hi) => (Array.isArray(a) ? a.slice(0, n).map(x => num(x, 0, lo, hi)) : null);
        const mix = {...d.mix}; ['r', 'g', 'b'].forEach(k => { const a = arr(v.mix?.[k], 4, -200, 200); if (a && a.length === 4) mix[k] = a; }); mix.mono = !!v.mix?.mono;
        const sel = {}; R().SEL_KEYS.forEach(k => { const s = v.sel?.[k]; if (s && typeof s === 'object') sel[k] = {c: num(s.c, 0, -100, 100), m: num(s.m, 0, -100, 100), y: num(s.y, 0, -100, 100), k: num(s.k, 0, -100, 100)}; });
        const bal = {}; ['shadows', 'midtones', 'highlights'].forEach(k => { bal[k] = arr(v.bal?.[k], 3, -100, 100) || [0, 0, 0]; });
        return {mix, sel, rel: v.rel !== false, bal, keepLum: v.keepLum !== false}; };
    function applyColors(img, S) { R().channelMix(img, S.mix); R().selectiveColor(img, S.sel, {relative: S.rel}); R().colorBalance(img, S.bal, {keepLum: S.keepLum}); return img; }
    ext.rtPlus.colorsAlgo = {applyColors, cleanColors};
    ext.rtPlus.colors = async c => {
        const full = visible(c), pv = shrink(full, 900), base = asImg(dataOf(pv)), P = pref('colors');
        let S = cleanColors(P.last), outCh = 'r', selK = 'reds', tone = 'midtones';
        const PR = presetsUi('colors', () => JSON.parse(JSON.stringify(S)), v => { S = cleanColors(v); sync(); draw(); });
        const p = panel(c, {cls: 'h-rt-v3-colors', title: '🎛 Couleurs : mélangeur, sélective, balance', hint: 'Les trois réglages s’ajoutent ; l’aperçu est en direct.',
            body: `<div class="h-rt-v3-row">${seg('tab', [['mix', '🎛 Mélangeur de couches'], ['sel', '🎯 Couleur sélective'], ['bal', '⚖ Balance des couleurs']], 'mix')}</div>
                <div class="h-rt-v3-tab" data-cl-tab="mix"><div class="h-rt-v3-row"><label class="h-rt-v3-sel">${esc(T('Couche de sortie'))}<select data-cl-out><option value="r">${esc(T('Rouge'))}</option><option value="g">${esc(T('Vert'))}</option><option value="b">${esc(T('Bleu'))}</option></select></label>
                    <label class="ui-toggle"><input type="checkbox" data-cl-mono><i></i>${esc(T('Monochrome'))}</label><label class="h-rt-v3-sel">${esc(T('Modèle'))}<select data-cl-mp>${MIX_PRESETS.map(([k, l]) => `<option value="${k}">${esc(T(l))}</option>`).join('')}</select></label></div>
                    <div class="h-rt-v3-row">${range('mr', 'Rouge', -200, 200, 100, 1, ' %')}${range('mg', 'Vert', -200, 200, 0, 1, ' %')}${range('mb', 'Bleu', -200, 200, 0, 1, ' %')}${range('mc', 'Constante', -100, 100, 0, 1, ' %')}</div></div>
                <div class="h-rt-v3-tab" data-cl-tab="sel" hidden><div class="h-rt-v3-row"><label class="h-rt-v3-sel">${esc(T('Couleurs'))}<select data-cl-sk>${R().SEL_KEYS.map(k => `<option value="${k}">${esc(T(SEL_NAMES[k]))}</option>`).join('')}</select></label>
                    ${seg('rel', [['1', 'Relative'], ['0', 'Absolue']], '1')}</div>
                    <div class="h-rt-v3-row">${range('sc', 'Cyan', -100, 100, 0, 1, ' %')}${range('sm', 'Magenta', -100, 100, 0, 1, ' %')}${range('sy', 'Jaune', -100, 100, 0, 1, ' %')}${range('sk', 'Noir', -100, 100, 0, 1, ' %')}</div></div>
                <div class="h-rt-v3-tab" data-cl-tab="bal" hidden><div class="h-rt-v3-row">${seg('tone', [['shadows', 'Ombres'], ['midtones', 'Tons moyens'], ['highlights', 'Hautes lumières']], 'midtones')}<label class="ui-toggle"><input type="checkbox" data-cl-lum checked><i></i>${esc(T('Conserver la luminosité'))}</label></div>
                    <div class="h-rt-v3-row">${range('b0', 'Cyan ↔ Rouge', -100, 100, 0)}${range('b1', 'Magenta ↔ Vert', -100, 100, 0)}${range('b2', 'Jaune ↔ Bleu', -100, 100, 0)}</div></div>
                ${PR.html()}
                <div class="h-rt-v3-stage"><canvas data-cl-cv width="${pv.width}" height="${pv.height}"></canvas></div>`,
            extra: `<button type="button" class="button small secondary" data-cl-reset>↺ ${esc(T('Remettre à zéro'))}</button>`});
        const cv = p.$('[data-cl-cv]'); PR.bind(p.pn);
        const setR = (k, v) => { const i = p.$(`[data-v3="${k}"]`); i.value = v; p.$(`[data-v3o="${k}"]`).textContent = v + (i.dataset.unit || ''); };
        function sync() {
            const m = S.mix[outCh] || [0, 0, 0, 0]; ['mr', 'mg', 'mb', 'mc'].forEach((k, j) => setR(k, m[j])); p.$('[data-cl-mono]').checked = !!S.mix.mono; p.$('[data-cl-out]').disabled = !!S.mix.mono;
            const s = S.sel[selK] || {c: 0, m: 0, y: 0, k: 0}; ['c', 'm', 'y', 'k'].forEach(k => setR('s' + k, s[k]));
            p.$$('[data-v3s^="rel:"]').forEach(b => { const on = b.dataset.v3s === `rel:${S.rel ? 1 : 0}`; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
            S.bal[tone].forEach((v, j) => setR('b' + j, v)); p.$('[data-cl-lum]').checked = S.keepLum;
        }
        let raf = 0; const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => toCanvas(applyColors(R().copy(base), S), cv)); };
        p.pn.addEventListener('input', e => { const k = e.target.dataset.v3; if (!k) return; const v = Number(e.target.value);
            if (/^m[rgbc]$/.test(k)) { const j = 'rgbc'.indexOf(k[1]); (S.mix[outCh] = S.mix[outCh] || [0, 0, 0, 0])[j] = v; }
            else if (/^s[cmyk]$/.test(k)) { S.sel[selK] = {c: 0, m: 0, y: 0, k: 0, ...S.sel[selK], [k[1]]: v}; }
            else if (/^b[012]$/.test(k)) S.bal[tone][Number(k[1])] = v;
            draw(); });
        p.pn.addEventListener('change', e => {
            if (e.target.matches('[data-cl-out]')) { outCh = e.target.value; sync(); }
            if (e.target.matches('[data-cl-sk]')) { selK = e.target.value; sync(); }
            if (e.target.matches('[data-cl-mono]')) { S.mix.mono = e.target.checked; outCh = 'r'; p.$('[data-cl-out]').value = 'r'; sync(); draw(); }
            if (e.target.matches('[data-cl-lum]')) { S.keepLum = e.target.checked; draw(); }
            if (e.target.matches('[data-cl-mp]') && e.target.value) { S.mix = {...R().MIX0(), ...JSON.parse(JSON.stringify(MIX_OF[e.target.value]))}; outCh = 'r'; p.$('[data-cl-out]').value = 'r'; e.target.value = ''; sync(); draw(); }
        });
        p.pn.addEventListener('click', e => { const b = e.target.closest('[data-v3s]'); if (!b) { if (e.target.closest('[data-cl-reset]')) { S = colorsDefault(); sync(); draw(); } return; }
            const [k, v] = b.dataset.v3s.split(':');
            if (k === 'tab') p.$$('[data-cl-tab]').forEach(t => { t.hidden = t.dataset.clTab !== v; });
            if (k === 'rel') { S.rel = v === '1'; draw(); }
            if (k === 'tone') { tone = v; sync(); } });
        sync(); draw();
        p.$('[data-v3-ok]').addEventListener('click', async () => {
            setPref('colors', {last: S});
            const id = cleanColors(S), none = JSON.stringify(id) === JSON.stringify(colorsDefault()); if (none) { p.close(); return toast(T('Aucun réglage changé.')); }
            c.busy?.(T('Calcul des couleurs…')); await tick();
            const img = applyColors(asImg(dataOf(full)), id); c.busy?.(''); p.close(); toLayer(c, T('Couleurs (mélangeur, sélective, balance)'), toCanvas(img));
        });
    };

    /* ═════════ 25. 📊 histogramme et pipette d'infos ═════════ */
    function drawHisto(cv, h, chan, dark) {
        const g = cv.getContext('2d'), Wc = cv.width, Hc = cv.height; g.clearRect(0, 0, Wc, Hc); g.fillStyle = dark ? '#1b1f27' : '#fff'; g.fillRect(0, 0, Wc, Hc);
        const ch = chan === 'rgb' ? ['r', 'g', 'b'] : [chan], col = {r: 'rgba(230,40,40,.55)', g: 'rgba(30,170,60,.55)', b: 'rgba(40,90,240,.55)', l: dark ? 'rgba(230,230,230,.8)' : 'rgba(30,30,30,.75)'};
        let mx = 1; ch.forEach(k => { for (let v = 1; v < 255; v++) mx = Math.max(mx, h[k][v]); });
        g.globalCompositeOperation = dark ? 'screen' : 'multiply';
        ch.forEach(k => { g.fillStyle = col[k]; g.beginPath(); g.moveTo(0, Hc); for (let v = 0; v < 256; v++) g.lineTo(v / 255 * Wc, Hc - Math.min(1, h[k][v] / mx) * (Hc - 2)); g.lineTo(Wc, Hc); g.closePath(); g.fill(); });
        g.globalCompositeOperation = 'source-over';
    }
    ext.rtPlus.histoAlgo = {drawHisto};
    ext.rtPlus.histo = async c => {
        const full = visible(c), fd = asImg(dataOf(full)), pv = shrink(full, 1100), P = pref('histo'), pts = [];
        const p = panel(c, {cls: 'h-rt-v3-histo', title: '📊 Histogramme et infos', hint: 'Clique sur la photo pour poser des points de mesure (jusqu’à 8).', ok: '',
            body: `<div class="h-rt-v3-cols"><div class="h-rt-v3-stage"><canvas data-hi-cv width="${pv.width}" height="${pv.height}" style="cursor:crosshair"></canvas><svg data-hi-svg viewBox="0 0 ${pv.width} ${pv.height}" preserveAspectRatio="none" aria-hidden="true"></svg></div>
                <div class="h-rt-v3-side"><div class="h-rt-v3-row">${seg('chan', [['rgb', 'RVB'], ['r', 'R'], ['g', 'V'], ['b', 'B'], ['l', 'Luminosité']], ['rgb', 'r', 'g', 'b', 'l'].includes(P.chan) ? P.chan : 'rgb')}</div>
                    <canvas class="h-rt-v3-histo-cv" data-hi-h width="256" height="110" role="img" aria-label="${esc(T('Histogramme'))}"></canvas>
                    ${c.selMask?.() ? `<label class="ui-toggle"><input type="checkbox" data-hi-sel><i></i>${esc(T('Seulement la sélection'))}</label>` : ''}
                    <table class="h-rt-v3-tbl" data-hi-stats></table>
                    <div class="h-rt-v3-row"><label class="h-rt-v3-sel">${esc(T('Taille du point'))}<select data-v3="avg">${[[0, '1 pixel'], [1, '3 × 3'], [2, '5 × 5'], [5, '11 × 11']].map(([v, l]) => `<option value="${v}"${num(P.avg, 1, 0, 5) === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                        <button type="button" class="button small secondary" data-hi-copy>📋 ${esc(T('Copier les valeurs'))}</button><button type="button" class="button small secondary" data-hi-clear>${esc(T('Enlever les points'))}</button></div>
                    <table class="h-rt-v3-tbl" data-hi-pts></table></div></div>`});
        const cv = p.$('[data-hi-cv]'), svg = p.$('[data-hi-svg]'), hc = p.$('[data-hi-h]'); toCanvas(asImg(dataOf(pv)), cv); cover(p.$('.h-rt-v3-stage'), cv, svg);
        const dark = () => document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia?.('(prefers-color-scheme: dark)').matches);
        let H0 = null;
        const stats = () => {
            const inside = p.$('[data-hi-sel]')?.checked ? (() => { const m = c.selMask(), d = dataOf(m.width === fd.width ? m : (() => { const t = blank(fd.width, fd.height); t.getContext('2d').drawImage(m, 0, 0, t.width, t.height); return t; })()).data, a = new Uint8Array(fd.width * fd.height); for (let q = 0; q < a.length; q++) a[q] = d[q * 4 + 3]; return a; })() : null;
            H0 = R().histogram(fd, {step: Math.max(1, Math.floor(fd.width * fd.height / 1.5e6)), inside});
            const ch = p.segOf('chan') || 'rgb', S = H0.stats, cols = ch === 'rgb' ? ['r', 'g', 'b'] : [ch], lab = {r: 'R', g: 'V', b: 'B', l: T('Lum.')};
            drawHisto(hc, H0, ch, dark());
            p.$('[data-hi-stats]').innerHTML = `<thead><tr><th></th>${cols.map(k => `<th>${esc(lab[k])}</th>`).join('')}</tr></thead><tbody>${[['mean', 'Moyenne', 1], ['median', 'Médiane', 0], ['sd', 'Écart type', 1], ['min', 'Min', 0], ['max', 'Max', 0], ['clipLow', 'Noir pur', '%'], ['clipHigh', 'Blanc pur', '%']].map(([k, l, f]) => `<tr><th>${esc(T(l))}</th>${cols.map(cc => `<td>${f === '%' ? (S[cc][k] * 100).toFixed(1) + ' %' : f ? S[cc][k].toFixed(1) : S[cc][k]}</td>`).join('')}</tr>`).join('')}<tr><th>${esc(T('Pixels'))}</th><td colspan="${cols.length}">${H0.n.toLocaleString()}</td></tr></tbody>`;
            setPref('histo', {chan: ch});
        };
        const drawPts = () => {
            const k = pv.width / fd.width, u = Math.max(pv.width, pv.height) / 80;
            svg.innerHTML = pts.map((q, i) => `<g><circle cx="${q.x * k}" cy="${q.y * k}" r="${u}" fill="none" stroke="#fff" stroke-width="${u / 3}"></circle><circle cx="${q.x * k}" cy="${q.y * k}" r="${u}" fill="none" stroke="#055dff" stroke-width="${u / 6}"></circle><text x="${q.x * k + u * 1.3}" y="${q.y * k - u}" font-size="${u * 2}" fill="#fff" stroke="#000" stroke-width="${u / 8}" paint-order="stroke">${i + 1}</text></g>`).join('');
            p.$('[data-hi-pts]').innerHTML = pts.length ? `<thead><tr><th>#</th><th>RVB</th><th>TSL</th><th>${esc(T('Code'))}</th><th></th></tr></thead><tbody>${pts.map((q, i) => { const v = q.v; return `<tr><td>${i + 1}</td><td>${v.r}, ${v.g}, ${v.b}</td><td>${v.h}°, ${v.s} %, ${v.l} %</td><td><span class="h-rt-v3-sw" style="background:${v.hex}"></span>${v.hex}</td><td><button type="button" class="icon-button small" data-hi-del="${i}" aria-label="${esc(T('Enlever ce point'))}">×</button></td></tr>`; }).join('')}</tbody>` : `<tbody><tr><td class="muted">${esc(T('Aucun point : clique sur la photo.'))}</td></tr></tbody>`;
        };
        cv.addEventListener('click', e => { if (pts.length >= 8) return toast(T('8 points au plus : enlève-en un.'), 'error'); const [x, y] = posOf(cv, e), k = fd.width / pv.width, q = {x: x * k, y: y * k}; q.v = R().infoAt(fd, q.x, q.y, Number(p.val('avg'))); pts.push(q); drawPts(); });
        p.pn.addEventListener('click', e => {
            if (e.target.closest('[data-v3s^="chan:"]')) return stats();
            const d = e.target.closest('[data-hi-del]'); if (d) { pts.splice(Number(d.dataset.hiDel), 1); return drawPts(); }
            if (e.target.closest('[data-hi-clear]')) { pts.length = 0; return drawPts(); }
            if (e.target.closest('[data-hi-copy]')) { const txt = pts.map((q, i) => `${i + 1}\tx ${Math.round(q.x)}\ty ${Math.round(q.y)}\tRVB ${q.v.r},${q.v.g},${q.v.b}\tTSL ${q.v.h},${q.v.s},${q.v.l}\t${q.v.hex}`).join('\n'); window.LCNDA_UI?.colors?.copyText?.(txt).then(ok => toast(ok ? T('Valeurs copiées.') : txt, 'success')); }
        });
        p.pn.addEventListener('change', e => { if (e.target.matches('[data-hi-sel]')) stats(); if (e.target.dataset.v3 === 'avg') { setPref('histo', {avg: Number(e.target.value)}); pts.forEach(q => { q.v = R().infoAt(fd, q.x, q.y, Number(e.target.value)); }); drawPts(); } });
        stats(); drawPts();
    };

    /* ═════════ 26. 🔭 correction d'objectif ═════════ */
    const LENS0 = {distort: 0, caRed: 0, caBlue: 0, vignette: 0, mid: 50, fill: true};
    const cleanLens = v => ({distort: num(v?.distort, 0, -100, 100), caRed: num(v?.caRed, 0, -20, 20), caBlue: num(v?.caBlue, 0, -20, 20), vignette: num(v?.vignette, 0, -100, 100), mid: num(v?.mid, 50, 0, 100), fill: v?.fill !== false});
    ext.rtPlus.lens = async c => {
        const full = visible(c), pv = shrink(full, 800), base = asImg(dataOf(pv)); let L = cleanLens(pref('lens').last);
        const PR = presetsUi('lens', () => ({...L}), v => { L = cleanLens(v); sync(); draw(); });
        const p = panel(c, {cls: 'h-rt-v3-lens', title: '🔭 Correction d’objectif', hint: 'Lignes courbées au bord, liserés colorés, coins sombres : à corriger d’après la grille.',
            body: `<div class="h-rt-v3-row">${range('distort', 'Distorsion (− coussinet, + barillet)', -100, 100, L.distort)}${range('caRed', 'Aberration rouge / cyan', -20, 20, L.caRed, 0.5, ' ‰')}${range('caBlue', 'Aberration bleu / jaune', -20, 20, L.caBlue, 0.5, ' ‰')}</div>
                <div class="h-rt-v3-row">${range('vignette', 'Vignetage (+ éclaircit les coins)', -100, 100, L.vignette)}${range('mid', 'Milieu du vignetage', 0, 100, L.mid)}<label class="ui-toggle"><input type="checkbox" data-v3="fill"${L.fill ? ' checked' : ''}><i></i>${esc(T('Agrandir pour cacher les bords vides'))}</label><label class="ui-toggle"><input type="checkbox" data-ln-grid checked><i></i>${esc(T('Grille'))}</label></div>
                ${PR.html()}<div class="h-rt-v3-stage"><canvas data-ln-cv width="${pv.width}" height="${pv.height}"></canvas><svg data-ln-grid-svg viewBox="0 0 12 8" preserveAspectRatio="none" aria-hidden="true">${[...Array(11)].map((_, i) => `<line x1="${i + 1}" y1="0" x2="${i + 1}" y2="8"></line>`).join('')}${[...Array(7)].map((_, i) => `<line x1="0" y1="${i + 1}" x2="12" y2="${i + 1}"></line>`).join('')}</svg></div>`,
            extra: `<button type="button" class="button small secondary" data-ln-reset>↺ ${esc(T('Remettre à zéro'))}</button>`});
        PR.bind(p.pn); const cv = p.$('[data-ln-cv]'); cover(p.$('.h-rt-v3-stage'), cv, p.$('[data-ln-grid-svg]'));
        const sync = () => Object.entries(L).forEach(([k, v]) => { const i = p.$(`[data-v3="${k}"]`); if (!i) return; if (i.type === 'checkbox') i.checked = !!v; else { i.value = v; const o = p.$(`[data-v3o="${k}"]`); if (o) o.textContent = v + (i.dataset.unit || ''); } });
        const read = () => cleanLens({distort: p.val('distort'), caRed: p.val('caRed'), caBlue: p.val('caBlue'), vignette: p.val('vignette'), mid: p.val('mid'), fill: p.val('fill')});
        let raf = 0; const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => toCanvas(R().lens(base, L), cv)); };
        p.pn.addEventListener('input', e => { if (e.target.dataset.v3) { L = read(); draw(); } });
        p.pn.addEventListener('change', e => { if (e.target.dataset.v3 === 'fill') { L = read(); draw(); } if (e.target.matches('[data-ln-grid]')) p.$('[data-ln-grid-svg]').style.display = e.target.checked ? '' : 'none'; });
        p.$('[data-ln-reset]').addEventListener('click', () => { L = {...LENS0}; sync(); draw(); });
        draw();
        p.$('[data-v3-ok]').addEventListener('click', async () => {
            setPref('lens', {last: L}); if (!L.distort && !L.caRed && !L.caBlue && !L.vignette) { p.close(); return toast(T('Aucun réglage changé.')); }
            c.busy?.(T('Correction de l’objectif…')); await tick(); const out = R().lens(asImg(dataOf(full)), L); c.busy?.(''); p.close(); toLayer(c, T('Correction d’objectif'), toCanvas(out));
        });
    };

    /* ═════════ 27. 🧵 séparation de fréquences ═════════ */
    ext.rtPlus.freq = async c => {
        const full = visible(c); if (full.width * full.height > 12e6) return toast(T('Image trop grande pour la séparation de fréquences (12 millions de pixels au plus) : réduis-la d’abord (📏 Taille de l’image).'), 'error');
        const W = full.width, H = full.height, P = pref('freq'), src = asImg(dataOf(full));
        let fs = R().freqSplit(src, num(P.radius, 6, 2, 40)), blurred = fs.low.map(a => R().blurF(a, W, H, fs.radius * 3));
        const p = panel(c, {cls: 'h-rt-v3-freq', title: '🧵 Séparation de fréquences', hint: 'Les tons (couleurs, taches) d’un côté, la texture (grain, peau, poussières) de l’autre : on corrige l’un sans abîmer l’autre.',
            body: `<div class="h-rt-v3-row">${range('radius', 'Taille des détails (texture)', 2, 40, fs.radius, 1, ' px')}${seg('view', [['result', 'Résultat'], ['low', 'Tons'], ['high', 'Texture']], 'result')}</div>
                <div class="h-rt-v3-row">${seg('tool', [['smooth', '🫧 Lisser les tons', 'Rougeurs, taches de couleur, marbrures'], ['flat', '🧽 Adoucir la texture', 'Grain, rides fines, poussières'], ['boost', '✨ Renforcer la texture', 'Rendre le grain et le détail']], ['smooth', 'flat', 'boost'].includes(P.tool) ? P.tool : 'smooth')}
                    ${range('size', 'Taille', 3, Math.max(60, Math.round(Math.max(W, H) / 4)), num(P.size, Math.round(Math.max(W, H) / 20), 3, 3000), 1, ' px')}${range('force', 'Force', 5, 100, num(P.force, 40, 5, 100), 1, ' %')}</div>
                <div class="h-rt-v3-stage"><canvas data-fq-cv width="${W}" height="${H}" style="cursor:none;touch-action:none"></canvas></div>`,
            extra: `<button type="button" class="button small secondary" data-fq-undo disabled>↶ ${esc(T('Annuler le coup'))}</button>`});
        const cv = p.$('[data-fq-cv]'); let U = regionUndo(() => [...fs.low, ...fs.high], W, 1);
        const show = () => toCanvas(R().freqMerge(fs, p.segOf('view') || 'result'), cv);
        show(); ring(p.$('.h-rt-v3-stage'), cv, () => p.val('size') / 2);
        let down = null, dirty = false, raf = 0; const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(show); };
        const dabAt = (x, y) => { const r = p.val('size') / 2, f = p.val('force') / 100, t = p.segOf('tool'), b = {x0: Math.max(0, Math.floor(x - r)), y0: Math.max(0, Math.floor(y - r)), x1: Math.min(W - 1, Math.ceil(x + r)), y1: Math.min(H - 1, Math.ceil(y + r))};
            if (b.x0 > b.x1 || b.y0 > b.y1) return; U.save(b); dirty = true;
            if (t === 'smooth') R().smoothLow(fs, x, y, r, f * 0.5, blurred); else R().flattenHigh(fs, x, y, r, t === 'boost' ? -f * 0.4 : f * 0.6); redraw(); };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); U.start(); const [x, y] = posOf(cv, e); down = {x, y}; dabAt(x, y); });
        cv.addEventListener('pointermove', e => { if (!down) return; const [x, y] = posOf(cv, e), stp = Math.max(1, p.val('size') / 6), n = Math.floor(Math.hypot(x - down.x, y - down.y) / stp); for (let s = 1; s <= n; s++) dabAt(down.x + (x - down.x) * s / n, down.y + (y - down.y) * s / n); if (n) down = {x, y}; });
        const up = () => { if (!down) return; down = null; U.end(); p.$('[data-fq-undo]').disabled = !U.size; };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        p.$('[data-fq-undo]').addEventListener('click', () => { U.undo(); p.$('[data-fq-undo]').disabled = !U.size; show(); });
        p.pn.addEventListener('click', e => { if (e.target.closest('[data-v3s^="view:"]')) show(); });
        p.pn.addEventListener('change', async e => { if (e.target.dataset.v3 !== 'radius') return;
            if (dirty) { e.target.value = fs.radius; p.$('[data-v3o="radius"]').textContent = fs.radius + ' px'; return toast(T('La taille des détails se choisit avant de peindre (↺ : rouvre l’outil pour recommencer).'), 'error'); }
            c.busy?.(T('Séparation…')); await tick(); fs = R().freqSplit(src, Number(e.target.value)); blurred = fs.low.map(a => R().blurF(a, W, H, fs.radius * 3)); U = regionUndo(() => [...fs.low, ...fs.high], W, 1); c.busy?.(''); show(); });
        p.$('[data-v3-ok]').addEventListener('click', () => {
            setPref('freq', {radius: fs.radius, tool: p.segOf('tool'), size: p.val('size'), force: p.val('force')});
            if (!dirty) { p.close(); return toast(T('Rien n’a été peint.')); }
            const out = R().freqMerge(fs, 'result'); p.close(); toLayer(c, T('Séparation de fréquences'), toCanvas(changedOnly(src, out)));
        });
    };

    /* ═════════ 28. 🗂 plusieurs photos scannées ensemble ═════════ */
    ext.rtPlus.split = async c => {
        const S = root.LCNDA_SCAN; if (!S?.warp) return toast(T('Le scanner n’est pas encore prêt : réessaie dans un instant.'), 'error');
        const full = c.photo(), pv = shrink(full, 1000), P = pref('split'); let fimg = null;
        const fullImg = () => (fimg = fimg || asImg(dataOf(full)));
        let quads = [], sel = -1;
        const detect = () => { quads = R().detectPhotos(asImg(dataOf(pv)), {sens: p.val('sens')}).map(q => ({c: q.corners, rot: 0})); sel = quads.length ? 0 : -1; draw(); toast(quads.length ? T('{n} photo(s) trouvée(s) : ajuste les coins si besoin.', {n: quads.length}) : T('Aucune photo trouvée : augmente la sensibilité, ou ajoute un cadre à la main.'), quads.length ? 'success' : ''); };
        const p = panel(c, {cls: 'h-rt-v3-split', title: '🗂 Plusieurs photos scannées ensemble', hint: 'Les photos posées sur la vitre sont repérées ; glisse les coins pour ajuster. Chacune devient un nouveau média, redressé.', ok: 'Créer les médias',
            body: `<div class="h-rt-v3-row">${range('sens', 'Sensibilité', 0, 100, num(P.sens, 50, 0, 100), 1, ' %')}${range('trim', 'Rogner le bord', 0, 5, num(P.trim, 1, 0, 5), 0.5, ' %')}<button type="button" class="button small secondary" data-sp-find>🔍 ${esc(T('Chercher à nouveau'))}</button>
                <button type="button" class="button small secondary" data-sp-add>＋ ${esc(T('Ajouter un cadre'))}</button><button type="button" class="button small secondary" data-sp-del>🗑 ${esc(T('Enlever le cadre choisi'))}</button><button type="button" class="button small secondary" data-sp-rot>↻ ${esc(T('Tourner la photo choisie'))}</button></div>
                <div class="h-rt-v3-row"><label class="h-rt-v3-sel h-rt-v3-grow">${esc(T('Nom des nouvelles photos'))}<input data-v3="name" maxlength="120" value="${esc(String(P.name || T('{title} — photo {n}')))}"></label></div>
                <div class="h-rt-v3-stage"><canvas data-sp-cv width="${pv.width}" height="${pv.height}"></canvas><svg data-sp-svg viewBox="0 0 ${pv.width} ${pv.height}" preserveAspectRatio="none" style="touch-action:none"></svg></div>`});
        toCanvas(asImg(dataOf(pv)), p.$('[data-sp-cv]')); cover(p.$('.h-rt-v3-stage'), p.$('[data-sp-cv]'), p.$('[data-sp-svg]'));
        const svg = p.$('[data-sp-svg]'), Wd = pv.width, Hd = pv.height, u = Math.max(Wd, Hd) / 90;
        function draw() {
            svg.innerHTML = quads.map((q, i) => { const pts = q.c.map(([x, y]) => `${x * Wd},${y * Hd}`).join(' '), cx = q.c.reduce((s, v) => s + v[0], 0) / 4 * Wd, cy = q.c.reduce((s, v) => s + v[1], 0) / 4 * Hd;
                return `<g data-sp-q="${i}"><polygon points="${pts}" fill="${i === sel ? 'rgba(5,93,255,.22)' : 'rgba(5,93,255,.08)'}" stroke="#055dff" stroke-width="${u / (i === sel ? 2.5 : 4)}" style="cursor:pointer"></polygon>
                    <text x="${cx}" y="${cy}" font-size="${u * 3}" text-anchor="middle" dominant-baseline="middle" fill="#fff" stroke="#055dff" stroke-width="${u / 3}" paint-order="stroke">${i + 1}${q.rot ? ` ↻${q.rot}°` : ''}</text>
                    ${i === sel ? q.c.map(([x, y], k) => `<circle data-sp-h="${k}" cx="${x * Wd}" cy="${y * Hd}" r="${u * 1.1}" fill="#fff" stroke="#055dff" stroke-width="${u / 3}" style="cursor:grab"></circle>`).join('') : ''}</g>`; }).join('');
            const ok = p.$('[data-v3-ok]'); ok.disabled = !quads.length; ok.textContent = '✓ ' + (quads.length > 1 ? T('Créer {n} médias', {n: quads.length}) : T('Créer le média'));
        }
        let drag = null;
        svg.addEventListener('pointerdown', e => { const g0 = e.target.closest('[data-sp-q]'); if (!g0) return; const i = Number(g0.dataset.spQ), h = e.target.closest('[data-sp-h]');
            if (i !== sel) { sel = i; draw(); return; }
            e.preventDefault(); svg.setPointerCapture?.(e.pointerId); const r = svg.getBoundingClientRect(); drag = {k: h ? Number(h.dataset.spH) : -1, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, c0: quads[sel].c.map(v => [...v])}; });
        svg.addEventListener('pointermove', e => { if (!drag) return; const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, cl = v => Math.max(0, Math.min(1, v));
            if (drag.k >= 0) quads[sel].c[drag.k] = [cl(x), cl(y)]; else quads[sel].c = drag.c0.map(([a, b]) => [cl(a + x - drag.x), cl(b + y - drag.y)]); draw(); });
        const end = () => { drag = null; }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
        p.$('[data-sp-find]').addEventListener('click', detect);
        p.$('[data-sp-add]').addEventListener('click', () => { quads.push({c: [[0.35, 0.35], [0.65, 0.35], [0.65, 0.65], [0.35, 0.65]], rot: 0}); sel = quads.length - 1; draw(); });
        p.$('[data-sp-del]').addEventListener('click', () => { if (sel < 0) return; quads.splice(sel, 1); sel = Math.min(sel, quads.length - 1); draw(); });
        p.$('[data-sp-rot]').addEventListener('click', () => { if (sel < 0) return; quads[sel].rot = (quads[sel].rot + 90) % 360; draw(); });
        detect();
        p.$('[data-v3-ok]').addEventListener('click', async () => {
            if (!quads.length || !ext.rtUploadCopy) return;
            const name = String(p.val('name') || '').slice(0, 120) || T('{title} — photo {n}'); setPref('split', {sens: p.val('sens'), trim: p.val('trim'), name});
            const ok = p.$('[data-v3-ok]'); ok.disabled = true; const made = [];
            try {
                const big = fullImg();
                for (let i = 0; i < quads.length; i++) {
                    c.busy?.(T('Photo {n} sur {total}…', {n: i + 1, total: quads.length})); await tick();
                    const q = R().shrinkQuad(quads[i].c, p.val('trim') / 100), im = S.warp(big, q), turned = quads[i].rot ? S.rotate90(im, quads[i].rot / 90) : im;
                    const cv = toCanvas(turned), blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));
                    const title = name.replace('{title}', () => c.title() || T('Scan')).replace('{n}', String(i + 1)).slice(0, 200);
                    const r = await ext.rtUploadCopy(blob, {title}); const mid = Number(r?.media_id || r?.id) || 0; if (mid) made.push(mid);
                }
            } catch (e) { toast(e.message || String(e), 'error'); }
            c.busy?.(''); ok.disabled = false;
            if (!made.length) return;
            p.close();
            undoToast(made.length > 1 ? T('{n} nouvelles photos dans les médias.', {n: made.length}) : T('Une nouvelle photo dans les médias.'), {icon: '🗂', undo: async () => { for (const id of made) await A().api('delete_media', {}, {method: 'POST', body: {media_id: id}}).catch(() => {}); toast(T('Photos retirées des médias.')); }});
        });
    };

    /* ═════════ 29. 🌗 fusion HDR et 🎯 empilement de netteté ═════════ */
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = src; });
    ext.rtPlus.merge = async c => {
        const P = pref('merge'), main = visible(c), items = [{name: T('Cette photo'), cv: main}];
        const p = panel(c, {cls: 'h-rt-v3-merge', title: '🌗 Fusion HDR et empilement de netteté', hint: 'Plusieurs photos de la même vue, prises sans bouger : la fusion garde le meilleur de chacune. Rien n’est inventé.',
            body: `<div class="h-rt-v3-row">${seg('mode', [['hdr', '🌗 Fusion HDR (plusieurs expositions)'], ['stack', '🎯 Empilement de netteté (plusieurs mises au point)']], P.mode === 'stack' ? 'stack' : 'hdr')}</div>
                <div class="h-rt-v3-row"><button type="button" class="button small secondary" data-mg-app>＋ ${esc(T('Photos de l’app…'))}</button><label class="button small secondary h-rt-v3-file">＋ ${esc(T('Depuis l’ordinateur…'))}<input type="file" accept="image/*" multiple data-mg-file hidden></label>
                    <label class="ui-toggle"><input type="checkbox" data-v3="align"${P.align === false ? '' : ' checked'}><i></i>${esc(T('Corriger un petit décalage'))}</label></div>
                <ul class="h-rt-v3-list" data-mg-list></ul>
                <div class="h-rt-v3-row" data-mg-hdr>${range('wC', 'Contraste', 0, 2, num(P.wC, 1, 0, 2), 0.1)}${range('wS', 'Couleurs', 0, 2, num(P.wS, 1, 0, 2), 0.1)}${range('wE', 'Bonne exposition', 0, 2, num(P.wE, 1, 0, 2), 0.1)}</div>
                <div class="h-rt-v3-row" data-mg-stack hidden>${range('rad', 'Zone de netteté', 1, 12, num(P.rad, 3, 1, 12), 1, ' px')}</div>
                <div class="h-rt-v3-row"><button type="button" class="button small secondary" data-mg-prev>👁 ${esc(T('Aperçu'))}</button><small class="muted" data-mg-info></small></div>
                <div class="h-rt-v3-stage"><canvas data-mg-cv width="10" height="10"></canvas></div>`});
        const list = p.$('[data-mg-list]'), sync = () => { const m = p.segOf('mode'); p.$('[data-mg-hdr]').hidden = m !== 'hdr'; p.$('[data-mg-stack]').hidden = m !== 'stack'; };
        const paintList = () => { list.innerHTML = items.map((it, i) => `<li><span class="h-rt-v3-thumb" data-mg-th="${i}"></span><span>${esc(it.name)}</span>${i ? `<button type="button" class="icon-button small" data-mg-del="${i}" aria-label="${esc(T('Retirer'))}">×</button>` : ''}</li>`).join('');
            items.forEach((it, i) => { const t = shrink(it.cv, 64); t.className = 'h-rt-v3-mini'; list.querySelector(`[data-mg-th="${i}"]`).appendChild(t); });
            p.$('[data-v3-ok]').disabled = items.length < 2; p.$('[data-mg-info]').textContent = items.length < 2 ? T('Ajoute au moins une autre photo de la même vue.') : T('{n} photos', {n: items.length}); };
        const MAX_MERGE = 8; // chaque photo garde une image pleine taille en mémoire : 8 au plus
        const add = async (src, name) => {
            if (items.length >= MAX_MERGE) return toast(T('{n} photos au plus : retires-en une.', {n: MAX_MERGE}), 'error');
            const im = await loadImg(src), r0 = main.width / main.height, r1 = im.naturalWidth / im.naturalHeight;
            if (Math.abs(r0 / r1 - 1) > 0.03) return toast(T('« {name} » n’a pas le même cadrage (largeur / hauteur) que la photo : elle n’est pas ajoutée.', {name}), 'error');
            const cv = blank(main.width, main.height), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height); items.push({name, cv}); paintList();
        };
        p.pn.addEventListener('click', async e => {
            if (e.target.closest('[data-v3s^="mode:"]')) return sync();
            const d = e.target.closest('[data-mg-del]'); if (d) { items.splice(Number(d.dataset.mgDel), 1); return paintList(); }
            if (e.target.closest('[data-mg-app]')) { const P2 = root.LCNDA_PICKER; if (!P2?.openMediaPicker) return toast(T('Le choix d’images n’est pas prêt.'), 'error');
                const got = await P2.openMediaPicker({types: ['image'], multiple: true}); for (const m of (Array.isArray(got) ? got : got ? [got] : [])) { if (!m?.filename) continue; try { await add(`media/${encodeURIComponent(m.filename)}`, m.title || m.filename); } catch (err) { toast(err.message, 'error'); } } return; }
            if (e.target.closest('[data-mg-prev]')) { if (items.length < 2) return toast(T('Ajoute au moins une autre photo de la même vue.'), 'error'); c.busy?.(T('Aperçu…')); await tick(); try { toCanvas(run(600), p.$('[data-mg-cv]')); } catch (err) { toast(err.message, 'error'); } c.busy?.(''); }
        });
        p.$('[data-mg-file]').addEventListener('change', async e => { for (const f of [...(e.target.files || [])]) { if (!/^image\//.test(f.type)) continue; const u = URL.createObjectURL(f); try { await add(u, f.name); } catch (err) { toast(err.message, 'error'); } URL.revokeObjectURL(u); } e.target.value = ''; });
        function run(max) {
            const imgs = items.slice(0, MAX_MERGE).map(it => asImg(dataOf(shrink(it.cv, max))));
            if (p.val('align')) for (let i = 1; i < imgs.length; i++) { const [dx, dy] = R().alignShift(imgs[0], imgs[i]); if (dx || dy) imgs[i] = R().shift(imgs[i], dx, dy); }
            return p.segOf('mode') === 'stack' ? R().focusStack(imgs, {radius: p.val('rad')}) : R().exposureFusion(imgs, {wC: p.val('wC'), wS: p.val('wS'), wE: p.val('wE')});
        }
        sync(); paintList();
        p.$('[data-v3-ok]').addEventListener('click', async () => {
            if (items.length < 2) return;
            const mode = p.segOf('mode'); setPref('merge', {mode, align: p.val('align'), wC: p.val('wC'), wS: p.val('wS'), wE: p.val('wE'), rad: p.val('rad')});
            c.busy?.(mode === 'stack' ? T('Empilement de netteté…') : T('Fusion HDR…')); await tick();
            let out; try { const mx = Math.max(main.width, main.height), px = Math.min(4e6, 12e6 / items.length), lim = Math.round(Math.sqrt(px * mx * mx / (main.width * main.height))); out = toCanvas(run(Math.min(mx, lim))); } catch (err) { c.busy?.(''); return toast(err.message, 'error'); }
            c.busy?.('');
            const cv = blank(main.width, main.height), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(out, 0, 0, cv.width, cv.height);
            p.close(); toLayer(c, mode === 'stack' ? T('Empilement de netteté') : T('Fusion HDR'), cv);
        });
    };

    function ensureCss() {
        if (document.getElementById('h-rt-v3-css')) return;
        const st = document.createElement('style'); st.id = 'h-rt-v3-css'; st.textContent = `
.h-rt-v3{position:absolute;inset:8px;z-index:20;display:flex;flex-direction:column;gap:8px;padding:12px;background:var(--white,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);border-radius:0;box-shadow:5px 5px 0 var(--blue,#055dff);overflow:auto;min-width:0}
.h-rt-v3 header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.h-rt-v3 header small{opacity:.75}
.h-rt-v3-body{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0}
.h-rt-v3-row{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.h-rt-v3-r{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:140px;flex:1 1 140px;max-width:260px}.h-rt-v3-r output{font-variant-numeric:tabular-nums;opacity:.8}
.h-rt-v3-sel{display:flex;flex-direction:column;gap:4px;font-size:13px}.h-rt-v3-grow{flex:1 1 220px}.h-rt-v3-grow input{width:100%}
.h-rt-v3-seg{display:inline-flex;flex-wrap:wrap;gap:4px}.h-rt-v3-seg .is-on{outline:2px solid var(--blue,#055dff);outline-offset:1px}
.h-rt-v3-stage{position:relative;flex:1;min-height:180px;display:grid;place-items:center;overflow:hidden;background:repeating-conic-gradient(#ddd 0 25%,#f4f4f4 0 50%) 0 0/16px 16px;border:1px solid var(--ink,#111)}
.h-rt-v3-stage canvas{max-width:100%;max-height:100%;display:block}
.h-rt-v3-stage svg{position:absolute;pointer-events:none}.h-rt-v3-stage [data-sp-svg]{pointer-events:auto}
.h-rt-v3-ring{position:absolute;border:1.5px solid #fff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.6);pointer-events:none}
[data-ln-grid-svg] line{stroke:rgba(5,93,255,.55);stroke-width:.02}
.h-rt-v3-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,320px);gap:10px;flex:1;min-height:0}
.h-rt-v3-side{display:flex;flex-direction:column;gap:8px;min-width:0;overflow:auto}
.h-rt-v3-histo-cv{width:100%;height:110px;border:1px solid var(--ink,#111);background:#fff}
.h-rt-v3-tbl{border-collapse:collapse;font-size:12px;width:100%}.h-rt-v3-tbl th,.h-rt-v3-tbl td{border:1px solid var(--line,#ccc);padding:2px 5px;text-align:left;font-variant-numeric:tabular-nums}
.h-rt-v3-sw{display:inline-block;width:12px;height:12px;border:1px solid var(--ink,#111);margin-right:4px;vertical-align:-2px}
.h-rt-v3-list{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.h-rt-v3-list li{display:flex;align-items:center;gap:6px;border:1px solid var(--ink,#111);padding:4px 6px;font-size:12px;max-width:100%}
.h-rt-v3-mini{display:block;max-width:48px;max-height:48px}.h-rt-v3-file{cursor:pointer}
.h-rt-v3-foot{flex-wrap:wrap;gap:6px}
@media (max-width:700px){.h-rt-v3{inset:0;padding:12px}.h-rt-v3-cols{grid-template-columns:1fr}.h-rt-v3-r{max-width:none}}
:root[data-theme="dark"] .h-rt-v3-histo-cv{background:#1b1f27}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .h-rt-v3-histo-cv{background:#1b1f27}}`;
        document.head.appendChild(st);
    }
    ext.rtPlus.v3bCss = ensureCss;
})(typeof window !== 'undefined' ? window : globalThis);
