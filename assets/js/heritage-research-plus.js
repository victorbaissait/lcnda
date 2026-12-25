/**
 * 📚 Atelier de recherche, la suite (maquette VALIDÉE : docs/design/atelier-recherche-suite.html) — les 20 idées, posées sur
 * l'Atelier (heritage-research.js) par ses crochets : ext.atelierCore (l'intérieur), ext.atelierAfterDraw (après chaque dessin),
 * ext.atelierCiteAs (le style de citation), ext.atelierPdfHits (la recherche dans les PDF), ext.atelierFormHook (le formulaire).
 *
 *  🧰 Outils ▾ (en tête du projet) : 🔍 chercher dans les PDF · 📎 rattacher des PDF en lot · 📋 coller une bibliographie ·
 *     👯 doublons · 🕸 carte des liens · 🏛 visite aux archives · 📅 rétroplanning · 📊 mes lectures · 🧑‍🏫 copie pour un relecteur ·
 *     ⤒ remarques du relecteur · 🏷 gérer les étiquettes · 📤 renvoyer vers Zotero (si allumé) · 🎨 style de citation et réglages
 *  Le détail d'une référence : 📄 lire le PDF (🖍 ❝ citation, 📝 note, page gardée), 🔎 compléter par DOI ou ISBN,
 *     📑 fiche de lecture, 🔗 source de la généalogie (« citée dans N fiches »), 💡 références voisines.
 *  Le traitement de texte : Insertion → « ❝ Citer une référence de l’Atelier » (note + bibliographie dans le style du projet).
 *
 *  Le calcul : app-research-plus-core.js ; le serveur : lib/atelier_plus.php. Réglages : localStorage « genealogie-atelier-suite »
 *  (copié dans la base avec les autres, app.js SITE_DEFAULT_KEYS) ; la dernière page lue : « lcnda-atelier-pdfpos » (cet ordinateur).
 *  Mode consultation, invités : on lit, on cherche, on imprime ; rien ne s'écrit et rien ne part sur internet.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = () => ext.atelierCore;
    const X = () => window.LCNDA_ATELIER_SUITE;
    const UI = () => window.LCNDA_UI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const sget = (op, q = {}) => api('atelier_suite', {op, ...q});
    const spost = (op, body = {}) => post('atelier_suite_write', {op, ...body});
    const dialog = o => ext.openDialog(o);
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? many : one}`);
    const RO = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const pid = () => Number(C()?.P()?.project?.id || 0);
    const P = () => C().P();
    const refs = () => C().live().filter(i => i.type === 'reference');
    const isPdf = m => /\.pdf$/i.test(m?.filename || '') || (m?.media_type || '') === 'pdf';
    const reloadKeep = () => C().reload(true);

    /* ─────────── réglages (par projet) ─────────── */
    const KEY = 'genealogie-atelier-suite';
    const readCfg = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const writeCfg = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} };
    const cfgPart = (part, p = pid()) => { const o = readCfg(); return (o[part] && o[part][p]) || {}; };
    const setCfgPart = (part, val, p = pid()) => { const o = readCfg(); o[part] = o[part] || {}; o[part][p] = val; writeCfg(o); };
    const styleOf = p => readCfg().style?.[p] || 'fr';
    const zoteroOn = () => !!readCfg().zotero;
    const tagStyles = () => cfgPart('tags');
    const POS_KEY = 'lcnda-atelier-pdfpos';
    const lastPage = mid => { try { return Number(JSON.parse(localStorage.getItem(POS_KEY) || '{}')[mid]) || 1; } catch (_) { return 1; } };
    const setLastPage = (mid, n) => { try { const o = JSON.parse(localStorage.getItem(POS_KEY) || '{}') || {}; o[mid] = n; localStorage.setItem(POS_KEY, JSON.stringify(o)); } catch (_) {} };

    /* ═════════ 🎨 le style de citation du projet ═════════ */
    ext.atelierCiteAs = (i, html) => {
        const p = pid(); if (!p || !X()) return null;
        const s = styleOf(p); if (s === 'fr') return null;
        return X().formatRef(s, i, html === 'md' ? 'md' : !!html);
    };

    /* ═════════ 🔍 les PDF dans la recherche de la liste ═════════ */
    let hits = {pid: 0, q: '', set: null}, hitsTimer = 0;
    ext.atelierPdfHits = q => {
        q = String(q || '').trim(); const p = pid();
        if (q.length < 2 || !p) return null;
        if (hits.pid === p && hits.q === q) return hits.set;
        if (!state.status || !state.status.indexed?.length) return null; // aucun PDF lu : rien à chercher
        clearTimeout(hitsTimer);
        hitsTimer = setTimeout(async () => {
            try { const r = await sget('pdf_search', {project_id: p, q}); hits = {pid: p, q, set: new Set((r.hits || []).map(h => Number(h.item_id)))};
                if (hits.set.size && pid() === p && C().st().q === q) C().render(); } catch (_) {}
        }, 250);
        return null;
    };

    /* ─────────── ce qui vient du serveur, pour le projet ouvert ─────────── */
    const state = {pid: 0, P: null, status: null, links: null, reviews: null, loading: false};
    async function loadServer(force = false) {
        const p = pid(); if (!p) return;
        if (!force && state.pid === p && (state.loading || state.status)) return;
        Object.assign(state, {pid: p, loading: true});
        try {
            const [status, links, reviews] = await Promise.all([sget('pdf_status', {project_id: p}), sget('source_links', {project_id: p}), sget('reviews', {project_id: p})]);
            if (pid() !== p) return;
            Object.assign(state, {status, links: links.links || {}, reviews: reviews.reviews || []});
            const root = document.querySelector('.h-at-open'); if (root) decorateDetail(root);
        } catch (_) { state.status = {indexed: []}; state.links = {}; state.reviews = []; }
        finally { state.loading = false; }
    }

    /* ═════════ après chaque dessin du projet ═════════ */
    ext.atelierAfterDraw = root => {
        if (!root || !C() || !X()) return;
        if (state.pid !== pid()) { state.status = null; state.links = null; state.reviews = null; hits = {pid: 0, q: '', set: null}; }
        seedFiche();
        if (state.P !== P()) { const first = state.pid !== pid() || !state.status; state.P = P(); loadServer(!first); } // le projet relu (après une modification) : les liens, remarques, PDF lus aussi
        const head = root.querySelector('.h-at-head-actions');
        if (head && !head.querySelector('[data-atp-tools]')) head.insertAdjacentHTML('afterbegin', toolsMenu());
        decorateTags(root);
        decorateDetail(root);
    };
    const MENU = [
        ['pdfsearch', '🔍', 'Chercher dans les PDF…', false], ['attach', '📎', 'Rattacher des PDF en lot…', true], ['paste', '📋', 'Coller une bibliographie…', true],
        ['dups', '👯', 'Chercher les doublons…', false], ['map', '🕸', 'Carte des liens', false], ['visit', '🏛', 'Préparer une visite aux archives', false],
        ['retro', '📅', 'Rétroplanning…', true], ['reading', '📊', 'Mes lectures', false], ['review', '🧑‍🏫', 'Copie pour un relecteur…', false],
        ['reviewin', '⤒', 'Importer les remarques du relecteur…', true], ['tags', '🏷', 'Gérer les étiquettes…', true], ['zotero', '📤', 'Renvoyer vers Zotero…', true], ['style', '🎨', 'Style de citation et réglages…', false],
    ];
    function toolsMenu() {
        const ro = RO();
        return `<span class="h-atp-tools"><button type="button" class="button small secondary" data-atp-tools aria-expanded="false">🧰 ${esc(T('Outils'))} ▾</button><span class="h-atp-menu" hidden>${MENU.filter(([k, , , w]) => !(w && ro) && (k !== 'zotero' || zoteroOn())).map(([k, ic, l]) => `<button type="button" data-atp="${k}">${ic} ${esc(T(l))}</button>`).join('')}</span></span>`;
    }

    /* ═════════ 🏷 étiquettes en couleur, avec un emoji et une touche ═════════ */
    function tagDeco(el, t) {
        const s = tagStyles()[t]; if (!s) return;
        if (s.color) { el.style.setProperty('--atp-tag', s.color); el.classList.add('h-atp-tagc'); }
        if (s.emoji && !el.dataset.atpEmoji) { el.dataset.atpEmoji = '1'; el.insertAdjacentText('afterbegin', s.emoji + ' '); }
        if (s.key) el.title = (el.title ? el.title + ' · ' : '') + T('touche {k}', {k: s.key.toUpperCase()});
    }
    function decorateTags(root) {
        root.querySelectorAll('[data-at-tag]').forEach(b => tagDeco(b, b.dataset.atTag));
        root.querySelectorAll('.h-at-dtags .h-at-tag').forEach(b => { const t = b.querySelector('[data-at-untag]')?.dataset.atUntag; if (t) tagDeco(b, t); });
        root.querySelectorAll('.h-at-rowtags > *').forEach(b => tagDeco(b, b.textContent.trim()));
        const box = root.querySelector('.h-at-tags');
        if (box && !RO() && !box.querySelector('[data-atp="tags"]')) box.insertAdjacentHTML('beforeend', `<button type="button" class="link-button h-atp-tagmanage" data-atp="tags">✎ ${esc(T('Gérer les étiquettes'))}</button>`);
    }
    // une touche posée sur une étiquette : elle se met (ou s'enlève) sur les éléments choisis
    document.addEventListener('keydown', async e => {
        if (e.ctrlKey || e.metaKey || e.altKey || RO() || !C() || !document.querySelector('.h-at-open')) return;
        if (e.target.closest?.('input, textarea, select, [contenteditable="true"], dialog')) return;
        const k = String(e.key || '').toLowerCase(); if (!X().tagKeyOk(k)) return;
        const styles = tagStyles(), tag = Object.keys(styles).find(t => (styles[t].key || '').toLowerCase() === k); if (!tag) return;
        const sel = C().st().sel.map(Number).filter(Boolean); if (!sel.length) return;
        e.preventDefault();
        const items = sel.map(id => P().byId.get(id)).filter(Boolean), all = items.every(i => (i.tags || []).includes(tag));
        const ids = items.filter(i => all || !(i.tags || []).includes(tag)).map(i => Number(i.id));
        const act = all ? 'untag' : 'tag', back = all ? 'tag' : 'untag';
        try { await post('atelier_items_action', {project_id: pid(), ids, action: act, tag}); await reloadKeep();
            undoToast(all ? T('Étiquette « {t} » retirée de {n}.', {t: tag, n: plural(ids.length, 'élément', 'éléments')}) : T('Étiquette « {t} » posée sur {n}.', {t: tag, n: plural(ids.length, 'élément', 'éléments')}),
                {undo: async () => { await post('atelier_items_action', {project_id: pid(), ids, action: back, tag}); await reloadKeep(); }});
        } catch (error) { toast(error.message, 'error'); }
    });

    /* ═════════ le détail d'un élément ═════════ */
    function decorateDetail(root) {
        const box = root.querySelector('.h-at-detail'); if (!box) return;
        box.querySelector('.h-atp-detail')?.remove();
        const v = C().st(); if (v.sel.length !== 1) return;
        const i = P().byId.get(Number(v.sel[0])); if (!i || Number(i.trashed)) return;
        const ro = RO(), parts = [];
        const pdfs = (i.media || []).filter(isPdf);
        if (pdfs.length) parts.push(`<div class="h-atp-row">${pdfs.map(m => `<button type="button" class="button small" data-atp="read" data-item="${i.id}" data-media="${m.id}">📄 ${esc(T('Lire', {ctx: 'texte'}))} ${esc((m.title || m.filename || '').slice(0, 40))}${lastPage(m.id) > 1 ? ` <small>(${esc(T('p. {n}', {n: String(lastPage(m.id))}))})</small>` : ''}</button>`).join('')}</div>`);
        if (i.type === 'reference') {
            const d = i.data || {};
            const acts = [];
            if (!ro) acts.push(`<button type="button" class="button small secondary" data-atp="lookup" data-item="${i.id}" title="${esc(T('Crossref (DOI) ou Open Library (ISBN), seulement quand tu cliques'))}">🔎 ${esc(T('Compléter par DOI ou ISBN'))}</button>`);
            const fiche = C().live().find(x => x.type === 'custom' && x.data?.ctype === FICHE_KEY && (x.data?.related || []).map(Number).includes(Number(i.id)));
            if (fiche) acts.push(`<button type="button" class="button small secondary" data-at-pick="${fiche.id}">📑 ${esc(T('Sa fiche de lecture'))}</button>`);
            else if (!ro) acts.push(`<button type="button" class="button small secondary" data-atp="fiche" data-item="${i.id}">📑 ${esc(T('Fiche de lecture'))}</button>`);
            parts.push(`<div class="h-atp-row">${acts.join('')}</div>`);
            // 🔗 la source de la généalogie
            const link = state.links ? state.links[i.id] : undefined;
            if (state.links === null) parts.push(`<p class="muted h-atp-src">${esc(T('Source de la généalogie : un instant…'))}</p>`);
            else if (link && !link.missing) {
                parts.push(`<div class="h-atp-src"><p>🔗 ${esc(T('Source de la généalogie'))} · <b>${esc(link.count ? T('citée dans {n}', {n: plural(link.count, 'fiche', 'fiches')}) : T('citée dans aucune fiche pour l’instant'))}</b> <button type="button" class="link-button" data-atp="opensource" data-source="${link.source_id}">↗ ${esc(T('Ouvrir la source'))}</button></p>
                    ${link.differs && !ro ? `<div class="h-atp-differs"><p>⚠️ ${esc(T('La référence et la source ne disent plus la même chose. Laquelle garder ?'))}</p><div class="h-atp-row"><button type="button" class="button small secondary" data-atp="sync" data-keep="reference" data-item="${i.id}">📖 ${esc(T('Celle de l’Atelier'))}</button><button type="button" class="button small secondary" data-atp="sync" data-keep="source" data-item="${i.id}">🗂 ${esc(T('Celle de la généalogie'))}</button></div></div>` : ''}</div>`);
            } else if (!ro) parts.push(`<div class="h-atp-src"><button type="button" class="button small secondary" data-atp="tosource" data-item="${i.id}" title="${esc(T('Elle devient une source que tu peux citer sur les fiches (même titre, même auteur : celle qui existe déjà est reprise)'))}">🔗 ${esc(T('Utiliser comme source de la généalogie'))}</button></div>`);
            // 💡 les voisines
            const near = X().neighbours(i, refs());
            if (near.length) {
                const WHY = {author: T('même auteur'), container: T('même revue'), archive: T('même dépôt'), fonds: T('même fonds')};
                parts.push(`<h4>💡 ${esc(T('Références voisines'))}</h4><div class="h-atp-near">${near.map(n => { const x = P().byId.get(n.id); return x ? `<button type="button" class="h-atp-nearb" data-at-pick="${x.id}">${esc(x.title.slice(0, 70))} <small>${esc(n.why.map(w => WHY[w]).join(' · '))}</small></button>` : ''; }).join('')}</div>`);
            }
            if (d.read_at) parts.push(`<p class="muted"><small>${esc(T('Lue le {d}', {d: new Date(d.read_at + 'T12:00:00').toLocaleDateString()}))}</small></p>`);
        }
        if (i.type === 'draft' && state.reviews) {
            const mine = state.reviews.filter(r => r.item_id === Number(i.id));
            if (mine.length) {
                const paras = X().paragraphs(i.data?.text || '');
                const draftBox = box.querySelector('.h-at-draft');
                if (draftBox) draftBox.innerHTML = paras.map((p, k) => { const rs = mine.filter(r => r.para === k); return `<div class="h-atp-para${rs.length ? ' has-rev' : ''}"><p>${esc(p.slice(0, 1200)).replace(/\n/g, '<br>')}</p>${rs.map(r => `<aside class="h-atp-rev">🧑‍🏫 ${r.reviewer ? `<b>${esc(r.reviewer)}</b> : ` : ''}${esc(r.comment)}${ro ? '' : ` <button type="button" class="link-button" data-atp="revdel" data-rev="${r.id}" aria-label="${esc(T('Retirer cette remarque'))}">×</button>`}</aside>`).join('')}</div>`; }).join('');
                const lost = mine.filter(r => r.para >= paras.length);
                parts.push(`<p class="muted">🧑‍🏫 ${esc(T('{n} du relecteur, à côté des paragraphes.', {n: plural(mine.length, 'remarque', 'remarques')}))}${lost.length ? ' ' + esc(T('{n} sur un paragraphe qui n’existe plus :', {n: plural(lost.length, 'remarque', 'remarques')})) : ''}</p>${lost.map(r => `<aside class="h-atp-rev">« ${esc(r.excerpt)} » — ${esc(r.comment)}</aside>`).join('')}`);
            }
        }
        if (!parts.length) return;
        const where = box.querySelector('.h-at-dhead');
        (where || box).insertAdjacentHTML(where ? 'afterend' : 'beforeend', `<div class="h-atp-detail">${parts.join('')}</div>`);
        decorateTags(box);
    }

    /* ═════════ 📑 fiche de lecture : une sorte d'élément prête ═════════ */
    const FICHE_KEY = 'fiche_lecture';
    function seedFiche() {
        const o = readCfg(); if (o.ficheSeeded) return;
        const cfg = C().CFG();
        if (!cfg.types.some(t => t.key === FICHE_KEY)) {
            cfg.types.push({key: FICHE_KEY, custom: true, icon: '📑', label: T('Fiche de lecture'), titleLabel: T('Titre'), help: T('Ce que j’ai retenu d’une lecture'), hidden: false,
                fields: [['ref', 'text', 'Référence lue'], ['idee', 'longtext', 'Idée principale'], ['apport', 'longtext', 'Ce que ça apporte à mon travail'], ['limites', 'longtext', 'Limites, critiques'], ['passages', 'longtext', 'Passages à citer (avec la page)']]
                    .map(([key, type, label]) => ({key, type, label: T(label), width: 'full', options: [], placeholder: '', help: '', required: false}))});
            C().saveCfg();
        }
        o.ficheSeeded = 1; writeCfg(o);
    }
    async function createFiche(id) {
        const r = P().byId.get(Number(id)); if (!r) return;
        if (!C().CFG().types.some(t => t.key === FICHE_KEY)) { const o = readCfg(); delete o.ficheSeeded; writeCfg(o); seedFiche(); }
        try {
            const saved = await post('save_atelier_item', {project_id: pid(), type: 'custom', title: T('Fiche de lecture — {t}', {t: r.title.slice(0, 200)}), data: {ctype: FICHE_KEY, values: {ref: C().citeFr(r, false)}, pkeys: [], notes: '', related: [Number(r.id)]}, tags: [], folder_ids: r.folders || []});
            const nid = Number(saved.result?.id || saved.id);
            await reloadKeep();
            C().st().sel = [nid]; C().render();
            const it = P().byId.get(nid); if (it) C().customDialog(FICHE_KEY, it);
        } catch (error) { toast(error.message, 'error'); }
    }

    /* ═════════ 📄 lire un PDF, 🖍 surligner, ❝ citer, 📝 noter ═════════ */
    async function readPdf(itemId, mediaId, page = 0) {
        const it = P().byId.get(Number(itemId)), m = it?.media?.find(x => Number(x.id) === Number(mediaId)); if (!m) return;
        if (!ext.loadPdfLibs) return toast(T('Le lecteur de PDF n’est pas disponible ici.'), 'error');
        const ro = RO();
        const dl = dialog({eyebrow: T('LIRE'), title: `📄 ${m.title || m.filename}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="h-atp-reader"><div class="h-atp-rbar"><button type="button" class="button small secondary" data-r="prev" aria-label="${esc(T('Page précédente'))}">◀</button><span data-r-at></span><button type="button" class="button small secondary" data-r="next" aria-label="${esc(T('Page suivante'))}">▶</button>
                <button type="button" class="button small secondary" data-r="zout" aria-label="${esc(T('Plus petit'))}">−</button><button type="button" class="button small secondary" data-r="zin" aria-label="${esc(T('Plus grand'))}">＋</button>
                ${ro ? '' : `<span class="h-atp-rsel"><button type="button" class="button small" data-r="quote" disabled>❝ ${esc(T('Citation'))}</button><button type="button" class="button small secondary" data-r="note" disabled>📝 ${esc(T('Note'))}</button></span>`}</div>
                <p class="muted h-atp-rhelp">${esc(ro ? T('Lecture seule.') : T('🖍 Sélectionne un passage : il devient une citation (avec la page) ou une note, rangée avec cet élément.'))}</p>
                <div class="h-atp-rpage" data-r-page>${UI()?.spinner?.(T('Ouverture du PDF…')) || ''}</div></div>`});
        let doc, n = 1, zoom = 1.25, pagesText = null, picked = '';
        const at = dl.querySelector('[data-r-at]'), pageBox = dl.querySelector('[data-r-page]');
        try {
            const {pdfjs} = await ext.loadPdfLibs();
            const buf = new Uint8Array(await (await fetch(`media/${encodeURIComponent(m.filename)}`, {cache: 'no-store'})).arrayBuffer());
            if (buf[0] !== 0x25 || buf[1] !== 0x50) throw new Error(T('Ce fichier n’est pas un PDF.'));
            doc = await pdfjs.getDocument({data: buf, isEvalSupported: false, enableXfa: false}).promise;
            n = Math.min(doc.numPages, Math.max(1, page || lastPage(m.id)));
            const draw = async () => {
                const pg = await doc.getPage(n), vp = pg.getViewport({scale: zoom});
                at.textContent = T('page {n} sur {t}', {n: String(n), t: String(doc.numPages)});
                const cv = document.createElement('canvas'), ratio = window.devicePixelRatio || 1;
                cv.width = Math.floor(vp.width * ratio); cv.height = Math.floor(vp.height * ratio); cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
                const wrap = document.createElement('div'); wrap.className = 'h-atp-pg'; wrap.style.width = vp.width + 'px'; wrap.style.height = vp.height + 'px';
                const tl = document.createElement('div'); tl.className = 'textLayer h-atp-tl'; tl.style.setProperty('--scale-factor', String(vp.scale));
                wrap.append(cv, tl); pageBox.replaceChildren(wrap);
                await pg.render({canvasContext: cv.getContext('2d'), viewport: vp, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null}).promise;
                const tc = await pg.getTextContent();
                if (!tc.items.some(x => String(x.str || '').trim())) pageBox.insertAdjacentHTML('beforeend', `<p class="muted h-atp-scan">🖼 ${esc(T('Cette page est une image (un scan sans texte) : on ne peut ni y surligner ni y chercher.'))}</p>`);
                else if (pdfjs.TextLayer) { await new pdfjs.TextLayer({textContentSource: tc, container: tl, viewport: vp}).render(); markQuotes(tl); }
                setLastPage(m.id, n);
            };
            const markQuotes = tl => { // 🖍 les citations déjà prises sur cette page
                const qs = C().live().filter(q => q.type === 'quote' && Number(q.data?.source_id) === Number(itemId) && String(q.data?.page || '').replace(/\D/g, '') === String(n)).map(q => X().fold(q.data.text));
                if (!qs.length) return;
                tl.querySelectorAll('span').forEach(s => { const t = X().fold(s.textContent).trim(); if (t.length > 3 && qs.some(q => q.includes(t))) s.classList.add('h-atp-hl'); });
            };
            await draw();
            dl.querySelector('.h-atp-rbar').addEventListener('click', async e => {
                const b = e.target.closest('[data-r]'); if (!b) return;
                const r = b.dataset.r;
                if (r === 'prev' && n > 1) { n--; await draw(); } else if (r === 'next' && n < doc.numPages) { n++; await draw(); }
                else if (r === 'zin') { zoom = Math.min(3, zoom + 0.25); await draw(); } else if (r === 'zout') { zoom = Math.max(0.5, zoom - 0.25); await draw(); }
                else if (r === 'quote' || r === 'note') { await fromSelection(r, it, n, picked); picked = ''; selBtns().forEach(x => { x.disabled = true; }); }
            });
            const selBtns = () => dl.querySelectorAll('[data-r="quote"],[data-r="note"]');
            document.addEventListener('selectionchange', function onSel() {
                if (!dl.isConnected) return document.removeEventListener('selectionchange', onSel);
                const s = getSelection(), ok = !!s && !s.isCollapsed && pageBox.contains(s.anchorNode) && String(s).trim().length > 1;
                if (ok) picked = String(s).replace(/\s+/g, ' ').trim(); else if (s && pageBox.contains(s.anchorNode)) picked = '';
                selBtns().forEach(b => { b.disabled = !picked; });
            });
            // 🔍 le texte de ce PDF, gardé pour la recherche (une fois)
            if (!ro && !(state.status?.indexed || []).includes(Number(m.id))) { pagesText = await pdfText(doc); if (pagesText.some(t => t.trim())) indexSave(itemId, m.id, pagesText).catch(() => {}); }
        } catch (error) { pageBox.innerHTML = `<p class="error">${esc(error.message || String(error))}</p>`; }
    }
    async function pdfText(doc) {
        const out = [];
        for (let k = 1; k <= doc.numPages && k <= 3000; k++) { const pg = await doc.getPage(k); const tc = await pg.getTextContent(); out.push(tc.items.map(x => (x.str || '') + (x.hasEOL ? '\n' : '')).join(' ').replace(/[ \t]+/g, ' ').trim()); }
        return out;
    }
    async function indexSave(itemId, mediaId, pages) {
        await spost('pdf_text_save', {project_id: pid(), item_id: Number(itemId), media_id: Number(mediaId), pages});
        state.status = state.status || {indexed: []}; if (!state.status.indexed.includes(Number(mediaId))) state.status.indexed.push(Number(mediaId));
        hits = {pid: 0, q: '', set: null};
    }
    async function fromSelection(kind, it, page, picked = '') {
        const text = (picked || String(getSelection() || '')).replace(/\s+/g, ' ').trim(); if (!text) return;
        const isRef = it.type === 'reference';
        const body = kind === 'quote'
            ? {project_id: pid(), type: 'quote', title: '', data: {text: text.slice(0, 20000), source_id: isRef ? Number(it.id) : null, page: T('p. {n}', {n: String(page)}), lang: '', translation: '', notes: '', related: isRef ? [] : [Number(it.id)]}, tags: [], folder_ids: it.folders || []}
            : {project_id: pid(), type: 'note', title: '', data: {text: `${T('p. {n}', {n: String(page)})} — « ${text.slice(0, 20000)} »\n\n`, related: [Number(it.id)]}, tags: [], folder_ids: it.folders || []};
        try {
            const r = await post('save_atelier_item', body); const nid = Number(r.result?.id || r.id);
            await reloadKeep();
            getSelection()?.removeAllRanges?.();
            undoToast(kind === 'quote' ? T('❝ Citation ajoutée (p. {n}).', {n: String(page)}) : T('📝 Note ajoutée (p. {n}).', {n: String(page)}), {undo: async () => { await spost('remove_items', {project_id: pid(), ids: [nid]}); await reloadKeep(); }});
        } catch (error) { toast(error.message, 'error'); }
    }

    /* ═════════ 🔍 chercher dans le texte des PDF ═════════ */
    function allPdfs() { const out = []; C().live().forEach(i => (i.media || []).filter(isPdf).forEach(m => out.push({item: i, media: m}))); return out; }
    async function pdfSearchDialog() {
        await loadServer(true);
        const list = allPdfs(), done = new Set(state.status?.indexed || []), todo = list.filter(x => !done.has(Number(x.media.id)));
        const ro = RO();
        dialog({eyebrow: T('ATELIER'), title: `🔍 ${T('Chercher dans les PDF')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<p class="muted">${esc(T('{a} lus sur {b}. Le texte reste sur cet ordinateur. Un PDF qui n’est qu’une image (un scan sans texte) n’a rien à lire : il n’est pas indexé.', {a: plural(list.length - todo.length, 'PDF', 'PDF'), b: String(list.length)}))}</p>
                ${todo.length && !ro ? `<p><button type="button" class="button small" data-atp-index>📖 ${esc(T('Lire le texte des {n}', {n: plural(todo.length, 'PDF', 'PDF')}))}</button> <span class="muted" data-atp-prog></span></p>` : ''}
                <label>${esc(T('Chercher'))}<input type="search" data-atp-pq placeholder="${esc(T('un mot, un nom, une phrase'))}"></label><div class="h-atp-results" data-atp-pres></div>`,
            onOpen: dl => {
                const res = dl.querySelector('[data-atp-pres]'), q = dl.querySelector('[data-atp-pq]');
                let tm = 0;
                const run = async () => { const s = q.value.trim(); if (s.length < 2) { res.innerHTML = ''; return; }
                    try { const r = await sget('pdf_search', {project_id: pid(), q: s}); const h = r.hits || [];
                        res.innerHTML = h.length ? h.map(x => { const it = P().byId.get(x.item_id); return it ? `<button type="button" class="h-atp-hit" data-atp="read" data-item="${x.item_id}" data-media="${x.media_id}" data-page="${x.page}"><b>${esc(it.title.slice(0, 90))}</b> <small>${esc(T('p. {n}', {n: String(x.page)}))}</small><span>${esc(x.snippet)}</span></button>` : ''; }).join('') : `<p class="muted">${esc(T('Rien dans le texte des PDF.'))}</p>`;
                    } catch (error) { res.innerHTML = `<p class="error">${esc(error.message)}</p>`; } };
                q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 250); });
                dl.querySelector('[data-atp-index]')?.addEventListener('click', async e => {
                    const b = e.currentTarget, prog = dl.querySelector('[data-atp-prog]'); b.disabled = true;
                    const {pdfjs} = await ext.loadPdfLibs(); let k = 0, empty = 0;
                    for (const x of todo) {
                        prog.textContent = T('{a} sur {b}…', {a: String(++k), b: String(todo.length)});
                        try { const buf = new Uint8Array(await (await fetch(`media/${encodeURIComponent(x.media.filename)}`, {cache: 'no-store'})).arrayBuffer());
                            const doc = await pdfjs.getDocument({data: buf, isEvalSupported: false, enableXfa: false}).promise; const pages = await pdfText(doc);
                            if (pages.some(t => t.trim())) await indexSave(x.item.id, x.media.id, pages); else empty++;
                        } catch (_) { empty++; }
                    }
                    prog.textContent = empty ? T('Fini. {n} sans texte (scans) : pas indexés.', {n: plural(empty, 'PDF', 'PDF')}) : T('Fini.');
                    run();
                });
                setTimeout(() => q.focus(), 0);
            }});
    }

    /* ═════════ 📎 rattacher des PDF en lot ═════════ */
    function attachDialog() {
        const input = Object.assign(document.createElement('input'), {type: 'file', multiple: true, accept: 'application/pdf,.pdf'});
        input.addEventListener('change', () => { const files = [...input.files]; if (files.length) attachPreview(files); });
        input.click();
    }
    function attachPreview(files) {
        const R = refs().slice().sort((a, b) => a.title.localeCompare(b.title, 'fr'));
        const guess = X().matchFiles(files.map(f => f.name), R);
        const opts = sel => `<option value="0">— ${esc(T('ne pas rattacher'))} —</option>${R.map(r => `<option value="${r.id}" ${Number(sel) === Number(r.id) ? 'selected' : ''}>${esc(C().shortCite(r))} · ${esc(r.title.slice(0, 70))}</option>`).join('')}`;
        dialog({eyebrow: T('ATELIER'), title: `📎 ${T('Rattacher des PDF en lot')}`, wide: true, submitLabel: T('Rattacher'),
            body: `<p class="muted">${esc(T('Chaque fichier va avec la référence proposée (titre, auteur, année trouvés dans le nom du fichier). Vérifie, change si besoin, puis valide.'))}</p>
                <table class="data-table h-atp-attach"><thead><tr><th>${esc(T('Fichier'))}</th><th>${esc(T('Référence'))}</th></tr></thead><tbody>${guess.map((g, k) => `<tr><td>${esc(g.name)}${g.id ? ` <small class="muted">${esc(T('sûr à {p} %', {p: String(Math.round(g.score * 100))}))}</small>` : ''}</td><td><select data-atp-f="${k}">${opts(g.id)}</select></td></tr>`).join('')}</tbody></table>`,
            onSubmit: async form => {
                const pairs = [...form.querySelectorAll('[data-atp-f]')].map(s => [files[Number(s.dataset.atpF)], Number(s.value)]).filter(([, id]) => id);
                if (!pairs.length) { toast(T('Aucun fichier à rattacher.'), 'error'); return false; }
                if (!ext.saveFileToMedia) throw new Error(T('L’envoi de fichiers n’est pas disponible ici.'));
                const done = [];
                for (const [f, id] of pairs) {
                    const r = await ext.saveFileToMedia(f, {mode: 'new', name: f.name, title: f.name.replace(/\.pdf$/i, '')});
                    const mid = Number(r.media_id || r.id);
                    await post('link_collection_media', {collection_type: 'atelier_item', collection_id: id, media_id: mid, role: ''});
                    done.push({id, mid, undo: r.undo});
                }
                await reloadKeep();
                undoToast(T('{n} rattachés.', {n: plural(done.length, 'PDF', 'PDF')}), {undo: async () => { for (const d of done) { await post('remove_collection_media', {collection_type: 'atelier_item', collection_id: d.id, media_id: d.mid}); await d.undo?.(); } await reloadKeep(); }});
            }});
    }

    /* ═════════ 🔎 compléter par DOI ou ISBN (dans le formulaire d'une référence) ═════════ */
    let autoLookup = false;
    ext.atelierFormHook = (dl, type) => {
        if (type !== 'reference' || RO()) return;
        const doi = dl.querySelector('[name="doi"]'); if (!doi) return;
        doi.closest('label').insertAdjacentHTML('afterend', `<div class="span-2 h-atp-lookup"><button type="button" class="button small secondary" data-atp-look>🔎 ${esc(T('Compléter par DOI ou ISBN'))}</button> <small class="muted" data-atp-lsrc>${esc(T('Crossref ou Open Library, seulement quand tu cliques ; seuls les champs vides sont remplis.'))}</small></div>`);
        const btn = dl.querySelector('[data-atp-look]');
        btn.addEventListener('click', async () => {
            const id = (dl.querySelector('[name="doi"]').value || dl.querySelector('[name="isbn"]').value || dl.querySelector('[name="url"]').value).trim();
            if (!id) return UI()?.fail ? UI().fail(dl.querySelector('[name="doi"]'), T('Écris d’abord un DOI ou un ISBN.')) : toast(T('Écris d’abord un DOI ou un ISBN.'), 'error');
            btn.disabled = true;
            try {
                const r = await spost('lookup', {kind: 'auto', id});
                const ref = r.ref || {}, filled = [];
                const set = (name, val) => { const el = dl.querySelector(`[name="${name}"]`); if (el && !String(el.value).trim() && val) { el.value = val; filled.push(name); } };
                ['title', 'container', 'year', 'date', 'publisher', 'place', 'volume', 'issue', 'pages', 'isbn', 'doi', 'url', 'language', 'abstract'].forEach(k => set(k, ref[k]));
                const kind = dl.querySelector('[name="kind"]'); if (kind && ref.kind && (!filled.length || kind.value === 'livre')) kind.value = ref.kind;
                const rows = [...dl.querySelectorAll('.h-at-creator')];
                if (ref.creators?.length && rows.every(x => !x.querySelector('[data-c=last]').value.trim())) {
                    const add = dl.querySelector('[data-at-cadd]');
                    ref.creators.forEach((c, k) => { if (k >= dl.querySelectorAll('.h-at-creator').length) add.click(); const row = dl.querySelectorAll('.h-at-creator')[k]; row.querySelector('[data-c=last]').value = c.last || ''; row.querySelector('[data-c=first]').value = c.first || ''; });
                    filled.push('creators');
                }
                dl.querySelector('[data-atp-lsrc]').innerHTML = `${esc(T('{n} remplis', {n: plural(filled.length, 'champ', 'champs')}))} · ${esc(T('Source'))} : <a href="${esc(r.source?.url || '#')}" target="_blank" rel="noopener noreferrer">${esc(r.source?.name || '')} ↗</a> <small>(${esc(r.source?.licence || '')})</small>`;
            } catch (error) { toast(error.message, 'error'); }
            finally { btn.disabled = false; }
        });
        if (autoLookup) { autoLookup = false; setTimeout(() => btn.click(), 0); }
    };

    /* ═════════ 📋 coller une bibliographie ═════════ */
    function pasteDialog() {
        let parsed = [];
        dialog({eyebrow: T('ATELIER'), title: `📋 ${T('Coller une bibliographie')}`, wide: true, submitLabel: T('Ajouter les références cochées'),
            body: `<p class="muted">${esc(T('Une référence par ligne (ou séparées par une ligne vide) : à la française, APA, Chicago ; ou du RIS, du BibTeX. Tout est lu ici, sur l’ordinateur ; rien n’est ajouté avant que tu valides.'))}</p>
                <textarea data-atp-bib rows="8" placeholder="MAZAUD Jean, Les montreurs de vues d’optique, Paris, Belin, 1998, 320 p."></textarea><div data-atp-bprev class="h-atp-bprev"></div>`,
            onOpen: dl => {
                const ta = dl.querySelector('[data-atp-bib]'), pv = dl.querySelector('[data-atp-bprev]'); let tm = 0;
                const show = () => { const r = X().parseBiblio(ta.value); parsed = r.refs;
                    pv.innerHTML = parsed.length ? `<p><b>${esc(T('Aperçu : {n}', {n: plural(parsed.length, 'référence', 'références')}))}</b> <small class="muted">(${esc(r.format)})</small></p><ol class="h-atp-blist">${parsed.map((x, k) => `<li><label class="checkbox-line"><input type="checkbox" data-atp-bk="${k}" checked> <span>${C().citeFr(x)}</span></label></li>`).join('')}</ol>` : (ta.value.trim() ? `<p class="muted">${esc(T('Rien reconnu pour l’instant.'))}</p>` : ''); };
                ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(show, 200); });
                setTimeout(() => ta.focus(), 0);
            },
            onSubmit: async form => {
                const pick = [...form.querySelectorAll('[data-atp-bk]:checked')].map(c => parsed[Number(c.dataset.atpBk)]).filter(Boolean);
                if (!pick.length) { toast(T('Aucune référence cochée.'), 'error'); return false; }
                const node = C().st().node;
                const r = await spost('add_items', {project_id: pid(), folder_id: typeof node === 'number' ? node : 0, items: pick.map(x => ({type: 'reference', title: x.title, data: {...x.data, read: ''}}))});
                await reloadKeep();
                undoToast(T('{n} ajoutées.', {n: plural(r.count, 'référence', 'références')}), {undo: async () => { await spost('remove_items', {project_id: pid(), ids: r.ids}); await reloadKeep(); }});
            }});
    }

    /* ═════════ 👯 doublons ═════════ */
    function dupsDialog() {
        const ign = cfgPart('ignored').pairs || [];
        const pairs = X().duplicates(refs(), ign);
        const WHY = {doi: T('même DOI'), isbn: T('même ISBN'), title: T('titre presque pareil')};
        const facts = i => { const q = C().live().filter(x => x.type === 'quote' && Number(x.data?.source_id) === Number(i.id)).length;
            return [i.data?.notes ? T('notes') : '', q ? plural(q, 'citation', 'citations') : '', i.media?.length ? plural(i.media.length, 'fichier', 'fichiers') : '', i.folders?.length ? plural(i.folders.length, 'dossier', 'dossiers') : '', i.tags?.length ? plural(i.tags.length, 'étiquette', 'étiquettes') : ''].filter(Boolean).join(' · '); };
        const ro = RO();
        dialog({eyebrow: T('ATELIER'), title: `👯 ${T('Doublons')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: pairs.length ? `<p class="muted">${esc(T('Fusionner garde tout des deux : notes, citations, fichiers, dossiers, étiquettes. L’autre va à la corbeille. ↶ Annuler défait tout.'))}</p>${pairs.map((p, k) => { const a = P().byId.get(p.a), b = P().byId.get(p.b);
                return `<fieldset class="h-atp-dup" data-atp-pair="${k}"><legend>${esc(WHY[p.why])}</legend>${[a, b].map((x, j) => `<label class="h-atp-choice"><input type="radio" name="keep${k}" value="${x.id}" ${j === 0 ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>${esc(T('Garder celle-ci'))}</b><br>${C().citeFr(x)}<br><small class="muted">${esc(facts(x) || T('rien d’autre'))}</small></span></label>`).join('')}
                ${ro ? '' : `<div class="h-atp-row"><button type="button" class="button small" data-atp-merge="${k}">👯 ${esc(T('Fusionner'))}</button><button type="button" class="button small secondary" data-atp-notdup="${k}">${esc(T('Ce ne sont pas des doublons'))}</button></div>`}</fieldset>`; }).join('')}`
                : `<p>✓ ${esc(T('Aucun doublon trouvé (même DOI, même ISBN ou titre presque pareil).'))}</p>`,
            onOpen: dl => dl.addEventListener('click', async e => {
                const m = e.target.closest('[data-atp-merge]'), n = e.target.closest('[data-atp-notdup]');
                if (n) { const p = pairs[Number(n.dataset.atpNotdup)]; const cur = cfgPart('ignored'); const list = [...(cur.pairs || []), [p.a, p.b]]; setCfgPart('ignored', {pairs: list}); n.closest('fieldset').remove();
                    undoToast(T('Paire mise de côté.'), {undo: () => setCfgPart('ignored', {pairs: list.slice(0, -1)})}); return; }
                if (!m) return;
                const k = Number(m.dataset.atpMerge), p = pairs[k], keep = Number(dl.querySelector(`[name="keep${k}"]:checked`).value), drop = keep === p.a ? p.b : p.a;
                m.disabled = true;
                try { const r = await spost('merge', {project_id: pid(), keep, drop}); m.closest('fieldset').remove(); await reloadKeep();
                    undoToast(T('Références fusionnées.'), {undo: async () => { await spost('merge_undo', {project_id: pid(), undo: r.undo}); await reloadKeep(); }});
                } catch (error) { m.disabled = false; toast(error.message, 'error'); }
            })});
    }

    /* ═════════ 🎨 style de citation, et réglages ═════════ */
    function styleDialog() {
        const cur = styleOf(pid()), sample = refs().find(r => C().st().sel.includes(Number(r.id))) || refs()[0];
        const PRO = {fr: ['celui de l’app, en français', 'pas une norme publiée'], iso690: ['la norme française et internationale', 'peu connue hors de France'], chicago: ['notes de bas de page, très utilisé en histoire', 'ponctuation à l’anglaise'], apa: ['(Nom, année) dans le texte, sciences humaines', 'peu adapté aux archives']};
        const ro = RO();
        dialog({eyebrow: T('ATELIER · CE PROJET'), title: `🎨 ${T('Style de citation et réglages')}`, wide: true, submitLabel: ro ? 'Fermer' : 'Enregistrer',
            body: `<div class="h-atp-radios">${X().STYLES.map(([k, l]) => `<label class="h-atp-choice"><input type="radio" name="style" value="${k}" ${cur === k ? 'checked' : ''}><span><b>${esc(T(l))}</b><br><small>✓ ${esc(T(PRO[k][0]))} · ✗ ${esc(T(PRO[k][1]))}</small></span></label>`).join('')}</div>
                ${sample ? `<div class="h-at-citebox"><span class="section-label">${esc(T('Aperçu'))}</span><p data-atp-sprev></p></div>` : ''}
                <p class="muted"><small>${esc(T('ISO 690, Chicago et APA sont écrits dans l’app d’après leurs règles publiées : rien n’est téléchargé, aucun fichier de style n’est livré.'))}</small></p>
                <details class="h-atp-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                    <label class="h-atp-choice"><input type="checkbox" name="zotero" ${zoteroOn() ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>📤 ${esc(T('Renvoyer vers Zotero'))}</b><br><small>✓ ${esc(T('tes nouvelles références arrivent aussi dans ta bibliothèque Zotero'))} · ✗ ${esc(T('il faut une clé Zotero qui permet d’écrire, dans « 🔑 Mes clés »'))}</small></span></label>
                </details>`,
            onOpen: dl => { const pv = dl.querySelector('[data-atp-sprev]'); const up = () => { if (!pv) return; const s = dl.querySelector('[name=style]:checked').value; pv.innerHTML = s === 'fr' ? C().citeFr(sample) : X().formatRef(s, sample, true); }; dl.addEventListener('change', up); up(); },
            onSubmit: async form => {
                if (ro) return true;
                const o = readCfg(), before = JSON.stringify(o);
                o.style = o.style || {}; o.style[pid()] = form.querySelector('[name=style]:checked').value; o.zotero = form.querySelector('[name=zotero]').checked;
                writeCfg(o); C().render();
                undoToast(T('Style de citation enregistré.'), {undo: () => { writeCfg(JSON.parse(before)); C().render(); }});
            }});
    }

    /* ═════════ 🏷 renommer, supprimer, colorer les étiquettes ═════════ */
    function tagsDialog() {
        const counts = new Map(); C().live().forEach(i => (i.tags || []).forEach(t => counts.set(t, (counts.get(t) || 0) + 1)));
        const tags = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'fr'));
        if (!tags.length) return toast(T('Aucune étiquette dans ce projet.'));
        const S0 = tagStyles();
        dialog({eyebrow: T('ATELIER · CE PROJET'), title: `🏷 ${T('Gérer les étiquettes')}`, wide: true, submitLabel: 'Enregistrer',
            body: `<p class="muted">${esc(T('Renommer change l’étiquette partout dans le projet. Une touche (une lettre ou un chiffre) pose l’étiquette sur les éléments choisis.'))}</p>
                <div class="h-atp-tagrows">${tags.map((t, k) => `<div class="h-atp-tagrow" data-atp-t="${k}"><input class="h-atp-emo" data-f="emoji" value="${esc(S0[t]?.emoji || '')}" placeholder="🙂" aria-label="${esc(T('Emoji'))}" readonly><span data-f="colorbox"></span>
                    <input data-f="name" value="${esc(t)}" aria-label="${esc(T('Nom'))}"><input data-f="key" value="${esc(S0[t]?.key || '')}" maxlength="1" class="h-atp-key" placeholder="${esc(T('touche'))}" aria-label="${esc(T('Touche'))}"><small class="muted">${esc(plural(counts.get(t), 'élément', 'éléments'))}</small>
                    <label class="checkbox-line"><input type="checkbox" data-f="del"> 🗑 ${esc(T('supprimer partout'))}</label></div>`).join('')}</div>`,
            onOpen: dl => {
                dl.querySelectorAll('[data-atp-t]').forEach(row => { const t = tags[Number(row.dataset.atpT)]; const cf = UI()?.colorField?.({value: S0[t]?.color || '', allowNone: true, compact: true}); if (cf) { cf.dataset.f = 'color'; row.querySelector('[data-f=colorbox]').replaceWith(cf); } });
                dl.addEventListener('click', e => { const em = e.target.closest('.h-atp-emo'); if (em) ext.pickEmoji?.(em, v => { em.value = v; }); });
            },
            onSubmit: async form => {
                const rows = [...form.querySelectorAll('[data-atp-t]')], styles = {}, ops = [];
                const seenKeys = new Map();
                for (const row of rows) {
                    const t = tags[Number(row.dataset.atpT)], name = row.querySelector('[data-f=name]').value.trim(), del = row.querySelector('[data-f=del]').checked;
                    const key = row.querySelector('[data-f=key]').value.trim().toLowerCase();
                    if (key && !X().tagKeyOk(key)) { UI()?.fail?.(row.querySelector('[data-f=key]'), T('Une lettre ou un chiffre.')); return false; }
                    if (key && seenKeys.has(key)) { UI()?.fail?.(row.querySelector('[data-f=key]'), T('Cette touche est déjà prise par « {t} ».', {t: seenKeys.get(key)})); return false; }
                    if (key) seenKeys.set(key, name || t);
                    if (del) ops.push({from: t, to: ''}); else if (name && name !== t) ops.push({from: t, to: name.slice(0, 60)});
                    const color = row.querySelector('[data-f=color]')?.value || row.querySelector('[data-f=color] input')?.value || '', emoji = row.querySelector('[data-f=emoji]').value.trim();
                    if (!del && (color || emoji || key)) styles[name || t] = {color, emoji, key};
                }
                // ↶ précis : qui avait quoi avant
                const had = new Map(); C().live().forEach(i => (i.tags || []).forEach(t => { if (!had.has(t)) had.set(t, []); had.get(t).push(Number(i.id)); }));
                for (const o of ops) await post('atelier_rename_tag', {project_id: pid(), from: o.from, to: o.to});
                const before = tagStyles(); setCfgPart('tags', styles);
                await reloadKeep();
                const msg = ops.length ? T('Étiquettes : {n}.', {n: plural(ops.length, 'changement', 'changements')}) : T('Étiquettes enregistrées.');
                undoToast(msg, {undo: async () => {
                    for (const o of ops.slice().reverse()) {
                        const ids = had.get(o.from) || [];
                        if (o.to) { const keepTo = new Set(had.get(o.to) || []); const rm = ids.filter(id => !keepTo.has(id)); if (rm.length) await post('atelier_items_action', {project_id: pid(), ids: rm, action: 'untag', tag: o.to}); }
                        if (ids.length) await post('atelier_items_action', {project_id: pid(), ids, action: 'tag', tag: o.from});
                    }
                    setCfgPart('tags', before); await reloadKeep();
                }});
            }});
    }

    /* ═════════ 🕸 carte des liens ═════════ */
    function graphOf(folder) {
        let items = C().live();
        if (folder) { const set = new Set(C().descendants(folder)); items = items.filter(i => i.folders.some(f => set.has(f))); }
        items = items.slice(0, 300);
        const ids = new Set(items.map(i => Number(i.id))), edges = [], seen = new Set();
        const add = (a, b, kind) => { if (!ids.has(a) || !ids.has(b) || a === b) return; const k = [a, b].sort().join('-') + kind; if (seen.has(k)) return; seen.add(k); edges.push({from: a, to: b, kind}); };
        items.forEach(i => { (i.data?.related || []).forEach(r => add(Number(i.id), Number(r), 'rel')); if (i.type === 'quote' && i.data?.source_id) add(Number(i.id), Number(i.data.source_id), 'quote'); });
        return {nodes: items.map(i => ({id: Number(i.id), label: i.title, icon: C().ti(i)})), edges};
    }
    function graphSvg(g, w = 900, h = 560) {
        const pos = X().layout(g.nodes, g.edges, w, h), at = new Map(g.nodes.map((n, k) => [n.id, pos[k]]));
        const linked = new Set(g.edges.flatMap(e => [e.from, e.to]));
        const lines = g.edges.map(e => { const a = at.get(e.from), b = at.get(e.to); return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" class="h-atp-e ${e.kind}" stroke="${e.kind === 'quote' ? '#0047ff' : '#666'}" stroke-width="1.5"${e.kind === 'quote' ? ' stroke-dasharray="4 3"' : ''}/>`; }).join('');
        const nodes = g.nodes.map(n => { const p = at.get(n.id); return `<g class="h-atp-n${linked.has(n.id) ? '' : ' is-alone'}" data-atp-node="${n.id}" transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)})"><circle r="${linked.has(n.id) ? 9 : 6}" fill="${linked.has(n.id) ? '#ffffff' : '#eeeeee'}" stroke="#111" stroke-width="2"/><text x="12" y="4" font-size="11" font-family="system-ui,sans-serif" fill="#111">${esc(n.icon + ' ' + n.label.slice(0, 28))}</text></g>`; }).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="h-atp-graph" role="img" aria-label="${esc(T('Carte des liens'))}"><rect width="${w}" height="${h}" fill="#ffffff"/>${lines}${nodes}</svg>`;
    }
    function mapDialog() {
        const node = C().st().node; let folder = typeof node === 'number' ? node : 0;
        const draw = dl => { const g = graphOf(folder), alone = g.nodes.length - new Set(g.edges.flatMap(e => [e.from, e.to])).size;
            dl.querySelector('[data-atp-gbox]').innerHTML = g.nodes.length ? graphSvg(g) : `<p class="muted">${esc(T('Rien dans ce dossier.'))}</p>`;
            dl.querySelector('[data-atp-ginfo]').textContent = T('{a} · {b} · {c} sans lien (en bas)', {a: plural(g.nodes.length, 'élément', 'éléments'), b: plural(g.edges.length, 'lien', 'liens'), c: String(alone)}); };
        dialog({eyebrow: T('ATELIER'), title: `🕸 ${T('Carte des liens')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="h-atp-row"><label>${esc(T('Dossier'))}<select data-atp-gf><option value="0">${esc(T('Tout le projet'))}</option>${C().folderOptions([folder])}</select></label>${ext.carres?.layoutBtn ? ext.carres.layoutBtn('data-atp-glayout') : ''}</div>
                <p class="muted"><small data-atp-ginfo></small> · <small>${esc(T('trait plein : « voir aussi » ; pointillé : citation tirée de la référence. Clique un point pour ouvrir l’élément.'))}</small></p><div class="h-atp-gbox" data-atp-gbox></div>`,
            onOpen: dl => {
                draw(dl);
                dl.querySelector('[data-atp-gf]').addEventListener('change', e => { folder = Number(e.target.value) || 0; draw(dl); });
                dl.addEventListener('click', e => {
                    const n = e.target.closest('[data-atp-node]'); if (n) { C().st().sel = [Number(n.dataset.atpNode)]; dl.close(); C().render(); return; }
                    if (e.target.closest('[data-atp-glayout]')) { const g = graphOf(folder); ext.carres.toLayout(T('Carte des liens — {p}', {p: P().project.title}), graphSvg(g), [T('{a} · {b}', {a: plural(g.nodes.length, 'élément', 'éléments'), b: plural(g.edges.length, 'lien', 'liens')})]); }
                });
            }});
    }

    /* ═════════ 🏛 préparer une visite aux archives ═════════ */
    function visitDialog() {
        const plan = X().visitPlan(refs(), C().live().filter(i => i.type === 'task' && !Number(i.data?.done)));
        const seen = cfgPart('visit');
        const html = (printing = false) => plan.length ? plan.map(g => `<section class="h-atp-visit"><h3>🏛 ${esc(g.archive)} <small>(${esc(plural(g.rows.length, 'cote', 'cotes'))})</small></h3><ul>${g.rows.map(r => `<li${seen[r.id] ? ' class="is-seen"' : ''}><label class="checkbox-line">${printing ? '☐' : `<input type="checkbox" data-atp-seen="${r.id}" ${seen[r.id] ? 'checked' : ''}>`} <span><b>${esc(r.cote || (r.task ? '✓ ' + T('tâche') : '—'))}</b> ${esc(r.title)}${r.look ? `<br><small>${esc(T('À chercher :'))} ${esc(r.look)}</small>` : ''}${r.read === 'a_lire' ? ` <small>· 📕 ${esc(T('à lire'))}</small>` : ''}</span></label></li>`).join('')}</ul></section>`).join('')
            : `${window.LCNDA_APP.empty(T('Aucune référence n’a de dépôt (champ « Dépôt, institution ») : rien à préparer.'))}`;
        dialog({eyebrow: T('ATELIER'), title: `🏛 ${T('Préparer une visite aux archives')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<p class="muted">${esc(T('Les références rangées par dépôt, avec leurs cotes et ce qu’il faut y chercher (le début des notes). Coche ce que tu as vu : c’est gardé sur cet ordinateur.'))}</p>
                <p><button type="button" class="button small secondary" data-atp-vprint>🖨 ${esc(T('Imprimer'))}</button> <button type="button" class="button small secondary" data-bur-go="">🏛 ${esc(T('Tes ancêtres, bureau par bureau'))}</button></p><div class="h-atp-visits">${html()}</div>`,
            onOpen: dl => {
                dl.addEventListener('change', e => { const c = e.target.closest('[data-atp-seen]'); if (!c) return; const s = cfgPart('visit'); if (c.checked) s[c.dataset.atpSeen] = 1; else delete s[c.dataset.atpSeen]; setCfgPart('visit', s); c.closest('li').classList.toggle('is-seen', c.checked); });
                dl.querySelector('[data-atp-vprint]').addEventListener('click', () => {
                    const doc = `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><meta charset="utf-8"><title>${esc(T('Visite aux archives'))}</title><style>body{font:12pt/1.4 Georgia,serif;color:#111}h1{font:700 16pt system-ui,sans-serif}h3{font:700 13pt system-ui,sans-serif;border-bottom:2px solid #111;margin:16px 0 6px}ul{list-style:none;padding:0;margin:0}li{padding:4px 0;border-bottom:1px solid #ccc;break-inside:avoid}small{color:#444}.is-seen{color:#777}</style><body><h1>🏛 ${esc(T('Visite aux archives'))} — ${esc(P().project.title)}</h1>${html(true)}</body></html>`;
                    if (UI()?.openPrintDialog) UI().openPrintDialog({title: T('Visite aux archives'), key: 'atelier-visite', html: doc, photos: false}); else toast(T('L’impression n’est pas prête.'), 'error');
                });
            }});
    }

    /* ═════════ 📅 rétroplanning ═════════ */
    function retroDialog() {
        const steps = X().RETRO_STEPS.map(([l, d]) => [T(l), d]);
        const row = (s, k) => `<div class="h-atp-step" data-atp-s="${k}"><input data-f="label" value="${esc(s[0])}" aria-label="${esc(T('Étape'))}"><label class="h-atp-days"><input type="number" min="1" max="999" data-f="days" value="${esc(s[1])}" aria-label="${esc(T('Jours'))}"> ${esc(T('jours'))}</label><button type="button" class="icon-button" data-atp-sdel aria-label="${esc(T('Retirer'))}">×</button></div>`;
        dialog({eyebrow: T('ATELIER'), title: `📅 ${T('Rétroplanning')}`, wide: true, submitLabel: T('Créer les tâches'),
            body: `<p class="muted">${esc(T('Pars de l’échéance (remise, colloque, impression) : les étapes sont placées à rebours et deviennent des tâches datées, que l’on retrouve dans les tâches du projet et dans l’agenda.'))}</p>
                <label>${esc(T('Échéance'))}<input type="date" name="deadline" required></label><div data-atp-steps>${steps.map(row).join('')}</div><button type="button" class="button small secondary" data-atp-sadd>＋ ${esc(T('Étape'))}</button>
                <ol class="h-atp-retro" data-atp-rprev></ol>`,
            onOpen: dl => {
                const read = () => [...dl.querySelectorAll('[data-atp-s]')].map(r => [r.querySelector('[data-f=label]').value.trim(), Number(r.querySelector('[data-f=days]').value) || 1]).filter(s => s[0]);
                const up = () => { const p = X().retroplan(dl.querySelector('[name=deadline]').value, read()); dl.querySelector('[data-atp-rprev]').innerHTML = p.map(s => `<li><b>${esc(s.label)}</b> <small>${esc(new Date(s.start + 'T12:00:00').toLocaleDateString())} → ${esc(new Date(s.due + 'T12:00:00').toLocaleDateString())}</small></li>`).join(''); };
                dl.addEventListener('input', up);
                dl.addEventListener('click', e => { if (e.target.closest('[data-atp-sdel]')) { e.target.closest('[data-atp-s]').remove(); up(); } if (e.target.closest('[data-atp-sadd]')) { dl.querySelector('[data-atp-steps]').insertAdjacentHTML('beforeend', row(['', 7], Date.now())); up(); } });
                dl._read = read;
            },
            onSubmit: async form => {
                const p = X().retroplan(form.querySelector('[name=deadline]').value, form.closest('dialog')._read());
                if (!p.length) { UI()?.fail?.(form.querySelector('[name=deadline]'), T('Choisis une échéance.')); return false; }
                const r = await spost('add_items', {project_id: pid(), folder_id: 0, items: p.map(s => ({type: 'task', title: s.label, data: {due: s.due, priority: 'normale', done: 0, notes: T('Du {a} au {b} ({n} jours).', {a: new Date(s.start + 'T12:00:00').toLocaleDateString(), b: new Date(s.due + 'T12:00:00').toLocaleDateString(), n: String(s.days)})}, tags: [T('rétroplanning')]}))});
                await reloadKeep();
                undoToast(T('{n} créées.', {n: plural(r.count, 'tâche', 'tâches')}), {undo: async () => { await spost('remove_items', {project_id: pid(), ids: r.ids}); await reloadKeep(); }});
            }});
    }

    /* ═════════ 📊 mes lectures ═════════ */
    function chronoTime() {
        try {
            const W = JSON.parse(localStorage.getItem('genealogie-atelier-widgets') || '{}') || {}, Tm = JSON.parse(localStorage.getItem('genealogie-atelier-timers') || '{}') || {};
            const list = Array.isArray(W[pid()]) ? W[pid()] : [];
            return list.filter(w => w && Tm[w.id] && (Tm[w.id].kind === 'chrono' || w.type === 'chrono' || w.type === 'timer')).reduce((s, w) => s + (Number(Tm[w.id].total) || 0) + (Tm[w.id].start ? Date.now() - Number(Tm[w.id].start) : 0), 0);
        } catch (_) { return 0; }
    }
    function readingDialog() {
        const s = X().readingStats(refs()), max = Math.max(1, ...s.months.map(m => m.n)), ms = chronoTime();
        const fmtM = k => new Date(k + '-15T12:00:00').toLocaleDateString(undefined, {month: 'short'});
        const h = Math.floor(ms / 3600000), mn = Math.round((ms % 3600000) / 60000);
        const toRead = refs().filter(r => r.data?.read === 'a_lire').slice(0, 12);
        dialog({eyebrow: T('ATELIER'), title: `📊 ${T('Mes lectures')}`, wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="h-atp-stats"><div><b>${s.read}</b><small>${esc(T('lues'))}</small></div><div><b>${s.reading}</b><small>${esc(T('en cours'))}</small></div><div><b>${s.toRead}</b><small>${esc(T('à lire'))}</small></div><div><b>${ms ? esc(T('{h} h {m}', {h: String(h), m: String(mn).padStart(2, '0')})) : '—'}</b><small>${esc(T('chronométrées'))}</small></div></div>
                <h4>${esc(T('Lues par mois'))}</h4><div class="h-atp-bars" role="img" aria-label="${esc(T('Lues par mois'))}">${s.months.map(m => `<div class="h-atp-bar"><span style="height:${Math.round(100 * m.n / max)}%"></span><b>${m.n || ''}</b><small>${esc(fmtM(m.key))}</small></div>`).join('')}</div>
                <p class="muted"><small>${esc(T('Une référence compte le mois où sa lecture passe à « lu » ou « exploité ». Le temps vient des chronomètres des widgets du projet.'))}</small></p>
                ${toRead.length ? `<h4>📕 ${esc(T('À lire'))}</h4><ul class="h-atp-toread">${toRead.map(r => `<li><button type="button" class="link-button" data-at-pick-x="${r.id}">${esc(r.title.slice(0, 90))}</button></li>`).join('')}</ul>` : ''}`,
            onOpen: dl => dl.addEventListener('click', e => { const b = e.target.closest('[data-at-pick-x]'); if (b) { C().st().sel = [Number(b.dataset.atPickX)]; dl.close(); C().render(); } })});
    }

    /* ═════════ 🧑‍🏫 copie pour un relecteur ═════════ */
    function reviewDialog() {
        const drafts = C().live().filter(i => i.type === 'draft' && String(i.data?.text || '').trim());
        if (!drafts.length) return toast(T('Aucun brouillon avec du texte dans ce projet.'), 'error');
        dialog({eyebrow: T('ATELIER'), title: `🧑‍🏫 ${T('Copie pour un relecteur')}`, wide: true, submitLabel: T('Télécharger la copie'),
            body: `<p class="muted">${esc(T('Une page .html qui s’ouvre sans internet ni l’app : le relecteur écrit ses remarques sous chaque paragraphe et te renvoie le fichier « remarques-relecture.json ». Tu l’importes ici (🧰 Outils → ⤒ Importer les remarques) : elles se placent à côté des paragraphes.'))}</p>
                <div class="h-atp-radios">${drafts.map(d => `<label class="checkbox-line"><input type="checkbox" data-atp-d="${d.id}" checked> ${esc(d.title)}</label>`).join('')}</div>`,
            onSubmit: async form => {
                const ids = [...form.querySelectorAll('[data-atp-d]:checked')].map(c => Number(c.dataset.atpD)); if (!ids.length) { toast(T('Choisis au moins un brouillon.'), 'error'); return false; }
                const html = X().reviewerHtml({project: pid(), projectTitle: P().project.title, drafts: ids.map(id => P().byId.get(id)).map(d => ({id: d.id, title: d.title, text: d.data?.text || ''})), lang: document.documentElement.lang || 'fr',
                    T: {title: T('Relecture'), comment: T('Ta remarque sur ce paragraphe (facultatif)'), name: T('Ton nom'), save: T('Enregistrer mes remarques'), how: T('Écris sous les paragraphes, puis « Enregistrer mes remarques » : un fichier se télécharge, renvoie-le à l’auteur. Rien ne part sur internet.')}});
                const name = `relecture-${String(P().project.title).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.html`;
                if (ext.downloadText) ext.downloadText(name, html, 'text/html'); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], {type: 'text/html'})); a.download = name; a.click(); }
                toast(T('Copie prête : envoie-la au relecteur.'), 'success');
            }});
    }
    function reviewImport() {
        document.querySelectorAll('input[data-atp-file="review"]').forEach(x => x.remove());
        const input = Object.assign(document.createElement('input'), {type: 'file', accept: '.json,application/json', hidden: true});
        input.dataset.atpFile = 'review'; document.body.append(input); // dans la page : certains navigateurs n'ouvrent pas le choix d'un fichier détaché
        input.addEventListener('change', async () => {
            const f = input.files[0]; input.remove(); if (!f) return;
            const doc = X().readReview(await f.text()); if (!doc) return toast(T('Ce fichier n’est pas un fichier de remarques de relecture.'), 'error');
            try { const r = await spost('review_import', {project_id: pid(), doc}); await loadServer(true); C().render();
                undoToast(T('{n} du relecteur importées.', {n: plural(r.count, 'remarque', 'remarques')}) + (r.skipped ? ' ' + T('({n} sur un brouillon qui n’existe plus)', {n: String(r.skipped)}) : ''), {undo: async () => { await spost('review_delete', {project_id: pid(), ids: r.ids}); await loadServer(true); C().render(); }});
            } catch (error) { toast(error.message, 'error'); }
        });
        input.click();
    }

    /* ═════════ 📤 renvoyer vers Zotero ═════════ */
    async function zoteroDialog() {
        let st;
        try { st = await sget('zotero_status', {project_id: pid()}); } catch (error) { return toast(error.message, 'error'); }
        const pushed = new Set((st.pushed || []).map(Number)), list = refs().filter(r => !pushed.has(Number(r.id)));
        const ready = st.write_key && st.lib_id;
        dialog({eyebrow: T('ATELIER · AVANCÉ'), title: `📤 ${T('Renvoyer vers Zotero')}`, wide: true, submitLabel: ready && list.length ? T('Envoyer à Zotero') : 'Fermer',
            body: `${!st.write_key ? `<p>🔑 ${esc(T('Il faut une clé Zotero qui permet d’écrire (une clé à part de celle qui lit). Elle se range dans « 🔑 Mes clés » → « Zotero (écriture) » : elle ne quitte jamais cet ordinateur, sauf vers Zotero.'))}</p><p><button type="button" class="button small secondary" data-atp-keys>🔑 ${esc(T('Mes clés'))}</button></p>` : ''}
                ${!st.lib_id ? `<p>${esc(T('Écris aussi ton numéro d’utilisateur Zotero : Réglages → 🔌 Services avec ma clé → 📚 Zotero.'))}</p>` : ''}
                <p class="muted">${esc(T('Seules les références choisies partent, quand tu cliques, et une seule fois : une référence déjà envoyée n’est pas renvoyée. Si tu la modifies des deux côtés, rien n’est fusionné.'))} ${esc(T('{n} déjà envoyées.', {n: plural(pushed.size, 'référence', 'références')}))}</p>
                ${list.length ? `<div class="h-atp-radios h-atp-zlist">${list.map(r => `<label class="checkbox-line"><input type="checkbox" data-atp-z="${r.id}" ${C().st().sel.includes(Number(r.id)) || !C().st().sel.length ? 'checked' : ''} ${ready ? '' : 'disabled'}> ${esc(C().shortCite(r))} · ${esc(r.title.slice(0, 80))}</label>`).join('')}</div>` : `<p>✓ ${esc(T('Tout est déjà dans Zotero.'))}</p>`}`,
            onOpen: dl => dl.querySelector('[data-atp-keys]')?.addEventListener('click', () => { dl.close(); if (ext.mesCles?.open) ext.mesCles.open({focus: 'zotero_write'}); else toast(T('« 🔑 Mes clés » n’est pas chargé.'), 'error'); }),
            onSubmit: async form => {
                if (!ready || !list.length) return true;
                const ids = [...form.querySelectorAll('[data-atp-z]:checked')].map(c => Number(c.dataset.atpZ)); if (!ids.length) { toast(T('Aucune référence choisie.'), 'error'); return false; }
                const r = await spost('zotero_push', {project_id: pid(), ids});
                toast(T('Zotero : {a} envoyées, {b} refusées.', {a: String(r.sent), b: String(r.failed?.length || 0)}) + (r.failed?.length ? ' ' + r.failed.map(f => `« ${f.title} » : ${f.why}`).join(' ; ') : ''), r.failed?.length ? 'error' : 'success');
                if (r.pause_text) toast(r.pause_text, 'error');
            }});
    }

    /* ═════════ 🔗 la source de la généalogie ═════════ */
    async function toSource(id) {
        try { const r = await spost('to_source', {project_id: pid(), item_id: Number(id)}); await loadServer(true); C().render();
            undoToast(r.created ? T('Source créée dans la généalogie.') : T('Reliée à la source qui existait déjà.'), {undo: async () => { await spost('unlink_source', {project_id: pid(), item_id: Number(id)}); await loadServer(true); C().render(); }});
        } catch (error) { toast(error.message, 'error'); }
    }
    async function syncSource(id, keep) {
        try { const r = await spost('source_sync', {project_id: pid(), item_id: Number(id), keep}); await reloadKeep(); await loadServer(true);
            undoToast(keep === 'source' ? T('La référence reprend la source de la généalogie.') : T('La source de la généalogie reprend la référence.'), {undo: async () => { await spost('source_restore', {project_id: pid(), item_id: Number(id), before: r.before}); await reloadKeep(); await loadServer(true); }});
        } catch (error) { toast(error.message, 'error'); }
    }
    function openSource(sid) { const s = A().state; s.listType = 'sources_list'; s.currentSourceId = Number(sid); if (ext.openSource) return ext.openSource(Number(sid)); A().setModule?.('listes'); }

    /* ═════════ les clics ═════════ */
    document.addEventListener('click', async e => {
        const tb = e.target.closest?.('[data-atp-tools]');
        if (tb) { const m = tb.nextElementSibling; m.hidden = !m.hidden; tb.setAttribute('aria-expanded', String(!m.hidden)); return; }
        if (!e.target.closest?.('.h-atp-tools')) document.querySelectorAll('.h-atp-menu:not([hidden])').forEach(m => { m.hidden = true; });
        const b = e.target.closest?.('[data-atp]'); if (!b || !C() || !pid()) return;
        b.closest('.h-atp-menu')?.setAttribute('hidden', '');
        const k = b.dataset.atp, ro = RO();
        const writes = ['attach', 'paste', 'retro', 'reviewin', 'tags', 'zotero', 'fiche', 'tosource', 'sync', 'lookup', 'revdel'];
        if (ro && writes.includes(k)) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
        switch (k) {
            case 'read': return readPdf(b.dataset.item, b.dataset.media, Number(b.dataset.page) || 0);
            case 'pdfsearch': return pdfSearchDialog();
            case 'attach': return attachDialog();
            case 'paste': return pasteDialog();
            case 'dups': return dupsDialog();
            case 'map': return mapDialog();
            case 'visit': return visitDialog();
            case 'retro': return retroDialog();
            case 'reading': return readingDialog();
            case 'review': return reviewDialog();
            case 'reviewin': return reviewImport();
            case 'tags': return tagsDialog();
            case 'zotero': return zoteroDialog();
            case 'style': return styleDialog();
            case 'fiche': return createFiche(b.dataset.item);
            case 'tosource': return toSource(b.dataset.item);
            case 'sync': return syncSource(b.dataset.item, b.dataset.keep);
            case 'opensource': return openSource(b.dataset.source);
            case 'lookup': { const it = P().byId.get(Number(b.dataset.item)); if (it) { autoLookup = !!(it.data?.doi || it.data?.isbn); C().itemDialog('reference', it); } return; }
            case 'revdel': { const id = Number(b.dataset.rev);
                try { const r = await spost('review_delete', {project_id: pid(), ids: [id]}); await loadServer(true); C().render();
                    undoToast(T('Remarque retirée.'), {undo: async () => { await spost('review_restore', {project_id: pid(), rows: r.rows}); await loadServer(true); C().render(); }});
                } catch (error) { toast(error.message, 'error'); } return; }
        }
    });

    /* ═════════ ✍️ le traitement de texte : ❝ Citer une référence de l'Atelier ═════════ */
    ext.textDocMenuExtra = ext.textDocMenuExtra || [];
    ext.textDocMenuExtra.push({menu: 'Insertion', cmd: 'atelierCite', label: '❝ Citer une référence de l’Atelier'} /* traduit au dessin du menu */);
    ext.textDocCommands = ext.textDocCommands || {};
    ext.textDocCommands.atelierCite = async ed => {
        ed.restoreSel?.(); const range = ed.lastRange;
        let projects;
        try { const r = await api('atelier_projects'); projects = r.projects || []; } catch (error) { return toast(error.message, 'error'); }
        projects = (Array.isArray(projects) ? projects : []).filter(p => p && p.id);
        if (!projects.length) return toast(T('Aucun projet dans l’Atelier de recherche.'), 'error');
        const cfg = readCfg(), cur = pid() || Number(cfg.lastCiteProject) || Number(projects[0].id);
        let data = null;
        const loadP = async id => { data = await api('atelier_project', {id}); return data; };
        ext.openDialog({eyebrow: T('INSERTION'), title: T('❝ Citer une référence de l’Atelier'), submitLabel: T('Ajouter la citation'),
            body: `<div class="form-grid one-column"><label>${esc(T('Projet'))}<select name="p">${projects.map(p => `<option value="${p.id}" ${Number(p.id) === cur ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>
                <label>${esc(T('Référence'))}<input name="q" type="search" placeholder="${esc(T('Chercher un titre, un auteur'))}"></label><select name="r" size="6" required></select>
                <label>${esc(T('Page'))}<input name="page" placeholder="12"></label>
                <label>${esc(T('Où'))}<select name="where"><option value="foot">${esc(T('En note de bas de page'))}</option><option value="end">${esc(T('En note de fin'))}</option><option value="inline">${esc(T('Dans le texte, entre parenthèses'))}</option></select></label>
                <p class="muted"><small>${esc(T('Le style est celui du projet (🧰 Outils → 🎨 Style de citation). La bibliographie (Insertion → Bibliographie) la reprend toute seule.'))}</small></p></div>`,
            onOpen: async dl => {
                const sel = dl.querySelector('[name=r]'), q = dl.querySelector('[name=q]');
                const fill = () => { const s = X().fold(q.value); const list = (data?.items || []).filter(i => i.type === 'reference' && !Number(i.trashed) && (!s || X().fold(i.title + ' ' + JSON.stringify(i.data?.creators || [])).includes(s)));
                    sel.innerHTML = list.slice(0, 300).map(i => `<option value="${i.id}">${esc(C()?.shortCite?.(i) || '')} · ${esc(i.title.slice(0, 80))}</option>`).join(''); if (sel.options.length) sel.selectedIndex = 0; };
                const change = async () => { try { await loadP(Number(dl.querySelector('[name=p]').value)); fill(); } catch (error) { toast(error.message, 'error'); } };
                dl.querySelector('[name=p]').addEventListener('change', change); q.addEventListener('input', fill); await change();
            },
            onSubmit: async f => {
                const id = Number(f.elements.r.value), it = (data?.items || []).find(i => Number(i.id) === id);
                if (!it) { toast(T('Choisis une référence.'), 'error'); return false; }
                const p = Number(f.elements.p.value), style = styleOf(p), page = f.elements.page.value.trim();
                const o = readCfg(); o.lastCiteProject = p; writeCfg(o);
                const bib = style === 'fr' ? (C()?.citeFr ? C().citeFr(it, false) : it.title) : X().formatRef(style, it, false);
                const note = style === 'apa' ? X().inText('apa', it, page).replace(/^\(|\)$/g, '') : style === 'chicago' ? X().formatRef('chicago', it, false, {note: true, page}) : bib.replace(/\.$/, '') + (page ? `, p. ${page}.` : '.');
                const nid = window.LCNDA_TEXT?.nid?.('n') || ('n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
                ed.lastRange = range;
                const ins = html => { ed.focusBack?.(); const lr = ed.lastRange; if (lr && lr.startContainer.isConnected) { const s = getSelection(); s.removeAllRanges(); s.addRange(lr); } ed.commit?.(); ed.insertHtml(html); ed.commit?.(); ed.layoutSoon?.(0); };
                if (f.elements.where.value === 'inline') ins(` <span class="wp-atcite" data-atbib="${esc(bib)}">${esc(style === 'apa' ? X().inText('apa', it, page) : `(${note.replace(/\.$/, '')})`)}</span>`);
                else ins(`<sup class="wp-fn" data-fn="${esc(nid)}" data-kind="${f.elements.where.value === 'end' ? 'end' : 'foot'}" data-note="${esc(note)}" data-atbib="${esc(bib)}" contenteditable="false">*</sup>`);
                ext.textDocTools?.refreshGenerated?.(ed, true, true);
            }});
    };
})();
