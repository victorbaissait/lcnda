/* LCNDA — 🎲 Jeux traditionnels, 2e lot : une course et des semailles. Ici, la fiche de chaque jeu (textes, réglages, règle) ; les moteurs et les
 * dessins sont dans app-jeu-trad2-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🏁 Pachisi (pachisi), l'Inde : la course en croix, au lancer de coquillages ;
 *  - 🌱 Le mancala à quatre rangées (mancala4), l'Afrique de l'Est et du Sud : hus, omweso ou bao.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD2?.[k];
    const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

    /* ═════════ 🏁 Pachisi ═════════ */
    /**
     * chaque joueur : une branche (un nom de famille), et ses pions : des ancêtres de cette branche ; un vide quand il en manque.
     * Rendu : les pions de la partie, joueur après joueur (pour l'impression), puis toujours 4 branches de 4 (le moteur lit celles-là : l'aperçu reste
     * juste quand on change le nombre de joueurs ou de pions).
     */
    function branches(list, c) {
        const near = x => x.sosa > 0 || x.gen >= 0, by = new Map(); for (const x of [...list.filter(near), ...list.filter(z => !near(z))]) { const f = flat(x.last); if (!f) continue; if (!by.has(f)) by.set(f, []); by.get(f).push(x); }
        const rank = f => by.get(f).filter(near).length * 1000 + by.get(f).length, asked = [0, 1, 2, 3].map(i => flat(c[`br${i}`])), auto = [...by.keys()].filter(f => !asked.includes(f)).sort((a, b) => rank(b) - rank(a) || (a < b ? -1 : 1));
        const rows = asked.map(f => { const l = by.get(f || auto.shift()) || []; return [0, 1, 2, 3].map(i => l[i] || {id: 0, first: '', last: '', name: ''}); });
        return [...rows.slice(0, c.players?.length || 2).flatMap(l => l.slice(0, Number(c.pawns) || 1)), ...rows.flat()];
    }
    Z.register({
        key: 'pachisi', icon: '🏁', label: '🏁 Pachisi, la course en croix', short: 'Pachisi', title: 'Pachisi, la course en croix', lot: 'jeux-trad2', engine: E('pachisi'),
        desc: 'On lance des coquillages : le nombre d’ouvertures vers le haut dit de combien on avance. Chacun sort du centre, fait le tour de la croix et revient au centre.',
        rulesHint: 'de 2 à 4, contre l’ordinateur ou en famille, 15 à 40 minutes, dès 6 ans.', namePh: 'Ex : Pachisi du soir',
        hist: ['Le pachisi vient de l’Inde. Au 16e siècle, la cour de l’empereur Akbar y jouait dans une cour pavée en plateau. C’est l’ancêtre des petits chevaux ; sa règle est traditionnelle, sans auteur connu.', {fr: 'Pachisi', en: 'Pachisi'}],
        players: {min: 2, max: 4, def: 4}, ai: true, aiN: 4,
        people: c => (c.players?.length || 2) * (Number(c.pawns) || 1) + 16, pick: branches, cut: c => c.players.map(() => Number(c.pawns) || 1),
        without: ['moves', 'speed'], defaults: () => ({moves: true}),
        fields: [
            {k: 'pawns', label: 'Pions chacun', type: 'range', min: 1, max: 4, step: 1, def: 2, group: 'forme', help: 'Avec 1, une course rapide, au hasard. Avec 4, la règle d’autrefois : de vrais choix, mais une longue partie.'},
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['jeton', 'Pions ronds'], ['carre', 'Pions carrés'], ['losange', 'Losanges'], ['portrait', 'Portraits d’ancêtres']], def: 'jeton', group: 'forme', look: true, help: 'Chaque couleur est une branche de ta famille ; avec les portraits, chaque pion est un ancêtre de cette branche.',
                sw: (D, g, v) => { D.piece(g, 34, 35, 21, {kind: v, color: D.PLAYERS[0], person: 1}); D.piece(g, 79, 35, 21, {kind: v, color: D.PLAYERS[3], person: 4}); }},
            {k: 'vit', label: 'La vitesse de la course', type: 'select', choices: [['normale', 'Normale'], ['rapide', 'Rapide'], ['sans', 'Sans animation']], def: 'normale', group: 'mouvement', look: true},
            {k: 'safe', label: 'Les cases d’abri', type: 'radio', choices: [['3', 'Trois par branche', 'La règle d’autrefois : le bout de la branche et une case sur chaque bord'], ['4', 'Quatre par branche', '✓ une case de plus à la sortie du centre · ✗ on se renvoie moins souvent']], def: '3', group: 'forme', adv: true},
            {k: 'safec', label: 'Comment les abris sont marqués', type: 'select', choices: [['croix', 'Une croix'], ['etoile', 'Une étoile'], ['noir', 'Une croix, tous de la même couleur']], def: 'croix', group: 'forme', adv: true, look: true},
            {k: 'abri', label: 'La couleur des abris', type: 'color', def: '', group: 'couleurs', adv: true, look: true, help: 'La couleur de chaque branche se choisit plus bas, à côté du nom du joueur.'},
            {k: 'cells', label: 'La couleur des cases', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'br0', label: 'La branche du 1er joueur', type: 'text', max: 24, def: '', ph: 'Ex : MAZAUD', group: 'textes', adv: true, help: 'Laisse vide : l’app prend les noms les plus fréquents parmi tes ancêtres.'},
            {k: 'br1', label: 'La branche du 2e joueur', type: 'text', max: 24, def: '', ph: 'Ex : LACOMBE', group: 'textes', adv: true},
            {k: 'br2', label: 'La branche du 3e joueur', type: 'text', max: 24, def: '', ph: 'Ex : DURAND', group: 'textes', adv: true},
            {k: 'br3', label: 'La branche du 4e joueur', type: 'text', max: 24, def: '', ph: 'Ex : VALOMBRE', group: 'textes', adv: true},
            {k: 'val', label: 'Écrire la valeur du lancer', type: 'check', def: true, group: 'textes', adv: true, look: true, help: 'Décoché : on compte les ouvertures soi-même.'},
            {k: 'teams', label: 'Par équipes de deux', type: 'check', def: false, group: 'regles', adv: true, help: 'À quatre joueurs seulement : ceux qui sont face à face jouent ensemble.'},
            {k: 'shells', label: 'Les coquillages', type: 'select', choices: [['5', 'Cinq coquillages'], ['6', 'Six coquillages'], ['7', 'Sept coquillages']], def: '6', group: 'regles', adv: true, help: 'Avec sept, les grands coups sont plus fréquents et la course va plus vite.'},
            {k: 'entry', label: 'Sortir du centre', type: 'radio', choices: [['libre', 'Avec n’importe quel lancer', '✓ chacun part tout de suite'], ['grace', 'Sur un grand coup', 'La règle d’autrefois : 6, 10 ou 25 avec six coquillages · ✗ on attend plus']], def: 'libre', group: 'regles', adv: true},
        ],
        ready: [
            {k: 'vite', name: 'Course rapide', hint: 'un pion chacun, tout va vite', cfg: {pawns: 1, vit: 'rapide', shells: '6', entry: 'libre', teams: false}},
            {k: 'branches', name: 'Les branches de la famille', hint: 'deux portraits d’ancêtres chacun', cfg: {pawns: 2, piece: 'portrait', entry: 'libre', teams: false}},
            {k: 'inde', name: 'Comme en Inde', hint: 'quatre pions, équipes de deux, sortie sur un grand coup', cfg: {pawns: 4, entry: 'grace', safe: '3', shells: '6', teams: true}},
        ],
        rules: c => {
            const sh = String(c.shells || '6'), team = !!c.teams && c.players?.length === 4, big = {5: '5, 10, 25', 6: '6, 10, 25', 7: '7, 10, 14, 25, 35'}[sh];
            const val = {5: 'Une ouverture vers le haut vaut 10, deux valent 2, trois valent 3, quatre valent 4, cinq valent 25 ; aucune vaut 5.', 6: 'Une ouverture vers le haut vaut 10, deux valent 2, trois valent 3, quatre valent 4, cinq valent 5, six valent 6 ; aucune vaut 25.', 7: 'Une ouverture vers le haut vaut 10, deux valent 2, trois valent 3, quatre valent 4, cinq valent 25, six valent 35, sept valent 14 ; aucune vaut 7.'}[sh];
            return `${li('Chaque pion part du centre, descend le milieu de sa branche, fait le tour de la croix dans le sens inverse des aiguilles d’une montre, puis remonte au centre.', val, ['{list} sont les grands coups : on rejoue.', {list: big}], c.entry === 'grace' ? 'Un pion sort du centre sur un grand coup. Un joueur qui n’a plus aucun pion en route sort avec n’importe quel lancer.' : 'Un pion sort du centre avec n’importe quel lancer.', 'Un pion qui arrive sur la case d’un adversaire le renvoie au centre, et on rejoue.', 'Sur une case d’abri, marquée d’une croix, un pion ne risque rien. Si un adversaire l’occupe, on ne peut pas s’y poser.', 'Pour rentrer au centre, il faut le nombre exact. Aucun lancer ne vaut 1 : un pion ne s’arrête donc jamais sur la dernière case.')}
            ${team ? `${h4('Par équipes')}${li('Les joueurs face à face jouent ensemble : ils ne se renvoient pas et partagent les abris.', 'Quand tes pions sont tous rentrés, tu lances pour ceux de ton partenaire.')}` : ''}
            ${h4('Qui gagne ?')}${li(team ? 'L’équipe qui ramène la première tous ses pions au centre.' : 'Le premier qui ramène tous ses pions au centre.', ['Si la course dure plus de {n} tours, le plus avancé gagne.', {n: 300}])}
            ${h4('Bon à savoir')}${li('Le nom du jeu vient du mot « vingt-cinq », en hindi : le plus grand coup aux six coquillages. Avec un 25, un pion qui sort du centre arrive juste sur un abri.', 'Quand un seul pion peut avancer, il avance tout seul. Autrefois, on pouvait refuser d’avancer ; ici, on avance dès qu’un pion le peut.', 'La valeur des coquillages change d’une région à l’autre.', 'Sur le plateau imprimé, des pièces de monnaie remplacent les coquillages : pile compte pour une ouverture.')}`;
        },
    });

    /* ═════════ 🌱 Le mancala à quatre rangées ═════════ */
    /** les deux bols : des ancêtres laboureurs, à défaut d'autres métiers de la terre, à défaut n'importe qui ; deux prénoms différents si possible */
    function ploughmen(list) {
        const first = x => flat(x.first || x.name).split(/\s+/)[0], rank = x => (/laboureu/i.test(x.job || '') ? 0 : /cultivat|agricult|paysan|fermi|m[ée]tay|journali|vigneron|jardini/i.test(x.job || '') ? 2 : 4) + (x.sosa > 0 || x.gen >= 0 ? 0 : 1);
        const L = list.map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(z => z[2]), a = L[0], b = L.find(x => x !== a && first(x) !== first(a)) || L[1]; return [a, b].filter(Boolean);
    }
    Z.register({
        key: 'mancala4', icon: '🌱', label: '🌱 Le mancala à quatre rangées', short: 'Mancala à quatre rangées', title: 'Le mancala à quatre rangées', lot: 'jeux-trad2', engine: E('mancala4'),
        desc: 'Chacun a deux rangées de trous. On ramasse un trou et on sème graine par graine. Si la dernière tombe dans un trou plein, on repart ; devant un trou adverse plein, on prend.',
        rulesHint: 'à deux ou contre l’ordinateur, 10 minutes, dès 7 ans.', namePh: 'Ex : Semailles du dimanche',
        hist: ['Les mancalas à quatre rangées viennent de l’Afrique de l’Est et du Sud : le hus de Namibie, l’omweso d’Ouganda, le bao de Zanzibar. Leurs règles sont traditionnelles, sans auteur connu.', {fr: 'Mancala', en: 'Mancala'}],
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['En bas, commence', 'En haut'],
        people: () => 2, pick: ploughmen, without: ['sign'], marks: false,
        fields: [
            {k: 'variant', label: 'Quel mancala ?', type: 'radio', choices: [['hus', 'Le hus de Namibie', '✓ la règle la plus simple · ✗ des parties courtes'], ['omweso', 'L’omweso d’Ouganda', '✓ on peut parfois semer à rebours pour prendre · ✗ il faut deux trous pleins en face'], ['bao', 'Le bao de Zanzibar', '✓ le plus riche : une maison à garder, des graines en main · ✗ une règle longue à apprendre']], def: 'hus', group: 'regles'},
            {k: 'grain', label: 'Dans les trous', type: 'piece', choices: [['g', 'Graines'], ['h', 'Haricots'], ['c', 'Cailloux'], ['k', 'Coquillages']], def: 'g', group: 'forme', look: true,
                sw: (D, g, v, w, h) => { const S = window.LCNDA_JEUX_TRAD2?.mancala4.seed; D.outline(g, q => q.arc(w / 2, h / 2, 31, 0, 7), {lw: 3}); [[-13, -8], [9, -13], [15, 6], [-3, 5], [-14, 12], [5, 18]].forEach(([x, y], i) => (S ? S(g, D, {kind: v, col: '', sr: 7}, i, w / 2 + x, h / 2 + y) : D.pawn(g, w / 2 + x, h / 2 + y, 6, {color: D.C.ink, depth: 0}))); }},
            {k: 'board', label: 'Le plateau', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir']], def: 'blanc', group: 'couleurs', look: true},
            {k: 'speed', label: 'La vitesse des semailles', type: 'range', min: 1, max: 5, step: 1, def: 3, group: 'mouvement', look: true},
            {k: 'nums', label: 'Écrire le nombre de graines', type: 'check', def: true, group: 'textes', look: true, help: 'Décoché : on compte les graines soi-même.'},
            {k: 'cols', label: 'Trous par rangée', type: 'select', choices: [['6', 'Six trous'], ['8', 'Huit trous'], ['12', 'Douze trous']], def: '8', group: 'forme', adv: true, help: 'Huit : le plateau le plus courant. Avec six, la partie est plus courte ; avec douze, plus longue.'},
            {k: 'hole', label: 'La forme des trous', type: 'select', choices: [['rond', 'Trous ronds'], ['carre', 'Trous carrés']], def: 'rond', group: 'forme', adv: true, look: true},
            {k: 'fill', label: 'Le motif du plateau', type: 'select', choices: [['uni', 'Aucun'], ['hachures', 'Hachures'], ['points', 'Points'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'forme', adv: true, look: true},
            {k: 'seedc', label: 'La couleur des graines', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.grain !== 'k'},
            {k: 'dir', label: 'Le sens des semailles', type: 'select', choices: [['inverse', 'Le sens inverse des aiguilles d’une montre'], ['montre', 'Le sens des aiguilles d’une montre']], def: 'inverse', group: 'regles', adv: true, help: 'Le premier est le sens traditionnel.', when: c => c.variant !== 'bao'},
            {k: 'moves', label: 'Montrer les semailles graine par graine', type: 'check', def: true, group: 'mouvement', adv: true, look: true, help: 'Décoché : le résultat est là tout de suite.'},
        ],
        ready: [
            {k: 'enfants', name: 'Pour commencer', hint: 'le hus, six trous par rangée, semailles lentes', cfg: {variant: 'hus', cols: '6', speed: 2, grain: 'h', nums: true}},
            {k: 'ouganda', name: 'Comme en Ouganda', hint: 'l’omweso, quatre graines par trou au départ', cfg: {variant: 'omweso', cols: '8', grain: 'g', board: 'blanc', speed: 3, nums: true, seedc: ''}},
            {k: 'zanzibar', name: 'Comme à Zanzibar', hint: 'le bao, sa maison et ses graines en main', cfg: {variant: 'bao', cols: '8', grain: 'g', board: 'bleu', speed: 3, nums: true}},
            {k: 'tete', name: 'Compter de tête', hint: 'les nombres sont cachés, des cailloux sur un plateau noir', cfg: {nums: false, grain: 'c', board: 'noir', seedc: ''}},
        ],
        rules: c => {
            const v = ['omweso', 'bao'].includes(c.variant) ? c.variant : 'hus', n = Number(c.cols) || 8, back = c.dir === 'montre', lap = ['Une semaille peut tourner très longtemps. Après {n} poignées ramassées dans le même tour, elle s’arrête là où elle est.', {n: 60}], long = ['Après {n} coups, celui qui a le plus de graines gagne.', {n: 200}];
            const own = 'Chacun a deux rangées, de son côté : la rangée du bord et la rangée de devant, face à l’adversaire.', go = 'À ton tour, choisis un de tes trous avec au moins deux graines. Ramasse-les toutes et sème-les une par une dans tes trous suivants, dans le sens des flèches.', stop = 'Si la dernière graine tombe dans un trou vide, ton tour est fini.', on = 'Si elle tombe dans un trou plein, ramasse tout ce trou et continue à semer.', lose = 'Celui qui, à son tour, n’a plus aucun trou avec au moins deux graines a perdu.', bowls = 'À la fin, chacun verse ses graines dans son bol, au prénom d’un ancêtre.';
            if (v === 'hus') return `${li(own, back ? 'Au départ, deux graines dans chaque trou du bord, et dans la moitié gauche de la rangée de devant.' : 'Au départ, deux graines dans chaque trou du bord, et dans la moitié droite de la rangée de devant.', go, stop, on, 'Mais si ce trou plein est dans ta rangée de devant, face à un trou adverse plein, tu prends les graines du trou adverse et celles du trou juste derrière. Sème-les à partir de ton trou suivant.')}
                ${h4('Qui gagne ?')}${li(lose, lap, long, bowls)}${h4('Ce qui est simplifié')}${p('En Namibie, il y a plusieurs façons de jouer. Souvent, il faut deux trous adverses pleins pour prendre ; ici, celui de devant suffit.')}`;
            if (v === 'omweso') return `${li(own, 'Au départ, quatre graines dans chaque trou du bord.', go, stop, on, 'Mais si ce trou plein est dans ta rangée de devant, et que les deux trous adverses en face sont pleins, tu prends toutes leurs graines. Sème-les à partir du trou d’où cette poignée est partie.', back ? 'Depuis tes quatre trous de droite, tu peux semer à rebours, seulement si la dernière graine prend aussitôt. Si cela arrive au milieu d’une semaille, le jeu te demande ton choix.' : 'Depuis tes quatre trous de gauche, tu peux semer à rebours, seulement si la dernière graine prend aussitôt. Si cela arrive au milieu d’une semaille, le jeu te demande ton choix.')}
                ${h4('Qui gagne ?')}${li(lose, 'Prendre aux deux bouts du plateau dans le même coup fait gagner tout de suite.', lap, long, bowls)}${h4('Ce qui est simplifié')}${p('En Ouganda, chacun range d’abord ses graines comme il veut. Ici, tout le monde part de la même position. Dans les concours, une semaille sans fin annule la partie ; ici, elle s’arrête. D’autres façons, rares, de gagner tout de suite ne sont pas reprises.')}`;
            return `${li(own, ['Au départ, ta maison, le trou carré, a six graines. Les deux trous à sa droite en ont deux chacun. Les {n} autres attendent dans ton bol.', {n: 4 * n - 10}])}
                ${h4('Tant qu’il reste des graines dans ton bol')}${li('Prends une graine dans ton bol et pose-la dans un trou plein de ta rangée de devant.', 'Si le trou adverse juste en face est plein, tu prends ses graines, et elles seules. Quand une prise est possible, elle est obligatoire.', 'Sème les graines prises depuis un bout de ta rangée de devant. Dans les deux trous près d’un bout, c’est ce bout-là. Ailleurs, tu choisis à la première prise, puis tu gardes le même sens.', 'Si la dernière graine tombe dans un trou plein, face à un trou adverse plein, tu prends encore. Sinon, tu ramasses ce trou et tu continues. Dans un trou vide, ton tour est fini.', 'Sans prise possible, sème le trou où tu as posé ta graine, dans le sens que tu veux. Pendant ce tour, tu ne prends rien.')}
                ${h4('La maison')}${li('Elle compte tant qu’elle a six graines ou plus et que personne ne l’a semée ni prise. Une semaille sans prise qui y finit s’arrête là.', 'Après une prise, tu choisis : t’arrêter dans ta maison, ou la semer en entier.', 'Sans prise possible, on ne commence pas par sa maison. Si c’est ton seul trou plein de devant, tu n’en sèmes que deux graines.')}
                ${h4('Quand ton bol est vide')}${li(['Sème un de tes trous avec au moins deux graines, dans le sens que tu veux. Si la première poignée peut prendre, il faut le faire ; un trou de {n} graines ou plus ne peut pas commencer une prise.', {n: 2 * n}], 'Sans prise possible, sème un trou de devant ; à défaut, un trou du bord. Pendant ce tour, tu ne prends rien.')}
                ${h4('Qui gagne ?')}${li('Tu gagnes quand la rangée de devant de l’adversaire est vide, ou quand il ne peut plus semer.', lap, long, bowls)}${h4('Ce qui est simplifié')}${p('Les grands joueurs de bao ont encore une interdiction rare, qui protège un trou pendant un tour. Elle n’est pas appliquée ici.')}`;
        },
    });
})();
