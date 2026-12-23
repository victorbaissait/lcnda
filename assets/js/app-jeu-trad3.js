/* LCNDA — 🎲 Jeux traditionnels, 3e lot : la toupie, les cubes, la cour. Ici, les fiches (textes, réglages, règles) et l'écran des jeux de cour ;
 * les moteurs et les dessins sont dans app-jeu-trad3-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🌀 Le toton (toton) : haricots, gages ou questions de famille ; le patron en papier à imprimer.
 *  - 🧊 Les cubes aux six images (cubes) : les dessins, tes photos ou des portraits ; les images à coller sur de vrais cubes.
 *  - 🏃 Jeux de cour, vus de haut (cour) : neuf fiches animées, les équipes d'après la liste des invités d'une cousinade (jamais lue en
 *    consultation, jamais gardée dans la partie : seuls les numéros des fiches le sont), la fiche à imprimer.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD3?.[k], D = () => window.LCNDA_JEUX_DESSIN, UI = () => window.LCNDA_UI || {}, A = () => window.LCNDA_APP || {};
    /** la vignette d'un réglage : c'est le moteur qui dessine (rien tant qu'il n'est pas chargé : le cadre la redemande) */
    const petit = (e, k) => (K, g, v, w, h) => E(e)()?.mini(g, K, k, v, w, h);
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const PRINT = '.jt-p{font:12pt/1.45 system-ui,sans-serif;color:#000}.jt-p h1{font-size:19pt;margin:0 0 3mm}.jt-p h2{font-size:14pt;margin:6mm 0 2mm}.jt-p a{color:#000}.jt-p svg,.jt-p img{display:block;max-width:100%}.jt-p li{margin-bottom:1mm}';
    /** dire un texte à voix haute : la voix de l'app (les Trésors) si elle est là, sinon celle du navigateur */
    function speak(text) {
        try { const V = window.LCNDA_EXT?.tresors?.T; if (V?.say) { V.hush?.(); V.say(text, {rate: .85}); return; } const s = window.speechSynthesis; if (!s || !window.SpeechSynthesisUtterance) return; s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = window.LCNDA_I18N?.locale?.() || 'fr-FR'; u.rate = .85; s.speak(u); } catch (_) { /* pas de voix ici */ }
    }
    const hush = () => { try { window.LCNDA_EXT?.tresors?.T?.hush?.(); window.speechSynthesis?.cancel(); } catch (_) { /* rien à couper */ } };

    /* ═════ 🌀 Le toton ═════ */
    Z.register({
        key: 'toton', icon: '🌀', label: '🌀 Le toton', short: 'Le toton', title: 'Le toton', lot: 'jeux-trad3', engine: E('toton'),
        desc: 'Une toupie à quatre faces. Elle tourne, elle s’arrête, elle décide : tu prends tout, rien, la moitié, ou tu mets un haricot dans le pot.',
        rulesHint: '2 à 6 joueurs, 5 minutes, dès 4 ans.', namePh: 'Ex : Le toton de la veillée',
        hist: ['Cette petite toupie servait autrefois aux jeux d’argent. Son nom vient du latin « totum », « tout » : la face qui gagne tout. La règle est traditionnelle, sans auteur.', {fr: 'Toton', en: 'Teetotum'}],
        players: {min: 2, max: 6, def: 4}, ai: true, without: ['hints', 'sign'], marks: false,
        people: c => (c.rule === 'questions' && c.src === 'arbre' ? 80 : 0) || (c.piece === 'portrait' ? c.players?.length || 6 : 0),
        fields: [
            {k: 'rule', label: 'À quoi on joue', type: 'radio', choices: [['haricots', 'Les haricots', '✓ les tout-petits gagnent aussi souvent que les grands · ✗ du hasard pur'], ['gages', 'Les gages', '✓ on rit, on chante, on raconte · ✗ il faut oser devant tout le monde'], ['questions', 'Les questions de famille', '✓ on apprend des choses sur les anciens · ✗ les plus petits auront besoin d’aide']], def: 'haricots', group: 'regles'},
            {k: 'src', label: 'D’où viennent les questions', type: 'radio', choices: [['moi', 'Écrites sur les faces', '✓ tes propres questions · ✗ c’est vous qui jugez la réponse'], ['arbre', 'Tirées de l’arbre', '✓ une question nouvelle à chaque fois, avec sa réponse · ✗ il faut des fiches bien remplies']], def: 'moi', group: 'regles', when: c => c.rule === 'questions'},
            {k: 'gages', label: 'Tes gages, un par ligne (un par face)', type: 'area', rows: 4, max: 600, def: '', ph: 'Raconte une histoire\nChante\nDonne le prénom de ton arrière-grand-père', help: 'Laisse vide pour prendre les gages de l’app.', group: 'textes', when: c => c.rule === 'gages'},
            {k: 'quest', label: 'Tes questions, une par ligne (une par face)', type: 'area', rows: 4, max: 800, def: '', ph: 'Où est né papi ?\nComment s’appelait le chien de mamie ?', help: 'Laisse vide pour prendre les questions de l’app.', group: 'textes', when: c => c.rule === 'questions' && c.src === 'moi'},
            {k: 'top', label: 'La toupie', type: 'matter', choices: [['noir', 'Noire et blanche'], ['couleurs', 'Aux couleurs des joueurs'], ['bleu', 'Bleu pâle'], ['mien', 'À ma couleur']], def: 'noir', group: 'forme', look: true, sw: petit('toton', 'top')},
            {k: 'paint', label: 'La couleur de la toupie', type: 'color', def: '', group: 'couleurs', look: true, when: c => c.top === 'mien'},
            {k: 'faces', label: 'Les faces', type: 'matter', choices: [['signes', 'Un grand signe et son mot'], ['mots', 'En toutes lettres'], ['images', 'Avec des images']], def: 'signes', group: 'forme', look: true, help: 'Les images sont pour ceux qui ne lisent pas encore.', when: c => c.rule === 'haricots', sw: petit('toton', 'faces')},
            {k: 'nf', label: 'Le nombre de faces', type: 'radio', choices: [['4', '4 faces', 'tout, rien, la moitié, mets 1'], ['6', '6 faces', 'en plus : prends 1, tous mettent 1'], ['8', '8 faces', 'en plus : mets 2, prends 2']], def: '4', group: 'forme', adv: true},
            {k: 'ink', label: 'La couleur des lettres', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'words', label: 'Tes mots sur chaque face, un par ligne', type: 'area', rows: 4, max: 300, def: '', ph: 'Tot\nRes\nLa mitat\nBota-n’en un', help: 'Dans cet ordre : tout, rien, la moitié, mets 1, prends 1, tous mettent 1, mets 2, prends 2. En patois, dans la langue de tes grands-parents, comme tu veux.', group: 'textes', adv: true, look: true, when: c => c.rule === 'haricots' && c.faces !== 'images'},
            {k: 'piece', label: 'Devant chaque joueur', type: 'piece', choices: [['portrait', 'Un ancêtre'], ['jeton', 'Sa couleur']], def: 'portrait', group: 'forme', adv: true, look: true, sw: (K, g, v, w, h) => { const x = w / 2, y = h / 2 - 2; K.box(g, x - 27, y - 27, 54, 54, {lw: 3, shadow: 5, fill: K.PLAYERS[1]}); if (v === 'portrait') K.face(g, x, y, 25, 0, {sq: true, bg: K.PLAYERS[1]}); else K.txt(g, 'A', x, y + 1, 30, {c: K.ink(K.PLAYERS[1])}); }},
            {k: 'around', label: 'Le motif autour', type: 'matter', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'beans', label: 'Les haricots de chacun au départ', type: 'range', min: 5, max: 20, step: 1, def: 9, group: 'regles', adv: true, when: c => c.rule === 'haricots'},
            {k: 'pot', label: 'Les haricots mis au pot, par joueur', type: 'range', min: 1, max: 5, step: 1, def: 2, group: 'regles', adv: true},
            {k: 'end', label: 'La partie s’arrête', type: 'select', choices: [['t10', 'Après 10 tours'], ['t20', 'Après 20 tours'], ['tout', 'Quand un seul joueur a encore des haricots']], def: 't10', group: 'regles', adv: true, when: c => c.rule === 'haricots'},
            {k: 'moves', label: 'La toupie tourne', type: 'select', choices: [['long', 'Longtemps'], ['court', 'Un court instant'], ['', 'Pas du tout : le résultat tout de suite']], def: 'long', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'petits', name: 'Pour les tout-petits', hint: 'des images à la place des mots, rien à lire', cfg: {rule: 'haricots', faces: 'images', nf: '4', top: 'couleurs', end: 't10'}},
            {k: 'veillee', name: 'La veillée', hint: 'jusqu’à ce qu’un joueur ait tout', cfg: {rule: 'haricots', faces: 'mots', nf: '4', top: 'noir', end: 'tout', moves: 'long'}},
            {k: 'gages', name: 'Les gages de la cousinade', hint: 'une histoire, une chanson, un prénom', cfg: {rule: 'gages', nf: '8', top: 'couleurs'}},
            {k: 'arbre', name: 'Qui connaît la famille ?', hint: 'des questions sur tes ancêtres, avec les réponses', cfg: {rule: 'questions', src: 'arbre', nf: '6', top: 'bleu'}},
        ],
        rules: c => {
            const n = Number(c.nf) || 4, W = E('toton')()?.words(c) || [], K = E('toton')()?.faces[n] || [], w = k => W[K.indexOf(k)] || '', pot = (Number(c.pot) || 2) * (c.players?.length || 2), jury = ['Les autres jugent. Réussi : tu prends un haricot dans le pot. Raté : tu ne prends rien.'], fin = ['Quand le pot est vide, celui qui a le plus de haricots gagne. On s’arrête aussi après 60 tours.', 'L’ordinateur réussit plus ou moins souvent, selon son niveau.'];
            const SAY = {tout: '{face} : tu prends tout le pot.', rien: '{face} : tu ne prends rien et tu ne mets rien.', moitie: '{face} : tu prends la moitié du pot, et le haricot en trop si le nombre est impair.', mets1: '{face} : tu mets un haricot au pot.', prends1: '{face} : tu prends un haricot dans le pot.', tous1: '{face} : chacun met un haricot au pot.', mets2: '{face} : tu mets deux haricots au pot.', prends2: '{face} : tu prends deux haricots dans le pot.'};
            const papier = `${h4('À table, avec de vrais haricots')}${p('Imprime la toupie à découper, monte-la et joue sans écran : la règle est la même.')}`;
            if (c.rule === 'gages') return `${li(['Il y a {n} haricots dans le pot. Au départ, personne n’en a.', {n: pot}], 'Chacun son tour, on lance la toupie et on fait le gage de la face entourée de bleu.', ...jury)}${h4('Qui gagne ?')}${li(...fin)}${h4('Les gages')}${li(...W)}${papier}`;
            if (c.rule === 'questions') return `${li(['Il y a {n} haricots dans le pot. Au départ, personne n’en a.', {n: pot}], ...(c.src === 'arbre' ? ['La face entourée de bleu donne le sujet, et l’app pose une question sur un de tes ancêtres.', 'Réponds à voix haute, puis touche « Voir la réponse ». Pour une année, vous pouvez accepter dix ans d’écart : décidez-le avant de commencer.'] : ['Chacun son tour, on lance la toupie et on répond à la question de la face entourée de bleu.']), ...jury)}${h4('Qui gagne ?')}${li(...fin)}${c.src === 'arbre' ? '' : h4('Les questions') + li(...W)}${papier}`;
            return `${li(['Chacun a {n} haricots devant lui. Il y en a {total} dans le pot.', {n: c.beans || 9, total: pot}], 'Chacun son tour, on lance la toupie. La face du haut, entourée de bleu, décide.', 'Quand le pot est vide, chacun y remet un haricot.', 'Un joueur qui n’a plus de haricot continue à lancer : il peut se refaire.')}
                ${h4('Ce que disent les faces')}${li(...K.map(k => [SAY[k], {face: T(w(k))}]))}${h4('Qui gagne ?')}${li(c.end === 'tout' ? 'Le dernier joueur qui a encore des haricots. Après 60 tours, c’est celui qui en a le plus.' : ['Après {n} tours, celui qui a le plus de haricots. La partie s’arrête avant si un seul joueur en a encore.', {n: c.end === 't20' ? 20 : 10}], 'Contre l’ordinateur, le niveau ne change rien : c’est le hasard qui décide.')}${papier}`;
        },
        panel: () => `<div class="jt-acts"><button type="button" class="button small secondary" data-jt3="patron">🖨 ${esc(T('Imprimer la toupie à découper…'))}</button></div>`,
        onPanel: (root, o) => root.querySelector('[data-jt3="patron"]')?.addEventListener('click', () => patron(o.c), {signal: o.signal}),
    });
    /** la toupie en papier : son patron à la bonne taille, comment la monter, et la règle si on veut */
    function patron(c) {
        const M = E('toton')(), K = D(); if (!M || !UI().openPrintDialog) return;
        const img = i => K.off(160, 160, g => M.icon(g, K, M.faces[M.nf(c)][i], 160, 160), 3).toDataURL('image/png');
        UI().openPrintDialog({title: T('La toupie à découper'), icon: '🌀', key: 'jeu-toton-patron', photos: false, options: [{key: 'regle', label: T('Avec la règle du jeu'), checked: true}],
            html: ch => { const r = M.patron(c, {width: (ch.pageMm?.[0] || 210) - 25, img, T, esc}); return `<style>${PRINT}.jt-p svg{margin:0 auto 4mm}</style><div class="jt-p"><h1>🌀 ${esc(T('La toupie à découper'))}</h1>${r.svg}<h2>${esc(T('Pour la monter'))}</h2><ol>${['Colle la feuille sur un carton fin, puis découpe le long des traits pleins.', 'Marque les plis sur les pointillés, avec une règle.', 'Colle la grande languette du côté : les faces font une boîte.', 'Rassemble les pointes du bas et colle leurs petites languettes. Ferme le couvercle.', 'Passe une pique en bois de 9 cm par le trou du couvercle, jusqu’à la pointe : elle dépasse d’un demi-centimètre en bas.', 'Un point de colle en haut, un autre en bas. Laisse sécher, puis lance.'].map(x => `<li>${esc(T(x))}</li>`).join('')}</ol>${ch.regle ? `<h2>${esc(T('Les règles'))}</h2>${Z.rulesHtml(Z.DEFS.get('toton'), c)}` : ''}</div>`; }});
    }

    /* ═════ 🧊 Les cubes aux six images ═════ */
    const six = f => [1, 2, 3, 4, 5, 6].flatMap(f);
    const said = new Set(); let cubeWho = []; // ce qui a déjà été dit à voix haute ; les ancêtres de la partie affichée
    Z.register({
        key: 'cubes', icon: '🧊', label: '🧊 Les cubes aux six images', short: 'Les cubes aux six images', title: 'Les cubes aux six images', lot: 'jeux-trad3', engine: E('cubes'),
        desc: 'Des cubes avec un bout d’image sur chaque face. Tourne-les pour finir une des six images : la ferme, le train, le coq, le bateau, le ballon, l’aïeul.',
        rulesHint: 'seul ou avec un adulte, 3 minutes, dès 3 ans.', namePh: 'Ex : Les cubes de Lou',
        hist: ['On trouvait ces coffrets de cubes dans les chambres d’enfants du 19e siècle. Le principe est à tout le monde ; les six images de l’app sont à nous.', {fr: 'Puzzle', en: 'Jigsaw_puzzle'}],
        players: {min: 1, max: 2, def: 1}, without: ['sign'], marks: false, people: c => (c.src === 'portraits' ? 6 : c.box === 'longue' ? 5 : 1),
        check: c => (c.src === 'photos' && !six(i => (c[`m${i}`] ? [i] : [])).length ? 'Choisis au moins une photo, ou prends les six dessins.' : ''),
        fields: [
            {k: 'src', label: 'Les images', type: 'radio', choices: [['dessins', 'Les six dessins', 'la ferme, le train, le coq, le bateau, le ballon, l’aïeul'], ['photos', 'Mes photos ou mes dessins', '✓ la famille sur les cubes · ✗ six photos demandent un petit choix de cadrage'], ['portraits', 'Six portraits d’ancêtres', '✓ rien à choisir · ✗ sans photo, on voit ses initiales']], def: 'dessins', group: 'donnees', help: 'Moins de six photos ou de six ancêtres ? Les dessins de l’app complètent.'},
            ...six(i => [{k: `m${i}`, label: ['L’image 1', 'L’image 2', 'L’image 3', 'L’image 4', 'L’image 5', 'L’image 6'][i - 1], type: 'media', def: null, group: 'donnees', when: c => c.src === 'photos'},
                {k: `f${i}`, label: 'La partie à garder', type: 'select', choices: [['centre', 'Le milieu'], ['haut', 'Le haut'], ['bas', 'Le bas'], ['gauche', 'La gauche'], ['droite', 'La droite'], ['tout', 'Toute la photo']], def: 'centre', group: 'donnees', look: true, when: c => c.src === 'photos' && !!c[`m${i}`]}]),
            {k: 'goal', label: 'L’image à faire', type: 'matter', sw: petit('cubes', 'goal'), choices: [['0', 'La ferme'], ['1', 'Le train à vapeur'], ['2', 'Le coq'], ['3', 'Le bateau'], ['4', 'Le ballon'], ['5', 'L’aïeul'], ['x', 'Une surprise']], def: '0', group: 'donnees', when: c => c.src === 'dessins'},
            {k: 'goal2', label: 'L’image à faire', type: 'select', choices: [['0', 'L’image 1'], ['1', 'L’image 2'], ['2', 'L’image 3'], ['3', 'L’image 4'], ['4', 'L’image 5'], ['5', 'L’image 6'], ['x', 'Une surprise']], def: '0', group: 'donnees', when: c => c.src !== 'dessins'},
            {k: 'n', label: 'Les cubes', type: 'matter', choices: [['6', '6, dès 3 ans'], ['12', '12, dès 4 ans'], ['20', '20, dès 6 ans'], ['30', '30, pour les plus patients']], def: '12', group: 'forme', sw: petit('cubes', 'n')},
            {k: 'model', label: 'Montrer le modèle', type: 'check', def: true, group: 'regles', look: true},
            {k: 'box', label: 'La boîte', type: 'matter', choices: [['carree', 'Carrée'], ['longue', 'Longue']], def: 'carree', group: 'forme', adv: true, help: 'Carrée, l’image est comme une photo. Longue, elle est comme une frise.', sw: petit('cubes', 'box')},
            {k: 'board', label: 'Le bandeau du nom', type: 'select', choices: [['noir', 'Noir'], ['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['mien', 'À ma couleur']], def: 'noir', group: 'couleurs', adv: true, look: true, when: c => c.name},
            {k: 'boardc', label: 'La couleur du bandeau', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.name && c.board === 'mien'},
            {k: 'name', label: 'Écrire le nom de l’image', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'voice', label: '🔊 Dire le nom à voix haute', type: 'check', def: false, group: 'textes', adv: true, look: true},
            {k: 'around', label: 'Le motif autour', type: 'matter', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'moves', label: 'Quand on touche un cube', type: 'select', choices: [['1', 'Il se retourne'], ['', 'Il change d’un coup']], def: '1', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'premier', name: 'Mon premier puzzle', hint: '6 gros cubes, avec le modèle', cfg: {src: 'dessins', goal: '2', n: '6', box: 'carree', model: true}},
            {k: 'album', name: 'L’album de famille', hint: 'six portraits d’ancêtres, 12 cubes', cfg: {src: 'portraits', n: '12', box: 'carree'}},
            {k: 'frise', name: 'La frise du train', hint: 'la boîte longue, avec tous les wagons', cfg: {src: 'dessins', goal: '1', n: '12', box: 'longue'}},
            {k: 'patient', name: 'Pour les plus patients', hint: '30 cubes, sans modèle, une surprise', cfg: {src: 'dessins', goal: 'x', n: '30', box: 'carree', model: false}},
        ],
        rules: c => `${li('Chaque cube a un bout de six images, un par face.', 'Touche un cube : il montre sa face suivante. Au bout de six touchers, il est revenu au début.', 'Quand tous les cubes montrent la même image, elle est finie.', c.model === false ? 'Il n’y a pas de modèle : regarde bien les bords, ils se suivent d’un cube à l’autre.' : 'Regarde le modèle pour savoir ce que tu cherches.', '« 💡 Un cube juste » met un cube dans le bon sens. « ↻ Mélanger » recommence.', (c.players?.length || 1) > 1 && 'À deux, chacun tourne un cube à son tour, et on gagne ensemble.')}
            ${h4('Avec de vrais cubes')}${p('Imprime les six images, découpe-les en carrés et colle un carré de chaque image sur chaque cube de bois : une image par face.')}`,
        panel: (s, c, v) => { cubeWho = v?.people || []; return `<div class="jt-acts">${c.voice ? `<button type="button" class="button small secondary" data-jt3="dire">🔊 ${esc(T('Dire le nom de l’image'))}</button>` : ''}<button type="button" class="button small secondary" data-jt3="coller">🖨 ${esc(T('Imprimer les images pour de vrais cubes…'))}</button></div>`; },
        onPanel(root, o) {
            const {s, c} = o, name = T(s.names[s.goal]), once = (k, t) => { const id = `${c.seed}:${k}`; if (!c.voice || said.has(id)) return; said.add(id); speak(t); };
            if (s.over) once('fin', T('Bravo ! {what}.', {what: name})); else if (!s.n) once('debut', name);
            root.querySelector('[data-jt3="dire"]')?.addEventListener('click', () => speak(name), {signal: o.signal}); root.querySelector('[data-jt3="coller"]')?.addEventListener('click', () => coller(c, s, cubeWho), {signal: o.signal});
        },
    });
    /** les six images découpées en carrés, à la taille de vrais cubes de bois ; who : les ancêtres de la partie, avec leurs photos déjà chargées */
    async function coller(c, s, who) {
        const M = E('cubes')(), K = D(); if (!M || !UI().openPrintDialog) return;
        const load = src => new Promise(done => { if (!src) return done(null); const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = src; }), [nx, ny] = M.grid(c), media = {}, kept = new Map();
        if (c.src === 'photos') for (const i of [1, 2, 3, 4, 5, 6]) media[`m${i}`] = await load(c[`m${i}`]?.src);
        const pic = k => { if (!kept.has(k)) { const w = 600 * nx / ny, q = Math.min(3, 3600 / w); kept.set(k, K.off(w, 600, g => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 600); M.picture(g, K, c, k, w, who, media); }, q).toDataURL(...(media[`m${k + 1}`] ? ['image/jpeg', .9] : ['image/png']))); } return kept.get(k); };
        UI().openPrintDialog({title: T('Les images à coller sur de vrais cubes'), icon: '🧊', key: 'jeu-cubes-images', photos: false, options: [{key: 'cote', type: 'number', label: T('Le côté d’un cube'), value: 40, unit: 'mm', min: 20, max: 60, step: 1}, {key: 'quoi', type: 'radio', label: T('Quelles images'), value: 'six', choices: [{value: 'six', label: T('Les six images')}, {value: 'une', label: T('Seulement l’image à faire')}]}],
            html: ch => {
                const a = Math.max(20, Math.min(60, Number(ch.cote) || 40)), W = (ch.pageMm?.[0] || 210) - 25, H = (ch.pageMm?.[1] || 297) - 42, cols = Math.max(1, Math.floor(W / a)), rows = Math.max(1, Math.floor(H / a));
                const block = (k, x0, y0) => { const w = Math.min(cols, nx - x0), h = Math.min(rows, ny - y0), l = []; for (let i = 0; i <= w; i++) l.push(`M${i * a} 0V${h * a}`); for (let i = 0; i <= h; i++) l.push(`M0 ${i * a}H${w * a}`); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.3 -.3 ${w * a + .6} ${h * a + .6}" width="${w * a + .6}mm" height="${h * a + .6}mm"><image href="${pic(k)}" x="${-x0 * a}" y="${-y0 * a}" width="${nx * a}" height="${ny * a}" preserveAspectRatio="none"/><path d="${l.join('')}" fill="none" stroke="#080808" stroke-width=".5"/></svg>`; };
                const image = k => { const out = []; for (let y = 0; y < ny; y += rows) for (let x = 0; x < nx; x += cols) out.push(`<div class="b">${x + y ? '' : `<h2>${esc(T(s.names[k]))}</h2>`}${block(k, x, y)}</div>`); return out.join(''); };
                return `<style>${PRINT}.jt-p .b{break-inside:avoid;margin:0 0 6mm}.jt-p h2{margin:0 0 2mm}</style><div class="jt-p"><h1>🧊 ${esc(T('Les images à coller sur de vrais cubes'))}</h1><ol>${['Il te faut {n} cubes de bois de {size} mm de côté.', 'Découpe les carrés le long des traits.', 'Sur chaque cube, colle un carré de chaque image, une image par face.', 'Passe un peu de colle à bois, allongée d’eau, par-dessus : les images tiendront plus longtemps.'].map(x => `<li>${esc(T(x, {n: nx * ny, size: a}))}</li>`).join('')}</ol>${(ch.quoi === 'une' ? [s.goal] : [0, 1, 2, 3, 4, 5]).map(image).join('')}</div>`;
            }});
    }

    /* ═════ 🏃 Jeux de cour, vus de haut ═════
     * Le cadre donne l'écran de réglage ; la page de la fiche est à elle : l'image animée, les étapes, les équipes, l'impression.
     * Les invités sont lus dans la cousinade choisie, sur cet ordinateur seulement ; la partie ne garde que des numéros de fiche. */
    const COUR = {
        ber: {name: 'Le béret', short: 'Deux équipes face à face, chacun a un numéro. Au numéro appelé, les deux coureurs foncent sur le béret : un point pour qui le rapporte sans être touché.',
            steps: ['Les deux équipes se font face, chacune derrière sa ligne. Dans chaque équipe, chacun a un numéro. Le béret est au milieu.', 'Le meneur crie un numéro. Les deux joueurs qui portent ce numéro courent vers le béret.', 'Ils tournent autour du béret, font semblant de le prendre, puis l’un des deux l’attrape.', 'S’il le rapporte derrière sa ligne, son équipe marque un point. Si l’autre le touche avant, le point est pour l’équipe adverse.'],
            more: ['Les numéros vont en sens inverse : le 1 d’une équipe est en face du dernier de l’autre.', 'On ne touche son adversaire que lorsqu’il a le béret en main.', 'Le meneur peut crier deux numéros à la fois : quatre joueurs courent.', 'La première équipe à dix points a gagné.'],
            kit: 'Un béret, un foulard ou un torchon.', time: '10 minutes, ou dix points.', wiki: {fr: 'Jeu du béret'}},
        pri: {name: 'La balle aux prisonniers', short: 'Deux camps. Un joueur touché par la balle file dans la prison, derrière l’adversaire. Il en sort s’il touche quelqu’un à son tour.',
            steps: ['Deux camps, et une prison derrière chacun. On tire au sort l’équipe qui a le ballon.', 'On lance le ballon sur un joueur d’en face. S’il est touché, il file dans la prison, derrière l’équipe adverse.', 'S’il attrape le ballon au vol, il n’est pas prisonnier, et c’est à lui de lancer.', 'Un prisonnier peut recevoir le ballon de son équipe. S’il touche un adversaire, il est libre, et l’autre va en prison.'],
            more: ['On reste dans son camp, et on ne court pas avec le ballon.', 'Un ballon qui a rebondi par terre ne fait pas de prisonnier.', 'On vise plus bas que les épaules.', 'L’équipe qui n’a plus personne dans son camp a perdu.'],
            kit: 'Un ballon léger, en mousse si possible, et de quoi tracer les lignes.', time: '10 à 15 minutes.', wiki: {fr: 'Balle aux prisonniers', en: 'Prisonball'}},
        epe: {name: 'L’épervier', short: 'L’épervier est au milieu. À son cri, tous traversent. Ceux qu’il touche lui donnent la main et l’aident à attraper les autres.',
            steps: ['L’épervier se met au milieu. Tous les autres sont derrière une ligne, du même côté.', 'Au cri « Épervier, sortez ! », tous courent jusqu’à l’autre ligne. L’épervier essaie d’en toucher.', 'Ceux qu’il a touchés lui donnent la main : ils forment une chaîne.', 'On traverse dans l’autre sens. Seuls les deux bouts de la chaîne peuvent toucher. Le dernier joueur libre a gagné.'],
            more: ['Derrière les lignes, on ne risque rien.', 'Si la chaîne se casse, elle ne prend plus personne tant qu’elle n’est pas reformée.', 'Un joueur qui sort du terrain est pris.', 'Le dernier joueur libre devient l’épervier de la partie suivante.'],
            kit: 'De quoi tracer deux lignes : une corde, de la craie, un bâton.', time: '5 à 10 minutes.', wiki: {fr: "L'Épervier (jeu)", en: 'British bulldog (game)'}},
        gen: {name: 'Gendarmes et voleurs', short: 'Les gendarmes ramènent les voleurs dans la prison. Un voleur libre qui touche la prison délivre tout le monde.',
            steps: ['Un tiers de gendarmes, deux tiers de voleurs. Les gendarmes ferment les yeux et comptent jusqu’à trente pendant que les voleurs se sauvent.', 'Un gendarme qui touche un voleur le ramène en prison.', 'Un voleur libre qui touche la prison sans se faire prendre délivre tous les prisonniers.', 'Quand tous les voleurs sont en prison, les gendarmes ont gagné. On échange les rôles.'],
            more: ['La prison est un rond tracé au sol, ou un arbre que les prisonniers touchent de la main.', 'Avant de commencer, décidez jusqu’où on a le droit d’aller.', 'Un seul gendarme à la fois garde la prison.', 'On peut s’arrêter au bout de dix minutes : s’il reste un voleur libre, les voleurs ont gagné.'],
            kit: 'Une corde ou une craie pour marquer la prison.', time: '10 à 20 minutes.', wiki: null},
        coi: {name: 'Les quatre coins', short: 'Quatre joueurs aux coins, un au milieu. Les coins échangent leurs places en courant ; celui du milieu essaie d’en voler une.',
            steps: ['Un joueur à chaque coin, et un de plus au milieu.', 'Deux joueurs se font signe et échangent leurs places en courant.', 'Celui du milieu en profite : il court vers un coin vide.', 'Celui qui n’a plus de coin va au milieu, et on recommence.'],
            more: ['Un coin, c’est un arbre, un plot ou un seau : il faut le toucher.', 'Un seul joueur par coin : le premier arrivé le garde.', 'Plusieurs échanges peuvent se faire en même temps.', 'À partir de huit joueurs, on fait plusieurs groupes. S’il reste quelqu’un, on ajoute un coin.'],
            kit: 'Quatre arbres, quatre plots ou quatre seaux par groupe.', time: '5 à 10 minutes.', wiki: null},
        que: {name: 'La queue du renard', short: 'Chacun a un foulard coincé dans le dos. On vole celui des autres sans perdre le sien. Le dernier qui a sa queue gagne.',
            steps: ['Chacun coince un foulard dans son dos, comme une queue de renard, et le laisse bien dépasser.', 'Au signal, on court pour attraper la queue des autres sans perdre la sienne.', 'Qui n’a plus de queue sort du terrain. Le dernier qui a la sienne a gagné.'],
            more: ['Le foulard doit partir tout seul quand on tire : on ne fait pas de nœud.', 'Interdit de tenir sa queue avec la main, de s’asseoir dessus ou de s’adosser à un mur.', 'On ne pousse pas et on ne retient personne.'],
            kit: 'Un foulard par joueur.', time: '5 minutes par manche.', wiki: null},
        dix: {name: 'La passe à dix', short: 'Dix passes de suite sans que l’autre équipe touche la balle : un point. Interdit de courir avec la balle.',
            steps: ['Deux équipes mélangées sur le terrain. On tire au sort celle qui a le ballon.', 'Les joueurs d’une même équipe se font des passes et les comptent à voix haute. Interdit de courir avec le ballon.', 'L’autre équipe essaie d’attraper le ballon. Si elle y arrive, c’est à elle de faire des passes, et on repart de zéro.', 'Dix passes de suite : un point. Le ballon va alors à l’autre équipe.'],
            more: ['Un ballon qui tombe ou qui sort du terrain est pour l’autre équipe.', 'On ne rend pas le ballon à celui qui vient de le donner.', 'On prend le ballon, jamais le joueur.', 'Avec les petits, cinq passes suffisent.'],
            kit: 'Un ballon, et des foulards pour reconnaître les équipes.', time: '10 minutes.', wiki: null},
        pou: {name: 'Poules, renards, vipères', short: 'Trois équipes : les poules prennent les vipères, les vipères prennent les renards, les renards prennent les poules.',
            steps: ['Trois équipes, trois camps. Les poules prennent les vipères, les vipères prennent les renards, les renards prennent les poules.', 'Quand on touche sa proie, elle est prisonnière : on la ramène dans son camp.', 'Les prisonniers tendent le bras vers leur camp. Un des leurs qui les touche les délivre.', 'La première équipe qui a pris toutes ses proies a gagné.'],
            more: ['Dans son camp, on ne risque rien, mais on n’y reste pas plus de dix secondes.', 'Les prisonniers se donnent la main et forment une file : il suffit d’en toucher un pour délivrer toute la file.', 'Chaque équipe chasse et se sauve à la fois : il faut regarder des deux côtés.'],
            kit: 'Des foulards de trois couleurs, et de quoi tracer trois camps.', time: '15 à 20 minutes.', wiki: {fr: 'Poule renard vipère'}},
        cha: {name: 'La chandelle', short: 'Tous assis en rond. Un joueur tourne derrière et pose le mouchoir dans un dos : l’autre le poursuit jusqu’à la place vide.',
            steps: ['Tous s’assoient en rond, sans se retourner. Un joueur marche derrière eux, un mouchoir à la main.', 'Il pose le mouchoir derrière quelqu’un, sans rien dire, et continue à marcher.', 'Dès que l’autre s’en aperçoit, il prend le mouchoir et court après lui, tout autour du rond.', 'S’il s’assoit à la place vide sans être touché, il est sauvé : c’est à l’autre de tourner. S’il est touché, il recommence.'],
            more: ['On peut passer la main dans son dos pour vérifier, mais sans se retourner.', 'Si le joueur fait un tour complet avant que l’autre s’en aperçoive, l’autre va au milieu du rond : il est « à la chandelle ».', 'Il y reste jusqu’à ce que quelqu’un prenne sa place.'],
            kit: 'Un mouchoir.', time: '5 à 10 minutes.', wiki: {fr: 'Jeu du mouchoir', en: 'Duck, duck, goose'}},
    };
    const steps = l => `<ol>${l.map(x => `<li>${esc(T(x))}</li>`).join('')}</ol>`, jeu = c => COUR[c.game] || COUR.ber;
    const FICHE = {
        key: 'cour', icon: '🏃', label: '🏃 Jeux de cour, vus de haut', short: 'Jeux de cour', title: 'Jeux de cour, vus de haut', lot: 'jeux-trad3', engine: E('cour'), fieldsTitle: 'La fiche', eyebrow: 'JEUX DE PLEIN AIR',
        desc: 'Neuf jeux de plein air pour la cousinade, avec le terrain dessiné : qui se place où, et qui court vers où. Appuie sur ▶ pour voir le mouvement.',
        rulesHint: '6 à 30 personnes, 10 minutes, de 5 à 80 ans.', namePh: 'Ex : Les jeux de la cousinade',
        hist: ['Ces jeux viennent des cours d’école et des patronages. Les règles sont traditionnelles, sans auteur : elles changent un peu d’un village à l’autre.', {fr: 'Récréation', en: 'Recess (break)'}],
        players: {min: 1, max: 1, def: 1}, without: ['undo', 'pts', 'moves', 'snd'], marks: false,
        fields: [
            {k: 'game', label: 'Le jeu', type: 'matter', choices: Object.entries(COUR).map(([k, x]) => [k, x.name]), def: 'ber', group: 'regles', sw: petit('cour', 'game')},
            {k: 'n', label: 'Joueurs', type: 'range', min: 6, max: 30, step: 1, def: 14, group: 'regles', help: 'Avec une liste de noms, ce nombre suit la liste.'},
            {k: 'c1', label: 'La couleur de l’équipe 1', type: 'color', def: '#d93636', group: 'couleurs'},
            {k: 'c2', label: 'La couleur de l’équipe 2', type: 'color', def: '#f2c230', group: 'couleurs'},
            {k: 'c3', label: 'La couleur de l’équipe 3', type: 'color', def: '#198754', group: 'couleurs', when: c => c.game === 'pou' || (c.game === 'coi' && c.n > 12)},
            {k: 'shape', label: 'La forme du terrain', type: 'matter', choices: [['long', 'Long'], ['carre', 'Carré'], ['rond', 'Rond']], def: 'long', group: 'forme', adv: true, sw: petit('cour', 'shape')},
            {k: 'board', label: 'Le terrain', type: 'matter', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', adv: true, sw: petit('cour', 'board')},
            {k: 'boardc', label: 'La couleur du terrain', type: 'color', def: '', group: 'couleurs', adv: true, when: c => c.board === 'mien'},
            {k: 'c0', label: 'La couleur du meneur ou de l’arbitre', type: 'color', def: '', group: 'couleurs', adv: true, when: c => ['ber', 'pri', 'dix'].includes(c.game)},
            {k: 'c4', label: 'La couleur des queues de renard', type: 'color', def: '#f2c230', group: 'couleurs', adv: true, when: c => c.game === 'que'},
            {k: 'fill', label: 'Le motif des camps et des prisons', type: 'matter', choices: [['hachures', 'Hachures'], ['points', 'Points'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['uni', 'Bleu pâle']], def: 'hachures', group: 'forme', adv: true, when: c => ['ber', 'pri', 'epe', 'gen', 'pou'].includes(c.game), sw: petit('cour', 'fill')},
            {k: 'around', label: 'Le motif autour du terrain', type: 'matter', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true},
            {k: 'pion', label: 'Les pions', type: 'matter', choices: [['plein', 'De la couleur de l’équipe'], ['anneau', 'Un anneau de sa couleur']], def: 'plein', group: 'forme', adv: true, sw: petit('cour', 'pion')},
            {k: 'mark', label: 'Sur les pions', type: 'matter', choices: [['nom', 'Les initiales'], ['num', 'Un numéro'], ['rien', 'Rien']], def: 'nom', group: 'textes', adv: true, help: 'Les initiales : quand on a mis des noms. Le numéro est celui de la liste des équipes. Au béret, chacun garde le numéro qu’il porte.', sw: petit('cour', 'mark')},
            {k: 'text', label: 'La règle', type: 'radio', choices: [['courte', 'Courte', 'les étapes, et c’est tout'], ['complete', 'Complète', 'avec les petites règles en plus']], def: 'courte', group: 'textes', adv: true},
            {k: 'kit', label: 'Dire le matériel', type: 'check', def: true, group: 'textes', adv: true},
            {k: 'time', label: 'Dire la durée', type: 'check', def: true, group: 'textes', adv: true},
            {k: 'who', label: 'Les noms', type: 'radio', choices: [['non', 'Sans noms'], ['invites', 'Les invités d’une cousinade', '✓ les équipes se font toutes seules · ✗ il faut une cousinade préparée dans l’app'], ['noms', 'Je tape les noms', '✓ pour n’importe quelle journée · ✗ un nom à écrire par personne']], def: 'non', group: 'donnees', adv: true},
            {k: 'how', label: 'Les équipes se font', type: 'select', choices: [['egal', 'Équilibrées : petits et grands mêlés'], ['branche', 'Par branche de la famille'], ['age', 'Par âge : les jeunes ensemble'], ['hasard', 'Au hasard']], def: 'egal', group: 'donnees', adv: true},
            {k: 'a0', label: 'À partir de quel âge', type: 'range', min: 0, max: 30, step: 1, def: 5, unit: 'ans', group: 'donnees', adv: true, help: 'Les plus jeunes et les plus âgés regardent. Sans date de naissance, on joue.'},
            {k: 'a1', label: 'Jusqu’à quel âge', type: 'range', min: 30, max: 110, step: 1, def: 80, unit: 'ans', group: 'donnees', adv: true},
            {k: 'play', label: 'Le mouvement', type: 'radio', choices: [['fois', 'Joué une fois'], ['boucle', 'En boucle'], ['etape', 'Étape par étape', 'il s’arrête après chaque étape']], def: 'fois', group: 'mouvement', adv: true},
        ],
        ready: [
            {k: 'ecole', name: 'La cour de l’école', hint: 'la balle aux prisonniers, à 16', cfg: {game: 'pri', n: 16, shape: 'long', around: 'quadrille'}},
            {k: 'branches', name: 'Branche contre branche', hint: 'la passe à dix, avec les invités de la cousinade', cfg: {game: 'dix', n: 20, who: 'invites', how: 'branche', mark: 'nom'}},
            {k: 'plage', name: 'Les vacances', hint: 'le béret, à 12, sur un grand terrain', cfg: {game: 'ber', n: 12, shape: 'long', around: 'points'}},
            {k: 'petits', name: 'Avec les plus petits', hint: 'la chandelle, étape par étape', cfg: {game: 'cha', n: 10, shape: 'carre', play: 'etape'}},
        ],
        rules: c => { const G = jeu(c), H = window.LCNDA_JEUX_PLATEAU4?.hist; return `<p><b>${esc(T(G.name))}</b></p>${p(G.short)}${h4('Étape par étape')}${steps(G.steps)}${c.text === 'complete' ? h4('Les petites règles en plus') + li(...G.more) : ''}${c.kit === false ? '' : h4('Le matériel') + p(G.kit)}${c.time === false ? '' : h4('La durée') + p(G.time)}${G.wiki && H ? H(esc(T(G.name)), G.wiki) : ''}`; },
    };
    const carte = Z.register(FICHE);
    if (carte) window.LCNDA_JEUX_FAMILLE.register({...carte,
        bindFields(form, c, save, k) { carte.bindFields(form, c, save, k); const f = form.querySelector('[data-jf-players]')?.closest('fieldset'), b = form.querySelector('[type=submit]'); if (f) f.hidden = true; if (b) b.textContent = `▶ ${T('Voir la fiche')}`; },
        async start(c, src, old) { Z.cleanFields(FICHE, c); if (!await Z.need(FICHE)) return {error: T('Ce jeu n’a pas pu se charger. Réessaie dans un instant.')}; return {team: old?.team || null, finished: false, status: T('Fiche à montrer'), cfg: c}; },
        mount(host, g, api) { if (E('cour')()) return cour(host, g, api); host.innerHTML = UI().spinner ? UI().spinner(T('On prépare le jeu…')) : p('On prépare le jeu…'); Z.need(FICHE).then(ok => { if (api.signal?.aborted || !host.isConnected) return; if (ok) cour(host, g, api); else host.innerHTML = p('Ce jeu n’a pas pu se charger. Réessaie dans un instant.'); }); },
    });
    /** l'âge d'après une date de naissance écrite comme on veut (l'année suffit) */
    const ageOf = b => { const y = /(1[89]|20)\d\d/.exec(String(b ?? '')), a = y ? new Date().getFullYear() - Number(y[0]) : NaN; return a >= 0 && a < 120 ? a : null; };
    /** la liste tapée : un nom par ligne ; après des virgules, l'âge et la branche */
    const typed = t => { const seen = new Map(); return String(t || '').split('\n').map(x => x.split(',').map(y => y.trim())).filter(x => x[0]).slice(0, 200).map(([name, ...r]) => { const a = r.find(x => /^\d{1,3}\b/.test(x)), n = (seen.get(name) || 0) + 1; seen.set(name, n); return {id: `${name}#${n}`, name: name.slice(0, 60), age: a ? Math.min(119, parseInt(a, 10)) : null, branch: r.find(x => x && x !== a) || null}; }); };
    /** qui joue, qui attend son tour, qui regarde ; les groupes du jeu remplis */
    function repartir(c, tm, all, M) {
        const R = window.LCNDA_JEUX_LOGIQUE, out = new Set(tm.out || []), here = all.filter(x => !out.has(x.id)), fits = x => x.age == null || (x.age >= c.a0 && x.age <= c.a1), ok = R.shuffle(here.filter(fits), R.rng(`${tm.seed}:qui`)), play = ok.slice(0, 30), groups = M.groups({...c, n: play.length});
        const T0 = M.teams(play, groups, c.how, R.rng(`${tm.seed}:${c.game}`)); for (const [id, j] of Object.entries(tm.put || {})) { const from = T0.findIndex(l => l.some(x => String(x.id) === id)); if (from < 0 || !T0[j] || from === j) continue; const i = T0[from].findIndex(x => String(x.id) === id); T0[j].push(...T0[from].splice(i, 1)); }
        return {groups, teams: T0, n: play.length, wait: ok.slice(30), watch: here.filter(x => !fits(x)), gone: all.filter(x => out.has(x.id))};
    }

    /** ce qui s'écrit sur un pion : « Rose Mazaud » → RM, « Rose » → Ro ; dans l'ordre des équipes */
    const court = x => { const w = String(x.name).split(/[\s-]+/).filter(Boolean), a = [...(w[0] || '?')]; return w.length > 1 ? (a[0] + [...w[w.length - 1]][0]).toLocaleUpperCase('fr-FR') : a[0].toLocaleUpperCase('fr-FR') + (a[1] || ''); }, marks = r => (r ? r.teams.map(l => l.map(court)) : null);
    /** la page de la fiche */
    function cour(host, g, api) {
        const c = g.cfg, M = E('cour')(), sig = {signal: api.signal}; Z.cleanFields(FICHE, c); if (kiosk() && c.who === 'invites') c.who = 'non';
        const tm = g.team && typeof g.team === 'object' ? g.team : (g.team = {}); tm.seed = String(tm.seed || c.seed); tm.out = Array.isArray(tm.out) ? tm.out : []; tm.put = tm.put && typeof tm.put === 'object' ? tm.put : {};
        const paint = Z.painter(FICHE), st = {step: 0, still: true}; let t = 0, on = false, raf = 0, last = 0, timer = 0, all = [], fetes = [], msg = '', res = null, dead = false, tall = false;
        const calm = () => !!window.LCNDA_JEUX_PLATEAU?.calm?.(), many = () => M.steps(c.game).length, rate = () => [.55, .75, 1, 1.35, 1.8][(c.speed || 3) - 1] || 1, q = s => host.querySelector(s);
        host.innerHTML = `<div class="jt-wrap jt3-cour"><div class="jt3-top"><label>${esc(T('Le jeu'))}<select data-jt3="game">${Object.entries(COUR).map(([k, x]) => `<option value="${k}">${esc(T(x.name))}</option>`).join('')}</select></label><button type="button" class="button small secondary" data-jt3="print">🖨 ${esc(T('Imprimer la fiche…'))}</button></div>
            <div class="jt-cols"><div class="jt-main"><p class="jt3-short" data-jt3="short"></p><p class="jt-status jt3-say" role="status"><b data-jt3="num"></b> <span data-jt3="txt"></span></p>
              <div class="jt-scroll"><div class="jt-board" data-jt3="board"><canvas role="img" data-jt3="cv"></canvas></div></div>
              <div class="jt-btns jt3-btns"><button type="button" class="button" data-jt3="play"></button><button type="button" class="button small secondary" data-jt3="prev" title="${esc(T('L’étape d’avant'))}" aria-label="${esc(T('L’étape d’avant'))}">◀</button><button type="button" class="button small secondary" data-jt3="next" title="${esc(T('L’étape suivante'))}" aria-label="${esc(T('L’étape suivante'))}">▶</button></div>
              <ol class="jt3-steps" data-jt3="steps"></ol></div>
            <aside class="jt-side"><section class="jt-box jt3-teams"><h4>👥 ${esc(T('Les équipes'))}</h4><div data-jt3="teams"></div></section><section class="jt-box" data-jt3="infos"></section>
              <details class="jt-box"><summary>📖 ${esc(T('La règle'))}</summary><div class="jt-rule" data-jt3="rule"></div></details><details class="jt-box" data-jt3="opts"><summary>⚙️ ${esc(T('Les réglages de la fiche'))}</summary><div data-jt3="form"></div></details></aside></div></div>`;

        /* ── l'image ── */
        const cfg = () => ({...c, _tall: tall}), board = q('[data-jt3="board"]'), cv = q('[data-jt3="cv"]');
        const draw = () => { if (dead || !cv.isConnected) return; try { paint(cv, {s: st, c: cfg(), css: board.clientWidth || 600, v: {t, who: res && res.n > 5 ? marks(res) : null}}); } catch (e) { console.error(e); } };
        const fit = () => { const n = (host.clientWidth || 900) < 640; if (n !== tall || !board.style.getPropertyValue('--jt-w')) { tall = n; const [W, H] = M.size(cfg()); board.style.setProperty('--jt-w', W); board.style.setProperty('--jt-h', H); } draw(); }, ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
        const words = () => { const G = jeu(c); q('[data-jt3="num"]').textContent = T('Étape {n} sur {total}', {n: st.step + 1, total: many()}); q('[data-jt3="txt"]').textContent = T(G.steps[st.step]); cv.setAttribute('aria-label', T(G.steps[st.step])); const b = q('[data-jt3="play"]'); b.textContent = on ? `⏸ ${T('Arrêter')}` : c.play === 'etape' ? `▶ ${T('Voir cette étape')}` : `▶ ${T('Voir le mouvement')}`; host.querySelectorAll('[data-jt3-step]').forEach(x => { const me = Number(x.dataset.jt3Step) === st.step; x.classList.toggle('is-on', me); if (me) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); }); };
        const stop = () => { on = false; cancelAnimationFrame(raf); clearTimeout(timer); }, show = k => { stop(); st.step = (k + many()) % many(); st.still = true; t = 0; words(); draw(); };
        /** la fin d'une étape : la suivante, ou l'arrêt */
        const ended = () => { const end = st.step >= many() - 1; if (c.play === 'etape' || (end && c.play !== 'boucle')) { on = false; t = 1; if (c.play === 'etape' && !end) { st.step++; st.still = true; t = 0; } words(); draw(); return false; } st.step = end ? 0 : st.step + 1; t = 0; words(); return true; };
        function frame(now) { if (!on || dead) return; const dt = Math.min(60, now - (last || now)); last = now; if (!document.hidden) { t += dt * rate() / M.steps(c.game)[st.step]; if (t >= 1 && !ended()) return; draw(); } raf = requestAnimationFrame(frame); }
        /** « réduire les animations » : une image par étape, sans mouvement */
        const slides = () => { st.still = true; t = 0; words(); draw(); timer = setTimeout(() => { if (on && ended()) slides(); }, 3400 / rate()); };
        const start = () => { if (on) { stop(); words(); return; } if (!st.still && t >= 1) { st.step = 0; t = 0; } on = true; last = 0; words(); if (calm()) return slides(); st.still = false; raf = requestAnimationFrame(frame); };

        /* ── les équipes ── */
        const save = () => api.save(), dots = root => root.querySelectorAll('[data-tc]').forEach(x => x.style.setProperty('--tc', M.colors(c, D())[x.dataset.tc])), say = x => (Array.isArray(x) ? T(...x) : T(x));
        const list = async () => {
            msg = ''; all = []; if (c.who === 'noms') all = typed(tm.names); if (c.who !== 'invites') return;
            if (kiosk()) { msg = T('En consultation, la liste des invités n’est pas lue.'); return; }
            try {
                fetes = (await A().api('cousinade', {op: 'list'})).items || []; if (!fetes.length) { msg = T('Aucune cousinade pour l’instant. Prépares-en une dans l’app, ou tape les noms.'); return; } if (!fetes.some(x => String(x.id) === String(tm.cid))) tm.cid = fetes[0].id;
                const d = await A().api('cousinade', {op: 'get', id: tm.cid}), br = new Map((d.branches || []).map(b => [b.id, b.name])); all = (d.guests || []).filter(x => x.invited !== false && x.answer !== 'no').map(x => ({id: x.id, name: [x.first_name, String(x.last_name || '').toLocaleUpperCase('fr-FR')].filter(Boolean).join(' ') || T('Sans nom'), age: ageOf(x.birth), branch: br.get(x.branch_id) || null}));
                if (!all.length) msg = T('Cette cousinade n’a pas encore d’invités.');
            } catch (e) { msg = e?.message || String(e); }
        };
        function teams() {
            const box = q('[data-jt3="teams"]'); if (!box) return; res = all.length ? repartir(c, tm, all, M) : null; const few = res && res.n < 6; if (res && !few) c.n = res.n;
            const sel = (k, L, v) => `<select data-jt3-set="${k}">${L.map(([a, b]) => `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`, ch = k => FICHE.fields.find(f => f.k === k).choices.map(x => [x[0], T(x[1])]), who = x => `<li><span>${esc(x.name)}${x.age == null ? '' : ` <small>${esc(x.age < 2 ? T('{n} an', {n: x.age}) : T('{n} ans', {n: x.age}))}</small>`}${x.branch && c.how === 'branche' ? ` <small>· ${esc(x.branch)}</small>` : ''}</span>`;
            const names = (L, moves) => `<ol class="jt3-names">${L.map(x => `${who(x)}${moves ? `<button type="button" class="icon-button small" data-jt3-put="${esc(x.id)}" title="${esc(T('Changer d’équipe'))}" aria-label="${esc(T('Changer {name} d’équipe', {name: x.name}))}">⇄</button>` : ''}<button type="button" class="icon-button small" data-jt3-out="${esc(x.id)}" title="${esc(T('Ne joue pas'))}" aria-label="${esc(T('Retirer {name}', {name: x.name}))}">×</button></li>`).join('')}</ol>`, GR = res && !few ? res.groups : M.groups(c);
            box.innerHTML = `<div class="jt3-who"><label>${esc(T('Les noms'))}${sel('who', ch('who').filter(x => x[0] !== 'invites' || !kiosk()), c.who)}</label>${c.who === 'invites' && fetes.length > 1 ? `<label>${esc(T('La cousinade'))}${sel('cid', fetes.map(x => [x.id, x.title || x.date_text || T('Sans nom')]), tm.cid)}</label>` : ''}${c.who === 'noms' ? `<label>${esc(T('Un nom par ligne'))}<textarea rows="5" maxlength="9000" data-jt3-set="names" placeholder="${esc(T('Rose, 12 ans, Mazaud\nPaul, 41 ans, Lacombe'))}">${esc(tm.names || '')}</textarea><small class="jt-help">${esc(T('Tu peux ajouter l’âge et la branche, après des virgules. La liste reste dans ce navigateur.'))}</small></label>` : ''}
                ${all.length ? `<label>${esc(T('Les équipes se font'))}${sel('how', ch('how'), c.how)}</label><button type="button" class="button small secondary" data-jt3="again">🎲 ${esc(T('Refaire les équipes'))}</button>` : ''}</div>${msg ? `<p class="jt3-msg">${esc(msg)}</p>` : ''}${few ? `<p class="jt3-msg">${esc(T('Il faut au moins 6 personnes pour ces jeux.'))}</p>` : ''}
                ${GR.map((x, i) => { const L = res && !few ? res.teams[i] || [] : null; return `<div class="jt3-team"><h5><i class="jt3-dot" data-tc="${x.col}" aria-hidden="true"></i>${esc(say(x.name))} <b>${L ? L.length : x.n}</b></h5>${L ? names(L, GR.length > 1) : ''}</div>`; }).join('')}
                ${res && !few ? [['Attendent leur tour', res.wait, 0], ['Regardent', res.watch, 0]].map(([x, L]) => (L.length ? `<div class="jt3-team"><h5>${esc(T(x))} <b>${L.length}</b></h5>${names(L)}</div>` : '')).join('') : ''}${res?.gone.length ? `<button type="button" class="table-link" data-jt3="back">${esc(res.gone.length === 1 ? T('Remettre la personne retirée') : T('Remettre les {n} personnes retirées', {n: res.gone.length}))}</button>` : ''}`; dots(box);
        }
        function infos() { const G = jeu(c), box = q('[data-jt3="infos"]'), L = [c.kit && ['🎒', 'Le matériel', G.kit], c.time && ['⏱', 'La durée', G.time]].filter(Boolean); box.hidden = !L.length; box.innerHTML = L.map(([i, a, b]) => `<h4>${i} ${esc(T(a))}</h4>${p(b)}`).join(''); }
        /** tout redire après un réglage ; form : refaire aussi les cases des réglages */
        function refresh(form) {
            const G = jeu(c); q('[data-jt3="game"]').value = c.game; q('[data-jt3="short"]').textContent = T(G.short); q('[data-jt3="steps"]').innerHTML = G.steps.map((x, i) => `<li><button type="button" data-jt3-step="${i}"><b>${i + 1}</b><span>${esc(T(x))}</span></button></li>`).join(''); teams(); infos(); q('[data-jt3="rule"]').innerHTML = Z.rulesHtml(FICHE, c);
            if (form) { const b = q('[data-jt3="form"]'); b.innerHTML = carte.fieldsHtml(c); carte.bindFields(b, c, () => changed(), {}); b.querySelector('.jt-prev')?.remove(); } if (st.step >= many()) st.step = 0; words(); fit();
        }
        let before = ''; const sign = () => [c.game, c.who].join(); // ce qui demande plus qu'un nouveau dessin
        const changed = async () => { save(); const now = sign(), [g0, w0] = before.split(','); before = now; if (g0 !== c.game) { tm.put = {}; show(0); } if (w0 !== c.who) { await list(); if (dead) return; } refresh(false); };
        const set = async (k, v) => { if (k === 'cid') { tm.cid = Number(v) || v; tm.out = []; tm.put = {}; await list(); } else if (k === 'names') { tm.names = String(v).slice(0, 9000); await list(); } else c[k] = v; Z.cleanFields(FICHE, c); before = sign(); if (k === 'who') { tm.put = {}; tm.out = []; await list(); } if (k === 'how') tm.put = {}; if (k === 'game') { tm.put = {}; show(0); } if (dead) return; save(); refresh(k !== 'names'); };
        host.addEventListener('change', e => { const x = e.target; if (x.dataset?.jt3 === 'game') set('game', x.value); else if (x.dataset?.jt3Set) set(x.dataset.jt3Set, x.value); }, sig);
        host.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !host.contains(b)) return; const k = b.dataset.jt3;
            if (b.dataset.jt3Step) show(Number(b.dataset.jt3Step)); else if (k === 'play') start(); else if (k === 'prev') show(st.step - 1); else if (k === 'next') show(st.step + 1); else if (k === 'print') fiche(c, res && res.n > 5 ? res : null, M);
            else if (k === 'again') { tm.seed = window.LCNDA_JEUX_LOGIQUE.newSeed(); tm.put = {}; save(); teams(); draw(); } else if (k === 'back') { tm.out = []; save(); refresh(true); } else if (b.dataset.jt3Out) { const x = all.find(y => String(y.id) === b.dataset.jt3Out); if (x) tm.out.push(x.id); delete tm.put[b.dataset.jt3Out]; save(); refresh(true); }
            else if (b.dataset.jt3Put) { const id = b.dataset.jt3Put, from = res.teams.findIndex(l => l.some(x => String(x.id) === id)); tm.put[id] = (from + 1) % res.teams.length; save(); teams(); draw(); }
        }, sig);
        api.onCleanup(() => { dead = true; stop(); ro?.disconnect(); }); api.sub?.(T('À montrer à tout le monde, puis dehors !')); before = sign(); refresh(true); ro?.observe(host); if (c.who !== 'non') list().then(() => { if (!dead) refresh(true); });
    }
    /** la fiche sur papier : une page par jeu, une petite image par étape */
    function fiche(c, res, M) {
        if (!UI().openPrintDialog) return; const paint = Z.painter(FICHE), cv = document.createElement('canvas'), say = x => (Array.isArray(x) ? T(...x) : T(x));
        const image = (cc, k, who) => { paint(cv, {s: {step: k, still: true}, c: cc, css: 840, dpr: 1, v: {t: 0, print: true, who}}); return cv.toDataURL('image/png'); };
        /** le pion de chaque équipe, en petit, devant son nom ; en noir et blanc, la forme le dit aussi */
        const key = (x, cc) => `<p class="i"><svg viewBox="0 0 20 20" fill="${M.colors(cc, D())[x.col]}" stroke="#080808" stroke-width="2">${(cc.sign ? ['<path d="M10 1.5 18.5 10 10 18.5 1.5 10z"/>', '', '<path d="M2 2H18V18H2z"/>', '<path d="M10 2 18.5 17H1.5z"/>'][x.col > 3 ? x.col - 3 : x.col] : '') || '<circle cx="10" cy="10" r="8.5"/>'}</svg> <b>${esc(say(x.name))}</b> ${x.n}</p>`;
        UI().openPrintDialog({title: T('La fiche du jeu'), icon: '🏃', key: 'jeu-cour', photos: false, options: [{key: 'quoi', type: 'radio', label: T('Quels jeux'), value: 'un', choices: [{value: 'un', label: T('Celui-ci')}, {value: 'neuf', label: T('Les neuf jeux, une page chacun')}]}, {key: 'encre', type: 'radio', label: T('Les pions'), value: 'couleur', choices: [{value: 'couleur', label: T('En couleurs')}, {value: 'noir', label: T('En noir et blanc'), hint: T('✓ sans encre de couleur · chaque équipe a sa forme')}]}, {key: 'plus', label: T('Les petites règles en plus'), checked: c.text === 'complete'}, ...(res ? [{key: 'noms', label: T('Avec les noms des équipes'), checked: true}] : [])],
            html: ch => {
                const page = k => {
                    const G = COUR[k], cc = {...c, game: k, _tall: false, ...(ch.encre === 'noir' ? {mono: true, sign: true, pion: 'plein', board: 'blanc'} : {})}, own = k === c.game && res && ch.noms, GR = own ? res.groups : M.groups(cc), shots = G.steps.map((x, i) => `<figure><img src="${image(cc, i, own ? marks(res) : null)}" alt=""><figcaption><b>${i + 1}.</b> ${esc(T(x))}</figcaption></figure>`).join('');
                    return `<section class="jt-p f" data-k-page><h1>🏃 ${esc(T(G.name))}</h1><p>${esc(T(G.short))}</p>${[c.kit && ['Le matériel', G.kit], c.time && ['La durée', G.time]].filter(Boolean).map(([a, b]) => `<p class="i"><b>${esc(T(a))}</b><br>${esc(T(b))}</p>`).join('')}<br>${GR.map(x => key(x, cc)).join('')}
                        <div class="g">${shots}</div>${ch.plus ? `<h2>${esc(T('Les petites règles en plus'))}</h2>${li(...G.more)}` : ''}${c.house ? `<h2>${esc(T('La règle de la maison'))}</h2><p>${esc(c.house).replace(/\n/g, '<br>')}</p>` : ''}
                        ${own ? `<h2>${esc(T('Les équipes'))}</h2><div class="t">${GR.map((x, i) => `<div><b>${esc(say(x.name))}</b><ol>${(res.teams[i] || []).map(y => `<li>${esc(y.name)}</li>`).join('')}</ol></div>`).join('')}</div>` : ''}</section>`;
                };
                return `<style>${PRINT}.f{break-after:page}.f:last-child{break-after:auto}.f .i{display:inline-block;vertical-align:top;margin:0 8mm 3mm 0;max-width:80mm}.f .g{display:grid;grid-template-columns:1fr 1fr;gap:4mm 6mm}.f figure{margin:0;break-inside:avoid}.f img{width:100%}.f svg{display:inline-block;width:5mm;height:5mm;vertical-align:-1mm}.f .t ol{margin:1mm 0;padding-left:7mm}.f figcaption{font-size:11pt;line-height:1.35;margin-top:1mm}.f .t{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.f .t div{break-inside:avoid}</style>${(ch.quoi === 'neuf' ? Object.keys(COUR) : [c.game]).map(page).join('')}`;
            }});
    }
    window.LCNDA_JEUX_TRAD3_FICHE = {COUR, repartir, typed, ageOf};
})();
