/**
 * ✨ Trésors — les outils communs de chaque trésor ouvert (plan « Trésors : personnalisation », 19 et A) :
 *   dans le ⋯ de l'en-tête de CHAQUE trésor, posés par heritage-tresors.js (ext.tresorPageTools) :
 *   - « 📐 Améliorer dans l'atelier de mise en page » : le 📐 propre au trésor s'il en a un (T.actions({layout})), sinon
 *     l'image principale de la page (SVG, canvas, photo) dans une page à son format, ou, pour une page à imprimer, le titre,
 *     l'image et tout le texte en blocs de texte modifiables (ext.layoutKit.flow) ;
 *   - « 📤 Envoyer vers… » : ce que montre la page est reconnu tout seul (svg/canvas/img → image ou dessin SVG ; texte → text ;
 *     tableau → rows ; plusieurs photos → images ; son → audio ; vidéo → video), puis ext.sendTo (heritage-envoyer.js) ;
 *   - « ⤓ Télécharger… » : le menu commun de téléchargement (ext.downloadMenu, s'il est chargé ; sinon rien).
 *   + ext.tresorSvgTexts(src, w, h) : les textes simples d'un dessin SVG deviennent des blocs de texte modifiables (T.toLayout).
 * Les vivants et les fiches confidentielles ne partent jamais : leurs lignes sont retirées des textes et tableaux, leurs noms
 * effacés des dessins, et une image (canvas, photo) d'une page qui en montre un ne part pas. En consultation : seulement ⤓.
 * API : LCNDA_EXT.tresorPageTools(page, key), LCNDA_EXT.tresorContent(page) → [{kind, label, icon}], LCNDA_EXT.tresorPayload(page, kind),
 *       LCNDA_EXT.tresorSvgTexts(src, w, h).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const T = () => ext.tresors?.T;
    const RO = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A()?.toast?.(m, k);
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

    /* ═════════ Ce que montre la page ═════════ */
    const bodyOf = page => page?.querySelector('[data-tr-body]');
    const titleOf = page => clean(page?.querySelector('.page-header h2')?.textContent) || i18n('Trésor');
    const shown = el => !!el.getClientRects().length && !el.closest('[hidden], dialog, button, summary, .page-header, .ui-actmenu');
    const area = el => { const r = el.getBoundingClientRect(); return r.width * r.height; };
    const bigEnough = el => { const r = el.getBoundingClientRect(); return r.width >= 100 && r.height >= 70; };
    /** les images de la page : la plus grande (svg, canvas ou photo) et les photos */
    function visuals(body) {
        const all = [...body.querySelectorAll('svg, canvas, img')].filter(el => !(el.tagName.toLowerCase() === 'svg' && el.parentElement?.closest('svg')) && shown(el) && bigEnough(el));
        const main = all.slice().sort((a, b) => area(b) - area(a))[0] || null, imgs = all.filter(el => el.tagName === 'IMG' && (el.currentSrc || el.src));
        return {main, imgs};
    }
    const tableOf = body => [...body.querySelectorAll('table')].filter(t => shown(t) && t.rows.length >= 2).sort((a, b) => b.rows.length - a.rows.length)[0] || null;
    const mediaEl = (body, tag) => [...body.querySelectorAll(tag)].find(el => el.currentSrc || el.src || el.querySelector('source[src]')) || null;
    const SKIP_TEXT = 'button, input, select, textarea, option, datalist, nav, script, style, svg, canvas, audio, video, summary, [hidden], [aria-hidden="true"], .h-tr-noprint, .page-header, dialog, template';
    /** une copie de la page sans ce qui est caché, ni les boutons, ni les champs (une liste de 20 000 noms à choisir n'est pas recopiée) ; la page elle-même n'est pas touchée */
    function plainCopy(body) {
        let n = 0;
        const copy = (el, folded) => { const c = el.cloneNode(false);
            for (const k of el.childNodes) {
                if (k.nodeType !== 1) { if (k.nodeType === 3) c.appendChild(k.cloneNode()); continue; }
                if (k.matches(SKIP_TEXT)) continue;
                const inside = folded || (k.tagName === 'DETAILS' && !k.open); // (un bloc replié : son contenu compte)
                if (!inside && ++n <= 6000) { const cs = getComputedStyle(k); if (cs.display === 'none' || cs.visibility === 'hidden') continue; }
                c.appendChild(copy(k, inside));
            }
            return c; };
        return copy(body, false);
    }
    /** une page qui montre sa liste par morceaux la montre en entier avant que son texte parte */
    const whole = body => { body.querySelectorAll('[data-tr-suite]:not([hidden])').forEach(b => b.dispatchEvent(new Event('tr:suite'))); return body; };
    /** le texte de la page, en HTML simple (titres, paragraphes, listes, tableaux), sans les boutons ni les champs */
    function textHtml(body) {
        const c = plainCopy(body);
        const KEEP = new Set(['H1', 'H2', 'H3', 'H4', 'P', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'B', 'STRONG', 'I', 'EM', 'BR', 'BLOCKQUOTE']);
        const BLOCK = /^(DIV|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|FIGURE|FIGCAPTION|DETAILS|DL|DT|DD|LABEL|FIELDSET|LEGEND|FORM|H5|H6|MAIN)$/;
        const walk = node => [...node.children].forEach(el => {
            walk(el);
            if (KEEP.has(el.tagName)) { [...el.attributes].forEach(a => el.removeAttribute(a.name)); return; }
            if (BLOCK.test(el.tagName) && !el.querySelector('p, h1, h2, h3, h4, ul, ol, table, blockquote') && clean(el.textContent)) { const p = document.createElement('p'); p.append(...el.childNodes); el.replaceWith(p); return; }
            if (BLOCK.test(el.tagName)) { el.replaceWith(...el.childNodes); return; }
            el.replaceWith(...el.childNodes, ' ');
        });
        walk(c);
        // les morceaux de texte restés seuls (entre deux blocs) : un paragraphe chacun
        [...c.childNodes].forEach(nd => { if (nd.nodeType === 3 && clean(nd.textContent)) { const p = document.createElement('p'); p.textContent = clean(nd.textContent); nd.replaceWith(p); } else if (nd.nodeType === 3) nd.remove(); });
        c.querySelectorAll('p, li, td, th, h1, h2, h3, h4').forEach(x => { if (!clean(x.textContent) && !x.querySelector('br')) x.remove(); });
        return c.innerHTML.replace(/\s{2,}/g, ' ').trim();
    }
    const textLen = html => { const d = document.createElement('div'); d.innerHTML = html; return clean(d.textContent).length; };

    /** ce qu'on peut faire partir de cette page : [{kind, icon, label}] (la première : la plus parlante) */
    function content(page) {
        const body = bodyOf(page); if (!body) return [];
        const out = [], {main, imgs} = visuals(body), tag = main?.tagName.toLowerCase();
        if (tag === 'svg') out.push({kind: 'image', icon: '🖼', label: i18n('L’image (PNG)')}, {kind: 'svg', icon: '✒️', label: i18n('Le dessin (SVG)')});
        else if (main) out.push({kind: 'image', icon: '🖼', label: i18n('L’image')});
        if (imgs.length >= 2) out.push({kind: 'images', icon: '🖼', label: i18n('Les {n} images', {n: String(Math.min(imgs.length, 24))})});
        if (tableOf(body)) out.push({kind: 'rows', icon: '🧾', label: i18n('Le tableau')});
        if (mediaEl(body, 'audio')) out.push({kind: 'audio', icon: '🔊', label: i18n('Le son')});
        if (mediaEl(body, 'video')) out.push({kind: 'video', icon: '🎬', label: i18n('La vidéo')});
        const long = clean(plainCopy(body).textContent).length; if (long >= 200 || (long && textLen(textHtml(body)) >= 30)) out.push({kind: 'text', icon: '📝', label: i18n('Le texte')});
        return out;
    }

    /* ═════════ Les vivants et les fiches confidentielles ne partent pas ═════════ */
    async function hiddenNames() {
        let tr = null; try { tr = await T()?.tree(); } catch (_) { return null; }
        const hid = p => p.living || p.priv || p.sh, all = tr?.people || [];
        return window.LCNDA_NOMS_DATES.peopleScrubber(all.filter(hid), all.filter(p => !hid(p)));
    }
    const mentions = (text, names) => !!names && names.has(text);
    /** le texte visible de la page (sans les listes de choix, qui nomment tout le monde) */
    const pageText = body => { const c = body.cloneNode(true); c.querySelectorAll('select, option, datalist, script, style, template').forEach(x => x.remove()); return c.textContent || ''; };
    function scrubHtml(html, names) {
        const d = document.createElement('div'); d.innerHTML = html; let n = 0;
        d.querySelectorAll('tr, li, p, h1, h2, h3, h4, blockquote').forEach(x => { if (d.contains(x) && mentions(x.textContent, names)) { x.remove(); n++; } });
        return {html: d.innerHTML, n};
    }
    const scrubRows = (rows, names) => { const keep = [rows[0], ...rows.slice(1).filter(r => !mentions(r.join(' '), names))]; return {rows: keep, n: rows.length - keep.length}; };
    function scrubSvg(svgEl, names) { let n = 0; svgEl.querySelectorAll('text, tspan, title, desc').forEach(t => { if (!t.children.length && mentions(t.textContent, names)) { t.textContent = '•••'; n++; } }); return n; }
    const removedMsg = n => n && toast(i18n('{n} retiré(s) : personnes vivantes ou fiches confidentielles.', {n: String(n)}));
    const SECRET = () => i18n('Cette page montre une personne vivante ou une fiche confidentielle : l’image ne part pas.');

    /* ═════════ Les données à envoyer ═════════ */
    const STYLE_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'visibility', 'display'];
    const toDataUrl = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(''); fr.readAsDataURL(blob); });
    /** un SVG de la page → un fichier SVG autonome (styles recopiés, images incluses, taille fixée) */
    async function svgText(svgEl, names) {
        const c = svgEl.cloneNode(true), src = [svgEl, ...svgEl.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')];
        if (src.length <= 5000) src.forEach((el, i) => { const cs = getComputedStyle(el), st = STYLE_PROPS.map(p => { const v = cs.getPropertyValue(p); return v ? `${p}:${v}` : ''; }).filter(Boolean).join(';'); dst[i].setAttribute('style', `${st};${dst[i].getAttribute('style') || ''}`); });
        const r = svgEl.getBoundingClientRect(), vb = svgEl.viewBox?.baseVal;
        c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        c.setAttribute('width', String(Math.round(vb?.width || r.width))); c.setAttribute('height', String(Math.round(vb?.height || r.height)));
        for (const im of [...c.querySelectorAll('image')].slice(0, 30)) { const h = im.getAttribute('href') || im.getAttribute('xlink:href') || ''; if (!h || h.startsWith('data:')) continue; try { const u = await toDataUrl(await (await fetch(h, {credentials: 'same-origin'})).blob()); if (u) { im.setAttribute('href', u); im.removeAttribute('xlink:href'); } } catch (_) {} }
        const n = names ? scrubSvg(c, names) : 0;
        return {svg: new XMLSerializer().serializeToString(c), n};
    }
    async function imageBlob(el) {
        const tag = el.tagName.toLowerCase();
        if (tag === 'svg') { const names = await hiddenNames(); if (!names) throw new Error(i18n('L’arbre n’a pas pu être lu : rien ne part.')); const r = el.getBoundingClientRect(), {svg} = await svgText(el, names); return T().svgPng(svg, Math.max(1600, Math.round(r.width * 2))); }
        if (tag === 'canvas') return T().canvasPng(el);
        const res = await fetch(el.currentSrc || el.src, {credentials: 'same-origin'}); if (!res.ok) throw new Error(i18n('Image introuvable.')); return res.blob();
    }
    /** les données de la page pour un genre (kind) : la forme d'ext.sendTo et d'ext.downloadMenu ({kind, …, name, title}) ; null : rien ne part */
    async function payload(page, kind) {
        const body = bodyOf(page), title = titleOf(page), names = await hiddenNames();
        if (!body) return null;
        if (!names) { toast(i18n('L’arbre n’a pas pu être lu : rien ne part.'), 'error'); return null; }
        const {main, imgs} = visuals(body);
        const rasterOk = () => { if (mentions(pageText(body), names)) { toast(SECRET(), 'error'); return false; } return true; };
        if (kind === 'svg' && main?.tagName.toLowerCase() === 'svg') { const r = await svgText(main, names); removedMsg(r.n); return {kind, svg: r.svg, name: title, title}; }
        if (kind === 'image' && main) {
            if (main.tagName.toLowerCase() !== 'svg' && !rasterOk()) return null;
            const blob = await imageBlob(main); return {kind, blob, name: title, title};
        }
        if (kind === 'images' && imgs.length >= 2) {
            if (!rasterOk()) return null;
            const blobs = []; for (const im of imgs.slice(0, 24)) { try { blobs.push({blob: await imageBlob(im), title: clean(im.alt) || title}); } catch (_) {} }
            return {kind, blobs, name: title, title};
        }
        if (kind === 'rows') { const t = tableOf(body); if (!t) return null; const rows = [...t.rows].map(r => [...r.cells].map(c => clean(c.textContent))), s = scrubRows(rows, names); removedMsg(s.n); return {kind, rows: s.rows, name: title, title}; }
        if (kind === 'audio' || kind === 'video') {
            if (!rasterOk()) return null;
            const m = mediaEl(body, kind), u = m.currentSrc || m.src || m.querySelector('source[src]')?.src, res = await fetch(u, {credentials: 'same-origin'}); if (!res.ok) throw new Error(i18n('Fichier introuvable.'));
            return {kind, blob: await res.blob(), name: title, title};
        }
        if (kind === 'text') { const s = scrubHtml(textHtml(whole(body)), names); removedMsg(s.n); const d = document.createElement('div'); d.innerHTML = s.html;
            return {kind, html: `<h1>${esc(title)}</h1>${s.html}`, text: `${title}\n\n${d.innerText || d.textContent}`, name: title, title}; }
        return null;
    }
    /** une petite liste « Quoi ? » quand la page montre plusieurs choses */
    function pickKind(anchor, list, title, run) {
        if (list.length === 1) return run(list[0].kind);
        if (!window.LCNDA_UI?.menuAt) return run(list[0].kind);
        window.LCNDA_UI.menuAt(anchor, list.map(x => ({icon: x.icon, label: x.label, run: () => run(x.kind)})), {title});
    }
    const safe = fn => async (...a) => { try { return await fn(...a); } catch (err) { toast(err?.message || String(err), 'error'); return null; } };

    /* 📤 Envoyer vers… */
    async function sendFrom(page, anchor) {
        if (!ext.sendTo) return toast(i18n('L’envoi vers les autres outils n’est pas chargé.'), 'error');
        const list = content(page).filter(x => ext.sendTargetsFor ? ext.sendTargetsFor(x.kind === 'images' ? 'images' : x.kind).length : true);
        if (!list.length) return toast(i18n('Rien à envoyer sur cette page pour l’instant.'), 'error');
        pickKind(anchor, list, i18n('📤 Que veux-tu envoyer ?'), safe(async kind => {
            const p = await payload(page, kind); if (!p) return;
            const title = p.title, o = {anchor, title};
            if (kind === 'image') return ext.sendTo('image', {blob: p.blob}, o);
            if (kind === 'svg') return ext.sendTo('svg', {svg: p.svg, name: p.title}, o);
            if (kind === 'rows') return ext.sendTo('rows', {rows: p.rows, name: p.title}, o);
            if (kind === 'text') return ext.sendTo('text', {html: p.html, name: p.title}, o);
            if (kind === 'audio' || kind === 'video') return ext.sendTo(kind, {blob: p.blob}, o);
            if (kind === 'images') {
                if (!ext.rtUploadCopy) throw new Error(i18n('L’envoi dans les médias n’est pas chargé.'));
                toast(i18n('Rangement des images dans les médias…'));
                const medias = []; for (const b of p.blobs) { const r = await ext.rtUploadCopy(b.blob, {title: b.title}); const id = Number(r?.media_id || r?.id || 0); if (id && r.filename) medias.push({id, filename: r.filename, title: b.title}); }
                return ext.sendTo('images', {medias}, o);
            }
        }));
    }
    /* ⤓ Télécharger… (le menu commun, heritage d'un autre fichier : ext.downloadMenu) */
    function downloadFrom(page, anchor) {
        if (!ext.downloadMenu) return;
        const list = content(page).filter(x => !['video', 'images'].includes(x.kind));
        if (!list.length) return toast(i18n('Rien à télécharger sur cette page pour l’instant.'), 'error');
        pickKind(anchor, list, i18n('⤓ Que veux-tu télécharger ?'), kind => ext.downloadMenu(anchor, () => payload(page, kind)));
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page ═════════ */
    /** les textes simples d'un dessin SVG (data:) → {src : le dessin sans eux, items : des blocs de texte modifiables (mm)} ; null : rien à faire */
    function svgTexts(src, w, h) {
        const K = ext.layoutKit; if (!K?.textItem || typeof src !== 'string' || !/^data:image\/svg\+xml/.test(src)) return null;
        let txt = ''; try { const i = src.indexOf(','), raw = src.slice(i + 1); txt = /;base64,/.test(src.slice(0, i + 1)) ? decodeURIComponent(escape(atob(raw))) : decodeURIComponent(raw); } catch (_) { return null; }
        const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), svg = doc.documentElement; if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
        const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-30000px;top:0;opacity:0;pointer-events:none'; // (pas visibility:hidden : les textes en héritent et seraient pris pour cachés)
        const live = document.importNode(svg, true), vb = live.viewBox?.baseVal;
        if (!live.getAttribute('width') && vb?.width) live.setAttribute('width', String(vb.width));
        if (!live.getAttribute('height') && vb?.height) live.setAttribute('height', String(vb.height));
        host.appendChild(live); document.body.appendChild(host);
        try {
            const R = live.getBoundingClientRect(); if (!R.width || !R.height) return null;
            const k = Math.min(w / R.width, h / R.height), ox = (w - R.width * k) / 2, oy = (h - R.height * k) / 2;
            const texts = [...live.querySelectorAll('text')].filter(t => !t.closest('defs, clipPath, mask, pattern, symbol, marker') && clean(t.textContent));
            if (!texts.length || texts.length > 150) return null;
            const items = [], gone = [];
            texts.forEach((t, idx) => {
                if (t.querySelector('textPath')) return;
                const m = t.getScreenCTM(); if (!m || Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3) return; // tourné ou penché : reste dans l'image
                const cs = getComputedStyle(t); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
                const b = t.getBoundingClientRect(); if (!b.width || !b.height) return;
                const tsp = [...t.children].filter(c => c.tagName.toLowerCase() === 'tspan'), multi = tsp.length > 1 && tsp.some(c => c.hasAttribute('dy') || c.hasAttribute('y'));
                const lines = multi ? tsp.map(c => esc(clean(c.textContent))) : [esc(clean(t.textContent))];
                const fs = parseFloat(cs.fontSize) * Math.abs(m.a) * k, pt = Math.max(4, Math.round(fs / 0.3528 * 10) / 10);
                const anchor = cs.textAnchor, align = anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left';
                const bw = b.width * k, extra = Math.max(4, bw * 0.25), x0 = ox + (b.left - R.left) * k, y0 = oy + (b.top - R.top) * k;
                const x = align === 'center' ? x0 - extra : align === 'right' ? x0 - extra * 2 : x0, bwBox = bw + extra * 2;
                const color = cs.fill && /^rgb/.test(cs.fill) ? cs.fill : '#111111', font = String(cs.fontFamily || '').split(',')[0].replace(/[^\w\s\-'."À-ÿ]/g, '').trim().slice(0, 60);
                const st = [`font-size:${pt}pt`, `line-height:${multi ? 1.15 : 1}`, `color:${color}`, font ? `font-family:${font}` : '', Number(cs.fontWeight) >= 600 ? 'font-weight:700' : '', cs.fontStyle === 'italic' ? 'font-style:italic' : '', `text-align:${align}`, 'margin-bottom:0', 'margin-top:0', 'white-space:nowrap', 'text-indent:0'].filter(Boolean).join(';');
                items.push(K.textItem({x: Math.round(x * 10) / 10, y: Math.round((y0 - b.height * k * 0.08) * 10) / 10, w: Math.round(bwBox * 10) / 10, h: Math.round(b.height * k * 1.3 * 10) / 10 + 1, html: `<p data-ps="ps-body" style="${esc(st)}">${lines.join('<br>')}</p>`, name: i18n('Texte {n}', {n: String(idx + 1)})}));
                gone.push(idx);
            });
            if (!items.length) return null;
            const all = [...svg.querySelectorAll('text')].filter(t => !t.closest('defs, clipPath, mask, pattern, symbol, marker') && clean(t.textContent));
            gone.forEach(i => all[i]?.remove());
            const out = new XMLSerializer().serializeToString(svg);
            return {src: 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(out))), items};
        } catch (err) { console.warn('tresorSvgTexts', err); return null; } finally { host.remove(); }
    }
    ext.tresorSvgTexts = svgTexts;

    /** une page « à imprimer » : titre, image, et tout le texte en blocs modifiables, de page en page */
    async function flowDoc(page, names) {
        const K = ext.layoutKit, body = bodyOf(page), title = titleOf(page), {main} = visuals(body);
        const d = K.defaults(), th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper}, W = 210, H = 297, m = 15;
        const doc = {type: 'lcnda-mise-en-page', version: 1, title,
            page: {w: W, h: H, facing: false, margin: {t: m, b: m, i: m, o: m}, columns: 1, gutter: 5, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [{id: 'cs-em', name: 'Accent', color: 'sw-accent', italic: true}],
            layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        const first = {id: 'p1', master: 'B', items: []}; doc.pages.push(first);
        first.items.push(K.textItem({x: m, y: m, w: W - 2 * m, h: 16, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: i18n('Titre')}));
        let top = m + 18, rasterSkipped = false;
        if (main) {
            let src = '';
            if (main.tagName.toLowerCase() === 'svg') { const {svg} = await svgText(main, names); src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); }
            else if (mentions(pageText(body), names)) rasterSkipped = true;
            else { try { src = await toDataUrl(await imageBlob(main)); } catch (_) {} }
            if (src) { const r = main.getBoundingClientRect(), iw = W - 2 * m, ih = Math.min((H - 2 * m) * 0.45, iw * r.height / Math.max(1, r.width));
                first.items.push(K.shapeItem('frame', {x: m, y: top, w: iw, h: ih, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Image')})); top += ih + 5; }
        }
        const s = scrubHtml(textHtml(whole(body)), names), tmp = document.createElement('div'); tmp.innerHTML = s.html; removedMsg(s.n);
        if (rasterSkipped) toast(SECRET());
        const paras = [];
        const add = (ps, el) => { const t = clean(el.textContent); if (t) paras.push({ps, text: t}); };
        const visit = el => [...el.children].forEach(x => {
            const tg = x.tagName;
            if (/^H[1-4]$/.test(tg)) add('ps-head', x);
            else if (tg === 'P' || tg === 'BLOCKQUOTE') add(tg === 'P' ? 'ps-body' : 'ps-quote', x);
            else if (tg === 'UL' || tg === 'OL') [...x.children].forEach(li => { const t = clean(li.textContent); if (t) paras.push({ps: 'ps-list', text: '• ' + t}); });
            else if (tg === 'TABLE') [...x.rows].forEach(r => { const t = [...r.cells].map(c => clean(c.textContent)).filter(Boolean).join(' · '); if (t) paras.push({ps: 'ps-list', text: t}); });
            else if (x.children.length) visit(x); else add('ps-body', x);
        });
        visit(tmp);
        if (paras.length) { first.flowTop = top; K.flow(doc, paras.slice(0, 1500), {first, master: 'B'}); delete first.flowTop; }
        await K.openEditor({id: 0, name: title.slice(0, 160), doc});
        return true;
    }
    async function toLayoutFrom(page) {
        if (typeof page._trLayout === 'function') return page._trLayout(); // le 📐 prévu par le trésor lui-même
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const body = bodyOf(page), names = await hiddenNames(); if (!body) return null;
        if (!names) return toast(i18n('L’arbre n’a pas pu être lu : rien ne part.'), 'error');
        const {main} = visuals(body), title = titleOf(page);
        // une création (affiche, carte, dessin) : l'image à son format ; une page surtout faite de texte : texte en blocs modifiables
        const words = textLen(textHtml(body));
        if (main && words < 600) {
            const r = main.getBoundingClientRect(), w = r.width >= r.height ? 297 : 210, h = Math.max(60, Math.round(w * r.height / Math.max(1, r.width)));
            if (main.tagName.toLowerCase() === 'svg') { const {svg, n} = await svgText(main, names); removedMsg(n); return T().toLayout(title, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), {w, h}); }
            if (mentions(pageText(body), names)) return toast(SECRET(), 'error');
            return T().toLayout(title, await imageBlob(main), {w, h});
        }
        return flowDoc(page, names);
    }

    /* ═════════ Les trois boutons dans le ⋯ de l'en-tête ═════════ */
    const BTN = {
        layout: ['data-t3-layout', () => i18n('📐 Améliorer dans l’atelier de mise en page'), () => i18n('Pour tout retravailler : textes en blocs modifiables, cadres, pages')],
        send: ['data-t3-send', () => i18n('📤 Envoyer vers…'), () => i18n('Vers la mise en page, le traitement de texte, le tableur, une présentation, le montage…')],
        download: ['data-t3-download', () => i18n('⤓ Télécharger…'), () => i18n('Dans le format de ton choix (image, texte, tableau…)')],
    };
    /** qui a quoi : {layout, send, download} pour une page ouverte */
    function state(page) {
        const body = bodyOf(page), list = body ? content(page) : [], ro = RO();
        const design = typeof page._trLayout === 'function' || !!(body && visuals(body).main) || !!page.querySelector('.page-header [data-tr-print]');
        return {layout: !ro && !!ext.layoutKit?.openEditor && design, send: !ro && !!ext.sendTo && list.length > 0, download: !!ext.downloadMenu && list.some(x => !['video', 'images'].includes(x.kind)), kinds: list.map(x => x.kind)};
    }
    function refresh(page) {
        if (!page?.isConnected) return;
        const s = state(page);
        Object.keys(BTN).forEach(k => { const b = page.querySelector(`.page-header [${BTN[k][0]}]`); if (b) b.hidden = !s[k]; });
        page.dataset.t3Kinds = s.kinds.join(' ');
    }
    /** pose les trois boutons dans le ⋯ (heritage-tresors.js : à chaque ouverture d'un trésor) ; idempotent */
    function pageTools(page, key) {
        const acts = page?.querySelector('.page-header .page-actions'); if (!acts) return;
        let more = acts.querySelector(':scope > details.ui-ph-more');
        if (!more) { more = document.createElement('details'); more.className = 'ui-ph-more'; more.innerHTML = `<summary class="button secondary ui-ph-more-btn" title="${esc(i18n('Plus d’actions'))}" aria-label="${esc(i18n('Plus d’actions'))}">⋯</summary><div class="ui-ph-menu" role="menu"></div>`; acts.appendChild(more); acts.classList.remove('is-empty'); }
        const menu = more.querySelector('.ui-ph-menu');
        Object.keys(BTN).forEach(k => { if (menu.querySelector(`[${BTN[k][0]}]`)) return; const [attr, label, tip] = BTN[k];
            menu.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-ph-more ${attr}="${esc(key)}" title="${esc(tip())}" hidden>${esc(label())}</button>`); });
        refresh(page); // (et de nouveau à chaque ouverture du ⋯ : la page a pu changer)
    }
    ext.tresorPageTools = pageTools;
    ext.tresorContent = content;
    ext.tresorPayload = payload;
    ext.tresorToolsState = page => state(page || document.querySelector('#workspace [data-tr-page]'));
    // juste avant que le ⋯ ne s'ouvre (app-actions.js lit les boutons visibles) : l'état du moment
    window.addEventListener('click', e => { const sum = e.target.closest?.('.h-tr-page .page-header details.ui-ph-more > summary'); if (sum) refresh(sum.closest('.h-tr-page')); }, true);
    const anchorOf = page => page.querySelector('.page-header details.ui-ph-more > summary') || page.querySelector('.page-header');
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-t3-layout], [data-t3-send], [data-t3-download]'); if (!b) return;
        const page = b.closest('.h-tr-page'); if (!page) return; e.preventDefault();
        if (b.hasAttribute('data-t3-layout')) safe(toLayoutFrom)(page);
        else if (b.hasAttribute('data-t3-send')) safe(sendFrom)(page, anchorOf(page));
        else safe(downloadFrom)(page, anchorOf(page));
    });
})();
