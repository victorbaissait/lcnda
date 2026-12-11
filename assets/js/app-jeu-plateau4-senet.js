/* LCNDA — ☥ Senet (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; écran des courses app-jeu-plateau4.js ;
 * moteur app-jeu-plateau4-senet-moteur.js). Le jeu de l'Égypte ancienne, avec des règles reconstituées (on ne connaît pas les vraies).
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur si on veut.
 */
(() => {
    'use strict';
    const P4 = () => window.LCNDA_JEUX_PLATEAU4, S = () => window.LCNDA_SENET;
    if (!P4() || !window.LCNDA_JEUX_FAMILLE || !window.LCNDA_JEUX_PLATEAU) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const MARK = {14: '☥', 25: '✦', 26: '≈', 27: 'Ⅲ', 28: 'Ⅱ', 29: 'Ⅰ'};
    const MARK_TXT = {14: 'maison de la renaissance', 25: 'belle maison : on doit s’y arrêter', 26: 'l’eau : retour à la case 15', 27: 'sortie avec 3', 28: 'sortie avec 2', 29: 'sortie avec 1'};
    /** la place de la case q sur le plateau de 3 × 10 (parcours en « S ») */
    const place = q => { const r = Math.floor(q / 10), k = q % 10; return {r, c: r === 1 ? 9 - k : k}; };
    const RULES = () => `${P4().hist(i18n('Le senet se jouait déjà en Égypte il y a plus de 5 000 ans ; on en a trouvé dans des tombes, jusqu’à celle de Toutânkhamon. Ses vraies règles sont perdues : celles-ci sont une <b>reconstitution</b> moderne, proposée par des historiens du jeu.'), {fr: 'Senet', en: 'Senet', de: 'Senet'})}
        <p>${i18n('Le plateau a <b>30 cases</b> en 3 rangées, parcourues en « S ». Chacun a <b>5 pions</b>, posés en alternance sur les 10 premières cases. Le premier qui a fait sortir tous ses pions gagne.')}</p>
        <ul><li>${i18n('<b>Les bâtonnets</b> : 4 bâtonnets, une face claire et une sombre. 1, 2, 3 ou 4 faces claires = 1 à 4 cases ; aucune = 5. Avec 1, 4 ou 5, on rejoue.')}</li>
        <li>${i18n('On avance un pion, jamais sur un des siens. Sur un pion <b>seul</b> de l’autre, on <b>échange les places</b>. Deux pions côte à côte se protègent ; trois à la suite forment un mur qu’on ne peut pas passer.')}</li>
        <li>${i18n('<b>Case 26 ✦</b> (la belle maison) : tout pion doit s’y arrêter avant d’aller plus loin. De là, 5 le fait sortir.')}</li>
        <li>${i18n('<b>Case 27 ≈</b> (l’eau) : le pion retourne à la case 15 ☥ (ou à la première case libre avant elle).')}</li>
        <li>${i18n('<b>Cases 28, 29, 30</b> : on sort avec exactement 3, 2 ou 1. Les cases 26, 28, 29 et 30 sont sûres : pas d’échange.')}</li>
        <li>${i18n('Sans coup possible, la main passe.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer les bâtonnets », puis touche un de tes pions et sa case d’arrivée. Clavier : flèches, Entrée. ↶ (⌘Z) défait, Échap pause.')}</p>`;
    P4().raceRegister({
        key: 'senet', short: 'Senet', icon: '☥', label: '☥ Senet (Égypte ancienne)', title: 'Senet', eyebrow: 'SENET',
        desc: 'Le jeu de l’Égypte ancienne : une course de 30 cases avec des bâtonnets, où l’on échange sa place avec les pions de l’autre. Règles reconstituées. À deux ou contre l’ordinateur.',
        rulesHint: 'Avec 1, 4 ou 5 on rejoue. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie du pharaon', fieldsNote: '4 bâtonnets, 5 pions chacun, 30 cases. Règles reconstituées.',
        sideName: i => (i === 0 ? '△ Cônes (commencent)' : '▢ Bobines'),
        rules: RULES, engine: S, cls: 'jsn', endPos: 30,
        throwWhat: 'les bâtonnets', rollLabel: '☥ Lancer les bâtonnets',
        howTo: 'Touche un de tes pions puis sa case d’arrivée. Clavier : flèches, Entrée. ⌘Z annule, Échap pause.',
        throwHtml: s => P4().sticksSvg(s.sticks),
        score: (s, p) => s.pos[p].filter(x => x === 30).length,
        news(r, nameOf) {
            const who = nameOf(r.p);
            if (r.off) return i18n('{name} fait sortir un pion.', {name: who});
            if (r.water != null) return i18n('{name} tombe dans l’eau : retour à la case {n}.', {name: who, n: r.water + 1});
            if (r.swap) return i18n('{name} échange sa place avec un pion de {other}.', {name: who, other: nameOf(1 - r.p)});
            return '';
        },
        board(s, x) {
            const {esc} = x, E = S();
            let cells = '';
            for (let q = 0; q < 30; q++) {
                const {r, c} = place(q), o = E.owner(s, q);
                const cls = ['jsn-c', MARK[q] ? 'is-mark' : '', q === 25 || q >= 27 ? 'is-safe' : '', q === 26 ? 'is-water' : '', x.froms.has(q) ? 'is-mov' : '', x.sel === q ? 'is-sel' : '', x.dests.has(q) ? 'is-to' : '', x.last && (x.last.from === q || x.last.to === q) ? 'is-last' : ''].filter(Boolean).join(' ');
                const what = [o >= 0 ? i18n('un pion de {name}', {name: x.nameOf(o)}) : i18n('case libre'), MARK_TXT[q] ? i18n(MARK_TXT[q]) : ''].filter(Boolean).join(', ');
                cells += `<button type="button" class="${cls}" data-q="${q}" data-r="${r}" data-c="${c}" style="grid-row:${r + 1};grid-column:${c + 1}" aria-label="${esc(i18n('Case {n} : {what}', {n: q + 1, what}))}">
                    <small class="jsn-n">${q + 1}</small>${MARK[q] ? `<span class="jsn-mark" aria-hidden="true">${MARK[q]}</span>` : ''}${o >= 0 ? `<span class="jsn-pc is-p${o}" style="--pc:${esc(x.color(o))}"></span>` : ''}${x.dests.has(q) ? '<span class="jsn-dot"></span>' : ''}</button>`;
            }
            const out = [0, 1].map(p => `<span class="jsn-out" title="${esc(i18n('Pions sortis'))}"><span class="jsn-pc is-p${p}" style="--pc:${esc(x.color(p))}"></span> × ${s.pos[p].filter(v => v === 30).length}</span>`).join('');
            return `<div class="jsn-board" role="grid" aria-label="${esc(i18n('Le plateau de senet'))}">${cells}</div><p class="jsn-outs">${esc(i18n('Sortis :'))} ${out}</p>`;
        },
    });
})();
