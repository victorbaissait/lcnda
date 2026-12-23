/* LCNDA — 🎲 Jeux traditionnels, 9e lot : les plateaux savants. Ici, la fiche de chaque jeu (textes, réglages, règle) ; les moteurs et les dessins
 * sont dans app-jeu-trad9-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - ⭕ Les échecs d'avant (echecsdavant) : le rond de Byzance, le courrier d'Allemagne, le shatranj de Perse ; le roi et la reine portent le nom d'un couple d'ancêtres.
 *  - 🔢 Le combat des nombres (nombres), la rithmomachie : faire le nombre entouré, ou la vraie partie ; avec les années des ancêtres si on veut.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`;
    const E = k => () => window.LCNDA_JEUX_TRAD9?.[k];
    const mix = (l, R) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ═════ ⭕ Les échecs d'avant ═════ */
    /** deux couples d'ancêtres [roi, reine, roi, reine] : un père et une mère de l'arbre (numéros Sosa 2n et 2n + 1), sinon un homme et une femme */
    const couples = (list, c, rand) => {
        const by = new Map(list.filter(x => x.sosa > 1).map(x => [x.sosa, x])), out = mix([...by.keys()].filter(k => k % 2 === 0 && by.has(k + 1)), rand).slice(0, 2).flatMap(k => [by.get(k), by.get(k + 1)]), rest = list.filter(x => !out.includes(x));
        const next = g => { const i = rest.findIndex(x => String(x.g || '')[0] === g); return i < 0 ? null : rest.splice(i, 1)[0]; };
        while (out.length < 4) { const m = next('m'), f = next('f'); if (!m || !f) break; out.push(m, f); } return out;
    };
    const rond = c => c.variant === 'rond';
    // comment avance chaque pièce : les mêmes phrases que dans le moteur (l'essai le vérifie), car la règle se lit avant qu'il soit chargé
    const HOW = {roi: 'Le roi avance d’une case, dans tous les sens.', reine: 'La reine avance d’une seule case, en biais.', elephant: 'L’éléphant saute à la deuxième case en biais, même par-dessus une pièce.', cavalier: 'Le cavalier avance de deux cases tout droit, puis d’une de côté, en sautant par-dessus les pièces.', tour: 'La tour va tout droit, aussi loin qu’elle veut.', pion: 'Le pion avance d’une case et prend en biais.', courrier: 'Le courrier va en biais, aussi loin qu’il veut.', sage: 'Le sage avance d’une case, dans tous les sens.', bouffon: 'Le bouffon avance d’une case tout droit, jamais en biais.', dame: 'La dame va tout droit ou en biais, aussi loin qu’elle veut.', fou: 'Le fou va en biais, aussi loin qu’il veut.'};
    const CAST = {courrier: 'roi reine sage bouffon courrier elephant cavalier tour pion', shatranj: 'roi reine elephant cavalier tour pion', rond: 'roi reine elephant cavalier tour pion', aujourdhui: 'roi dame fou cavalier tour pion'};
    const MOTIFS = [['uni', 'Uni'], ['damier', 'Damier'], ['quadrille', 'Quadrillage'], ['points', 'Points'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['lignes', 'Rayures'], ['ondes', 'Ondes']];
    Z.register({
        key: 'echecsdavant', icon: '⭕', label: '⭕ Les échecs d’avant, dont les échecs ronds', short: 'Échecs d’avant', title: 'Les échecs d’avant, dont les échecs ronds', lot: 'jeux-trad9', engine: E('echecsdavant'),
        desc: 'Trois plateaux d’autrefois, avec leurs vieilles pièces : l’éléphant saute à la deuxième case en biais, la reine n’avance que d’une. Celui qui prend le roi gagne.',
        rulesHint: 'à deux ou contre l’ordinateur, 20 à 40 minutes, dès 10 ans, pour ceux qui connaissent les échecs.', namePh: 'Ex : Échecs ronds du dimanche',
        hist: ['Des auteurs arabes parlent des échecs ronds de Byzance dès le 10e siècle. Le jeu du courrier vient d’Allemagne, au Moyen Âge. Le shatranj, venu de Perse, est l’ancêtre de nos échecs. La place de départ sur le plateau rond est reconstituée.', {fr: 'Échecs_circulaires', en: 'Circular_chess'}],
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['En bas, commence', 'En haut'], colors: ['#ffffff', '#080808'],
        people: c => (c.names || c.piece === 'portraits' ? 4 : 0), pick: couples,
        // pas encore deux couples dans l'arbre : on joue sans les noms
        prepare: (c, people) => (c.names && people.length < 4 ? {names: false} : null),
        fields: [
            {k: 'variant', label: 'Quel plateau ?', type: 'radio', choices: [['rond', 'Le rond de Byzance', 'Quatre cercles de 16 cases. ✓ on attaque des deux côtés à la fois · ✗ il faut un moment pour s’y retrouver'], ['courrier', 'Le courrier d’Allemagne', '12 × 8 cases. ✓ un sage, un bouffon et deux courriers en plus · ✗ une longue partie'], ['shatranj', 'Le shatranj de Perse', '8 × 8 cases d’une seule couleur. ✓ l’ancêtre de nos échecs, le plus facile pour commencer · ✗ des pièces plus lentes que les nôtres']], def: 'rond', group: 'forme'},
            {k: 'piece', label: 'Les pièces du jeu', type: 'piece', choices: [['formes', 'Silhouettes'], ['lettres', 'Une lettre par pièce'], ['portraits', 'Portraits du couple']], def: 'formes', group: 'forme', look: true, help: 'Une lettre : le début du nom de chaque pièce, pour apprendre. Portraits : le visage de deux ancêtres pour le roi et la reine.',
                sw: (D, g, v) => { const F = E('echecsdavant')(); [[35, '#ffffff'], [79, '#080808']].forEach(([x, color], i) => { if (v === 'lettres') D.pawn(g, x, 35, 20, {color, text: i ? 'T' : 'R'}); else if (v === 'portraits') D.pawn(g, x, 35, 20, {color, person: i + 1, shape: i ? 'rond' : 'carre'}); else if (F) F.figure(g, D, i ? F.R : F.K, x, 38, 22, {color}); else D.pawn(g, x, 35, 20, {color}); }); }},
            {k: 'cells', label: 'Les cases du plateau', type: 'matter', choices: [['bleu', 'Blanc et bleu pâle'], ['gris', 'Blanc et gris'], ['hachures', 'Hachures'], ['mien', 'Tes deux couleurs']], def: 'bleu', group: 'couleurs', look: true, help: 'Le shatranj se joue sur des cases d’une seule couleur : la première.',
                sw: (D, g, v) => { const C = D.C; D.box(g, 20, 8, 72, 56, {lw: 3}); [[20, 8], [68, 8], [44, 36]].forEach(([x, y]) => D.motif(g, null, v === 'hachures' ? 'hachures' : 'uni', [x, y, 24, 28], {bg: v === 'bleu' ? C.pale : v === 'gris' ? C.mid : v === 'mien' ? C.blue : '', color: C.grey, step: 7, lw: 1.5})); D.box(g, 20, 8, 72, 56, {fill: '', lw: 3}); }},
            {k: 'names', label: 'Donner au roi et à la reine le nom d’un couple d’ancêtres', type: 'check', def: true, group: 'donnees'},
            {k: 'help', label: 'Montrer où je peux aller', type: 'check', def: true, group: 'regles', look: true},
            {k: 'c1', label: 'La couleur des cases claires', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.cells === 'mien'},
            {k: 'c2', label: 'La couleur des cases foncées', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.cells === 'mien'},
            {k: 'around', label: 'Le motif autour du plateau', type: 'matter', choices: [['uni', 'Aucun'], ...MOTIFS.slice(1)], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'citadel', label: 'Des citadelles au centre', type: 'check', def: false, group: 'forme', adv: true, when: rond, help: 'Un roi qui entre dans la citadelle d’en face est sauvé : la partie est nulle.'},
            {k: 'army', label: 'Les pièces du plateau rond', type: 'radio', choices: [['anciennes', 'Les vieilles pièces', '✓ les règles d’autrefois · ✗ la reine et les éléphants avancent lentement'], ['aujourdhui', 'Les pièces d’aujourd’hui', '✓ tu connais déjà leurs coups · ✗ la dame attaque très vite des deux côtés']], def: 'anciennes', group: 'regles', adv: true, when: rond},
            {k: 'warn', label: 'Me prévenir quand un coup laisse prendre mon roi', type: 'check', def: true, group: 'regles', adv: true, look: true},
            {k: 'quiet', label: 'Partie nulle sans prise ni pion avancé après', type: 'select', choices: [['40', '40 coups'], ['60', '60 coups'], ['100', '100 coups']], def: '60', group: 'regles', adv: true},
        ],
        ready: [
            {k: 'apprendre', name: 'Pour apprendre', hint: 'le shatranj, avec des lettres sur les pièces', cfg: {variant: 'shatranj', piece: 'lettres', help: true}},
            {k: 'byzance', name: 'Comme à Byzance', hint: 'le plateau rond, ses vieilles pièces et ses citadelles', cfg: {variant: 'rond', army: 'anciennes', citadel: true, piece: 'formes'}},
            {k: 'moderne', name: 'Rond, mais comme nos échecs', hint: 'les pièces d’aujourd’hui sur le plateau rond', cfg: {variant: 'rond', army: 'aujourdhui', citadel: false, piece: 'formes'}},
            {k: 'couples', name: 'Un couple contre l’autre', hint: 'le grand plateau du courrier, avec les portraits de deux couples d’ancêtres', cfg: {variant: 'courrier', piece: 'portraits', names: true}},
        ],
        rules: c => {
            const mod = rond(c) && c.army === 'aujourdhui', L = CAST[mod ? 'aujourdhui' : c.variant].split(' ').map(k => HOW[k]);
            return `${h4('Comment avancent les pièces')}${li(...L, mod ? 'À son premier coup, un pion peut avancer de deux cases. Quand il a avancé de six cases, il devient une dame.' : rond(c) ? 'Sur le rond, un pion n’arrive jamais au bout : il reste un pion.' : 'Les pions n’avancent que d’une case, même au premier coup. Celui qui arrive au bout devient une reine.', 'On prend une pièce adverse en s’arrêtant sur sa case.')}
                ${rond(c) ? `${h4('Le plateau rond')}${li('Il n’a pas de bout : une tour peut faire le tour du cercle, dans un sens ou dans l’autre, tant que rien ne la bloque. Elle ne peut pas revenir sur sa case dans le même coup.', 'La moitié des pions tourne dans un sens, l’autre moitié dans l’autre sens.', c.citadel ? 'Au centre, chaque camp a une citadelle. Ton roi entre dans celle d’en face par les deux cases du milieu, sur le plus petit cercle : il est sauvé, et la partie est nulle.' : '')}` : ''}
                ${h4('Qui gagne ?')}${li('Celui qui prend le roi de l’autre gagne. Ici, on prend vraiment le roi : on n’attend pas l’échec et mat.', 'Quand ton roi est menacé, le jeu te prévient et une ligne rouge montre d’où vient le danger. Tu peux jouer autre chose, mais ton roi sera pris.', 'Un roi resté tout seul a perdu, sauf s’il peut prendre aussitôt la dernière pièce de l’autre.', 'Celui qui ne peut plus bouger a perdu.', ['La partie est nulle quand la même position revient trois fois, ou après {n} coups sans prise ni pion avancé.', {n: c.quiet || 60}])}`;
        },
    });

    /* ═════ 🔢 Le combat des nombres ═════ */
    /** les ancêtres dont on connaît les deux années (les vies d'au moins dix ans), au hasard */
    const lives = (list, c, rand) => mix(list.filter(x => x.by > 0 && x.dy - x.by >= 10 && x.dy - x.by <= 115), rand);
    const game = c => c.mode === 'partie', wide = () => (window.innerWidth || 1200) >= 700, alone = c => game(c) && c.players.length < 2, robot = () => ({name: T('L’ordinateur'), color: '#080808', ai: 'moyen'});
    Z.register({
        key: 'nombres', icon: '🔢', label: '🔢 Le combat des nombres', short: 'Combat des nombres', title: 'Le combat des nombres', lot: 'jeux-trad9', engine: E('nombres'),
        desc: 'Des ronds, des triangles et des carrés numérotés. On prend un pion en faisant son nombre : le même nombre, une somme, une différence, un produit ou une division. Commence par faire les nombres entourés, puis joue la vraie partie.',
        rulesHint: 'seul ou à deux, 10 minutes, dès 9 ans.', namePh: 'Ex : Calcul du mercredi',
        hist: ['On y jouait dans les écoles d’Allemagne vers 1030, puis dans toute l’Europe jusqu’au 17e siècle, sous le nom de rithmomachie. Les nombres des pions sont ceux d’autrefois ; la règle est ici plus simple.', {fr: 'Rithmomachie', en: 'Rithmomachia'}],
        marks: false, players: {min: 1, max: 2, def: 1}, ai: true, sides: ['Les nombres pairs, commence', 'Les nombres impairs'], colors: ['#ffffff', '#080808'],
        people: c => (c.years ? (game(c) ? 8 : 16) : 0), pick: lives,
        defaults: () => ({sens: wide() ? 'couche' : 'debout'}),
        // la vraie partie se joue à deux : seul, on joue contre l'ordinateur
        clean: c => { if (alone(c)) c.players.push(robot()); return c; },
        // au départ, la couleur des joueurs suit les pions choisis
        prepare: c => { const l = alone(c) ? [...c.players, robot()] : c.players, P = window.LCNDA_JEUX_DESSIN?.PLAYERS || [], col = {noir: '#080808', rouge: P[0], bleu: P[3]}[c.pal]; return {players: l.map((p, i) => (col ? {...p, color: i ? col : '#ffffff'} : p))}; },
        check: (c, people) => (c.years && people.length < 4 ? ['Il faut au moins {n} ancêtres dont l’année de naissance et l’année de mort sont connues.', {n: 4}] : c.years && game(c) && c.win === 'suite' ? 'Avec les années, trois nombres qui se suivent sont trop rares : choisis de gagner par le nombre de pions ou par la somme.' : ''),
        fields: [
            {k: 'mode', label: 'Quel jeu ?', type: 'radio', choices: [['essai', 'Faire le nombre entouré', '✓ on comprend en une minute, seul ou chacun son tour · ✗ les pions ne bougent pas'], ['partie', 'La vraie partie', '✓ les pions avancent et se prennent ; seul, tu joues contre l’ordinateur · ✗ 15 à 30 minutes']], def: 'essai', group: 'regles'},
            {k: 'ops', label: 'Calculs permis', type: 'radio', choices: [['2', 'Additions et soustractions', 'pour les plus jeunes'], ['4', 'Les quatre opérations', 'comme au Moyen Âge']], def: '2', group: 'regles'},
            {k: 'pal', label: 'Les couleurs', type: 'piece', choices: [['noir', 'Blanc et noir'], ['rouge', 'Blanc et rouge'], ['bleu', 'Blanc et bleu'], ['moi', 'Les tiennes']], def: 'noir', group: 'couleurs', help: 'Les tiennes : la couleur choisie à côté du nom de chaque joueur.',
                sw: (D, g, v) => { D.pawn(g, 34, 36, 21, {color: v === 'moi' ? D.PLAYERS[1] : '#ffffff', text: '6'}); D.pawn(g, 79, 36, 23, {color: v === 'moi' ? D.PLAYERS[2] : v === 'rouge' ? D.PLAYERS[0] : v === 'bleu' ? D.PLAYERS[3] : '#080808', shape: 'carre', text: '15'}); }},
            {k: 'years', label: 'Les années de tes ancêtres sur les pions', type: 'check', def: false, group: 'donnees', help: 'Né en 1842, mort en 1911, il a vécu 69 ans : 1842 + 69 = 1911.'},
            {k: 'count', label: 'Combien de nombres chacun ?', type: 'select', choices: [['5', '5 nombres'], ['10', '10 nombres'], ['15', '15 nombres']], def: '10', group: 'regles', when: c => !game(c)},
            {k: 'help', label: 'Montrer où je peux aller', type: 'check', def: true, group: 'regles', look: true, when: game, help: 'Décoché : à toi de trouver quels pions tu peux prendre.'},
            {k: 'start', label: 'La place de départ', type: 'radio', choices: [['simple', 'Simplifié', 'trois rangées bien droites : ronds, triangles, carrés'], ['fourche', 'Ancien, en fourche', 'quatre rangées, comme dans les vieux livres']], def: 'simple', group: 'forme', adv: true},
            {k: 'sens', label: 'Le sens du plateau', type: 'select', choices: [['couche', 'En largeur'], ['debout', 'En hauteur, pour un téléphone']], def: 'couche', group: 'forme', adv: true, look: true},
            {k: 'matter', label: 'Le motif du plateau', type: 'matter', choices: MOTIFS, def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'board', label: 'Le plateau', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'fond', adv: true, look: true},
            {k: 'boardc', label: 'La couleur du plateau', type: 'color', def: '', group: 'fond', adv: true, look: true, when: c => c.board === 'mien'},
            {k: 'digits', label: 'Les nombres', type: 'select', choices: [['jour', 'Comme aujourd’hui : 25'], ['romains', 'En chiffres romains : XXV']], def: 'jour', group: 'textes', adv: true, look: true, when: c => !c.years},
            {k: 'win', label: 'Comment on gagne', type: 'radio', choices: [['pions', 'Par le nombre de pions', '✓ le plus simple : le premier qui a pris assez de pions'], ['somme', 'Par la somme', '✓ un grand nombre rapporte plus : le premier dont les pions pris font le total demandé'], ['suite', 'Par une suite de trois nombres', '✓ la victoire la plus belle : 2, 4, 6 ou 4, 8, 16, alignés chez l’adversaire · ✗ la plus longue']], def: 'pions', group: 'regles', adv: true, when: game},
            {k: 'goal', label: 'Pions à prendre', type: 'select', choices: [['3', '3 pions'], ['5', '5 pions'], ['8', '8 pions'], ['12', '12 pions']], def: '5', group: 'regles', adv: true, when: c => game(c) && c.win === 'pions'},
            {k: 'total', label: 'Le total à atteindre', type: 'select', choices: [['1', 'Petit'], ['2', 'Moyen'], ['3', 'Grand']], def: '2', group: 'regles', adv: true, when: c => game(c) && c.win === 'somme', help: '200, 400 ou 800. Avec les années des ancêtres : 5 000, 10 000 ou 15 000.'},
            {k: 'quiet', label: 'La partie s’arrête sans prise après', type: 'select', choices: [['40', '40 coups'], ['60', '60 coups'], ['100', '100 coups']], def: '60', group: 'regles', adv: true, when: game, help: 'Celui qui est devant gagne.'},
        ],
        ready: [
            {k: 'debut', name: 'Pour commencer', hint: 'dix nombres à faire, avec des additions et des soustractions', cfg: {mode: 'essai', ops: '2', years: false, count: '10', digits: 'jour'}},
            {k: 'annees', name: 'Les années de la famille', hint: 'retrouver l’année de la mort de tes ancêtres : naissance + années vécues', cfg: {mode: 'essai', ops: '2', years: true, count: '5', digits: 'jour'}},
            {k: 'duel', name: 'Duel rapide', hint: 'la vraie partie, trois pions à prendre', cfg: {mode: 'partie', ops: '4', years: false, start: 'simple', win: 'pions', goal: '3'}},
            {k: 'moyenage', name: 'Comme au Moyen Âge', hint: 'le départ en fourche, et trois nombres qui se suivent pour gagner', cfg: {mode: 'partie', ops: '4', years: false, start: 'fourche', win: 'suite'}},
        ],
        rules: c => {
            const all = c.ops === '4', ways = li('Un pion du même nombre suffit : 25 prend 25.', 'Ou deux pions : une somme, 9 + 16 = 25, ou une différence, 81 − 56 = 25.', all ? 'Ou un produit, 4 × 9 = 36, ou une division, 72 ÷ 8 = 9.' : ''), lived = c.years ? `${h4('Les années de tes ancêtres')}${li('Le triangle porte l’année de naissance, le rond les années vécues, le carré l’année de la mort.', 'Naissance + années vécues = mort : 1842 + 69 = 1911. Et dans l’autre sens : mort − naissance = années vécues.', 'Les années vécues se comptent d’une année à l’autre, sans regarder le mois.', game(c) ? 'Les deux camps ont les mêmes ancêtres.' : '')}` : '';
            if (!game(c)) return `${li('Un pion de l’autre camp est entouré : il faut faire son nombre avec tes pions, un ou deux.', 'Touche un premier pion, puis un deuxième : le jeu fait le calcul.', 'Trois points du premier coup, deux points au deuxième essai, un point au troisième.', '« 🎯 Autre nombre » passe au suivant, sans point. « 💡 » montre une façon de faire.')}${h4('Faire un nombre')}${ways}${lived}
                ${h4('Qui gagne ?')}${li(['Chacun a {n} nombres à faire. Celui qui a le plus de points gagne ; seul, essaie de battre ton record.', {n: c.count || 10}], 'À deux, le premier joue avec les nombres pairs, l’autre avec les nombres impairs.')}`;
            return `${li('Chacun son tour, on avance un pion ou on prend un pion.', 'Le rond avance d’une case, le triangle d’une ou deux cases, le carré d’une à trois cases, dans tous les sens, sans sauter.', c.years ? '' : 'Le carré à double trait est une pyramide : 91 chez les pairs, 190 chez les impairs. Elle avance comme un carré.')}
                ${h4('Prendre un pion')}${li('Ton pion doit pouvoir aller sur sa case, et faire son nombre, seul ou avec l’aide d’un autre de tes pions, où qu’il soit. Il prend sa place ; le pion qui aide ne bouge pas.')}${ways}${lived}
                ${h4('Qui gagne ?')}${li(c.win === 'suite' ? 'Celui qui aligne trois de ses pions côte à côte, tout droit ou en biais, dans la moitié d’en face, avec trois nombres qui se suivent.' : c.win === 'somme' ? ['Le premier dont les pions pris font {n} en tout.', {n: (c.years ? ['5 000', '10 000', '15 000'] : ['200', '400', '800'])[(Number(c.total) || 2) - 1]}] : ['Le premier qui a pris {n} pions.', {n: c.goal || 5}], c.win === 'suite' ? 'Trois nombres se suivent quand on ajoute toujours autant (2, 4, 6) ou quand on multiplie toujours par autant (4, 8, 16).' : '', ['Après {n} coups sans prise, celui qui est devant gagne.', {n: c.quiet || 60}], 'Celui qui ne peut plus bouger a perdu.')}
                ${h4('Autrefois')}${li('La règle des écoles était plus longue : les deux pions devaient être à la bonne distance, et l’on prenait aussi en encerclant.')}`;
        },
    });
})();
