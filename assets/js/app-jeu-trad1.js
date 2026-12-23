/* LCNDA — 🎲 Jeux traditionnels, 1er lot : des plateaux du monde. Ici, la fiche de chaque jeu (textes, réglages, règle) ; les moteurs et les dessins
 * sont dans app-jeu-trad1-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🐚 Surakarta (surakarta), l'île de Java : on ne prend qu'en passant par une boucle.
 */
(() => {
    'use strict';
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
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['En bas, commence', 'En haut'], colors: ['#efe3c8', '#7a2e2a'],
        people: c => (c.piece === 'portrait' ? (c.grid === '7' ? 28 : 24) : 0), pick: (l, c) => bySide(c.grid === '7' ? 14 : 12)(l), cut: c => { const n = c.grid === '7' ? 14 : 12; return [n, n]; },
        fields: [
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['mer', 'Coquillages et galets'], ['jeton', 'Pions de couleur'], ['portrait', 'Portraits d’ancêtres']], def: 'mer', group: 'forme', look: true, help: 'Portraits : un camp porte les visages du côté de ta mère, l’autre ceux du côté de ton père.',
                sw: (D, g, v, w, h) => { D.matter(g, 0, 0, w, h, 'boisclair', 5); if (v === 'mer') { D.cauri(g, 36, 37, 22, -.5); D.galet(g, 78, 37, 20); } else { D.piece(g, 36, 38, 21, {kind: v, color: '#efe3c8', person: 1}); D.piece(g, 78, 38, 21, {kind: v, color: '#7a2e2a', person: 4}); } }},
            {k: 'cloth', label: 'Le tissu dessous', type: 'select', choices: [['indigo', 'Indigo'], ['brun', 'Brun'], ['vert', 'Vert'], ['rouge', 'Rouge'], ['bois', 'Pas de tissu, une table en bois']], def: 'indigo', group: 'fond', look: true},
            {k: 'help', label: 'Montrer où je peux aller', type: 'check', def: true, group: 'regles', look: true},
            {k: 'grid', label: 'La grille', type: 'radio', choices: [['6', '6 × 6 points', '12 pions chacun, la grille habituelle'], ['7', '7 × 7 points', '14 pions chacun, une partie plus longue']], def: '6', group: 'forme', adv: true},
            {k: 'loop', label: 'La largeur des boucles', type: 'range', min: 0, max: 60, step: 5, unit: '%', def: 0, group: 'forme', adv: true, look: true},
            {k: 'two', label: 'Une teinte par circuit', type: 'check', def: true, group: 'couleurs', adv: true, look: true, help: 'Deux chemins font le tour du plateau : chacun a sa couleur, on suit mieux des yeux où passe un pion.'},
            {k: 'wood', label: 'Le bois du plateau', type: 'select', choices: [['clair', 'Bois clair'], ['fonce', 'Bois foncé']], def: 'clair', group: 'couleurs', adv: true, look: true},
            {k: 'side0', label: 'Le nom du camp du bas', type: 'text', max: 40, def: '', ph: 'Ex : le côté de maman', group: 'textes', adv: true, look: true},
            {k: 'side1', label: 'Le nom du camp du haut', type: 'text', max: 40, def: '', ph: 'Ex : le côté de papa', group: 'textes', adv: true, look: true},
            {k: 'taken', label: 'Montrer les pions pris au bord du plateau', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'shade', label: 'L’ombre du plateau', type: 'range', min: 0, max: 90, step: 5, unit: '%', def: 55, group: 'fond', adv: true, look: true},
            {k: 'must', label: 'Prendre est obligatoire', type: 'check', def: false, group: 'regles', adv: true, help: 'La règle habituelle laisse le choix.'},
            {k: 'quiet', label: 'La partie s’arrête sans prise après', type: 'select', choices: [['30', '30 coups'], ['50', '50 coups'], ['100', '100 coups']], def: '50', group: 'regles', adv: true, help: 'Quand plus personne ne peut prendre, celui qui a le plus de pions gagne.'},
        ],
        ready: [
            {k: 'java', name: 'Comme à Java', hint: 'coquillages et galets sur un tissu indigo', cfg: {piece: 'mer', cloth: 'indigo', grid: '6'}},
            {k: 'famille', name: 'Maman contre papa', hint: 'les portraits des deux côtés de la famille', cfg: {piece: 'portrait', cloth: 'rouge', side0: 'Le côté de maman', side1: 'Le côté de papa'}},
            {k: 'grand', name: 'Grande partie', hint: '7 × 7 points, 14 pions chacun', cfg: {grid: '7', loop: 20, wood: 'fonce', piece: 'jeton'}},
        ],
        rules: c => `${li(['Chacun a {n} pions, posés sur les deux premières lignes de son côté.', {n: c.grid === '7' ? 14 : 12}], 'À son tour, on avance un pion d’un pas, dans les huit directions, vers un point libre.', 'Pour prendre, le pion glisse le long d’un trait, aussi loin qu’on veut, et passe par au moins une boucle d’un coin. Il s’arrête sur le premier pion qu’il rencontre : si c’est un pion adverse, il est pris.', 'Il ne doit y avoir aucun pion sur le chemin avant celui-là.', c.must ? 'Ici, prendre est obligatoire quand c’est possible.' : 'Prendre n’est pas obligatoire.')}
            ${h4('Qui gagne ?')}${li('Celui qui prend tous les pions de l’autre.', ['Après {n} coups sans prise, celui à qui il reste le plus de pions.', {n: c.quiet || 50}])}${h4('Pour commencer')}${p('Suis des yeux un trait de couleur : il sort du plateau, tourne dans le coin et revient par le côté. C’est par là que les pions se font prendre.')}`,
    });
})();
