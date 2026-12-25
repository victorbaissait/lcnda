/* LCNDA — 🎲 Jeux traditionnels, 1er lot : des plateaux du monde. Ici, la fiche de chaque jeu (textes, réglages, règle) ; les moteurs et les dessins
 * sont dans app-jeu-trad1-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🐚 Surakarta (surakarta), l'île de Java : on ne prend qu'en passant par une boucle.
 *  - 🌋 Konane (konane), Hawaï : un plateau plein, on saute et on retire ; qui ne peut plus sauter a perdu. Au choix, un ancêtre à deviner lettre par lettre.
 *  - 🐇 Le lièvre et les trois chiens (lievre) : trois chiens contre un, ou trois gardes champêtres contre un braconnier.
 *  - 🏝 Cinq jeux tracés dans le sable (sable) : pong hau k'i, yoté, seega, achi, cinq champs ; la règle en quatre lignes à côté du plateau.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD1?.[k];
    /** deux camps, deux côtés de la famille : la mère d'abord (joueur 1), le père ensuite ; complété par les autres ancêtres */
    const bySide = n => l => { const m = l.filter(x => x.side === 'mere'), f = l.filter(x => x.side === 'pere'), o = l.filter(x => !x.side), fill = (a, z) => [...a, ...o.splice(0, Math.max(0, n - a.length)), ...z].slice(0, n), A = fill(m, []), B = fill(f, []); return A.length && B.length ? [...Array.from({length: n}, (_, i) => A[i % A.length]), ...Array.from({length: n}, (_, i) => B[i % B.length])] : l; };

    Z.register({
        key: 'surakarta', icon: '🐚', label: '🐚 Surakarta, le jeu aux huit boucles', short: 'Surakarta', title: 'Surakarta, le jeu aux huit boucles', lot: 'jeux-trad1', engine: E('surakarta'),
        desc: 'Douze pions chacun. On avance d’un pas vers un point libre. Pour prendre, il faut glisser le long d’un trait et passer par au moins une boucle d’un coin.',
        rulesHint: 'à deux ou contre l’ordinateur, 20 minutes, dès 8 ans.', namePh: 'Ex : Surakarta du dimanche',
        hist: ['Ce jeu vient de l’île de Java : il porte le nom de la ville de Surakarta. La règle est traditionnelle, sans auteur connu.', {fr: 'Surakarta_(jeu)', en: 'Surakarta_(game)'}],
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['En bas, commence', 'En haut'], colors: ['#ffffff', '#080808'],
        people: c => (c.piece === 'portrait' ? (c.grid === '7' ? 28 : 24) : 0), pick: (l, c) => bySide(c.grid === '7' ? 14 : 12)(l), cut: c => { const n = c.grid === '7' ? 14 : 12; return [n, n]; },
        fields: [
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['jeton', 'Pions de couleur'], ['portrait', 'Portraits d’ancêtres'], ['mer', 'Coquillages et galets']], def: 'jeton', group: 'forme', look: true, help: 'Portraits : un camp porte les visages du côté de ta mère, l’autre ceux du côté de ton père.',
                sw: (D, g, v, w, h) => { D.sheet(g, w, h); if (v === 'mer') { D.cauri(g, 36, 35, 23, -.5); D.pawn(g, 80, 35, 19, {color: '#080808'}); } else { D.piece(g, 35, 35, 21, {kind: v, color: '#ffffff', person: 1}); D.piece(g, 79, 35, 21, {kind: v, color: '#080808', person: 4}); } }},
            {k: 'board', label: 'Le plateau', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir']], def: 'blanc', group: 'couleurs', look: true},
            {k: 'help', label: 'Montrer où je peux aller', type: 'check', def: true, group: 'regles', look: true},
            {k: 'grid', label: 'La grille', type: 'radio', choices: [['6', '6 × 6 points', '12 pions chacun, la grille habituelle'], ['7', '7 × 7 points', '14 pions chacun, une partie plus longue']], def: '6', group: 'forme', adv: true},
            {k: 'loop', label: 'La largeur des boucles', type: 'range', min: 0, max: 60, step: 5, unit: '%', def: 0, group: 'forme', adv: true, look: true},
            {k: 'two', label: 'Une teinte par circuit', type: 'check', def: true, group: 'couleurs', adv: true, look: true, help: 'Deux chemins font le tour du plateau : chacun a sa couleur, on suit mieux des yeux où passe un pion.'},
            {k: 'c1', label: 'La couleur des petites boucles', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.two},
            {k: 'c2', label: 'La couleur des grandes boucles', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.two},
            {k: 'fill', label: 'Le motif des petites boucles', type: 'select', choices: [['ondes', 'Ondes'], ['hachures', 'Hachures'], ['points', 'Points'], ['uni', 'Aucun']], def: 'ondes', group: 'forme', adv: true, look: true},
            {k: 'side0', label: 'Le nom du camp du bas', type: 'text', max: 40, def: '', ph: 'Ex : le côté de maman', group: 'textes', adv: true, look: true},
            {k: 'side1', label: 'Le nom du camp du haut', type: 'text', max: 40, def: '', ph: 'Ex : le côté de papa', group: 'textes', adv: true, look: true},
            {k: 'taken', label: 'Montrer les pions pris au bord du plateau', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'must', label: 'Prendre est obligatoire', type: 'check', def: false, group: 'regles', adv: true, help: 'La règle habituelle laisse le choix.'},
            {k: 'quiet', label: 'La partie s’arrête sans prise après', type: 'select', choices: [['30', '30 coups'], ['50', '50 coups'], ['100', '100 coups']], def: '50', group: 'regles', adv: true, help: 'Quand plus personne ne peut prendre, celui qui a le plus de pions gagne.'},
        ],
        ready: [
            {k: 'java', name: 'Comme à Java', hint: 'des coquillages contre des galets', cfg: {piece: 'mer', board: 'blanc', grid: '6'}},
            {k: 'famille', name: 'Maman contre papa', hint: 'les portraits des deux côtés de la famille', cfg: {piece: 'portrait', board: 'blanc', side0: 'Le côté de maman', side1: 'Le côté de papa'}},
            {k: 'grand', name: 'Grande partie', hint: '7 × 7 points, 14 pions chacun', cfg: {grid: '7', loop: 20, board: 'noir', piece: 'jeton'}},
        ],
        rules: c => `${li(['Chacun a {n} pions, posés sur les deux premières lignes de son côté.', {n: c.grid === '7' ? 14 : 12}], 'À son tour, on avance un pion d’un pas, dans les huit directions, vers un point libre.', 'Pour prendre, le pion glisse le long d’un trait, aussi loin qu’on veut, et passe par au moins une boucle d’un coin. Il s’arrête sur le premier pion qu’il rencontre : si c’est un pion adverse, il est pris.', 'Il ne doit y avoir aucun pion sur le chemin avant celui-là.', c.must ? 'Ici, prendre est obligatoire quand c’est possible.' : 'Prendre n’est pas obligatoire.')}
            ${h4('Qui gagne ?')}${li('Celui qui prend tous les pions de l’autre.', ['Après {n} coups sans prise, celui à qui il reste le plus de pions.', {n: c.quiet || 50}])}${h4('Pour commencer')}${p('Suis des yeux un trait de couleur : il sort du plateau, tourne dans le coin et revient par le côté. C’est par là que les pions se font prendre.')}`,
    });
    /** un lien vers Wikipédia, dans la langue de l'appli quand la page existe, sinon en anglais */
    const wiki = page => { const l = String(window.LCNDA_I18N?.lang || 'fr').slice(0, 2), site = page[l] ? l : 'en'; return `<a href="https://${site}.wikipedia.org/wiki/${encodeURIComponent(page[site])}" target="_blank" rel="noopener noreferrer">↗ ${esc(T(site === 'en' && l !== 'en' ? 'Wikipédia (anglais)' : 'Wikipédia'))}</a>`; };

    /** « Le plateau », sa couleur, et le motif : les mêmes dans les trois jeux qui suivent */
    const boardSw = (D, g, v, w, h) => { const C = D.C, on = v === 'noir' ? '#ffffff' : C.line; D.sheet(g, w, h); D.box(g, 13, 9, 80, 48, {fill: v === 'noir' ? '#080808' : v === 'bleu' ? C.pale : C.paper, lw: 3, shadow: 6}); if (v === 'mien') [0, 1, 3].forEach((n, i) => { g.fillStyle = D.PLAYERS[n]; g.fillRect(14.5 + i * 25.67, 10.5, 25.67, 45); }); for (const x of [33, 53, 73]) D.line(g, [[x, 10], [x, 56]], {w: 2, color: on}); D.line(g, [[14, 33], [92, 33]], {w: 2, color: on}); };
    const board = [
        {k: 'board', label: 'Le plateau', type: 'matter', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', look: true, sw: boardSw},
        {k: 'boardc', label: 'La couleur du plateau', type: 'color', def: '', group: 'couleurs', look: true, when: c => c.board === 'mien'},
    ], motif = (label, o = {}) => [
        {k: 'fill', label, type: 'matter', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Ondes']], def: 'uni', group: 'forme', adv: true, look: true, ...o},
        {k: 'fillc', label: 'La couleur du motif', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.fill !== 'uni'},
    ];

    /* ═════ 🌋 Konane ═════ */
    const typed = {c: null, t: ''}; // le nom que l'on est en train d'écrire : le panneau se redessine à chaque coup (c : la partie où on l'écrit)
    Z.register({
        key: 'konane', icon: '🌋', label: '🌋 Konane, les dames d’Hawaï', short: 'Konane', title: 'Konane, les dames d’Hawaï', lot: 'jeux-trad1', engine: E('konane'),
        desc: 'Le plateau est plein au départ. On saute par-dessus un pion adverse et on le retire, toujours tout droit. Qui ne peut plus sauter a perdu.',
        rulesHint: 'à deux ou contre l’ordinateur, 10 minutes, dès 7 ans.', namePh: 'Ex : Konane des vacances',
        hist: ['Ce jeu vient d’Hawaï : on y jouait déjà quand le capitaine Cook est arrivé, en 1778, avec des pierres de lave noires et des morceaux de corail blanc. La règle est traditionnelle, sans auteur connu.', {fr: 'Konane', en: 'Kōnane', de: 'Kōnane', es: 'Konane'}],
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['Les noirs', 'Les blancs'], colors: ['#080808', '#ffffff'], marks: false,
        people: c => (c.mot ? 1 : 0), pick: (l, c, rand) => { const o = l.filter(p => p.first && p.last); return o.length ? [o[Math.floor(rand() * o.length)]] : []; }, cut: c => { const n = c.shape === 'rect' ? c.rows * c.cols : c.size * c.size; return [Math.ceil(n / 2), Math.floor(n / 2)]; },
        fields: [
            {k: 'size', label: 'La taille', type: 'radio', choices: [['6', '6 × 6', '5 minutes, pour apprendre'], ['8', '8 × 8', 'la partie normale'], ['10', '10 × 10', 'la grande partie']], def: '8', group: 'forme', when: c => c.shape !== 'rect'},
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['jeton', 'Pions ronds'], ['carre', 'Pions carrés'], ['losange', 'Losanges'], ['mer', 'Galets et coquillages']], def: 'jeton', group: 'forme', look: true, help: 'La couleur de chaque camp se choisit plus bas, à côté du nom du joueur. Les galets restent noirs et les coquillages blancs, comme à Hawaï.',
                sw: (D, g, v, w, h) => { D.sheet(g, w, h); if (v === 'mer') { D.pawn(g, 33, 35, 20, {color: '#080808'}); (E('konane')()?.shell || ((h, d, ...a) => d.cauri(h, ...a, -.5)))(g, D, 79, 35, 23); } else { D.piece(g, 34, 35, 21, {kind: v, color: '#080808'}); D.piece(g, 78, 35, 21, {kind: v, color: '#ffffff'}); } }},
            ...board,
            {k: 'help', label: 'Montrer les sauts possibles', type: 'check', def: true, group: 'regles', look: true},
            {k: 'mot', label: 'Un ancêtre à trouver : chaque pion retiré révèle une lettre de son nom', type: 'check', def: false, group: 'regles', help: 'L’ancêtre est tiré au sort dans ta base. Le nom s’écrit sous le plateau ; on peut le deviner avant la fin.'},
            {k: 'shape', label: 'La forme', type: 'radio', choices: [['carre', 'Carré'], ['rect', 'Rectangle', 'jusqu’à 14 × 17, comme sur les vieilles pierres']], def: 'carre', group: 'forme', adv: true},
            {k: 'rows', label: 'Les lignes', type: 'range', min: 6, max: 14, step: 1, def: 9, group: 'forme', adv: true, when: c => c.shape === 'rect'},
            {k: 'cols', label: 'Les colonnes', type: 'range', min: 6, max: 17, step: 1, def: 13, group: 'forme', adv: true, when: c => c.shape === 'rect'},
            ...motif('Le motif d’une case sur deux'),
            {k: 'count', label: 'Écrire le nombre de prises', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'first', label: 'Qui commence', type: 'select', choices: [['noirs', 'Les noirs'], ['blancs', 'Les blancs'], ['sort', 'Au hasard']], def: 'noirs', group: 'regles', adv: true},
            {k: 'open', label: 'Les deux pions retirés au départ', type: 'radio', choices: [['milieu', 'Au milieu'], ['coin', 'Dans un coin'], ['choix', 'Chacun choisit le sien', 'le premier, au milieu ou dans un coin ; l’autre, juste à côté : la règle d’Hawaï']], def: 'milieu', group: 'regles', adv: true},
            {k: 'moves', label: 'Le saut animé', type: 'check', def: true, group: 'mouvement', look: true, adv: true, help: 'Décoché : le pion arrive d’un coup.'},
        ],
        ready: [
            {k: 'hawai', name: 'Comme à Hawaï', hint: 'des galets noirs contre des coquillages blancs ; chacun choisit le premier pion qu’il retire', cfg: {piece: 'mer', board: 'blanc', shape: 'carre', size: '8', open: 'choix'}},
            {k: 'court', name: 'Pour apprendre', hint: '6 × 6, les sauts possibles sont montrés', cfg: {shape: 'carre', size: '6', help: true, open: 'milieu'}},
            {k: 'vieille', name: 'Le grand rectangle', hint: '9 lignes et 13 colonnes, comme sur les vieilles pierres d’Hawaï', cfg: {shape: 'rect', rows: 9, cols: 13}},
            {k: 'nom', name: 'L’ancêtre à trouver', hint: 'une lettre de son nom à chaque pion retiré', cfg: {mot: true, shape: 'carre', size: '8'}},
        ],
        rules: c => `${li(c.open === 'choix' ? 'Le plateau est plein. Le premier joueur retire un de ses pions, au milieu ou dans un coin ; l’autre retire un des siens, juste à côté de la case vide.' : 'Le plateau est plein, sauf deux cases.', 'À son tour, on prend un de ses pions, on saute par-dessus un pion adverse voisin et on arrive dans la case vide juste derrière. Le pion sauté est retiré.', 'On saute tout droit, jamais en biais. Le même pion peut sauter plusieurs fois de suite, dans la même direction ; on s’arrête quand on veut.', c.mot && 'Chaque pion retiré, par l’un ou par l’autre, révèle une lettre du nom de l’ancêtre. Devine-le avant la fin, si tu peux : cela ne change pas qui gagne la partie.')}
            ${h4('Qui gagne ?')}${li('Celui qui ne peut plus sauter a perdu, même s’il a pris plus de pions. Il n’y a jamais de partie nulle.')}${h4('Pour commencer')}${p('Prendre beaucoup ne suffit pas : garde des sauts pour plus tard, et bouche ceux de l’autre.')}`,
        panel(s, c) {
            if (!c.mot) return ''; const K = E('konane')(), m = K.seen(s); if (!m) return `<p class="jt1-mot">${esc(T('Il n’y a pas d’ancêtre à trouver : ta base n’a encore personne de décédé avec un prénom et un nom.'))}</p>`;
            if (m.all) return ''; const mask = m.chars.map(x => (x === null ? '_' : x)).join(' ');
            return `<form class="jt1-guess" data-jt1-guess><label>${esc(T('Qui est-ce ?'))}<input name="jt1mot" maxlength="80" autocomplete="off" spellcheck="false" placeholder="${esc(T('Son prénom et son nom'))}"></label><button class="button small">${esc(T('Proposer'))}</button></form><p class="jt1-mot">${esc(T('Les lettres trouvées : {mask}', {mask}))}</p>`;
        },
        onPanel(root, o) {
            if (typed.c !== o.c) { typed.c = o.c; typed.t = ''; } const f = root.querySelector('[data-jt1-guess]'); if (!f) return; const inp = f.elements.jt1mot; inp.value = typed.t; f.querySelector('button').disabled = o.off;
            inp.addEventListener('input', () => { typed.t = inp.value; }, {signal: o.signal});
            f.addEventListener('submit', e => { e.preventDefault(); const nom = typed.t.trim(); if (o.off || !nom) return; const r = E('konane')().guess(o.s, nom); if (r === 2) { typed.t = ''; o.move({nom}); } else o.note(r === 1 ? 'Tu brûles : une partie du nom est bonne.' : 'Ce n’est pas ce nom. Prends encore un pion et regarde les lettres.'); }, {signal: o.signal});
        },
    });

    /* ═════ 🐇 Le lièvre et les trois chiens ═════ */
    const men = c => c.cast === 'gardes', head = (D, g, x, i, p, o, r = 21) => { const f = E('lievre')()?.piece, color = D.PLAYERS[p ? 3 : 0]; if (f) f(g, D, x, 34, r, i, {...o, color}); else D.pawn(g, x, 34, r, {color}); }, NAME = (k, label, ph) => ({k, label, type: 'text', max: 24, def: '', ph, group: 'textes', adv: true, look: true, when: c => c.names});
    Z.register({
        key: 'lievre', icon: '🐇', label: '🐇 Le lièvre et les trois chiens', short: 'Lièvre et chiens', title: 'Le lièvre et les trois chiens', lot: 'jeux-trad1', engine: E('lievre'),
        desc: 'Trois chiens avancent sans jamais reculer. Le lièvre va où il veut. Les chiens gagnent s’ils le bloquent ; lui gagne s’il passe derrière eux.',
        rulesHint: 'à deux ou contre l’ordinateur, 3 minutes, dès 6 ans.', namePh: 'Ex : Le lièvre de papi',
        hist: ['Au 19ᵉ siècle, des militaires français jouaient à ce jeu. Des jeux du lièvre existaient déjà au Moyen Âge. L’auteur est inconnu.', {fr: 'Jeu_du_lièvre_et_du_chien', en: 'Hare_games', es: 'Juego_de_la_liebre_y_los_perros_cazadores'}],
        players: {min: 2, max: 2, def: 2}, ai: true, marks: false,
        people: c => (men(c) && c.who ? 1 : 0), pick: (l, c) => l.filter(p => c.who && Number(p.id) === Number(c.who.id)), cut: c => (c.camp === 'chiens' ? [3, 1] : [1, 3]),
        check: (c, people) => (men(c) && c.who && !people.length ? 'Cette personne ne peut pas prêter son visage au braconnier : elle est peut-être vivante, ou sa fiche est confidentielle. Choisis un ancêtre décédé.' : null),
        fields: [
            {k: 'camp', label: 'Mon camp', type: 'radio', choices: [['lievre', 'Je joue le lièvre', 'l’autre joueur, ou l’ordinateur, mène les chiens'], ['chiens', 'Je joue les chiens', 'l’autre joueur, ou l’ordinateur, mène le lièvre']], def: 'lievre', group: 'regles'},
            {k: 'err', label: 'L’ordinateur se trompe', type: 'select', choices: [['niveau', 'Selon son niveau'], ['jamais', 'Jamais'], ['dix', 'Une fois sur dix'], ['trois', 'Une fois sur trois'], ['deux', 'Une fois sur deux']], def: 'niveau', group: 'regles', help: 'Facile : une fois sur trois. Moyen : une fois sur dix. Difficile : jamais.'},
            {k: 'cast', label: 'Les personnages', type: 'piece', choices: [['betes', 'Lièvre et chiens'], ['gardes', 'Braconnier et gardes champêtres']], def: 'betes', group: 'forme', look: true, sw: (D, g, v, w, h) => { D.sheet(g, w, h); head(D, g, 32, 3, 1, {men: v === 'gardes'}); head(D, g, 80, 0, 0, {men: v === 'gardes'}); }},
            {k: 'who', label: 'Le braconnier a le visage de…', type: 'person', group: 'forme', when: men, help: 'Un ancêtre décédé, jamais une personne vivante. Laisse vide pour un braconnier inconnu.'},
            ...motif('Le terrain', {def: 'points', adv: false, choices: [['points', 'Un pré, en points'], ['uni', 'Uni'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Ondes']]}),
            ...board,
            {k: 'size', label: 'La taille du terrain', type: 'radio', choices: [['11', '11 clairières', 'la partie habituelle, très courte'], ['17', 'Le long terrain de 17 clairières', 'une poursuite plus longue']], def: '11', group: 'forme', adv: true},
            {k: 'coat', label: 'La robe des chiens', type: 'piece', choices: [['trois', 'Trois robes différentes'], ['blanc', SENS('Blanche', 'white')], ['moitie', 'Blanche et noire'], ['noir', 'Noire'], ['tache', 'Une tache sur l’œil']], def: 'trois', group: 'couleurs', adv: true, look: true, when: c => !men(c),
                sw: (D, g, v, w, h) => { D.sheet(g, w, h); if (v === 'trois') [0, 1, 2].forEach(i => head(D, g, 20 + i * 34, i, 0, {coat: v}, 15)); else head(D, g, 56, 0, 0, {coat: v}); }},
            {k: 'way', label: 'La couleur des chemins', type: 'color', def: '', group: 'couleurs', look: true, adv: true},
            {k: 'names', label: 'Écrire le nom de chaque pièce', type: 'check', def: false, group: 'textes', adv: true, look: true},
            NAME('name0', 'Le nom du premier chien, ou du premier garde', 'Ex : Médor'), NAME('name1', 'Le nom du deuxième', 'Ex : Finette'), NAME('name2', 'Le nom du troisième', 'Ex : Pataud'), NAME('name3', 'Le nom du lièvre, ou du braconnier', 'Ex : Jeannot'),
            {k: 'max', label: 'Les coups permis aux chiens sans avancer', type: 'range', min: 5, max: 30, step: 1, unit: '', def: 10, group: 'regles', adv: true, help: 'S’ils jouent tous ces coups de suite sans qu’un seul avance, le lièvre a gagné.'},
            {k: 'hop', label: 'Le petit bond du lièvre', type: 'check', def: false, group: 'mouvement', adv: true, look: true, help: 'Coché : il bondit d’une clairière à l’autre, au lieu de glisser.'},
        ],
        ready: [
            {k: 'enfant', name: 'Avec un enfant', hint: 'l’enfant joue le lièvre, et l’ordinateur se trompe une fois sur deux', cfg: {camp: 'lievre', err: 'deux', cast: 'betes', names: true}},
            {k: 'soldats', name: 'Le jeu des soldats', hint: 'tu mènes les chiens, sur un terrain uni', cfg: {camp: 'chiens', cast: 'betes', fill: 'uni', coat: 'blanc', names: false}},
            {k: 'braconnier', name: 'Le braconnier', hint: 'trois gardes champêtres à ses trousses, leurs noms écrits dessous', cfg: {cast: 'gardes', fill: 'hachures', names: true}},
            {k: 'long', name: 'La longue poursuite', hint: '17 clairières, tout en longueur', cfg: {size: '17'}},
        ],
        rules: c => { const n = c.max || 10; return men(c)
            ? `${li('Les gardes commencent. À chaque tour, un seul garde va dans une clairière voisine, le long d’un chemin : en avant ou de côté, jamais en arrière.', 'Le braconnier va dans une clairière voisine, dans tous les sens.', 'Une seule personne par clairière. On ne saute pas, on ne prend pas.')}${h4('Qui gagne ?')}${li('Les gardes, si le braconnier ne peut plus bouger.', 'Le braconnier, s’il passe derrière les gardes.', ['Le braconnier aussi, si les gardes jouent {n} coups de suite sans avancer.', {n}])}${h4('Pour commencer')}${p('Si personne ne se trompe, les gardes gagnent toujours : ils avancent ensemble, sans laisser de trou. Le braconnier guette leur première erreur.')}`
            : `${li('Les chiens commencent. À chaque tour, un seul chien va dans une clairière voisine, le long d’un chemin : en avant ou de côté, jamais en arrière.', 'Le lièvre va dans une clairière voisine, dans tous les sens.', 'Une seule bête par clairière. On ne saute pas, on ne prend pas.')}${h4('Qui gagne ?')}${li('Les chiens, si le lièvre ne peut plus bouger.', 'Le lièvre, s’il passe derrière les chiens.', ['Le lièvre aussi, si les chiens jouent {n} coups de suite sans avancer.', {n}])}${h4('Pour commencer')}${p('Si personne ne se trompe, les chiens gagnent toujours : ils avancent ensemble, sans laisser de trou. Le lièvre guette leur première erreur.')}`; },
    });

    /* ═════ 🏝 Cinq jeux tracés dans le sable ═════ */
    const FOUR = {
        pong: {from: 'Pong hau k’i, un jeu de Chine', page: {en: "Pong_Hau_K'i"}, l: ['Chacun a deux pions. Un seul point est libre.', 'À son tour, on fait glisser un de ses pions le long d’un trait, vers le point libre.', 'Celui qui ne peut plus bouger a perdu.', 'Après {n} coups sans gagnant, la partie est nulle.']},
        yote: {from: 'Yoté, un jeu d’Afrique de l’Ouest', page: {fr: 'Yoté', en: 'Yoté'}, l: ['Trente cases vides, douze pions chacun. À son tour, on pose un pion dans une case libre, ou on avance un pion d’une case, tout droit.', 'On prend en sautant par-dessus un pion adverse voisin, vers la case libre juste derrière. On retire alors un second pion adverse, au choix ; s’il n’y en a plus sur le plateau, on le prend dans la réserve de l’autre.', 'Qui n’a plus de pion a perdu. Si chacun a trois pions ou moins, la partie est nulle.', 'Après {n} coups sans pose ni prise, ou si un joueur est bloqué, celui qui a le plus de pions gagne.']},
        seega: {from: 'Seega, un jeu d’Égypte', page: {en: 'Seega_(game)'}, l: ['On pose ses douze pions deux par deux. La case du milieu reste vide ; après la pose, elle protège le pion qui s’y trouve.', 'Ensuite, on avance un pion d’une case, tout droit. Si l’on est bloqué, on passe son tour.', 'Un pion adverse serré entre deux des tiens est pris, et le pion qui l’a pris peut rejouer s’il prend encore. Se glisser entre deux pions adverses ne risque rien.', 'Qui n’a plus qu’un pion a perdu. Après {n} coups sans prise, celui qui a le plus de pions gagne. Celui qui commence a un avantage : à la partie suivante, changez.']},
        achi: {from: 'Achi, un jeu du Ghana', page: {en: 'Achi_(game)'}, l: ['Quatre pions chacun, posés un par un sur les neuf points.', 'Quand tous sont posés, on fait glisser un de ses pions le long d’un trait, vers le point libre.', 'Trois pions à la file, dans n’importe quel sens : gagné. Celui qui ne peut plus bouger a perdu.', 'Après {n} coups sans gagnant, la partie est nulle. Celui qui commence a un avantage : à la partie suivante, changez.']},
        kono: {from: 'Cinq champs, un jeu de Corée', page: {en: 'Five-field_kono'}, l: ['Chacun a sept pions, posés de son côté.', 'À son tour, on avance ou on recule un pion d’un pas, toujours en biais. On ne saute pas, on ne prend pas ; si l’on est bloqué, on passe son tour.', 'Le premier qui occupe les sept places de l’autre gagne.', 'Après {n} coups, celui qui a le plus de pions arrivés gagne. À égalité, c’est celui à qui il manque le moins de pas.']},
    }, LIMIT = {pong: 60, yote: 40, seega: 40, achi: 60, kono: 100}, SABLE = {
        key: 'sable', icon: '🏝', label: '🏝 Cinq jeux tracés dans le sable', short: 'Jeux du sable', title: 'Cinq jeux tracés dans le sable', lot: 'jeux-trad1', engine: E('sable'),
        desc: 'Quelques traits et quelques pions : les plateaux les plus simples du monde, qu’on traçait au doigt dans le sable. Choisis-en un, la règle s’écrit à côté.',
        rulesHint: 'à deux ou contre l’ordinateur, 2 à 15 minutes, dès 5 ans ; parfaits en voyage.', namePh: 'Ex : Les jeux de la plage',
        hist: ['Ces jeux viennent de Chine, d’Afrique de l’Ouest, d’Égypte, du Ghana et de Corée. Les règles sont traditionnelles, sans auteur connu.', {fr: 'Jeu_de_stratégie_combinatoire_abstrait', en: 'Abstract_strategy_game'}],
        players: {min: 2, max: 2, def: 2}, ai: true, marks: false,
        people: c => (c.piece === 'portrait' ? {pong: 4, yote: 24, seega: 24, achi: 8, kono: 14}[c.variant] : 0), pick: (l, c) => bySide({pong: 2, yote: 12, seega: 12, achi: 4, kono: 7}[c.variant])(l), cut: c => { const n = {pong: 2, yote: 12, seega: 12, achi: 4, kono: 7}[c.variant]; return [n, n]; },
        fields: [
            {k: 'variant', label: 'Le jeu', type: 'radio', choices: [['pong', 'Pong hau k’i', 'Chine · 2 pions chacun · ✓ une partie en deux minutes · ✗ souvent sans gagnant entre deux bons joueurs'], ['yote', 'Yoté', 'Afrique de l’Ouest · 30 cases · ✓ une prise en donne deux, tout peut changer'], ['seega', 'Seega', 'Égypte · 25 cases · ✓ on serre l’autre entre deux pions · ✗ il faut d’abord poser les 24 pions'], ['achi', 'Achi', 'Ghana · trois à la file · ✓ vite appris · ✗ celui qui commence a un avantage'], ['kono', 'Cinq champs', 'Corée · on échange les places · ✓ personne ne perd de pion · ✗ la partie la plus longue des cinq']], def: 'pong', group: 'regles'},
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['jeton', 'Pions de couleur'], ['mer', 'Coquillages et galets'], ['portrait', 'Portraits d’ancêtres']], def: 'jeton', group: 'forme', look: true, help: 'Au yoté, des bâtonnets remplacent les galets, comme là-bas. Portraits : le côté de ta mère contre celui de ton père.',
                sw: (D, g, v, w, h) => { D.sheet(g, w, h); [34, 78].forEach((x, i) => { const o = {kind: v, color: D.PLAYERS[i], what: i, who: i ? 4 : 1}, f = E('sable')()?.piece; if (f) f(g, D, x, 34, 21, o); else D.pawn(g, x, 34, 21, {color: o.color}); }); }},
            {k: 'fam', label: 'Le nom de la famille, écrit sous le plateau', type: 'text', max: 40, def: '', ph: 'Ex : MAZAUD', group: 'textes', look: true, help: 'Imprimé aussi, avec la règle en quatre lignes : pratique pour une cousinade.'},
            ...board,
            {k: 'shape', label: 'Le tracé', type: 'matter', choices: [['auto', 'Celui de la tradition'], ['traits', 'Des traits'], ['trous', 'Des ronds'], ['cases', 'Des cases']], def: 'auto', group: 'forme', adv: true, look: true,
                sw: (D, g, v, w, h) => { D.sheet(g, w, h); const one = (k, x, y, q, s) => { const L = (a, b) => D.line(g, [a, b], {w: s}), P = [-q, 0, q], dot = (r, o) => P.forEach(a => P.forEach(b => D.outline(g, z => z.arc(x + a, y + b, r, 0, 7), o))); if (k === 'cases') { D.box(g, x - q, y - q, 2 * q, 2 * q, {lw: s}); for (const d of [-q / 3, q / 3]) { L([x + d, y - q], [x + d, y + q]); L([x - q, y + d], [x + q, y + d]); } } else if (k === 'trous') dot(q * .38, {lw: s}); else { for (const d of P) { L([x + d, y - q], [x + d, y + q]); L([x - q, y + d], [x + q, y + d]); } dot(q * .16, {fill: D.C.line, lw: 0}); } }; if (v === 'auto') ['traits', 'trous', 'cases'].forEach((k, i) => one(k, 20 + i * 36, 36, 11, 2)); else one(v, 56, 36, v === 'cases' ? 28 : 23, 3); }},
            ...motif('Le motif du plateau'),
            {k: 'where', label: 'La règle du jeu', type: 'radio', choices: [['cote', 'À côté du plateau'], ['dessous', 'En dessous du plateau'], ['cachee', 'Cachée', 'le bouton « ? » la montre toujours']], def: 'cote', group: 'textes', adv: true, look: true},
            {k: 'trace', label: 'Le chemin du dernier coup', type: 'check', def: true, group: 'mouvement', adv: true, look: true, help: 'Un pointillé, du départ à l’arrivée. Décoché : seul le pion qui vient de bouger est entouré.'},
        ],
        ready: [
            {k: 'plage', name: 'Sur la plage', hint: 'pong hau k’i, deux coquillages contre deux galets', cfg: {variant: 'pong', piece: 'mer', shape: 'auto', board: 'blanc', fill: 'points'}},
            {k: 'sahel', name: 'Au Sahel', hint: 'le yoté, des coquillages contre des bâtonnets', cfg: {variant: 'yote', piece: 'mer', shape: 'auto', board: 'blanc', fill: 'uni'}},
            {k: 'cour', name: 'Dans la cour de l’école', hint: 'l’achi, des traits blancs sur un plateau noir', cfg: {variant: 'achi', piece: 'jeton', shape: 'auto', board: 'noir', fill: 'uni'}},
            {k: 'cousinade', name: 'Pour la cousinade', hint: 'le seega, à imprimer avec le nom de la famille', cfg: {variant: 'seega', piece: 'jeton', shape: 'cases', board: 'blanc', fill: 'uni'}},
        ],
        rules: c => { const k = FOUR[c.variant] ? c.variant : 'pong', F = FOUR[k], n = LIMIT[k]; return `${h4(F.from)}${li(...F.l.map(x => [x, {n}]))}<p>${wiki(F.page)}</p>`; },
        panel: (s, c) => (c.where === 'dessous' ? `<section class="jt-box jt-rule jt1-rule"><h4>📖 ${esc(T('Comment on joue'))}</h4>${Z.rulesHtml(SABLE, c)}</section>` : ''),
        onPanel(root, {c}) { const box = root.closest('.jt-wrap')?.querySelector('[data-jt-rule]'); if (box) box.hidden = c.where !== 'cote'; },
    };
    Z.register(SABLE);
})();
