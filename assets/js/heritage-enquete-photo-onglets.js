/* LCNDA — 🔎 Enquête photo : ranger les onglets du panneau de droite (Questions · Indices · Recherches · Aides + ceux des extensions).
 *  Au bout de la rangée d'onglets, « ⋯ » : les onglets « Dans ⋯ », puis « ⚙ Réorganiser les onglets… » — LA fenêtre commune des menus
 *  (UI.menus.open, app-menus.js, la même que « ⋯ Réorganiser les onglets » de 🔎 Tout chercher) avec un 3e choix : Affiché / Dans ⋯ / Masqué,
 *  ⠿ glisser ou ↑ / ↓, « ↺ Réinitialiser » ; chaque changement : « ↶ Annuler ».
 *  L'onglet ouvert n'est jamais caché (masqué ou « Dans ⋯ » : il reste visible tant qu'il est ouvert). Un onglet ajouté plus tard par une
 *  extension (ext.enquetePhotoTabs) vient à sa place d'origine (après sa voisine d'origine).
 *  Gardé pour toutes les enquêtes photo : « genealogie-enquete-photo-onglets » = {order, hidden, more} (suit la base, lib/settings.php ;
 *  dans les « 💾 Réglages enregistrés »). Consultation, base en lecture seule, invité : les choix s'appliquent, pas de « ⚙ Réorganiser ».
 *  API : LCNDA_EXT.enquetePhotoOnglets = {KEY, prefs(), save(p), arrange(tabs, active), barHtml(lay, ro), menu(btn, lay, {ro, go, redraw})}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-enquete-photo-onglets';
    const ids = a => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && x && x.length <= 80))].slice(0, 100) : []);

    function prefs() {
        let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
        return v && typeof v === 'object' && !Array.isArray(v) ? {order: ids(v.order), hidden: ids(v.hidden), more: ids(v.more)} : {order: [], hidden: [], more: []};
    }
    function save(p) {
        const v = p ? {order: ids(p.order), hidden: ids(p.hidden), more: ids(p.more)} : null;
        try { if (!v || (!v.order.length && !v.hidden.length && !v.more.length)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {}
    }
    const readOnly = ro => !!ro || (UI().menus?.readOnly ? UI().menus.readOnly() : document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    /** l'ordre gardé ; un onglet jamais rangé vient après sa voisine d'origine (même règle que les menus : UI.menus.ordered) */
    function ordered(entries, order) {
        if (UI().menus?.ordered) return UI().menus.ordered(entries, order);
        const pos = new Map(order.map((k, i) => [k, i]));
        return entries.map((e, i) => [e, pos.has(e.key) ? pos.get(e.key) : -1, i]).sort((a, b) => (a[1] < 0 || b[1] < 0 ? a[2] - b[2] : a[1] - b[1])).map(x => x[0]);
    }
    /** arrange([[clé, nom]…], onglet ouvert) → {shown: [[clé, nom, temp]…] (temp : ouvert mais masqué ou « Dans ⋯ »), more: [[clé, nom]…], all} */
    function arrange(tabs, active) {
        const p = prefs(), hid = new Set(p.hidden), more = new Set(p.more);
        const list = ordered(tabs.map(([key, label]) => ({key, label})), p.order);
        let shown = list.filter(e => e.key === active || (!hid.has(e.key) && !more.has(e.key)));
        if (!shown.length && list.length) shown = [list[0]]; // (jamais une rangée vide)
        return {shown: shown.map(e => [e.key, e.label, hid.has(e.key) || more.has(e.key)]), more: list.filter(e => more.has(e.key) && !shown.includes(e)).map(e => [e.key, e.label]), all: tabs};
    }
    /** le bouton « ⋯ » au bout des onglets : toujours là pour ranger ; en lecture seule, seulement s'il y a des onglets « Dans ⋯ » */
    function barHtml(lay, ro) {
        if (readOnly(ro) && !lay.more.length) return '';
        const t = lay.more.length ? T('Autres onglets ({n}), et ranger les onglets', {n: lay.more.length}) : T('Ranger les onglets');
        return `<button type="button" class="ep-tabs-more${lay.more.length ? ' has-more' : ''}" data-ep-tabs-more aria-haspopup="menu" title="${esc(t)}" aria-label="${esc(t)}">⋯${lay.more.length ? `<small>${lay.more.length}</small>` : ''}</button>`;
    }
    /** ⚙ Réorganiser les onglets… : la fenêtre commune des menus, avec « Dans ⋯ » */
    function openReorg(lay, redraw, ro) {
        const M = UI().menus; if (!M?.open || readOnly(ro)) return null;
        const entries = lay.all.map(([key, label]) => ({key, g: 0, icon: '', label: String(label)}));
        return M.open('ep:tabs', entries, T('Onglets de l’enquête photo'), {more: true, prefs, save, key: KEY, eyebrow: T('ENQUÊTE PHOTO'), head: T('⚙ Réorganiser les onglets'),
            intro: T('Pour chaque onglet : « Affiché », « Dans ⋯ » (il s’ouvre depuis le ⋯ au bout des onglets) ou « Masqué ». Glisse ⠿, ou ↑ / ↓, pour l’ordre. Gardé pour toutes les enquêtes photo.'),
            note: T('L’onglet ouvert reste toujours visible, même masqué, tant qu’il est ouvert.'), reset: T('Remettre comme au départ'), label: T('Onglets de l’enquête photo'), onChange: redraw});
    }
    function menu(btn, lay, {ro = false, go = () => {}, redraw = () => {}} = {}) {
        const items = lay.more.map(([k, l]) => ({key: 'tab:' + k, icon: '', label: String(l), run: () => go(k)}));
        if (!readOnly(ro)) items.push(...(items.length ? ['-'] : []), {key: 'reorg', icon: '⚙', label: T('Réorganiser les onglets…'), run: () => openReorg(lay, redraw, ro)});
        if (!items.length) return null;
        return UI().menuAt?.(btn, items, {title: T('Onglets'), reorder: false, id: 'ep:tabs-menu'});
    }

    ext.enquetePhotoOnglets = {KEY, prefs, save, arrange, barHtml, menu, open: openReorg};
})();
