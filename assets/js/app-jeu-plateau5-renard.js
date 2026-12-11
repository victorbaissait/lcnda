/* LCNDA — 🦊 Le renard et les poules (Jeux de la famille, app-jeu-famille.js ; écran commun app-jeu-plateau5.js ; moteur
 * app-jeu-plateau5-renard-moteur.js). La croix de 33 trous : un renard qui prend en sautant contre 13 poules qui ne reculent pas.
 * On choisit son camp (les poules sont le joueur 1, le renard le joueur 2) ; à deux sur le même écran ou contre l'ordinateur.
 */
(() => {
    'use strict';
    const F = () => window.LCNDA_RENARD, P4 = () => window.LCNDA_JEUX_PLATEAU4, P5 = () => window.LCNDA_JEUX_PLATEAU5;
    if (!F() || !P4() || !P5()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = g => `${P4().hist(i18n('Le jeu du renard (« fox and geese ») se jouait déjà dans l’Islande des sagas, au Moyen Âge, sous le nom de « hala-tafl » ; on le dessine depuis sur le plateau en croix du solitaire.'), {fr: 'Jeu_du_renard_et_des_poules', en: 'Fox_games', de: 'Fuchs_und_Gänse'})}
        <p>${i18n('Le plateau en croix a <b>33 trous</b>. <b>13 poules</b> en bas contre <b>un renard</b> au milieu. Les poules commencent ; on joue chacun son tour, le long des lignes.')}</p>
        <ul><li>${i18n('<b>Une poule</b> avance d’un pas vers le haut ou de côté, <b>jamais en arrière</b>. Elle ne saute pas et ne prend pas.')}</li>
        <li>${i18n('<b>Le renard</b> va d’un pas dans tous les sens. Il <b>prend une poule en sautant par-dessus</b> quand le trou derrière elle est libre, et peut enchaîner plusieurs sauts (ou s’arrêter). Prendre n’est pas obligé.')}</li>
        <li>${i18n('<b>Les poules gagnent</b> si le renard ne peut plus bouger, ou si elles remplissent les 9 trous du <b>poulailler</b> (le bras du haut et le carré sous lui, marqués).')}</li>
        <li>${i18n('<b>Le renard gagne</b> quand il ne reste que 8 poules ou moins : elles ne peuvent plus remplir le poulailler. Celui qui ne peut plus bouger perd. 60 coups sans prise ni poule qui monte : partie nulle.')}</li>
        ${g?.cfg?.diag ? `<li>${i18n('<b>Option « diagonales »</b> : on suit aussi les lignes en diagonale tracées sur le plateau ; le renard y est plus fort.')}</li>` : ''}</ul>
        <p>${i18n('<b>Jouer</b> : touche une pièce puis son trou d’arrivée ; pour plusieurs sauts, chaque trou l’un après l’autre. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    const onBoard = i => { const [r, c] = F().rc(i); return F().on(r, c); };
    P5().pointsRegister({
        key: 'renard', short: 'Renard et poules', icon: '🦊', label: '🦊 Le renard et les poules', title: 'Le renard et les poules', eyebrow: 'LE RENARD ET LES POULES',
        desc: 'Un renard contre 13 poules sur la croix de 33 trous : il les mange en sautant, elles doivent l’enfermer ou remplir le poulailler. Choisis ton camp, à deux ou contre l’ordinateur.',
        rulesHint: 'Les poules commencent. Le joueur 1 a les poules, le joueur 2 le renard. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le renard du poulailler', cls: 'jrn', W: 7, boardLabel: 'Le plateau en croix du renard et des poules',
        engine: () => F(), rules: RULES,
        sides: ['🐔 Les 13 poules (commencent)', '🦊 Le renard'],
        defaults: () => ({diag: false}),
        clean: c => ({diag: !!c.diag}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les lignes'))}</span>${h.seg('diag', [[0, h.esc(i18n('droites seulement'))], [1, h.esc(i18n('avec les diagonales'))]], c.diag ? 1 : 0)}</div>`,
        onSeg: (k, v, c) => { if (k === 'diag') c.diag = Number(v) === 1; },
        create: c => F().create({diag: c.diag}),
        onBoard: i => onBoard(i),
        at: (s, i) => s.b[i],
        special: i => (F().COOP.includes(i) ? 'is-coop' : ''),
        lines: (E, s) => P5().linesSvg(7, onBoard, i => E.dirs(s, i)),
        piece: v => (v === 'R' ? '<span class="jrn-pc is-fox" aria-hidden="true">🦊</span>' : '<span class="jrn-pc is-hen" aria-hidden="true">🐔</span>'),
        mine: (s, i) => (s.turn === 0 ? s.b[i] === 'P' : s.b[i] === 'R'),
        what: v => (v === 'R' ? i18n('le renard') : v === 'P' ? i18n('une poule') : i18n('trou libre')),
        reasons: {enferme: 'le renard est enfermé', poulailler: 'les poules ont rempli le poulailler', mange: 'il ne reste plus assez de poules', bloquees: 'les poules ne peuvent plus bouger', abandon: 'abandon', calme: 'Partie nulle : 60 coups sans prise ni poule qui monte.', repetition: 'Partie nulle : la même position trois fois.'},
        score: (s, p) => (p === 0 ? F().geese(s) : 13 - F().geese(s)),
        note: s => i18n('Poules : {n} (il en faut au moins 9). Poulailler : {k} sur 9.', {n: F().geese(s), k: F().COOP.filter(i => s.b[i] === 'P').length}),
        recKey: (c, ai) => `ia-${c.players[ai].ai}-${ai ? 'poules' : 'renard'}${c.diag ? '-diag' : ''}`,
        colors: ['#f4f1ea', '#c2571a'],
    });
})();
