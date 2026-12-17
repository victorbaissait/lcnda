/* LCNDA — 😂 Mèmes (maquette approuvée : docs/design/petits-outils.html, partie 3).
 *  Sa propre photo (de l'app ou de l'ordinateur), un texte en haut, un texte en bas, et des textes en plus posés où l'on veut (on les
 *  glisse sur l'image, ou on règle leur place au clavier). Trois styles : classique (blanc bordé de noir, en majuscules), légende sous
 *  l'image, bulle. Police : Anton (libre, licence SIL OFL, assets/fonts/anton/, chargée seulement ici) ou Impact SI elle est déjà
 *  installée sur l'ordinateur (jamais copiée : elle appartient à Monotype). Taille du texte, épaisseur du contour.
 *  Sorties : ⤓ PNG / JPG, 💾 dans les médias, 🎞 vers le Faiseur de GIF (le même texte sur chaque image), 📐 atelier de mise en page.
 *  Aucun modèle de mème célèbre (ces images appartiennent à quelqu'un) : on part de ses propres photos. Pas proposé en consultation 🔒
 *  ni sur un appareil invité (aucune photo de vivant ou confidentielle n'y est donc proposée).
 *    ext.memes = {open({src?, name?}), draw(ctx, w, h, opts), ensureFont(), impactInstalled(), wrap, FONTS}
 *  Réglages : genealogie-petits-outils → meme {style, font, size, stroke, caps}. Essai : tests/test-petits-outils-a.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const PO = () => ext.petitsOutils;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const readOnly = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);

    /* ═════ les polices ═════ */
    const ANTON = [['assets/fonts/anton/anton-latin-ext-400-normal.woff2', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'],
        ['assets/fonts/anton/anton-latin-400-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD']];
    let antonP = null;
    /** Anton, chargée une fois (FontFace, fichiers de l'app : rien n'est demandé à Internet) */
    const ensureFont = () => antonP || (antonP = (async () => {
        if (!window.FontFace || !document.fonts) return false;
        try { const faces = ANTON.map(([u, r]) => new FontFace('LCNDA Anton', `url("${u}") format("woff2")`, {unicodeRange: r, weight: '400', style: 'normal', display: 'swap'})); await Promise.all(faces.map(f => f.load())); faces.forEach(f => document.fonts.add(f)); return true; } catch (_) { return false; }
    })());
    let impact = null;
    /** Impact est-elle sur l'ordinateur ? (mesurée : la police locale seulement, jamais téléchargée) */
    const impactInstalled = () => {
        if (impact !== null) return impact;
        try { const g = document.createElement('canvas').getContext('2d'), s = 'MÈMES WWWiiil 0123', w = f => { g.font = `40px ${f}`; return g.measureText(s).width; };
            impact = ['monospace', 'serif', 'sans-serif'].every(b => Math.abs(w(`Impact, ${b}`) - w(b)) > 0.5); } catch (_) { impact = false; }
        return impact;
    };
    const FONTS = {anton: '"LCNDA Anton", "Anton", Impact, "Arial Narrow", sans-serif', impact: 'Impact, "LCNDA Anton", "Arial Narrow", sans-serif'};
    const fontOf = k => FONTS[k] || FONTS.anton;

    /* ═════ le dessin ═════ */
    /** couper un texte en lignes qui tiennent dans maxW (au plus maxLines ; la taille baisse sinon) */
    function wrap(g, text, maxW) {
        const out = []; String(text || '').split(/\n/).forEach(par => { let line = ''; par.split(/\s+/).filter(Boolean).forEach(w => { const t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > maxW) { out.push(line); line = w; } else line = t; }); out.push(line); });
        return out.filter((l, i, a) => l || a.length === 1);
    }
    function fit(g, text, maxW, size, font, maxLines = 3) {
        let s = size, lines;
        do { g.font = `${s}px ${font}`; lines = wrap(g, text, maxW); if (lines.length <= maxLines && lines.every(l => g.measureText(l).width <= maxW)) break; s -= Math.max(1, Math.round(s * .06)); } while (s > 8);
        return {s, lines};
    }
    /** un bloc de texte façon mème : blanc, contour noir (épaisseur k × taille), centré sur (cx, y), vers le bas ('top') ou le haut ('bottom') */
    function outlined(g, text, cx, y, maxW, o, anchor = 'top') {
        const font = fontOf(o.font), base = Math.round(o.h * (o.size || 10) / 100), {s, lines} = fit(g, o.caps !== false ? String(text).toLocaleUpperCase() : text, maxW, base, font);
        g.font = `${s}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.miterLimit = 2;
        const lh = s * 1.08, y0 = anchor === 'bottom' ? y - lines.length * lh : anchor === 'middle' ? y - lines.length * lh / 2 : y;
        lines.forEach((l, i) => { const yy = y0 + i * lh; if (o.stroke > 0) { g.lineWidth = Math.max(1, s * o.stroke / 100 * 2); g.strokeStyle = o.strokeColor || '#000'; g.strokeText(l, cx, yy); } g.fillStyle = o.color || '#fff'; g.fillText(l, cx, yy); });
        return {x: cx - maxW / 2, y: y0, w: maxW, h: lines.length * lh};
    }
    function bubble(g, text, x, y, maxW, o, tail = 'down') {
        const font = fontOf(o.font), base = Math.round(o.h * (o.size || 10) / 100 * .8), {s, lines} = fit(g, text, maxW - base, base, font, 4);
        g.font = `${s}px ${font}`; const lh = s * 1.15, tw = Math.max(...lines.map(l => g.measureText(l).width)), pad = s * .5, bw = tw + pad * 2, bh = lines.length * lh + pad * 2;
        const bx = clamp(x - bw / 2, 4, o.w - bw - 4), by = clamp(y, 4, o.h - bh - 4), r = Math.min(bh / 2, s * .8);
        g.beginPath(); g.moveTo(bx + r, by); g.arcTo(bx + bw, by, bx + bw, by + bh, r); g.arcTo(bx + bw, by + bh, bx, by + bh, r); g.arcTo(bx, by + bh, bx, by, r); g.arcTo(bx, by, bx + bw, by, r); g.closePath();
        g.fillStyle = '#fff'; g.fill(); g.lineWidth = Math.max(2, s * .08); g.strokeStyle = '#000'; g.stroke();
        const tx = bx + bw * (tail === 'down' ? .3 : .7); g.beginPath();
        if (tail === 'down') { g.moveTo(tx - s * .4, by + bh - 1); g.lineTo(tx - s * .2, by + bh + s * .9); g.lineTo(tx + s * .4, by + bh - 1); } else { g.moveTo(tx - s * .4, by + 1); g.lineTo(tx + s * .2, by - s * .9); g.lineTo(tx + s * .4, by + 1); }
        g.fillStyle = '#fff'; g.fill(); g.stroke(); g.fillRect(tx - s * .38, tail === 'down' ? by + bh - g.lineWidth - 1 : by + 1, s * .76, g.lineWidth + 1);
        g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'top'; lines.forEach((l, i) => g.fillText(l, bx + bw / 2, by + pad + i * lh));
        return {x: bx, y: by, w: bw, h: bh};
    }
    /** la hauteur de la bande « légende sous l'image » (pour agrandir la toile) */
    function captionBand(w, h, o) {
        const txt = [o.top, o.bottom].filter(t => String(t || '').trim()).join('\n'); if (!txt) return 0;
        const g = document.createElement('canvas').getContext('2d'), s = Math.round(h * (o.size || 10) / 100 * .7); g.font = `${s}px ${fontOf(o.font)}`;
        return Math.round(wrap(g, txt, w * .92).length * s * 1.25 + s * .9);
    }
    /** draw(ctx, w, h, {top, bottom, extras: [{text, x, y}], style, font, size (% de la hauteur), stroke (% de la taille), caps}, img?)
     *  — dessine l'image (si donnée) et les textes ; rend les boîtes des textes en plus (pour les attraper à la souris) */
    function draw(g, w, h, o, img = null) {
        const st = o.style || 'classic', band = st === 'caption' ? captionBand(w, h, o) : 0, H = h; // h = la hauteur de la photo
        const O = {...o, w, h: H};
        if (img) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, H + band); g.drawImage(img, 0, 0, w, H); }
        const boxes = [];
        if (st === 'caption') {
            const txt = [o.top, o.bottom].filter(t => String(t || '').trim()).join('\n');
            if (txt) { const s = Math.round(H * (o.size || 10) / 100 * .7); g.font = `${s}px ${fontOf(o.font)}`; g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'top'; wrap(g, o.caps ? txt.toLocaleUpperCase() : txt, w * .92).forEach((l, i) => g.fillText(l, w / 2, H + s * .45 + i * s * 1.25)); }
        } else if (st === 'bubble') {
            if (String(o.top || '').trim()) bubble(g, o.caps ? o.top.toLocaleUpperCase() : o.top, w * .38, H * .04, w * .7, O, 'down');
            if (String(o.bottom || '').trim()) { const tmp = document.createElement('canvas').getContext('2d'); const s = Math.round(H * (o.size || 10) / 100 * .8); tmp.font = `${s}px ${fontOf(o.font)}`; const n = wrap(tmp, o.bottom, w * .7 - s).length; bubble(g, o.caps ? o.bottom.toLocaleUpperCase() : o.bottom, w * .62, H - (n * s * 1.15 + s) - H * .04, w * .7, O, 'up'); }
        } else {
            if (String(o.top || '').trim()) outlined(g, o.top, w / 2, H * .03, w * .94, O, 'top');
            if (String(o.bottom || '').trim()) outlined(g, o.bottom, w / 2, H * .97, w * .94, O, 'bottom');
        }
        (o.extras || []).forEach(x => { if (!String(x.text || '').trim()) { boxes.push(null); return; } boxes.push(outlined(g, x.text, clamp(x.x, 0, 1) * w, clamp(x.y, 0, 1) * H, w * .8, {...O, size: (o.size || 10) * .8}, 'middle')); });
        return {band, boxes};
    }

    /* ═════ la fenêtre ═════ */
    const loadImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(T('Image illisible.'))); i.src = src; });
    const STYLES = [['classic', 'Classique (blanc bordé de noir)', '✓ se lit sur toutes les photos, le style connu · ✗ cache un peu l’image'],
        ['caption', 'Légende sous l’image', '✓ la photo reste entière · ✗ l’image devient plus haute'],
        ['bubble', 'Bulle', '✓ fait parler quelqu’un, comme une BD · ✗ moins de place pour le texte']];
    const FONT_OPTS = [['anton', 'Anton', '✓ libre, rangée dans l’app : marche partout · ✗ presque Impact, pas tout à fait'],
        ['impact', 'Impact (si elle est sur l’ordinateur)', '✓ la police d’origine des mèmes · ✗ pas libre : seulement si elle est déjà installée']];
    const FMT = [['png', 'PNG', '✓ net, sans perte · ✗ plus lourd'], ['jpg', 'JPG', '✓ léger, se partage partout · ✗ un peu flou autour des lettres']];
    const seg = (name, opts, cur, dis = {}) => `<div class="po-seg-wrap">${UI().segmented ? UI().segmented({label: name, items: opts.map(([k, l, hint]) => ({on: k === cur, attrs: `data-mm-${name}="${esc(k)}" data-hint="${esc(T(hint))}"`, html: esc(T(l)), disabled: !!dis[k], title: dis[k] || ''}))}) : ''}<p class="po-hint" data-hint-of="${esc(name)}">${esc(T((opts.find(x => x[0] === cur) || opts[0])[2]))}</p></div>`;

    async function open(o = {}) {
        if (readOnly()) return toast(T('Les mèmes ne sont pas proposés en consultation.'));
        const P0 = PO()?.getPart?.('meme') || {};
        const S = {img: null, name: o.name || 'meme', mediaId: 0, top: o.top ?? '', bottom: o.bottom ?? '', extras: [], style: P0.style || 'classic', font: P0.font === 'impact' && impactInstalled() ? 'impact' : 'anton', size: Number(P0.size) || 10, stroke: Number(P0.stroke ?? 8), caps: P0.caps !== false};
        document.querySelector('dialog.po-meme')?.close();
        await ensureFont();
        const dlg = document.createElement('dialog'); dlg.className = 'modal po-dlg po-meme'; dlg.dataset.noFoot = '1'; dlg.setAttribute('aria-labelledby', 'po-meme-h');
        const noImpact = impactInstalled() ? {} : {impact: T('Impact n’est pas installée sur cet ordinateur.')};
        dlg.innerHTML = `<div class="po-head"><h2 id="po-meme-h">😂 ${esc(T('Mèmes'))}</h2><span class="spacer"></span>
            <button type="button" class="button small" data-mm="png">⤓ PNG</button><button type="button" class="button small secondary" data-mm="jpg">⤓ JPG</button>
            <button type="button" class="button small secondary" data-mm="more" aria-haspopup="menu">⋯ ${esc(T('Plus'))}</button>
            <button type="button" class="icon-button" data-mm="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="po-body po-meme-body"><div class="po-meme-stage"><div class="po-meme-empty" data-mm-empty></div><canvas data-mm-cv hidden aria-label="${esc(T('Aperçu du mème'))}" role="img"></canvas>
                <p class="muted small">${esc(T('Les textes en plus se glissent sur l’image. Aucun modèle célèbre : tes propres photos seulement.'))}</p></div>
            <form class="po-side" data-mm-form onsubmit="return false">
                <div class="po-box"><h3>${esc(T('Photo'))}</h3><div class="po-row"><button type="button" class="button small secondary" data-mm="pick">🖼 ${esc(T('De l’app…'))}</button><button type="button" class="button small secondary" data-mm="file">📁 ${esc(T('De l’ordinateur…'))}</button><input type="file" accept="image/*" hidden data-mm-file></div></div>
                <div class="po-box"><h3>${esc(T('Textes'))}</h3>
                    <label>${esc(T('Texte en haut'))}<input type="text" name="top" maxlength="160"></label>
                    <label>${esc(T('Texte en bas'))}<input type="text" name="bottom" maxlength="160"></label>
                    <div data-mm-extras></div><button type="button" class="button small secondary" data-mm="extra">＋ ${esc(T('Un texte en plus'))}</button></div>
                <div class="po-box"><h3>${esc(T('Style'))}</h3>${seg('style', STYLES, S.style)}${seg('font', FONT_OPTS, S.font, noImpact)}
                    <label>${esc(T('Taille du texte'))} <output data-mm-sizev></output><input type="range" name="size" min="4" max="20" step="1"></label>
                    <label>${esc(T('Épaisseur du contour'))} <output data-mm-strokev></output><input type="range" name="stroke" min="0" max="20" step="1"></label>
                    ${UI().checkHtml ? UI().checkHtml(T('Majuscules automatiques'), {checked: S.caps, attrs: 'name="caps"'}) : `<label class="checkbox-line"><input type="checkbox" name="caps"${S.caps ? ' checked' : ''}> ${esc(T('Majuscules automatiques'))}</label>`}</div>
                <div class="po-box"><h3>${esc(T('Enregistrer'))}</h3>${FMT.map(([k, l, h]) => `<p class="po-hint"><b>${l}</b> — ${esc(T(h))}</p>`).join('')}</div>
            </form></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), form = $('[data-mm-form]'), cv = $('[data-mm-cv]');
        $('[data-mm-empty]').appendChild(UI().dropZone ? UI().dropZone({accept: 'image/*', multiple: false, text: T('📁 Glisse ici ta photo, colle-la (⌘V) ou choisis-la'), hint: T('Elle reste sur cet ordinateur : rien n’est envoyé.'), onFiles: f => fromFile(f[0])}) : document.createElement('span'));
        let boxes = [], drag = -1;
        const save = () => PO()?.setPart?.('meme', {style: S.style, font: S.font, size: S.size, stroke: S.stroke, caps: S.caps});
        const sync = () => { const f = form.elements; f.top.value = S.top; f.bottom.value = S.bottom; f.size.value = S.size; f.stroke.value = S.stroke; f.caps.checked = S.caps; $('[data-mm-sizev]').textContent = `${S.size} %`; $('[data-mm-strokev]').textContent = String(S.stroke); };
        const drawExtras = () => { $('[data-mm-extras]').innerHTML = S.extras.map((x, i) => `<div class="po-extra"><label>${esc(T('Texte en plus {n}', {n: i + 1}))}<input type="text" maxlength="120" data-mm-ex="${i}" value="${esc(x.text)}"></label>
            <label class="po-xy">↔<input type="range" min="0" max="100" data-mm-exx="${i}" value="${Math.round(x.x * 100)}" aria-label="${esc(T('Place de gauche à droite'))}"></label><label class="po-xy">↕<input type="range" min="0" max="100" data-mm-exy="${i}" value="${Math.round(x.y * 100)}" aria-label="${esc(T('Place de haut en bas'))}"></label>
            <button type="button" class="icon-button small" data-mm-exdel="${i}" aria-label="${esc(T('Retirer ce texte'))}" title="${esc(T('Retirer ce texte'))}">×</button></div>`).join(''); };
        const render = () => {
            if (!S.img) { cv.hidden = true; $('[data-mm-empty]').hidden = false; return null; }
            const k = Math.min(1, 1600 / Math.max(S.img.naturalWidth, S.img.naturalHeight)), w = Math.round(S.img.naturalWidth * k), h = Math.round(S.img.naturalHeight * k);
            const band = S.style === 'caption' ? captionBand(w, h, S) : 0;
            cv.width = w; cv.height = h + band; const r = draw(cv.getContext('2d'), w, h, S, S.img); boxes = r.boxes;
            cv.hidden = false; $('[data-mm-empty]').hidden = true; return cv;
        };
        const fromImg = (img, name, mediaId = 0) => { S.img = img; S.name = String(name || 'meme').replace(/\.[a-z0-9]+$/i, ''); S.mediaId = mediaId; render(); };
        const fromFile = async f => { if (!f || !/^image\//.test(f.type)) return toast(T('Choisis une image.'), 'error'); const u = URL.createObjectURL(f); try { fromImg(await loadImg(u), f.name); } catch (e) { toast(e.message, 'error'); } };
        if (o.src) { try { fromImg(await loadImg(o.src), o.name, o.mediaId); } catch (_) {} }
        const blobOf = (type, q) => new Promise(r => render()?.toBlob(r, type, q));
        const fname = e => `${(A().safeExportFilename ? A().safeExportFilename(S.name, 'meme') : S.name || 'meme')}.${e}`;
        const dl = (b, n) => (ext.downloadBlob ? ext.downloadBlob(b, n) : (() => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); })());
        const need = () => { if (!S.img) throw new Error(T('Choisis d’abord une photo.')); };
        const toLayout = async () => { need(); const K = ext.layoutKit; if (!K?.openEditor) throw new Error(T('L’atelier de mise en page n’est pas disponible ici.'));
            const c = render(), src = c.toDataURL('image/jpeg', .9), pw = 210, ph = 297, mg = 15, w = pw - 2 * mg, h = Math.min(ph - 2 * mg, w * c.height / c.width), df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            await K.openEditor({id: 0, name: S.name, doc: {type: 'lcnda-mise-en-page', version: 1, title: S.name, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}], masters: [{id: 'B', name: 'B-Sans folio', items: []}],
                pages: [{id: 'p1', master: 'B', items: [K.shapeItem('frame', {x: mg, y: mg, w, h, src, srcName: S.name, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Mème')})]}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}}}); };
        const cmd = async (k, b) => {
            if (k === 'close') return dlg.close();
            if (k === 'pick') { const P = window.LCNDA_PICKER || A(); const m = await P.openMediaPicker?.({types: ['image'], eyebrow: T('MÈMES'), title: T('La photo du mème'), okLabel: T('Prendre cette photo')}); if (m?.filename) fromImg(await loadImg(`media/${encodeURIComponent(m.filename)}`), m.title || m.filename, Number(m.id) || 0); return; }
            if (k === 'file') return $('[data-mm-file]').click();
            if (k === 'extra') { S.extras.push({text: T('Texte'), x: .5, y: .5}); drawExtras(); render(); return dlg.querySelector(`[data-mm-ex="${S.extras.length - 1}"]`)?.select(); }
            need();
            if (k === 'png') return dl(await blobOf('image/png'), fname('png'));
            if (k === 'jpg') return dl(await blobOf('image/jpeg', .9), fname('jpg'));
            if (k === 'more') return UI().menuAt?.(b, [
                {key: 'media', icon: '💾', label: T('Ranger dans les médias'), run: async () => { if (!ext.saveFileToMedia) throw new Error(T('Pas disponible ici.')); const r = await ext.saveFileToMedia(await blobOf('image/png'), {mode: 'new', name: fname('png'), title: S.name, note: T('Mème')}); A().undoToast ? A().undoToast(T('Mème rangé dans les médias.'), {undo: r.undo}) : toast(T('Mème rangé dans les médias.')); }},
                {key: 'gif', icon: '🎞', label: T('En GIF (avec le faiseur de GIF)'), when: () => !!ext.gifMaker, run: () => { const src = S.img.src; dlg.close(); ext.gifMaker.open({images: [{src, name: S.name}], text: {mode: S.style === 'caption' ? 'caption' : 'meme', top: S.top, bottom: S.bottom}}); }},
                {key: 'layout', icon: '📐', label: T('Améliorer dans l’atelier de mise en page'), run: toLayout},
            ].filter(x => !x.when || x.when()).map(x => ({...x, run: async () => { try { await x.run(); } catch (e) { toast(e.message || String(e), 'error'); } }})), {title: T('Mème'), id: 'petits-outils:meme'});
        };
        dlg.addEventListener('click', async e => {
            if (e.target === dlg) return;
            const ed = e.target.closest('[data-mm-exdel]'); if (ed) { const i = Number(ed.dataset.mmExdel), x = S.extras.splice(i, 1)[0]; drawExtras(); render(); A().undoToast?.(T('Texte retiré'), {undo: () => { S.extras.splice(i, 0, x); drawExtras(); render(); }}); return; }
            const sb = e.target.closest('[data-mm-style],[data-mm-font]'); if (sb && !sb.disabled) { const k = sb.dataset.mmStyle ? 'style' : 'font'; S[k] = sb.dataset.mmStyle || sb.dataset.mmFont; UI().segPick?.(sb); const h = dlg.querySelector(`[data-hint-of="${k}"]`); if (h) h.textContent = sb.dataset.hint; save(); render(); return; }
            const b = e.target.closest('[data-mm]'); if (!b) return;
            try { await cmd(b.dataset.mm, b); } catch (err) { toast(err.message || String(err), 'error'); }
        });
        $('[data-mm-file]').addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) fromFile(f); });
        form.addEventListener('input', e => {
            const t = e.target, d = t.dataset;
            if (d.mmEx != null) S.extras[Number(d.mmEx)].text = t.value; else if (d.mmExx != null) S.extras[Number(d.mmExx)].x = Number(t.value) / 100; else if (d.mmExy != null) S.extras[Number(d.mmExy)].y = Number(t.value) / 100;
            else if (t.name === 'top' || t.name === 'bottom') S[t.name] = t.value; else if (t.name === 'size') S.size = clamp(Number(t.value) || 10, 4, 20); else if (t.name === 'stroke') S.stroke = clamp(Number(t.value) || 0, 0, 20); else if (t.name === 'caps') S.caps = t.checked; else return;
            if (['size', 'stroke', 'caps'].includes(t.name)) { save(); sync(); }
            render();
        });
        // glisser un texte en plus sur l'image
        const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
        cv.addEventListener('pointerdown', e => { const [x, y] = at(e); drag = boxes.findIndex(b => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); if (drag >= 0) { cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
        cv.addEventListener('pointermove', e => { if (drag < 0) return; const [x, y] = at(e), h = S.img ? Math.round(S.img.naturalHeight * Math.min(1, 1600 / Math.max(S.img.naturalWidth, S.img.naturalHeight))) : cv.height; S.extras[drag].x = clamp(x / cv.width, 0, 1); S.extras[drag].y = clamp(y / h, 0, 1); render(); });
        cv.addEventListener('pointerup', () => { if (drag >= 0) drawExtras(); drag = -1; });
        dlg.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); fromFile(f); } });
        dlg.addEventListener('close', () => dlg.remove());
        sync(); drawExtras(); render(); dlg.showModal();
        dlg._meme = {state: S, render, blob: blobOf};
        return dlg;
    }

    ext.memes = {open, draw, ensureFont, impactInstalled, wrap, FONTS, captionBand};
    const reg = o => (ext.petitsOutils?.add ? ext.petitsOutils.add(o) : (ext.petitsOutils ||= {_pending: [], add(x) { this._pending.push(x); }}).add(o));
    reg({key: 'memes', group: 'images', icon: '😂', title: 'Mèmes', desc: 'Texte blanc bordé de noir sur une de tes photos', guest: false, open: () => open(), words: 'meme impact anton blague drole'});
})();
