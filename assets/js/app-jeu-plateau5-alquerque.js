/* LCNDA — ⛁ Alquerque (Jeux de la famille, app-jeu-famille.js ; écran commun app-jeu-plateau5.js ; moteur app-jeu-plateau5-alquerque-moteur.js).
 * Le vieux jeu de prises de l'Espagne mauresque, ancêtre des dames : 5 × 5 points, 12 pièces chacun, prises en sautant, rafles.
 * Prises obligatoires ou libres (au choix). À deux sur le même écran ou contre l'ordinateur.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_ALQUERQUE, P4 = () => window.LCNDA_JEUX_PLATEAU4, P5 = () => window.LCNDA_JEUX_PLATEAU5;
    if (!A() || !P4() || !P5()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = g => `${P4().hist(i18n('L’alquerque (de l’arabe « al-qirkat ») est décrit dans le Livre des jeux d’Alphonse X de Castille, en 1283 ; venu d’Espagne, il a donné naissance au jeu de dames.'), {fr: 'Alquerque', en: 'Alquerque', de: 'Alquerque'})}
        <p>${i18n('Plateau de <b>5 × 5 points</b> reliés par des lignes. <b>12 pièces</b> chacun ; seul le point du milieu est libre. Les blancs (en bas) commencent.')}</p>
        <ul><li>${i18n('Une pièce avance d’un pas le long d’une ligne vers un point libre : en avant, en diagonale avant ou de côté, <b>jamais en arrière</b>.')}</li>
        <li>${i18n('Elle <b>prend</b> en sautant par-dessus une pièce adverse voisine, le long d’une ligne, quand le point derrière est libre — dans tous les sens, même en arrière. Elle peut enchaîner plusieurs prises (une <b>rafle</b>).')}</li>
        <li>${g?.cfg?.force === false ? i18n('<b>Prises libres</b> (l’option choisie) : prendre n’est pas obligé, et on peut s’arrêter au milieu d’une rafle.') : i18n('<b>Prises obligatoires</b> (l’option choisie) : si on peut prendre, on doit prendre, et aller au bout de la rafle.')}</li>
        <li>${i18n('On gagne en prenant toutes les pièces de l’autre, ou en le bloquant. 30 coups chacun sans prise, ou la même position trois fois : partie nulle.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une pièce puis son point d’arrivée ; pour une rafle, chaque point l’un après l’autre. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    P5().pointsRegister({
        key: 'alquerque', short: 'Alquerque', icon: '⛁', label: '⛁ Alquerque', title: 'Alquerque', eyebrow: 'ALQUERQUE',
        desc: 'L’ancêtre des dames, venu d’Espagne : 12 pièces chacun sur 5 × 5 points, on prend en sautant, plusieurs fois de suite. Prises obligatoires ou libres, à deux ou contre l’ordinateur.',
        rulesHint: 'Les blancs commencent. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’alquerque du dimanche', cls: 'jaq', W: 5, boardLabel: 'Le plateau d’alquerque',
        engine: () => A(), rules: RULES,
        sides: ['⚪ Blancs (en bas, commencent)', '⚫ Noirs (en haut)'],
        defaults: () => ({force: true}),
        clean: c => ({force: c.force !== false}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les prises'))}</span>${h.seg('force', [[1, h.esc(i18n('obligatoires'))], [0, h.esc(i18n('libres'))]], c.force === false ? 0 : 1)}</div>`,
        onSeg: (k, v, c) => { if (k === 'force') c.force = Number(v) === 1; },
        create: c => A().create({force: c.force !== false}),
        onBoard: () => true,
        at: (s, i) => s.b[i],
        lines: E => P5().linesSvg(5, () => true, i => E.dirs(i)),
        piece: v => `<span class="jaq-pc ${v ? 'is-b' : 'is-w'}" aria-hidden="true"></span>`,
        mine: (s, i) => s.b[i] === s.turn,
        what: v => (v === 0 ? i18n('une pièce blanche') : v === 1 ? i18n('une pièce noire') : i18n('point libre')),
        reasons: {plus: 'plus aucune pièce en face', bloque: 'l’autre ne peut plus bouger', abandon: 'abandon', calme: 'Partie nulle : 30 coups chacun sans prise.', repetition: 'Partie nulle : la même position trois fois.'},
        score: (s, p) => A().count(s, p),
        note: s => (s.force ? i18n('Prises obligatoires, jusqu’au bout de la rafle.') : i18n('Prises libres : on peut s’arrêter au milieu d’une rafle.')),
        recKey: (c, ai) => `ia-${c.players[ai].ai}-${c.force === false ? 'libre' : 'oblige'}`,
        colors: ['#f4f1ea', '#222'],
    });
})();
