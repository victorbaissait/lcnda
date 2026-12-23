/* LCNDA — 🎲 Jeux traditionnels, 5e lot : le papier et les casse-tête. Ici, la fiche de chaque jeu (textes, réglages, règle) ; les moteurs et les
 * dessins sont dans app-jeu-trad5-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - ✏️ Les petits carrés (petitscarres), France, 1889 : qui ferme une case la marque et rejoue ;
 *  - ✳️ La croix des cinq points (croix5), cahiers d'étudiants du 20e siècle : un point, cinq alignés, un trait ;
 *  - 🚪 L'armoire à sortir (armoire), vieux casse-tête de blocs qui glissent : amener l'armoire à la porte ;
 *  - 🟦 Les carreaux de la cuisine (carreaux), le carreau de Sébastien Truchet, 1704 : refaire un sol en tournant ses carreaux ;
 *  - 🛶 Le passage de la rivière (riviere), énigmes du temps de Charlemagne : qui monte dans la barque ?
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD5?.[k], plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    /** la branche d'un ancêtre : 0 à n − 1 ; deux joueurs : la mère, le père ; trois ou quatre : les quatre grands-parents */
    const branch = (x, n) => { if (n === 2) return x.side === 'mere' ? 0 : x.side === 'pere' ? 1 : -1; let s = Number(x.sosa) || 0; if (s < 4) return -1; while (s > 7) s = Math.floor(s / 2); return (7 - s) % n; };
    /** un paquet d'ancêtres par joueur, chacun dans sa branche ; il en manque : les autres ancêtres, puis on recommence */
    const byBranch = (l, n, size) => { if (!l.length) return []; const B = Array.from({length: n}, () => []), rest = []; l.forEach(x => { const b = branch(x, n); (b >= 0 ? B[b] : rest).push(x); }); return B.flatMap(b => { while (b.length < Math.min(size, 4) && rest.length) b.push(rest.shift()); const src = b.length ? b : l; return Array.from({length: size}, (_, i) => src[i % src.length]); }); };
    /** les motifs à plat : pour un sol, une feuille, l'eau */
    const MOTIFS = [['uni', 'Aucun'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['points', 'Points'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['ondes', 'Ondes']];

    /* ═════════ ✏️ Les petits carrés ═════════ */
    /** la vignette d'une case de jeu : quatre points, quatre traits */
    const dots = (D, g, x, y, s) => { g.fillStyle = D.C.ink; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.fillRect(x + a * s - 4, y + b * s - 4, 8, 8); };
    /** les vignettes : la forme des cases, la forme de la feuille */
    const cellSw = (D, g, v) => { const P = D.PLAYERS, col = i => (i === 1 ? P[0] : i === 4 ? P[3] : ''), O = (p, i) => D.outline(g, q => D.poly(q, p, true), {lw: 2.5, ...(col(i) ? {fill: col(i)} : {})}); if (v === 't') for (let i = 0; i < 8; i++) { const x = 20 + (i % 4) * 16, y = 10 + Math.floor(i / 4) * 26, up = (i + Math.floor(i / 4)) % 2 === 0; O(up ? [[x, y + 26], [x + 16, y], [x + 32, y + 26]] : [[x, y], [x + 32, y], [x + 16, y + 26]], i); } else if (v === 'h') [[31, 24], [56, 24], [81, 24], [43.5, 45.6], [68.5, 45.6]].forEach(([x, y], i) => O([0, 1, 2, 3, 4, 5].map(k => [x + 14.4 * Math.sin(k * Math.PI / 3), y - 14.4 * Math.cos(k * Math.PI / 3)]), i)); else for (let i = 0; i < 6; i++) { const x = 17 + (i % 3) * 26, y = 10 + Math.floor(i / 3) * 26; O([[x, y], [x + 26, y], [x + 26, y + 26], [x, y + 26]], i); } };
    const sheetSw = (D, g, v) => { const C = D.C, dots = f => { for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) if (f(6 + x * 10, 11 + y * 10)) D.box(g, 4.5 + x * 10, 9.5 + y * 10, 3, 3, {fill: C.ink, lw: 0}); }; if (v === 'rond') { D.outline(g, q => q.arc(56, 36, 31, 0, 7), {lw: 3, shadow: 3}); dots((x, y) => Math.hypot(x - 56, y - 36) < 27); } else if (v === 'village') [[18, 40, 28], [46, 22, 20], [66, 34, 28]].forEach(([x, y, w]) => { D.box(g, x, y, w, 64 - y, {lw: 2.5}); D.outline(g, q => D.poly(q, [[x, y], [x + w / 2, y - 15], [x + w, y]], true), {fill: C.blue, lw: 2.5}); }); else { D.box(g, 25, 5, 62, 62, {lw: 3, shadow: 3}); dots(x => x > 28 && x < 84); } };
    Z.register({
        key: 'petitscarres', icon: '✏️', label: '✏️ Les petits carrés', short: 'Les petits carrés', title: 'Les petits carrés', lot: 'jeux-trad5', engine: E('petitscarres'),
        desc: 'Des points sur une feuille. Chacun trace un trait. Celui qui ferme un carré y met son initiale et rejoue.',
        rulesHint: 'à deux ou contre l’ordinateur, 5 minutes, dès 6 ans.', namePh: 'Ex : Petits carrés du mercredi',
        hist: ['Ce jeu vient de France : le mathématicien Édouard Lucas, mort en 1891, l’a publié en 1889 sous le nom de « pipopipette ».', {fr: 'La_Pipopipette', en: 'Dots_and_boxes'}],
        players: {min: 2, max: 4, def: 2}, ai: true,
        people: c => c.players.length * 24, pick: (l, c) => byBranch(l, c.players.length, 24),
        fields: [
            {k: 'n', label: 'Cases par côté', type: 'range', min: 3, max: 9, step: 1, def: 5, group: 'forme'},
            {k: 'paper', label: 'La feuille', type: 'matter', choices: [['blanche', 'Blanche'], ['carreaux', 'À carreaux'], ['lignes', 'À lignes']], def: 'blanche', group: 'fond', look: true,
                sw: (D, g, v) => { D.sheet(g, 112, 72); if (v !== 'blanche') D.motif(g, null, v === 'lignes' ? 'lignes' : 'quadrille', [0, 0, 112, 72], {step: 10, lw: 1}); D.line(g, [[40, 20], [70, 20]], {color: D.PLAYERS[3], w: 4, edge: true, ew: 1.5}); D.line(g, [[40, 20], [40, 50]], {color: D.PLAYERS[0], w: 4, edge: true, ew: 1.5}); dots(D, g, 40, 20, 30); }},
            {k: 'mark', label: 'Dans une case fermée', type: 'piece', choices: [['i', 'L’initiale'], ['p', 'Un portrait d’ancêtre'], ['h', 'Des hachures']], def: 'i', group: 'textes', look: true,
                sw: (D, g, v) => { for (const [k, x] of [[0, 9], [3, 59]]) { D.box(g, x, 14, 44, 44, {fill: v === 'h' ? '' : D.PLAYERS[k], lw: 3, motif: v === 'h' ? (k ? 'croise' : 'hachures') : '', mc: D.PLAYERS[k], step: 8, mw: k ? 2 : 3}); if (v === 'i') D.txt(g, k ? 'L' : 'M', x + 22, 37, 24, {c: '#ffffff'}); if (v === 'p') D.face(g, x + 22, 36, 17, k ? 1 : 0, {sq: true, bg: D.C.paper, ring: true, rw: 2}); } }},
            {k: 'mosaic', label: 'À la fin, une mosaïque de portraits', type: 'check', def: true, group: 'forme', look: true, help: 'Les cases de chaque joueur montrent les ancêtres de sa branche : le côté de ta mère pour le premier, celui de ton père pour le deuxième.'},
            {k: 'cell', label: 'La forme des cases', type: 'matter', choices: [['c', 'Carrés'], ['t', 'Triangles'], ['h', 'Alvéoles']], def: 'c', help: 'Triangles : ✓ trois traits par case, on ferme plus vite · ✗ la fin de partie est plus serrée. Alvéoles : ✓ comme dans une ruche · ✗ six traits par case, une partie plus longue.', group: 'forme', adv: true, sw: cellSw},
            {k: 'sheet', label: 'La forme de la feuille', type: 'matter', choices: [['plein', 'Toute la feuille'], ['rond', 'Une feuille ronde'], ['village', 'En forme de village']], def: 'plein', group: 'forme', adv: true, sw: sheetSw},
            {k: 'board', label: 'La couleur de la feuille', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', adv: true, look: true},
            {k: 'boardc', label: 'Ma couleur pour la feuille', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.board === 'mien'},
            {k: 'pen', label: 'Le trait', type: 'matter', choices: [['plein', 'Plein'], ['pointille', 'Pointillé'], ['double', 'Double']], def: 'plein', group: 'couleurs', adv: true, look: true, help: 'La couleur de chaque joueur se choisit plus bas, à côté de son nom.',
                sw: (D, g, v) => { D.sheet(g, 112, 72); const y = 36; if (v === 'pointille') for (let i = 0; i < 4; i++) D.box(g, 20 + i * 19, y - 5, 14, 10, {fill: D.PLAYERS[0], lw: 2}); else { D.line(g, [[14, y], [98, y]], {color: D.PLAYERS[0], w: 9, edge: true, ew: 2}); if (v === 'double') D.line(g, [[14, y], [98, y]], {w: 2.5}); } g.fillStyle = D.C.ink; for (const x of [14, 98]) g.fillRect(x - 8, y - 8, 16, 16); }},
            {k: 'word', label: 'Ce qu’on écrit dans une case fermée', type: 'select', choices: [['ini', 'L’initiale du joueur'], ['nom', 'Le nom du joueur'], ['pre', 'Le prénom d’un ancêtre']], def: 'ini', group: 'textes', adv: true, look: true, when: c => c.mark === 'i'},
            {k: 'edge', label: 'Le bord est déjà tracé', type: 'check', def: false, group: 'regles', adv: true, help: 'La partie est plus courte.'},
            {k: 'double', label: 'Quelques cases valent double', type: 'check', def: false, group: 'regles', adv: true, help: 'Tirées au sort au début et marquées « ×2 ».'},
            {k: 'moves', label: 'Quand on trace un trait', type: 'select', choices: [['main', 'Il s’allonge peu à peu'], ['', 'Il arrive d’un coup']], def: 'main', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'classe', name: 'Au fond de la classe', hint: 'une feuille à carreaux, cinq cases par côté', cfg: {n: 5, paper: 'carreaux', board: 'blanc', mark: 'i', word: 'ini', cell: 'c', sheet: 'plein', pen: 'plein', edge: false, double: false}},
            {k: 'famille', name: 'Maman contre papa', hint: 'les portraits des deux côtés de la famille', cfg: {n: 6, paper: 'blanche', board: 'blanc', mark: 'p', mosaic: true, cell: 'c', sheet: 'plein', pen: 'plein'}},
            {k: 'village', name: 'Le petit village', hint: 'des maisons, des hachures et des cases qui valent double', cfg: {n: 7, paper: 'blanche', board: 'blanc', mark: 'h', sheet: 'village', cell: 'c', pen: 'plein', double: true}},
            {k: 'ruche', name: 'La ruche', hint: 'des alvéoles sur une feuille ronde', cfg: {n: 5, paper: 'blanche', board: 'blanc', mark: 'i', word: 'pre', cell: 'h', sheet: 'rond', pen: 'plein'}},
        ],
        rules: c => `${li('À son tour, on trace un trait entre deux points voisins.', c.cell === 't' ? 'Celui qui trace le troisième côté d’un triangle le marque, puis il rejoue.' : c.cell === 'h' ? 'Celui qui trace le sixième côté d’une alvéole la marque, puis il rejoue.' : 'Celui qui trace le quatrième côté d’un carré le marque, puis il rejoue.', c.edge && 'Le bord de la feuille est déjà tracé.', c.double && 'Une case marquée « ×2 » compte pour deux points.')}
            ${h4('Qui gagne ?')}${li('La partie finit quand toutes les cases sont fermées.', c.double ? 'Celui qui a le plus de points gagne.' : 'Celui qui a le plus de cases gagne.')}${h4('Pour commencer')}${p('Au début, ne trace jamais le trait qui ne laisse plus qu’un côté à fermer : c’est l’autre qui prendrait la case.')}`,
    });

    /* ═════════ ✳️ La croix des cinq points ═════════ */
    /** la vignette : deux traits qui se croisent, avec leurs points */
    const croix = (D, g, a, b, w = 5) => { D.line(g, [[24, 44], [88, 44]], {color: a, w, edge: true, ew: 1.5}); D.line(g, [[40, 60], [88, 12]], {color: b, w, edge: true, ew: 1.5}); g.fillStyle = D.C.ink; for (const [x, y] of [[24, 44], [40, 44], [72, 44], [88, 44], [40, 60], [72, 28], [88, 12]]) g.fillRect(x - 4, y - 4, 8, 8); D.pawn(g, 56, 44, 8, {depth: 0}); };
    const LIVE = new WeakMap(); // « Regarder une partie » : le panneau de la partie → le minuteur
    /** la vignette des points de départ : le tour d'une croix, ou la lettre M */
    const startSw = (D, g, v) => { const p = [], n = v === '36' ? 3 : 2, u = 6; if (v === 'ini') ['10001', '11011', '10101', '10001', '10001', '10001', '10001'].forEach((l, y) => [...l].forEach((q, x) => { if (q === '1') p.push([x - 2, y - 3]); })); else { let x = n, y = 0; for (const [a, b] of [[1, 0], [0, 1], [1, 0], [0, 1], [-1, 0], [0, 1], [-1, 0], [0, -1], [-1, 0], [0, -1], [1, 0], [0, -1]]) for (let i = 0; i < n; i++) { p.push([x - 1.5 * n, y - 1.5 * n]); x += a; y += b; } } for (const [x, y] of p) D.box(g, 56 + x * (v === 'ini' ? 9 : u) - 2.2, 36 + y * (v === 'ini' ? 9 : u) - 2.2, 4.4, 4.4, {fill: D.C.ink, lw: 0}); };
    Z.register({
        key: 'croix5', icon: '✳️', label: '✳️ La croix des cinq points', short: 'La croix des cinq points', title: 'La croix des cinq points', lot: 'jeux-trad5', engine: E('croix5'),
        desc: 'Une croix de trente-six points. À chaque coup, ajoute un point qui en aligne cinq, et trace le trait. Combien de traits avant d’être bloqué ?',
        rulesHint: 'seul, 10 à 30 minutes, dès 9 ans.', namePh: 'Ex : Ma plus longue croix',
        hist: ['Ce jeu vient des cahiers d’étudiants du 20e siècle, sans auteur connu. Le record connu est de 178 traits, trouvé par ordinateur en 2011.', {fr: 'Morpion_solitaire', en: 'Join_five'}],
        players: {min: 1, max: 1, def: 1}, phones: false, marks: false, without: ['sign'],
        people: () => 180, pick: l => { const by = new Map(l.filter(x => x.sosa > 0 && x.sosa <= 180).map(x => [Number(x.sosa), x])), top = Math.max(0, ...by.keys()); return Array.from({length: top}, (_, i) => by.get(i + 1) || {id: 0, first: '', last: '', name: ''}); },
        fields: [
            {k: 'show', label: 'Montrer les points possibles', type: 'check', def: true, group: 'regles', look: true},
            {k: 'rule', label: 'La règle', type: 'radio', choices: [['t', 'Traits bout à bout permis', 'Deux traits peuvent partager un point'], ['d', 'Traits séparés', 'Plus difficile : aucun point commun dans la même direction']], def: 't', group: 'regles'},
            {k: 'paper', label: 'La feuille', type: 'matter', choices: [['carreaux', 'À carreaux'], ['points', 'À points'], ['lignes', 'À lignes'], ['blanche', 'Blanche']], def: 'carreaux', group: 'fond', look: true,
                sw: (D, g, v) => { D.sheet(g, 112, 72); g.save(); g.translate(8, 12); if (v === 'points') { g.fillStyle = D.C.mid; for (let y = 0; y < 60; y += 16) for (let x = 0; x < 104; x += 16) g.fillRect(x - 1.5, y - 1.5, 3, 3); } else if (v !== 'blanche') D.motif(g, null, v === 'lignes' ? 'lignes' : 'quadrille', [-8, -12, 112, 72], {step: 16, lw: 1}); g.restore(); croix(D, g, D.PLAYERS[0], D.PLAYERS[1]); }},
            {k: 'cols', label: 'Les traits', type: 'matter', choices: [['d', 'Une couleur par direction'], ['b', 'Tout en bleu'], ['r', 'Du bleu au rouge, coup après coup']], def: 'd', group: 'couleurs', look: true,
                sw: (D, g, v) => { D.sheet(g, 112, 72); if (v === 'r') for (let i = 0; i < 4; i++) D.line(g, [[24, 15 + i * 14], [88, 15 + i * 14]], {color: D.mixColor(D.PLAYERS[3], D.PLAYERS[0], i / 3), w: 6, edge: true, ew: 1.5}); else croix(D, g, v === 'b' ? D.C.blue : D.PLAYERS[0], v === 'b' ? D.C.blue : D.PLAYERS[1], 6); }},
            {k: 'start', label: 'Les points de départ', type: 'matter', choices: [['36', 'La croix de 36 points'], ['24', 'La petite croix de 24 points'], ['ini', 'L’initiale de ton nom']], def: '36', help: 'La petite croix : ✓ une partie courte · ✗ on est vite bloqué. L’initiale : ✓ un dessin à toi · ✗ certaines lettres sont plus dures que d’autres.', group: 'forme', adv: true, sw: startSw},
            {k: 'letter', label: 'La lettre de départ', type: 'text', max: 1, def: '', ph: 'Ex : M', help: 'Vide : la première lettre du nom du joueur.', group: 'forme', adv: true, when: c => c.start === 'ini'},
            {k: 'cpt', label: 'La couleur des points', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'ctr', label: 'La couleur des traits', type: 'color', def: '', help: 'À la place du bleu.', group: 'couleurs', adv: true, look: true, when: c => c.cols === 'b'},
            {k: 'fil', label: 'Les quatre couleurs', type: 'matter', choices: [['vif', 'Vives'], ['rouge', 'Rouge et bleu'], ['doux', 'Douces'], ['lin', 'Brun et gris']], def: 'vif', help: 'Une par direction : couché, debout et les deux diagonales.', group: 'couleurs', adv: true, look: true, when: c => c.cols === 'd',
                sw: (D, g, v) => { D.sheet(g, 112, 72); (E('croix5')()?._.four(D, v, D.C.paper) || D.PLAYERS).slice(0, 4).forEach((k, i) => D.box(g, 14 + i * 21, 16, 21, 40, {fill: k, lw: 2.5})); }},
            {k: 'board', label: 'La couleur de la feuille', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', adv: true, look: true},
            {k: 'boardc', label: 'Ma couleur pour la feuille', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.board === 'mien'},
            {k: 'num', label: 'Écrire le numéro des coups', type: 'check', def: true, help: 'Chaque numéro est aussi celui d’un ancêtre de ton arbre : 1 pour toi, 2 et 3 pour tes parents, 4 à 7 pour tes grands-parents.', group: 'textes', adv: true, look: true},
            {k: 'len', label: 'Combien de points à la file', type: 'radio', choices: [['5', 'Cinq'], ['4', 'Quatre', '✓ plus de traits possibles · ✗ un dessin plus serré']], def: '5', group: 'regles', adv: true},
            {k: 'film', label: 'À la fin, retracer toute la croix coup par coup', type: 'check', def: true, group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'cahier', name: 'Le cahier d’étudiant', hint: 'croix de 36 points, traits bout à bout permis', cfg: {start: '36', len: '5', rule: 't', paper: 'carreaux', board: 'blanc', cols: 'd', show: true}},
            {k: 'cadre', name: 'Un dessin à encadrer', hint: 'des traits rouges et bleus, sans les numéros', cfg: {start: '36', paper: 'blanche', board: 'blanc', cols: 'd', fil: 'rouge', num: false}},
            {k: 'petite', name: 'La petite croix', hint: '24 points, quatre à la file, cinq minutes', cfg: {start: '24', len: '4', rule: 't', show: true}},
            {k: 'lettre', name: 'Ton initiale', hint: 'on part de la première lettre de ton nom, sur une feuille noire', cfg: {start: 'ini', letter: '', paper: 'points', board: 'noir', len: '5', rule: 't'}},
        ],
        rules: c => { const q = c.len === '4'; return `${li(c.start === '24' ? 'Au départ, vingt-quatre points forment une petite croix.' : c.start === 'ini' ? 'Au départ, les points dessinent une lettre.' : 'Au départ, trente-six points forment une croix.', q ? 'À chaque coup, on ajoute un seul point, puis on trace un trait qui passe par quatre points à la file : trois anciens et le nouveau.' : 'À chaque coup, on ajoute un seul point, puis on trace un trait qui passe par cinq points à la file : quatre anciens et le nouveau.', 'Le trait est couché, debout ou en diagonale.', c.rule === 'd' ? 'Deux traits de la même direction n’ont jamais un point en commun. Ils peuvent se croiser.' : 'Deux traits de la même direction peuvent se toucher par le bout, mais jamais se recouvrir. Ils peuvent se croiser.')}
            ${h4('Quand est-ce fini ?')}${li('Quand plus aucun point ne permet de tracer un trait.', 'Ton score est le nombre de traits. La feuille est pleine à 300 traits.')}${h4('Ta famille')}${p('Chaque point ajouté porte un numéro, celui d’un ancêtre : 1 pour toi, 2 pour ton père, 3 pour ta mère, et ainsi de suite. Ton score dit jusqu’à quel ancêtre tu es monté.')}${c.num === false ? '' : p('Un numéro sur fond bleu est celui d’un ancêtre que ton arbre connaît.')}`; },
        panel: s => (s.over ? '' : `<div class="jt-acts"><button type="button" class="button secondary" data-jt5-auto data-jt-keep="auto">▶</button></div>`),
        onPanel(root, {move, refresh, signal, s, c, off}) {
            const b = root.querySelector('[data-jt5-auto]'); if (!b) { clearTimeout(LIVE.get(root)?.t); LIVE.delete(root); return; }
            const st = LIVE.get(root), text = st ? T('⏸ Reprendre la main') : s.l.length ? T('▶ Laisser l’ordinateur continuer') : T('▶ Regarder une partie'); b.textContent = text; b.disabled = off && !st;
            b.addEventListener('click', () => { if (LIVE.has(root)) { clearTimeout(LIVE.get(root).t); LIVE.delete(root); } else LIVE.set(root, {t: 0}); refresh(); }, {signal});
            if (st && !off) { clearTimeout(st.t); st.t = setTimeout(() => { if (!root.isConnected || LIVE.get(root) !== st) return; const m = window.LCNDA_JEUX_TRAD5?.croix5.auto(s, c); if (m) move(m); }, 90); }
        },
    });

    /* ═════════ 🚪 L'armoire à sortir ═════════ */
    const GRAB = new WeakMap(); // le meuble qu'on tient du doigt : le panneau de la partie → ce qu'il faut pour le faire glisser
    const HOLD = [['armoire', /\barmoires?\b|\bcabinets?\b|\blingeres?\b/], ['berceau', /\bberceaux?\b|\bbarceaux?\b/], ['lit', /\blits?\b|\bcouchettes?\b|\bcha?lits?\b/], ['malle', /\bmalles?\b|\bcantines?\b/], ['coffre', /\bcoffres?\b|\bcoffrets?\b|\bbahuts?\b|\barches?\b|\bmaies?\b|\bpetrins?\b|\bhuches?\b/], ['banc', /\bbancs?\b|\barchebancs?\b/], ['horloge', /\bhorloges?\b|\bpendules?\b|\bcomtoises?\b/], ['buffet', /\bbuffets?\b|\bvaisseliers?\b|\bdressoirs?\b|\bcommodes?\b|\bgarde ?-?manger\b/], ['table', /\btables?\b/], ['chaise', /\bchaises?\b|\bfauteuils?\b/], ['tabouret', /\btabourets?\b|\bescabeaux?\b|\bselles?\b/], ['chaudron', /\bchaudrons?\b|\bchaudieres?\b|\bmarmites?\b/], ['panier', /\bpaniers?\b|\bcorbeilles?\b/]];
    const EACH = {deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6};
    /** les meubles lus dans une ligne d'inventaire : un par sorte, plusieurs s'il est écrit « six chaises » */
    const holds = t => { const q = ` ${plain(t).replace(/[^a-z0-9 -]+/g, ' ')} `; return HOLD.flatMap(([k, re]) => { const m = q.match(re); if (!m) return []; const w = q.slice(0, m.index).trim().split(/\s+/).pop(), n = Math.min(4, EACH[w] || (/^\d$/.test(w) ? Number(w) : 1)) || 1; return Array.from({length: n}, () => ({k, t: String(t).replace(/\s+/g, ' ').trim().slice(0, 90)})); }); };
    function grab(root, now) {
        const old = GRAB.get(root), st = old || {}; Object.assign(st, now); if (old) return; GRAB.set(root, st); const wrap = root.closest('.jt-wrap'), board = wrap?.querySelector('[data-jt-board]'), E = window.LCNDA_JEUX_TRAD5?.armoire, o = {signal: now.signal, capture: true}; if (!board || !E) return; let z = null;
        const at = e => { const r = board.getBoundingClientRect(), [W, H] = E.size(st.c); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }, show = v => wrap.parentElement?.jtGame?.setAim(v);
        wrap.addEventListener('pointerdown', e => { z = null; if (e.button > 0 || st.off || st.c.way === 't' || !board.contains(e.target)) return; const [x, y] = at(e), i = E.under(st.s, x, y); if (i >= 0) z = {i, x, y, px: e.clientX, py: e.clientY, id: e.pointerId, on: false, d: [0, 0]}; }, o);
        window.addEventListener('pointermove', e => { if (!z || e.pointerId !== z.id) return; if (!z.on && Math.hypot(e.clientX - z.px, e.clientY - z.py) < 8) return; z.on = true; board.classList.add('is-dragging'); const [x, y] = at(e); z.d = E.slide(st.s, z.i, x - z.x, y - z.y); show({drag: {i: z.i, d: z.d}}); e.stopPropagation(); }, o);
        window.addEventListener('pointerup', e => { const q = z; z = null; if (!q?.on || e.pointerId !== q.id) return; board.classList.remove('is-dragging'); board.dataset.dropped = '1'; setTimeout(() => { delete board.dataset.dropped; }, 0); const m = E.drop(st.s, q.i, q.d); if (m && !st.off) st.move(m); else show(null); }, o); // le cadre reçoit aussi cet événement, et oublie son propre glisser
        window.addEventListener('pointercancel', () => { if (z?.on) show(null); z = null; }, o);
    }
    /** la vignette du lieu, vu de haut : la chambre et sa fenêtre, le grenier entre les pentes du toit, la coque, le wagon et ses roues */
    const placeSw = (D, g, v) => { const C = D.C, room = o => D.box(g, 38, 9, 36, 48, {lw: 3.5, ...o}); if (v === 'grenier') D.box(g, 18, 9, 76, 48, {lw: 2.5, motif: 'hachures', step: 7, mw: 1.5}); if (v === 'cale') D.outline(g, q => { q.moveTo(26, 58); q.quadraticCurveTo(20, 18, 56, 3); q.quadraticCurveTo(92, 18, 86, 58); q.closePath(); }, {lw: 3}); if (v === 'wagon') for (const x of [30, 74]) for (const y of [14, 40]) D.box(g, x, y, 8, 13, {fill: C.ink, lw: 0}); if (v === 'cale') D.box(g, 40, 22, 32, 36, {lw: 3}); else room(); if (v === 'chambre') D.box(g, 47, 6.5, 18, 5, {lw: 2}); D.box(g, 48, v === 'cale' ? 34 : 28, 16, 16, {fill: C.blue, lw: 2.5}); D.box(g, 48, 54, 16, 8, {fill: C.pale, lw: 0}); };
    Z.register({
        key: 'armoire', icon: '🚪', label: '🚪 L’armoire à sortir', short: 'L’armoire à sortir', title: 'L’armoire à sortir', lot: 'jeux-trad5', engine: E('armoire'),
        desc: 'Une chambre pleine de meubles vue d’en haut. Fais-les glisser pour amener la grande armoire jusqu’à la porte, sans rien soulever.',
        rulesHint: 'seul, 2 à 30 minutes, dès 7 ans.', namePh: 'Ex : Le déménagement',
        hist: ['Un vieux casse-tête de blocs qui glissent : ses plus anciens parents connus datent de 1909. Les meubles et leur dessin ont été faits pour l’app.', {fr: 'L\'Âne_rouge', en: 'Klotski'}],
        players: {min: 1, max: 1, def: 1}, phones: false, marks: false, without: ['sign'],
        async prepare(c) {
            const api = window.LCNDA_APP?.api; if (c.src === 'nom' || !api) return {inv: null}; const ask = async (...a) => { try { return await api(...a); } catch (_) { return null; } }, L = [];
            const [r, q] = await Promise.all([ask('maison_v5b', {op: 'inventories'}), ask('tresor29h', {what: 'acts', kind: 'contrat'})]);
            for (const a of r?.inventories || []) if (!a.hidden && a.person) L.push({title: a.year ? ['Les meubles viennent de l’inventaire après décès de {name}, {year}.', {name: a.person, year: a.year}] : ['Les meubles viennent de l’inventaire après décès de {name}.', {name: a.person}], items: (a.items || []).flatMap(x => holds(x.description))});
            for (const a of q?.rows || []) if (Number(a.year) > 0 && Number(a.year) <= 1910) L.push({title: ['Les meubles viennent de cet acte : {what}, {year}.', {what: String(a.title || T('Contrat de mariage')).slice(0, 140), year: Number(a.year)}], items: (a.goods || []).flatMap(x => holds(x.label))});
            const M = L.map(a => ({...a, items: a.items.slice(0, 24)})).filter(a => a.items.length > 1); let h = 7; for (const x of String(c.seed ?? '')) h = Math.imul(h, 31) + x.charCodeAt(0) >>> 0; return {inv: M.length ? M[h % M.length] : null};
        },
        fields: [
            {k: 'level', label: 'La maison', type: 'radio', choices: [['f', 'Le débarras', 'Facile : 8 coups au plus court'], ['m', 'La chambre des enfants', 'Moyen : 13 coups au plus court'], ['d', 'La maison pleine', 'Difficile : 81 coups au plus court'], ['h', 'Une chambre au hasard', 'Chaque fois une autre, au nombre de coups que tu veux']], def: 'm', group: 'donnees'},
            {k: 'coups', label: 'Le nombre de coups voulu', type: 'range', min: 5, max: 60, step: 1, def: 20, help: 'C’est le plus court chemin jusqu’à la porte : l’ordinateur le vérifie avant de te donner la chambre.', group: 'donnees', when: c => c.level === 'h'},
            {k: 'fill', label: 'Le motif du sol', type: 'matter', choices: MOTIFS, def: 'lignes', group: 'fond', look: true},
            {k: 'col', label: 'La couleur de l’armoire', type: 'color', def: '', group: 'couleurs', look: true},
            {k: 'names', label: 'Écrire le nom des meubles', type: 'check', def: true, group: 'textes', look: true},
            {k: 'place', label: 'Le lieu', type: 'matter', choices: [['chambre', 'Une chambre'], ['grenier', 'Un grenier'], ['cale', 'Une cale de bateau'], ['wagon', 'Un wagon']], def: 'chambre', help: 'L’armoire sort par la porte de la chambre, la trappe du grenier, la passerelle du bateau ou la porte du wagon.', group: 'forme', adv: true, look: true, sw: placeSw},
            {k: 'fur', label: 'La couleur des meubles', type: 'matter', choices: [['blanc', 'Blancs'], ['sorte', 'Une couleur par sorte'], ['motif', 'Un motif par sorte'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', adv: true, look: true,
                sw: (D, g, v) => { [[10, 0, 'lignes'], [44, 1, 'quadrille'], [78, 2, 'croise']].forEach(([x, k, m]) => { D.box(g, x, 14, 28, 44, {fill: v === 'sorte' ? D.PLAYERS[k] : v === 'mien' ? D.C.pale : '', lw: 3, motif: v === 'motif' ? m : '', step: 7, mw: 1.5}); D.line(g, [[x, 27], [x + 28, 27]], {w: 2.5}); }); }},
            {k: 'furc', label: 'Ma couleur pour les meubles', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.fur === 'mien'},
            {k: 'fillc', label: 'La couleur du motif au sol', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.fill !== 'uni'},
            {k: 'src', label: 'D’où viennent les meubles', type: 'radio', choices: [['inv', 'D’un inventaire de ton arbre', 'L’objet tel qu’il est écrit dans un inventaire après décès ou un contrat de mariage ; s’il n’y en a pas, des noms simples'], ['nom', 'Des noms simples', 'Lit, coffre, chaise']], def: 'inv', group: 'textes', adv: true},
            {k: 'win', label: 'Les fenêtres', type: 'radio', choices: [['h', 'En haut'], ['g', 'À gauche'], ['d', 'À droite']], def: 'h', group: 'fond', adv: true, look: true},
            {k: 'way', label: 'Comment on bouge un meuble', type: 'radio', choices: [['g', 'Glissé au doigt', '✓ le meuble suit ton doigt, et le toucher marche aussi'], ['t', 'Touché, sans glisser', '✓ plus facile si la main tremble : touche le meuble, puis sa place']], def: 'g', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'debarras', name: 'Le débarras', hint: 'huit coups, pour apprendre', cfg: {level: 'f', place: 'chambre', fill: 'quadrille'}},
            {k: 'grenier', name: 'Le grenier de la grand-mère', hint: 'une chambre au hasard, vingt-cinq coups', cfg: {level: 'h', coups: 25, place: 'grenier', fill: 'lignes', win: 'g'}},
            {k: 'traversee', name: 'La grande traversée', hint: 'la cale pleine, quarante coups', cfg: {level: 'h', coups: 40, place: 'cale', fill: 'ondes', win: 'd'}},
            {k: 'pleine', name: 'La maison pleine', hint: 'quatre-vingt-un coups, pour les patients', cfg: {level: 'd', place: 'chambre', fill: 'lignes'}},
        ],
        rules: c => `${li('La pièce est vue d’en haut. Les meubles glissent à gauche, à droite, en haut et en bas, dans les places vides.', 'On ne soulève rien, on ne tourne rien, et un meuble ne passe jamais par-dessus un autre.', c.way === 't' ? 'Touche un meuble, puis la place où il doit aller.' : 'Fais glisser le meuble du doigt. Tu peux aussi le toucher, puis toucher sa place.', 'Un coup, c’est un meuble qui glisse aussi loin que tu veux, même s’il tourne un coin.')}
            ${h4('Pour gagner')}${li('Amène la grande armoire devant la sortie, en bas au milieu.', 'Ton record est le nombre de coups joués en trop par rapport au plus court chemin.', 'À 999 coups, la partie s’arrête.')}${h4('Le conseil')}${p('Le bouton « 💡 Le bon coup » montre toujours un coup du plus court chemin, d’où que tu sois.')}`,
        panel(s, c) { if (c.src === 'nom' || !c.inv) return ''; const l = [...new Set(s.k.map(x => x[1]).filter(Boolean))]; return `<div class="jt5-inv"><p>📜 ${esc(T(...c.inv.title))}</p>${l.length ? `<details><summary>${esc(T('Les meubles tels qu’ils sont écrits'))}</summary><ul>${l.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}</div>`; },
        onPanel: (root, o) => grab(root, o),
    });

    /* ═════════ 🟦 Les carreaux de la cuisine ═════════ */
    const BOOK = {t: '', a: ''}; // la couverture de livre : le titre et le nom écrits sous le plateau
    /** le sol de la partie, répété sur une feuille : papier peint ou couverture de livre */
    function wallpaper(kind, s, c) {
        const M = E('carreaux')(), D = window.LCNDA_JEUX_DESSIN, open = window.LCNDA_UI?.openPrintDialog; if (!M || !open) return; const book = kind === 'livre', mg = 6, page = () => D.theme('clair', {print: true}); // une feuille est toujours claire
        open({title: book ? T('La couverture de livre') : T('Le papier peint'), icon: book ? '📕' : '🖨', key: `jeu-carreaux-${kind}`, photos: false, margin: mg, options: [{key: 'cote', type: 'number', label: T('Le côté d’un carreau'), value: book ? 20 : 30, unit: 'mm', min: 10, max: 60, step: 5}, {key: 'joints', label: T('Montrer les joints entre les carreaux'), checked: true}],
            html: ch => {
                page(); const [W, H] = (ch.pageMm || [210, 297]).map(x => x - 2 * mg - 1), k = 6, cell = Math.max(8, Number(ch.cote) || 25) * k, x = M.paper(D, c, s, Math.round(W * k), Math.round(H * k), cell, {joints: ch.joints !== false});
                if (book) { // l'étiquette du livre : une boîte blanche cernée de noir, son ombre bleue
                    const g = x.getContext('2d'), w = x.width, h = x.height, pw = w * .72, ph = h * .28, X = (w - pw) / 2, Y = h * .14, u = w / 1000, C = D.C; D.box(g, X, Y, pw, ph, {lw: 9 * u, shadow: 22 * u});
                    const words = (BOOK.t.trim() || T('Le livre de famille')).split(/\s+/), L = []; for (const q of words) if (L.length && `${L[L.length - 1]} ${q}`.length <= 18) L[L.length - 1] += ` ${q}`; else L.push(q); const f = Math.min(w * .066, ph * .56 / L.length); L.forEach((q, i) => D.txt(g, q, w / 2, Y + ph * (BOOK.a.trim() ? .42 : .5) + (i - (L.length - 1) / 2) * f * 1.15, f, {m: pw * .88})); if (BOOK.a.trim()) D.txt(g, BOOK.a.trim(), w / 2, Y + ph * .82, w * .034, {c: C.blue, m: pw * .84}); }
                return `<style>body{margin:0}.jt5-f{display:block;width:${W}mm;height:${H}mm}</style><img class="jt5-f" src="${x.toDataURL('image/png')}" alt="">`;
            }});
    }
    /** la vignette d'un carreau : huit fois le même, tourné ; avant l'arrivée du moteur, un aplat */
    const tileSw = (D, g, v, part, back, gap = 1.5) => { const s = 36, M = window.LCNDA_JEUX_TRAD5?.carreaux, c = {tile: v, nc: 2, base: 'biais', coin: 'un', mid: 'fleur', ...(typeof part === 'object' ? part : {})}; D.sheet(g, 112, 72, back || D.C.line); for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) { const r = v === 'arcs' ? (x + y) % 2 : [[0, 1, 0, 1], [3, 2, 3, 2]][y][x]; g.save(); g.translate(x * s + s / 2 - 16, y * s + s / 2); g.rotate(r * Math.PI / 2); if (M?._.face) M._.face(g, D, c, s - gap); else { D.box(g, -17, -17, 34, 34, {lw: 0}); g.fillStyle = D.C.blue; D.poly(g, [[-17, -17], [17, -17], [-17, 17]]); g.fill(); } g.restore(); } };
    /** les vignettes d'un carreau à soi, une partie à la fois ; celle des joints */
    const partSw = k => (D, g, v) => tileSw(D, g, 'mien', {base: 'uni', coin: 'rien', mid: 'rien', [k]: v}), jointSw = (D, g, v) => tileSw(D, g, 'biais', {}, v === 'page' ? D.C.paper : D.C.line, 6);
    /** la vignette du bord */
    const edgeSw = (D, g, v) => { for (const x of [12, 58]) { D.box(g, x, 15, 42, 42, {lw: 2}); g.fillStyle = D.C.blue; D.poly(g, x < 50 ? [[x, 15], [x + 42, 15], [x, 57]] : [[x, 15], [x + 42, 15], [x + 42, 57]]); g.fill(); D.box(g, x, 15, 42, 42, {fill: '', lw: 3}); for (const e of v === 'fin' ? [5] : v === 'double' ? [4, 8] : []) D.box(g, x + e, 15 + e, 42 - 2 * e, 42 - 2 * e, {fill: '', lw: 1.5}); } };
    Z.register({
        key: 'carreaux', icon: '🟦', label: '🟦 Les carreaux de la cuisine', short: 'Les carreaux de la cuisine', title: 'Les carreaux de la cuisine', lot: 'jeux-trad5', engine: E('carreaux'),
        desc: 'Le même carreau, coupé en biais, posé dans quatre sens : refais le motif du modèle en tournant tes carreaux du doigt.',
        rulesHint: 'seul, 2 à 10 minutes, dès 5 ans.', namePh: 'Ex : Le sol de la cuisine des grands-parents',
        hist: ['Le carreau coupé en biais a été présenté à Paris en 1704 par Sébastien Truchet, qui avait dessiné les motifs qu’il permet.', {fr: 'Carreaux_Truchet', en: 'Truchet_tiling'}],
        players: {min: 1, max: 1, def: 1}, phones: false, marks: false, without: ['sign'],
        async prepare(c) {
            if (c.motif !== 'photo') return {sol: null}; if (!c.photo?.src) return {error: 'Choisis la photo du sol dans les réglages, ou un motif au hasard.'};
            try { const im = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = no; x.src = c.photo.src; }), n = c.n - c.n % 2, x = document.createElement('canvas'), q = Math.min(im.naturalWidth, im.naturalHeight); x.width = x.height = n * 8; const g = x.getContext('2d'); g.drawImage(im, (im.naturalWidth - q) / 2, (im.naturalHeight - q) / 2, q, q, 0, 0, n * 8, n * 8); return {sol: E('carreaux')().read(g.getImageData(0, 0, n * 8, n * 8).data, n)}; }
            catch (_) { return {error: 'La photo du sol n’a pas pu être lue. Choisis une autre image, ou un motif au hasard.'}; }
        },
        check: c => (c.tile === 'mien' && E('carreaux')()?._.sym(c) === 1 ? 'Ton carreau est le même dans les quatre sens : choisis un fond en biais, ou un seul coin.' : ''),
        fields: [
            {k: 'jeu', label: 'Le jeu', type: 'radio', choices: [['modele', 'Refaire un modèle', 'Ton sol doit finir comme le modèle'], ['libre', 'Dessin libre', '✓ invente ton sol, pour l’imprimer · ✗ ni score ni record']], def: 'modele', group: 'regles'},
            {k: 'n', label: 'Carreaux par côté', type: 'range', min: 4, max: 10, step: 2, def: 6, help: '✓ 4 : facile, deux minutes · ✗ 10 : long, cent carreaux', group: 'forme'},
            {k: 'tile', label: 'Le carreau', type: 'matter', choices: [['biais', 'Coupé en biais (1704)'], ['arcs', 'Deux arcs'], ['petale', 'Un pétale'], ['mien', 'Un carreau à toi']], def: 'biais', group: 'forme', sw: tileSw},
            {k: 'c1', label: 'Couleur 1', type: 'color', def: '', group: 'couleurs', look: true},
            {k: 'c2', label: 'Couleur 2', type: 'color', def: '', group: 'couleurs', look: true},
            {k: 'ok', label: 'Montrer ce qui est juste', type: 'check', def: false, group: 'regles', look: true},
            {k: 'base', label: 'Ton carreau : le fond', type: 'matter', sw: partSw('base'), choices: [['biais', 'Coupé en biais'], ['moitie', 'Moitié, moitié'], ['bande', 'Une bande en biais'], ['uni', 'Uni']], def: 'biais', group: 'forme', adv: true, when: c => c.tile === 'mien'},
            {k: 'coin', label: 'Ton carreau : les coins', type: 'matter', sw: partSw('coin'), choices: [['rien', 'Rien'], ['un', 'Un quart de rond'], ['deux', 'Deux quarts de rond'], ['quatre', 'Quatre quarts de rond']], def: 'un', group: 'forme', adv: true, when: c => c.tile === 'mien'},
            {k: 'mid', label: 'Ton carreau : le milieu', type: 'matter', sw: partSw('mid'), choices: [['rien', 'Rien'], ['rond', 'Un rond'], ['losange', 'Un losange'], ['fleur', 'Une fleur'], ['trait', 'Un trait en biais']], def: 'fleur', group: 'forme', adv: true, when: c => c.tile === 'mien'},
            {k: 'pic', label: 'Ton carreau : une image de ta base', type: 'media', help: 'Par exemple la photo d’un seul carreau du sol. Vide : le dessin choisi au-dessus.', group: 'forme', adv: true, when: c => c.tile === 'mien'},
            {k: 'nc', label: 'Combien de couleurs par carreau', type: 'radio', choices: [['2', 'Deux'], ['3', 'Trois'], ['4', 'Quatre']], def: '2', group: 'couleurs', adv: true, look: true},
            {k: 'c3', label: 'Couleur 3', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => Number(c.nc) > 2},
            {k: 'c4', label: 'Couleur 4', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => Number(c.nc) > 3},
            {k: 'ini', label: 'Une initiale au milieu', type: 'text', max: 2, def: '', ph: 'Ex : M', help: 'Vide : pas d’initiale.', group: 'textes', adv: true, look: true},
            {k: 'iniw', label: 'Où l’écrire', type: 'radio', choices: [['sol', 'Au milieu du sol'], ['tous', 'Au milieu de chaque carreau']], def: 'sol', group: 'textes', adv: true, look: true, when: c => !!c.ini},
            {k: 'bord', label: 'Le bord de chaque carreau', type: 'matter', choices: [['aucun', 'Aucun'], ['fin', 'Un trait fin'], ['double', 'Deux traits']], def: 'aucun', group: 'fond', adv: true, look: true, sw: edgeSw},
            {k: 'joint', label: 'Les joints entre les carreaux', type: 'matter', choices: [['trait', 'Comme les traits'], ['page', 'Comme la page']], def: 'trait', group: 'fond', adv: true, look: true, sw: jointSw},
            {k: 'cass', label: 'Des carreaux cassés', type: 'range', min: 0, max: 20, step: 5, unit: '%', def: 0, help: 'Quelques carreaux sont hachurés, comme dans une vieille cuisine. Le jeu reste le même.', group: 'fond', adv: true, look: true},
            {k: 'motif', label: 'Le motif à refaire', type: 'radio', choices: [['hasard', 'Tiré au hasard'], ['photo', 'D’après une photo de sol', 'Chaque carreau prend le sens du dessin de la photo ; une photo prise bien au-dessus marche mieux']], def: 'hasard', group: 'donnees', adv: true},
            {k: 'photo', label: 'La photo du sol', type: 'media', group: 'donnees', adv: true, when: c => c.motif === 'photo'},
            {k: 'moves', label: 'Le carreau tourne sous le doigt', type: 'check', def: true, help: 'Sans cela, il change de sens d’un coup.', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'petits', name: 'Pour les petits', hint: 'seize carreaux, et ce qui est juste est marqué', cfg: {jeu: 'modele', n: 4, tile: 'biais', nc: '2', bord: 'aucun', cass: 0, ok: true, motif: 'hasard'}},
            {k: 'truchet', name: 'Le carreau de 1704', hint: 'coupé en biais, six par côté', cfg: {jeu: 'modele', n: 6, tile: 'biais', nc: '2', bord: 'aucun', cass: 0, ok: false, motif: 'hasard'}},
            {k: 'cuisine', name: 'La cuisine des grands-parents', hint: 'des pétales, trois couleurs, quelques carreaux cassés', cfg: {jeu: 'modele', n: 8, tile: 'petale', nc: '3', c1: '#d93636', c2: '', c3: '#198754', bord: 'aucun', cass: 10, motif: 'hasard'}},
            {k: 'libre', name: 'Dessin libre', hint: 'deux arcs, à imprimer en papier peint', cfg: {jeu: 'libre', n: 8, tile: 'arcs', nc: '2', bord: 'aucun', cass: 0, motif: 'hasard'}},
        ],
        rules: c => `${li('Tous les carreaux sont pareils. Seul leur sens change.', 'Touche un carreau : il fait un quart de tour vers la droite.')}${h4('Refaire un modèle')}${li('Tourne tes carreaux pour que ton sol soit le même que le modèle.', 'La partie est finie quand tout est juste. Ton record est le nombre de quarts de tour en trop.', c.tile === 'arcs' ? 'Le carreau aux deux arcs est le même après deux quarts de tour.' : '', 'À 999 coups, la partie s’arrête.')}
            ${h4('Dessin libre')}${li('Pas de modèle : tourne les carreaux comme tu veux, puis touche « ✓ Mon sol est fini ».', 'Sous le plateau, deux boutons impriment ton sol en papier peint ou en couverture de livre.')}`,
        panel: () => `<div class="jt-acts jt5-acts"><button type="button" class="button secondary" data-jt5-print="mur" data-jt-keep="mur">🖨 ${esc(T('En papier peint'))}</button><button type="button" class="button secondary" data-jt5-print="livre" data-jt-keep="livre">📕 ${esc(T('En couverture de livre'))}</button></div><div class="jt5-livre"><label>${esc(T('Le titre du livre'))}<input type="text" name="jt5-titre" maxlength="80" value="${esc(BOOK.t)}" placeholder="${esc(T('Le livre de famille'))}"></label><label>${esc(T('Le nom écrit dessous'))}<input type="text" name="jt5-nom" maxlength="60" value="${esc(BOOK.a)}" placeholder="${esc(T('Ex : Famille Mazaud'))}"></label></div>`,
        onPanel(root, {signal, s, c}) { root.querySelectorAll('[data-jt5-print]').forEach(b => b.addEventListener('click', () => wallpaper(b.dataset.jt5Print, s, c), {signal})); root.querySelector('[name="jt5-titre"]').addEventListener('input', e => { BOOK.t = e.target.value; }, {signal}); root.querySelector('[name="jt5-nom"]').addEventListener('input', e => { BOOK.a = e.target.value; }, {signal}); },
    });

    /* ═════════ 🛶 Le passage de la rivière ═════════ */
    const BOATMAN = /\b(bateli|gabarr?i|marini|nautoni|passeu|nauton|voituri\w* (par|sur) (l )?eau|conduct\w* de bat|flott|radeli|pecheu)\w*/, RIVER = /dordogne|vienne|souillac|argentat|beaulieu|bretenoux|carennac|domme|roque.?gageac|beynac|lalinde|mouleydier|bergerac|libourne|spontour|saint.?projet|limoges|saint.?leonard|aixe|saint.?junien|confolens|chabanais|isle.?jourdain|lussac|chauvigny|chatellerault|chinon|candes/;
    /* l'énigme « à toi » commence avec quatre voyageurs, dans la langue de l'app ; une dispute : deux noms sur la même ligne */
    const EX = ['La bergère', 'Le renard', 'La poule', 'Le sac de blé'].map(n => T(n)), EXV = EX.join('\n'), EXD = [[1, 2], [2, 3]].map(([a, b]) => `${EX[a]} – ${EX[b]}`).join('\n');
    /** la vignette de l'eau */
    const waterSw = (D, g, v) => D.motif(g, null, v, [0, 0, 112, 72], {bg: D.C.pale, color: D.mixColor(D.C.pale, D.C.blue, .45), step: 12, lw: 2, cx: 56, cy: 172, r0: 100});
    /** la vignette du passage : l'eau, puis une barque, des pierres ou un pont */
    const passSw = (D, g, v) => { const C = D.C; waterSw(D, g, 'ondes'); if (v === 'gue') for (const y of [10, 31, 52]) for (const x of [28, 60]) D.box(g, x, y, 24, 11, {lw: 2.5}); else if (v === 'pont') { D.box(g, 32, 0, 48, 72, {lw: 0}); for (const y of [14, 28, 42, 56]) D.line(g, [[32, y], [80, y]], {w: 1.5, color: C.mid}); for (const x of [32, 80]) D.line(g, [[x, 0], [x, 72]], {w: 5}); } else D.outline(g, q => D.poly(q, [[18, 30], [94, 30], [80, 54], [32, 54]], true), {lw: 3, shadow: 4}); };
    Z.register({
        key: 'riviere', icon: '🛶', label: '🛶 Le passage de la rivière', short: 'Le passage de la rivière', title: 'Le passage de la rivière', lot: 'jeux-trad5', engine: E('riviere'),
        desc: 'Une barque trop petite et des voyageurs qui ne s’entendent pas. Touche qui monte, puis fais traverser. Trois énigmes anciennes.',
        rulesHint: 'seul ou en famille, 5 minutes, dès 6 ans.', namePh: 'Ex : Le loup, la chèvre et le chou',
        hist: ['Ces énigmes viennent d’un recueil attribué à Alcuin, savant de la cour de Charlemagne, mort en 804. Le plus ancien manuscrit connu est du 9e siècle.', {fr: 'Problèmes_de_passage_de_rivière', en: 'River_crossing_puzzle'}],
        players: {min: 1, max: 6, def: 1}, marks: false, without: ['sign', 'speed'],
        people: c => ((c.enigme || 'loup') === 'loup' && c.passeur !== false ? 1 : 0),
        /** le passeur : un ancêtre batelier, d'abord ceux de la Dordogne et de la Vienne */
        pick: l => l.map(x => { const j = plain([x.job, ...(x.jobs || [])].join(' ')); return [BOATMAN.test(j) ? 1 + (RIVER.test(plain([x.btown, x.dtown, x.homes && JSON.stringify(x.homes)].join(' '))) ? 2 : 0) + (/bateli|gabarr?i|marini|passeu/.test(j) ? 1 : 0) : 0, x]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 1).map(x => x[1]),
        check(c) { const M = E('riviere')()?._; if (!M || M.solve(M.folk(c).map(() => 0), 0, c)) return ''; return 'Cette énigme n’a pas de solution : ajoute une place dans la barque, ou enlève une dispute.'; },
        fields: [
            {k: 'enigme', label: 'L’énigme', type: 'radio', choices: [['loup', 'Le loup, la chèvre et le chou', 'Un seul passager, à ne pas laisser n’importe comment'], ['fam', 'Les parents et leurs deux enfants', 'La barque porte un adulte, ou deux enfants'], ['cou', 'Les trois couples', 'Aucune fiancée avec un autre homme si le sien n’est pas là'], ['toi', 'Une énigme à toi', 'Tes voyageurs, et tes règles']], def: 'loup', group: 'donnees'},
            {k: 'voy', label: 'Tes voyageurs, un par ligne', type: 'area', max: 260, def: EXV, help: 'De deux à six. Le premier surveille les autres. Loup, renard, chien, chèvre, mouton, poule, chou et sac ont leur dessin ; les autres sont des gens.', group: 'donnees', when: c => c.enigme === 'toi'},
            {k: 'enn', label: 'Qui ne doit pas rester avec qui, une dispute par ligne', type: 'area', max: 400, def: EXD, help: 'Écris les deux noms sur la même ligne.', group: 'donnees', when: c => c.enigme === 'toi'},
            {k: 'decor', label: 'Le passage', type: 'matter', choices: [['riviere', 'Une rivière et sa barque'], ['gue', 'Un gué'], ['pont', 'Un vieux pont']], def: 'riviere', help: 'Au gué, on passe sur les pierres avec le grand bâton ; sur le vieux pont, avec la lanterne.', group: 'forme', look: true, sw: passSw},
            {k: 'seats', label: 'Les places dans la barque', type: 'range', min: 2, max: 4, step: 1, def: 2, help: '✓ 3 ou 4 places : plus facile pour les petits · ✗ le voyage est plus court. Un adulte prend deux places dans l’énigme des parents.', group: 'donnees', adv: true},
            {k: 'rame', label: 'Qui sait ramer', type: 'radio', choices: [['un', 'Seulement le premier voyageur'], ['tous', 'Tout le monde']], def: 'un', group: 'regles', adv: true, when: c => c.enigme === 'toi'},
            {k: 'h1', label: 'Les habits : première couleur', type: 'color', def: '', help: 'Le passeur, le père ou le premier couple. Vide : bleu.', group: 'couleurs', adv: true, look: true},
            {k: 'h2', label: 'Les habits : deuxième couleur', type: 'color', def: '', help: 'La mère ou le deuxième couple. Vide : rouge.', group: 'couleurs', adv: true, look: true},
            {k: 'h3', label: 'Les habits : troisième couleur', type: 'color', def: '', help: 'Les enfants ou le troisième couple. Vide : jaune.', group: 'couleurs', adv: true, look: true},
            {k: 'barque', label: 'La couleur de la barque ou du pont', type: 'color', def: '', help: 'Vide : blanc.', group: 'couleurs', adv: true, look: true},
            {k: 'eau', label: 'La couleur de l’eau', type: 'color', def: '', help: 'Vide : bleu pâle.', group: 'couleurs', adv: true, look: true},
            {k: 'water', label: 'Le motif de l’eau', type: 'matter', choices: MOTIFS, def: 'ondes', group: 'fond', look: true, sw: waterSw},
            {k: 'board', label: 'La couleur des rives', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'fond', adv: true, look: true}, {k: 'boardc', label: 'Ma couleur des rives', type: 'color', def: '', group: 'fond', adv: true, look: true, when: c => c.board === 'mien'},
            {k: 'ecrit', label: 'Écrire le nom de chacun', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'noms', label: 'D’autres noms, un par ligne', type: 'area', max: 260, def: '', help: 'Dans l’ordre des voyageurs : le passeur, le loup, la chèvre, le chou ; ou le père, la mère, les deux enfants ; ou les trois couples. Vide : les noms de l’énigme.', group: 'textes', adv: true, when: c => c.enigme !== 'toi'},
            {k: 'passeur', label: 'Le passeur est un ancêtre batelier, s’il y en a un dans ton arbre', type: 'check', def: true, group: 'donnees', adv: true, when: c => c.enigme === 'loup'},
            {k: 'moves', label: 'La traversée', type: 'radio', choices: [['lente', 'Lente'], ['vive', 'Rapide'], ['', 'Directe, sans mouvement']], def: 'lente', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'loup', name: 'Le loup, la chèvre et le chou', hint: 'la plus connue, sept traversées', cfg: {enigme: 'loup', seats: 2, decor: 'riviere', water: 'ondes'}},
            {k: 'parents', name: 'Les parents et leurs deux enfants', hint: 'neuf traversées, au gué', cfg: {enigme: 'fam', seats: 2, decor: 'gue', water: 'lignes'}},
            {k: 'couples', name: 'Les trois couples', hint: 'onze traversées, la plus dure', cfg: {enigme: 'cou', seats: 2, decor: 'riviere', water: 'ondes'}},
            {k: 'pont', name: 'Le vieux pont', hint: 'la bergère, le renard, la poule et le sac de blé', cfg: {enigme: 'toi', voy: EXV, enn: EXD, rame: 'un', seats: 2, decor: 'pont', water: 'ondes'}},
        ],
        rules: c => {
            const M = E('riviere')()?._; if (!M) return li('Tout le monde doit passer sur l’autre rive.'); const w = M.folk(c).map(x => x.n), lo = i => M.low(w[i]), own = c.enigme === 'toi', named = String(c.noms || '').trim(), deck = c.decor === 'gue' || c.decor === 'pont';
            const never = ([a, b]) => ['{a} et {b} ne restent jamais ensemble sans {c}.', {a: w[a], b: lo(b), c: lo(0)}];
            return `${li('Tout le monde doit passer sur l’autre rive.', 'Touche ceux qui traversent, puis « Traverser ».', 'Le bandeau bleu montre la rive d’où l’on part.', c.decor === 'gue' ? 'Quelqu’un doit toujours rapporter le grand bâton.' : c.decor === 'pont' ? 'Quelqu’un doit toujours rapporter la lanterne.' : 'Quelqu’un doit toujours ramener la barque.', [M.FULL[c.decor] || M.FULL.riviere, {n: Number(c.seats) || 2}],
            c.enigme === 'fam' && 'Un adulte prend deux places, un enfant une seule.', M.rower(c) ? ['Sans {who}, personne ne peut traverser.', {who: lo(0)}] : !deck && 'Tout le monde sait ramer.', c.enigme === 'cou' && 'Le même numéro et la même couleur : un couple.', c.enigme === 'cou' && 'Aucune fiancée ne reste sur une rive avec un autre homme si le sien n’est pas là.',
            ...(own ? M.pairs(c).map(never) : c.enigme === 'fam' || c.enigme === 'cou' ? [] : named ? [[1, 2], [2, 3]].map(never) : ['Le loup et la chèvre, ou la chèvre et le chou, ne restent jamais seuls ensemble.']))}
            ${h4('Si ça tourne mal')}${li('Tu défais ce voyage, ou tu recommences. Le voyage raté compte quand même.', 'Ton record est le nombre de traversées en trop.', 'À 999 coups, la partie s’arrête.')}${c.players?.length > 1 ? `${h4('À plusieurs')}${li('Chacun décide d’une traversée, l’un après l’autre. On gagne tous ensemble.')}` : ''}`; },
        panel(s, c, v) { const x = s.who && v.people?.[0]; if (!x) return ''; return `<div class="jt5-inv"><p>🛶 ${esc(x.job ? T('Le passeur, c’est ton ancêtre {name}, {job}.', {name: x.name, job: x.job}) : T('Le passeur, c’est ton ancêtre {name}.', {name: x.name}))}</p></div>`; },
    });
})();
