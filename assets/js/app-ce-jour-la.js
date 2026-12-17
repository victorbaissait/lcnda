/* LCNDA — 📅 « Ce jour-là » : une seule icône, et une ligne « Voir aussi » entre les versions (maquette docs/design/harmonisation-32.html, C5).
 * Les versions qui existaient déjà (rien n'est recopié, cette ligne y mène seulement) :
 *   📅 dans la famille       ✨ Trésors → « 📅 Ce jour-là » (heritage-tresors-decouvrir.js, clé ce-jour-la)
 *   🌍 dans le monde         ✨ Trésors → « 🗞️ La une du jour » (heritage-tresors-epoque.js, clé une-du-jour)
 *   🌙 météo et lune         ✨ Trésors → « 🌦️ Le temps qu’il faisait » (heritage-tresors-epoque.js, clé meteo-jour)
 *   🎂 anniversaires du jour  le widget « 🎂 Dates à fêter » du Tableau de bord (heritage-dates-feter.js, bloc today)
 * Le champ de fiche « 📅 Ce jour-là » (heritage-champs-plus-f.js) et le carré du bureau ont aussi la ligne.
 * window.LCNDA_CE_JOUR = {KINDS, seeAlso(sauf, {cls}), appendTo(hôte, sauf), open(sorte)} ; un clic sur [data-cjl-go] ouvre la version.
 */
(function () {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = () => (window.LCNDA_EXT = window.LCNDA_EXT || {});
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    // [clé, icône, texte court de la ligne « Voir aussi », trésor à ouvrir (ou null : le tableau de bord)]
    const KINDS = [
        ['famille', '📅', 'dans la famille', 'ce-jour-la'],
        ['monde', '🌍', 'dans le monde', 'une-du-jour'],
        ['meteo', '🌙', 'météo et lune', 'meteo-jour'],
        ['anniv', '🎂', 'anniversaires du jour', null],
    ];
    function open(kind) {
        const k = KINDS.find(x => x[0] === kind); if (!k) return;
        if (k[3]) {
            if (ext().tresors?.open) return ext().tresors.open(k[3]);
            return A()?.toast?.(T('Les Trésors ne sont pas chargés.'), 'error');
        }
        // 🎂 le widget « Dates à fêter » (l'ancien « Anniversaires du jour ») du tableau de bord
        A()?.setModule?.('dashboard');
        setTimeout(() => { const w = document.querySelector('[data-df-list]')?.closest('.card'); w?.scrollIntoView?.({block: 'center', behavior: 'smooth'}); }, 400);
    }
    /** la ligne « Voir aussi : … » (sans la version où l'on est déjà) */
    function seeAlso(except = '', o = {}) {
        const items = KINDS.filter(k => k[0] !== except).map(([k, ic, l]) => `<button type="button" class="link-button cjl-go" data-cjl-go="${k}">${ic} ${esc(T(l))}</button>`);
        return `<p class="cjl-also${o.cls ? ' ' + o.cls : ''}" data-cjl-also><span class="cjl-also-lab">${esc(T('Voir aussi :'))}</span> ${items.join('<span class="cjl-sep" aria-hidden="true"> · </span>')}</p>`;
    }
    function appendTo(host, except) {
        if (!host || host.querySelector(':scope > [data-cjl-also]')) return;
        host.insertAdjacentHTML('beforeend', seeAlso(except));
    }
    /** un rendu de trésor, puis la ligne « Voir aussi » en bas */
    const after = (except, render) => async (host, Tr) => { const r = await render(host, Tr); appendTo(host, except); return r; };
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-cjl-go]'); if (!b) return;
        e.preventDefault(); open(b.dataset.cjlGo);
    });
    window.LCNDA_CE_JOUR = {KINDS, seeAlso, appendTo, after, open};
})();
