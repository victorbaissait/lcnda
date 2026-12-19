/*
 * 🔗 Liens entre outils, quatrième lot — côté page (le serveur : lib/liens_outils4.php, lu par lio2_info ; les chips : app-liens-outils2.js).
 *  55 🏷 Étiquette → « 📊 Tuile au tableau de bord » : la liste des fiches qui la portent, en widget (heritage-widgets.js) ; « ↶ Annuler »
 *  63 📊 Un clic sur une personne d'un diagramme ouvre sa fiche : une seule aide pour tous les diagrammes qui n'en avaient pas
 *     (portraits du « 🙂 » de perso-plus3, repères d'un plan dessiné de nouveaux3, et tout élément marqué data-lio-pid).
 *     Dans l'éditeur (fenêtre ouverte) ou une vignette : rien (la fenêtre garde la main, comme dans les autres diagrammes).
 * Mode consultation, invité, base en lecture seule : pas de bouton qui écrit.
 * Essai : tests/test-liens-outils4.js
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const toast = (m, k) => A().toast?.(m, k);

    /* ═════════════ 63 un clic sur une personne d'un diagramme → sa fiche ═════════════ */
    const PID_SEL = '[data-lio-pid], .dgp3-ini[data-dgp3-pid], .dn3-mk[data-pid]';
    const pidOf = el => Number(el.getAttribute('data-lio-pid') || el.getAttribute('data-dgp3-pid') || el.getAttribute('data-pid')) || 0;
    function diagramClick(e) {
        const t = e.target.closest?.(PID_SEL); if (!t) return;
        if (t.closest('.h-dg-mini, .h-dg-gallery, .h-dg-preview, .h-dg-dlg, dialog[open]')) return; // l'éditeur (déplacer un repère…) et les vignettes gardent leur clic
        const id = pidOf(t); if (!id) return;
        e.preventDefault();
        A().openPersonById?.(id);
    }
    document.addEventListener('click', diagramClick);
    // au clavier aussi, et la main au survol (les diagrammes déjà rendus comme ceux qui arrivent)
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.(PID_SEL)) diagramClick(e); });
    const SKIP = '.h-dg-mini, .h-dg-gallery, .h-dg-preview, .h-dg-dlg, dialog[open]';
    const TODO_SEL = PID_SEL.split(', ').map(s => s + ':not([data-lio4-pid])').join(', ');
    const mark = root => (root || document).querySelectorAll?.(TODO_SEL).forEach(el => {
        if (el.closest(SKIP)) return;
        el.dataset.lio4Pid = '1'; el.style.cursor = 'pointer'; el.setAttribute('tabindex', '0'); el.setAttribute('role', 'link');
    });
    // une seule recherche par moment calme (au plus toutes les 300 ms), pas une par élément ajouté : une page qui ajoute
    // beaucoup d'éléments (un import, une longue liste) ne doit pas en être ralentie
    let pending = 0;
    new MutationObserver(() => { if (!pending) pending = setTimeout(() => { pending = 0; mark(document); }, 300); })
        .observe(document.documentElement, {childList: true, subtree: true});
    ext.diagramPersonClick = {selector: PID_SEL, mark}; // pour un diagramme qui veut s'en servir : data-lio-pid="12" sur l'élément

    /* ═════════════ 55 🏷 une étiquette → une tuile du tableau de bord ═════════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-lio4-label-tile]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        if (ro()) return;
        if (!ext.addLabelWidget) { toast(T('Les widgets ne sont pas chargés.'), 'error'); return; }
        const name = b.dataset.lio4LabelName || '';
        let r; try { r = ext.addLabelWidget({id: Number(b.dataset.lio4LabelTile), name}); } catch (err) { toast(err?.message || String(err), 'error'); return; }
        if (!r) return;
        if (r.already) { toast(T('Cette étiquette a déjà sa tuile au tableau de bord.')); return; }
        (A().undoToast || ((m) => toast(m)))(T('📊 Tuile « {t} » ajoutée au tableau de bord.', {t: name}), {undo: async () => { r.undo(); }});
    }, true);
})();
