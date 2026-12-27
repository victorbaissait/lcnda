/**
 * 🌐 Mon site web — les blocs (en-tête, menu, texte, image, galerie, citation, contact, pied de page ; et ceux de la
 * généalogie : arbre, fiche, frise, carte, chiffres, photos d'une personne, gens d'un lieu), les modèles de sites
 * (et ceux des autres outils : vidéo, son, dessin, document du traitement de texte, diaporama)
 * (« Ma famille », « Mon ancêtre », « Mon village », « Portfolio d'artiste », « Page vide »), la feuille de styles de départ
 * et le petit script « pont » posé dans l'aperçu isolé (il montre ce qu'on survole, dit à l'éditeur ce qu'on a cliqué,
 * rend le texte modifiable, reçoit les blocs glissés).
 * Chaque bloc a un nom (data-lc-name) et une classe : l'éditeur les montre (« Ceci est : header.site-entete »).
 * Les blocs de la généalogie sont des <div data-lc-block="tree" data-person="12"> vides : lib/website.php les remplit
 * (aperçu) et les fige à l'export, sans personne vivante ni fiche confidentielle.
 * L'éditeur : assets/js/heritage-site-web.js (window.LCNDA_EXT.siteKit).
 */
(() => {
    'use strict';
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const PK = () => window.LCNDA_PICKER || A();
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const year = new Date().getFullYear();
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 docs/I18N.md
    const pickPerson = async (title = 'Quelle personne ?') => { const it = await PK().openPicker?.({kind: 'person', title}); return it ? {id: Number(it.id), name: String(it.title || it.label || it.name || '').trim()} : null; };
    const pickPlace = async (title = 'Quel lieu ?') => { const it = await PK().openPicker?.({kind: 'place', title}); return it && Number(it.id) > 0 ? {id: Number(it.id), name: String(it.title || it.label || it.name || '').trim()} : null; };
    /** le fond de carte de l'app (Réglages → Cartes et fonds de carte), sinon Voyager */
    const defaultFond = () => { try { const v = A()?.mapBackgroundValue?.(A()?.readDesignSettings?.()?.mapBackground); return /^[a-z0-9_]{1,30}$/.test(v || '') && v !== 'offline' ? v : 'voyager'; } catch (_) { return 'voyager'; } };
    /** un diagramme : un des miens (menu de choix, sorte « diagramme »), ou un nouveau (l'éditeur de diagrammes) → {id, name} */
    const pickDiagram = () => new Promise(resolve => {
        let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
        ext.openDialog({eyebrow: 'MON SITE WEB', title: '🏛️ Quel diagramme ?', submitLabel: 'Fermer',
            body: '<div class="sw-tpls"><button type="button" class="sw-tpl" data-dg-way="pick"><span class="sw-tpl-ico" aria-hidden="true">🔍</span><b>Un de mes diagrammes</b><small>Graphiques → Mes diagrammes</small></button><button type="button" class="sw-tpl" data-dg-way="new"><span class="sw-tpl-ico" aria-hidden="true">＋</span><b>Créer un diagramme</b><small>Hémicycle, frise, barres, camembert… avec tes données ou celles de l’app</small></button></div>',
            onOpen: d => {
                d.addEventListener('close', () => setTimeout(() => end(null), 0));
                d.addEventListener('click', async e => {
                    const b = e.target.closest('[data-dg-way]'); if (!b) return; done = true; d.close();
                    if (b.dataset.dgWay === 'pick') { const it = await PK().openPicker?.({kind: 'diagram', title: 'Quel diagramme ?'}); resolve(it ? {id: Number(it.id), name: String(it.title || 'Diagramme')} : null); return; }
                    if (!ext.openDiagramEditor) { resolve(null); return; }
                    let saved = 0; await ext.openDiagramEditor(null, {onSave: id => { saved = Number(id) || saved; }, onClose: () => resolve(saved ? {id: saved, name: 'Mon diagramme'} : null)});
                });
            }, onSubmit: () => {}});
    });
    const mediaSrc = m => `media/${encodeURIComponent(m.filename || m.file || '')}`;
    // ♿ la description écrite pour les lecteurs d'écran (fenêtre du média, app-access.js), sinon l'intitulé
    const mediaOwnAlt = m => String(window.LCNDA_EXT?.access?.mediaAlt?.(m?.id) || '');
    const mediaAltOf = m => mediaOwnAlt(m) || m?.title || '';
    const pickImages = async (multiple, title) => { const r = await PK().openMediaPicker?.({types: ['image'], multiple, title, okLabel: multiple ? 'Utiliser ces images' : 'Utiliser cette image'}); if (!r) return null; return (Array.isArray(r) ? r : [r]).filter(m => m && (m.filename || m.file)); };
    /** une vidéo ou un son de tes médias (le choix permet aussi d'importer un fichier de l'ordinateur : 📁 Importer…) */
    const pickMedia = async (type, title) => { const r = await PK().openMediaPicker?.({types: [type], multiple: false, title}); const m = Array.isArray(r) ? r[0] : r; return m && (m.filename || m.file) ? m : null; };
    /** un texte simple → des paragraphes HTML (échappés) */
    const parasOf = text => String(text || '').split(/\r?\n/).map(t => t.trim()).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('\n');
    /** une petite fenêtre avec une grande case de texte → le texte, ou null (Annuler) */
    const askLong = ({title, message = '', value = '', placeholder = '', okLabel = i18n('Valider'), rows = 8, mono = false}) => new Promise(resolve => {
        let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title, submitLabel: okLabel, wide: true,
            body: `${message ? `<p class="sw-hint">${esc(message)}</p>` : ''}<textarea name="lc-long" rows="${rows}" style="width:100%;${mono ? 'font-family:ui-monospace,monospace;font-size:12px' : ''}" placeholder="${esc(placeholder)}" spellcheck="${mono ? 'false' : 'true'}">${esc(value)}</textarea>`,
            onOpen: d => { d.addEventListener('close', () => setTimeout(() => end(null), 0)); setTimeout(() => d.querySelector('textarea')?.focus(), 30); },
            onSubmit: f => end(String(f.querySelector('textarea').value || ''))});
    });
    /** choisir dans une liste (dessins, documents…) → l'id choisi, ou null */
    const listPick = ({title, items, empty, okLabel = i18n('Utiliser')}) => new Promise(resolve => {
        if (!items.length) { A()?.toast?.(empty, 'error'); resolve(null); return; }
        let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title, submitLabel: okLabel,
            body: `<div class="sw-picklist" style="max-height:52vh;overflow:auto;display:grid;gap:4px">${items.map((it, i) => `<label class="sw-pickrow" style="display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:6px;cursor:pointer"><input type="radio" name="lc-pick" value="${esc(it.id)}"${i ? '' : ' checked'}><span><b>${esc(it.name)}</b>${it.info ? `<br><small>${esc(it.info)}</small>` : ''}</span></label>`).join('')}</div>`,
            onOpen: d => d.addEventListener('close', () => setTimeout(() => end(null), 0)),
            onSubmit: f => end(f.querySelector('[name="lc-pick"]:checked')?.value ?? null)});
    });
    /** deux façons de faire (comme « Quel diagramme ? ») → la clé choisie, ou null */
    const chooseWay = (title, ways) => new Promise(resolve => {
        let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title, submitLabel: 'Fermer',
            body: `<div class="sw-tpls">${ways.map(w => `<button type="button" class="sw-tpl" data-lc-way="${esc(w.key)}"><span class="sw-tpl-ico" aria-hidden="true">${w.icon}</span><b>${esc(w.label)}</b><small>${esc(w.hint || '')}</small></button>`).join('')}</div>`,
            onOpen: d => { d.addEventListener('close', () => setTimeout(() => end(null), 0)); d.addEventListener('click', e => { const b = e.target.closest('[data-lc-way]'); if (!b) return; end(b.dataset.lcWay); d.close(); }); },
            onSubmit: () => {}});
    });

    /* ═════ ✒️ Un dessin SVG sans danger : ni script, ni évènement (on…), ni adresse vers l'extérieur ═════ */
    const SVG_DROP = /^(script|foreignobject|iframe|object|embed|style|animate|animatemotion|animatetransform|set|discard|handler|listener|metadata|title|link|meta|audio|video|image|feimage)$/i;
    const extUrl = v => /url\(\s*['"]?\s*(?!#)[^)\s]/i.test(v) || /@import|javascript:|expression\(/i.test(v);
    /** un texte SVG (collé, ou dessiné par le Dessin vectoriel) → le SVG propre, prêt pour une page ; '' s'il n'y a pas de dessin */
    function cleanSvg(text, {name = '', prefix = ''} = {}) {
        const src = String(text || '').replace(/^\uFEFF/, '').trim(); if (!src || src.length > 1800000) return '';
        const m = /<svg\b[\s\S]*<\/svg\s*>/i.exec(src); if (!m) return '';
        const txt = /^<svg\b[^>]*\sxmlns\s*=/i.test(m[0]) ? m[0] : m[0].replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"'); // un SVG collé sans xmlns : ses formes sont bien du SVG
        let doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
        if (doc.getElementsByTagName('parsererror').length) { const h = new DOMParser().parseFromString(`<!doctype html><body>${txt}`, 'text/html').querySelector('svg'); if (!h) return ''; doc = new DOMParser().parseFromString(new XMLSerializer().serializeToString(h), 'image/svg+xml'); if (doc.getElementsByTagName('parsererror').length) return ''; }
        const svg = doc.documentElement; if (!svg || svg.localName.toLowerCase() !== 'svg') return '';
        const pre = prefix || `d${Math.random().toString(36).slice(2, 7)}`, ids = new Map();
        [...svg.querySelectorAll('*')].reverse().forEach(el => {
            const tag = el.localName || '';
            if (SVG_DROP.test(tag) || el.namespaceURI !== 'http://www.w3.org/2000/svg') { el.remove(); return; }
            if (tag.toLowerCase() === 'a') { el.replaceWith(...el.childNodes); }
        });
        [svg, ...svg.querySelectorAll('*')].forEach(el => {
            [...el.attributes].forEach(a => {
                const n = a.name.toLowerCase(), v = a.value;
                if (/^on/.test(n) || /^(formaction|srcdoc|src|ping)$/.test(n)) { el.removeAttribute(a.name); return; }
                if (n === 'href' || n === 'xlink:href') { el.removeAttribute(a.name); if (/^#[\w.:-]+$/.test(v.trim())) el.setAttribute('href', v.trim()); return; }
                if (extUrl(v) || /(java|vb|live)script\s*:/i.test(v)) { el.removeAttribute(a.name); return; }
            });
            if (el.id) { const nid = `${pre}-${el.id}`.replace(/[^\w.:-]/g, '_'); ids.set(el.id, nid); el.id = nid; }
        });
        if (ids.size) [svg, ...svg.querySelectorAll('*')].forEach(el => [...el.attributes].forEach(a => {
            let v = a.value; if (!v.includes('#')) return;
            v = v.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (x, q, id) => (ids.has(id) ? `url(#${ids.get(id)})` : x));
            if (a.name === 'href' && /^#/.test(v) && ids.has(v.slice(1))) v = `#${ids.get(v.slice(1))}`;
            if (v !== a.value) el.setAttribute(a.name, v);
        }));
        if (svg.querySelector('use')) { // des <use> emboîtés : quelques lignes valent des millions de formes et figent la fenêtre
            const byId = new Map([...svg.querySelectorAll('[id]')].reverse().map(el => [el.id, el])), memo = new Map(), weigh = el => { if (memo.has(el)) return memo.get(el); memo.set(el, Infinity); let t = 1; for (const k of el.children) t += weigh(k); const r = el.localName === 'use' && byId.get((el.getAttribute('href') || '').slice(1)); if (r) t += weigh(r); memo.set(el, t); return t; };
            if (weigh(svg) > 1e5) return '';
        }
        const W = parseFloat(svg.getAttribute('width')), H = parseFloat(svg.getAttribute('height'));
        if (!svg.getAttribute('viewBox') && W > 0 && H > 0) svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        if (svg.getAttribute('viewBox')) { svg.removeAttribute('width'); svg.removeAttribute('height'); }
        svg.setAttribute('role', 'img'); if (name) svg.setAttribute('aria-label', String(name).slice(0, 200));
        const out = new XMLSerializer().serializeToString(svg).replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
        return /<svg\b/i.test(out) && out.length < 1500000 ? out : '';
    }
    /** ✒️ un dessin du Dessin vectoriel (les miens) → {svg, name} */
    async function pickVectorSvg() {
        let docs = []; try { docs = (await A().api('vector_docs')).docs || []; } catch (_) {}
        const id = await listPick({title: i18n('✒️ Quel dessin ?'), items: docs.slice(0, 200).map(d => ({id: d.id, name: d.name || i18n('Sans nom'), info: d.updated_at ? window.LCNDA_I18N.jourIci(d.updated_at).split('-').reverse().join('/') : ''})), empty: i18n('Aucun dessin enregistré dans le Dessin vectoriel.')});
        if (!id) return null;
        const r = await A().api('vector_doc', {id: Number(id)}); let raw = '';
        try { raw = ext.vectorInternals?.docSvg?.(r.doc) || ''; } catch (_) { raw = ''; }
        if (!raw && /^<svg|^data:image\/svg/i.test(String(r.thumb || ''))) raw = /^data:/i.test(r.thumb) ? decodeURIComponent(String(r.thumb).replace(/^data:image\/svg\+xml(;charset=[\w-]+)?,/i, '')) : r.thumb;
        if (!raw) throw new Error(i18n('Ce dessin n’a pas pu être lu : ouvre le Dessin vectoriel une fois, puis recommence.'));
        return {svg: raw, name: r.name || ''};
    }

    /* ═════ 📝 Un texte du Traitement de texte, mis au propre pour une page ═════ */
    const DOC_DROP = 'script, style, iframe, object, embed, form, input, button, select, textarea, link, meta, template, noscript, del, svg, canvas, video, audio, [data-tc="del"], .wp-comment, .wp-cmt';
    const DOC_KEEP = {a: ['href', 'title'], img: ['src', 'alt', 'title', 'width', 'height'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], ol: ['start'], abbr: ['title']};
    function cleanDocHtml(html) {
        let c = String(html || '');
        try { if (ext.textDocKit?.cleanHtml) c = ext.textDocKit.cleanHtml(c).html || c; } catch (_) {}
        const doc = parse(c);
        doc.body.querySelectorAll(DOC_DROP).forEach(e => e.remove());
        doc.body.querySelectorAll('ins, font, o\\:p').forEach(e => e.replaceWith(...e.childNodes));
        doc.body.querySelectorAll('*').forEach(el => {
            const tag = el.tagName.toLowerCase(), keep = DOC_KEEP[tag] || [], align = /text-align\s*:\s*(center|right|justify)/i.exec(el.getAttribute('style') || '');
            [...el.attributes].forEach(a => { if (!keep.includes(a.name.toLowerCase())) el.removeAttribute(a.name); });
            if (align && /^(p|h[1-6]|div|li|td|th)$/.test(tag)) el.setAttribute('style', `text-align: ${align[1].toLowerCase()}`);
            if (tag === 'a') { const h = (el.getAttribute('href') || '').trim(); if (!/^(https?:|mailto:|#|[a-z0-9-]+\.(html|php)\b)/i.test(h)) el.removeAttribute('href'); else if (/^https?:/i.test(h)) el.setAttribute('rel', 'noopener'); }
            if (tag === 'img') { const s = (el.getAttribute('src') || '').trim(); if (!/^(media\/|data:image\/(png|jpeg|gif|webp);base64,)/i.test(s)) { el.remove(); return; } el.setAttribute('loading', 'lazy'); if (!el.hasAttribute('alt')) el.setAttribute('alt', ''); }
        });
        doc.body.querySelectorAll('h1').forEach(h => { const n = doc.createElement('h2'); n.append(...h.childNodes); h.replaceWith(n); }); // le titre de la page reste le seul h1
        doc.body.querySelectorAll('p, span, div').forEach(e => { if (!e.textContent.trim() && !e.querySelector('img, br, table')) e.remove(); });
        return doc.body.innerHTML.replace(/\n{3,}/g, '\n\n').trim();
    }
    /** 📝 un de mes documents → {html, name} */
    async function pickTextDoc() {
        let docs = []; try { docs = (await A().api('textdocs')).items || []; } catch (_) {}
        const id = await listPick({title: i18n('📝 Quel document ?'), items: docs.slice(0, 200).map(d => ({id: d.id, name: d.name || i18n('Sans nom'), info: [d.info?.words ? i18n('{n} mots', {n: d.info.words}) : '', d.updated_at ? window.LCNDA_I18N.jourIci(d.updated_at).split('-').reverse().join('/') : ''].filter(Boolean).join(' · ')})), empty: i18n('Aucun document dans le Traitement de texte.')});
        if (!id) return null;
        const r = await A().api('textdoc', {id: Number(id)}), d = r.data || {};
        const secs = Array.isArray(d.parts) && d.parts.length ? d.parts.flatMap(p => p?.sections || []) : (d.sections || []);
        return {html: secs.map(x => String(x?.html || '')).join('\n'), name: r.name || ''};
    }

    const section = (name, inner, cls = 'section') => `<section class="${cls}" data-lc-name="${esc(name)}">\n  <div class="conteneur">\n${inner}\n  </div>\n</section>`;
    const geneaBlock = (kind, attrs, name, title) => section(name, `    <h2>${esc(title)}</h2>\n    <div class="lc-bloc" data-lc-block="${kind}"${Object.entries(attrs).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')} data-lc-name="${esc(name)}"></div>`);

    /* ═════ La feuille de styles de départ (dans l'onglet CSS : on peut tout changer) ═════ */
    const BASE_CSS = `/* La feuille de styles de ton site. Les couleurs et polices viennent de l’onglet 🎨 Styles :
   var(--lc-principale), var(--lc-accent), var(--lc-fond), var(--lc-texte), var(--lc-police), var(--lc-police-titres),
   var(--lc-largeur), var(--lc-arrondi), var(--lc-taille). */
* { box-sizing: border-box; }
body { margin: 0; font-family: var(--lc-police); font-size: var(--lc-taille); line-height: 1.6; color: var(--lc-texte); background: var(--lc-fond); }
img { max-width: 100%; height: auto; }
h1, h2, h3 { font-family: var(--lc-police-titres); line-height: 1.2; color: var(--lc-principale); }
a { color: var(--lc-principale); }
.conteneur { max-width: var(--lc-largeur); margin: 0 auto; padding: 0 20px; }
.site-entete { background: var(--lc-principale); color: #fff; padding: 16px 0; }
.site-entete .conteneur { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.site-nom { font-family: var(--lc-police-titres); font-size: 1.5em; font-weight: 700; color: #fff; text-decoration: none; }
.site-menu .lc-menu-list a { color: #fff; }
.bandeau { padding: 72px 0; text-align: center; background: linear-gradient(135deg, var(--lc-fond), color-mix(in srgb, var(--lc-accent) 25%, var(--lc-fond))); }
.bandeau h1 { font-size: 2.6em; margin: 0 0 .3em; }
.bandeau p { font-size: 1.2em; margin: 0 auto; max-width: 40em; }
.section { padding: 40px 0; }
.colonnes { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 24px; }
.carte { background: #fff; border-radius: var(--lc-arrondi); padding: 20px; box-shadow: 0 2px 12px rgba(0, 0, 0, .07); }
.image { margin: 0; }
.image img { border-radius: var(--lc-arrondi); display: block; }
.image figcaption { color: #6b625b; font-size: .9em; margin-top: .4em; }
.galerie { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.galerie figure { margin: 0; }
.galerie img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--lc-arrondi); display: block; }
.galerie figcaption { font-size: .85em; color: #6b625b; }
.citation { margin: 0; padding: 18px 24px; border-left: 5px solid var(--lc-accent); background: rgba(255, 255, 255, .6); font-size: 1.2em; font-style: italic; }
.citation cite { display: block; margin-top: .5em; font-size: .8em; font-style: normal; color: #6b625b; }
.bouton { display: inline-block; padding: 10px 20px; border-radius: var(--lc-arrondi); background: var(--lc-principale); color: #fff; text-decoration: none; font-weight: 700; }
.site-pied { background: #2b2420; color: #eee; padding: 24px 0; text-align: center; font-size: .9em; }
.site-pied a { color: #fff; }
@media (max-width: 640px) {
  .bandeau { padding: 44px 0; }
  .bandeau h1 { font-size: 1.9em; }
  .site-entete .conteneur { flex-direction: column; align-items: flex-start; }
}
`;

    /* ═════ Les blocs ═════ */
    const BLOCKS = [
        {key: 'header', group: 'page', icon: '🔝', label: 'En-tête', hint: 'Le nom du site et le menu', html: ctx => `<header class="site-entete" data-lc-name="En-tête">\n  <div class="conteneur">\n    <a class="site-nom" href="index.html">${esc(ctx.title || 'Mon site')}</a>\n    <nav class="site-menu" data-lc-block="menu" data-lc-name="Menu"></nav>\n  </div>\n</header>`},
        {key: 'menu', group: 'page', icon: '☰', label: 'Menu', hint: 'Les liens vers les pages, tenus à jour', html: () => `<nav class="site-menu" data-lc-block="menu" data-lc-name="Menu"></nav>`},
        {key: 'hero', group: 'page', icon: '🌅', label: 'Bandeau', hint: 'Un grand titre et une phrase', html: ctx => `<section class="bandeau" data-lc-name="Bandeau">\n  <div class="conteneur">\n    <h1>${esc(ctx.title || 'Bienvenue')}</h1>\n    <p>Une phrase pour dire de quoi parle ce site.</p>\n  </div>\n</section>`},
        {key: 'text', group: 'page', icon: '¶', label: 'Texte', hint: 'Un titre et un paragraphe', html: () => section('Texte', '    <h2>Un titre</h2>\n    <p>Écris ton texte ici : clique sur « T Écrire » puis dans le texte.</p>')},
        {key: 'cols', group: 'page', icon: '▥', label: 'Trois colonnes', hint: 'Trois cartes côte à côte (une seule sur téléphone)', html: () => section('Colonnes', `    <div class="colonnes">\n${[1, 2, 3].map(k => `      <div class="carte" data-lc-name="Carte ${k}">\n        <h3>Titre ${k}</h3>\n        <p>Quelques mots…</p>\n      </div>`).join('\n')}\n    </div>`)},
        {key: 'quote', group: 'page', icon: '❝', label: 'Citation', hint: 'Une phrase mise en valeur', html: () => section('Citation', '    <blockquote class="citation">\n      <p>« Ceux qui ne savent pas d’où ils viennent ne savent pas où ils vont. »</p>\n      <cite>— proverbe</cite>\n    </blockquote>')},
        {key: 'contact', group: 'page', icon: '✉', label: 'Contact', hint: 'Un bouton pour écrire un courriel', html: () => section('Contact', '    <h2>Nous écrire</h2>\n    <p>Une question, une photo, un souvenir à partager ?</p>\n    <p><a class="bouton" href="mailto:prenom.nom@exemple.fr">✉ Écrire un message</a></p>', 'section contact')},
        {key: 'footer', group: 'page', icon: '🔚', label: 'Pied de page', hint: 'En bas de chaque page', html: ctx => `<footer class="site-pied" data-lc-name="Pied de page">\n  <div class="conteneur">\n    <p>© ${year} ${esc(ctx.title || 'Mon site')} — fait avec LCNDA</p>\n  </div>\n</footer>`},
        {key: 'image', group: 'img', icon: '🖼', label: 'Image', hint: 'Une image de tes médias', ask: async () => { const l = await pickImages(false, 'L’image du site'); return l?.[0] ? {m: l[0]} : null; },
            html: (ctx, o) => section('Image', `    <figure class="image" data-lc-name="Image">\n      <img src="${esc(mediaSrc(o.m))}" alt="${esc(mediaAltOf(o.m))}">\n      <figcaption>${esc(o.m.title || '')}</figcaption>\n    </figure>`)},
        {key: 'gallery', group: 'img', icon: '🗂', label: 'Galerie', hint: 'Plusieurs images en vignettes', ask: async () => { const l = await pickImages(true, 'Les images de la galerie'); return l?.length ? {list: l} : null; },
            html: (ctx, o) => section('Galerie', `    <h2>Photos</h2>\n    <div class="galerie" data-lc-name="Galerie">\n${o.list.map(m => `      <figure>\n        <img src="${esc(mediaSrc(m))}" alt="${esc(mediaAltOf(m))}" loading="lazy">\n        <figcaption>${esc(m.title || '')}</figcaption>\n      </figure>`).join('\n')}\n    </div>`)},
        {key: 'slides', group: 'img', icon: '🎞️', label: 'Diaporama', hint: 'Des images qui défilent (‹ ›) ; sans script, elles glissent au doigt', ask: async () => { const l = await pickImages(true, 'Les images du diaporama'); return l?.length ? {list: l} : null; },
            html: (ctx, o) => section('Diaporama', `    <div class="lc-diaporama" data-lc-name="Diaporama" data-precedent="${esc(i18n('Image précédente'))}" data-suivant="${esc(i18n('Image suivante'))}">\n      <div class="lc-diapo-piste">\n${o.list.map(m => `        <figure class="lc-diapo">\n          <img src="${esc(mediaSrc(m))}" alt="${esc(mediaAltOf(m))}" loading="lazy">\n          <figcaption>${esc(m.title || '')}</figcaption>\n        </figure>`).join('\n')}\n      </div>\n    </div>`)},
        {key: 'video', group: 'media', icon: '🎬', label: 'Vidéo', hint: 'Une vidéo de tes médias (ou d’un fichier : 📁 Importer…), avec ses boutons lecture et plein écran', ask: async () => { const m = await pickMedia('video', 'La vidéo du site'); return m ? {m} : null; },
            html: (ctx, o) => section('Vidéo', `    <figure class="lc-video" data-lc-name="Vidéo">\n      <video controls preload="metadata" playsinline src="${esc(mediaSrc(o.m))}" title="${esc(o.m.title || '')}"${mediaOwnAlt(o.m) ? ` aria-label="${esc(mediaOwnAlt(o.m))}"` : ''}>\n        <a href="${esc(mediaSrc(o.m))}">${esc(i18n('Télécharger la vidéo'))}</a>\n      </video>\n      <figcaption>${esc(o.m.title || '')}</figcaption>\n    </figure>`)},
        {key: 'audio', group: 'media', icon: '🎧', label: 'Son', hint: 'Un son de tes médias (témoignage, chanson…), et ce qu’on y entend écrit dessous si tu veux', ask: async () => {
                const m = await pickMedia('audio', 'Le son du site'); if (!m) return null;
                const tr = await askLong({title: i18n('🎧 Ce qu’on entend (facultatif)'), message: i18n('Écris ou colle la transcription : elle sera sous le son, pour ceux qui ne peuvent pas l’écouter. Laisse vide si tu n’en veux pas.'), value: String(m.transcription || ''), okLabel: i18n('Ajouter le son')});
                return tr === null ? null : {m, tr}; },
            html: (ctx, o) => { const tr = o.trHtml || parasOf(o.tr); return section('Son', `    <figure class="lc-son" data-lc-name="Son">\n      <audio controls preload="metadata" src="${esc(mediaSrc(o.m))}" title="${esc(o.m.title || '')}"${mediaOwnAlt(o.m) ? ` aria-label="${esc(mediaOwnAlt(o.m))}"` : ''}>\n        <a href="${esc(mediaSrc(o.m))}">${esc(i18n('Télécharger le son'))}</a>\n      </audio>\n      <figcaption>${esc(o.m.title || '')}</figcaption>\n    </figure>${tr ? `\n    <details class="lc-transcription" data-lc-name="Transcription" open>\n      <summary>${esc(i18n('Ce qu’on entend'))}</summary>\n      ${tr}\n    </details>` : ''}`); }},
        {key: 'drawing', group: 'media', icon: '✒️', label: 'Dessin', hint: 'Un de tes dessins vectoriels, ou un SVG collé (sans script ni lien vers l’extérieur)', ask: async () => {
                const way = await chooseWay(i18n('✒️ Quel dessin ?'), [{key: 'mine', icon: '✒️', label: i18n('Un de mes dessins'), hint: i18n('Dessin vectoriel → mes dessins enregistrés')}, {key: 'paste', icon: '📋', label: i18n('Coller un SVG'), hint: i18n('Le code <svg>…</svg> d’un dessin')}]);
                if (!way) return null;
                const got = way === 'mine' ? await pickVectorSvg() : {svg: await askLong({title: i18n('📋 Coller un SVG'), message: i18n('Colle ici le code du dessin, de <svg> à </svg>. Les scripts et les liens vers l’extérieur sont retirés.'), placeholder: '<svg viewBox="0 0 100 100">…</svg>', okLabel: i18n('Ajouter le dessin'), rows: 12, mono: true}), name: ''};
                if (!got?.svg) return null;
                const svg = cleanSvg(got.svg, {name: got.name}); if (!svg) throw new Error(i18n('Ce n’est pas un dessin SVG lisible.'));
                return {svg, name: got.name}; },
            html: (ctx, o) => section('Dessin', `    <figure class="lc-dessin" data-lc-name="Dessin">\n      ${o.svg}\n      ${o.name ? `<figcaption>${esc(o.name)}</figcaption>` : '<figcaption></figcaption>'}\n    </figure>`)},
        {key: 'codediagram', group: 'media', icon: '📈', label: 'Diagramme en code', hint: 'Un schéma ou un graphique écrit en texte (Mermaid, Vega-Lite, Graphviz), figé en image dans la page', ask: async () => {
                const D = ext.siteDiagram; if (!D) return null;
                return await D.open() || null; },
            html: (ctx, o) => section('Diagramme en code', `    ${ext.siteDiagram.figureHtml(o)}`)},
        {key: 'document', group: 'media', icon: '📝', label: 'Document', hint: 'Un texte du Traitement de texte (une lettre, un récit), mis au propre pour la page', ask: async () => {
                const d = await pickTextDoc(); if (!d) return null;
                const html = cleanDocHtml(d.html); if (!html) throw new Error(i18n('Ce document est vide.'));
                return {html, name: d.name}; },
            html: (ctx, o) => section(o.name ? `Document ${o.name}` : 'Document', `    <article class="lc-document" data-lc-name="Document">\n${o.name ? `      <h2>${esc(o.name)}</h2>\n` : ''}      ${o.html}\n    </article>`)},
        {key: 'tree', group: 'genea', icon: '🌳', label: 'Arbre', hint: 'Les ancêtres d’une personne (2 à 5 générations)', ask: async () => { const p = await pickPerson('L’arbre de qui ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('tree', {person: o.p.id, gens: 4}, `Arbre ${deNom(o.p.name)}`, `L’arbre ${deNom(o.p.name)}`)},
        {key: 'person', group: 'genea', icon: '👤', label: 'Fiche', hint: 'Naissance, décès, parents, événements', ask: async () => { const p = await pickPerson('La fiche de qui ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('person', {person: o.p.id}, `Fiche ${deNom(o.p.name)}`, o.p.name)},
        {key: 'timeline', group: 'genea', icon: '📅', label: 'Frise', hint: 'Sa vie, année par année', ask: async () => { const p = await pickPerson('La frise de qui ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('timeline', {person: o.p.id}, `Frise ${deNom(o.p.name)}`, `La vie ${deNom(o.p.name)}`)},
        {key: 'map', group: 'genea', icon: '🗺', label: 'Carte', hint: 'Les lieux d’une personne (ou de ses ancêtres)', ask: async () => { const p = await pickPerson('La carte de qui ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('map', {person: o.p.id, scope: 'ancestors', gens: 6, fond: defaultFond(), vive: 0}, `Carte ${deNom(o.p.name)}`, `Les lieux ${deNom(o.p.name)} et de ses ancêtres`)},
        {key: 'mymap', group: 'genea', icon: '🗺', label: 'Une de mes cartes', hint: 'Une carte sur mesure (Carte → 🗺 Mes cartes), mise en image sans personne vivante ni fiche confidentielle', ask: async () => {
                const mc = window.LCNDA_EXT?.mesCartes, it = mc && await PK().openPicker?.({kind: 'custommap', title: 'Quelle carte ?'}); if (!it?.id) return null;
                const m = await mc.renderPng(it.id, {dpi: 150}); return m ? {m: {...m, title: String(it.title || m.title || 'Carte')}} : null; },
            html: (ctx, o) => section('Carte', `    <figure class="image" data-lc-name="Carte">\n      <img src="${esc(mediaSrc(o.m))}" alt="${esc(mediaAltOf(o.m))}">\n      <figcaption>${esc(o.m.title || '')}</figcaption>\n    </figure>`)},
        {key: 'diagram', group: 'genea', icon: '🏛️', label: 'Diagramme', hint: 'Un de tes diagrammes (Graphiques → Mes diagrammes), ou un nouveau ; redessiné à chaque ouverture, figé à l’export', ask: async () => { const d = await pickDiagram(); return d && {d}; },
            html: (ctx, o) => geneaBlock('diagram', {diagram: o.d.id}, `Diagramme ${o.d.name}`, o.d.name)},
        {key: 'chart', group: 'genea', icon: '📊', label: 'Chiffres', hint: 'Naissances par décennie, prénoms les plus portés', html: () => geneaBlock('chart', {chart: 'naissances'}, 'Chiffres de la famille', 'La famille en chiffres')},
        {key: 'photos', group: 'genea', icon: '📷', label: 'Photos d’une personne', hint: 'Ses photos publiables, toutes seules', ask: async () => { const p = await pickPerson('Les photos de qui ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('photos', {person: o.p.id, max: 12}, `Photos ${deNom(o.p.name)}`, `Les photos ${deNom(o.p.name)}`)},
        {key: 'place', group: 'genea', icon: '📍', label: 'Gens d’un lieu', hint: 'Qui est né, s’est marié ou est mort là', ask: async () => { const p = await pickPlace('Quel village, quelle ville ?'); return p && {p}; },
            html: (ctx, o) => geneaBlock('place', {place: o.p.id}, `Gens ${deNom(o.p.name)}`, `Les nôtres à ${o.p.name}`)},
    ];
    const GROUPS = [['page', 'La page'], ['img', 'Images'], ['media', 'Vidéo, son, dessin et texte'], ['genea', 'Ma généalogie (rempli tout seul)']];

    /* ═════ Les modèles de sites ═════ */
    const theme = (o = {}) => ({primary: '#7a2a2a', accent: '#c8a45c', bg: '#fbf8f3', text: '#2b2420', font: 'Georgia', headFont: 'Georgia', width: 1100, radius: 8, size: 17, ...o});
    const page = (name, slug, parts) => ({name, slug, html: parts.join('\n\n') + '\n', title: '', desc: ''});
    const B = key => BLOCKS.find(b => b.key === key);
    const H = (key, ctx, o) => B(key).html(ctx, o);
    const rootPerson = async () => {
        const id = Number(A()?.sosaRootId?.() || A()?.state?.bootstrap?.startPersonId || 0);
        if (id) { try { const r = await A().api('person', {id}); const p = r.person || r; const name = ndName(p, [p.first_name, p.last_name].filter(Boolean).join(' ').trim()); if (name) return {id, name}; } catch (_) {} }
        return pickPerson('De quelle famille parle le site ? (la personne de départ)');
    };
    const TEMPLATES = [
        {key: 'blank', icon: '⬜', name: 'Page vide', hint: 'Un en-tête, un texte, un pied de page : à toi de jouer', make: async () => {
            const ctx = {title: 'Mon site'};
            return {settings: {title: 'Mon site', tpl: 'blank'}, theme: theme(), css: BASE_CSS, js: '', pages: [page('Accueil', 'index', [H('header', ctx), H('text', ctx), H('footer', ctx)])]};
        }},
        {key: 'famille', icon: '👪', name: 'Ma famille', hint: 'Accueil, notre arbre, la famille en chiffres, nous écrire', make: async () => {
            const p = await rootPerson(); if (!p) return null;
            const last = p.name.split(/\s+/).pop(); const title = `La famille ${last}`; const ctx = {title};
            return {settings: {title, tpl: 'famille', desc: `Le site de la famille ${last} : son histoire, son arbre, ses photos.`}, theme: theme(), css: BASE_CSS, js: '', pages: [
                page('Accueil', 'index', [H('header', ctx), H('hero', ctx).replace('Une phrase pour dire de quoi parle ce site.', () => `Notre histoire, nos ancêtres, nos photos : bienvenue chez les ${esc(last)}.`), H('text', ctx).replace('Un titre', 'Notre histoire'), H('chart', ctx), H('footer', ctx)]),
                page('Notre arbre', 'arbre', [H('header', ctx), H('tree', ctx, {p}), H('footer', ctx)]),
                page('Photos', 'photos', [H('header', ctx), H('photos', ctx, {p}), H('footer', ctx)]),
                page('Nous écrire', 'contact', [H('header', ctx), H('contact', ctx), H('footer', ctx)]),
            ]};
        }},
        {key: 'ancetre', icon: '🧓', name: 'Mon ancêtre', hint: 'Sa fiche, sa vie en frise, son arbre, ses lieux, ses photos', make: async () => {
            const p = await pickPerson('Quel ancêtre ?'); if (!p) return null;
            const title = p.name; const ctx = {title};
            return {settings: {title, tpl: 'ancetre', desc: `La vie ${deNom(p.name)}.`}, theme: theme({primary: '#2f4f6f', accent: '#b98b4e', bg: '#f7f5f0'}), css: BASE_CSS, js: '', pages: [
                page('Sa vie', 'index', [H('header', ctx), H('hero', ctx).replace('Une phrase pour dire de quoi parle ce site.', 'Ce que nous savons de sa vie, acte après acte.'), H('person', ctx, {p}), H('timeline', ctx, {p}), H('footer', ctx)]),
                page('Son arbre', 'arbre', [H('header', ctx), H('tree', ctx, {p}), H('footer', ctx)]),
                page('Ses lieux', 'lieux', [H('header', ctx), H('map', ctx, {p}), H('footer', ctx)]),
                page('Photos', 'photos', [H('header', ctx), H('photos', ctx, {p}), H('footer', ctx)]),
            ]};
        }},
        {key: 'village', icon: '🏘', name: 'Mon village', hint: 'Le village, son histoire, les familles qui y ont vécu', make: async () => {
            const pl = await pickPlace('Quel village ?'); if (!pl) return null;
            const name = pl.name.split(',')[0].trim(); const title = name; const ctx = {title};
            return {settings: {title, tpl: 'village', desc: `${name} : son histoire et ses familles.`}, theme: theme({primary: '#3d5a2a', accent: '#c9a227', bg: '#f8f7f1'}), css: BASE_CSS, js: '', pages: [
                page('Le village', 'index', [H('header', ctx), H('hero', ctx).replace('Une phrase pour dire de quoi parle ce site.', () => `L’histoire ${deNom(esc(name))} et des familles qui y ont vécu.`), H('text', ctx).replace('Un titre', () => `${esc(name)} autrefois`), H('place', ctx, {p: pl}), H('footer', ctx)]),
                page('Son histoire', 'histoire', [H('header', ctx), H('text', ctx).replace('Un titre', 'Les grandes dates'), H('quote', ctx), H('footer', ctx)]),
                page('Nous écrire', 'contact', [H('header', ctx), H('contact', ctx), H('footer', ctx)]),
            ]};
        }},
        {key: 'artiste', icon: '🎨', name: 'Portfolio d’artiste', hint: 'Présentation, œuvres en galerie, expositions, contact', make: async () => {
            const title = 'Mon atelier'; const ctx = {title};
            return {settings: {title, tpl: 'artiste', desc: 'Peintures, dessins, sculptures : le portfolio de l’atelier.'}, theme: theme({primary: '#1f1f1f', accent: '#d4553a', bg: '#faf9f7', text: '#1f1f1f', font: 'Helvetica Neue', headFont: 'Didot', radius: 2}), css: BASE_CSS, js: '', pages: [
                page('Accueil', 'index', [H('header', ctx), H('hero', ctx).replace('Une phrase pour dire de quoi parle ce site.', 'Peintures, dessins et carnets de voyage.'), H('cols', ctx).replace('Titre 1', 'Peinture').replace('Titre 2', 'Dessin').replace('Titre 3', 'Carnets'), H('footer', ctx)]),
                page('Œuvres', 'oeuvres', [H('header', ctx), H('text', ctx).replace('Un titre', 'Les œuvres').replace('Écris ton texte ici : clique sur « T Écrire » puis dans le texte.', 'Ajoute une galerie : panneau ＋ Blocs → 🗂 Galerie.'), H('footer', ctx)]),
                page('Expositions', 'expositions', [H('header', ctx), section('Expositions', `    <h2>Expositions</h2>\n    <ul>\n      <li><b>${year}</b> — Galerie du Port, Bordeaux</li>\n      <li><b>${year - 1}</b> — Salon d’automne</li>\n    </ul>`), H('footer', ctx)]),
                page('Contact', 'contact', [H('header', ctx), H('contact', ctx), H('footer', ctx)]),
            ]};
        }},
    ];

    /* ═════ Le DOM d'une page, hors de l'app (DOMParser : rien ne s'exécute) ═════ */
    const parse = html => new DOMParser().parseFromString(`<!doctype html><html><head></head><body>${html}</body></html>`, 'text/html');
    const elByPath = (doc, path) => { let el = doc.body; for (const k of path || []) { el = el?.children?.[k]; if (!el) return null; } return el; };
    const pathOf = el => { const p = []; while (el && el.parentElement && el.tagName !== 'BODY') { p.unshift([...el.parentElement.children].indexOf(el)); el = el.parentElement; } return p; };
    const blockAttrs = el => { const o = {kind: el.getAttribute('data-lc-block') || ''}; [...el.attributes].forEach(a => { const m = /^data-([a-z][a-z0-9-]*)$/.exec(a.name); if (m && m[1] !== 'lc-block' && m[1] !== 'lc-name' && m[1] !== 'cadre') o[m[1]] = a.value; }); return o; };
    const blockKey = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
    /** où poser un bloc : après l'élément choisi (remonté jusqu'au corps ou au <main>), sinon avant le pied de page, sinon à la fin */
    function insertHtml(html, blockHtml, {path = null, where = 'after'} = {}) {
        const doc = parse(html);
        const tpl = doc.createElement('template'); tpl.innerHTML = `\n\n${blockHtml}${where === 'before' ? '\n\n' : ''}`;
        const first = tpl.content.firstElementChild;
        let ref = path ? elByPath(doc, path) : null;
        while (ref && ref.parentElement && !/^(BODY|MAIN)$/.test(ref.parentElement.tagName)) ref = ref.parentElement;
        if (ref && ref.parentElement) ref.parentElement.insertBefore(tpl.content, where === 'before' ? ref : ref.nextSibling);
        else { const foot = [...doc.body.children].reverse().find(e => e.tagName === 'FOOTER'); if (foot) { tpl.innerHTML = `${blockHtml}\n\n`; const f2 = tpl.content.firstElementChild; doc.body.insertBefore(tpl.content, foot); return {html: doc.body.innerHTML, path: f2 ? pathOf(f2) : null}; } doc.body.appendChild(tpl.content); }
        return {html: doc.body.innerHTML, path: first ? pathOf(first) : null};
    }

    /* ═════ Le pont : le script posé dans l'aperçu isolé (iframe sandbox, origine opaque) ═════ */
    // Il ne voit que le site ; il parle à l'éditeur par postMessage ; l'éditeur vérifie que le message vient bien de l'aperçu.
    const BRIDGE = String.raw`(function(){'use strict';
var mode='select',sel=null,edit=null,hov=null,T=0,dropAt=null,mv=null,skipClick=false;var H=document.documentElement,B=document.body;
var ov=document.createElement('div');ov.id='lcb-ov';ov.innerHTML='<div class="lcb-hov"><span></span></div><div class="lcb-sel"><span></span></div><div class="lcb-drop"></div>';H.appendChild(ov);
var bh=ov.children[0],bs=ov.children[1],bd=ov.children[2];
function send(m){m.lcSite=1;try{parent.postMessage(m,'*');}catch(e){}}
function path(el){var p=[];while(el&&el!==B&&el.parentElement){p.unshift(Array.prototype.indexOf.call(el.parentElement.children,el));el=el.parentElement;}return el===B?p:null;}
function byPath(p){var el=B;for(var i=0;i<(p||[]).length;i++){el=el&&el.children[p[i]];if(!el)return null;}return el;}
function root(el){if(!el||el.nodeType!==1)return null;if(ov.contains(el))return null;var b=el.closest('[data-lc-block],.lc-code-diagramme');if(b)return b;return B.contains(el)&&el!==B?el:null;}
function label(el){var s=el.tagName.toLowerCase();if(el.id)s+='#'+el.id;var c=(el.getAttribute('class')||'').trim();if(c)s+='.'+c.split(/\s+/).slice(0,3).join('.');var n=el.getAttribute('data-lc-name');return n?n+' · '+s:s;}
function box(b,el){if(!el){b.style.display='none';return;}var r=el.getBoundingClientRect();b.style.display='block';b.style.left=(r.left+scrollX)+'px';b.style.top=(r.top+scrollY)+'px';b.style.width=r.width+'px';b.style.height=r.height+'px';b.firstChild.textContent=label(el);b.classList.toggle('is-low',r.top<22);}
function info(el){var cs=getComputedStyle(el);return{path:path(el),tag:el.tagName.toLowerCase(),id:el.id||'',cls:(el.getAttribute('class')||'').trim(),name:el.getAttribute('data-lc-name')||'',block:el.getAttribute('data-lc-block')||'',text:(el.textContent||'').replace(/\s+/g,' ').trim().slice(0,90),
 attrs:[].slice.call(el.attributes).map(function(a){return [a.name,a.value];}).filter(function(a){return !/^(class|id|style|contenteditable|spellcheck|draggable|data-lc|data-lcb)/.test(a[0]);}).slice(0,40),src:el.getAttribute('src')||'',href:el.getAttribute('href')||'',alt:el.getAttribute('alt')||'',style:el.getAttribute('style')||'',kids:el.children.length,
 cs:{color:cs.color,bg:cs.backgroundColor,font:cs.fontFamily,size:cs.fontSize,weight:cs.fontWeight,align:cs.textAlign,mt:cs.marginTop,mr:cs.marginRight,mb:cs.marginBottom,ml:cs.marginLeft,pt:cs.paddingTop,pr:cs.paddingRight,pb:cs.paddingBottom,pl:cs.paddingLeft,radius:cs.borderTopLeftRadius,maxw:cs.maxWidth}};}
function select(el,scroll){sel=el;box(bs,el);if(el&&scroll){var r=el.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)el.scrollIntoView({block:'center'});setTimeout(function(){box(bs,el);},60);}}
var TEXTY='p,h1,h2,h3,h4,h5,h6,li,a,span,blockquote,figcaption,td,th,cite,small,strong,em,b,i,label,dt,dd,button,q,time,address';
function serialize(){var c=B.cloneNode(true);c.querySelectorAll('script[data-lcb]').forEach(function(e){e.remove();});c.querySelectorAll('[contenteditable]').forEach(function(e){e.removeAttribute('contenteditable');});c.querySelectorAll('[data-lc-block]').forEach(function(e){e.innerHTML='';});c.querySelectorAll('[spellcheck]').forEach(function(e){e.removeAttribute('spellcheck');});return c.innerHTML;}
function stopEdit(){if(!edit)return;edit.removeAttribute('contenteditable');edit.removeAttribute('spellcheck');edit=null;}
document.addEventListener('mousemove',function(e){if(mode==='play'){box(bh,null);return;}var el=root(e.target);if(el!==hov){hov=el;box(bh,el&&el!==sel?el:null);}},true);
document.addEventListener('mouseleave',function(){hov=null;box(bh,null);});
document.addEventListener('click',function(e){
 if(skipClick){skipClick=false;e.preventDefault();e.stopPropagation();return;}
 if(e.target.closest&&e.target.closest('.lc-carte-vive button'))return; // ＋ − de la carte interactive : ils marchent aussi ici
 var a=e.target.closest&&e.target.closest('a[href]');
 if(mode==='play'){if(!a)return;var h=a.getAttribute('href')||'';var m=/^([a-z0-9-]+)\.(?:html|php)(#.*)?$/i.exec(h);if(m){e.preventDefault();send({type:'goto',slug:m[1]});return;}if(h.charAt(0)==='#')return;e.preventDefault();send({type:'external',href:h.slice(0,300)});return;}
 if(edit&&edit.contains(e.target))return;
 e.preventDefault();e.stopPropagation();var el=root(e.target);if(!el)return;
 if(mode==='text'&&el.matches(TEXTY)&&!el.closest('[data-lc-block]')){stopEdit();edit=el;el.setAttribute('contenteditable','true');el.setAttribute('spellcheck','true');el.focus();}
 else stopEdit();
 select(el);send({type:'select',info:info(el)});},true);
document.addEventListener('dblclick',function(e){if(mode!=='select')return;var el=root(e.target);if(el&&el.matches(TEXTY)&&!el.closest('[data-lc-block]')){send({type:'want-text'});}},true);
document.addEventListener('submit',function(e){e.preventDefault();},true);
// déplacer un élément à la souris : on le prend, une ligne bleue montre où il ira (avant, après, ou dedans en pointillés)
var BOXY='section,div,main,nav,header,footer,article,aside,ul,ol,figure,blockquote,form,table';
function moveTarget(e){var p=document.elementFromPoint(e.clientX,e.clientY);if(!p||ov.contains(p))return null;var t=root(p);if(!t||!mv||t===mv.el||mv.el.contains(t))return null;var r=t.getBoundingClientRect();
 var inside=t.matches(BOXY)&&!t.matches('[data-lc-block]')&&e.clientY>r.top+r.height*.28&&e.clientY<r.bottom-r.height*.28&&r.height>24;
 return{el:t,r:r,where:inside?'inside':(e.clientY<r.top+r.height/2?'before':'after')};}
document.addEventListener('mousedown',function(e){if(mode!=='select'||e.button!==0||edit)return;if(e.target.closest&&e.target.closest('.lc-carte-vive'))return;var el=root(e.target);if(!el)return;mv={el:el,x:e.clientX,y:e.clientY,on:false,t:null};},true);
document.addEventListener('mousemove',function(e){if(!mv)return;if(!mv.on){if(Math.abs(e.clientX-mv.x)+Math.abs(e.clientY-mv.y)<7)return;mv.on=true;H.classList.add('lcb-moving');select(mv.el,false);}
 e.preventDefault();var t=moveTarget(e);mv.t=t;if(!t){bd.style.display='none';return;}bd.style.display='block';bd.classList.toggle('is-in',t.where==='inside');bd.style.left=(t.r.left+scrollX)+'px';bd.style.width=t.r.width+'px';
 if(t.where==='inside'){bd.style.top=(t.r.top+scrollY)+'px';bd.style.height=t.r.height+'px';}else{bd.style.height='';bd.style.top=((t.where==='before'?t.r.top:t.r.bottom)+scrollY-2)+'px';}},true);
document.addEventListener('mouseup',function(e){if(!mv)return;var m=mv;mv=null;H.classList.remove('lcb-moving');bd.style.display='none';bd.classList.remove('is-in');if(!m.on)return;skipClick=true;setTimeout(function(){skipClick=false;},300);
 if(m.t){var from=path(m.el),to=path(m.t.el);if(from&&to)send({type:'move',from:from,to:to,where:m.t.where});}},true);
document.addEventListener('input',function(){if(mode==='play')return;clearTimeout(T);T=setTimeout(function(){send({type:'html',html:serialize(),sel:sel?path(sel):null});box(bs,sel);},280);},true);
document.addEventListener('keydown',function(e){if(e.altKey&&!edit&&sel&&mode!=='play'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();send({type:'key',key:e.key==='ArrowUp'?'moveup':'movedown'});return;}
 if(e.key==='Escape'&&edit){stopEdit();send({type:'html',html:serialize(),sel:sel?path(sel):null});return;}
 if((e.metaKey||e.ctrlKey)&&/^[szy]$/i.test(e.key)&&!edit){e.preventDefault();send({type:'key',key:e.key.toLowerCase(),shift:e.shiftKey});}
 if(!edit&&mode!=='play'&&sel&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();send({type:'key',key:'delete'});}},true);
addEventListener('scroll',function(){box(bs,sel);box(bh,null);},{passive:true});addEventListener('resize',function(){box(bs,sel);});
function dropTarget(e){var el=document.elementFromPoint(e.clientX,e.clientY);if(!el||ov.contains(el))return null;while(el&&el.parentElement&&!/^(BODY|MAIN)$/.test(el.parentElement.tagName))el=el.parentElement;if(!el||el===B||el===H)return null;var r=el.getBoundingClientRect();return{el:el,where:e.clientY<r.top+r.height/2?'before':'after',r:r};}
document.addEventListener('dragover',function(e){if(mode==='play')return;e.preventDefault();var t=dropTarget(e);dropAt=t;if(!t){bd.style.display='none';return;}bd.style.display='block';bd.style.left=(t.r.left+scrollX)+'px';bd.style.width=t.r.width+'px';bd.style.top=((t.where==='before'?t.r.top:t.r.bottom)+scrollY-2)+'px';},true);
document.addEventListener('dragleave',function(e){if(e.target===H||e.target===B)bd.style.display='none';},true);
document.addEventListener('drop',function(e){if(mode==='play')return;e.preventDefault();bd.style.display='none';var t=dropAt||dropTarget(e);send({type:'drop',path:t?path(t.el):null,where:t?t.where:'after'});},true);
addEventListener('message',function(e){if(e.source!==parent)return;var m=e.data||{};
 if(m.type==='set'){stopEdit();var y=scrollY;B.innerHTML=m.html;scrollTo(0,y);sel=m.sel?byPath(m.sel):null;select(sel,false);if(m.mode)mode=m.mode;if(window.LCNDA_CARTE_VIVE)window.LCNDA_CARTE_VIVE();}
 else if(m.type==='css'){var s=document.getElementById('lcb-user');if(s)s.textContent=m.css;var t=document.getElementById('lcb-theme');if(t&&typeof m.theme==='string')t.textContent=m.theme;setTimeout(function(){select(sel,false);},30);}
 else if(m.type==='mode'){mode=m.mode;stopEdit();H.classList.toggle('lcb-text',mode==='text');H.classList.toggle('lcb-play',mode==='play');box(bh,null);}
 else if(m.type==='select'){var el=m.path?byPath(m.path):null;select(el,true);if(el&&m.report)send({type:'select',info:info(el)});}
 else if(m.type==='info'){if(sel)send({type:'select',info:info(sel)});}
 else if(m.type==='attr'){var ae=byPath(m.path);if(ae&&/^(style|class|id|data-lc-name|alt|href|src|title)$/.test(m.name)){if(m.value===null)ae.removeAttribute(m.name);else ae.setAttribute(m.name,String(m.value));}select(sel,false);}
});
H.classList.toggle('lcb-text',mode==='text');send({type:'ready',h:document.documentElement.scrollHeight});
})();`;
    const BRIDGE_CSS = `#lcb-ov{position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none}
#lcb-ov>div{position:absolute;display:none;box-sizing:border-box}
.lcb-hov{outline:1.5px dashed #055dff;outline-offset:-1px;background:rgba(5,93,255,.04)}
.lcb-sel{outline:2px solid #055dff;outline-offset:-1px}
#lcb-ov span{position:absolute;left:-2px;top:-21px;font:600 11px/1 system-ui,sans-serif;background:#055dff;color:#fff;padding:4px 6px;border-radius:3px 3px 0 0;white-space:nowrap;max-width:420px;overflow:hidden;text-overflow:ellipsis}
#lcb-ov .is-low span{top:0;border-radius:0 0 3px 0}
.lcb-hov span{background:#5b7cc9}
.lcb-drop{height:4px;background:#055dff;border-radius:2px;box-shadow:0 0 0 2px rgba(255,255,255,.8)}
.lcb-drop.is-in{background:rgba(5,93,255,.06);outline:2px dashed #055dff;outline-offset:-2px;box-shadow:none}
html.lcb-moving,html.lcb-moving *{cursor:grabbing!important;user-select:none!important}
html.lcb-text [contenteditable]{outline:2px solid #12a150!important;outline-offset:2px;cursor:text}
html:not(.lcb-play) a,html:not(.lcb-play) button{cursor:default}
html.lcb-text body :is(p,h1,h2,h3,h4,h5,h6,li,a,span,blockquote,figcaption,td,th,cite):not([data-lc-block] *){cursor:text}`;

    /* 🧾 La console de l'aperçu (▶ Tester seulement) : console.log/warn/error, erreurs et promesses rejetées de tes scripts,
     * envoyées à l'éditeur comme du texte (montré avec textContent) ; la ligne est celle de la page de l'aperçu, l'éditeur la ramène à ton fichier. */
    const CONSOLE_HOOK = String.raw`(function(){'use strict';var n=0,P=parent;
function where(){try{var s=String(new Error().stack||'').split('\n'),re=/:(\d+):(\d+)\)?\s*$/;for(var i=3;i<s.length;i++){var m=re.exec(s[i]);if(m)return[+m[1],+m[2]];}}catch(e){}return[0,0];}
function one(x){if(typeof x==='string')return x;if(x instanceof Error)return x.name+': '+x.message;if(x&&x.nodeType===1)return '<'+x.nodeName.toLowerCase()+(x.id?'#'+x.id:'')+'>';try{var j=JSON.stringify(x);return j===undefined?String(x):j;}catch(e){return String(x);}}
function txt(a){return Array.prototype.map.call(a,one).join(' ');}
function send(level,text,line,col,kind){if(++n>300)return;try{P.postMessage({lcSite:1,type:'console',level:level,text:String(text).slice(0,2000),line:line|0,col:col|0,kind:kind||''},'*');}catch(e){}}
['log','info','warn','error','debug'].forEach(function(k){var o=console[k];console[k]=function(){var w=where();send(k,txt(arguments),w[0],w[1]);try{return o.apply(console,arguments);}catch(e){}};});
addEventListener('error',function(e){if(e&&e.message)send('error',e.message,e.lineno,e.colno);});
addEventListener('unhandledrejection',function(e){var r=e&&e.reason;send('error',one(r),0,0,'rejection');});
})();`;

    ext.siteKit = {BLOCKS, GROUPS, TEMPLATES, BASE_CSS, BRIDGE, BRIDGE_CSS, parse, elByPath, pathOf, blockAttrs, blockKey, insertHtml, pickPerson, pickPlace, pickImages, pickDiagram, defaultFond, mediaSrc, esc, cleanSvg, cleanDocHtml, parasOf, pickMedia, CONSOLE_HOOK};
})();
