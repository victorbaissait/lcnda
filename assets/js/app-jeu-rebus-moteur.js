/* LCNDA — 🧩 Rébus à l'écran (groupe « dés et rébus ») : le moteur, sans écran. Testé dans Node (tests/test-jeux-des-rebus.js).
 * Existait déjà sur papier : le trésor « 🧩 Le rébus des prénoms » (lot 21 quater, ext.L21qb.rebus et ses dessins ext.L21qb.PICS) ;
 * sa découpe est reprise telle quelle (un dessin par lettre : on prend la première lettre du mot français de chaque dessin), ici pour
 * les prénoms, les noms de famille et les villages de l'arbre (LCNDA_MOTS.words : jamais un vivant ni une fiche confidentielle).
 * En plus, des rébus de tous les jours « qui se lisent à voix haute » : 🐱 + 💧 = château.
 * window.LCNDA_REBUS = {GENERIC, KINDS, family, generic, build, hint, maxHints, points, ok, ai}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    const TB = () => { const x = W().LCNDA_EXT?.L21qb; if (!x?.rebus) throw new Error('LCNDA_EXT.L21qb (heritage-tresors-lot21quater-b.js) manquant'); return x; };
    const Lg = () => W().LCNDA_JEUX_LOGIQUE || (typeof require === 'function' ? require('./app-jeu-famille-logique.js') : null);
    /** capitales sans accents, lettres seules */
    const key = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

    /* ═════ Des rébus de tous les jours (en français : ce sont les sons qui comptent) ═════ */
    const GENERIC = [
        ['Château', [['🐱', 'chat'], ['💧', 'eau']]], ['Chapeau', [['🐱', 'chat'], ['🪴', 'pot']]], ['Râteau', [['🐀', 'rat'], ['💧', 'eau']]],
        ['Roseau', [['🌹', 'rose'], ['💧', 'eau']]], ['Poireau', [['🍐', 'poire'], ['💧', 'eau']]], ['Tonneau', [['🐟', 'thon'], ['💧', 'eau']]],
        ['Chaton', [['🐱', 'chat'], ['🐟', 'thon']]], ['Poteau', [['🪴', 'pot'], ['💧', 'eau']]], ['Niveau', [['🪺', 'nid'], ['🐮', 'veau']]],
        ['Pinson', [['🍞', 'pain'], ['🔊', 'son']]], ['Pinceau', [['🍞', 'pain'], ['🪣', 'seau']]], ['Verseau', [['🪱', 'ver'], ['🪣', 'seau']]],
        ['Croissant', [['❌', 'croix'], ['🩸', 'sang']]], ['Cordon', [['🪢', 'corde'], ['🎁', 'don']]], ['Papillon', [['👴', 'papi'], ['🦁', 'lion']]],
        ['Lapin', [['🎵', 'la'], ['🍞', 'pain']]], ['Souris', [['🪙', 'sou'], ['🍚', 'riz']]], ['Chamois', [['🐱', 'chat'], ['📅', 'mois']]],
        ['Orange', [['🥇', 'or'], ['👼', 'ange']]], ['Balai', [['💃', 'bal'], ['🥛', 'lait']]], ['Foulard', [['🤪', 'fou'], ['🥓', 'lard']]],
        ['Bouleau', [['🎱', 'boule'], ['💧', 'eau']]], ['Chausson', [['🥵', 'chaud'], ['🔊', 'son']]], ['Glaçon', [['🍦', 'glace'], ['🔊', 'son']]],
        ['Boisson', [['🪵', 'bois'], ['🔊', 'son']]], ['Pâté', [['👣', 'pas'], ['🍵', 'thé']]], ['Pantalon', [['🦚', 'paon'], ['👠', 'talon']]],
        ['Moucheron', [['🪰', 'mouche'], ['⭕', 'rond']]],
    ];
    /** les sortes de rébus : la famille (prénoms, noms, villages) et ceux de tous les jours */
    const KINDS = ['last', 'places', 'first', 'gen'];
    /** un rébus de la famille, avec la découpe du trésor : {w, l, kind, who, type: 'lettres', pics: [{e, w} | {l}]} */
    function family(o, R) { return {w: o.w, l: o.l, kind: o.kind, who: (o.who || []).slice(0, 3), type: 'lettres', pics: TB().rebus(o.w, R)}; }
    /** les rébus de tous les jours : [{w, l, kind: 'gen', who: [], type: 'sons', pics: [{e, w}]}] */
    const generic = () => GENERIC.map(([w, p]) => ({w, l: key(w), kind: 'gen', who: [], type: 'sons', pics: p.map(([e, x]) => ({e, w: x}))}));
    /**
     * des rébus à deviner : words = LCNDA_MOTS.words(…) (prénoms, noms, villages de l'arbre), kinds = les sortes choisies.
     * La famille d'abord quand il y en a assez, mélangée avec les rébus de tous les jours. → [{w, l, kind, who, type, pics}]
     */
    function build(words, kinds, count, seed) {
        const L = Lg(), R = L.rng(String(seed) + ':rebus');
        const fam = (words || []).filter(o => kinds.includes(o.kind) && ['first', 'last', 'places'].includes(o.kind) && o.l.length >= 3 && o.l.length <= 10);
        const famList = L.shuffle(fam, R).map(o => family(o, R)).filter(r => r.pics.filter(x => x.e).length >= r.l.length - 1);
        const gen = kinds.includes('gen') ? L.shuffle(generic(), R) : [];
        // à parts à peu près égales quand on prend les deux
        const out = [], a = famList.slice(), b = gen.slice();
        while (out.length < count && (a.length || b.length)) {
            const takeFam = a.length && (!b.length || out.filter(x => x.kind !== 'gen').length <= out.filter(x => x.kind === 'gen').length);
            out.push(takeFam ? a.shift() : b.shift());
        }
        return out;
    }
    /** l'indice n° k (k ≥ 1) : 1 = le nombre de lettres, puis le mot de chaque dessin, un à un → {kind: 'len', n} | {kind: 'pic', i, w} */
    function hint(r, k) {
        if (k <= 0) return null;
        if (k === 1) return {kind: 'len', n: r.l.length};
        const idx = r.pics.map((p, i) => (p.e ? i : -1)).filter(i => i >= 0), i = idx[k - 2];
        return i == null ? null : {kind: 'pic', i, w: r.pics[i].w};
    }
    const maxHints = r => 1 + r.pics.filter(p => p.e).length;
    /** les points : 5 sans indice, un de moins par indice (au moins 1) */
    const points = hints => Math.max(1, 5 - hints);
    const ok = (r, txt) => key(txt) === r.l;
    /** l'ordinateur trouve-t-il ? (plus il y a d'indices, plus c'est facile ; un rébus court est plus facile) */
    function ai(r, level, hints, rand) { const p = ({facile: 0.3, moyen: 0.55, difficile: 0.85}[level] || 0.55) + hints * 0.1 - Math.max(0, r.l.length - 7) * 0.03; return rand() < p; }

    const API = {GENERIC, KINDS, key, family, generic, build, hint, maxHints, points, ok, ai};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_REBUS = API;
})(typeof window !== 'undefined' ? window : globalThis);
