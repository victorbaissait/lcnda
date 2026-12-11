/* LCNDA — ⤓ Télécharger et 📋 Copier : UN menu commun, beaucoup de formats (Trésors, plan « Envoyer / exporter », partie C).
 *
 *   ext.downloadMenu(anchorEl, getPayload, {title, kind, exclude: [formats], copy: true})   — le petit menu « 📋 Copier · ⤓ Télécharger »
 *   ext.downloadAs(payload, format, {filename})  → Promise<Blob|null>  — un format sans menu (le fichier est téléchargé)
 *   ext.downloadFormats(payload)                 → [{id, icon, label, hint, group}]  — ce que ce contenu sait devenir
 *   ext.copyPayload(payload)                     — 📋 dans le presse-papiers (image, texte mis en forme, tableau, liste)
 *
 * payload = {kind, name, …} — kind : 'image' | 'svg' | 'text' | 'rows' | 'places' | 'dates' | 'people' | 'audio' | 'slides'
 *   image  : {canvas} ou {blob} ou {src} (adresse, data:) ou {media: {filename}} ou {el} (un <canvas>, <img> ou <svg> de la page)
 *   svg    : {svg: '<svg…>'}                       (aussi tous les formats d'image)
 *   text   : {html} ou {md} ou {text}             (aussi PowerPoint / Impress : une diapositive par titre)
 *   rows   : {rows: [[titres], [ligne]…]}
 *   places : {places: [{name, lat, lon, desc}]}   (aussi en tableau)
 *   dates  : {dates: [{date: 'AAAA-MM-JJ' | {y, m, d}, title, desc, yearly}]}   (aussi en tableau)
 *   people : {people: [{id, name, by, dy, living, priv}]} ou {ids}   (GEDCOM : le serveur retire les vivants et les fiches confidentielles)
 *   audio  : {blob} ou {buffer: AudioBuffer} ou {media} ou {src}
 *   slides : {slides: [{title, lines: [texte], image: src}]} ou {html}
 * Un contenu peut tout porter à la fois (un texte avec ses lignes, des lieux avec leur tableau) : le menu propose tout ce qui va.
 * 🔒 Personnes vivantes et fiches confidentielles : retirées des listes de personnes ici (living / priv, ou vivant probable : né il y a
 * moins de 100 ans sans décès) ; le GEDCOM passe par l'export du serveur « pour partager, vivants retirés » (share=1, living=drop).
 * Les écrivains viennent de l'app (rien de neuf à charger) : LCNDA_TEXT (Word, LibreOffice, RTF, texte), LCNDA_SHEET (Excel, Calc, ZIP),
 * LCNDA_FICHE_EXPORTS (Markdown, ePub, CSV), ext.rtTiff (TIFF), ext.animExport.gif (GIF), ext.vectorInternals.makePdf (PDF d'une image),
 * ext.keynoteInternals.buildPptx (PowerPoint), ext.carteLibreSig (GPX, KML, GeoJSON), LCNDA_APP.ics (agenda), ext.audioEngine (WAV, OGG, MP3),
 * UI.openPrintDialog (PDF d'un texte). Seul écrit ici : l'OpenDocument Présentation (.odp), qui n'existait pas.
 * Essai : tests/test-tresors-t4.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const FE = () => window.LCNDA_FICHE_EXPORTS || {};
    const SH = () => window.LCNDA_SHEET || null;
    const TX = () => window.LCNDA_TEXT || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const xe = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const arr = v => (Array.isArray(v) ? v : []);
    const num = v => (v === '' || v == null ? NaN : Number(String(v).replace(',', '.')));

    /* ═════════ le contenu ═════════ */
    const nameOf = p => String(p?.name || p?.title || T('Export')).slice(0, 160);
    const fileName = (p, extn) => { const b = A().safeExportFilename ? A().safeExportFilename(nameOf(p), 'export') : nameOf(p).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'export'; return `${b}.${extn}`; };
    /** vivant (ou vivant probable) ou fiche confidentielle : ne part jamais */
    const hiddenPerson = x => !!(x && (x.living || x.priv || x.private || x.confidential || x.is_private || (!x.dy && !x.death && Number(x.by) > new Date().getFullYear() - 100)));
    const peopleOf = p => (arr(p.people).length ? arr(p.people) : arr(p.ids).map(id => ({id}))).filter(x => x && !hiddenPerson(x));
    const placeOf = x => { const lat = num(x?.lat ?? x?.latitude), lon = num(x?.lon ?? x?.lng ?? x?.longitude); return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0) ? {name: String(x.name || x.title || x.label || ''), desc: String(x.desc || x.description || ''), lat, lon} : null; };
    const placesOf = p => arr(p.places).map(placeOf).filter(Boolean);
    const ymd = d => { if (!d) return null; if (typeof d === 'object' && d.y) return {y: Number(d.y), m: Number(d.m) || 0, d: Number(d.d) || 0};
        const s = String(d).trim(); let m = /^(\d{3,4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return {y: +m[1], m: +m[2], d: +m[3]};
        m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})$/.exec(s); if (m) return {y: +m[3], m: +m[2], d: +m[1]}; m = /^(\d{3,4})$/.exec(s); return m ? {y: +m[1], m: 0, d: 0} : null; };
    const dateText = o => (o ? (o.d && o.m ? `${String(o.d).padStart(2, '0')}/${String(o.m).padStart(2, '0')}/${o.y}` : String(o.y)) : '');
    const datesOf = p => arr(p.dates).map(x => ({o: ymd(x.date ?? x.when ?? x.day), title: String(x.title || x.summary || x.label || ''), desc: String(x.desc || x.description || ''), yearly: x.yearly ?? p.yearly ?? false})).filter(x => x.o);
    const htmlOf = p => (p.html ? String(p.html) : p.text != null ? String(p.text).split(/\n{2,}/).map(par => `<p>${esc(par).replace(/\n/g, '<br>')}</p>`).join('') : p.md ? `<pre>${esc(p.md)}</pre>` : '');
    const textOf = html => { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '$&\n').replace(/<br\s*\/?>/gi, '\n'); return (d.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };
    const mdOf = p => (p.md ? String(p.md) : p.html && FE().htmlToMd ? FE().htmlToMd(p.html) : p.text != null ? String(p.text) : textOf(p.html));
    /** un tableau pour tout ce qui en est un (lieux, dates, personnes) */
    function rowsOf(p) {
        if (arr(p.rows).length) return p.rows.map(r => arr(r).map(v => (v == null ? '' : typeof v === 'number' ? v : String(v))));
        const pl = placesOf(p); if (pl.length) return [[T('Lieu'), T('Latitude'), T('Longitude'), T('Précisions')], ...pl.map(x => [x.name, x.lat, x.lon, x.desc])];
        const ds = datesOf(p); if (ds.length) return [[T('Date'), T('Quoi'), T('Précisions')], ...ds.map(x => [dateText(x.o), x.title, x.desc])];
        const pp = peopleOf(p).filter(x => x.name); if (pp.length) return [[T('Nom'), T('Naissance'), T('Décès')], ...pp.map(x => [x.name, x.by || x.birth || '', x.dy || x.death || ''])];
        return [];
    }
    const isAudio = p => p.kind === 'audio';
    const hasImage = p => !isAudio(p) && !!(p.canvas || p.svg || p.el || (p.blob && /^image\//.test(p.blob.type || '')) || (p.src && !/^data:(audio|video)/.test(p.src)) || (p.media?.filename && /\.(png|jpe?g|webp|gif|svg|bmp|tiff?|avif)$/i.test(p.media.filename)));
    const caps = p => ({image: hasImage(p), svg: !!p.svg || (p.el instanceof SVGElement), text: !!(p.html || p.md || p.text), rows: rowsOf(p).length > 1 || (p.kind === 'rows' && rowsOf(p).length > 0),
        places: placesOf(p).length > 0, dates: datesOf(p).some(x => x.o.m && x.o.d), people: peopleOf(p).some(x => Number(x.id)), audio: isAudio(p) && !!(p.blob || p.buffer || p.media || p.src), slides: p.kind === 'slides' || !!arr(p.slides).length});

    /* ═════════ une image : un canvas, d'où qu'elle vienne ═════════ */
    const loadImg = src => new Promise((ok, ko) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => ko(new Error(T('Image impossible à lire.'))); im.src = src; });
    const svgText = el => { const c = el.cloneNode(true); if (!c.getAttribute('xmlns')) c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const b = el.getBoundingClientRect?.(); if (b && !c.getAttribute('width')) { c.setAttribute('width', Math.round(b.width) || 800); c.setAttribute('height', Math.round(b.height) || 600); } return new XMLSerializer().serializeToString(c); };
    async function svgCanvas(svg, width = 2000) {
        const im = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
        const w0 = im.naturalWidth || 800, h0 = im.naturalHeight || 600, k = Math.min(4, width / w0), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c;
    }
    async function canvasOf(p) {
        if (p._canvas) return p._canvas;
        let c = null;
        if (p.canvas) c = p.canvas;
        else if (p.svg) c = await svgCanvas(String(p.svg), p.width || 2000);
        else if (p.el instanceof HTMLCanvasElement) c = p.el;
        else if (p.el instanceof SVGElement) c = await svgCanvas(svgText(p.el), p.width || 2000);
        else {
            let blob = p.blob && /^image\//.test(p.blob.type || '') ? p.blob : null;
            const src = blob ? '' : p.el instanceof HTMLImageElement ? p.el.currentSrc || p.el.src : p.src || (p.media?.filename ? `media/${encodeURIComponent(p.media.filename)}` : '');
            if (!blob && src) { const r = await fetch(src); if (!r.ok) throw new Error(T('Image introuvable.')); blob = await r.blob(); }
            if (!blob) throw new Error(T('Rien à exporter.'));
            const bm = await createImageBitmap(blob); c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); bm.close?.();
        }
        p._canvas = c; return c;
    }
    const blobOf = (c, type, q) => new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error(T('Image trop grande pour ce navigateur.')))), type, q));
    const flat = c => { const w = document.createElement('canvas'); w.width = c.width; w.height = c.height; const g = w.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height); g.drawImage(c, 0, 0); return w; };
    const shrink = (c, max) => { const k = Math.min(1, max / Math.max(c.width, c.height)); if (k >= 1) return c; const w = document.createElement('canvas'); w.width = Math.max(1, Math.round(c.width * k)); w.height = Math.max(1, Math.round(c.height * k)); w.getContext('2d').drawImage(c, 0, 0, w.width, w.height); return w; };
    const dataUrl = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });

    /* ═════════ 🎞️ OpenDocument Présentation (.odp) : le seul écrivain neuf (aucun dans l'app) ═════════ */
    async function slidesOf(p) {
        const out = [];
        if (arr(p.slides).length) { for (const s of p.slides.slice(0, 200)) out.push({title: String(s.title || ''), lines: arr(s.lines).map(String).concat(s.text ? String(s.text).split('\n') : []).filter(x => x.trim()), image: s.image || ''}); return out; }
        if (hasImage(p) && !p.html && !p.md && !p.text) { const c = shrink(flat(await canvasOf(p)), 1600); out.push({title: nameOf(p), lines: [], image: await dataUrl(await blobOf(c, 'image/jpeg', 0.88))}); return out; }
        if (rowsOf(p).length > 1 && !p.html && !p.md && !p.text) { const [h, ...body] = rowsOf(p); for (let i = 0; i < body.length; i += 10) out.push({title: i ? `${nameOf(p)} ${T('(suite)')}` : nameOf(p), lines: body.slice(i, i + 10).map(r => r.filter(v => String(v).trim()).join(' · ')), head: h.join(' · ')}); return out.slice(0, 200); }
        const doc = new DOMParser().parseFromString(htmlOf(p), 'text/html');
        let cur = null; const start = t => { cur = {title: t, lines: [], image: ''}; out.push(cur); };
        doc.body.querySelectorAll('h1, h2, h3, p, li, tr, blockquote, pre').forEach(el => {
            if (el.closest('li') && el.tagName !== 'LI') return;
            const t = el.tagName === 'TR' ? [...el.children].map(x => x.textContent.trim()).filter(Boolean).join(' · ') : el.textContent.replace(/\s+/g, ' ').trim(); if (!t) return;
            if (/^H[12]$/.test(el.tagName)) return start(t);
            if (!cur) start(nameOf(p)); if (cur.lines.length >= 9) start(`${cur.title.replace(/ \(.*\)$/, '')} ${T('(suite)')}`);
            cur.lines.push(t.slice(0, 400));
        });
        if (!out.length) start(nameOf(p));
        return out.slice(0, 200);
    }
    async function buildOdp(p) {
        const S = SH(); if (!S?.makeZip) throw new Error(T('Ce format n’est pas disponible ici.'));
        const slides = await slidesOf(p), files = [], pics = [];
        const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" office:version="1.2"';
        const W = 28, H = 15.75, cm = v => `${v.toFixed(2)}cm`, frame = (x, y, w, h, inner, st = 'gr1') => `<draw:frame draw:style-name="${st}" svg:x="${cm(x)}" svg:y="${cm(y)}" svg:width="${cm(w)}" svg:height="${cm(h)}">${inner}</draw:frame>`;
        const pages = [];
        for (const [i, s] of slides.entries()) {
            let img = '';
            if (s.image) { try { const b = await (await fetch(s.image)).blob(), bm = await createImageBitmap(b), extn = b.type === 'image/png' ? 'png' : 'jpg', path = `Pictures/image${pics.length + 1}.${extn}`;
                pics.push({path, data: new Uint8Array(await b.arrayBuffer()), type: b.type || 'image/jpeg'});
                const bw = s.lines.length ? W * 0.42 : W - 4, bh = H - 4.4, k = Math.min(bw / bm.width, bh / bm.height), w = bm.width * k, h = bm.height * k; bm.close?.();
                img = frame(s.lines.length ? W - 1.5 - w : (W - w) / 2, 3.4 + (bh - h) / 2, w, h, `<draw:image xlink:href="${path}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/>`);
            } catch (_) { img = ''; } }
            const tw = s.image && s.lines.length ? W * 0.5 : W - 3;
            const body = s.lines.length ? frame(1.5, 3.4, tw, H - 4.4, `<draw:text-box>${s.head ? `<text:p text:style-name="P3">${xe(s.head)}</text:p>` : ''}${s.lines.map(l => `<text:p text:style-name="P2">• ${xe(l)}</text:p>`).join('')}</draw:text-box>`) : '';
            pages.push(`<draw:page draw:name="${xe(T('Diapositive {n}', {n: i + 1}))}" draw:style-name="dp1" draw:master-page-name="Standard">${frame(1.5, 0.8, W - 3, 2.4, `<draw:text-box><text:p text:style-name="P1">${xe(s.title)}</text:p></draw:text-box>`)}${body}${img}</draw:page>`);
        }
        const content = `<?xml version="1.0" encoding="UTF-8"?>\n<office:document-content ${NS}><office:automatic-styles><style:style style:name="dp1" style:family="drawing-page"/>`
            + '<style:style style:name="gr1" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none" fo:min-height="1cm"/></style:style>'
            + '<style:style style:name="P1" style:family="paragraph"><style:text-properties fo:font-size="30pt" fo:font-weight="bold" fo:color="#1b1b1b"/></style:style>'
            + '<style:style style:name="P2" style:family="paragraph"><style:paragraph-properties fo:margin-bottom="0.2cm"/><style:text-properties fo:font-size="18pt" fo:color="#222222"/></style:style>'
            + '<style:style style:name="P3" style:family="paragraph"><style:text-properties fo:font-size="14pt" fo:font-style="italic" fo:color="#555555"/></style:style>'
            + `</office:automatic-styles><office:body><office:presentation>${pages.join('')}</office:presentation></office:body></office:document-content>`;
        const styles = `<?xml version="1.0" encoding="UTF-8"?>\n<office:document-styles ${NS}><office:automatic-styles><style:page-layout style:name="PM1"><style:page-layout-properties fo:margin-top="0cm" fo:margin-bottom="0cm" fo:margin-left="0cm" fo:margin-right="0cm" fo:page-width="${W}cm" fo:page-height="${H}cm" style:print-orientation="landscape"/></style:page-layout>`
            + '<style:style style:name="Mdp1" style:family="drawing-page"><style:drawing-page-properties draw:background-size="border" draw:fill="solid" draw:fill-color="#ffffff"/></style:style></office:automatic-styles>'
            + '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="PM1" draw:style-name="Mdp1"/></office:master-styles></office:document-styles>';
        const MIME = 'application/vnd.oasis.opendocument.presentation';
        const manifest = `<?xml version="1.0" encoding="UTF-8"?>\n<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${MIME}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>${pics.map(x => `<manifest:file-entry manifest:full-path="${x.path}" manifest:media-type="${x.type}"/>`).join('')}</manifest:manifest>`;
        const meta = `<?xml version="1.0" encoding="UTF-8"?>\n<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.2"><office:meta><meta:generator>LCNDA</meta:generator><dc:title>${xe(nameOf(p))}</dc:title></office:meta></office:document-meta>`;
        files.push({name: 'mimetype', data: MIME, store: true}, {name: 'content.xml', data: content}, {name: 'styles.xml', data: styles}, {name: 'meta.xml', data: meta}, {name: 'META-INF/manifest.xml', data: manifest}, ...pics.map(x => ({name: x.path, data: x.data, store: true})));
        return S.makeZip(files, MIME);
    }
    /** 🎞️ PowerPoint : l'écrivain de la Présentation (heritage-keynote.js), sur des diapositives tirées du contenu */
    async function buildPptx(p) {
        const K = ext.keynoteInternals; if (!K?.buildPptx || !K.newShowFrom || !K.slidesFromText) throw new Error(T('La présentation n’est pas chargée.'));
        const show = K.newShowFrom(), W = show.w, H = show.h, slides = await slidesOf(p);
        show.slides = [];
        slides.forEach(s => { const made = K.slidesFromText(`<h2>${esc(s.title)}</h2>${s.lines.length ? `<ul>${s.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}`, show) || [];
            const last = made[made.length - 1]; if (s.image && last) last.objs.push({id: 'i' + Math.random().toString(36).slice(2, 9), t: 'image', x: Math.round(s.lines.length ? W * 0.55 : W * 0.1), y: Math.round(H * 0.22), w: Math.round(s.lines.length ? W * 0.4 : W * 0.8), h: Math.round(H * 0.7), src: s.image, fit: 'contain', name: s.title});
            show.slides.push(...made); });
        if (!show.slides.length) throw new Error(T('Rien à exporter.'));
        return K.buildPptx(show, nameOf(p));
    }

    /* ═════════ les formats ═════════ */
    const save = (blob, filename) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return blob; };
    const txt = (s, type) => new Blob([s], {type});
    const pageOf = (title, body) => `<!doctype html>\n<html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>body{font-family:Georgia,serif;line-height:1.5;max-width:46em;margin:2em auto;padding:0 1em;color:#111}table{border-collapse:collapse}td,th{border:1px solid #888;padding:3px 6px;text-align:left}img{max-width:100%}</style></head><body>\n${body}\n</body></html>\n`;
    const tableHtml = rows => `<table>${rows.map((r, i) => `<tr>${r.map(v => (i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`)).join('')}</tr>`).join('')}</table>`;
    const mdTable = rows => { if (!rows.length) return ''; const n = Math.max(...rows.map(r => r.length)), cell = c => String(c ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' '), line = r => `| ${Array.from({length: n}, (_, i) => cell(r[i])).join(' | ')} |`;
        return [line(rows[0]), `| ${Array.from({length: n}, () => '---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n') + '\n'; };
    const csvOf = rows => (FE().toCsv ? FE().toCsv(rows) : '﻿' + rows.map(r => r.map(v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(';')).join('\r\n'));
    const safeCells = rows => rows.map(r => r.map(v => (typeof v === 'string' && /^\s*[=+\-@]/.test(v) ? "'" + v : v))); // une case « =… » reste du texte
    const book = (p, rows) => { const S = SH(), wb = S.newWorkbook(); wb.sheets[0].name = S.cleanSheetName ? S.cleanSheetName(nameOf(p).slice(0, 30), []) : 'Feuille 1'; wb.sheets[0].cells = S.rowsToCells(safeCells(rows)); return wb; };
    async function textFile(fn, p, type) { const X = TX(); if (!X?.[fn] || !X.fromMarkdown) throw new Error(T('Le traitement de texte n’est pas chargé : réessaie dans un instant.')); const r = X.fromMarkdown(mdOf(p)), out = await X[fn](r?.doc || r); return out instanceof Blob ? out : new Blob([out], {type}); }
    const layers = p => [{name: nameOf(p), fc: {type: 'FeatureCollection', features: placesOf(p).map(x => ({type: 'Feature', geometry: {type: 'Point', coordinates: [x.lon, x.lat]}, properties: {name: x.name, ...(x.desc ? {description: x.desc} : {})}}))}}];
    const uidOf = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return `lcnda-${h.toString(36)}@lcnda`; };
    async function audioBuffer(p) {
        const E = ext.audioEngine; if (!E?.decode) throw new Error(T('Le studio son n’est pas chargé.'));
        if (p.buffer) return p.buffer;
        const src = p.src || (p.media?.filename ? `media/${encodeURIComponent(p.media.filename)}` : '');
        const ab = p.blob ? await p.blob.arrayBuffer() : src ? await (await fetch(src)).arrayBuffer() : null; if (!ab) throw new Error(T('Rien à exporter.'));
        return E.decode(ab);
    }
    let opusOk = null; const opus = () => { if (opusOk === null) { opusOk = false; ext.audioEngine?.opusSupported?.().then(v => { opusOk = !!v; }).catch(() => {}); } return opusOk; };
    async function gedcom(p) {
        const ids = [...new Set(peopleOf(p).map(x => Number(x.id)).filter(Boolean))].slice(0, 3000); if (!ids.length) throw new Error(T('Aucune personne à exporter (les vivants et les fiches confidentielles ne partent jamais).'));
        const u = new URL('api.php', location.href);
        Object.entries({action: 'export_gedcom', branch_mode: 'ids', branch_ids: ids.join(','), share: '1', living: 'drop', include_media: '0', include_notes: '1', include_sources: '1', gedcom_version: '5.5.1'}).forEach(([k, v]) => u.searchParams.set(k, v));
        if (typeof window.LCNDA_GENEALOGY === 'string') u.searchParams.set('g', window.LCNDA_GENEALOGY);
        const r = await fetch(u, {credentials: 'same-origin'}), body = await r.text();
        if (!r.ok || !/^\s*(﻿)?0 HEAD/.test(body)) { let msg = ''; try { msg = JSON.parse(body).error; } catch (_) {} throw new Error(msg || T('L’export GEDCOM a échoué.')); }
        return txt(body, 'text/plain;charset=utf-8');
    }
    /** [id, icône, nom, précision, groupe, possible(caps, p), fabriquer(p) → Blob, extension] */
    const F = [
        ['png', '🖼', 'Image PNG', 'net, transparent', 'image', c => c.image, async p => blobOf(await canvasOf(p), 'image/png'), 'png'],
        ['jpg', '📷', 'Image JPG', 'léger, pour les photos', 'image', c => c.image, async p => blobOf(flat(await canvasOf(p)), 'image/jpeg', 0.92), 'jpg'],
        ['webp', '🌅', 'Image WebP', 'léger, pour le web', 'image', c => c.image, async p => { const b = await blobOf(await canvasOf(p), 'image/webp', 0.92); if (b.type !== 'image/webp') throw new Error(T('Ce navigateur ne sait pas faire du WebP : choisis PNG ou JPG.')); return b; }, 'webp'],
        ['tiff', '🗂', 'Image TIFF', 'sans perte, pour archiver', 'image', c => c.image && !!ext.rtTiff, async p => new Blob([ext.rtTiff(await canvasOf(p))], {type: 'image/tiff'}), 'tif'],
        ['gif', '🎞', 'Image GIF', '256 couleurs, partout', 'image', c => c.image && !!ext.animExport?.gif, async p => { const c = shrink(flat(await canvasOf(p)), 1600), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return new Blob([ext.animExport.gif({w: c.width, h: c.height, frames: [d], delay: 0, loop: false})], {type: 'image/gif'}); }, 'gif'],
        ['svg', '✒️', 'Dessin SVG', 'agrandissable sans perte', 'image', c => c.image, async p => { if (p.svg) return txt(String(p.svg), 'image/svg+xml'); if (p.el instanceof SVGElement) return txt(svgText(p.el), 'image/svg+xml');
            const c = await canvasOf(p), u = await dataUrl(await blobOf(c, 'image/png')); return txt(`<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${c.width}" height="${c.height}" viewBox="0 0 ${c.width} ${c.height}"><title>${xe(nameOf(p))}</title><image width="${c.width}" height="${c.height}" xlink:href="${u}"/></svg>\n`, 'image/svg+xml'); }, 'svg'],
        ['pdf-image', '📄', 'PDF', 'une page, l’image entière', 'image', c => c.image && !!ext.vectorInternals?.makePdf, async p => { const c = flat(await canvasOf(p)), j = new Uint8Array(await (await blobOf(c, 'image/jpeg', 0.92)).arrayBuffer()), k = (c.width > c.height ? 842 : 595) / c.width;
            return ext.vectorInternals.makePdf([{jpeg: j, w: c.width, h: c.height, pw: Math.round(c.width * k), ph: Math.round(c.height * k)}], nameOf(p)); }, 'pdf'],
        ['docx', '📄', 'Word (.docx)', 'Microsoft Word, LibreOffice', 'text', c => c.text && !!TX()?.toDocx, p => textFile('toDocx', p), 'docx'],
        ['odt', '📄', 'LibreOffice (.odt)', 'traitement de texte libre', 'text', c => c.text && !!TX()?.toOdt, p => textFile('toOdt', p), 'odt'],
        ['rtf', '📄', 'RTF', 'tous les traitements de texte', 'text', c => c.text && !!TX()?.toRtf, p => textFile('toRtf', p, 'application/rtf'), 'rtf'],
        ['pdf', '📄', 'PDF', 'aperçu d’impression, puis « Enregistrer en PDF »', 'text', c => (c.text || c.rows) && !!UI().openPrintDialog, null, ''],
        ['html', '🌐', 'Page web (.html)', 's’ouvre dans tout navigateur', 'text', c => c.text, async p => txt(pageOf(nameOf(p), htmlOf(p)), 'text/html;charset=utf-8'), 'html'],
        ['md', '📝', 'Markdown (.md)', 'texte avec ses titres', 'text', c => c.text, async p => txt(mdOf(p), 'text/markdown;charset=utf-8'), 'md'],
        ['txt', '🗒', 'Texte simple (.txt)', 'sans mise en forme', 'text', c => c.text, async p => txt(p.text != null && !p.html ? String(p.text) : textOf(htmlOf(p)), 'text/plain;charset=utf-8'), 'txt'],
        ['epub', '📱', 'Livre numérique (.epub)', 'liseuse, téléphone', 'text', c => c.text && !!FE().epubBook && !!SH()?.makeZip, async p => SH().makeZip(FE().epubBook(nameOf(p), FE().toXhtml(htmlOf(p))), 'application/epub+zip'), 'epub'],
        ['pptx', '🎞️', 'PowerPoint (.pptx)', 'une diapositive par titre', 'slides', c => (c.slides || c.text || (c.image && !c.rows)) && !!ext.keynoteInternals?.buildPptx, buildPptx, 'pptx'],
        ['odp', '🎞️', 'LibreOffice Impress (.odp)', 'présentation libre', 'slides', c => (c.slides || c.text || (c.image && !c.rows)) && !!SH()?.makeZip, buildOdp, 'odp'],
        ['csv', '📊', 'CSV', 'tableur, tous les logiciels', 'rows', c => c.rows, async p => txt(csvOf(rowsOf(p)), 'text/csv;charset=utf-8'), 'csv'],
        ['xlsx', '📊', 'Excel (.xlsx)', 'Microsoft Excel', 'rows', c => c.rows && !!SH()?.toXlsx, async p => SH().toXlsx(book(p, rowsOf(p))), 'xlsx'],
        ['ods', '📊', 'LibreOffice Calc (.ods)', 'tableur libre', 'rows', c => c.rows && !!SH()?.toOds, async p => SH().toOds(book(p, rowsOf(p))), 'ods'],
        ['json', '🧩', 'Données JSON', 'pour un programme', 'rows', c => c.rows, async p => { const [h, ...b] = rowsOf(p); return txt(JSON.stringify({format: 'lcnda-tableau', version: 1, title: nameOf(p), columns: h, rows: b.map(r => Object.fromEntries(h.map((k, i) => [String(k || `col${i + 1}`), r[i] ?? ''])))}, null, 2), 'application/json;charset=utf-8'); }, 'json'],
        ['html-table', '🌐', 'Tableau en page web (.html)', 's’ouvre dans tout navigateur', 'rows', c => c.rows, async p => txt(pageOf(nameOf(p), `<h1>${esc(nameOf(p))}</h1>${tableHtml(rowsOf(p))}`), 'text/html;charset=utf-8'), 'html'],
        ['md-table', '📝', 'Tableau en Markdown (.md)', 'texte, lisible partout', 'rows', c => c.rows, async p => txt(`# ${nameOf(p)}\n\n${mdTable(rowsOf(p))}`, 'text/markdown;charset=utf-8'), 'md'],
        ['gpx', '🧭', 'GPX', 'GPS, randonnée', 'places', c => c.places && !!ext.carteLibreSig?.toGPX, async p => txt(ext.carteLibreSig.toGPX(layers(p)), 'application/gpx+xml'), 'gpx'],
        ['kml', '🌍', 'KML', 'Google Earth, cartes en ligne', 'places', c => c.places && !!ext.carteLibreSig?.toKML, async p => txt(ext.carteLibreSig.toKML(layers(p), nameOf(p)), 'application/vnd.google-earth.kml+xml'), 'kml'],
        ['geojson', '🗺', 'GeoJSON', 'logiciels de cartes (QGIS…)', 'places', c => c.places && !!ext.carteLibreSig?.toGeoJSON, async p => txt(ext.carteLibreSig.toGeoJSON(layers(p)), 'application/geo+json'), 'geojson'],
        ['ics', '📅', 'Agenda (.ics)', 'téléphone, Outlook, Google Agenda', 'dates', c => c.dates && !!A().ics?.build, async p => { const list = datesOf(p).filter(x => x.o.m && x.o.d).map(x => ({uid: uidOf(`${x.title}|${x.o.y}-${x.o.m}-${x.o.d}`), date: x.o, summary: x.title || nameOf(p), description: x.desc, yearly: !!x.yearly, alarm: false}));
            if (!list.length) throw new Error(T('Aucune date avec un jour précis : rien à mettre dans un agenda.')); return txt(A().ics.build(list, {name: nameOf(p)}), 'text/calendar;charset=utf-8'); }, 'ics'],
        ['ged', '🌳', 'GEDCOM', 'autre logiciel de généalogie, sans les vivants', 'people', c => c.people && !kiosk(), gedcom, 'ged'],
        ['wav', '🎵', 'Son WAV', 'sans perte', 'audio', c => c.audio && !!ext.audioEngine?.encodeWav, async p => ext.audioEngine.encodeWav(await audioBuffer(p)), 'wav'],
        ['ogg', '🎵', 'Son OGG', 'léger, libre', 'audio', c => c.audio && !!ext.audioEngine?.encode && opus(), async p => ext.audioEngine.encode('ogg', await audioBuffer(p)), 'ogg'],
        ['mp3', '🎵', 'Son MP3', 'partout', 'audio', c => c.audio && !!ext.audioEngine?.encode, async p => ext.audioEngine.encode('mp3', await audioBuffer(p), {kbps: 192}), 'mp3'],
    ];
    const GROUP_ORDER = {image: ['image', 'slides'], svg: ['image', 'slides'], text: ['text', 'slides', 'rows'], rows: ['rows', 'text'], places: ['places', 'rows'], dates: ['dates', 'rows'], people: ['people', 'rows'], audio: ['audio'], slides: ['slides', 'text']};
    const ALIAS = {jpeg: 'jpg', tif: 'tiff', markdown: 'md', geo: 'geojson', gedcom: 'ged', excel: 'xlsx', calc: 'ods', word: 'docx', powerpoint: 'pptx', impress: 'odp'};
    const norm = p => (typeof p === 'string' ? {kind: 'text', text: p} : p instanceof HTMLElement || p instanceof SVGElement ? {kind: 'image', el: p} : {...(p || {})});

    /** ce que ce contenu sait devenir, dans l'ordre de sa sorte */
    function formats(p0, {exclude = []} = {}) {
        const p = norm(p0), c = caps(p), order = [...(GROUP_ORDER[p.kind] || []), 'image', 'text', 'slides', 'rows', 'places', 'dates', 'people', 'audio'];
        if (p.kind === 'audio') ['image', 'text', 'slides'].forEach(k => { c[k] = false; });
        if (p.kind === 'rows' || p.kind === 'places' || p.kind === 'dates' || p.kind === 'people') { c.slides = c.slides && !!p.html; }
        const list = F.filter(f => !exclude.includes(f[0]) && (() => { try { return !!f[5](c, p); } catch (_) { return false; } })());
        // un seul PDF : celui de l'image quand c'est une image, sinon celui du texte
        const hasImgPdf = list.some(f => f[0] === 'pdf-image') && (p.kind === 'image' || p.kind === 'svg' || !c.text);
        return [...new Set(order)].flatMap(g => list.filter(f => f[4] === g && !(f[0] === 'pdf' && hasImgPdf) && !(f[0] === 'pdf-image' && !hasImgPdf)))
            .map(f => ({id: f[0], icon: f[1], label: T(f[2]), hint: T(f[3]), group: f[4], ext: f[7]}));
    }

    /** ✨ depuis un trésor : « Ce qui part au partage » (ext.tresorShareClean, heritage-tresors-t1-reglages.js) ; ailleurs, rien ne change */
    function shared(p0) {
        const SC = ext.tresorShareClean; if (!SC || !p0 || typeof p0 !== 'object') return p0;
        try {
            let p = {...p0};
            if (typeof p.html === 'string') p = SC('text', p) || p;
            ['md', 'text', 'name', 'title'].forEach(k => { if (typeof p[k] === 'string') p[k] = SC('string', p[k]) ?? p[k]; });
            if (Array.isArray(p.rows)) p = SC('rows', p) || p;
            ['places', 'dates'].forEach(k => { if (Array.isArray(p[k])) p[k] = p[k].map(x => (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([a, v]) => [a, typeof v === 'string' && /^(name|title|desc)$/.test(a) ? SC('string', v) ?? v : v])) : x)); });
            if (Array.isArray(p.medias)) p = SC('images', p) || p;
            return p;
        } catch (_) { return p0; }
    }
    /** un format → le fichier (téléchargé) ; PDF d'un texte : l'aperçu d'impression de l'app */
    async function downloadAs(p0, format, {filename = '', quiet = false} = {}) {
        const p = norm(shared(p0)); let id = ALIAS[String(format).toLowerCase()] || String(format).toLowerCase();
        const avail = formats(p).map(f => f.id);
        if (id === 'pdf' && !avail.includes('pdf') && avail.includes('pdf-image')) id = 'pdf-image';
        if (id === 'html' && !avail.includes('html') && avail.includes('html-table')) id = 'html-table';
        if (id === 'md' && !avail.includes('md') && avail.includes('md-table')) id = 'md-table';
        const f = F.find(x => x[0] === id); if (!f || !avail.includes(id)) throw new Error(T('Ce format n’est pas disponible pour ce contenu.'));
        if (id === 'pdf') {
            const body = p.html || p.md || p.text != null ? htmlOf(p.md && !p.html ? {text: mdOf(p)} : p) : `<h1>${esc(nameOf(p))}</h1>${tableHtml(rowsOf(p))}`;
            await UI().openPrintDialog({title: nameOf(p), icon: '📄', key: 'export-t4', html: pageOf(nameOf(p), body), photos: false, pdf: true});
            return null;
        }
        const blob = await f[6](p);
        if (!blob) throw new Error(T('Rien à exporter.'));
        save(blob, filename || fileName(p, f[7]));
        if (!quiet) toast(T('⤓ Téléchargé : {f}', {f: `${T(f[2])}`}), 'success');
        return blob;
    }

    /** 📋 dans le presse-papiers : une image, un texte mis en forme, un tableau (Tab entre les cases), une liste */
    async function copyPayload(p0) {
        const p = norm(shared(p0)), c = caps(p), CB = navigator.clipboard;
        if (!CB) throw new Error(T('Le presse-papiers n’est pas disponible ici.'));
        const rich = async (html, plain) => { if (window.ClipboardItem && CB.write) { try { await CB.write([new ClipboardItem({'text/html': new Blob([html], {type: 'text/html'}), 'text/plain': new Blob([plain], {type: 'text/plain'})})]); return; } catch (_) {} } await CB.writeText(plain); };
        if (c.image && (p.kind === 'image' || p.kind === 'svg' || !c.text)) { if (!window.ClipboardItem || !CB.write) throw new Error(T('Ce navigateur ne sait pas copier une image : télécharge-la.')); await CB.write([new ClipboardItem({'image/png': blobOf(await canvasOf(p), 'image/png')})]); return toast(T('📋 Image copiée.'), 'success'); }
        if (c.text && p.kind !== 'rows') { await rich(htmlOf(p), p.text != null && !p.html ? String(p.text) : textOf(htmlOf(p))); return toast(T('📋 Texte copié.'), 'success'); }
        const rows = rowsOf(p);
        if (rows.length) { await rich(tableHtml(rows), rows.map(r => r.map(v => String(v ?? '').replace(/[\t\n]+/g, ' ')).join('\t')).join('\n')); return toast(T('📋 Tableau copié (à coller dans un tableur).'), 'success'); }
        throw new Error(T('Rien à copier.'));
    }

    /** le menu « 📋 Copier · ⤓ Télécharger » sous un bouton */
    async function downloadMenu(anchor, getPayload, opts = {}) {
        let cache = null;
        const payload = async () => { if (cache) return cache; const v = typeof getPayload === 'function' ? await getPayload() : getPayload; if (!v) throw new Error(T('Rien à exporter.')); cache = norm(v); return cache; };
        let probe;
        try { probe = opts.kind ? norm({kind: opts.kind, ...(opts.probe || {})}) : await payload(); } catch (e) { toast(e.message || String(e), 'error'); return null; }
        const list = formats(opts.kind && !cache ? {...probe, ...fake(opts.kind)} : probe, {exclude: opts.exclude || []});
        if (!list.length) { toast(T('Rien à télécharger ici.'), 'error'); return null; }
        const run = fn => async () => { try { await fn(await payload()); } catch (e) { toast(e.message || String(e), 'error'); } };
        const items = [];
        if (opts.copy !== false && opts.kind !== 'audio' && probe.kind !== 'audio') {
            const c = cache ? caps(cache) : caps({...probe, ...fake(opts.kind)}), img = c.image && (probe.kind === 'image' || probe.kind === 'svg' || !c.text);
            items.push({icon: '📋', label: img ? T('Copier l’image') : c.text && probe.kind !== 'rows' ? T('Copier le texte') : T('Copier le tableau'), help: T('à coller dans un autre logiciel'), run: run(copyPayload)}, '-');
        }
        let g = '';
        list.forEach(f => { if (g && f.group !== g) items.push('-'); g = f.group; items.push({icon: f.icon, label: `⤓ ${f.label}`, help: f.hint, run: run(p => downloadAs(p, f.id, {filename: opts.filename ? `${opts.filename}.${f.ext || 'txt'}` : ''}))}); });
        const U = UI();
        if (U.menuAt) return U.menuAt(anchor || document.body, items, {title: opts.title || T('⤓ Télécharger ou copier'), id: 'telecharger-' + (probe.kind || 'tout')});
        return run(p => downloadAs(p, list[0].id))();
    }
    /** pour montrer le menu sans fabriquer le contenu tout de suite (opts.kind) : ce qu'une sorte porte d'habitude */
    function fake(kind) {
        switch (kind) {
            case 'image': return {canvas: document.createElement('canvas')};
            case 'svg': return {svg: '<svg/>'};
            case 'text': return {html: '<p>x</p>'};
            case 'rows': return {rows: [['a'], ['b']]};
            case 'places': return {places: [{lat: 45, lon: 1}], rows: [['a'], ['b']]};
            case 'dates': return {dates: [{date: '2000-01-01'}], rows: [['a'], ['b']]};
            case 'people': return {ids: [1], rows: [['a'], ['b']]};
            case 'audio': return {blob: new Blob([])};
            case 'slides': return {slides: [{title: 'x'}]};
            default: return {};
        }
    }
    opus();
    ext.downloadMenu = downloadMenu;
    ext.downloadAs = downloadAs;
    ext.downloadFormats = formats;
    ext.copyPayload = copyPayload;
    ext.downloadInternals = {rowsOf, placesOf, datesOf, peopleOf, hiddenPerson, slidesOf, buildOdp, buildPptx, canvasOf, caps, F: () => F.map(f => f[0])}; // pour les essais
    /** un bouton tout fait « ⤓ Télécharger ▾ » pour une barre d'outil (le clic : ext.downloadMenu) */
    ext.downloadButtonHtml = (attrs = '') => `<button type="button" class="button small secondary" data-download-menu ${attrs}>⤓ ${esc(T('Télécharger'))} ▾</button>`;
})();
