/* LCNDA — 📄 « Un document » : ses portes d'entrée dans le reste de l'app (petit, chargé au démarrage ; la page elle-même vient à la demande,
 * app-ranger-trouve.js). Chacune ouvre Listes → 📚 Ranger ce qu'on a trouvé → 📄 Un document, au bon endroit :
 *  - la visionneuse d'un PDF ou d'un texte, et le clic droit sur l'un d'eux : « 📄 Lire ce document » (une ligne aussi dans l'onglet Documents) ;
 *  - la fiche d'une personne, menu ⋯ : « 📄 Lire un document sur … » ;
 *  - une enquête, menu ⋯ : « 📄 Lire un document pour cette enquête » (bouton data-enq-document, app-enquetes.js) ;
 *  - la source d'une info prise dans un document : « 📄 Voir la page » (bouton data-doc-page, app.js : la page, la phrase surlignée) ;
 *  - une piste, une note, une hypothèse prise dans un document : « 📄 Voir la page » dans l'enquête (bouton data-doc-lu, heritage-connexions.js) ;
 *  - le panier : revenir à la phrase d'où vient une info (heritage-connexions.js, open.doc_lu).
 * Essai : tests/test-document-lu.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const RO = () => !!ext.rangerTrouve?.RO?.(), LISIBLE = /\.(pdf|docx|odt|rtf|md|txt|html?)$/i, lisible = f => LISIBLE.test(String(f || ''));
    /** ouvrir la page ; une fenêtre restée ouverte devant n'est jamais fermée à ta place (elle peut contenir un texte pas encore gardé) */
    function lire(opts) {
        document.getElementById('lightbox')?.open && document.getElementById('lightbox').close();
        ext.rangerTrouve?.open('document', opts); if (document.querySelector('dialog[open]:modal')) A().toast?.(T('Le document est ouvert derrière cette fenêtre : ferme-la pour le voir.'));
    }
    /** « Voir la page » : le document lu, à sa page, la phrase surlignée ; s'il a été oublié, son fichier dans la visionneuse */
    async function voir({source = 0, media = 0, page = 0, phrase = ''}) {
        try {
            const r = await A().api('dlu_same', {source_id: source, media_id: media}); if (r.doc_id) return lire({doc: r.doc_id, page, phrase});
            const m = media ? (await A().api('dlu_choices', {media_id: media})).media?.[0] : null; if (!m) throw new Error(T('Ce document n’est plus dans l’app.'));
            A().openLightbox?.([{id: m.id, filename: m.file, title: m.title, media_type: m.pdf ? 'pdf' : 'document', thumbnail: m.thumb || ''}], 0, RO()); if (page && m.pdf) A().toast?.(T('C’est à la page {n} du fichier.', {n: page}));
        } catch (e) { A().toast?.(e.message, 'error'); }
    }
    /* 🖼 sur une photo : « Ce qu'en disent tes documents » (lib/photos_citees.php). Une seule demande par photo, gardée. */
    const dits = new Map(), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** dans « box », sous la photo « media » ; rien si aucun document n'en parle */
    function dit(box, media) {
        if (!box) return; let el = box.querySelector(':scope > .pct-dit');
        if (!el) { if (!media) return; el = document.createElement('div'); el.className = 'pct-dit'; const apres = box.querySelector(':scope > .lightbox-attachment-block'); if (apres) apres.after(el); else box.append(el); }
        const id = String(Number(media) || 0); if (el.dataset.media === id) return; el.dataset.media = id; el.hidden = true; el.innerHTML = ''; if (id === '0') return;
        if (!dits.has(id)) dits.set(id, A().api('pct_photo', {media: id}).then(r => r.dits || []).catch(() => { dits.delete(id); return []; }));
        dits.get(id).then(l => {
            if (el.dataset.media !== id || !l.length) return; el.hidden = false;
            el.innerHTML = `<h4>📄 ${esc(T('Ce qu’en disent tes documents'))}</h4>` + l.map(d => {
                const p = /^\d+$/.test(d.page_text) ? T('p. {n}', {n: d.page_text}) : d.page_text, titre = [`« ${d.title} »`, d.author, d.year].filter(Boolean).join(', ');
                return `<div class="pct-un"><blockquote>${esc(d.phrase)}</blockquote><small>${esc(p ? T('{p} de {t}', {p, t: titre}) : titre)}${d.sure ? '' : ` · <b>${esc(T('à vérifier'))}</b>`}</small><button type="button" class="button secondary small" data-pct-page="${d.doc_id}:${d.page}" data-pct-phrase="${esc(d.phrase)}">${esc(T('Voir la page'))}</button></div>`;
            }).join('');
        });
    }
    const oublie = () => { dits.clear(); document.querySelectorAll('.pct-dit').forEach(e => { delete e.dataset.media; }); };
    ext.documentPortes = {lire, voir, lisible, dit, oublie};
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-pct-page]'); if (!b) return; e.preventDefault(); e.stopPropagation();
        const [doc, page] = b.dataset.pctPage.split(':').map(Number); lire({doc, page, phrase: b.dataset.pctPhrase || ''});
    }, true);
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-doc-page],[data-doc-lu],[data-enq-document],#lire-document'); if (!b) return; e.preventDefault(); e.stopPropagation();
        if (b.dataset.docLu) { const [doc, page] = b.dataset.docLu.split(':').map(Number); return lire({doc, page, phrase: b.dataset.docPhrase || ''}); }
        if (b.id === 'lire-document') { const S = A().state, it = S?.lightboxMedia?.[S.lightboxIndex]; if (it?.id) lire({media: Number(it.id)}); return; }
        if (b.dataset.enqDocument) { b.closest('details')?.removeAttribute('open'); return lire({investigation: Number(b.dataset.enqDocument), title: b.dataset.enqTitle || ''}); }
        const [source, media, page] = b.dataset.docPage.split(':').map(Number); voir({source, media, page, phrase: b.dataset.docPhrase || ''});
    }, true);

    /* la visionneuse : à côté des autres actions, seulement pour un document qu'on sait lire */
    const bouton = () => {
        const lb = document.getElementById('lightbox'), L = A().state, vue = lb?.open ? L?.lightboxMedia?.[L.lightboxIndex] : null;
        dit(lb?.querySelector('.lightbox-details'), vue && (A().normalizedMediaType?.(vue) || vue.media_type) === 'image' ? vue.id : 0);
        const bar = document.querySelector('#lightbox .lightbox-actions'); if (!bar) return; let b = bar.querySelector('#lire-document');
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'button secondary'; b.id = 'lire-document'; b.textContent = `📄 ${T('Lire ce document')}`; b.title = T('L’app lit ce document, propose ce qui y est écrit, et tu vérifies une info après l’autre'); bar.prepend(b); }
        const S = A().state, it = S?.lightboxMedia?.[S?.lightboxIndex], cache = !it?.id || RO() || !(lisible(it.filename) || (A().normalizedMediaType?.(it) || it.media_type) === 'pdf'); if (b.hidden !== cache) b.hidden = cache;
    };
    const suivre = () => { const lb = document.getElementById('lightbox'); if (!lb) return void setTimeout(suivre, 500); new MutationObserver(bouton).observe(lb, {childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'src']}); bouton(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', suivre); else suivre();

    /* le clic droit : un PDF ou un texte rangé dans les documents (sa carte le dit : « PDF », ou le nom de son fichier), un texte du Traitement de texte */
    function clicDroit(e) {
        const t = e.target; if (RO() || !ext.rangerTrouve || !(t instanceof Element) || t.closest('.dlu, .cx-modal, .cx-panel, [data-ctx-off]')) return [];
        const q = ext.etiquettesPartout?.entityAt?.(t), un = o => [{icon: '📄', label: T('Lire ce document'), run: () => lire(o)}]; if (q?.type === 'textdoc') return un({textdoc: q.id}); if (q?.type !== 'media') return [];
        const box = t.closest('tr, li, article, figure, [class*="-card"], [class*="-item"]') || t, pdf = box.querySelector('.media-type-pdf') || [...box.querySelectorAll('.pdf-pill')].some(p => /^\W*pdf\b/i.test(p.textContent.trim()));
        return pdf || lisible(ext.toolConnexions?.entityAt?.(t)?.data?.filename) ? un({media: q.id}) : [];
    }
    clicDroit._document = true;
    const menus = (n = 0) => { const U = UI(); if (!U.menuAt) return void (n < 40 && setTimeout(() => menus(n + 1), 250)); if (!(U.ctxExtras || []).some(f => f._document)) (U.ctxExtras = U.ctxExtras || []).push(clicDroit); };
    menus();

    /* la fiche : ⋯ → « 📄 Lire un document sur … » */
    ext.personMoreItems = ext.personMoreItems || [];
    ext.personMoreItems.push(detail => { const p = detail?.person; if (!p?.id || p.kind === 'animal' || RO() || !ext.rangerTrouve) return null; const name = [p.first_name, p.last_name].filter(Boolean).join(' '); return {key: 'document-lu', icon: '📄', name: T('Lire un document sur cette personne'), label: T('Lire un document sur {n}…', {n: name || T('cette personne')}), run: () => lire({person: Number(p.id), name})}; });
})();
