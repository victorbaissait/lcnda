/* LCNDA — 📄 Éditeur de PDF (Listes → 🛠️ Outils de modification → « 📄 Éditeur de PDF »).
 *  - ouvrir un PDF de l'app (fenêtre unique des médias) ou de l'ordinateur (rangé d'abord dans les Médias : rien ne se perd),
 *    ajouter d'autres PDF ou des images (fusionner) ;
 *  - vignettes des pages : réordonner en glissant (ou Alt + ← / →), ↺ ↻ tourner, 🗑 supprimer (↶ Annuler), ✂ découper après
 *    une page (l'export fait alors plusieurs fichiers) ;
 *  - annoter : 🖍 surligner, ▭ cadre, ◯ ellipse, ╱ trait, ➝ flèche, T texte, ✍ main levée ; 🖋 signer (signature dessinée,
 *    ou une de « 🔤 Signatures et sceaux ») ; 📝 remplir le formulaire du PDF ; ⬛ caviarder POUR DE BON : la page caviardée est
 *    refaite en image, le texte et les images sous la zone n'existent plus dans le fichier exporté ;
 *  - exporter : nouvelle version du PDF (l'original reste dans ses versions, ↶ Annuler), nouveau PDF dans les médias, ⤓ ;
 *    « Retirer les informations cachées » (auteur, logiciel, dates) coché au départ ; 📤 Envoyer la page vers… (une image) ;
 *  - projets enregistrés (lib/pdf_editeur.php) : liste, renommer, supprimer (↶ Annuler), comme les autres outils.
 * Bibliothèques livrées avec l'app, chargées seulement à l'ouverture : assets/vendor/pdfjs (Apache-2.0), assets/vendor/pdf-lib (MIT).
 * Le caviardage d'image : heritage-caviardage.js ; le rangement : ext.saveFileToMedia (heritage-meta-ecrire.js).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const P = () => window.LCNDA_PICKER || window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const toast = (...a) => A().toast(...a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const KEY = 'genealogie-pdf-editeur';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };

    /* ═════ les bibliothèques, chargées à la demande ═════ */
    /** un PDF abîmé ou protégé : une phrase de l'app à la place du message anglais de pdf.js (sert aussi à « Regarder un fichier » et à la bibliothèque) */
    const clearPdf = ext.clearPdf = lib => ({...lib, getDocument: o => { const task = lib.getDocument(o); return {destroy: () => task.destroy(), promise: task.promise.catch(e => {
        if (e?.name === 'PasswordException') throw new Error(i18n('Ce PDF est protégé par un mot de passe : ouvre-le dans ton lecteur de PDF, puis enregistre une copie sans mot de passe.'));
        throw /^(InvalidPDF|FormatError)/.test(e?.name || '') ? new Error(i18n('Ce PDF est abîmé ou incomplet : il ne s’ouvre pas.')) : e; })}; }});
    let libsP = null;
    function loadLibs() {
        if (libsP) return libsP;
        libsP = (async () => {
            if (!window.PDFLib) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/pdf-lib/pdf-lib.min.js?v=1'; s.onload = () => ok(); s.onerror = () => ko(new Error(i18n('Le module PDF (pdf-lib) est introuvable.'))); document.head.appendChild(s); });
            const pdfjs = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href);
            pdfjs.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href;
            return {L: window.PDFLib, pdfjs: clearPdf(pdfjs)};
        })();
        libsP.catch(() => { libsP = null; });
        return libsP;
    }
    ext.loadPdfLibs = loadLibs;

    const TOOLS = [['select', '➤', 'Choisir, déplacer'], ['hl', '🖍', 'Surligner'], ['rect', '▭', 'Cadre'], ['ellipse', '◯', 'Ellipse'], ['line', '╱', 'Trait'], ['arrow', '➝', 'Flèche'], ['text', 'T', 'Texte'], ['ink', '✍', 'Main levée'], ['sign', '🖋', 'Signer'], ['redact', '⬛', 'Caviarder']];
    const SIZE_DEF = {hl: 0, rect: 3, ellipse: 3, line: 3, arrow: 3, text: 18, ink: 3};

    /* ═════ les sources (PDF et images, toujours des médias) ═════ */
    async function loadSource(src) {
        const {pdfjs} = await loadLibs();
        const url = `media/${encodeURIComponent(src.filename)}`;
        const buf = new Uint8Array(await (await fetch(url, {cache: 'no-store'})).arrayBuffer());
        src.bytes = buf;
        if (src.kind === 'image') {
            const bm = await new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ko(new Error(i18n('Image illisible : {name}', {name: src.title}))); im.src = url; });
            src.img = bm; src.count = 1; return src;
        }
        if (buf[0] !== 0x25 || buf[1] !== 0x50) throw new Error(i18n('« {name} » n’est pas un PDF.', {name: src.title}));
        src.doc = await pdfjs.getDocument({data: buf.slice(), isEvalSupported: false, enableXfa: false}).promise;
        src.count = src.doc.numPages;
        return src;
    }
    const isPdfMedia = m => /\.pdf$/i.test(m?.filename || '') || (m?.media_type || '') === 'pdf';

    /* ═════ une page : taille de base (avec sa rotation d'origine) et rendu ═════ */
    async function pageInfo(src, p) {
        if (src.kind === 'image') { const w = src.img.naturalWidth, h = src.img.naturalHeight, k = w >= h ? 842 / w : 595 / w; return {w: w * k, h: h * k, r0: 0}; }
        const pg = await src.doc.getPage(p + 1), vp = pg.getViewport({scale: 1});
        return {w: vp.width, h: vp.height, r0: pg.rotate || 0, pg};
    }
    /** la page dessinée dans une toile, dans son sens de base (rot = quart de tours en plus) */
    async function renderPage(src, p, scale, rot = 0) {
        const c = document.createElement('canvas');
        if (src.kind === 'image') {
            const im = src.img, w = im.naturalWidth, h = im.naturalHeight, k = Math.min(scale * (w >= h ? 842 / w : 595 / w), 8000 / Math.max(w, h)), sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
            const sideways = rot % 180 !== 0; c.width = sideways ? sh : sw; c.height = sideways ? sw : sh;
            const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.drawImage(im, -sw / 2, -sh / 2, sw, sh);
            return c;
        }
        const pg = await src.doc.getPage(p + 1), vp = pg.getViewport({scale, rotation: ((pg.rotate || 0) + rot) % 360});
        c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await pg.render({canvasContext: g, viewport: vp}).promise;
        return c;
    }

    /* ═════ les annotations : dessinées en SVG (écran) ou dans une toile (export), en fractions de la page de base ═════ */
    const fontPx = (m, W) => Math.max(4, (m.size || 18) / 1000 * W);
    function markSvg(m, W, H, sel) {
        const X = v => (v * W).toFixed(2), Y = v => (v * H).toFixed(2), sw = Math.max(1, (m.size || 3) / 1000 * W).toFixed(2), col = esc(m.color || '#d0021b'), cls = `h-pdf-mk${sel ? ' is-sel' : ''}`;
        const rx = Math.min(m.x, m.x + m.w), ry = Math.min(m.y, m.y + m.h), rw = Math.abs(m.w), rh = Math.abs(m.h);
        switch (m.t) {
            case 'hl': return `<rect class="${cls}" x="${X(rx)}" y="${Y(ry)}" width="${X(rw)}" height="${Y(rh)}" fill="${col}" fill-opacity=".35"/>`;
            case 'rect': return `<rect class="${cls}" x="${X(rx)}" y="${Y(ry)}" width="${X(rw)}" height="${Y(rh)}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
            case 'ellipse': return `<ellipse class="${cls}" cx="${X(rx + rw / 2)}" cy="${Y(ry + rh / 2)}" rx="${X(rw / 2)}" ry="${Y(rh / 2)}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
            case 'line': case 'arrow': {
                const x1 = m.x * W, y1 = m.y * H, x2 = (m.x + m.w) * W, y2 = (m.y + m.h) * H, a = Math.atan2(y2 - y1, x2 - x1), hd = Math.max(8, Number(sw) * 4);
                const head = m.t === 'arrow' ? `<path d="M${(x2 - hd * Math.cos(a - .45)).toFixed(1)} ${(y2 - hd * Math.sin(a - .45)).toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${(x2 - hd * Math.cos(a + .45)).toFixed(1)} ${(y2 - hd * Math.sin(a + .45)).toFixed(1)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
                return `<g class="${cls}"><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>${head}<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="transparent" stroke-width="14"/></g>`;
            }
            case 'ink': return `<polyline class="${cls}" points="${(m.pts || []).map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
            case 'text': { const fs = fontPx(m, W); return `<text class="${cls}" x="${X(m.x)}" y="${(m.y * H + fs).toFixed(2)}" fill="${col}" font-size="${fs.toFixed(2)}" font-family="Helvetica, Arial, sans-serif">${String(m.text || '').split('\n').map((l, i) => `<tspan x="${X(m.x)}" dy="${i ? (fs * 1.2).toFixed(2) : 0}">${esc(l) || ' '}</tspan>`).join('')}</text>`; }
            case 'img': return `<image class="${cls}" href="${esc(m.src)}" x="${X(rx)}" y="${Y(ry)}" width="${X(rw)}" height="${Y(rh)}" preserveAspectRatio="none"/>`;
        }
        return '';
    }
    /** la boîte d'une annotation (pour la choisir, la déplacer) */
    function markBox(m, W) {
        if (m.t === 'ink') { const xs = (m.pts || []).map(p => p[0]), ys = (m.pts || []).map(p => p[1]); return xs.length ? {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)} : {x: 0, y: 0, w: 0, h: 0}; }
        if (m.t === 'text') { const lines = String(m.text || '').split('\n'), fs = (m.size || 18) / 1000; return {x: m.x, y: m.y, w: Math.max(...lines.map(l => l.length)) * fs * .55, h: lines.length * fs * 1.2 * (W ? 1 : 1)}; }
        return {x: Math.min(m.x, m.x + m.w), y: Math.min(m.y, m.y + m.h), w: Math.abs(m.w), h: Math.abs(m.h)};
    }
    const imgCache = new Map();
    const imgOf = src => { if (imgCache.has(src)) return imgCache.get(src); const p = new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = src; }); imgCache.set(src, p); return p; };
    async function drawMarks(g, marks, W, H) {
        for (const m of marks) {
            g.save(); g.strokeStyle = g.fillStyle = m.color || '#d0021b'; g.lineWidth = Math.max(1, (m.size || 3) / 1000 * W); g.lineCap = g.lineJoin = 'round';
            const b = markBox(m, W);
            if (m.t === 'hl') { g.globalAlpha = .35; g.fillRect(b.x * W, b.y * H, b.w * W, b.h * H); }
            else if (m.t === 'rect') g.strokeRect(b.x * W, b.y * H, b.w * W, b.h * H);
            else if (m.t === 'ellipse') { g.beginPath(); g.ellipse((b.x + b.w / 2) * W, (b.y + b.h / 2) * H, b.w * W / 2, b.h * H / 2, 0, 0, Math.PI * 2); g.stroke(); }
            else if (m.t === 'line' || m.t === 'arrow') {
                const x1 = m.x * W, y1 = m.y * H, x2 = (m.x + m.w) * W, y2 = (m.y + m.h) * H; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
                if (m.t === 'arrow') { const a = Math.atan2(y2 - y1, x2 - x1), hd = Math.max(8, g.lineWidth * 4); g.beginPath(); g.moveTo(x2 - hd * Math.cos(a - .45), y2 - hd * Math.sin(a - .45)); g.lineTo(x2, y2); g.lineTo(x2 - hd * Math.cos(a + .45), y2 - hd * Math.sin(a + .45)); g.stroke(); }
            } else if (m.t === 'ink') { g.beginPath(); (m.pts || []).forEach((p, i) => (i ? g.lineTo(p[0] * W, p[1] * H) : g.moveTo(p[0] * W, p[1] * H))); g.stroke(); }
            else if (m.t === 'text') { const fs = fontPx(m, W); g.font = `${fs}px Helvetica, Arial, sans-serif`; g.textBaseline = 'alphabetic'; String(m.text || '').split('\n').forEach((l, i) => g.fillText(l, m.x * W, m.y * H + fs + i * fs * 1.2)); }
            else if (m.t === 'img') { try { g.drawImage(await imgOf(m.src), b.x * W, b.y * H, b.w * W, b.h * H); } catch (_) {} }
            g.restore();
        }
    }

    /* ═════ l'export : pdf-lib ═════ */
    const dataUrlBytes = d => { const s = atob(d.split(',')[1]); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
    const canvasBytes = (c, type, q) => new Promise((ok, ko) => c.toBlob(async b => { if (!b) return ko(new Error(i18n('Image impossible à fabriquer.'))); ok(new Uint8Array(await b.arrayBuffer())); }, type, q));
    /**
     * fabrique le ou les PDF : {parts: [{bytes, pages}], notes}
     * st : {sources, pages: [{s, p, rot, split, marks, redact}], form: {srcIndex: {champ: valeur}}, strip, name}
     */
    async function buildPdf(st, {onProgress} = {}) {
        const {L} = await loadLibs(), notes = [];
        const docs = new Map();
        const srcDoc = async i => {
            if (docs.has(i)) return docs.get(i);
            const s = st.sources[i]; const d = await L.PDFDocument.load(s.bytes, {ignoreEncryption: true, updateMetadata: false});
            try { // 📝 les valeurs du formulaire, puis tout le formulaire aplati (les champs deviennent du contenu de la page)
                const form = d.getForm(), vals = st.form?.[i] || {};
                for (const f of form.getFields()) {
                    const n = f.getName(); if (!(n in vals)) continue; const v = vals[n];
                    if (f instanceof L.PDFTextField) f.setText(String(v ?? '')); else if (f instanceof L.PDFCheckBox) (v ? f.check() : f.uncheck());
                    else if ((f instanceof L.PDFDropdown || f instanceof L.PDFRadioGroup || f instanceof L.PDFOptionList) && v) f.select(String(v));
                }
                if (form.getFields().length) form.flatten();
            } catch (e) { notes.push(i18n('Formulaire de « {name} » : {err}', {name: s.title, err: e.message})); }
            docs.set(i, d); return d;
        };
        const parts = []; let out = null, count = 0;
        const fresh = async () => { out = await L.PDFDocument.create({updateMetadata: false}); if (!st.strip) { out.setTitle(st.name || 'PDF'); out.setProducer('LCNDA'); out.setCreator('LCNDA'); } count = 0; };
        await fresh();
        for (let k = 0; k < st.pages.length; k++) {
            const pg = st.pages[k], src = st.sources[pg.s]; onProgress?.(k, st.pages.length);
            const redact = (pg.redact || []).filter(z => z.w > 0 && z.h > 0), marks = pg.marks || [];
            if (src.kind === 'image' || redact.length) {
                // une image (ou une page caviardée, refaite en image : plus rien sous les zones)
                const info = await pageInfo(src, pg.p), scale = src.kind === 'image' ? 2 : 2.2;
                const c = await renderPage(src, pg.p, scale, 0), g = c.getContext('2d');
                if (redact.length) { g.fillStyle = '#000'; redact.forEach(z => g.fillRect(Math.floor(z.x * c.width), Math.floor(z.y * c.height), Math.ceil(z.w * c.width) + 1, Math.ceil(z.h * c.height) + 1)); }
                await drawMarks(g, marks, c.width, c.height);
                const jpg = await out.embedJpg(await canvasBytes(c, 'image/jpeg', .9));
                const page = out.addPage([info.w, info.h]); page.drawImage(jpg, {x: 0, y: 0, width: info.w, height: info.h});
                if (pg.rot) page.setRotation(L.degrees(pg.rot % 360));
            } else {
                const d = await srcDoc(pg.s), [cp] = await out.copyPages(d, [pg.p]); const page = out.addPage(cp);
                const r0 = ((page.getRotation().angle % 360) + 360) % 360;
                if (marks.length) {
                    const box = page.getCropBox(), Wp = box.width, Hp = box.height, side = r0 % 180 !== 0, bw = side ? Hp : Wp, bh = side ? Wp : Hp;
                    const k2 = Math.min(3, 2400 / Math.max(bw, bh)), c = document.createElement('canvas'); c.width = Math.round(bw * k2); c.height = Math.round(bh * k2);
                    await drawMarks(c.getContext('2d'), marks, c.width, c.height);
                    const png = await out.embedPng(await canvasBytes(c, 'image/png'));
                    const at = {0: [box.x, box.y, bw, bh], 90: [box.x + Wp, box.y, bw, bh], 180: [box.x + Wp, box.y + Hp, bw, bh], 270: [box.x, box.y + Hp, bw, bh]}[r0];
                    page.drawImage(png, {x: at[0], y: at[1], width: at[2], height: at[3], rotate: L.degrees(r0)});
                }
                page.setRotation(L.degrees((r0 + (pg.rot || 0)) % 360));
            }
            count++;
            if (pg.split && k < st.pages.length - 1) { parts.push({bytes: await out.save(), pages: count}); await fresh(); }
        }
        if (count) parts.push({bytes: await out.save(), pages: count});
        return {parts, notes};
    }
    ext.pdfEditorInternals = {loadLibs, buildPdf, renderPage, markSvg};

    /* ═════ la signature dessinée ═════ */
    function drawSignature() {
        return new Promise(res => {
            let done = false;
            ext.openDialog({eyebrow: i18n('ÉDITEUR DE PDF'), title: `✍ ${i18n('Dessiner ma signature')}`, submitLabel: i18n('Utiliser cette signature'),
                body: `<canvas class="h-pdf-sigpad" width="600" height="220" data-sig aria-label="${esc(i18n('Signe ici avec la souris ou le doigt'))}"></canvas><div class="h-pdf-row"><button type="button" class="button small secondary" data-sig-clear>× ${esc(i18n('Effacer'))}</button><span class="muted">${esc(i18n('Signe dans le cadre avec la souris, le doigt ou un stylet.'))}</span></div>`,
                onOpen: dg => {
                    dg.addEventListener('close', () => { if (!done) res(null); });
                    const c = dg.querySelector('[data-sig]'), g = c.getContext('2d'); g.lineWidth = 3.2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#10204a'; let on = false;
                    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; };
                    c.addEventListener('pointerdown', e => { on = true; c.setPointerCapture?.(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); c.dataset.ink = '1'; });
                    c.addEventListener('pointermove', e => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); });
                    c.addEventListener('pointerup', () => { on = false; });
                    dg.querySelector('[data-sig-clear]').addEventListener('click', () => { g.clearRect(0, 0, c.width, c.height); delete c.dataset.ink; });
                },
                onSubmit: f => { const c = f.querySelector('[data-sig]'); if (!c.dataset.ink) { toast(i18n('Signe d’abord dans le cadre.'), 'error'); return false; } done = true; res(trimCanvas(c)); }});
        });
    }
    function trimCanvas(c) {
        const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < x0) return null; const t = document.createElement('canvas'); t.width = x1 - x0 + 9; t.height = y1 - y0 + 9; t.getContext('2d').drawImage(c, x0 - 4, y0 - 4, t.width, t.height, 0, 0, t.width, t.height);
        return {src: t.toDataURL('image/png'), ratio: t.width / t.height};
    }
    /** une signature de « 🔤 Signatures et sceaux » (dessin vectoriel) → image PNG transparente */
    async function sealImage(id) {
        const r = await api('vector_doc', {id}), V = ext.vectorInternals;
        if (!V?.docSvg || !V?.svgCanvas) throw new Error(i18n('Le dessin vectoriel n’est pas chargé.'));
        const c = await V.svgCanvas(V.docSvg(r.doc), Math.min(4, 1600 / Math.max(r.doc.w || 800, r.doc.h || 600)));
        return trimCanvas(c) || {src: c.toDataURL('image/png'), ratio: c.width / c.height};
    }

    /* ═════ l'éditeur ═════ */
    async function openPdfEditor({id = 0, media = null, medias = null, onClose = null} = {}) {
        let rec = null;
        if (id) { try { rec = await api('pdf_project', {id}); } catch (e) { return toast(e.message, 'error'); } }
        ensureCss();
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-pdf'; dlg.dataset.ownClose = '1'; dlg.dataset.noFoot = '1';
        const pf = prefs(), hidden = new Set(Array.isArray(pf.hidden) ? pf.hidden : []);
        const st = {id: rec?.id || 0, name: rec?.name || '', sources: [], pages: [], form: {}, strip: true, sel: 0, tool: 'select', color: pf.color || '#d0021b', size: {...SIZE_DEF, ...(pf.size || {})}, markSel: -1, dirty: false};
        const hist = [], redo = [];
        dlg.innerHTML = `<div class="h-pdf-head"><span class="h-pdf-ico" aria-hidden="true">📄</span><input type="text" class="h-pdf-name" data-pdf-name maxlength="160" placeholder="${esc(i18n('Nom du projet'))}" aria-label="${esc(i18n('Nom du projet'))}">
                <button type="button" class="icon-button" data-pdf-undo title="${esc(i18n('Annuler'))}" aria-label="${esc(i18n('Annuler'))}" disabled>↶</button><button type="button" class="icon-button" data-pdf-redo title="${esc(i18n('Rétablir'))}" aria-label="${esc(i18n('Rétablir'))}" disabled>↷</button>
                <button type="button" class="button small secondary" data-pdf-add aria-haspopup="menu">＋ ${esc(i18n('Ajouter un PDF ou une image'))}</button>
                <button type="button" class="button small secondary" data-pdf-form hidden>📝 ${esc(i18n('Formulaire'))}</button>
                <span class="spacer"></span>
                <button type="button" class="button small secondary" data-pdf-send title="${esc(i18n('La page affichée, en image'))}">📤 ${esc(i18n('Envoyer vers…'))}</button>
                <button type="button" class="button small secondary" data-pdf-save>💾 ${esc(i18n('Enregistrer le projet'))}</button>
                <button type="button" class="button small" data-pdf-export>⤓ ${esc(i18n('Exporter…'))}</button>
                <button type="button" class="icon-button" data-pdf-close aria-label="${esc(i18n('Fermer'))}" title="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-pdf-body">
                <aside class="h-pdf-side"><ol class="h-pdf-thumbs" data-pdf-thumbs data-dnd-off aria-label="${esc(i18n('Pages : glisse pour ranger, ou Alt + ← / →'))}"></ol></aside>
                <section class="h-pdf-main">
                    <div class="h-pdf-tools" role="toolbar" aria-label="${esc(i18n('Outils'))}" data-pdf-tools></div>
                    <div class="h-pdf-stage" data-pdf-stage><div class="h-pdf-empty" data-pdf-empty>${UI().spinner ? UI().spinner(i18n('Ouverture…')) : esc(i18n('Ouverture…'))}</div></div>
                    <div class="h-pdf-pagebar" data-pdf-pagebar></div>
                </section></div>`;
        document.body.appendChild(dlg); ext.fullInit?.(dlg, 'pdfeditor', true); dlg.showModal();
        const $ = s => dlg.querySelector(s);
        const nameIn = $('[data-pdf-name]'); nameIn.value = st.name;
        const snapshot = () => JSON.stringify({pages: st.pages, form: st.form});
        const dirty = () => { st.dirty = true; };
        const record = () => { hist.push(snapshot()); if (hist.length > 80) hist.shift(); redo.length = 0; dirty(); updUndo(); };
        const updUndo = () => { $('[data-pdf-undo]').disabled = !hist.length; $('[data-pdf-redo]').disabled = !redo.length; };
        const restore = s => { const o = JSON.parse(s); st.pages = o.pages; st.form = o.form; st.sel = clamp(st.sel, 0, Math.max(0, st.pages.length - 1)); st.markSel = -1; drawThumbs(); drawPage(); };
        let uidN = 0; const uid = () => `p${Date.now().toString(36)}${(uidN++).toString(36)}`;

        /* les sources */
        async function addSource(m, {record: rec2 = true, at = null} = {}) {
            const kind = isPdfMedia(m) ? 'pdf' : 'image';
            const src = await loadSource({media_id: Number(m.id), kind, title: m.title || m.filename, filename: m.filename});
            st.sources.push(src); const si = st.sources.length - 1;
            const list = Array.from({length: src.count}, (_, p) => ({uid: uid(), s: si, p, rot: 0, split: false, marks: [], redact: []}));
            if (rec2) record();
            st.pages.splice(at == null ? st.pages.length : at, 0, ...list);
            if (!st.name) { st.name = String(src.title || 'PDF').replace(/\.pdf$/i, ''); nameIn.value = st.name; }
            await checkForm(); return si;
        }
        async function addFromComputer() {
            const f = await new Promise(ok => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,.pdf,image/jpeg,image/png,image/webp'; inp.addEventListener('change', () => ok(inp.files?.[0] || null)); inp.click(); });
            if (!f) return null;
            toast(i18n('« {name} » est rangé dans les Médias (rien ne se perd)…', {name: f.name}));
            const r = await ext.saveFileToMedia(f, {mode: 'new', name: f.name, title: f.name.replace(/\.[^.]+$/, ''), note: i18n('Éditeur de PDF')});
            return {id: r.media_id, filename: r.filename, title: r.title || f.name, media_type: /pdf$/i.test(f.name) ? 'pdf' : 'image'};
        }
        async function addMenu(anchor) {
            const go = async getter => { try { const m = await getter(); if (!m) return; const list = Array.isArray(m) ? m : [m]; for (const x of list) await addSource(x); drawThumbs(); drawPage(); } catch (e) { toast(e.message, 'error'); } };
            const pick = () => P().openMediaPicker?.({types: ['document', 'image'], multiple: true, eyebrow: 'ÉDITEUR DE PDF', title: i18n('Des PDF ou des images à ajouter'), okLabel: i18n('Ajouter')}).then(l => (l || []).filter(x => isPdfMedia(x) || /\.(jpe?g|png|webp|gif)$/i.test(x.filename || '')));
            UI().menuAt ? UI().menuAt(anchor, [{icon: '🗂', label: i18n('Depuis les médias de l’app…'), run: () => go(pick)}, {icon: '💻', label: i18n('Depuis l’ordinateur…'), run: () => go(addFromComputer)}], {title: i18n('Ajouter des pages')}) : go(pick);
        }

        /* 📝 le formulaire */
        const formFields = [];
        async function checkForm() {
            formFields.length = 0;
            try {
                const {L} = await loadLibs();
                for (let i = 0; i < st.sources.length; i++) {
                    const s = st.sources[i]; if (s.kind !== 'pdf') continue;
                    if (!s.formInfo) { try { const d = await L.PDFDocument.load(s.bytes, {ignoreEncryption: true, updateMetadata: false}); s.formInfo = d.getForm().getFields().map(f => ({name: f.getName(), type: f instanceof L.PDFTextField ? 'text' : f instanceof L.PDFCheckBox ? 'check' : (f instanceof L.PDFDropdown || f instanceof L.PDFRadioGroup || f instanceof L.PDFOptionList) ? 'choice' : 'other',
                        value: f instanceof L.PDFTextField ? (f.getText() || '') : f instanceof L.PDFCheckBox ? f.isChecked() : f.getSelected ? [].concat(f.getSelected() || [])[0] || '' : '', options: f.getOptions ? f.getOptions() : []})).filter(f => f.type !== 'other'); } catch (_) { s.formInfo = []; } }
                    s.formInfo.forEach(f => formFields.push({...f, s: i, title: s.title}));
                }
            } catch (_) {}
            const b = $('[data-pdf-form]'); b.hidden = !formFields.length; b.textContent = `📝 ${i18n('Formulaire')} (${formFields.length})`;
        }
        function openForm() {
            const val = f => (st.form[f.s] && f.name in st.form[f.s] ? st.form[f.s][f.name] : f.value);
            ext.openDialog({eyebrow: i18n('ÉDITEUR DE PDF'), title: `📝 ${i18n('Remplir le formulaire')}`, wide: true, submitLabel: i18n('Enregistrer ces valeurs'),
                body: `<p class="muted">${esc(i18n('Les valeurs sont écrites dans le PDF exporté (le formulaire y est aplati : il ne se modifie plus).'))}</p><div class="h-pdf-form">${formFields.map((f, k) => `<label class="h-pdf-ff"><span>${esc(f.name)}${st.sources.length > 1 ? ` <small class="muted">${esc(f.title)}</small>` : ''}</span>${
                    f.type === 'check' ? `<input type="checkbox" data-ff="${k}"${val(f) ? ' checked' : ''}>` : f.type === 'choice' ? `<select data-ff="${k}"><option value=""></option>${f.options.map(o => `<option${o === val(f) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input type="text" data-ff="${k}" value="${esc(val(f))}">`}</label>`).join('')}</div>`,
                onSubmit: fm => { record(); fm.querySelectorAll('[data-ff]').forEach(el => { const f = formFields[Number(el.dataset.ff)]; (st.form[f.s] = st.form[f.s] || {})[f.name] = el.type === 'checkbox' ? el.checked : el.value; }); toast(i18n('Valeurs du formulaire gardées : elles seront dans le PDF exporté.')); }});
        }

        /* les vignettes */
        const thumbCache = new Map();
        async function thumbOf(pg) {
            const key = `${pg.s}:${pg.p}:${pg.rot}`;
            if (!thumbCache.has(key)) thumbCache.set(key, (async () => { const src = st.sources[pg.s], info = await pageInfo(src, pg.p); return renderPage(src, pg.p, 150 / Math.max(info.w, info.h), pg.rot); })());
            return thumbCache.get(key);
        }
        function drawThumbs() {
            const ol = $('[data-pdf-thumbs]');
            ol.innerHTML = st.pages.map((pg, i) => `<li class="h-pdf-th${i === st.sel ? ' is-sel' : ''}${pg.split ? ' is-split' : ''}" draggable="true" data-pi="${i}" tabindex="0" aria-label="${esc(i18n('Page {n}', {n: i + 1}))}">
                <span class="h-pdf-thimg" data-thimg></span><span class="h-pdf-thn">${i + 1}${(pg.redact || []).length ? ' ⬛' : ''}${(pg.marks || []).length ? ' ✎' : ''}</span>
                <span class="h-pdf-thact"><button type="button" class="icon-button small" data-th-rot="-90" title="${esc(i18n('Tourner à gauche'))}" aria-label="${esc(i18n('Tourner à gauche'))}">↺</button><button type="button" class="icon-button small" data-th-rot="90" title="${esc(i18n('Tourner à droite'))}" aria-label="${esc(i18n('Tourner à droite'))}">↻</button><button type="button" class="icon-button small" data-th-split title="${esc(i18n('Découper après cette page'))}" aria-label="${esc(i18n('Découper après cette page'))}" aria-pressed="${pg.split}">✂</button><button type="button" class="icon-button small danger" data-th-del title="${esc(i18n('Supprimer la page'))}" aria-label="${esc(i18n('Supprimer la page'))}">🗑</button></span>
                ${pg.split && i < st.pages.length - 1 ? `<span class="h-pdf-cut">✂ ${esc(i18n('nouveau fichier après'))}</span>` : ''}</li>`).join('');
            ol.querySelectorAll('[data-pi]').forEach(li => { const pg = st.pages[Number(li.dataset.pi)]; thumbOf(pg).then(c => { const slot = li.querySelector('[data-thimg]'); if (!slot) return; const im = document.createElement('img'); im.alt = ''; im.src = c.toDataURL('image/jpeg', .7); slot.replaceChildren(im); }).catch(() => {}); });
            dlg.dataset.pages = String(st.pages.length);
        }
        const rotateMarks = (pg, by) => { /* les annotations restent attachées à la page de base : rien à faire, la page tourne d'un bloc */ pg.rot = (((pg.rot || 0) + by) % 360 + 360) % 360; };
        const delPage = i => {
            const before = snapshot(); const [gone] = st.pages.splice(i, 1); hist.push(before); redo.length = 0; dirty(); updUndo();
            st.sel = clamp(st.sel, 0, Math.max(0, st.pages.length - 1)); drawThumbs(); drawPage();
            A().undoToast ? A().undoToast(i18n('Page {n} supprimée', {n: i + 1}), {undo: async () => { st.pages.splice(i, 0, gone); hist.pop(); updUndo(); drawThumbs(); drawPage(); }}) : toast(i18n('Page supprimée.'));
        };
        const move = (from, to) => { if (to < 0 || to >= st.pages.length || from === to) return; record(); const [x] = st.pages.splice(from, 1); st.pages.splice(to, 0, x); st.sel = to; drawThumbs(); drawPage(); dlg.querySelector(`[data-pi="${to}"]`)?.focus(); };
        let dragFrom = -1;
        const ol = $('[data-pdf-thumbs]');
        ol.addEventListener('dragstart', e => { const li = e.target.closest('[data-pi]'); if (!li) return; dragFrom = Number(li.dataset.pi); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (_) {} li.classList.add('is-drag'); });
        ol.addEventListener('dragover', e => { if (dragFrom < 0) return; e.preventDefault(); const li = e.target.closest('[data-pi]'); ol.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); li?.classList.add('is-over'); });
        ol.addEventListener('drop', e => { if (dragFrom < 0) return; e.preventDefault(); const li = e.target.closest('[data-pi]'); const to = li ? Number(li.dataset.pi) : st.pages.length - 1; const f = dragFrom; dragFrom = -1; move(f, to); });
        ol.addEventListener('dragend', () => { dragFrom = -1; ol.querySelectorAll('.is-drag,.is-over').forEach(x => x.classList.remove('is-drag', 'is-over')); });
        ol.addEventListener('keydown', e => { const li = e.target.closest('[data-pi]'); if (!li) return; const i = Number(li.dataset.pi);
            if (e.altKey && ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); move(i, i + (/Left|Up/.test(e.key) ? -1 : 1)); }
            else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.sel = i; drawThumbs(); drawPage(); }
            else if (e.key === 'Delete') { e.preventDefault(); delPage(i); } });
        ol.addEventListener('click', e => {
            const li = e.target.closest('[data-pi]'); if (!li) return; const i = Number(li.dataset.pi), pg = st.pages[i], b = e.target.closest('button');
            if (b?.dataset.thRot) { record(); rotateMarks(pg, Number(b.dataset.thRot)); drawThumbs(); if (i === st.sel) drawPage(); return; }
            if (b?.hasAttribute('data-th-split')) { record(); pg.split = !pg.split; return drawThumbs(); }
            if (b?.hasAttribute('data-th-del')) return delPage(i);
            st.sel = i; st.markSel = -1; drawThumbs(); drawPage();
        });

        /* la barre d'outils (⚙ : montrer, cacher) */
        function drawTools() {
            const t = $('[data-pdf-tools]');
            t.innerHTML = `${TOOLS.filter(([k]) => !hidden.has(k)).map(([k, ic, l]) => `<button type="button" class="button small secondary h-pdf-tool${st.tool === k ? ' is-active' : ''}" data-pdf-tool="${k}" aria-pressed="${st.tool === k}" title="${esc(i18n(l))}">${ic}<span>${esc(i18n(l))}</span></button>`).join('')}
                <label class="h-pdf-col" title="${esc(i18n('Couleur'))}"><span class="sr-only">${esc(i18n('Couleur'))}</span><input type="color" data-pdf-color value="${esc(st.color)}"></label>
                <label class="h-pdf-size">${esc(i18n('Taille'))}<input type="range" min="1" max="60" data-pdf-size value="${esc(st.size[st.tool] || 3)}"></label>
                <button type="button" class="icon-button small" data-pdf-delmark title="${esc(i18n('Retirer l’annotation choisie'))}" aria-label="${esc(i18n('Retirer l’annotation choisie'))}" ${st.markSel < 0 ? 'disabled' : ''}>🗑</button>
                <button type="button" class="icon-button small" data-pdf-bar title="${esc(i18n('Ranger la barre : montrer ou cacher des outils'))}" aria-label="${esc(i18n('Ranger la barre : montrer ou cacher des outils'))}">⚙</button>`;
        }
        function arrangeBar() {
            ext.openDialog({eyebrow: i18n('ÉDITEUR DE PDF'), title: `⚙️ ${i18n('Les outils de la barre')}`, submitLabel: i18n('Enregistrer'),
                body: `<p class="muted">${esc(i18n('Décoche les outils que tu ne veux pas voir.'))}</p><div class="h-pdf-form">${TOOLS.map(([k, ic, l]) => `<label class="checkbox-line"><input type="checkbox" data-bar="${k}"${hidden.has(k) ? '' : ' checked'}${k === 'select' ? ' disabled' : ''}> ${ic} ${esc(i18n(l))}</label>`).join('')}</div>`,
                onSubmit: f => { hidden.clear(); f.querySelectorAll('[data-bar]').forEach(c => { if (!c.checked && !c.disabled) hidden.add(c.dataset.bar); }); setPrefs({hidden: [...hidden]}); if (hidden.has(st.tool)) st.tool = 'select'; drawTools(); }});
        }

        /* la page affichée : toile (pdf.js) + calque SVG des annotations, le tout tourné d'un bloc */
        let view = null; // {W, H, rot, el}
        async function drawPage() {
            const stage = $('[data-pdf-stage]'), pg = st.pages[st.sel];
            $('[data-pdf-pagebar]').innerHTML = pg ? `<button type="button" class="icon-button small" data-pg-prev aria-label="${esc(i18n('Page précédente'))}" ${st.sel ? '' : 'disabled'}>◀</button><span>${esc(i18n('Page {n} sur {total}', {n: st.sel + 1, total: st.pages.length}))}</span><button type="button" class="icon-button small" data-pg-next aria-label="${esc(i18n('Page suivante'))}" ${st.sel < st.pages.length - 1 ? '' : 'disabled'}>▶</button>
                <span class="spacer"></span><small class="muted">${esc(st.sources[pg.s]?.title || '')}</small>` : '';
            if (!pg) { stage.innerHTML = `<div class="h-pdf-empty">${A().emptyState ? A().emptyState({icon: '📄', text: i18n('Aucune page'), hint: i18n('Ajoute un PDF ou une image.'), action: {label: `＋ ${i18n('Ajouter un PDF ou une image')}`, attrs: 'data-pdf-add2'}}) : esc(i18n('Aucune page'))}</div>`; view = null; return; }
            const src = st.sources[pg.s], info = await pageInfo(src, pg.p);
            const avail = Math.max(200, stage.clientWidth - 24), availH = Math.max(240, stage.clientHeight - 24), side = pg.rot % 180 !== 0;
            const k = Math.min(avail / (side ? info.h : info.w), availH / (side ? info.w : info.h), 2.2);
            const dpr = Math.min(2, window.devicePixelRatio || 1), c = await renderPage(src, pg.p, k * dpr, 0);
            if (st.pages[st.sel] !== pg) return; // on a changé de page entre-temps
            const W = c.width / dpr, H = c.height / dpr;
            c.style.width = `${W}px`; c.style.height = `${H}px`;
            stage.innerHTML = `<div class="h-pdf-box" style="width:${side ? H : W}px;height:${side ? W : H}px"><div class="h-pdf-page" data-pdf-page style="width:${W}px;height:${H}px;transform:translate(-50%,-50%) rotate(${pg.rot}deg)"></div></div>`;
            const box = stage.querySelector('[data-pdf-page]'); box.appendChild(c);
            box.insertAdjacentHTML('beforeend', `<svg class="h-pdf-svg" data-pdf-svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"></svg>`);
            view = {W, H, rot: pg.rot, el: box};
            drawOverlay();
        }
        function drawOverlay() {
            const pg = st.pages[st.sel]; if (!view || !pg) return;
            const svg = dlg.querySelector('[data-pdf-svg]'); if (!svg) return;
            svg.innerHTML = (pg.redact || []).map((z, i) => `<rect class="h-pdf-red" data-red="${i}" x="${z.x * view.W}" y="${z.y * view.H}" width="${z.w * view.W}" height="${z.h * view.H}"/>`).join('') + (pg.marks || []).map((m, i) => markSvg(m, view.W, view.H, i === st.markSel).replace(/^<(\w+) /, `<$1 data-mk="${i}" `)).join('')
                + (st.markSel >= 0 && pg.marks[st.markSel] && ['hl', 'rect', 'ellipse', 'img'].includes(pg.marks[st.markSel].t) ? (() => { const b = markBox(pg.marks[st.markSel], view.W); return `<rect class="h-pdf-handle" data-handle x="${(b.x + b.w) * view.W - 7}" y="${(b.y + b.h) * view.H - 7}" width="14" height="14"/>`; })() : '');
            const db = dlg.querySelector('[data-pdf-delmark]'); if (db) db.disabled = st.markSel < 0;
        }
        /** un point de l'écran → fractions de la page de base (la page affichée peut être tournée) */
        const toBase = e => {
            const r = view.el.getBoundingClientRect(), u = clamp((e.clientX - r.left) / r.width, 0, 1), v = clamp((e.clientY - r.top) / r.height, 0, 1);
            switch (view.rot) { case 90: return {x: v, y: 1 - u}; case 180: return {x: 1 - u, y: 1 - v}; case 270: return {x: 1 - v, y: u}; default: return {x: u, y: v}; }
        };
        const hitMark = (pg, p) => { for (let i = (pg.marks || []).length - 1; i >= 0; i--) { const b = markBox(pg.marks[i], view.W), pad = 0.012; if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return i; } return -1; };
        let drag = null;
        const stage = $('[data-pdf-stage]');
        stage.addEventListener('pointerdown', async e => {
            if (!view || e.button !== 0 || !e.target.closest('[data-pdf-page]')) return;
            const pg = st.pages[st.sel], p = toBase(e), t = st.tool;
            e.preventDefault();
            if (t === 'select') {
                if (e.target.closest('[data-handle]') && st.markSel >= 0) { record(); drag = {resize: true, m: pg.marks[st.markSel]}; return; }
                const red = e.target.closest('[data-red]'); if (red && !pg.marks.length) { /* les zones caviardées se retirent avec l'outil ⬛ */ }
                const i = hitMark(pg, p); st.markSel = i; drawTools(); drawOverlay();
                if (i >= 0) { record(); const m = pg.marks[i]; drag = {move: true, m, p0: p, orig: JSON.parse(JSON.stringify(m))}; }
                return;
            }
            if (t === 'text') {
                const txt = await askLines(i18n('Le texte à écrire sur la page')); if (!txt) return;
                record(); pg.marks.push({t: 'text', x: p.x, y: p.y, w: 0, h: 0, text: txt, color: st.color, size: st.size.text || 18}); st.markSel = pg.marks.length - 1; drawTools(); drawThumbs(); return drawOverlay();
            }
            if (t === 'sign') return signAt(p);
            if (t === 'redact') { const z = e.target.closest('[data-red]'); if (z) { record(); pg.redact.splice(Number(z.dataset.red), 1); drawThumbs(); return drawOverlay(); } }
            record();
            if (t === 'ink') { const m = {t: 'ink', x: 0, y: 0, w: 0, h: 0, pts: [[p.x, p.y]], color: st.color, size: st.size.ink || 3}; pg.marks.push(m); drag = {ink: m}; }
            else if (t === 'redact') { const z = {x: p.x, y: p.y, w: 0, h: 0}; pg.redact.push(z); drag = {z, p0: p}; }
            else { const m = {t, x: p.x, y: p.y, w: 0, h: 0, color: t === 'hl' && st.color === '#d0021b' ? '#ffd400' : st.color, size: st.size[t] || 3}; pg.marks.push(m); drag = {draw: m, p0: p}; }
            stage.setPointerCapture?.(e.pointerId);
        });
        stage.addEventListener('pointermove', e => {
            if (!drag || !view) return; const p = toBase(e);
            if (drag.ink) drag.ink.pts.push([Math.round(p.x * 10000) / 10000, Math.round(p.y * 10000) / 10000]);
            else if (drag.z) { drag.z.x = Math.min(drag.p0.x, p.x); drag.z.y = Math.min(drag.p0.y, p.y); drag.z.w = Math.abs(p.x - drag.p0.x); drag.z.h = Math.abs(p.y - drag.p0.y); }
            else if (drag.draw) { const m = drag.draw; if (['line', 'arrow'].includes(m.t)) { m.w = p.x - drag.p0.x; m.h = p.y - drag.p0.y; } else { m.x = Math.min(drag.p0.x, p.x); m.y = Math.min(drag.p0.y, p.y); m.w = Math.abs(p.x - drag.p0.x); m.h = Math.abs(p.y - drag.p0.y); } }
            else if (drag.move) { const dx = p.x - drag.p0.x, dy = p.y - drag.p0.y, o = drag.orig, m = drag.m; m.x = o.x + dx; m.y = o.y + dy; if (o.pts) m.pts = o.pts.map(q => [q[0] + dx, q[1] + dy]); drag.moved = true; }
            else if (drag.resize) { const m = drag.m, b = markBox(m, view.W); m.x = b.x; m.y = b.y; m.w = Math.max(0.01, p.x - b.x); m.h = m.t === 'img' && m.ratio ? m.w * view.W / m.ratio / view.H : Math.max(0.01, p.y - b.y); }
            drawOverlay();
        });
        const endDrag = () => {
            if (!drag) return; const pg = st.pages[st.sel];
            if (drag.draw && Math.abs(drag.draw.w) < 0.004 && Math.abs(drag.draw.h) < 0.004) { pg.marks.pop(); hist.pop(); updUndo(); }
            else if (drag.z && (drag.z.w < 0.004 || drag.z.h < 0.004)) { pg.redact.pop(); hist.pop(); updUndo(); }
            else if (drag.move && !drag.moved) { hist.pop(); updUndo(); }
            else if (drag.draw) st.markSel = pg.marks.length - 1;
            drag = null; drawTools(); drawOverlay(); drawThumbs();
        };
        stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
        stage.addEventListener('dblclick', async e => {
            if (!view) return; const pg = st.pages[st.sel], i = hitMark(pg, toBase(e)); if (i < 0 || pg.marks[i].t !== 'text') return;
            const txt = await askLines(i18n('Le texte à écrire sur la page'), pg.marks[i].text); if (txt == null) return; record(); pg.marks[i].text = txt; drawOverlay();
        });
        function askLines(title, value = '') {
            return new Promise(res => { let done = false; ext.openDialog({eyebrow: i18n('ÉDITEUR DE PDF'), title: `T ${title}`, submitLabel: i18n('Écrire'), body: `<textarea name="t" rows="4" class="h-pdf-ta" data-pdf-text>${esc(value)}</textarea>`,
                onOpen: dg => { dg.addEventListener('close', () => { if (!done) res(null); }); setTimeout(() => dg.querySelector('textarea')?.focus(), 30); },
                onSubmit: f => { done = true; res(f.querySelector('textarea').value.replace(/\s+$/, '')); }}); });
        }
        async function signAt(p) {
            let seals = []; try { seals = ((await api('vector_docs')).docs || []).filter(d => d.kind === 'seal'); } catch (_) {}
            const place = sig => { if (!sig) return; const pg = st.pages[st.sel]; record(); const w = 0.28, h = w * view.W / sig.ratio / view.H; pg.marks.push({t: 'img', x: clamp(p.x - w / 2, 0, 1 - w), y: clamp(p.y - h / 2, 0, 1 - h), w, h, ratio: sig.ratio, src: sig.src, name: sig.name || '', color: '#000000', size: 1}); st.markSel = pg.marks.length - 1; st.tool = 'select'; drawTools(); drawOverlay(); drawThumbs(); };
            const items = [{icon: '✍', label: i18n('Dessiner ma signature…'), run: async () => place(await drawSignature())}];
            if (seals.length) items.push('-', ...seals.slice(0, 30).map(d => ({icon: '🔤', label: d.name, run: async () => { try { place({...(await sealImage(d.id)), name: d.name}); } catch (e) { toast(e.message, 'error'); } }})));
            else items.push({icon: '🔤', label: i18n('Créer une signature dans « Signatures et sceaux »…'), run: () => ext.openSeals?.()});
            UI().menuAt ? UI().menuAt(dlg.querySelector('[data-pdf-tool="sign"]') || dlg, items, {title: i18n('Quelle signature ?')}) : items[0].run();
        }

        /* enregistrer le projet */
        const projectData = () => ({v: 1, sources: st.sources.map(s => ({media_id: s.media_id, kind: s.kind})), pages: st.pages.map(({s, p, rot, split, marks, redact}) => ({s, p, rot, split, marks, redact})), form: st.form, opts: {strip: st.strip}});
        const lu = A().versionLue(rec?.rev); // 🔁 le même projet PDF dans deux fenêtres
        async function saveProject() {
            if (!st.sources.length) return toast(i18n('Ajoute d’abord un PDF ou une image.'), 'error');
            st.name = nameIn.value.trim() || st.name || 'PDF';
            let thumb = ''; try { if (st.pages[0]) thumb = (await thumbOf(st.pages[0])).toDataURL('image/jpeg', .7); } catch (_) {}
            const mark = st.dirty = st.dirty && {}; // ce qui change pendant l'envoi remplace cette marque : il reste à enregistrer
            const r = await lu.save({id: () => st.id || 0, name: () => st.name, send: (i, n, more) => post('pdf_project_write', {op: 'save', id: i, name: n, project: projectData(), thumb, ...more}), adopt: (i, n) => { st.name = n; nameIn.value = n; }, reopen: () => { st.dirty = false; const keep = st.id; dlg.close(); openPdfEditor({id: keep, onClose}); }});
            if (!r) { st.dirty = st.dirty || mark; return; }
            st.id = (r.result || r).id; if (st.dirty === mark) { st.dirty = false; nameIn.value = st.name; }
            window.LCNDA_UI?.savedStatus ? toast(`💾 ${i18n('Projet « {name} » enregistré.', {name: st.name})}`, 'success') : toast(i18n('Projet enregistré.'), 'success');
        }

        /* exporter */
        function exportDialog() {
            if (!st.pages.length) return toast(i18n('Aucune page à exporter.'), 'error');
            const onePdf = st.sources.length === 1 && st.sources[0].kind === 'pdf' && st.sources[0].media_id, parts = 1 + st.pages.slice(0, -1).filter(p => p.split).length;
            const nRed = st.pages.filter(p => (p.redact || []).length).length;
            ext.openDialog({eyebrow: i18n('ÉDITEUR DE PDF'), title: `⤓ ${i18n('Exporter le PDF')}`, submitLabel: `⤓ ${i18n('Exporter')}`,
                body: `<div class="h-pdf-form"><label>${esc(i18n('Nom du fichier'))}<input type="text" name="fname" value="${esc(nameIn.value.trim() || st.name || 'PDF')}" maxlength="100"></label>
                    ${ext.outChoiceHtml ? ext.outChoiceHtml('pdf-out', {version: !!onePdf && parts === 1, value: onePdf && parts === 1 ? 'version' : 'copy'}) : ''}
                    <label class="checkbox-line"><input type="checkbox" name="strip"${st.strip ? ' checked' : ''}> ${esc(i18n('Retirer les informations cachées (auteur, logiciel, dates)'))}</label>
                    ${parts > 1 ? `<p class="muted">✂ ${esc(i18n('{n} fichiers (découpé)', {n: parts}))}</p>` : ''}
                    ${nRed ? `<p class="muted">⬛ ${esc(i18n('{n} page(s) caviardée(s) : refaites en image, rien ne reste sous les zones.', {n: nRed}))}</p>` : ''}
                    ${ext.convertEntry ? `<button type="button" class="link-button" data-pdf-convert>🔄 ${esc(i18n('Convertir, compresser… (plus léger, en images, en texte)'))}</button>` : ''}</div>`,
                onOpen: dg => dg.querySelector('[data-pdf-convert]')?.addEventListener('click', async () => { // 🔄 la fenêtre commune de conversion (app-convertir.js)
                    const fname = (dg.querySelector('[name=fname]').value.trim() || 'PDF').replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').replace(/\.pdf$/i, '').slice(0, 100);
                    try { const {parts: files} = await buildPdf({...st, name: fname}); dg.close(); await ext.convertEntry({name: `${fname}.pdf`, get: async () => new Blob([files[0].bytes], {type: 'application/pdf'})}).run(); } catch (e) { toast(e.message, 'error'); }
                }),
                onSubmit: async f => {
                    st.strip = f.querySelector('[name=strip]').checked;
                    const fname = (f.querySelector('[name=fname]').value.trim() || 'PDF').replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').replace(/\.pdf$/i, '').slice(0, 100);
                    const outV = f.querySelector('[name=pdf-out]:checked')?.value || 'download';
                    toast(i18n('Fabrication du PDF…'));
                    const {parts: files, notes} = await buildPdf({...st, name: fname});
                    notes.forEach(n => toast(n));
                    dlg.dataset.exported = String(files.length);
                    dlg._lastExport = files;
                    if (outV === 'download') {
                        if (files.length === 1) ext.downloadBlob(new Blob([files[0].bytes], {type: 'application/pdf'}), `${fname}.pdf`);
                        else { const z = await window.LCNDA_SHEET.makeZip(files.map((p, i) => ({name: `${fname} (${i + 1}).pdf`, data: p.bytes, store: true}))); ext.downloadBlob(z, `${fname}.zip`); }
                        return toast(`⤓ ${i18n('PDF exporté.')}`, 'success');
                    }
                    const saved = [];
                    for (let i = 0; i < files.length; i++) {
                        const nm = files.length > 1 ? `${fname} (${i + 1})` : fname;
                        saved.push(await ext.saveFileToMedia(new Blob([files[i].bytes], {type: 'application/pdf'}), {mediaId: outV === 'version' ? onePdf : 0, mode: outV === 'version' ? 'version' : 'new', name: `${nm}.pdf`, title: outV === 'version' ? '' : nm, note: i18n('Éditeur de PDF')}));
                    }
                    A().undoToast ? A().undoToast(`📄 ${outV === 'version' ? i18n('Nouvelle version du PDF (l’original est gardé)') : i18n('{n} PDF rangé(s) dans les médias', {n: saved.length})}`, {undo: async () => { for (const s of saved) await s.undo(); }}) : toast(i18n('PDF rangé dans les médias.'), 'success');
                    dlg.dataset.savedMedia = saved.map(s => s.media_id).join(',');
                }});
        }

        /* les boutons */
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            try {
                if (b.hasAttribute('data-pdf-close')) return close();
                if (b.hasAttribute('data-pdf-undo')) { const s = hist.pop(); if (s) { redo.push(snapshot()); restore(s); } return updUndo(); }
                if (b.hasAttribute('data-pdf-redo')) { const s = redo.pop(); if (s) { hist.push(snapshot()); restore(s); } return updUndo(); }
                if (b.hasAttribute('data-pdf-add') || b.hasAttribute('data-pdf-add2')) return addMenu(b);
                if (b.hasAttribute('data-pdf-form')) return openForm();
                if (b.hasAttribute('data-pdf-save')) return await saveProject();
                if (b.hasAttribute('data-pdf-export')) return exportDialog();
                if (b.hasAttribute('data-pdf-bar')) return arrangeBar();
                if (b.dataset.pdfTool) { st.tool = b.dataset.pdfTool; st.markSel = -1; drawTools(); drawOverlay(); dlg.dataset.tool = st.tool; return; }
                if (b.hasAttribute('data-pdf-delmark')) { const pg = st.pages[st.sel]; if (st.markSel >= 0) { record(); pg.marks.splice(st.markSel, 1); st.markSel = -1; drawTools(); drawOverlay(); drawThumbs(); } return; }
                if (b.hasAttribute('data-pg-prev')) { st.sel = Math.max(0, st.sel - 1); st.markSel = -1; drawThumbs(); return drawPage(); }
                if (b.hasAttribute('data-pg-next')) { st.sel = Math.min(st.pages.length - 1, st.sel + 1); st.markSel = -1; drawThumbs(); return drawPage(); }
                if (b.hasAttribute('data-pdf-send')) {
                    const pg = st.pages[st.sel]; if (!pg) return; const src = st.sources[pg.s], c = await renderPage(src, pg.p, 2, pg.rot);
                    if ((pg.redact || []).length || (pg.marks || []).length) { // la page telle qu'on la voit (caviardée, annotée)
                        const base = await renderPage(src, pg.p, 2, 0), g = base.getContext('2d'); g.fillStyle = '#000'; (pg.redact || []).forEach(z => g.fillRect(z.x * base.width, z.y * base.height, z.w * base.width + 1, z.h * base.height + 1)); await drawMarks(g, pg.marks || [], base.width, base.height);
                        const cg = c.getContext('2d'); cg.save(); cg.translate(c.width / 2, c.height / 2); cg.rotate(pg.rot * Math.PI / 180); cg.drawImage(base, -base.width / 2, -base.height / 2); cg.restore();
                    }
                    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
                    return ext.sendTo?.('image', {blob}, {anchor: b, title: `${nameIn.value.trim() || st.name} — ${i18n('page {n}', {n: st.sel + 1})}`, exclude: ['pdf']});
                }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        dlg.addEventListener('input', e => {
            if (e.target.matches('[data-pdf-color]')) { st.color = e.target.value; setPrefs({color: st.color}); const pg = st.pages[st.sel], m = pg?.marks?.[st.markSel]; if (m && m.t !== 'img') { m.color = st.color; drawOverlay(); dirty(); } }
            if (e.target.matches('[data-pdf-size]')) { const v = Number(e.target.value); st.size[st.tool] = v; setPrefs({size: st.size}); const pg = st.pages[st.sel], m = pg?.marks?.[st.markSel]; if (m && m.t !== 'img') { m.size = v; drawOverlay(); dirty(); } }
            if (e.target.matches('[data-pdf-name]')) dirty();
        });
        dlg.addEventListener('keydown', e => {
            if (e.target.matches('input, textarea, select')) return;
            if ((e.key === 'Delete' || e.key === 'Backspace') && st.markSel >= 0 && !e.target.closest('[data-pi]')) { e.preventDefault(); dlg.querySelector('[data-pdf-delmark]')?.click(); }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); dlg.querySelector(e.shiftKey ? '[data-pdf-redo]' : '[data-pdf-undo]').click(); }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); dlg.querySelector('[data-pdf-save]').click(); }
        });
        async function close() {
            if (st.dirty && st.sources.length && !await A().confirmBox(i18n('Les derniers changements ne sont pas enregistrés dans le projet.'), {title: i18n('Fermer sans enregistrer ?'), okLabel: i18n('Fermer sans enregistrer'), danger: false})) return;
            dlg.close();
        }
        dlg.addEventListener('cancel', e => { e.preventDefault(); if (document.querySelector('dialog[open]:not(.h-pdf)')) return; close(); });
        dlg.addEventListener('close', () => { st.sources.forEach(s => s.doc?.destroy?.()); dlg.remove(); onClose?.(); });
        let resizeT = 0; const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (dlg.isConnected) drawPage(); }, 150); }; window.addEventListener('resize', onResize); dlg.addEventListener('close', () => window.removeEventListener('resize', onResize));
        dlg._pdf = {st, buildPdf: () => buildPdf({...st, name: nameIn.value.trim() || st.name}), save: saveProject, draw: () => { drawThumbs(); drawPage(); }, record, add: async m => { await addSource(m); drawThumbs(); await drawPage(); }}; // pour les essais (tests/test-outils-pdf.js)

        drawTools();
        try {
            await loadLibs();
            if (rec) {
                const p = rec.project || {}, med = rec.media || {};
                for (const s of p.sources || []) { const m = med[String(s.media_id)]; if (!m || !m.exists) throw new Error(i18n('Un fichier du projet n’est plus dans les médias.')); st.sources.push(await loadSource({media_id: m.id, kind: s.kind, title: m.title || m.filename, filename: m.filename})); }
                st.pages = (p.pages || []).filter(pg => st.sources[pg.s] && pg.p < st.sources[pg.s].count).map(pg => ({uid: uid(), s: pg.s, p: pg.p, rot: pg.rot || 0, split: !!pg.split, marks: pg.marks || [], redact: pg.redact || []}));
                st.form = p.form && typeof p.form === 'object' ? {...p.form} : {}; // PHP rend {"0": …} en liste : [ … ] → {0: …}
                st.strip = p.opts?.strip !== false;
                await checkForm();
            } else {
                const list = medias || (media ? [media] : null);
                if (list) for (const m of list) await addSource(m, {record: false});
                else {
                    const m = await new Promise(res => { let chosen = false; const items = [{icon: '🗂', label: i18n('Un PDF des médias de l’app…'), run: async () => { chosen = true; res(await P().openMediaPicker?.({types: ['document'], eyebrow: 'ÉDITEUR DE PDF', title: i18n('Le PDF à ouvrir'), okLabel: i18n('Ouvrir')})); }}, {icon: '💻', label: i18n('Un PDF de l’ordinateur…'), run: async () => { chosen = true; try { res(await addFromComputer()); } catch (e) { toast(e.message, 'error'); res(null); } }}];
                        UI().menuAt ? UI().menuAt(dlg.querySelector('[data-pdf-add]'), items, {title: i18n('Ouvrir un PDF'), onClose: () => setTimeout(() => { if (!chosen) res(null); }, 300)}) : items[0].run(); });
                    if (m) await addSource(m, {record: false});
                }
                st.dirty = false;
            }
        } catch (e) { toast(e.message || String(e), 'error'); }
        drawThumbs(); await drawPage();
        dlg.dataset.ready = '1';
        return dlg;
    }
    ext.openPdfEditor = openPdfEditor;

    /* ═════ Listes → 🛠️ Outils de modification : l'onglet « 📄 Éditeur de PDF » ═════ */
    ext.editToolsExtra = ext.editToolsExtra || [];
    if (!ext.editToolsExtra.some(t => t.key === 'pdf')) ext.editToolsExtra.push({key: 'pdf', icon: '📄', label: 'Éditeur de PDF', what: 'PDF',
        load: async () => ((await api('pdf_projects')).projects || []).map(p => ({id: p.id, name: p.name, date: p.updated_at, thumb: p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : '<span class="h-et-ico">📄</span>',
            info: [A().plural ? A().plural(p.pages, 'page') : `${p.pages} pages`, p.sources > 1 ? A().plural?.(p.sources, 'fichier') : (p.media_title || '')].filter(Boolean).join(' · ')})),
        open: (id, again) => openPdfEditor({id, onClose: again}),
        create: again => openPdfEditor({onClose: again}),
        rename: (id, name) => post('pdf_project_write', {op: 'rename', id, name}),
        remove: async id => { const r = await post('pdf_project_write', {op: 'delete', id}), tok = (r?.result || r)?.undo; return tok ? {undo: async () => { const x = await post('restore_project', {undo: tok}); return x?.result || x; }} : null; }, undo: true,
        createLabel: '＋ Ouvrir un PDF',
        get extra() { return `<button type="button" class="button secondary" data-et-x="redact" title="${esc(i18n('Cacher pour de bon une partie d’une image avant de la partager'))}">⬛ ${esc(i18n('Caviarder une image'))}</button><button type="button" class="button secondary" data-et-x="meta" title="${esc(i18n('Date, lieu, personnes, légende et droits écrits dans le fichier photo'))}">🏷 ${esc(i18n('Écrire les infos dans une photo'))}</button>`; },
        onExtra: async (k, again) => {
            if (k === 'redact') return ext.openRedact?.();
            if (k === 'meta') { const m = await P().openMediaPicker?.({types: ['image'], eyebrow: 'MÉDIA', title: i18n('La photo où écrire les informations'), okLabel: i18n('Suivant')}); if (m) ext.writeMediaMeta?.(Number(m.id), {onDone: again}); }
        }});

    const ensureCss = () => { if (document.getElementById('h-pdf-css')) return; const st = document.createElement('style'); st.id = 'h-pdf-css'; st.textContent = `
dialog.h-pdf{width:min(1400px,98vw);height:min(940px,96vh);max-width:98vw;padding:0;display:none;flex-direction:column;overflow:hidden}
dialog.h-pdf[open]{display:flex}
dialog.h-pdf.is-full{width:100vw;height:100vh;max-width:100vw;max-height:100vh}
.h-pdf-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:12px;border-bottom:2px solid var(--line, #111)}
.h-pdf-head .spacer{flex:1}
.h-pdf-ico{font-size:22px}
.h-pdf-name{min-width:0;flex:1 1 160px;max-width:340px;font-weight:600}
.h-pdf-body{flex:1;display:grid;grid-template-columns:200px minmax(0,1fr);min-height:0}
.h-pdf-side{border-right:2px solid var(--line, #111);overflow:auto;padding:8px}
.h-pdf-thumbs{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.h-pdf-th{position:relative;display:grid;justify-items:center;gap:4px;padding:6px;border:1px solid var(--line, #111);background:var(--surface, #fff);cursor:grab}
.h-pdf-th.is-sel{box-shadow:4px 4px 0 var(--accent, #1f4fd1);outline:2px solid var(--accent, #1f4fd1)}
.h-pdf-th.is-over{outline:3px dashed var(--accent, #1f4fd1)}
.h-pdf-th.is-drag{opacity:.4}
.h-pdf-thimg{display:grid;place-items:center;min-height:90px}
.h-pdf-thimg img{max-width:150px;max-height:150px;border:1px solid #999;background:#fff}
.h-pdf-thn{font-size:.85em;font-weight:600}
.h-pdf-thact{display:flex;gap:2px;flex-wrap:wrap;justify-content:center}
.h-pdf-th.is-split{border-bottom:4px dashed var(--accent, #1f4fd1)}
.h-pdf-cut{font-size:.75em;color:var(--accent, #1f4fd1)}
.h-pdf-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.h-pdf-tools{display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line, #111)}
.h-pdf-tool.is-active{outline:2px solid var(--accent, #1f4fd1);outline-offset:1px;background:var(--accent-soft, #e6ecff)}
.h-pdf-tool span{margin-left:4px}
.h-pdf-col input{width:34px;height:30px;padding:0;border:1px solid var(--line, #111)}
.h-pdf-size{display:inline-flex;align-items:center;gap:4px}.h-pdf-size input{width:90px}
.h-pdf-stage{flex:1;min-height:0;overflow:auto;display:grid;place-items:center;padding:12px;background:var(--surface-2, #eceff3)}
.h-pdf-box{position:relative}
.h-pdf-page{position:absolute;left:50%;top:50%;box-shadow:4px 4px 0 var(--accent, #1f4fd1);background:#fff;touch-action:none;cursor:crosshair}
.h-pdf-page canvas{display:block}
.h-pdf-svg{position:absolute;inset:0;overflow:visible}
.h-pdf-mk.is-sel{filter:drop-shadow(0 0 2px #1f4fd1) drop-shadow(0 0 2px #1f4fd1)}
.h-pdf-red{fill:#000;stroke:#d0021b;stroke-width:1.5;stroke-dasharray:4 3}
.h-pdf-handle{fill:#fff;stroke:#1f4fd1;stroke-width:2;cursor:nwse-resize}
.h-pdf-pagebar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-top:1px solid var(--line, #111);min-width:0}
.h-pdf-pagebar small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.h-pdf-empty{padding:24px}
.h-pdf-form{display:grid;gap:12px}
.h-pdf-form label:not(.checkbox-line){display:grid;gap:4px}
.h-pdf-ff input[type=text],.h-pdf-ff select,.h-pdf-ta{width:100%;box-sizing:border-box}
.h-pdf-sigpad{width:100%;height:auto;border:2px solid var(--line, #111);background:#fff;touch-action:none;cursor:crosshair}
.h-pdf-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
@media (max-width:760px){
 .h-pdf-body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
 .h-pdf-side{border-right:0;border-bottom:2px solid var(--line, #111);max-height:150px}
 .h-pdf-thumbs{display:flex;overflow-x:auto}
 .h-pdf-th{flex:0 0 auto}
 .h-pdf-thimg{min-height:60px}.h-pdf-thimg img{max-width:70px;max-height:70px}
 .h-pdf-tool span{display:none}
 .h-pdf-name{max-width:none}
}
`; document.head.appendChild(st); };
})();
