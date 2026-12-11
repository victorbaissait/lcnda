/* LCNDA — 🎲 Jeux de plateau (2) : ce qu'ont en commun le Backgammon, l'Awalé, le Jeu du moulin, les Dames chinoises et le 421
 * (posé sur app-jeu-plateau.js, la barre commune, et app-jeu-famille.js, le cadre des jeux de la famille).
 * Ici : « 👪 La famille sur les pions » (aucune, un prénom, un portrait : un ancêtre par joueur, jamais un vivant ni une fiche
 * confidentielle), un dé en SVG, le clavier sur un plateau aux cases non alignées (les flèches vont à la case la plus proche).
 * window.LCNDA_JEUX_PLATEAU2 = {famField, famClean, famPick, famBadge, famFace, famTitle, dieSvg, pointNav, aiSeat, humanCount}
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const FAM = ['', 'prenoms', 'portraits'];
    const famClean = v => (FAM.includes(v) ? v : '');
    /** le choix « 👪 La famille sur les pions » de la préparation (h : les aides du cadre) */
    const famField = (c, h, what = 'pions') => `<div class="jf-row"><span class="jf-lab">👪 ${h.esc(what === 'joueurs' ? i18n('La famille autour de la table') : i18n('La famille sur les pions'))}</span>${h.seg('fam', [['', h.esc(i18n('Non'))], ['prenoms', h.esc(i18n('Un prénom d’ancêtre'))], ['portraits', h.esc(i18n('Un portrait d’ancêtre'))]], c.fam || '')}</div>`;
    /** un ancêtre par joueur (portraits d'abord quand on en veut) : [{id, first, last, name, g, photo}] — jamais un vivant ni une fiche confidentielle */
    async function famPick(seed, n, mode) {
        if (!mode) return [];
        const L = window.LCNDA_JEUX_LOGIQUE, J = window.LCNDA_JEUX_FAMILLE;
        try {
            const d = await J.loadData();
            let list = (d.persons || []).filter(x => x && !x.living && !x.priv && !x.mem && x.first).map(x => ({id: x.id, first: x.first, last: x.last || '', name: `${x.first} ${String(x.last || '').toLocaleUpperCase('fr-FR')}`.trim(), g: x.g || 'u', photo: x.photo || ''}));
            list = L.shuffle(list, L.rng(String(seed) + ':plateau2'));
            if (mode === 'portraits') list.sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0));
            // des prénoms différents autour de la table
            const out = [], seen = new Set();
            for (const p of list) { if (seen.has(p.first)) continue; seen.add(p.first); out.push(p); if (out.length >= n) break; }
            return out;
        } catch (_) { return []; }
    }
    /** l'ancêtre d'un joueur, en petit, à côté de son nom */
    const famBadge = (api, a, mode, size = 22) => (!a || !mode ? '' : mode === 'portraits' ? `<span class="jp2-badge" title="${esc(a.name)}">${api.avatar({id: a.id, first: a.first, last: a.last, g: a.g, photo: a.photo}, size)}</span>` : `<span class="jp2-badge is-name" title="${esc(a.name)}">${esc(a.first)}</span>`);
    /** ce qu'on voit sur un pion : le portrait, ou l'initiale du prénom */
    const famFace = (api, a, mode, size = 26) => (!a || !mode ? '' : mode === 'portraits' ? `<span class="jp2-face">${api.avatar({id: a.id, first: a.first, last: a.last, g: a.g, photo: a.photo}, size)}</span>` : `<b class="jp2-ini">${esc(String(a.first).charAt(0).toLocaleUpperCase('fr-FR'))}</b>`);
    const famTitle = a => (a ? ` (${a.name})` : '');
    const FACE = {1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]]};
    const dieSvg = v => `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="3" y="3" width="54" height="54" rx="10"/>${(FACE[v] || []).map(([y, x]) => `<circle cx="${14 + x * 16}" cy="${14 + y * 16}" r="5.6"/>`).join('')}</svg>`;
    /** clavier sur des cases placées librement ([data-x][data-y] en nombres) : les flèches vont à la plus proche dans ce sens, Entrée / Espace = clic */
    function pointNav(box, signal, sel = '[data-x][data-y]') {
        if (!box) return;
        const all = [...box.querySelectorAll(sel)]; if (!all.length) return;
        const cur = all.find(c => c.tabIndex === 0) || box.querySelector(`${sel}.is-sel`) || all[0];
        all.forEach(c => { c.tabIndex = c === cur ? 0 : -1; });
        box.addEventListener('keydown', e => {
            const b = e.target.closest(sel); if (!b || !box.contains(b)) return;
            const d = {ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1]}[e.key];
            if (d) {
                e.preventDefault();
                const x = Number(b.dataset.x), y = Number(b.dataset.y);
                let best = null;
                for (const c of box.querySelectorAll(sel)) {
                    if (c === b) continue;
                    const dx = Number(c.dataset.x) - x, dy = Number(c.dataset.y) - y, along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0]);
                    if (along <= 0.01) continue;
                    const score = along + across * 2.2;
                    if (!best || score < best.score) best = {c, score};
                }
                if (best) { box.querySelectorAll(sel).forEach(c => { c.tabIndex = -1; }); best.c.tabIndex = 0; best.c.focus(); }
                return;
            }
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); }
        }, {signal});
    }
    const humanCount = c => c.players.filter(p => !p.ai).length;

    window.LCNDA_JEUX_PLATEAU2 = {famField, famClean, famPick, famBadge, famFace, famTitle, dieSvg, pointNav, humanCount, esc};
})();
