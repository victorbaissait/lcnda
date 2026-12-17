/**
 * ✨ Trésors — 💡 Idées par onglet (docs/design/idees-par-onglet.html), lot « c » : 📚 Les livres de sa jeunesse.
 *  Pour chaque ancêtre (fiches sûres seulement : ni vivants, ni confidentiels), l'année de ses 15 ans, et des liens ↗ vers les livres parus
 *  cette année-là (Wikipédia : « {année} en littérature », recherche « roman {année} » ; Gallica : les livres datés de l'année).
 *  Comme « 🎶 Les tubes de chaque époque » : des liens seulement, seule l'année part, rien n'est copié ni gardé.
 *  Aides communes : ext.L21 (heritage-tresors-lot21.js). Essais : tests/test-idees36-c.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const H = () => ext.L21;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const L = ext.livresJeunesse = {};
    /** les liens d'une année (seule l'année part) */
    L.links = y => [
        ...(y >= 1500 ? [{label: i18n('{year} en littérature (Wikipédia)', {year: String(y)}), url: `https://fr.wikipedia.org/wiki/${y}_en_litt%C3%A9rature`}] : []),
        {label: i18n('Chercher « roman {year} » (Wikipédia)', {year: String(y)}), url: `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(`roman paru en ${y}`)}`},
        {label: i18n('Livres de {year} (Gallica, BnF)', {year: String(y)}), url: `https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`(dc.type all "monographie") and (dc.date all "${y}")`)}`}];
    /** l'année des 15 ans, seulement s'il les a eus */
    L.rows = (T, tr) => H().lineage(T, tr, 6).filter(({p}) => p.by && (!p.dy || p.dy >= p.by + 15) && p.by + 15 <= new Date().getFullYear()).map(({p, gen}) => ({y: p.by + 15, name: T.name(p), gen})).sort((a, b) => a.y - b.y);
    const svgOf = rows => { const W = 800, Hh = 90 + rows.length * 30; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" font-family="Georgia,serif"><rect width="${W}" height="${Hh}" fill="#fbf8ef"/><text x="40" y="50" font-size="26" font-weight="700">📚 ${esc(i18n('Les livres de leur jeunesse'))}</text>${rows.map((r, i) => `<text x="40" y="${95 + i * 30}" font-size="17"><tspan font-weight="700">${r.y}</tspan> · ${esc(i18n('les 15 ans de {name}', {name: r.name}))}</text>`).join('')}</svg>`; };
    async function render(host, T) {
        H().injectCss(); const tr = await T.tree(), rows = L.rows(T, tr);
        host.innerHTML = rows.length ? `<p class="h-l21-note">${esc(i18n('Ce qu’on pouvait lire à 15 ans : pour chaque ancêtre, l’année de ses 15 ans et des liens ↗ vers les livres parus cette année-là. Seule l’année part sur Internet, rien n’est copié ici.'))}</p><ul class="h-l21-list" data-livres>${rows.map(r => `<li data-livre-year="${r.y}"><b>${r.y}</b> · ${esc(i18n('les 15 ans de {name}', {name: r.name}))}<br>${L.links(r.y).map(l => H().src(l.url, l.label)).join(' ')}</li>`).join('')}</ul>`
            : T.empty(i18n('Pas encore de dates de naissance d’ancêtres dans l’arbre.'), {icon: '📚'});
        if (!rows.length) return;
        T.actions(host, {print: {attrs: 'data-livres-print', run: () => T.printNode(i18n('Les livres de leur jeunesse'), host)},
            layout: async () => { const svg = svgOf(rows); const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await T.toLayout(i18n('Les livres de leur jeunesse'), url, {w: 210, h: 297, title: i18n('Les livres de leur jeunesse')}); }});
    }
    F.push({key: 'livres-jeunesse', group: 'decouvrir', icon: '📚', title: 'Les livres de sa jeunesse', desc: 'Pour chaque ancêtre, l’année de ses 15 ans et des liens vers les livres parus cette année-là.', render});
})();
