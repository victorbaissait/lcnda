/* LCNDA — 🎲 Jeux traditionnels, 7e lot : 🐦 le coucou, le jeu de cousinade (jusqu'à 20 joueurs, chacun sur son téléphone). Ici, la fiche (textes, réglages, règle) ;
 * le moteur et les dessins sont dans app-jeu-trad7-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 * Les cinq autres jeux de ce lot (mus, briscola, skat, cribbage, tute) se jouent à la table de cartes : app-jeu-cartes-regles7*.js et app-jeu-cartes7.js.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const cri = c => T(String(c.cry || '').trim() || 'Coucou !');
    /** un prénom différent pour chacun d'abord, puis les autres ancêtres */
    const prenoms = l => { const vus = new Set(), a = [], b = []; for (const x of l) { const k = String(x.first || '').split(/[\s,-]/)[0].toLocaleLowerCase('fr-FR'); (vus.has(k) ? b : a).push(x); vus.add(k); } return [...a, ...b]; };

    /** la vignette de « La place des joueurs » : huit plaques autour de la table */
    const rangs = (D, g, v, w, h) => { const z = window.LCNDA_JEUX_TRAD7?.coucou.places({players: Array(8).fill({}), shape: v}), k = z && Math.min((w - 10) / z.W, (h - 10) / z.H); if (!z) return D.box(g, 41, 23, 30, 26, {lw: 2.5, shadow: 3}); const X = (w - z.W * k) / 2, Y = (h - z.H * k) / 2, b = (q, o) => D.box(g, X + q[0] * k, Y + q[1] * k, q[2] * k, q[3] * k, o); b(z.table, {lw: 2.5, shadow: 3}); z.P.forEach((q, i) => b([q.s > 0 ? q.x - z.cw - 8 : q.x, q.y, z.pw + z.cw + 8, z.h], {fill: D.PLAYERS[i], lw: 1.8})); };

    Z.register({
        key: 'coucou', icon: '🐦', label: '🐦 Le coucou, l’as qui court', short: 'Le coucou', title: 'Le coucou', lot: 'jeux-trad7', engine: () => window.LCNDA_JEUX_TRAD7?.coucou,
        desc: 'Une seule carte chacun. Tu la gardes, ou tu forces ton voisin à l’échanger. La plus petite carte perd un haricot. Celui qui a un roi crie « Coucou ! » et refuse.',
        rulesHint: 'de 4 à 20 joueurs, 10 minutes, dès 5 ans : le jeu de cousinade parfait, chacun sur son téléphone.', namePh: 'Ex : Le coucou de la cousinade',
        hist: ['Un vieux jeu de France : on trouve sa règle dès 1690 sous le nom de hère, puis en 1721 sous celui de coucou. On l’appelle aussi « l’as qui court ». Sans auteur connu.', {fr: 'en:Coucou', en: 'Coucou'}], // l'article vérifié est l'anglais : « en: » y mène aussi depuis le français
        players: {min: 4, max: 20, def: 7}, ai: true, secret: true, marks: false, without: ['sign'],
        people: c => c.players.length, pick: l => prenoms(l),
        fields: [
            {k: 'beans', label: 'Haricots chacun', type: 'range', min: 1, max: 5, step: 1, def: 3, group: 'regles', help: 'À vingt, un seul haricot chacun suffit pour une partie d’un quart d’heure.'},
            {k: 'board', label: 'La table', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noire'], ['mien', 'À ma couleur']], def: 'blanc', group: 'couleurs', look: true, help: 'Au milieu : le paquet et le pot.'},
            {k: 'boardc', label: 'Ma couleur de table', type: 'color', def: '#198754', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'back', label: 'Le dos des cartes', type: 'color', def: '', group: 'couleurs', look: true},
            {k: 'shape', label: 'La place des joueurs', type: 'piece', choices: [['ronde', 'En cercle'], ['ovale', 'En ovale'], ['longue', 'Sur deux rangs']], def: 'ronde', group: 'forme', adv: true, look: true, help: 'En cercle, tout le monde se voit. En ovale, l’image est plus basse : bien pour un écran large. Sur deux rangs, les plaques sont les plus grandes, mais à vingt l’image est haute.', sw: rangs},
            {k: 'fill', label: 'Le motif de la table', type: 'matter', choices: [['uni', 'Aucun'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['points', 'Points'], ['lignes', 'Rayures'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['ondes', 'Ondes']], def: 'uni', group: 'forme', adv: true, look: true},
            {k: 'fillc', label: 'La couleur du motif', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.fill !== 'uni'},
            {k: 'around', label: 'Le motif autour', type: 'matter', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'beanCol', label: 'La couleur des haricots', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'names', label: 'Écrire les prénoms sur les plaques', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'anc', label: 'Les joueurs de l’ordinateur portent le prénom d’un ancêtre', type: 'check', def: true, group: 'textes', adv: true, help: 'Seulement ceux dont tu n’as pas changé le nom.'},
            {k: 'cry', label: 'Le cri du roi', type: 'text', max: 24, def: 'Coucou !', ph: 'Ex : Coucou !', group: 'textes', adv: true, look: true},
            {k: 'deck', label: 'Le jeu de cartes', type: 'radio', choices: [['52', '52 cartes', '✓ plus de cartes différentes, mieux dès sept joueurs · ✗ les rois sont rares'], ['32', '32 cartes', '✓ plus de rois, donc plus de cris · ✗ plus souvent à égalité']], def: '52', group: 'regles', adv: true},
            {k: 'ties', label: 'Quand deux joueurs ont la plus petite carte', type: 'radio', choices: [['tous', 'Tous les ex æquo perdent un haricot', '✓ la partie avance plus vite · ✗ on peut sortir à plusieurs'], ['un', 'Un seul perdant : le premier qui a parlé', '✓ une seule personne à la fois · ✗ parler tôt est plus risqué']], def: 'tous', group: 'regles', adv: true},
            {k: 'moves', label: 'Les cartes glissent', type: 'check', def: true, group: 'mouvement', look: true, adv: true, help: 'Décoché : rien ne bouge.'},
        ],
        ready: [
            {k: 'cousinade', name: 'La grande cousinade', hint: 'sur deux rangs, un haricot chacun : court, même à vingt', cfg: {beans: 1, shape: 'longue', deck: '52', ties: 'tous'}},
            {k: 'veillee', name: 'La veillée', hint: '32 cartes : plus de rois, donc plus de cris ; en ovale, autour d’une table noire', cfg: {beans: 3, shape: 'ovale', board: 'noir', deck: '32', ties: 'tous'}},
            {k: 'petits', name: 'Avec les petits', hint: '32 cartes, un seul perdant, gros caractères', cfg: {beans: 3, shape: 'ronde', board: 'blanc', deck: '32', ties: 'un', big: true}},
        ],
        /** la première fois : une personne et l'ordinateur ; ensuite, on garde ce qui a été choisi */
        defaults: () => ({neuf: true}), clean: c => { if (c.neuf) c.players.forEach((q, i) => { q.ai = i ? 'moyen' : ''; }); c.neuf = false; return c; },
        /** les joueurs de l'ordinateur prennent le prénom de l'ancêtre dont ils portent le portrait */
        prepare(c, people) {
            const pris = new Set(c.players.filter(q => !q.ai).map(q => q.name.trim().toLocaleLowerCase('fr-FR')));
            return {players: c.players.map((q, i) => {
                const a = people[i]; if (!q.ai || !a || c.anc === false || !(q.anc || q.name === T('Joueur {n}', {n: i + 1}))) return q;
                let nom = String(a.first || '').split(/[\s,]/)[0] || q.name; if (pris.has(nom.toLocaleLowerCase('fr-FR'))) nom = a.name || nom; pris.add(nom.toLocaleLowerCase('fr-FR')); return {...q, name: nom.slice(0, 30), anc: true};
            })};
        },
        rules: c => `${li('Chacun reçoit une seule carte, cachée. L’as est la plus petite, le roi est la plus grande.', 'À ton tour, tu gardes ta carte, ou tu l’échanges avec celle de ton voisin de gauche. Il n’a pas le droit de refuser.', ['Sauf s’il a un roi : il le montre, il crie « {cry} » et l’échange n’a pas lieu.', {cry: cri(c)}], 'Celui qui distribue parle en dernier : il peut échanger sa carte avec celle du dessus du paquet. Si c’est un roi, il garde la sienne.', c.ties === 'un' ? 'Tout le monde montre sa carte : la plus petite perd un haricot. À égalité, c’est le premier qui a parlé qui perd.' : 'Tout le monde montre sa carte : la plus petite perd un haricot. À égalité, tous les ex æquo en perdent un.')}
            ${h4('Qui gagne ?')}${li(c.beans > 1 ? ['Chacun commence avec {n} haricots. Sans haricot, on ne joue plus.', {n: c.beans}] : 'Chacun commence avec un seul haricot. Sans haricot, on ne joue plus.', 'Le dernier à avoir des haricots gagne le pot. Un tour qui laisserait tout le monde sans haricot ne compte pas.')}
            ${h4('Pour bien jouer')}${p(c.deck === '32' ? 'Ici, 32 cartes : l’as, puis du 7 au roi. Plus on est nombreux, plus une carte moyenne est bonne : quelqu’un d’autre aura sûrement plus petit.' : 'Ici, 52 cartes. Plus on est nombreux, plus une carte moyenne est bonne : quelqu’un d’autre aura sûrement plus petit.')}`,
    });
})();
