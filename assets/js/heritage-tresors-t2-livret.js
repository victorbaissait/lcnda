/**
 * ✨ Trésors — 📚 Le livret de plusieurs trésors (T2) : on choisit des trésors (dans l'ordre voulu), un titre, une page de garde et un
 * sommaire ; chaque trésor est dessiné à part (hors de l'écran, comme s'il était ouvert), puis :
 *   - 🖨 « Imprimer le livret » : la fenêtre « Imprimer » commune (ext.tresorPrint : papier, marges, en-tête, numéros des trésors) ;
 *   - 📐 « Améliorer dans l'atelier de mise en page » (ext.layoutKit) : une page de garde, un sommaire automatique (avec les numéros de
 *     page), puis un chapitre par trésor : son titre, son image (dessin, photo) dans un cadre, et ses textes en blocs modifiables.
 * Les boutons, champs et menus des trésors ne sont pas repris ; un trésor qui ne s'imprime pas seul le dit dans son chapitre.
 * Le dernier choix est gardé : localStorage « genealogie-tresors-livret » = {title, sub, cover, toc, keys}.
 * Entrée : le bouton « 📚 Faire un livret… » de l'accueil des Trésors (heritage-tresors-t2-accueil.js). API : LCNDA_EXT.tresorLivret = {open, build, capture}
 * Essai : tests/test-tresors-t2.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const KEY = 'genealogie-tresors-livret', MAX = 30;
    const fOf = k => (ext.tresorFeatures || []).find(f => f.key === k);
    const okKey = k => typeof k === 'string' && /^[\w-]{1,60}$/.test(k);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return {title: txt(o.title, 120), sub: txt(o.sub, 120), cover: o.cover !== false, toc: o.toc !== false, keys: Array.isArray(o.keys) ? o.keys.filter(okKey).slice(0, MAX) : []}; } catch (_) { return {title: '', sub: '', cover: true, toc: true, keys: []}; } };
    const store = o => { try { localStorage.setItem(KEY, JSON.stringify({title: txt(o.title, 120), sub: txt(o.sub, 120), cover: !!o.cover, toc: !!o.toc, keys: o.keys.filter(okKey).slice(0, MAX)})); } catch (_) {} };

    /* ═════════ Dessiner un trésor hors de l'écran, et garder ce qui s'imprime ═════════ */
    /** attend que la page ne bouge plus (calme ms de suite, au plus max ms) */
    const settle = (el, calm = 450, max = 5000) => new Promise(res => { let t = 0; const t0 = Date.now(); const ob = new MutationObserver(() => { clearTimeout(t); if (Date.now() - t0 > max) { ob.disconnect(); res(); return; } t = setTimeout(done, calm); }); const done = () => { ob.disconnect(); res(); }; ob.observe(el, {childList: true, subtree: true, attributes: true, characterData: true}); t = setTimeout(done, calm); setTimeout(done, max); });
    const svgData = svg => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
    /** la plus grande image du trésor (dessin SVG, canevas, photo) → {src, w, h} pour l'atelier */
    function mainVisual(host) {
        let best = null;
        host.querySelectorAll('svg, canvas, img').forEach(el => {
            if (el.closest('.h-tr-noprint, button, .pk-box') || (el.tagName === 'svg' && el.parentElement?.closest('svg'))) return;
            const r = el.getBoundingClientRect(), a = r.width * r.height; if (r.width < 120 || r.height < 80 || (best && best.a >= a)) return;
            try {
                let src = '';
                if (el.tagName === 'svg') { const c = el.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); if (!c.getAttribute('width')) c.setAttribute('width', String(Math.round(r.width))); if (!c.getAttribute('height')) c.setAttribute('height', String(Math.round(r.height))); src = svgData(new XMLSerializer().serializeToString(c)); }
                else if (el.tagName === 'CANVAS') src = el.toDataURL('image/png');
                else { const s = el.getAttribute('src') || ''; if (/^media\/[A-Za-z0-9._%-]+$/.test(s) || /^data:image\/(png|jpeg|webp|gif);base64,/.test(s)) src = s; }
                if (src) best = {src, w: r.width, h: r.height, a};
            } catch (_) {}
        });
        return best;
    }
    /** le contenu imprimable : sans boutons ni champs, les canevas en images, les groupes ouverts */
    function cleanCopy(host) {
        const cvs = [...host.querySelectorAll('canvas')].map(c => { try { return c.toDataURL('image/png'); } catch (_) { return ''; } });
        const c = host.cloneNode(true);
        [...c.querySelectorAll('canvas')].forEach((el, i) => { if (cvs[i]) { const im = document.createElement('img'); im.src = cvs[i]; im.alt = ''; el.replaceWith(im); } else el.remove(); });
        c.querySelectorAll('.h-tr-noprint, script, style:not([data-keep]), button, input, select, textarea, dialog, nav, [hidden], .pk-box, [class*="picker"], .ui-spinner, template').forEach(x => x.remove());
        c.querySelectorAll('details').forEach(d => { d.open = true; });
        c.querySelectorAll('[id]').forEach(x => { if (!x.closest('svg')) x.removeAttribute('id'); });
        // les étiquettes et cadres de formulaire restés vides
        for (let n = 0; n < 3; n++) c.querySelectorAll('label, fieldset, form, div, span, p, section').forEach(x => { if (!x.textContent.trim() && !x.querySelector('img, svg, video, audio, table, hr')) x.remove(); });
        return c.innerHTML;
    }
    /** les textes du trésor, en paragraphes pour l'atelier ({ps, text}) */
    function parasOf(html) {
        const box = document.createElement('div'); box.innerHTML = html; const out = [];
        const BLOCK = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,dt,dd,figcaption,tr,summary,div,section,article,ul,ol,dl,table,tbody,thead,figure,header,footer,aside,main,details';
        const put = (ps, el) => { const t = txt(el.textContent, 2000); if (t && out.length < 400) out.push({ps, text: ps === 'ps-list' ? `• ${t}` : t}); };
        const walk = el => [...el.children].forEach(ch => {
            if (ch.closest('svg') || /^(SVG|IMG|SCRIPT|STYLE)$/i.test(ch.tagName)) return;
            if (ch.matches('h1,h2,h3,h4,h5,h6,summary')) return put('ps-head', ch);
            if (ch.matches('li')) return ch.querySelector(BLOCK) ? walk(ch) : put('ps-list', ch);
            if (ch.matches('p,blockquote,dt,dd,figcaption,tr')) return put('ps-body', ch);
            if (ch.querySelector(BLOCK)) return walk(ch);
            put('ps-body', ch);
        });
        walk(box); return out;
    }
    /** un trésor dessiné à part → {key, f, html, visual, paras, err} */
    async function capture(key) {
        const f = fOf(key), T = ext.tresors?.T; if (!f || !T || typeof f.render !== 'function') return {key, f, html: '', err: 'absent'};
        const off = document.createElement('div'); off.className = 't2-off'; off.setAttribute('aria-hidden', 'true'); off.inert = true;
        off.innerHTML = `<section class="page h-tr h-tr-page t2-off-page" data-t2-off="${esc(key)}"><header class="page-header"><h2>${esc(i18n(f.title))}</h2><div class="page-actions"></div></header><div class="h-tr-body" data-tr-body></div></section>`;
        document.body.appendChild(off);
        const host = off.querySelector('[data-tr-body]');
        try {
            const r = await Promise.race([Promise.resolve(f.render(host, T)).then(() => 'ok'), wait(12000).then(() => 'slow')]);
            await settle(host, r === 'slow' ? 200 : 450, 5000);
            const visual = mainVisual(host), html = cleanCopy(host);
            return {key, f, html, visual, paras: parasOf(html)};
        } catch (err) { return {key, f, html: '', err: err?.message || String(err)}; }
        finally { try { window.speechSynthesis?.cancel(); } catch (_) {} off.remove(); }
    }

    /* ═════════ 🖨 Le livret à imprimer ═════════ */
    const today = () => { try { return new Date().toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return ''; } };
    const BOOK_CSS = `body{background:#fff;color:#111;font-family:Georgia,serif;line-height:1.45}.t2-bk{max-width:186mm;margin:0 auto}.t2-bk svg,.t2-bk img,.t2-bk canvas{max-width:100%;height:auto}.t2-bk ul{padding-left:5mm}.t2-bk li{margin:0 0 2mm;break-inside:avoid}.t2-bk table{border-collapse:collapse;max-width:100%}.t2-bk td,.t2-bk th{border:.2mm solid #bbb;padding:1mm 2mm}.t2-bk small,.h-tr-muted{color:#555}
        .t2-toc{break-after:page;page-break-after:always}.t2-toc h1{font-size:22pt;margin:0 0 8mm;border-bottom:.4mm solid #333;padding-bottom:2mm}.t2-toc ol{list-style:none;padding:0;margin:0}.t2-toc li{display:grid;grid-template-columns:10mm 1fr;gap:0 3mm;margin:0 0 4mm}.t2-toc-n{font-size:14pt;font-weight:700;color:#7a4a12}.t2-toc small{grid-column:2;color:#555}
        .t2-ch{break-before:page;page-break-before:always}.t2-ch:first-of-type{break-before:auto;page-break-before:auto}.t2-toc+.t2-ch{break-before:auto;page-break-before:auto}.t2-ch-h{border-bottom:.4mm solid #333;margin:0 0 6mm;padding-bottom:2mm}.t2-ch-n{margin:0;font-size:9pt;letter-spacing:.12em;text-transform:uppercase;color:#7a4a12}.t2-ch-h h1{font-size:20pt;margin:1mm 0}.t2-ch-d{margin:0;color:#555;font-style:italic}.t2-ch-none{color:#666;font-style:italic}`;
    function bookHtml(o, chapters) {
        const cover = o.cover ? `<div class="t2-cover"><div class="t2-cover-in"><p class="t2-cover-orn">❦</p><h1>${esc(o.title)}</h1>${o.sub ? `<p class="t2-cover-sub">${esc(o.sub)}</p>` : ''}<p class="t2-cover-date">${esc(today())}</p></div></div>` : '';
        const toc = o.toc ? `<nav class="t2-toc"><h1>${esc(i18n('Sommaire'))}</h1><ol>${chapters.map((c, i) => `<li><span class="t2-toc-n">${i + 1}</span><b>${esc(`${c.f.icon} ${i18n(c.f.title)}`)}</b><small>${esc(i18n(c.f.desc))}</small></li>`).join('')}</ol></nav>` : '';
        const chs = chapters.map((c, i) => `<article class="t2-ch"><header class="t2-ch-h"><p class="t2-ch-n">${esc(i18n('Chapitre {n}', {n: String(i + 1)}))}</p><h1>${esc(`${c.f.icon} ${i18n(c.f.title)}`)}</h1><p class="t2-ch-d">${esc(i18n(c.f.desc))}</p></header>${c.html ? `<div class="pg">${c.html}</div>` : `<p class="t2-ch-none">${esc(i18n('Ce trésor ne se met pas dans un livret : ouvre-le pour l’imprimer seul.'))}</p>`}</article>`).join('');
        return `${cover}${toc}<div class="t2-bk">${chs}</div>`;
    }
    const COVER_CSS = '.t2-cover{break-after:page;page-break-after:always;display:flex;align-items:center;justify-content:center;min-height:240mm;text-align:center;font-family:Georgia,serif;color:#222}.t2-cover-in{border:.6mm double #555;padding:18mm 14mm;max-width:150mm}.t2-cover h1{font-size:28pt;margin:4mm 0}.t2-cover-sub{font-size:15pt;font-style:italic;margin:0 0 6mm}.t2-cover-date{font-size:10pt;color:#666;margin:0}.t2-cover-orn{font-size:22pt;margin:0;color:#7a4a12}';
    async function printBook(o, chapters) {
        if (!ext.tresorPrint) throw new Error(i18n('la fenêtre d’impression n’est pas prête.'));
        return ext.tresorPrint(esc(o.title), BOOK_CSS + COVER_CSS, bookHtml(o, chapters), {t2Key: '_tous', t2NoCover: true, photos: false});
    }

    /* ═════════ 📐 Le livret dans l'atelier de mise en page ═════════ */
    async function toLayout(o, chapters) {
        const K = ext.layoutKit; if (!K?.openEditor) { A().toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        const d = {...K.defaults(), folio: true}, W = d.w, H = d.h, th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper};
        const doc = {type: 'lcnda-mise-en-page', version: 1, title: o.title,
            page: {w: W, h: H, facing: false, margin: {t: d.mt, b: d.mb, i: d.mi, o: d.mo}, columns: 1, gutter: d.gutter || 5, bleed: d.bleed ?? 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [{id: 'cs-em', name: 'Accent', color: 'sw-accent', italic: true}],
            layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [K.folioMaster({...d, w: W, h: H}, th), {id: 'B', name: 'B-Sans folio', items: []}], pages: [], uid: K.nid('d'), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        const x0 = d.mo, w0 = W - d.mo - d.mi;
        if (o.cover) doc.pages.push({id: K.nid('p'), master: 'B', items: [
            K.textItem({x: x0, y: H * 0.32, w: w0, h: 40, html: `<p data-ps="ps-title">${esc(o.title)}</p>`, name: 'Titre'}),
            ...(o.sub ? [K.textItem({x: x0, y: H * 0.32 + 44, w: w0, h: 14, html: `<p data-ps="ps-subtitle">${esc(o.sub)}</p>`, name: 'Sous-titre'})] : []),
            K.textItem({x: x0, y: H - d.mb - 20, w: w0, h: 10, html: `<p data-ps="ps-author">${esc(today())}</p>`, name: 'Date'})]});
        if (o.toc) doc.pages.push({id: K.nid('p'), master: 'B', items: [
            K.textItem({x: x0, y: d.mt, w: w0, h: 14, html: `<p data-ps="ps-head">${esc(i18n('Sommaire'))}</p>`, name: 'Sommaire (titre)'}),
            K.textItem({x: x0, y: d.mt + 18, w: w0, h: H - d.mt - d.mb - 18, auto: 'toc', autoStyles: ['ps-chapter'], autoPs: 'ps-body', autoDots: true, html: '<p data-ps="ps-body"><br></p>', name: 'Sommaire'})]});
        for (const c of chapters) {
            const pg = {id: K.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
            const b = K.box(doc, doc.pages.length - 1); let y = b.y;
            pg.items.push(K.textItem({x: b.x, y, w: b.w, h: 14, html: `<p data-ps="ps-chapter">${esc(`${c.f.icon} ${i18n(c.f.title)}`)}</p>`, name: 'Chapitre'})); y += 16;
            pg.items.push(K.textItem({x: b.x, y, w: b.w, h: 9, html: `<p data-ps="ps-dates">${esc(i18n(c.f.desc))}</p>`, name: 'Description'})); y += 12;
            if (c.visual?.src) { const k = Math.min(b.w / c.visual.w, (b.h * 0.6) / c.visual.h), w = Math.round(c.visual.w * k), h = Math.round(c.visual.h * k);
                pg.items.push(K.shapeItem('frame', {x: b.x + (b.w - w) / 2, y, w, h, src: c.visual.src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: 'Image'})); y += h + 6; }
            const paras = (c.paras || []).slice(0, 300);
            if (!c.html) paras.unshift({ps: 'ps-body', text: i18n('Ce trésor ne se met pas dans un livret : ouvre-le pour l’imprimer seul.')});
            if (paras.length) { pg.flowTop = y; try { K.flow(doc, paras, {first: pg}); } catch (err) { console.warn(err); } delete pg.flowTop; }
        }
        await K.openEditor({id: 0, name: String(o.title).slice(0, 160), doc}); return true;
    }

    /** les chapitres d'un livret (avec un avancement : onStep(i, n, titre)) */
    async function build(keys, onStep = null) {
        const out = [];
        for (let i = 0; i < keys.length; i++) { const f = fOf(keys[i]); if (!f) continue; onStep?.(i, keys.length, i18n(f.title)); out.push(await capture(keys[i])); }
        return out;
    }

    /* ═════════ La fenêtre « 📚 Faire un livret » ═════════ */
    function open() {
        const feats = (ext.tresorFeatures || []).filter(f => typeof f.render === 'function');
        if (!feats.length) return null;
        const o = load(); let sel = o.keys.filter(k => fOf(k));
        let fam = ''; try { ext.tresors?.T?.tree?.().then(tr => { const s = ext.tresors.T.start(tr); fam = s?.last ? String(s.last).toUpperCase() : ''; const t = dlg.querySelector('[name="t2l_title"]'); if (t && !t.value) t.placeholder = fam ? i18n('Les trésors de la famille {name}', {name: fam}) : i18n('Les trésors de la famille'); }).catch(() => {}); } catch (_) {}
        const favs = (() => { try { const v = JSON.parse(localStorage.getItem('genealogie-tresors-favs') || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } })();
        const pins = ext.tresorAccueil?.prefs?.().pins || [];
        const dlg = document.createElement('dialog'); dlg.className = 'modal t2-livret'; dlg.setAttribute('aria-label', i18n('📚 Faire un livret'));
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(i18n('TRÉSORS'))}</span><h2>${esc(i18n('📚 Faire un livret de plusieurs trésors'))}</h2></div><button type="button" class="icon-button" data-t2l-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="t2l-body">
              <div class="t2l-fields"><label class="t2l-f"><span>${esc(i18n('Titre du livret'))}</span><input type="text" name="t2l_title" maxlength="120" value="${esc(o.title)}" placeholder="${esc(i18n('Les trésors de la famille'))}"></label>
              <label class="t2l-f"><span>${esc(i18n('Sous-titre'))}</span><input type="text" name="t2l_sub" maxlength="120" value="${esc(o.sub)}" placeholder="${esc(i18n('ex. Pour la cousinade de 2027'))}"></label>
              <div class="t2l-checks"><label><input type="checkbox" name="t2l_cover"${o.cover ? ' checked' : ''}> ${esc(i18n('Une page de garde'))}</label><label><input type="checkbox" name="t2l_toc"${o.toc ? ' checked' : ''}> ${esc(i18n('Un sommaire'))}</label></div></div>
              <div class="t2l-sel"><div class="t2l-selh"><b>${esc(i18n('Dans le livret, dans cet ordre'))}</b> <span data-t2l-n></span></div><ol class="t2l-chosen" data-t2l-chosen></ol></div>
              <div class="t2l-pick"><div class="t2l-pickh"><input type="search" data-t2l-q placeholder="${esc(i18n('Chercher un trésor…'))}" aria-label="${esc(i18n('Chercher un trésor'))}" autocomplete="off">
                ${favs.length ? `<button type="button" class="button small secondary" data-t2l-add="favs">${esc(i18n('＋ Mes favoris'))}</button>` : ''}${pins.length ? `<button type="button" class="button small secondary" data-t2l-add="pins">${esc(i18n('＋ Mes épinglés'))}</button>` : ''}</div>
                <ul class="t2l-list" data-t2l-list>${feats.map(f => `<li data-t2l-row="${esc(f.key)}" data-w="${esc(fold(`${i18n(f.title)} ${f.title} ${i18n(f.desc)}`))}"><label><input type="checkbox" data-t2l-k="${esc(f.key)}"> <span aria-hidden="true">${esc(f.icon)}</span> ${esc(i18n(f.title))}</label></li>`).join('')}</ul></div>
              <p class="t2l-status" data-t2l-status aria-live="polite"></p>
            </div>
            <div class="modal-actions"><button type="button" class="button secondary" data-t2l-x>${esc(i18n('Annuler'))}</button><span class="spacer"></span>
              <button type="button" class="button secondary" data-t2l-go="layout" title="${esc(i18n('Page de garde, sommaire avec les numéros de page, un chapitre par trésor : tout se retouche'))}">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>
              <button type="button" class="button" data-t2l-go="print">${esc(i18n('🖨 Imprimer le livret'))}</button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), status = $('[data-t2l-status]');
        const paint = () => {
            $('[data-t2l-chosen]').innerHTML = sel.length ? sel.map((k, i) => { const f = fOf(k); return `<li data-t2l-c="${esc(k)}"><span class="t2l-ci">${i + 1}.</span><span class="t2l-ct">${esc(`${f.icon} ${i18n(f.title)}`)}</span><button type="button" class="t2l-mini" data-t2l-up="${esc(k)}" ${i ? '' : 'disabled'} title="${esc(i18n('Plus haut'))}" aria-label="${esc(i18n('Plus haut'))}">↑</button><button type="button" class="t2l-mini" data-t2l-rm="${esc(k)}" title="${esc(i18n('Retirer'))}" aria-label="${esc(i18n('Retirer'))}">×</button></li>`; }).join('') : `<li class="t2l-empty">${esc(i18n('Coche des trésors dans la liste.'))}</li>`;
            $('[data-t2l-n]').textContent = sel.length ? `(${sel.length}/${MAX})` : '';
            dlg.querySelectorAll('[data-t2l-k]').forEach(c => { c.checked = sel.includes(c.dataset.t2lK); });
        };
        const values = () => ({title: txt($('[name="t2l_title"]').value, 120) || $('[name="t2l_title"]').placeholder || i18n('Les trésors de la famille'), sub: txt($('[name="t2l_sub"]').value, 120), cover: $('[name="t2l_cover"]').checked, toc: $('[name="t2l_toc"]').checked, keys: sel});
        const add = k => { if (!sel.includes(k) && sel.length < MAX && fOf(k)) sel.push(k); };
        dlg.addEventListener('change', e => { const c = e.target.closest('[data-t2l-k]'); if (!c) return; if (c.checked) { if (sel.length >= MAX) { c.checked = false; A().toast?.(i18n('{n} trésors au plus dans un livret.', {n: String(MAX)}), 'error'); return; } add(c.dataset.t2lK); } else sel = sel.filter(k => k !== c.dataset.t2lK); paint(); });
        dlg.addEventListener('input', e => { if (!e.target.matches('[data-t2l-q]')) return; const w = fold(e.target.value).split(/\s+/).filter(Boolean); dlg.querySelectorAll('[data-t2l-row]').forEach(r => { r.hidden = !w.every(x => r.dataset.w.includes(x)); }); });
        let busy = false;
        dlg.addEventListener('click', async e => {
            const q = s => e.target.closest(s); let b;
            if (q('[data-t2l-x]')) { if (!busy) dlg.close(); return; }
            if ((b = q('[data-t2l-up]'))) { const i = sel.indexOf(b.dataset.t2lUp); if (i > 0) [sel[i - 1], sel[i]] = [sel[i], sel[i - 1]]; paint(); return; }
            if ((b = q('[data-t2l-rm]'))) { sel = sel.filter(k => k !== b.dataset.t2lRm); paint(); return; }
            if ((b = q('[data-t2l-add]'))) { (b.dataset.t2lAdd === 'favs' ? favs : pins).forEach(add); paint(); return; }
            if ((b = q('[data-t2l-go]'))) {
                if (busy) return; const v = values();
                if (!sel.length) { status.textContent = i18n('Choisis au moins un trésor.'); status.classList.add('is-err'); return; }
                busy = true; status.classList.remove('is-err'); store(v); dlg.querySelectorAll('[data-t2l-go]').forEach(x => { x.disabled = true; });
                try {
                    const chapters = await build(sel, (i, n, t) => { status.textContent = i18n('Préparation du livret : {i} sur {n} — {title}…', {i: String(i + 1), n: String(n), title: t}); });
                    status.textContent = '';
                    dlg.close();
                    if (b.dataset.t2lGo === 'layout') await toLayout(v, chapters); else await printBook(v, chapters);
                } catch (err) { status.textContent = err?.message || String(err); status.classList.add('is-err'); }
                finally { busy = false; dlg.querySelectorAll('[data-t2l-go]').forEach(x => { x.disabled = false; }); }
            }
        });
        dlg.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
        dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 0));
        paint(); dlg.showModal(); $('[name="t2l_title"]').focus();
        return dlg;
    }

    ext.tresorLivret = {open, build, capture, bookHtml, toLayout, printBook};
})();
