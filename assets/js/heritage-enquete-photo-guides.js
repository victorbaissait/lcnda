/* LCNDA — 🔎 Enquête photo : les choix en deux temps des questions guidées (les données : heritage-enquete-photo-guides-data.js).
 *  - une première rangée : les groupes de l'étape (« 🪞 Plaque ancienne », « 🗂 Tirage collé sur carton »…) ;
 *  - le groupe ouvert montre ses sous-choix (les 8 premiers, puis « Voir plus… »), ses sources (↗ Wikipédia, ↗ Wikimedia Commons,
 *    ↗ Wikidata, ↗ POP) et « 📚 Dates et sources » (chaque sous-choix, sa fourchette, sa page) ;
 *  - un sous-choix → un indice déjà rempli, « Supposé », avec son « pas avant / pas après » quand il est sûr, qu'on relit avant de l'enregistrer.
 *  - la conclusion : les personnes, l'occasion, le photographe, chacun avec sa certitude et son « parce que ».
 * Mode consultation : on ouvre les groupes et les liens, rien ne s'écrit. Essai : tests/test-enquete-photo.js.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const D = () => ext.enquetePhotoGuidesData || {DATA: {}, URL: {}};
    const link = (u, site = '') => (UI().extLink ? UI().extLink(u, site) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(site || u)}</a>`);
    const FIRST = 8;
    const KIND = {support: 'support', texte: 'texte', lieu: 'lieu', gens: 'gens', objets: 'objet', date: 'date'};
    const open = {}, more = {};
    /** 🖼 la famille de galerie de chaque groupe (ext.enquetePhotoGalleries, fichiers à part) : le bouton ne paraît que si la famille existe */
    const GALLERY = {'support.unique': 'processes', 'support.carton': 'processes', 'support.carte': 'processes', 'support.papier': 'processes', 'support.film': 'processes', 'support.imprime': 'processes',
        'texte.rue': 'signs', 'lieu.religieux': 'churches', 'lieu.public': 'buildings', 'lieu.defense': 'buildings', 'lieu.travail': 'buildings', 'lieu.toits': 'buildings', 'lieu.maisons': 'houses',
        'gens.militaire': 'uniforms', 'gens.decorations': 'decorations', 'gens.coiffes': 'coiffes', 'gens.civils': 'uniforms',
        'objets.transport': 'vehicles', 'objets.voitures': 'vehicles', 'objets.outils': 'tools', 'objets.maison': 'household', 'objets.pub': 'signs', 'objets.drapeaux': 'flags', 'date.poste': 'stamps'};
    const gallery = (k, g) => { const G = ext.enquetePhotoGalleries, f = GALLERY[`${k}.${g.k}`]; if (!f || !G?.open) return ''; const fam = typeof G.families === 'function' ? G.families() : G.families; return !fam || (Array.isArray(fam) ? fam.includes(f) : f in fam) ? f : ''; }; // le groupe ouvert de chaque étape ; « Voir plus… » déplié

    const groups = k => D().DATA[k]?.groups || [];
    const groupOf = (k, g) => groups(k).find(x => x.k === g) || null;
    /** les sources d'un groupe : Wikipédia, Commons, Wikidata, POP (seulement celles qui existent) */
    function sourcesOf(g) {
        const U = D().URL, out = [];
        if (g.main) out.push(U.w(g.main)); if (g.cc) out.push(U.cc(g.cc)); if (g.q) out.push(U.q(g.q)); if (g.pop) out.push(U.pop(g.pop));
        return out;
    }
    const itemUrl = (g, it) => (it.w ? D().URL.w(it.w) : '');
    const span = it => [it.from ? `≥ ${it.from}` : '', it.to ? `≤ ${it.to}` : ''].filter(Boolean).join(' ');
    /** le sous-choix devenu indice : la sorte de l'étape, « Supposé », la fourchette et la page source */
    function clueOf(k, g, it, imgId) {
        return {kind: KIND[k] || 'autre', text: T(it.n), certainty: 'supposed', date_from: it.from || null, date_to: it.to || null,
            why: [it.t ? T(it.t) : '', T('Choix : {g}', {g: T(g.n)})].filter(Boolean).join(' · '), url: itemUrl(g, it) || (g.main ? D().URL.w(g.main) : ''),
            lang: it.lang ? T(it.lang) : '', images: imgId ? {[imgId]: 'yes'} : {}};
    }

    function stepHtml(k, api) {
        const gs = groups(k); if (!gs.length) return '';
        const cur = groupOf(k, open[k]), ro = !!api?.ro;
        const main = `<div class="ep-chipset ep-tree-main" role="group" aria-label="${esc(T('Choisis ce que tu vois'))}">${gs.map(g => `<button type="button" class="ep-tag ep-tree-g${cur === g ? ' is-on' : ''}" data-ep-tg="${esc(g.k)}" aria-expanded="${cur === g}">${esc(g.icon)} ${esc(T(g.n))}</button>`).join('')}</div>`;
        if (!cur) return `<div class="ep-tree" data-ep-tree="${esc(k)}">${main}</div>`;
        const all = cur.items, shown = more[k] === cur.k ? all : all.slice(0, FIRST);
        const subs = shown.map((it, i) => { const s = span(it); return `<button type="button" class="ep-tag ep-tree-it" data-ep-ti="${all.indexOf(it)}" ${ro ? 'disabled' : ''} title="${esc(it.t ? T(it.t) : T(it.n))}">${esc(T(it.n))}${s ? ` <small class="ep-tree-y">${esc(s)}</small>` : ''}</button>`; }).join('');
        const plus = all.length > shown.length ? `<button type="button" class="link-button ep-tree-more" data-ep-tmore>${esc(T('Voir plus… ({n})', {n: all.length - shown.length}))}</button>` : '';
        const src = sourcesOf(cur);
        return `<div class="ep-tree" data-ep-tree="${esc(k)}">${main}
            <div class="ep-tree-sub" data-ep-tsub="${esc(cur.k)}"><div class="ep-chipset">${subs}${plus}</div>
                <p class="ep-tree-src"><span class="muted">${esc(T('Pour en savoir plus :'))}</span> ${src.map(u => link(u)).join(' ')} <button type="button" class="link-button" data-ep-tsrc>📚 ${esc(T('Dates et sources'))}</button>${gallery(k, cur) ? ` <button type="button" class="link-button" data-ep-tgal="${esc(gallery(k, cur))}">🖼 ${esc(T('Voir la galerie'))}</button>` : ''}</p>
                ${ro ? '' : `<p class="ui-hint">${esc(T('Un choix devient un indice « Supposé » : relis-le, change la certitude si tu as une preuve.'))}</p>`}</div></div>`;
    }
    /** la fiche d'un groupe : chaque sous-choix, sa fourchette, sa page */
    function sourcesDialog(k, g, api) {
        const ro = !!api?.ro;
        ext.openDialog?.({eyebrow: T('🔎 GUIDE'), title: `${g.icon} ${T(g.n)}`, submitLabel: T('Fermer'), wide: true,
            body: `<ul class="ep-guide ep-tree-list">${g.items.map((it, i) => { const u = itemUrl(g, it), s = [it.from ? T('pas avant {y}', {y: it.from}) : '', it.to ? T('pas après {y}', {y: it.to}) : ''].filter(Boolean).join(', ');
                return `<li><div><b>${esc(T(it.n))}</b>${s ? ` <span class="ui-badge is-date">${esc(s)}</span>` : ''}${it.t ? `<br><small>${esc(T(it.t))}</small>` : ''}${u ? `<br>${link(u)}` : ''}</div>${ro ? '' : `<button type="button" class="button small secondary" data-ep-tgi="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`; }).join('')}</ul>
                <p class="ep-tree-src"><span class="muted">${esc(T('Pour en savoir plus :'))}</span> ${sourcesOf(g).map(u => link(u)).join(' ')}</p>
                <p class="ui-hint">${esc(T('Seulement des faits sûrs, chacun avec sa source. Une date « pas avant » dit quand la chose est apparue ; elle a souvent servi longtemps ensuite.'))}</p>`,
            onOpen: dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-ep-tgi]'); if (!b) return; dg.close(); api.editClue(clueOf(k, g, g.items[Number(b.dataset.epTgi)], api.img?.id)); }),
            onSubmit: () => true});
    }
    /** un clic dans les questions : true s'il était pour nous */
    function click(e, api) {
        const t = e.target, box = t.closest('[data-ep-tree]'); if (!box) return false;
        const k = box.dataset.epTree, redraw = () => { box.outerHTML = stepHtml(k, api); };
        const g = t.closest('[data-ep-tg]'); if (g) { open[k] = open[k] === g.dataset.epTg ? '' : g.dataset.epTg; redraw(); return true; }
        const cur = groupOf(k, open[k]); if (!cur) return t.closest('a') ? false : true;
        if (t.closest('[data-ep-tmore]')) { more[k] = cur.k; redraw(); return true; }
        if (t.closest('[data-ep-tsrc]')) { sourcesDialog(k, cur, api); return true; }
        if (t.closest('[data-ep-tgal]')) { const f = gallery(k, cur); if (f) ext.enquetePhotoGalleries.open(f, {filter: cur.k, step: k, api}); return true; }
        const it = t.closest('[data-ep-ti]'); if (it) { if (!api.ro) api.editClue(clueOf(k, cur, cur.items[Number(it.dataset.epTi)], api.img?.id)); return true; }
        return !t.closest('a');
    }

    /* ═════ la conclusion : les personnes, l'occasion, le photographe ═════ */
    const FACETS = [['people', '👪', 'Personnes', 'Paul et ses parents, la classe de 1912…'], ['occasion', '🎉', 'Occasion', 'mariage, communion, départ au service…'], ['photographer', '📷', 'Photographe', 'studio Martin, Tulle (tampon au dos)…']];
    function facetsHtml(conc, {ro = false, certSeg} = {}) {
        return FACETS.map(([f, icon, label, ph]) => { const c = conc?.[f] || {};
            return `<div class="ep-facet" data-ep-facet="${f}"><span class="pk-lab">${icon} ${esc(T(label))}</span><input name="c_${f}" value="${esc(c.text || '')}" placeholder="${esc(T(ph))}" maxlength="300" ${ro ? 'readonly' : ''}>${certSeg ? certSeg(`c_${f}cert`, c.certainty || 'supposed') : ''}
                <label>${esc(T('Pourquoi'))}<input name="c_${f}why" value="${esc(c.why || '')}" placeholder="${esc(T('parce que…'))}" ${ro ? 'readonly' : ''}></label></div>`; }).join('');
    }
    function facetsRead(pane, conc) {
        const v = n => pane.querySelector(`[name="${n}"]`)?.value || '';
        FACETS.forEach(([f]) => { const text = v(`c_${f}`).trim(); if (text) conc[f] = {text, certainty: v(`c_${f}cert`) || 'supposed', why: v(`c_${f}why`)}; else delete conc[f]; });
        return conc;
    }

    /* 🔤 la langue d'un texte lu : quelques mots sûrs en plus (breton, basque, occitan, catalan) */
    function addLangs() {
        const L = ext.enquetePhotoAides?.guessLangs, W = D().LANG_WORDS; if (!L || !W) return false;
        Object.entries(W).forEach(([l, words]) => { L[l] = [...new Set([...(L[l] || []), ...words])]; });
        return true;
    }
    if (!addLangs()) setTimeout(addLangs, 0);

    ext.enquetePhotoGuides = {GALLERY, stepHtml, click, clueOf, sourcesOf, facetsHtml, facetsRead, FACETS, groups, _state: {open, more}};
})();
